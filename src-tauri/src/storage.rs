use serde::{de::DeserializeOwned, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

pub fn read_json_or_default<T: DeserializeOwned + Default>(path: &Path) -> T {
    let Ok(raw) = fs::read_to_string(path) else {
        return T::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Không thể tạo thư mục dữ liệu: {e}"))?;
    }
    let content =
        serde_json::to_string_pretty(value).map_err(|e| format!("Lỗi serialize JSON: {e}"))?;
    fs::write(path, content).map_err(|e| format!("Không thể ghi file dữ liệu: {e}"))
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("Không tìm thấy thư mục app_data_dir: {e}"))
}

#[tauri::command]
pub fn load_profiles(app: AppHandle) -> Result<serde_json::Value, String> {
    let path = data_dir(&app)?.join("profiles.json");
    Ok(read_json_or_default::<Vec<serde_json::Value>>(&path).into())
}

#[tauri::command]
pub fn save_profiles(app: AppHandle, profiles: serde_json::Value) -> Result<(), String> {
    let path = data_dir(&app)?.join("profiles.json");
    write_json(&path, &profiles)
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<serde_json::Value, String> {
    let path = data_dir(&app)?.join("settings.json");
    if !path.exists() {
        return Ok(serde_json::Value::Null);
    }
    Ok(read_json_or_default::<serde_json::Value>(&path))
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: serde_json::Value) -> Result<(), String> {
    let path = data_dir(&app)?.join("settings.json");
    write_json(&path, &settings)
}

#[tauri::command]
pub fn load_chat_history(app: AppHandle, profile_id: String) -> Result<serde_json::Value, String> {
    let safe_id: String = profile_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    let path = data_dir(&app)?
        .join("chats")
        .join(format!("{safe_id}.json"));
    Ok(read_json_or_default::<Vec<serde_json::Value>>(&path).into())
}

#[tauri::command]
pub fn save_chat_history(
    app: AppHandle,
    profile_id: String,
    messages: serde_json::Value,
) -> Result<(), String> {
    let safe_id: String = profile_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    let path = data_dir(&app)?
        .join("chats")
        .join(format!("{safe_id}.json"));
    write_json(&path, &messages)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn read_json_or_default_handles_missing_and_corrupt_files() {
        let missing = PathBuf::from("non_existent_taibu_file_12345.json");
        let v: Vec<String> = read_json_or_default(&missing);
        assert!(v.is_empty());

        let tmp = std::env::temp_dir().join("taibu_corrupt_test.json");
        fs::write(&tmp, "{not valid json").unwrap();
        let v2: Vec<String> = read_json_or_default(&tmp);
        assert!(v2.is_empty());
        let _ = fs::remove_file(&tmp);
    }
}
