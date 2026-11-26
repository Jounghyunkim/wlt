//! Pasting a clipboard image (e.g. a Windows screenshot) into a terminal: the
//! image is stored as a file the program in the terminal can read — a temp file
//! for local shells, an SFTP upload for SSH sessions — and its path is pasted.
//! CLI tools that take image paths (Claude Code, etc.) then pick it up.

use std::path::PathBuf;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{Duration, SystemTime};

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager};

use crate::files::SftpManager;

/// Local temp files older than this are swept on the next paste.
const LOCAL_MAX_AGE: Duration = Duration::from_secs(24 * 60 * 60);
/// Clipboard images are a few MB; refuse anything absurd.
const MAX_BYTES: usize = 64 * 1024 * 1024;

fn local_dir() -> PathBuf {
    std::env::temp_dir().join("wlt-clipboard")
}

fn file_name(ext: &str) -> String {
    static SEQ: AtomicU32 = AtomicU32::new(0);
    let seq = SEQ.fetch_add(1, Ordering::Relaxed);
    let nanos = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|d| d.subsec_nanos())
        .unwrap_or(0);
    let tag = (nanos ^ seq.wrapping_mul(0x9E37_79B9)) & 0xffff;
    format!("wlt-clip-{}-{tag:04x}.{ext}", chrono::Local::now().format("%Y%m%d-%H%M%S"))
}

/// Removes local clipboard images older than [`LOCAL_MAX_AGE`].
fn sweep_local(dir: &std::path::Path) {
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let old = entry
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.elapsed().ok())
            .is_some_and(|age| age > LOCAL_MAX_AGE);
        if old {
            let _ = std::fs::remove_file(entry.path());
        }
    }
}

/// Deletes every local clipboard image (on app exit).
pub fn cleanup_local() {
    let _ = std::fs::remove_dir_all(local_dir());
}

/// Body: the raw image bytes. Headers: `x-ext` (png, jpg, …) and, for SSH tabs,
/// `x-conn-id` (the terminal session to upload into). Returns the file's path.
#[tauri::command]
pub async fn clip_save_image(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(data) = request.body() else {
        return Err("expected raw image bytes".into());
    };
    if data.is_empty() || data.len() > MAX_BYTES {
        return Err(format!("unsupported image size: {} bytes", data.len()));
    }
    let header = |key: &str| request.headers().get(key).and_then(|v| v.to_str().ok()).map(str::to_string);
    let ext = match header("x-ext").as_deref() {
        Some("jpg" | "jpeg") => "jpg",
        Some("gif") => "gif",
        Some("bmp") => "bmp",
        Some("webp") => "webp",
        _ => "png",
    };
    let name = file_name(ext);

    match header("x-conn-id") {
        Some(conn_id) => app.state::<SftpManager>().upload_clip(&conn_id, &name, data).await,
        None => {
            let dir = local_dir();
            tokio::fs::create_dir_all(&dir).await.map_err(|e| format!("{}: {e}", dir.display()))?;
            sweep_local(&dir);
            let path = dir.join(&name);
            tokio::fs::write(&path, data).await.map_err(|e| format!("{}: {e}", path.display()))?;
            // %TEMP% can be an 8.3 short path (C:\Users\JOHNDO~1\…), which WSL can't open.
            let full = std::fs::canonicalize(&path).unwrap_or(path).to_string_lossy().into_owned();
            Ok(match full.strip_prefix(r"\\?\") {
                Some(rest) if rest.starts_with(r"UNC\") => format!(r"\\{}", &rest[4..]),
                Some(rest) => rest.to_string(),
                None => full,
            })
        }
    }
}
