use futures_util::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiChatRequest {
    pub provider: String,
    pub base_url: String,
    pub model: String,
    pub api_key: String,
    pub system_prompt: String,
    pub messages: Vec<AiChatMessage>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
pub enum AiStreamEvent {
    Model(String),
    Chunk(String),
    Done,
    Error(String),
}

pub fn resolve_served_model(
    headers: &reqwest::header::HeaderMap,
    fallback_model: &str,
) -> String {
    headers
        .get("x-taibu-model")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| fallback_model.trim().to_string())
}

pub struct PreparedRequest {
    pub url: String,
    pub headers: Vec<(String, String)>,
    pub body: serde_json::Value,
}

const BUILTIN_PROXY_HOST: &str = "taibu-proxy.dtnghia1987.workers.dev";

fn is_builtin_proxy(base_url: &str) -> bool {
    base_url.contains(BUILTIN_PROXY_HOST)
}

pub fn build_provider_request(req: &AiChatRequest) -> Result<PreparedRequest, String> {
    let using_proxy = is_builtin_proxy(&req.base_url);
    if req.api_key.trim().is_empty() && !using_proxy {
        return Err("Chưa nhập API Key.".to_string());
    }

    let base = req.base_url.trim_end_matches('/');
    let provider = req.provider.as_str();

    match provider {
        "gemini" => {
            let trimmed = req.model.trim();
            let model_name = trimmed.strip_prefix("models/").unwrap_or(trimmed);
            if model_name.is_empty() {
                return Err("Tên model Gemini không được để trống.".to_string());
            }
            let url = format!(
                "{base}/models/{model_name}:streamGenerateContent?alt=sse&key={}",
                req.api_key.trim()
            );
            let contents: Vec<serde_json::Value> = req
                .messages
                .iter()
                .map(|m| {
                    let role = if m.role == "assistant" { "model" } else { "user" };
                    serde_json::json!({
                        "role": role,
                        "parts": [{ "text": m.content }]
                    })
                })
                .collect();
            let body = serde_json::json!({
                "system_instruction": { "parts": [{ "text": req.system_prompt }] },
                "contents": contents
            });
            Ok(PreparedRequest {
                url,
                headers: vec![("Content-Type".into(), "application/json".into())],
                body,
            })
        }
        "anthropic" => {
            let url = format!("{base}/messages");
            let messages: Vec<serde_json::Value> = req
                .messages
                .iter()
                .map(|m| {
                    serde_json::json!({
                        "role": m.role,
                        "content": m.content
                    })
                })
                .collect();
            let body = serde_json::json!({
                "model": req.model.trim(),
                "max_tokens": 4096,
                "stream": true,
                "system": req.system_prompt,
                "messages": messages
            });
            Ok(PreparedRequest {
                url,
                headers: vec![
                    ("Content-Type".into(), "application/json".into()),
                    ("x-api-key".into(), req.api_key.trim().to_string()),
                    ("anthropic-version".into(), "2023-06-01".into()),
                ],
                body,
            })
        }
        _ => {
            let url = format!("{base}/chat/completions");
            let mut messages = vec![serde_json::json!({
                "role": "system",
                "content": req.system_prompt
            })];
            for m in &req.messages {
                messages.push(serde_json::json!({
                    "role": m.role,
                    "content": m.content
                }));
            }
            let body = serde_json::json!({
                "model": req.model.trim(),
                "stream": true,
                "messages": messages
            });
            let mut headers = vec![("Content-Type".into(), "application/json".into())];
            if !req.api_key.trim().is_empty() {
                headers.push((
                    "Authorization".into(),
                    format!("Bearer {}", req.api_key.trim()),
                ));
            }
            Ok(PreparedRequest {
                url,
                headers,
                body,
            })
        }
    }
}

pub fn extract_sse_delta(provider: &str, line: &str) -> Option<String> {
    let payload = line.strip_prefix("data:")?.trim();
    if payload.is_empty() || payload == "[DONE]" {
        return None;
    }
    let json: serde_json::Value = serde_json::from_str(payload).ok()?;
    match provider {
        "gemini" => json
            .get("candidates")?
            .get(0)?
            .get("content")?
            .get("parts")?
            .get(0)?
            .get("text")?
            .as_str()
            .map(|s| s.to_string()),
        "anthropic" => {
            if json.get("type")?.as_str()? == "content_block_delta" {
                json.get("delta")?
                    .get("text")?
                    .as_str()
                    .map(|s| s.to_string())
            } else {
                None
            }
        }
        _ => json
            .get("choices")?
            .get(0)?
            .get("delta")?
            .get("content")?
            .as_str()
            .map(|s| s.to_string()),
    }
}

