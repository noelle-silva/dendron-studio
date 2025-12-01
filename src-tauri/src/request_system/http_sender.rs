//! # http_sender 模块
//!
//! 功能：发送 HTTP 请求到 OpenAI API
//! 输入：ChatRequest / url, api_key, timeout
//! 输出：Result<ChatResponse, RequestError> / Result<reqwest::Response, RequestError>

use crate::request_system::api_models::{ChatRequest, ChatResponse, ModelsResponse};
use crate::request_system::error_handler::RequestError;
use crate::request_system::timeout_control::TimeoutConfig;

pub async fn send_request(
    request: ChatRequest,
    api_key: String,
    base_url: String,
    timeout: TimeoutConfig,
) -> Result<ChatResponse, RequestError> {
    let mut client_builder = reqwest::Client::builder()
        .connect_timeout(timeout.connect_timeout)
        .timeout(timeout.total_timeout);

    if let Some(read_timeout) = timeout.read_timeout {
        client_builder = client_builder.read_timeout(read_timeout);
    }

    let client = client_builder
        .build()
        .map_err(|e| RequestError::NetworkError(e.to_string()))?;

    let url = format!("{}/chat/completions", base_url);

    let response = client
        .post(&url)
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&request)
        .send()
        .await
        .map_err(|e| RequestError::NetworkError(e.to_string()))?;

    if !response.status().is_success() {
        let status = response.status();
        let error_text = response.text().await.unwrap_or_default();
        return Err(RequestError::ApiError(format!(
            "API returned error {}: {}",
            status, error_text
        )));
    }

    let chat_response: ChatResponse = response
        .json()
        .await
        .map_err(|e| RequestError::ParseError(e.to_string()))?;

    Ok(chat_response)
}

pub async fn send_request_stream(
    request: ChatRequest,
    api_key: String,
    base_url: String,
    timeout: TimeoutConfig,
) -> Result<reqwest::Response, RequestError> {
    let mut client_builder = reqwest::Client::builder()
        .connect_timeout(timeout.connect_timeout)
        .timeout(timeout.total_timeout);

    if let Some(read_timeout) = timeout.read_timeout {
        client_builder = client_builder.read_timeout(read_timeout);
    }

    let client = client_builder
        .build()
        .map_err(|e| RequestError::NetworkError(e.to_string()))?;

    let url = format!("{}/chat/completions", base_url);

    let response = client
        .post(&url)
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&request)
        .send()
        .await
        .map_err(|e| RequestError::NetworkError(e.to_string()))?;

    if !response.status().is_success() {
        let status = response.status();
        let error_text = response.text().await.unwrap_or_default();
        return Err(RequestError::ApiError(format!(
            "API returned error {}: {}",
            status, error_text
        )));
    }

    Ok(response)
}

pub async fn send_get_request(
    url: String,
    api_key: String,
    timeout: TimeoutConfig,
) -> Result<ModelsResponse, RequestError> {
    let mut client_builder = reqwest::Client::builder()
        .connect_timeout(timeout.connect_timeout)
        .timeout(timeout.total_timeout);

    if let Some(read_timeout) = timeout.read_timeout {
        client_builder = client_builder.read_timeout(read_timeout);
    }

    let client = client_builder
        .build()
        .map_err(|e| RequestError::NetworkError(e.to_string()))?;

    let response = client
        .get(&url)
        .header("Authorization", format!("Bearer {}", api_key))
        .send()
        .await
        .map_err(|e| RequestError::NetworkError(e.to_string()))?;

    if !response.status().is_success() {
        let status = response.status();
        let error_text = response.text().await.unwrap_or_default();
        return Err(RequestError::ApiError(format!(
            "API returned error {}: {}",
            status, error_text
        )));
    }

    let models_response: ModelsResponse = response
        .json()
        .await
        .map_err(|e| RequestError::ParseError(e.to_string()))?;

    Ok(models_response)
}
