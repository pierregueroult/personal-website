//! HTTP/1.1 on top of a TcpStream: read one request head, write one response.
//! Bodies are never read: the server only answers GET and HEAD.

use std::fs::File;
use std::io::{self, Read, Write};
use std::net::TcpStream;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

/// Largest request head accepted, request line and headers together.
const MAX_HEAD_BYTES: usize = 16 * 1024;
const MAX_HEADERS: usize = 64;
/// The only bodies read are JSON-RPC requests to /mcp: a few hundred bytes in practice.
pub const MAX_BODY_BYTES: usize = 64 * 1024;

#[derive(Debug, PartialEq, Eq)]
pub enum Method {
    Get,
    Head,
    Post,
    Other,
}

#[derive(Debug)]
pub struct Request {
    pub method: Method,
    /// The request target as sent, e.g. "/about?x=1".
    pub target: String,
    /// Header names in lower case, values trimmed.
    pub headers: Vec<(String, String)>,
    pub keep_alive: bool,
    /// Bytes of body that follow the head: only a POST may have any.
    pub content_length: usize,
}

impl Request {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers
            .iter()
            .find(|(key, _)| key == name)
            .map(|(_, value)| value.as_str())
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum ReadError {
    /// The client closed the connection, or stayed idle past the timeout, before a new request.
    Closed,
    /// Malformed head, a body we will not read, or a head or body over the size or time limit.
    Bad,
}

/// One client connection. Bytes read past the end of a head stay in `pending`
/// for the next request on the same connection.
pub struct Connection {
    pub stream: TcpStream,
    pending: Vec<u8>,
}

impl Connection {
    pub fn new(stream: TcpStream) -> Self {
        Self { stream, pending: Vec::new() }
    }