#[tauri::command]
pub async fn list_provider_models(
    provider: String,
    base_url: String,
    api_key: String,
) -> Result<Vec<String>, String> {
    let using_proxy = is_builtin_proxy(&base_url);
    if api_key.trim().is_empty() && !using_proxy {
        return Err("Vui lòng nhập API Key trước khi tải danh sách model.".to_string());
    }

    let base = base_url.trim_end_matches('/');
    let key = api_key.trim();
    let client = Client::new();

    let resp = match provider.as_str() {
        "gemini" => {
            let url = format!("{base}/models?key={key}");
            client.get(&url).send().await
        }
        "anthropic" => {
            let url = format!("{base}/models");
            client
                .get(&url)
                .header("x-api-key", key)
                .header("anthropic-version", "2023-06-01")
                .send()
                .await
        }
        _ => {
            let url = format!("{base}/models");
            let mut req_builder = client.get(&url);
            if !key.is_empty() {
                req_builder = req_builder.header("Authorization", format!("Bearer {key}"));
            }
            req_builder.send().await
        }
    }
    .map_err(|e| format!("Lỗi kết nối lấy danh sách model: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("API trả về lỗi HTTP {status}: {text}"));
    }

    let json: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("Lỗi đọc JSON danh sách model: {e}"))?;

    let mut models: Vec<String> = match provider.as_str() {
        "gemini" => json
            .get("models")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter(|m| {
                        m.get("supportedGenerationMethods")
                            .and_then(|s| s.as_array())
                            .map(|methods| {
                                methods
                                    .iter()
                                    .any(|x| x.as_str() == Some("generateContent"))
                            })
                            .unwrap_or(true)
                    })
                    .filter_map(|m| m.get("name").and_then(|n| n.as_str()))
                    .map(|s| s.trim_start_matches("models/").to_string())
                    .collect()
            })
            .unwrap_or_default(),
        _ => json
            .get("data")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|m| m.get("id").and_then(|n| n.as_str()))
                    .map(|s| s.to_string())
                    .collect()
            })
            .unwrap_or_default(),
    };

    models.sort_by(|a, b| {
        let rank = |s: &str| -> u8 {
            if s.starts_with("gemini-") && s.contains("flash") {
                0
            } else if s.starts_with("gemini-") && s.contains("pro") {
                1
            } else if s.starts_with("gemini-") {
                2
            } else {
                3
            }
        };
        rank(a).cmp(&rank(b)).then_with(|| a.cmp(b))
    });
    Ok(models)
}

