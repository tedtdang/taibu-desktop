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

pub struct KeyringSecretStore {
    service: String,
    user: String,
}

impl KeyringSecretStore {
    pub fn new(service: impl Into<String>, user: impl Into<String>) -> Self {
        Self {
            service: service.into(),
            user: user.into(),
        }
    }

    fn keychain_entry(&self) -> Result<keyring::Entry, String> {
        if !KEYCHAIN_SUPPORTED {
            // keyring v3 silently falls back to a non-persistent mock store on other platforms,
            // which would lose the key. Report unsupported so callers keep it in settings.json.
            return Err("keychain not supported on this platform".to_string());
        }
        keyring::Entry::new(&self.service, &self.user)
            .map_err(|e| format!("keyring entry error: {e}"))
    }
}

impl Default for KeyringSecretStore {
    fn default() -> Self {
        Self::new(KEYRING_SERVICE, KEYRING_USER)
    }
}

pub trait SecretStore {
    fn get(&self) -> Result<Option<String>, String>;
    fn set(&self, secret: &str) -> Result<(), String>;
    fn delete(&self) -> Result<(), String>;
}

const KEYRING_SERVICE: &str = "taibu-desktop";
const KEYRING_USER: &str = "api-key";

const KEYCHAIN_SUPPORTED: bool = cfg!(any(target_os = "windows", target_os = "macos"));

impl SecretStore for KeyringSecretStore {
    fn get(&self) -> Result<Option<String>, String> {
        let entry = self.keychain_entry()?;
        match entry.get_password() {
            Ok(pw) => Ok(Some(pw)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("keyring get error: {e}")),
        }
    }

    fn set(&self, secret: &str) -> Result<(), String> {
        let entry = self.keychain_entry()?;
        entry
            .set_password(secret)
            .map_err(|e| format!("keyring set error: {e}"))
    }

    fn delete(&self) -> Result<(), String> {
        let entry = self.keychain_entry()?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("keyring delete error: {e}")),
        }
    }
}

pub fn split_secret(mut settings: serde_json::Value) -> (serde_json::Value, Option<String>) {
    let api_key = settings
        .as_object_mut()
        .and_then(|obj| obj.remove("apiKey"))
        .and_then(|v| v.as_str().map(str::to_string))
        .filter(|s| !s.is_empty());
    (settings, api_key)
}

pub fn merge_secret(mut settings: serde_json::Value, api_key: Option<String>) -> serde_json::Value {
    if let (Some(obj), Some(key)) = (settings.as_object_mut(), api_key) {
        if !key.is_empty() {
            obj.insert("apiKey".to_string(), serde_json::Value::String(key));
        }
    }
    settings
}

pub fn load_settings_with_store(
    path: &Path,
    store: &dyn SecretStore,
) -> Result<serde_json::Value, String> {
    if !path.exists() {
        return Ok(serde_json::Value::Null);
    }
    let raw = read_json_or_default::<serde_json::Value>(path);
    let (clean, legacy_key) = split_secret(raw.clone());
    if let Some(key) = legacy_key {
        match store.set(&key) {
            Ok(()) => {
                if let Err(e) = write_json(path, &clean) {
                    eprintln!("[taibu-desktop] Cảnh báo: không thể ghi lại settings.json sau di trú ({e})");
                }
                return Ok(merge_secret(clean, Some(key)));
            }
            Err(e) => {
                eprintln!("[taibu-desktop] Cảnh báo: không thể di trú API key sang keychain ({e}), giữ nguyên trong settings.json");
                return Ok(raw);
            }
        }
    }
    match store.get() {
        Ok(key) => Ok(merge_secret(clean, key)),
        Err(e) => {
            eprintln!("[taibu-desktop] Cảnh báo: không thể đọc API key từ keychain ({e})");
            Ok(clean)
        }
    }
}

