use bytes::BytesMut;
use futures_util::StreamExt;
use reqwest::Client;
use std::sync::Arc;
use tokio::sync::watch;

const MAX_BUFFER_BYTES: usize = 2 * 1024 * 1024;
const TRIM_KEEP_BYTES: usize = 64 * 1024;

/// Finds a two-byte JPEG marker (e.g., SOI 0xFF 0xD8 or EOI 0xFF 0xD9) starting at `from`.
pub fn find_jpeg_marker(buf: &[u8], a: u8, b: u8, from: usize) -> Option<usize> {
    if buf.len() < from + 2 {
        return None;
    }
    buf[from..].windows(2).position(|w| w[0] == a && w[1] == b).map(|i| i + from)
}

/// Extracts complete JPEG frames from a mutable byte buffer, leaving any partial tail in place.
pub fn extract_jpeg_frames(buffer: &mut BytesMut) -> Vec<Vec<u8>> {
    let mut frames = Vec::new();
    loop {
        let Some(soi) = find_jpeg_marker(buffer, 0xFF, 0xD8, 0) else {
            if !buffer.is_empty() {
                let last = buffer[buffer.len() - 1];
                buffer.clear();
                if last == 0xFF {
                    buffer.extend_from_slice(&[0xFF]);
                }
            }
            break;
        };
        if soi > 0 {
            let _ = buffer.split_to(soi);
        }
        let Some(eoi) = find_jpeg_marker(buffer, 0xFF, 0xD9, 2) else {
            break;
        };
        let frame = buffer.split_to(eoi + 2).to_vec();
        frames.push(frame);
    }

    if buffer.len() > MAX_BUFFER_BYTES {
        let excess = buffer.len() - TRIM_KEEP_BYTES;
        let _ = buffer.split_to(excess);
    }
    frames
}

/// Streams MJPEG from `url` and invokes `on_frame` with the latest JPEG bytes,
/// dropping stale intermediate frames if a burst arrives in a single chunk.
pub async fn run_mjpeg_stream<F>(
    client: Client,
    url: String,
    mut stop_rx: watch::Receiver<bool>,
    on_frame: Arc<F>,
) where
    F: Fn(Vec<u8>) + Send + Sync + 'static,
{
    let mut backoff_ms = 500u64;
    while !*stop_rx.borrow() {
        let req = client
            .get(&url)
            .header("Accept", "multipart/x-mixed-replace, image/jpeg, */*");

        match req.send().await {
            Ok(resp) if resp.status().is_success() => {
                backoff_ms = 500;
                let mut stream = resp.bytes_stream();
                let mut buffer = BytesMut::with_capacity(64 * 1024);

                loop {
                    tokio::select! {
                        _ = stop_rx.changed() => {
                            if *stop_rx.borrow() {
                                return;
                            }
                        }
                        chunk = stream.next() => {
                            match chunk {
                                Some(Ok(bytes)) => {
                                    buffer.extend_from_slice(&bytes);
                                    let frames = extract_jpeg_frames(&mut buffer);
                                    if let Some(latest) = frames.into_iter().last() {
                                        on_frame(latest);
                                    }
                                }
                                Some(Err(_)) | None => break,
                            }
                        }
                    }
                }
            }
            _ => {}
        }

        tokio::select! {
            _ = stop_rx.changed() => {
                if *stop_rx.borrow() {
                    return;
                }
            }
            _ = tokio::time::sleep(std::time::Duration::from_millis(backoff_ms)) => {}
        }
        backoff_ms = (backoff_ms * 2).min(5000);
    }
}