    /// Reads one request head. `deadline` bounds the whole head, so a client sending
    /// one byte at a time cannot hold the worker past it.
    pub fn read_request(&mut self, deadline: Duration) -> Result<Request, ReadError> {
        let started = Instant::now();
        let mut chunk = [0u8; 4096];
        loop {
            if let Some(end) = find_head_end(&self.pending) {
                // The limit holds even when the whole oversized head arrived in one read.
                if end > MAX_HEAD_BYTES {
                    return Err(ReadError::Bad);
                }
                let head: Vec<u8> = self.pending.drain(..end + 4).collect();
                return parse_head(&head[..end]);
            }
            if self.pending.len() > MAX_HEAD_BYTES {
                return Err(ReadError::Bad);
            }
            // The deadline bounds the whole head, not each read: a byte now and then does not extend it.
            let Some(left) = deadline.checked_sub(started.elapsed()).filter(|left| !left.is_zero()) else {
                return Err(if self.pending.is_empty() { ReadError::Closed } else { ReadError::Bad });
            };
            if self.stream.set_read_timeout(Some(left)).is_err() {
                return Err(ReadError::Closed);
            }
            match self.stream.read(&mut chunk) {
                Ok(0) => return Err(ReadError::Closed),
                Ok(n) => self.pending.extend_from_slice(&chunk[..n]),
                Err(err) if err.kind() == io::ErrorKind::Interrupted => {}
                Err(_) => {
                    return Err(if self.pending.is_empty() { ReadError::Closed } else { ReadError::Bad });
                }
            }
        }
    }
}

impl Connection {
    /// Reads the `length` bytes of body announced by the head just read, within `deadline`.
    pub fn read_body(&mut self, length: usize, deadline: Duration) -> Result<Vec<u8>, ReadError> {
        let started = Instant::now();
        let mut chunk = [0u8; 4096];
        while self.pending.len() < length {
            let Some(left) = deadline.checked_sub(started.elapsed()).filter(|left| !left.is_zero()) else {
                return Err(ReadError::Bad);
            };
            if self.stream.set_read_timeout(Some(left)).is_err() {
                return Err(ReadError::Bad);
            }
            match self.stream.read(&mut chunk) {
                Ok(0) => return Err(ReadError::Bad),
                Ok(n) => self.pending.extend_from_slice(&chunk[..n]),
                Err(err) if err.kind() == io::ErrorKind::Interrupted => {}
                Err(_) => return Err(ReadError::Bad),
            }
        }
        Ok(self.pending.drain(..length).collect())
    }
}

fn find_head_end(buf: &[u8]) -> Option<usize> {
    buf.windows(4).position(|window| window == b"\r\n\r\n")
}

pub fn parse_head(head: &[u8]) -> Result<Request, ReadError> {
    let text = std::str::from_utf8(head).map_err(|_| ReadError::Bad)?;
    let mut lines = text.split("\r\n");
    let request_line = lines.next().ok_or(ReadError::Bad)?;
    let mut parts = request_line.split(' ');
    let (Some(method), Some(target), Some(version), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return Err(ReadError::Bad);
    };
    let http11 = match version {
        "HTTP/1.1" => true,
        "HTTP/1.0" => false,
        _ => return Err(ReadError::Bad),
    };
    if target.is_empty() || !target.bytes().all(|b| b.is_ascii_graphic()) {
        return Err(ReadError::Bad);
    }

    let mut headers = Vec::new();
    for line in lines {
        if headers.len() == MAX_HEADERS {
            return Err(ReadError::Bad);
        }
        let (name, value) = line.split_once(':').ok_or(ReadError::Bad)?;
        // A name with spaces or an empty one is malformed; a leading space is a folded line.
        if name.is_empty() || !name.bytes().all(is_token_byte) {
            return Err(ReadError::Bad);
        }
        // RFC 9112 field values: no CR, LF, NUL or other control byte but tab, which a proxy
        // in front could read as a line end where this parser does not.
        if value.bytes().any(|b| (b < 0x20 && b != b'\t') || b == 0x7f) {
            return Err(ReadError::Bad);
        }
        headers.push((name.to_ascii_lowercase(), value.trim().to_string()));
    }

    let request = Request {
        method: match method {
            "GET" => Method::Get,
            "HEAD" => Method::Head,
            "POST" => Method::Post,
            _ => Method::Other,
        },
        target: target.to_string(),
        keep_alive: false,
        headers,
        content_length: 0,
    };
    // Chunked bodies are never read: a proxy and this parser could split them differently.
    if request.header("transfer-encoding").is_some() {
        return Err(ReadError::Bad);
    }
    let lengths: Vec<&str> =
        request.headers.iter().filter(|(key, _)| key == "content-length").map(|(_, value)| value.as_str()).collect();
    let content_length = if request.method == Method::Post {
        // One length, in plain digits and under the limit: two copies could be read differently upstream.
        match lengths.as_slice() {
            [] => 0,
            [value] if !value.is_empty() && value.len() <= 6 && value.bytes().all(|b| b.is_ascii_digit()) => {
                value.parse::<usize>().map_err(|_| ReadError::Bad)?
            }
            _ => return Err(ReadError::Bad),
        }
    } else if lengths.iter().any(|value| *value != "0") {
        // Other methods carry no body; one announced would desync the connection.
        return Err(ReadError::Bad);
    } else {
        0
    };
    if content_length > MAX_BODY_BYTES {
        return Err(ReadError::Bad);
    }
    let connection = request.header("connection").unwrap_or("").to_ascii_lowercase();
    let keep_alive = if http11 {
        !connection.split(',').any(|token| token.trim() == "close")
    } else {
        connection.split(',').any(|token| token.trim() == "keep-alive")
    };
    Ok(Request { keep_alive, content_length, ..request })
}

fn is_token_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b"!#$%&'*+-.^_`|~".contains(&b)
}

pub enum Body {
    Empty,
    Text(&'static str),
    Owned(Vec<u8>),
    File(File),
}

pub struct Response {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Body,
    pub content_length: u64,
}

impl Response {
    pub fn text(status: u16, text: &'static str) -> Self {
        Self {
            status,
            headers: vec![("Content-Type", "text/plain; charset=utf-8".to_string())],
            body: Body::Text(text),
            content_length: text.len() as u64,
        }
    }

