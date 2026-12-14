//! Limits of `Connection::read_request`, over a real loopback socket.

use std::io::Write;
use std::net::{TcpListener, TcpStream};
use std::thread;
use std::time::{Duration, Instant};

use crate::http::{Body, Connection, ReadError, Response, write_response};

/// Sends `bytes` from a client thread and reads one request on the server side.
fn read_one(bytes: Vec<u8>) -> Result<String, ReadError> {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let address = listener.local_addr().unwrap();
    let client = thread::spawn(move || {
        let mut stream = TcpStream::connect(address).unwrap();
        let _ = stream.write_all(&bytes);
        thread::sleep(Duration::from_millis(200));
    });
    let (stream, _) = listener.accept().unwrap();
    let result = Connection::new(stream).read_request(Duration::from_millis(500)).map(|request| request.target);
    client.join().unwrap();
    result
}

#[test]
fn reads_a_request_sent_in_one_write() {
    assert_eq!(read_one(b"GET /about HTTP/1.1\r\nHost: a\r\n\r\n".to_vec()), Ok("/about".to_string()));
}

#[test]
fn refuses_a_head_over_the_limit_even_in_one_write() {
    let mut bytes = b"GET / HTTP/1.1\r\nX-Big: ".to_vec();
    bytes.extend(std::iter::repeat_n(b'a', 20_000));
    bytes.extend_from_slice(b"\r\n\r\n");
    assert_eq!(read_one(bytes), Err(ReadError::Bad));
}

#[test]
fn a_silent_client_counts_as_closed() {
    assert_eq!(read_one(Vec::new()), Err(ReadError::Closed));
}

#[test]
fn refuses_a_second_content_length_announcing_a_body() {
    let bytes = b"GET / HTTP/1.1\r\nContent-Length: 0\r\nContent-Length: 5\r\n\r\nGET /".to_vec();
    assert_eq!(read_one(bytes), Err(ReadError::Bad));
}

#[test]
fn refuses_control_bytes_in_a_header_value() {
    assert_eq!(read_one(b"GET / HTTP/1.1\r\nX-A: a\nTransfer-Encoding: chunked\r\n\r\n".to_vec()), Err(ReadError::Bad));
    assert_eq!(read_one(b"GET / HTTP/1.1\r\nX-A: a\rb\r\n\r\n".to_vec()), Err(ReadError::Bad));
    assert_eq!(read_one(b"GET / HTTP/1.1\r\nX-A: a\tb\r\n\r\n".to_vec()), Ok("/".to_string()));
}

#[test]
fn a_silent_client_is_cut_at_the_deadline() {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let address = listener.local_addr().unwrap();
    let client = thread::spawn(move || {
        let mut stream = TcpStream::connect(address).unwrap();
        let _ = stream.write_all(b"GET / HT");
        thread::sleep(Duration::from_secs(3));
    });
    let (stream, _) = listener.accept().unwrap();
    let started = Instant::now();
    let result = Connection::new(stream).read_request(Duration::from_millis(300));
    let took = started.elapsed();
    assert_eq!(result.map(|request| request.target), Err(ReadError::Bad));
    assert!(took < Duration::from_secs(1), "took {took:?}");
    client.join().unwrap();
}

#[test]
fn a_client_that_does_not_read_is_cut_at_the_deadline() {
    let path = std::env::temp_dir().join(format!("sheet-server-big-{}", std::process::id()));
    std::fs::write(&path, vec![b'a'; 32 * 1024 * 1024]).unwrap();
    let file = std::fs::File::open(&path).unwrap();
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let address = listener.local_addr().unwrap();
    let client = thread::spawn(move || {
        let _stream = TcpStream::connect(address).unwrap();
        thread::sleep(Duration::from_secs(3));
    });
    let (mut stream, _) = listener.accept().unwrap();
    let response = Response { status: 200, headers: Vec::new(), body: Body::File(file), content_length: 32 * 1024 * 1024 };
    let started = Instant::now();
    let sent = write_response(&mut stream, response, false, false, Duration::from_millis(300));
    let took = started.elapsed();
    let _ = std::fs::remove_file(&path);
    assert!(sent.is_err());
    assert!(took < Duration::from_secs(1), "took {took:?}");
    client.join().unwrap();
}

/// Sends `bytes`, reads one head, then the body it announces.
fn read_with_body(bytes: Vec<u8>) -> Result<Vec<u8>, ReadError> {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let address = listener.local_addr().unwrap();
    let client = thread::spawn(move || {
        let mut stream = TcpStream::connect(address).unwrap();
        let _ = stream.write_all(&bytes);
        thread::sleep(Duration::from_millis(300));
    });
    let (stream, _) = listener.accept().unwrap();
    let mut connection = Connection::new(stream);
    let result = connection
        .read_request(Duration::from_millis(500))
        .and_then(|request| connection.read_body(request.content_length, Duration::from_millis(200)));
    client.join().unwrap();
    result
}

#[test]
fn reads_the_body_a_post_announces_and_no_more() {
    let sent = b"POST /mcp HTTP/1.1\r\nContent-Length: 4\r\n\r\n{}{}GET / HTTP/1.1\r\n\r\n".to_vec();
    assert_eq!(read_with_body(sent), Ok(b"{}{}".to_vec()));
}

#[test]
fn a_body_shorter_than_announced_times_out() {
    let sent = b"POST /mcp HTTP/1.1\r\nContent-Length: 10\r\n\r\n{}".to_vec();
    assert_eq!(read_with_body(sent), Err(ReadError::Bad));
}
