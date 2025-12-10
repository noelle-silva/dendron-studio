//! # request_system 子系统
//!
//! 负责处理所有外部 HTTP 请求，特别是 OpenAI API 调用。
//!
//! ## 对外接口
//! - `send_chat_message()` - 发送聊天消息（非流式）
//! - `send_chat_message_stream()` - 发送聊天消息（流式）
//! - `get_available_models()` - 获取可用模型列表
//!
//! ## 内部模块
//! 内部模块不对外暴露，仅供子系统内部使用。

use futures::stream::Stream;

// 内部模块（不导出，外部不可见）
mod api_models;
mod error_handler;
mod config_manager;
mod request_builder;
mod http_sender;
mod stream_handler;
mod model_fetcher;
mod image_encoder;
mod message_builder;
mod timeout_control;

// Tauri 桥接层（公开给 main.rs 注册 Commands）
pub mod tauri_bridge;

// 导出错误类型供外部使用
pub use error_handler::RequestError;

/// 发送聊天消息到 AI 服务器（统一接口，支持纯文本和带图片的消息）
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（None 或空列表表示纯文本消息）
///
/// # 返回
/// - `Ok(String)`: AI 的回复内容
/// - `Err(RequestError)`: 请求过程中的错误
///
/// # 配置
/// 所有参数（model, temperature, max_tokens, top_p, top_k）从持久化系统读取
///
/// # 示例
/// ```
/// // 纯文本消息
/// let response = send_chat_message(1, "Hello".to_string(), None).await?;
///
/// // 带图片的消息
/// let image_paths = vec!["path/to/image.jpg".to_string()];
/// let response = send_chat_message(1, "What's this?".to_string(), Some(image_paths)).await?;
/// ```
pub async fn send_chat_message(
    role_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<String, RequestError> {
    // 1. 加载角色配置
    let config = config_manager::load_role_config(role_id)?;

    // 2. 提取配置参数
    let api_key = config.api_key;
    let base_url = config.base_url;
    let model = config.model;
    let system_prompt = config.system_prompt;
    let temperature = config.temperature;
    let max_tokens = config.max_tokens;
    let top_p = config.top_p;
    let top_k = config.top_k;

    // 3. 根据是否有图片构造消息
    let mut messages = vec![
        message_builder::create_text_message("system", &system_prompt)
    ];

    let user_message_content = match &image_paths {
        None => {
            message_builder::create_text_message("user", &user_message)
        }
        Some(paths) if paths.is_empty() => {
            message_builder::create_text_message("user", &user_message)
        }
        Some(paths) => {
            let image_refs: Vec<&str> = paths.iter().map(|s| s.as_str()).collect();
            message_builder::create_image_message("user", &user_message, image_refs)?
        }
    };

    messages.push(user_message_content);

    // 4. 构造请求（非流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        top_p,
        top_k,
        None,
    );

    // 5. 发送请求
    let timeout = timeout_control::default_timeout();
    let response = http_sender::send_request(request, api_key, base_url, timeout).await?;

    // 6. 提取回复内容
    let reply = response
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
        .unwrap_or_else(|| "No response".to_string());

    Ok(reply)
}