#[tauri::command]
pub async fn send_ai_chat(
    request: AiChatRequest,
    on_event: Channel<AiStreamEvent>,
) -> Result<(), String> {
    let prepared = match build_provider_request(&request) {
        Ok(p) => p,
        Err(e) => {
            let _ = on_event.send(AiStreamEvent::Error(e.clone()));
            return Err(e);
        }
    };

    let client = Client::new();
    let mut builder = client.post(&prepared.url).json(&prepared.body);
    for (k, v) in prepared.headers {
        builder = builder.header(k, v);
    }

    let response = builder.send().await.map_err(|e| {
        let msg = format!("Lỗi kết nối tới AI provider: {e}");
        let _ = on_event.send(AiStreamEvent::Error(msg.clone()));
        msg
    })?;

    if !response.status().is_success() {
        let status = response.status();
        let body_text = response.text().await.unwrap_or_default();
        let msg = format!("AI API trả về lỗi HTTP {status}: {body_text}");
        let _ = on_event.send(AiStreamEvent::Error(msg.clone()));
        return Err(msg);
    }

    let served_model = resolve_served_model(response.headers(), &request.model);
    let _ = on_event.send(AiStreamEvent::Model(served_model));

    let mut stream = response.bytes_stream();
    let mut buffer = String::new();
    while let Some(chunk_res) = stream.next().await {
        let bytes = chunk_res.map_err(|e| {
            let msg = format!("Lỗi đọc luồng dữ liệu AI: {e}");
            let _ = on_event.send(AiStreamEvent::Error(msg.clone()));
            msg
        })?;
        buffer.push_str(&String::from_utf8_lossy(&bytes));
        while let Some(pos) = buffer.find('\n') {
            let line = buffer[..pos].trim().to_string();
            buffer = buffer[pos + 1..].to_string();
            if let Some(delta) = extract_sse_delta(&request.provider, &line) {
                let _ = on_event.send(AiStreamEvent::Chunk(delta));
            }
        }
    }

    let _ = on_event.send(AiStreamEvent::Done);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_served_model_prefers_header_and_falls_back_to_request_model() {
        let mut headers = reqwest::header::HeaderMap::new();
        assert_eq!(
            resolve_served_model(&headers, " gemini-3.6-flash "),
            "gemini-3.6-flash"
        );

        headers.insert(
            "x-taibu-model",
            reqwest::header::HeaderValue::from_static("nvidia/nemotron-3-ultra-550b-a55b:free"),
        );
        assert_eq!(
            resolve_served_model(&headers, "gemini-3.6-flash"),
            "nvidia/nemotron-3-ultra-550b-a55b:free"
        );
    }

    #[test]
    fn build_provider_request_rejects_empty_api_key_unless_builtin_proxy() {
        let req = AiChatRequest {
            provider: "openai".into(),
            base_url: "https://api.openai.com/v1".into(),
            model: "gpt-4o-mini".into(),
            api_key: "   ".into(),
            system_prompt: "sys".into(),
            messages: vec![],
        };
        assert!(build_provider_request(&req).is_err());

        let proxy_req = AiChatRequest {
            provider: "openrouter".into(),
            base_url: "https://taibu-proxy.dtnghia1987.workers.dev".into(),
            model: "google/gemma-4-31b-it:free".into(),
            api_key: "".into(),
            system_prompt: "sys".into(),
            messages: vec![],
        };
        assert!(build_provider_request(&proxy_req).is_ok());
    }

    #[test]
    fn build_provider_request_formats_openai_gemini_and_anthropic() {
        let openai = build_provider_request(&AiChatRequest {
            provider: "openai".into(),
            base_url: "https://api.openai.com/v1".into(),
            model: "gpt-4o-mini".into(),
            api_key: "sk-test".into(),
            system_prompt: "sys".into(),
            messages: vec![AiChatMessage {
                role: "user".into(),
                content: "hi".into(),
            }],
        })
        .unwrap();
        assert_eq!(openai.url, "https://api.openai.com/v1/chat/completions");

        let gemini = build_provider_request(&AiChatRequest {
            provider: "gemini".into(),
            base_url: "https://generativelanguage.googleapis.com/v1beta".into(),
            model: "models/gemini-2.5-flash".into(),
            api_key: "g-key".into(),
            system_prompt: "sys".into(),
            messages: vec![AiChatMessage {
                role: "user".into(),
                content: "hi".into(),
            }],
        })
        .unwrap();
        assert!(gemini.url.contains("/models/gemini-2.5-flash:streamGenerateContent"));
        assert!(!gemini.url.contains("models/models/"));
        assert!(gemini.url.contains("alt=sse"));

        let claude = build_provider_request(&AiChatRequest {
            provider: "anthropic".into(),
            base_url: "https://api.anthropic.com/v1".into(),
            model: "claude-sonnet-4-20250514".into(),
            api_key: "c-key".into(),
            system_prompt: "sys".into(),
            messages: vec![AiChatMessage {
                role: "user".into(),
                content: "hi".into(),
            }],
        })
        .unwrap();
        assert_eq!(claude.url, "https://api.anthropic.com/v1/messages");
    }

    #[test]
    fn extract_sse_delta_parses_all_three_providers() {
        let oa = r#"data: {"choices":[{"delta":{"content":"Xin chào"}}]}"#;
        assert_eq!(extract_sse_delta("openai", oa).as_deref(), Some("Xin chào"));

        let gm = r#"data: {"candidates":[{"content":{"parts":[{"text":"Bát Tự"}]}}]}"#;
        assert_eq!(extract_sse_delta("gemini", gm).as_deref(), Some("Bát Tự"));

        let an = r#"data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Tử Vi"}}"#;
        assert_eq!(extract_sse_delta("anthropic", an).as_deref(), Some("Tử Vi"));
    }
}