pub fn save_settings_with_store(
    path: &Path,
    settings: serde_json::Value,
    store: &dyn SecretStore,
) -> Result<(), String> {
    let (clean, api_key) = split_secret(settings.clone());
    match api_key {
        Some(ref key) if !key.is_empty() => {
            if let Err(e) = store.set(key) {
                eprintln!("[taibu-desktop] Cảnh báo: không thể lưu API key vào keychain ({e}), dự phòng lưu vào settings.json");
                return write_json(path, &settings);
            }
        }
        _ => {
            if let Err(e) = store.delete() {
                eprintln!("[taibu-desktop] Cảnh báo: không thể xóa API key khỏi keychain ({e})");
            }
        }
    }
    write_json(path, &clean)
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<serde_json::Value, String> {
    let path = data_dir(&app)?.join("settings.json");
    load_settings_with_store(&path, &KeyringSecretStore::default())
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: serde_json::Value) -> Result<(), String> {
    let path = data_dir(&app)?.join("settings.json");
    save_settings_with_store(&path, settings, &KeyringSecretStore::default())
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

    use std::cell::RefCell;

    struct MockSecretStore {
        secret: RefCell<Option<String>>,
        fail_get: bool,
        fail_set: bool,
    }

    impl MockSecretStore {
        fn new(initial: Option<&str>) -> Self {
            Self {
                secret: RefCell::new(initial.map(str::to_string)),
                fail_get: false,
                fail_set: false,
            }
        }
    }

    impl SecretStore for MockSecretStore {
        fn get(&self) -> Result<Option<String>, String> {
            if self.fail_get {
                return Err("mock get error".to_string());
            }
            Ok(self.secret.borrow().clone())
        }

        fn set(&self, secret: &str) -> Result<(), String> {
            if self.fail_set {
                return Err("mock set error".to_string());
            }
            *self.secret.borrow_mut() = Some(secret.to_string());
            Ok(())
        }

        fn delete(&self) -> Result<(), String> {
            *self.secret.borrow_mut() = None;
            Ok(())
        }
    }

    #[test]
    fn save_and_load_roundtrip_stores_key_in_secret_store_not_json() {
        let path = std::env::temp_dir().join("taibu_keychain_roundtrip.json");
        let _ = fs::remove_file(&path);
        let store = MockSecretStore::new(None);
        let input = serde_json::json!({
            "provider": "gemini",
            "model": "gemini-3.6-flash",
            "apiKey": "secret-123"
        });

        save_settings_with_store(&path, input, &store).unwrap();

        let on_disk: serde_json::Value = read_json_or_default(&path);
        assert!(on_disk.get("apiKey").is_none());
        assert_eq!(store.secret.borrow().as_deref(), Some("secret-123"));

        let loaded = load_settings_with_store(&path, &store).unwrap();
        assert_eq!(loaded.get("apiKey").and_then(|v| v.as_str()), Some("secret-123"));
        assert_eq!(loaded.get("provider").and_then(|v| v.as_str()), Some("gemini"));
        let _ = fs::remove_file(&path);
    }

    #[test]
    fn load_migrates_legacy_plaintext_api_key_and_rewrites_json() {
        let path = std::env::temp_dir().join("taibu_keychain_migrate.json");
        let legacy = serde_json::json!({
            "provider": "openrouter",
            "apiKey": "legacy-key-456"
        });
        write_json(&path, &legacy).unwrap();
        let store = MockSecretStore::new(None);

        let loaded = load_settings_with_store(&path, &store).unwrap();
        assert_eq!(loaded.get("apiKey").and_then(|v| v.as_str()), Some("legacy-key-456"));
        assert_eq!(store.secret.borrow().as_deref(), Some("legacy-key-456"));

        let on_disk: serde_json::Value = read_json_or_default(&path);
        assert!(on_disk.get("apiKey").is_none());
        let _ = fs::remove_file(&path);
    }

    #[test]
    fn save_empty_api_key_deletes_secret_store_entry() {
        let path = std::env::temp_dir().join("taibu_keychain_delete.json");
        let store = MockSecretStore::new(Some("old-key"));
        let input = serde_json::json!({
            "provider": "openrouter",
            "apiKey": ""
        });

        save_settings_with_store(&path, input, &store).unwrap();
        assert!(store.secret.borrow().is_none());
        let _ = fs::remove_file(&path);
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    #[test]
    fn real_store_on_unsupported_platform_keeps_key_in_json() {
        let path = std::env::temp_dir().join("taibu_keychain_unsupported.json");
        let _ = fs::remove_file(&path);
        let input = serde_json::json!({ "provider": "gemini", "apiKey": "linux-key" });
        save_settings_with_store(&path, input, &KeyringSecretStore::default()).unwrap();
        let loaded = load_settings_with_store(&path, &KeyringSecretStore::default()).unwrap();
        assert_eq!(loaded.get("apiKey").and_then(|v| v.as_str()), Some("linux-key"));
        let _ = fs::remove_file(&path);
    }

    #[test]
    fn save_and_load_fallback_to_json_when_secret_store_fails() {
        let path = std::env::temp_dir().join("taibu_keychain_fallback.json");
        let _ = fs::remove_file(&path);
        let mut store = MockSecretStore::new(None);
        store.fail_set = true;
        store.fail_get = true;

        let input = serde_json::json!({
            "provider": "gemini",
            "apiKey": "fallback-key-789"
        });
        save_settings_with_store(&path, input, &store).unwrap();

        let on_disk: serde_json::Value = read_json_or_default(&path);
        assert_eq!(
            on_disk.get("apiKey").and_then(|v| v.as_str()),
            Some("fallback-key-789")
        );

        let loaded = load_settings_with_store(&path, &store).unwrap();
        assert_eq!(
            loaded.get("apiKey").and_then(|v| v.as_str()),
            Some("fallback-key-789")
        );
        let _ = fs::remove_file(&path);
    }

    #[cfg(target_os = "windows")]
    #[test]
    #[ignore]
    fn windows_credential_manager_roundtrip_and_delete() {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let user = format!("test-api-key-{nanos}");
        let service = "taibu-desktop-test";
        let path = std::env::temp_dir().join(format!("taibu_win_keychain_{nanos}.json"));
        let _ = fs::remove_file(&path);

        let store1 = KeyringSecretStore::new(service, &user);
        let input = serde_json::json!({
            "provider": "gemini",
            "apiKey": "win-real-secret-999"
        });
        save_settings_with_store(&path, input, &store1).unwrap();

        let on_disk: serde_json::Value = read_json_or_default(&path);
        assert!(on_disk.get("apiKey").is_none());

        let store2 = KeyringSecretStore::new(service, &user);
        let loaded = load_settings_with_store(&path, &store2).unwrap();
        assert_eq!(
            loaded.get("apiKey").and_then(|v| v.as_str()),
            Some("win-real-secret-999")
        );

        let empty_input = serde_json::json!({
            "provider": "gemini",
            "apiKey": ""
        });
        save_settings_with_store(&path, empty_input, &store2).unwrap();
        assert_eq!(store2.get().unwrap(), None);

        let _ = store2.delete();
        let _ = fs::remove_file(&path);
    }
}