    /// A JSON answer built in memory, never cached.
    pub fn json(status: u16, json: String) -> Self {
        Self {
            status,
            headers: vec![("Content-Type", "application/json".to_string()), ("Cache-Control", "no-store".to_string())],
            content_length: json.len() as u64,
            body: Body::Owned(json.into_bytes()),
        }
    }

    pub fn empty(status: u16) -> Self {
        Self { status, headers: Vec::new(), body: Body::Empty, content_length: 0 }
    }

    pub fn header(mut self, name: &'static str, value: impl Into<String>) -> Self {
        self.headers.push((name, value.into()));
        self
    }
}

fn reason(status: u16) -> &'static str {
    match status {
        200 => "OK",
        202 => "Accepted",
        301 => "Moved Permanently",
        304 => "Not Modified",
        400 => "Bad Request",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        503 => "Service Unavailable",
        _ => "Internal Server Error",
    }
}

/// Writes the status line, the headers and, unless `head_only`, the body.
/// Writes the response; the whole of it must be sent within `budget`, so a client that
/// reads slowly cannot hold a worker longer than that.
pub fn write_response(
    stream: &mut TcpStream,
    response: Response,
    head_only: bool,
    keep_alive: bool,
    budget: Duration,
) -> io::Result<()> {
    let until = Instant::now() + budget;
    let mut head = format!("HTTP/1.1 {} {}\r\n", response.status, reason(response.status));
    head.push_str(&format!("Date: {}\r\n", http_date(SystemTime::now())));
    for (name, value) in &response.headers {
        head.push_str(&format!("{name}: {value}\r\n"));
    }
    // A 304 keeps the length of the representation; every other answer states its own body.
    if response.status != 304 {
        head.push_str(&format!("Content-Length: {}\r\n", response.content_length));
    }
    head.push_str(if keep_alive { "Connection: keep-alive\r\n\r\n" } else { "Connection: close\r\n\r\n" });
    write_before(stream, head.as_bytes(), until)?;
    if !head_only {
        match response.body {
            Body::Empty => {}
            Body::Text(text) => write_before(stream, text.as_bytes(), until)?,
            Body::Owned(bytes) => write_before(stream, &bytes, until)?,
            Body::File(mut file) => {
                let mut buffer = vec![0u8; 64 * 1024];
                loop {
                    let read = match file.read(&mut buffer) {
                        Ok(0) => break,
                        Ok(read) => read,
                        Err(err) if err.kind() == io::ErrorKind::Interrupted => continue,
                        Err(err) => return Err(err),
                    };
                    write_before(stream, &buffer[..read], until)?;
                }
            }
        }
    }
    stream.flush()
}

fn write_before(stream: &mut TcpStream, mut bytes: &[u8], until: Instant) -> io::Result<()> {
    while !bytes.is_empty() {
        let left = until.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err(io::ErrorKind::TimedOut.into());
        }
        stream.set_write_timeout(Some(left))?;
        match stream.write(bytes) {
            Ok(0) => return Err(io::ErrorKind::WriteZero.into()),
            Ok(written) => bytes = &bytes[written..],
            Err(err) if err.kind() == io::ErrorKind::Interrupted => {}
            Err(err) => return Err(err),
        }
    }
    Ok(())
}

/// IMF-fixdate, e.g. "Sun, 06 Nov 1994 08:49:37 GMT" (RFC 9110, section 5.6.7).
pub fn http_date(time: SystemTime) -> String {
    let secs = time.duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    let (year, month, day) = civil_from_days(days);
    const WEEKDAYS: [&str; 7] = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"];
    const MONTHS: [&str; 12] =
        ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    format!(
        "{}, {:02} {} {} {:02}:{:02}:{:02} GMT",
        WEEKDAYS[days.rem_euclid(7) as usize],
        day,
        MONTHS[(month - 1) as usize],
        year,
        rem / 3600,
        rem % 3600 / 60,
        rem % 60
    )
}

