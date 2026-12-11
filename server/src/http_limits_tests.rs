//! Limits of `Connection::read_request`, over a real loopback socket.

use std::io::Write;
use std::net::{TcpListener, TcpStream};
use std::thread;
use std::time::Duration;

use crate::http::{Connection, ReadError};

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
    stream.set_read_timeout(Some(Duration::from_millis(500))).unwrap();
    let result = Connection::new(stream).read_request(Duration::from_secs(2)).map(|request| request.target);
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
