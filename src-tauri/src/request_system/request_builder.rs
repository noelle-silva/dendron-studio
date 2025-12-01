//! # request_builder 模块
//!
//! 功能：构造 OpenAI API 请求体
//! 输入：业务参数（messages, model, temperature 等）
//! 输出：ChatRequest 结构体

use crate::request_system::api_models::{ChatRequest, Message};

pub fn build_chat_request(
    messages: Vec<Message>,
    model: String,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
    top_p: Option<f32>,
    top_k: Option<i32>,
    stream: Option<bool>,
) -> ChatRequest {
    ChatRequest {
        model,
        messages,
        temperature,
        max_tokens,
        top_p,
        top_k,
        stream,
    }
}
