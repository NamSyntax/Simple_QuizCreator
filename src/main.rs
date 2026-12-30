use axum::{
    Router,
    http::{HeaderMap, StatusCode, Uri, header},
    response::{IntoResponse, Response},
    routing::get,
};
use std::{env, process::ExitCode};
use tokio::net::TcpListener;

fn find(path: &str) -> Option<(&'static str, &'static [u8])> {
    let path = if path == "/" { "/index.html" } else { path };
    include!(concat!(env!("OUT_DIR"), "/assets.rs"))
}

async fn asset(uri: Uri, headers: HeaderMap, host: &str) -> Response {
    if headers.get(header::HOST).and_then(|v| v.to_str().ok()) != Some(host) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    const POLICY: &str = concat!(
        "default-src 'self'; script-src 'self'; style-src 'self'; ",
        "font-src 'self'; img-src 'self' data:; base-uri 'none'; ",
        "object-src 'none'; frame-ancestors 'none'; form-action 'none'",
    );
    let Some((mime, bytes)) = find(uri.path()) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let headers = [
        (header::CONTENT_TYPE, mime),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (header::CACHE_CONTROL, "no-cache"),
        (header::CONTENT_SECURITY_POLICY, POLICY),
    ];
    (headers, bytes).into_response()
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> ExitCode {
    let port = env::var("FLIPMARK_PORT").unwrap_or_else(|_| "4277".into());
    let Ok(port) = port.parse::<u16>() else {
        eprintln!("FLIPMARK_PORT must be a number between 0 and 65535.");
        return ExitCode::FAILURE;
    };
    let listener = match TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, port)).await {
        Ok(socket) => socket,
        Err(error) => {
            eprintln!(
                "Cannot listen on 127.0.0.1:{port}. {error}\nClose the other process or set FLIPMARK_PORT. Each port has its own library."
            );
            return ExitCode::FAILURE;
        }
    };
    let host = listener.local_addr().expect("bound address").to_string();
    println!("Open http://{host}/ in your browser. Press Ctrl+C to stop.");
    let app = Router::new().fallback(get(move |uri: Uri, headers: HeaderMap| async move {
        asset(uri, headers, &host).await
    }));
    if let Err(error) = axum::serve(listener, app).await {
        eprintln!("Server stopped. {error}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn routes_only_embedded_files() {
        assert_eq!(find("/"), find("/index.html"));
        assert!(find("/").unwrap().0.starts_with("text/html"));
        assert_eq!(find("/mark.svg").unwrap().0, "image/svg+xml");
        assert!(find("/Cargo.toml").is_none());
        assert!(find("/../Cargo.toml").is_none());
    }
    #[tokio::test]
    async fn requires_loopback_host() {
        let headers = HeaderMap::new();
        assert_eq!(
            asset(Uri::from_static("/"), headers, "127.0.0.1:4277")
                .await
                .status(),
            StatusCode::BAD_REQUEST
        );
    }
}