/// 发送聊天消息到 AI 服务器（流式，统一接口，支持纯文本和带图片的消息）
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（None 或空列表表示纯文本消息）
///
/// # 返回
/// - `Stream<Item = Result<String, RequestError>>`: 文本块流
///
/// # 配置
/// 所有参数（model, temperature, max_tokens, top_p, top_k）从持久化系统读取
///
/// # 示例
/// ```
/// // 纯文本消息流式
/// let mut stream = send_chat_message_stream(1, "Hello".to_string(), None).await?;
/// while let Some(chunk) = stream.next().await {
///     match chunk {
///         Ok(text) => print!("{}", text),
///         Err(e) => eprintln!("Error: {}", e),
///     }
/// }
///
/// // 带图片的消息流式
/// let image_paths = vec!["path/to/image.jpg".to_string()];
/// let mut stream = send_chat_message_stream(1, "Describe this".to_string(), Some(image_paths)).await?;
/// ```
pub async fn send_chat_message_stream(
    role_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<impl Stream<Item = Result<String, RequestError>>, RequestError> {
    // 1. 加载角色配置
    let config = config_manager::load_role_config(role_id)?;

    // 2. 提取配置参数
    let api_key = config.api_key;
    let base_url = config.base_url;
    let model = config.model;
    let system_prompt = config.system_prompt;
    let temperature = config.temperature;
    let max_tokens = config.max_tokens;
    let top_p = config.top_p;
    let top_k = config.top_k;

    // 3. 根据是否有图片构造消息
    let mut messages = vec![
        message_builder::create_text_message("system", &system_prompt)
    ];

    let user_message_content = match &image_paths {
        None => {
            message_builder::create_text_message("user", &user_message)
        }
        Some(paths) if paths.is_empty() => {
            message_builder::create_text_message("user", &user_message)
        }
        Some(paths) => {
            let image_refs: Vec<&str> = paths.iter().map(|s| s.as_str()).collect();
            message_builder::create_image_message("user", &user_message, image_refs)?
        }
    };

    messages.push(user_message_content);

    // 4. 构造请求（流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        top_p,
        top_k,
        Some(true),
    );

    // 5. 发送流式请求
    let timeout = timeout_control::streaming_timeout();
    let response = http_sender::send_request_stream(request, api_key, base_url, timeout).await?;

    // 6. 返回处理后的流
    Ok(stream_handler::handle_stream(response))
}

/// 发送会话消息（流式，包含历史消息上下文）
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `conversation_id`: 会话 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（可选）
///
/// # 返回
/// - `Stream<Item = Result<String, RequestError>>`: 文本块流
/// - `Err(RequestError)`: 请求过程中的错误
///
/// # 功能
/// 1. 加载会话的历史消息
/// 2. 构造完整消息列表：系统提示词 + 历史消息 + 当前用户消息
/// 3. 发送流式请求
pub async fn send_conversation_message_with_history_stream(
    role_id: i64,
    conversation_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<impl Stream<Item = Result<String, RequestError>>, RequestError> {
    // 1. 加载角色配置
    let config = config_manager::load_role_config(role_id)?;

    // 2. 提取配置参数
    let api_key = config.api_key;
    let base_url = config.base_url;
    let model = config.model;
    let system_prompt = config.system_prompt;
    let temperature = config.temperature;
    let max_tokens = config.max_tokens;
    let top_p = config.top_p;
    let top_k = config.top_k;

    // 3. 加载历史消息（包含刚保存的用户消息）
    let history_messages = crate::persistence_system::chat_manager::get_messages(conversation_id)
        .map_err(|e| RequestError::DatabaseError(e.to_string()))?;

    // 4. 构造完整消息列表
    let mut messages = vec![
        message_builder::create_text_message("system", &system_prompt)
    ];

    // 添加历史消息（包括当前用户消息）
    for msg in history_messages {
        let msg_content = if let Some(img_paths) = &msg.image_paths {
            if !img_paths.is_empty() {
                let image_refs: Vec<&str> = img_paths.iter().map(|s| s.as_str()).collect();
                message_builder::create_image_message(&msg.role, &msg.content, image_refs)?
            } else {
                message_builder::create_text_message(&msg.role, &msg.content)
            }
        } else {
            message_builder::create_text_message(&msg.role, &msg.content)
        };
        messages.push(msg_content);
    }

    // 5. 构造请求（流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        top_p,
        top_k,
        Some(true),
    );

    // 6. 发送流式请求
    let timeout = timeout_control::streaming_timeout();
    let response = http_sender::send_request_stream(request, api_key, base_url, timeout).await?;

    // 7. 返回处理后的流
    Ok(stream_handler::handle_stream(response))
}

