//! sheet-server: serves the built site from a folder, standard library only.
//!
//! Environment: PORT (default 80), ROOT (default /public), WORKERS (default 64).

mod files;
mod http;
#[cfg(test)]
mod http_limits_tests;
mod json;
mod mcp;
mod route;

use std::net::{TcpListener, TcpStream};
use std::panic::{self, AssertUnwindSafe};
use std::path::PathBuf;
use std::sync::mpsc::{self, Receiver, SyncSender, TrySendError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use std::{env, fs, thread};

use files::{Site, Wants};
use http::{Connection, Method, ReadError, Response};
use route::Route;

/// Time a client gets to send one request head, and to start the next one on a kept connection.
const HEAD_DEADLINE: Duration = Duration::from_secs(10);
const IDLE_TIMEOUT: Duration = Duration::from_secs(5);
/// Time a client gets to send the body of a POST, once its head is in.
const BODY_DEADLINE: Duration = Duration::from_secs(10);
/// Time to send one whole response, however slowly the client reads.
const RESPONSE_DEADLINE: Duration = Duration::from_secs(30);
/// Past this age a connection answers its current request, then closes.
const CONNECTION_LIFETIME: Duration = Duration::from_secs(60);
const MAX_REQUESTS_PER_CONNECTION: usize = 100;
/// Connections waiting for a worker; past that, new ones get a 503.
const QUEUE: usize = 256;

fn main() {
    signals::exit_on_terminate();

    let port: u16 = env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(80);
    let root = env::var("ROOT").unwrap_or_else(|_| "/public".to_string());
    let workers: usize = env::var("WORKERS").ok().and_then(|w| w.parse().ok()).filter(|&w| w > 0).unwrap_or(64);
    let root: PathBuf = match fs::canonicalize(&root) {
        Ok(path) => path,
        Err(err) => fail(&format!("root {root}: {err}")),
    };
    let site = Arc::new(Site { root });

    let listener = TcpListener::bind(("::", port))
        .or_else(|_| TcpListener::bind(("0.0.0.0", port)))
        .unwrap_or_else(|err| fail(&format!("port {port}: {err}")));
    eprintln!("sheet-server listening on port {port}, serving {}", site.root.display());

    let (sender, receiver) = mpsc::sync_channel::<TcpStream>(QUEUE);
    let receiver = Arc::new(Mutex::new(receiver));
    for _ in 0..workers {
        let receiver = Arc::clone(&receiver);
        let site = Arc::clone(&site);
        thread::spawn(move || work(&receiver, &site));
    }
    accept(&listener, &sender);
}

fn fail(message: &str) -> ! {
    eprintln!("sheet-server: {message}");
    std::process::exit(1);
}

fn accept(listener: &TcpListener, sender: &SyncSender<TcpStream>) {
    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        if let Err(TrySendError::Full(mut stream)) = sender.try_send(stream) {
            let busy = Response::text(503, "Busy, try again\n");
            let _ = http::write_response(&mut stream, busy, false, false, Duration::from_secs(1));
        }
    }
}

fn work(receiver: &Mutex<Receiver<TcpStream>>, site: &Site) {
    loop {
        let next = match receiver.lock() {
            Ok(guard) => guard.recv(),
            Err(poisoned) => poisoned.into_inner().recv(),
        };
        let Ok(stream) = next else { return };
        // A bug in one exchange drops that connection, not the worker.
        let _ = panic::catch_unwind(AssertUnwindSafe(|| serve_connection(stream, site)));
    }
}

fn serve_connection(stream: TcpStream, site: &Site) {
    let opened = Instant::now();
    let _ = stream.set_nodelay(true);
    let mut connection = Connection::new(stream);
    for served in 1..=MAX_REQUESTS_PER_CONNECTION {
        // The first head may take a while to come; a kept connection only waits a short idle time.
        let deadline = if served == 1 { HEAD_DEADLINE } else { IDLE_TIMEOUT };
        let request = match connection.read_request(deadline) {
            Ok(request) => request,
            Err(ReadError::Closed) => return,
            Err(ReadError::Bad) => {
                let response = Response::text(400, "Bad Request\n");
                let _ = http::write_response(&mut connection.stream, response, false, false, RESPONSE_DEADLINE);
                return;
            }
        };
        let keep_alive = request.keep_alive
            && served < MAX_REQUESTS_PER_CONNECTION
            && opened.elapsed() < CONNECTION_LIFETIME;
        let head_only = request.method == Method::Head;
        let body = match connection.read_body(request.content_length, BODY_DEADLINE) {
            Ok(body) => body,
            Err(_) => {
                let response = with_common(Response::text(400, "Bad Request\n"), site);
                let _ = http::write_response(&mut connection.stream, response, false, false, RESPONSE_DEADLINE);
                return;
            }
        };
        let response = answer(&request, &body, site);
        let sent = http::write_response(&mut connection.stream, response, head_only, keep_alive, RESPONSE_DEADLINE);
        if sent.is_err() || !keep_alive {
            return;
        }
    }
}

