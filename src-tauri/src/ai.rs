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
    Chunk(String),
    Done,
    Error(String),
}

pub struct PreparedRequest {
    pub url: String,
    pub headers: Vec<(String, String)>,
    pub body: serde_json::Value,
}

pub fn build_provider_request(req: &AiChatRequest) -> Result<PreparedRequest, String> {
    if req.api_key.trim().is_empty() {
        return Err("Chưa nhập API Key.".to_string());
    }

    let base = req.base_url.trim_end_matches('/');
    let provider = req.provider.as_str();

    match provider {
        "gemini" => {
            let url = format!(
                "{base}/models/{}:streamGenerateContent?alt=sse&key={}",
                req.model.trim(),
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
            Ok(PreparedRequest {
                url,
                headers: vec![
                    ("Content-Type".into(), "application/json".into()),
                    (
                        "Authorization".into(),
                        format!("Bearer {}", req.api_key.trim()),
                    ),
                ],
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
    fn build_provider_request_rejects_empty_api_key() {
        let req = AiChatRequest {
            provider: "openai".into(),
            base_url: "https://api.openai.com/v1".into(),
            model: "gpt-4o-mini".into(),
            api_key: "   ".into(),
            system_prompt: "sys".into(),
            messages: vec![],
        };
        assert!(build_provider_request(&req).is_err());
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
            model: "gemini-2.5-flash".into(),
            api_key: "g-key".into(),
            system_prompt: "sys".into(),
            messages: vec![AiChatMessage {
                role: "user".into(),
                content: "hi".into(),
            }],
        })
        .unwrap();
        assert!(gemini.url.contains("gemini-2.5-flash:streamGenerateContent"));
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
