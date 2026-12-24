use tauri::Manager;

mod ai;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_focus();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::load_profiles,
            storage::save_profiles,
            storage::load_settings,
            storage::save_settings,
            storage::load_chat_history,
            storage::save_chat_history,
            ai::list_provider_models,
            ai::send_ai_chat,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
