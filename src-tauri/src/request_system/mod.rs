//! # request_system 子系统
//!
//! 负责处理所有外部 HTTP 请求，特别是 OpenAI API 调用。
//!
//! ## 设计原则
//! - **不依赖 persistence_system**：所有数据由调用方准备好后传入
//! - 只负责：构建请求 → 发送 → 返回结果
//!
//! ## 对外接口
//! - `send_chat()` - 发送聊天消息（非流式）
//! - `send_chat_stream()` - 发送聊天消息（流式）
//! - `get_available_models()` - 获取可用模型列表

use futures::stream::Stream;

// 内部模块（不导出）
mod api_models;
mod error_handler;
mod request_builder;
mod http_sender;
mod stream_handler;
mod model_fetcher;
mod image_encoder;
mod message_builder;
mod timeout_control;

// Tauri 桥接层
pub mod tauri_bridge;

// 导出公开类型
pub use error_handler::RequestError;
pub use api_models::{ChatConfig, SimpleChatMessage};

/// 发送聊天消息（非流式）
///
/// # 参数
/// - `config`: 聊天配置（API key、模型等）
/// - `messages`: 消息列表（已包含系统提示词和历史消息）
///
/// # 返回
/// - `Ok(String)`: AI 的回复内容
pub async fn send_chat(
    config: &ChatConfig,
    messages: Vec<SimpleChatMessage>,
) -> Result<String, RequestError> {
    // 1. 构建 API 消息格式
    let api_messages = build_api_messages(&config.system_prompt, &messages)?;

    // 2. 构造请求
    let request = request_builder::build_chat_request(
        api_messages,
        config.model.clone(),
        config.temperature,
        config.max_tokens,
        config.top_p,
        config.top_k,
        None, // 非流式
    );

    // 3. 发送请求
    let timeout = timeout_control::default_timeout();
    let response = http_sender::send_request(
        request,
        config.api_key.clone(),
        config.base_url.clone(),
        timeout,
    ).await?;

    // 4. 提取回复
    let reply = extract_reply(&response);
    Ok(reply)
}

/// 发送聊天消息（流式）
///
/// # 参数
/// - `config`: 聊天配置
/// - `messages`: 消息列表
///
/// # 返回
/// - 文本块流
pub async fn send_chat_stream(
    config: &ChatConfig,
    messages: Vec<SimpleChatMessage>,
) -> Result<impl Stream<Item = Result<String, RequestError>>, RequestError> {
    // 1. 构建 API 消息格式
    let api_messages = build_api_messages(&config.system_prompt, &messages)?;

    // 2. 构造请求（流式）
    let request = request_builder::build_chat_request(
        api_messages,
        config.model.clone(),
        config.temperature,
        config.max_tokens,
        config.top_p,
        config.top_k,
        Some(true), // 流式
    );

    // 3. 发送流式请求
    let timeout = timeout_control::streaming_timeout();
    let response = http_sender::send_request_stream(
        request,
        config.api_key.clone(),
        config.base_url.clone(),
        timeout,
    ).await?;

    // 4. 返回处理后的流
    Ok(stream_handler::handle_stream(response))
}

/// 获取可用模型列表
///
/// # 参数
/// - `api_key`: API 密钥
/// - `base_url`: API 基础 URL
pub async fn get_available_models(
    api_key: String,
    base_url: String,
) -> Result<Vec<String>, RequestError> {
    let timeout = timeout_control::default_timeout();
    model_fetcher::fetch_models(api_key, base_url, timeout).await
}

// ============= 内部辅助函数 =============

/// 将简化消息转换为 API 消息格式
fn build_api_messages(
    system_prompt: &str,
    messages: &[SimpleChatMessage],
) -> Result<Vec<api_models::Message>, RequestError> {
    let mut api_messages = Vec::new();

    // 添加系统提示词
    api_messages.push(message_builder::create_text_message("system", system_prompt));

    // 添加历史消息和当前消息
    for msg in messages {
        let api_msg = match &msg.image_paths {
            Some(paths) if !paths.is_empty() => {
                let path_refs: Vec<&str> = paths.iter().map(|s| s.as_str()).collect();
                message_builder::create_image_message(&msg.role, &msg.content, path_refs)?
            }
            _ => {
                message_builder::create_text_message(&msg.role, &msg.content)
            }
        };
        api_messages.push(api_msg);
    }

    Ok(api_messages)
}

/// 从响应中提取回复内容
fn extract_reply(response: &api_models::ChatResponse) -> String {
    response
        .choices
        .first()
        .map(|choice| match &choice.message.content {
            api_models::MessageContent::Text { content } => content.clone(),
            api_models::MessageContent::MultiModal { content } => {
                content
                    .iter()
                    .filter_map(|part| part.text.clone())
                    .collect::<Vec<_>>()
                    .join(" ")
            }
        })
        .unwrap_or_else(|| "No response".to_string())
}