fn answer(request: &http::Request, body: &[u8], site: &Site) -> Response {
    let path = request.target.split('?').next().unwrap_or("/");
    let is_mcp = path == "/mcp";
    if request.method == Method::Post && is_mcp {
        let call = mcp::Call {
            body,
            origin: request.header("origin"),
            protocol_version: request.header("mcp-protocol-version"),
        };
        return with_common(mcp::handle(&call, site), site);
    }
    if request.method != Method::Post && request.method != Method::Other {
        match path {
            "/mcp/server-card" => return with_common(mcp::server_card(), site),
            "/.well-known/api-catalog" => return with_common(mcp::api_catalog(), site),
            _ => {}
        }
    }
    // The MCP endpoint opens no event stream; its address otherwise serves the page about it.
    let wants_stream = request.header("accept").is_some_and(|accept| accept.contains("text/event-stream") && !accept.contains("text/html"));
    if request.method == Method::Other || request.method == Method::Post || (is_mcp && wants_stream) {
        let allow = if is_mcp { "GET, HEAD, POST" } else { "GET, HEAD" };
        return with_common(Response::text(405, "Method Not Allowed\n").header("Allow", allow), site);
    }
    let wants = Wants {
        accept: request.header("accept").unwrap_or(""),
        accept_encoding: request.header("accept-encoding").unwrap_or(""),
        if_none_match: request.header("if-none-match"),
        user_agent: request.header("user-agent").unwrap_or(""),
    };
    match route::route(&request.target) {
        Route::Health => Response::text(200, "ok\n").header("Cache-Control", "no-store"),
        Route::Bad => with_common(Response::text(400, "Bad Request\n"), site),
        Route::Redirect(location) => with_common(
            Response::empty(301).header("Location", location).header("Cache-Control", "public, max-age=3600"),
            site,
        ),
        // The not-found sheet is only ever served with its 404 status.
        Route::Page(segments) if segments == ["404"] => not_found(site, &wants),
        Route::Page(segments) => match site.resolve(&segments) {
            Some(file) => site.respond(&file, 200, path, &wants),
            None => not_found(site, &wants),
        },
        Route::Hidden => not_found(site, &wants),
    }
}

fn not_found(site: &Site, wants: &Wants) -> Response {
    match site.resolve(&["404".to_string()]) {
        Some(page) => site.respond(&page, 404, "/404", wants),
        None => with_common(Response::text(404, "Not Found\n"), site),
    }
}

fn with_common(mut response: Response, site: &Site) -> Response {
    response.headers.extend(site.common_headers());
    response
}

/// SIGTERM and SIGINT end the process at once. As PID 1 in a container the default
/// action would be ignored and `docker stop` would wait for its kill timeout.
#[cfg(unix)]
mod signals {
    use std::ffi::c_int;

    const SIGINT: c_int = 2;
    const SIGTERM: c_int = 15;

    unsafe extern "C" {
        fn signal(signum: c_int, handler: extern "C" fn(c_int)) -> usize;
        fn _exit(status: c_int) -> !;
    }

    extern "C" fn on_terminate(_signum: c_int) {
        // SAFETY: _exit is async-signal-safe and takes no lock.
        unsafe { _exit(0) }
    }

    pub fn exit_on_terminate() {
        // SAFETY: installs a handler that only calls an async-signal-safe function.
        unsafe {
            signal(SIGTERM, on_terminate);
            signal(SIGINT, on_terminate);
        }
    }
}

#[cfg(not(unix))]
mod signals {
    pub fn exit_on_terminate() {}
}
