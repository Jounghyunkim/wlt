//! Notes ("노트" in the sidebar): an index of titles plus one HTML file per note.
//!
//! Stored as files rather than in the webview's storage: pasted images make
//! bodies large, and the notes survive a reset of the webview data. Writes go
//! through a temp file + rename so a crash mid-save never truncates a note.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

fn notes_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("notes");
    std::fs::create_dir_all(&dir).map_err(|e| format!("cannot create {}: {e}", dir.display()))?;
    Ok(dir)
}

fn body_path(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    // Ids are generated UUIDs; anything else could escape the folder.
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
        return Err(format!("invalid note id: {id}"));
    }
    Ok(notes_dir(app)?.join(format!("{id}.html")))
}

fn write_atomic(path: &Path, data: &str) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, data).map_err(|e| format!("cannot write {}: {e}", tmp.display()))?;
    std::fs::rename(&tmp, path).map_err(|e| format!("cannot write {}: {e}", path.display()))
}

fn read_optional(path: &Path) -> Result<Option<String>, String> {
    match std::fs::read_to_string(path) {
        Ok(data) => Ok(Some(data)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("cannot read {}: {e}", path.display())),
    }
}

/// The note list (JSON written by the frontend); `None` before the first note.
#[tauri::command]
pub async fn notes_load_index(app: AppHandle) -> Result<Option<String>, String> {
    read_optional(&notes_dir(&app)?.join("index.json"))
}

#[tauri::command]
pub async fn notes_save_index(app: AppHandle, data: String) -> Result<(), String> {
    write_atomic(&notes_dir(&app)?.join("index.json"), &data)
}

#[tauri::command]
pub async fn note_load(app: AppHandle, id: String) -> Result<Option<String>, String> {
    read_optional(&body_path(&app, &id)?)
}

#[tauri::command]
pub async fn note_save(app: AppHandle, id: String, html: String) -> Result<(), String> {
    write_atomic(&body_path(&app, &id)?, &html)
}

/// Largest image file a note accepts from a drop (it is scaled down afterwards).
const MAX_IMAGE_BYTES: u64 = 40 * 1024 * 1024;

/// An image file dropped onto a note, as raw bytes (binary IPC, no base64).
/// Only local image files: the webview cannot read dropped paths by itself.
#[tauri::command]
pub async fn note_read_image(path: String) -> Result<tauri::ipc::Response, String> {
    let path = PathBuf::from(path);
    let ext = path
        .extension()
        .map(|e| e.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    if !matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp") {
        return Err(format!("not an image file: {}", path.display()));
    }
    let size = std::fs::metadata(&path)
        .map_err(|e| format!("cannot read {}: {e}", path.display()))?
        .len();
    if size > MAX_IMAGE_BYTES {
        return Err(format!("image too large ({} MB): {}", size / (1024 * 1024), path.display()));
    }
    let bytes = std::fs::read(&path).map_err(|e| format!("cannot read {}: {e}", path.display()))?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub async fn note_delete(app: AppHandle, id: String) -> Result<(), String> {
    match std::fs::remove_file(body_path(&app, &id)?) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}
