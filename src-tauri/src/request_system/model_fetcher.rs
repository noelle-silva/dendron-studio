//! # model_fetcher 模块
//!
//! 功能：获取可用模型列表
//! 输入：api_key, base_url, timeout
//! 输出：Result<Vec<String>, RequestError>

use crate::request_system::error_handler::RequestError;
use crate::request_system::http_sender;
use crate::request_system::timeout_control::TimeoutConfig;

pub async fn fetch_models(
    api_key: String,
    base_url: String,
    timeout: TimeoutConfig,
) -> Result<Vec<String>, RequestError> {
    let url = format!("{}/models", base_url);

    let response = http_sender::send_get_request(url, api_key, timeout).await?;

    let model_ids: Vec<String> = response
        .data
        .into_iter()
        .map(|model| model.id)
        .collect();

    Ok(model_ids)
}