/// 发送会话消息（非流式，包含历史消息上下文）
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `conversation_id`: 会话 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（可选）
///
/// # 返回
/// - `Ok(String)`: AI 的回复内容
/// - `Err(RequestError)`: 请求过程中的错误
///
/// # 功能
/// 1. 加载会话的历史消息
/// 2. 构造完整消息列表：系统提示词 + 历史消息 + 当前用户消息
/// 3. 发送非流式请求
pub async fn send_conversation_message_with_history(
    role_id: i64,
    conversation_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<String, RequestError> {
    // 1. 加载角色配置
    let config = config_manager::load_role_config(role_id)?;

    // 2. 提取配置参数
    let api_key = config.api_key;
    let base_url = config.base_url;
    let model = config.model;
    let system_prompt = config.system_prompt;
    let temperature = config.temperature;
    let max_tokens = config.max_tokens;
    let top_p = config.top_p;
    let top_k = config.top_k;

    // 3. 加载历史消息（包含刚保存的用户消息）
    let history_messages = crate::persistence_system::chat_manager::get_messages(conversation_id)
        .map_err(|e| RequestError::DatabaseError(e.to_string()))?;

    // 4. 构造完整消息列表
    let mut messages = vec![
        message_builder::create_text_message("system", &system_prompt)
    ];

    // 添加历史消息（包括当前用户消息）
    for msg in history_messages {
        let msg_content = if let Some(img_paths) = &msg.image_paths {
            if !img_paths.is_empty() {
                let image_refs: Vec<&str> = img_paths.iter().map(|s| s.as_str()).collect();
                message_builder::create_image_message(&msg.role, &msg.content, image_refs)?
            } else {
                message_builder::create_text_message(&msg.role, &msg.content)
            }
        } else {
            message_builder::create_text_message(&msg.role, &msg.content)
        };
        messages.push(msg_content);
    }

    // 5. 构造请求（非流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        top_p,
        top_k,
        None,
    );

    // 6. 发送请求
    let timeout = timeout_control::default_timeout();
    let response = http_sender::send_request(request, api_key, base_url, timeout).await?;

    // 7. 提取回复内容
    let reply = response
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
        .unwrap_or_else(|| "No response".to_string());

    Ok(reply)
}



/// 获取可用模型列表
///
/// # 参数
/// - `provider_id`: Provider ID（用于获取 API key 和 base URL）
///
/// # 返回
/// - `Ok(Vec<String>)`: 模型 ID 列表
/// - `Err(RequestError)`: 请求过程中的错误
///
/// # 配置
/// API key 和 base URL 从持久化系统读取
///
/// # 示例
/// ```
/// let models = get_available_models(1).await?;
/// for model in models {
///     println!("Model: {}", model);
/// }
/// ```
pub async fn get_available_models(provider_id: i64) -> Result<Vec<String>, RequestError> {
    // 1. 加载 provider 配置
    let config = config_manager::load_provider_config(provider_id)?;

    // 2. 提取配置参数
    let api_key = config.api_key;
    let base_url = config.base_url;

    // 3. 获取模型列表
    let timeout = timeout_control::default_timeout();
    let models = model_fetcher::fetch_models(api_key, base_url, timeout).await?;

    Ok(models)
}

/// 发送递归节点消息（流式，包含从根节点到当前节点的路径）
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `node_id`: 当前节点 ID（通常是用户刚创建的节点）
/// - `temp_model`: 临时模型（可选，用于覆盖角色默认模型）
///
/// # 返回
/// - `Stream<Item = Result<String, RequestError>>`: 文本块流
/// - `Err(RequestError)`: 请求过程中的错误
///
/// # 功能
/// 1. 获取从根节点到当前节点的路径
/// 2. 构造完整消息列表：系统提示词 + 路径上的所有节点
/// 3. 发送流式请求
pub async fn send_recursive_node_message_stream(
    role_id: i64,
    node_id: String,
    temp_model: Option<String>,
) -> Result<impl Stream<Item = Result<String, RequestError>>, RequestError> {
    // 1. 获取从根节点到当前节点的路径
    let nodes = crate::persistence_system::recursive_chat_manager::get_node_path_to_root(&node_id)
        .map_err(|e| RequestError::DatabaseError(format!("Failed to get node path: {}", e)))?;

    // 2. 加载角色配置
    let config = config_manager::load_role_config(role_id)?;

    // 3. 提取配置参数
    let api_key = config.api_key;
    let base_url = config.base_url;

    // 如果提供了临时模型，使用临时模型；否则使用角色默认模型
    let model = if let Some(temp) = temp_model {
        if !temp.is_empty() {
            temp
        } else {
            config.model
        }
    } else {
        config.model
    };

    let system_prompt = config.system_prompt;
    let temperature = config.temperature;
    let max_tokens = config.max_tokens;
    let top_p = config.top_p;
    let top_k = config.top_k;

    // 4. 构造完整消息列表
    let mut messages = vec![
        message_builder::create_text_message("system", &system_prompt)
    ];

    for node in nodes {
        let role = if node.role == "user" { "user" } else { "assistant" };
        messages.push(
            message_builder::create_text_message(role, &node.content)
        );
    }

    // 5. 构造请求（流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        top_p,
        top_k,
        Some(true),
    );

    // 6. 发送流式请求
    let timeout = timeout_control::streaming_timeout();
    let response = http_sender::send_request_stream(request, api_key, base_url, timeout).await?;

    // 7. 返回处理后的流
    Ok(stream_handler::handle_stream(response))
}