/// Days since 1970-01-01 to (year, month, day), Howard Hinnant's algorithm.
fn civil_from_days(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let month = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    let year = yoe + era * 400 + i64::from(month <= 2);
    (year, month, day)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_a_plain_get() {
        let request = parse_head(b"GET /about?x=1 HTTP/1.1\r\nHost: a\r\nAccept-Encoding: br, gzip").unwrap();
        assert_eq!(request.method, Method::Get);
        assert_eq!(request.target, "/about?x=1");
        assert_eq!(request.header("accept-encoding"), Some("br, gzip"));
        assert!(request.keep_alive);
    }

    #[test]
    fn honours_connection_close_and_http10() {
        assert!(!parse_head(b"GET / HTTP/1.1\r\nConnection: close").unwrap().keep_alive);
        assert!(!parse_head(b"GET / HTTP/1.0").unwrap().keep_alive);
        assert!(parse_head(b"GET / HTTP/1.0\r\nConnection: keep-alive").unwrap().keep_alive);
    }

    #[test]
    fn rejects_malformed_heads() {
        for head in [
            &b"GET /"[..],
            b"GET / HTTP/2.0",
            b"GET  / HTTP/1.1",
            b"GET / HTTP/1.1 extra",
            b"GET /a b HTTP/1.1",
            b"GET / HTTP/1.1\r\nno colon",
            b"GET / HTTP/1.1\r\n folded: x",
            b"GET / HTTP/1.1\r\nBad Name: x",
            b"GET / HTTP/1.1\r\nContent-Length: 5",
            b"GET / HTTP/1.1\r\nTransfer-Encoding: chunked",
            b"GET /\xff HTTP/1.1",
        ] {
            assert_eq!(parse_head(head).unwrap_err(), ReadError::Bad, "{:?}", String::from_utf8_lossy(head));
        }
    }

    #[test]
    fn other_methods_parse_but_are_marked() {
        assert_eq!(parse_head(b"DELETE / HTTP/1.1").unwrap().method, Method::Other);
        assert_eq!(parse_head(b"POST / HTTP/1.1").unwrap().method, Method::Post);
    }

    #[test]
    fn only_a_post_carries_a_body_with_one_plain_length() {
        assert_eq!(parse_head(b"POST /mcp HTTP/1.1\r\nContent-Length: 42").unwrap().content_length, 42);
        assert_eq!(parse_head(b"POST /mcp HTTP/1.1").unwrap().content_length, 0);
        assert_eq!(parse_head(b"GET / HTTP/1.1\r\nContent-Length: 0").unwrap().content_length, 0);
        for head in [
            &b"GET / HTTP/1.1\r\nContent-Length: 5"[..],
            b"POST /mcp HTTP/1.1\r\nContent-Length: 5\r\nContent-Length: 5",
            b"POST /mcp HTTP/1.1\r\nContent-Length: +5",
            b"POST /mcp HTTP/1.1\r\nContent-Length: 5, 5",
            b"POST /mcp HTTP/1.1\r\nContent-Length: ",
            b"POST /mcp HTTP/1.1\r\nContent-Length: 65537",
            b"POST /mcp HTTP/1.1\r\nContent-Length: 99999999999999999999",
            b"POST /mcp HTTP/1.1\r\nContent-Length: 5\r\nTransfer-Encoding: chunked",
        ] {
            assert_eq!(parse_head(head).unwrap_err(), ReadError::Bad, "{:?}", String::from_utf8_lossy(head));
        }
    }

    #[test]
    fn formats_http_dates() {
        assert_eq!(http_date(UNIX_EPOCH), "Thu, 01 Jan 1970 00:00:00 GMT");
        let rfc_example = UNIX_EPOCH + Duration::from_secs(784_111_777);
        assert_eq!(http_date(rfc_example), "Sun, 06 Nov 1994 08:49:37 GMT");
        let leap_day = UNIX_EPOCH + Duration::from_secs(1_709_164_800);
        assert_eq!(http_date(leap_day), "Thu, 29 Feb 2024 00:00:00 GMT");
    }
}