/// 直接发送消息到 AI（不依赖角色/会话系统）
///
/// # 参数
/// - `provider_id`: AI 供应商 ID
/// - `model`: 模型名称
/// - `system_prompt`: 系统提示词
/// - `user_message`: 用户输入的消息内容
/// - `temperature`: 温度参数（可选）
/// - `max_tokens`: 最大token数（可选）
///
/// # 返回
/// - `Ok(String)`: AI 的回复内容
/// - `Err(RequestError)`: 请求过程中的错误
pub async fn send_direct_message(
    provider_id: i64,
    model: String,
    system_prompt: String,
    user_message: String,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
) -> Result<String, RequestError> {
    // 1. 加载供应商配置
    let provider_config = config_manager::load_provider_config(provider_id)?;

    // 2. 提取配置参数
    let api_key = provider_config.api_key;
    let base_url = provider_config.base_url;

    // 3. 构造消息
    let messages = vec![
        message_builder::create_text_message("system", &system_prompt),
        message_builder::create_text_message("user", &user_message),
    ];

    // 4. 构造请求（非流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        None,  // top_p
        None,  // top_k
        None,  // stream
    );

    // 5. 发送请求
    let timeout = timeout_control::default_timeout();
    let response = http_sender::send_request(request, api_key, base_url, timeout).await?;

    // 6. 提取回复内容
    let reply = response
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
        .unwrap_or_else(|| "No response".to_string());

    Ok(reply)
}

/// 直接发送消息到 AI（流式，不依赖角色/会话系统）
///
/// # 参数
/// - `provider_id`: AI 供应商 ID
/// - `model`: 模型名称
/// - `system_prompt`: 系统提示词
/// - `user_message`: 用户输入的消息内容
/// - `temperature`: 温度参数（可选）
/// - `max_tokens`: 最大token数（可选）
///
/// # 返回
/// - `Stream<Item = Result<String, RequestError>>`: 文本块流
pub async fn send_direct_message_stream(
    provider_id: i64,
    model: String,
    system_prompt: String,
    user_message: String,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
) -> Result<impl Stream<Item = Result<String, RequestError>>, RequestError> {
    // 1. 加载供应商配置
    let provider_config = config_manager::load_provider_config(provider_id)?;

    // 2. 提取配置参数
    let api_key = provider_config.api_key;
    let base_url = provider_config.base_url;

    // 3. 构造消息
    let messages = vec![
        message_builder::create_text_message("system", &system_prompt),
        message_builder::create_text_message("user", &user_message),
    ];

    // 4. 构造请求（流式）
    let request = request_builder::build_chat_request(
        messages,
        model,
        temperature,
        max_tokens,
        None,  // top_p
        None,  // top_k
        Some(true),  // stream
    );

    // 5. 发送流式请求
    let timeout = timeout_control::streaming_timeout();
    let response = http_sender::send_request_stream(request, api_key, base_url, timeout).await?;

    // 6. 返回处理后的流
    Ok(stream_handler::handle_stream(response))
}
