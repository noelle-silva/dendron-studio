// Tauri Bridge for request_system - 对外接口

use tauri::{command, AppHandle, Emitter};
use crate::{request_system, persistence_system};
use futures::StreamExt;

// ============= 聊天消息接口（统一接口，支持纯文本和带图片的消息）=============

/// 发送聊天消息（非流式）
/// 支持纯文本和带图片的消息
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（None 或空列表表示纯文本消息）
#[command]
pub async fn send_chat_message(
    role_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<String, String> {
    request_system::send_chat_message(role_id, user_message, image_paths)
        .await
        .map_err(|e| e.to_string())
}

/// 发送聊天消息（流式）
/// 支持纯文本和带图片的消息
///
/// 通过 Tauri 事件系统发送流式数据：
/// - 事件名称：`message-chunk`
/// - 完成事件：`message-complete`
/// - 错误事件：`message-error`
///
/// # 参数
/// - `role_id`: AI 角色 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（None 或空列表表示纯文本消息）
#[command]
pub async fn send_chat_message_stream(
    app: AppHandle,
    role_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<(), String> {
    let stream = request_system::send_chat_message_stream(role_id, user_message, image_paths)
        .await
        .map_err(|e| e.to_string())?;

    // 在后台处理流式响应，使用 Box::pin 使 stream 实现 Unpin
    tokio::spawn(async move {
        let mut stream = Box::pin(stream);
        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    // 发送文本块事件
                    if let Err(e) = app.emit("message-chunk", chunk) {
                        eprintln!("Failed to emit message-chunk: {}", e);
                        break;
                    }
                }
                Err(e) => {
                    // 发送错误事件
                    let _ = app.emit("message-error", e.to_string());
                    return;
                }
            }
        }
        // 发送完成事件
        let _ = app.emit("message-complete", ());
    });

    Ok(())
}

// ============= 模型管理接口 =============

/// 获取可用模型列表
#[command]
pub async fn get_available_models(provider_id: i64) -> Result<Vec<String>, String> {
    request_system::get_available_models(provider_id)
        .await
        .map_err(|e| e.to_string())
}

// ============= 聊天会话接口（基于 conversation_id）=============

/// 发送会话消息（流式）
/// 自动保存用户消息和 AI 回复到数据库
///
/// 通过 Tauri 事件系统发送流式数据：
/// - 事件名称：`message-chunk`
/// - 完成事件：`message-complete`，payload 包含 assistant_message_id
/// - 错误事件：`message-error`
///
/// # 参数
/// - `conversation_id`: 会话 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（可选）
#[command]
pub async fn send_conversation_message_stream(
    app: AppHandle,
    conversation_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<(), String> {
    // 1. 获取会话信息（包含 role_id）
    let conversation = persistence_system::chat_manager::get_conversation(conversation_id)
        .map_err(|e| format!("Failed to get conversation: {}", e))?;

    // 2. 插入用户消息到数据库
    persistence_system::chat_manager::insert_message(
        conversation_id,
        "user".to_string(),
        user_message.clone(),
        image_paths.clone(),
    ).map_err(|e| format!("Failed to insert user message: {}", e))?;

    // 3. 调用 request_system 发送流式请求（只包含历史消息，不再添加当前消息）
    let stream = request_system::send_conversation_message_with_history_stream(
        conversation.role_id,
        conversation_id,
        user_message,
        image_paths
    )
    .await
    .map_err(|e| e.to_string())?;

    // 4. 在后台处理流式响应
    tokio::spawn(async move {
        let mut stream = Box::pin(stream);
        let mut full_response = String::new();

        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    eprintln!("[BACKEND] Sending chunk: {:?}", chunk); // 调试日志
                    full_response.push_str(&chunk);
                    // 发送文本块事件
                    if let Err(e) = app.emit("message-chunk", chunk) {
                        eprintln!("Failed to emit message-chunk: {}", e);
                        break;
                    }
                }
                Err(e) => {
                    // 发送错误事件
                    let _ = app.emit("message-error", e.to_string());
                    return;
                }
            }
        }

        // 5. 流式结束后，插入 assistant 消息到数据库
        match persistence_system::chat_manager::insert_message(
            conversation_id,
            "assistant".to_string(),
            full_response,
            None,
        ) {
            Ok(assistant_message_id) => {
                // 6. 更新会话的 updated_at 时间
                let _ = persistence_system::chat_manager::update_conversation_time(conversation_id);

                // 7. 发送完成事件，包含 assistant_message_id 和 conversation_id
                let _ = app.emit("message-complete", serde_json::json!({
                    "assistant_message_id": assistant_message_id,
                    "conversation_id": conversation_id
                }));
            }
            Err(e) => {
                eprintln!("Failed to insert assistant message: {}", e);
                let _ = app.emit("message-error", format!("Failed to save assistant message: {}", e));
            }
        }
    });

    Ok(())
}

/// 发送会话消息（非流式）
/// 自动保存用户消息和 AI 回复到数据库
///
/// # 参数
/// - `conversation_id`: 会话 ID
/// - `user_message`: 用户输入的消息内容
/// - `image_paths`: 图片路径列表（可选）
///
/// # 返回
/// - `Ok(String)`: AI 的回复内容
/// - `Err(String)`: 错误信息
#[command]
pub async fn send_conversation_message(
    conversation_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<String, String> {
    // 1. 获取会话信息（包含 role_id）
    let conversation = persistence_system::chat_manager::get_conversation(conversation_id)
        .map_err(|e| format!("Failed to get conversation: {}", e))?;

    // 2. 插入用户消息到数据库
    persistence_system::chat_manager::insert_message(
        conversation_id,
        "user".to_string(),
        user_message.clone(),
        image_paths.clone(),
    ).map_err(|e| format!("Failed to insert user message: {}", e))?;

    // 3. 调用 request_system 发送请求（包含历史消息）
    let response = request_system::send_conversation_message_with_history(
        conversation.role_id,
        conversation_id,
        user_message,
        image_paths
    )
    .await
    .map_err(|e| e.to_string())?;

    // 4. 插入 assistant 消息到数据库
    persistence_system::chat_manager::insert_message(
        conversation_id,
        "assistant".to_string(),
        response.clone(),
        None,
    ).map_err(|e| format!("Failed to insert assistant message: {}", e))?;

    // 5. 更新会话的 updated_at 时间
    let _ = persistence_system::chat_manager::update_conversation_time(conversation_id);

    Ok(response)
}

/// 发送递归聊天节点消息（非流式）
/// 从当前节点到根节点构建上下文路径发送给 AI
#[command]
pub async fn send_recursive_node_message(
    node_id: String,
    role_id: i64,
) -> Result<String, String> {
    // 1. 获取从根节点到当前节点的路径
    let nodes = persistence_system::recursive_chat_manager::get_node_path_to_root(&node_id)
        .map_err(|e| format!("Failed to get node path: {}", e))?;

    // 2. 加载角色配置
    let config = super::config_manager::load_role_config(role_id)
        .map_err(|e| format!("Failed to load role config: {}", e))?;

    // 3. 构建消息数组
    let mut messages = vec![
        super::message_builder::create_text_message("system", &config.system_prompt)
    ];

    for node in nodes {
        let role = if node.role == "user" { "user" } else { "assistant" };
        messages.push(
            super::message_builder::create_text_message(role, &node.content)
        );
    }

    // 4. 构建请求
    let request = super::request_builder::build_chat_request(
        messages,
        config.model,
        config.temperature,
        config.max_tokens,
        config.top_p,
        config.top_k,
        None,
    );

    // 5. 发送请求
    let timeout = super::timeout_control::default_timeout();
    let response = super::http_sender::send_request(
        request,
        config.api_key,
        config.base_url,
        timeout
    ).await.map_err(|e| e.to_string())?;

    // 6. 提取回复内容
    let reply = response
        .choices
        .first()
        .map(|choice| match &choice.message.content {
            super::api_models::MessageContent::Text { content } => content.clone(),
            super::api_models::MessageContent::MultiModal { content } => {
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

/// Tauri Command: 发送递归节点消息（流式）
#[tauri::command]
pub async fn send_recursive_node_message_stream(
    app: AppHandle,
    node_id: String,
    role_id: i64,
    temp_model: Option<String>,
) -> Result<(), String> {
    // 预先克隆 node_id，供异步任务使用，避免 move 后丢失
    let node_id_clone = node_id.clone();

    // 调用 request_system 发送流式请求
    let stream = super::send_recursive_node_message_stream(role_id, node_id, temp_model)
        .await
        .map_err(|e| e.to_string())?;

    // 在后台处理流式响应
    tokio::spawn(async move {
        let node_id = node_id_clone;
        let mut stream = Box::pin(stream);
        let mut full_response = String::new();

        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    full_response.push_str(&chunk);
                    // 发送文本块事件
                    if let Err(e) = app.emit(
                        "recursive-message-chunk",
                        serde_json::json!({
                            "node_id": node_id,
                            "chunk": chunk
                        }),
                    ) {
                        eprintln!("Failed to emit recursive-message-chunk: {}", e);
                        break;
                    }
                }
                Err(e) => {
                    // 发送错误事件
                    let _ = app.emit(
                        "recursive-message-error",
                        serde_json::json!({
                            "node_id": node_id,
                            "error": e.to_string()
                        }),
                    );
                    return;
                }
            }
        }

        // 流式结束后，发送完成事件，包含完整响应
        let _ = app.emit(
            "recursive-message-complete",
            serde_json::json!({
                "node_id": node_id,
                "content": full_response
            }),
        );
    });

    Ok(())
}


// ============= 直接消息接口（不依赖角色/会话）=============

/// 直接发送消息（非流式）
#[command]
pub async fn send_direct_message(
    provider_id: i64,
    model: String,
    system_prompt: String,
    user_message: String,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
) -> Result<String, String> {
    request_system::send_direct_message(
        provider_id,
        model,
        system_prompt,
        user_message,
        temperature,
        max_tokens,
    )
    .await
    .map_err(|e| e.to_string())
}

/// 直接发送消息（流式）
#[command]
pub async fn send_direct_message_stream(
    app: AppHandle,
    provider_id: i64,
    model: String,
    system_prompt: String,
    user_message: String,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
) -> Result<(), String> {
    let stream = request_system::send_direct_message_stream(
        provider_id,
        model,
        system_prompt,
        user_message,
        temperature,
        max_tokens,
    )
    .await
    .map_err(|e| e.to_string())?;

    // 在后台处理流式响应
    tokio::spawn(async move {
        let mut stream = Box::pin(stream);
        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    if let Err(e) = app.emit("message-chunk", chunk) {
                        eprintln!("Failed to emit message-chunk: {}", e);
                        break;
                    }
                }
                Err(e) => {
                    let _ = app.emit("message-error", e.to_string());
                    return;
                }
            }
        }
        let _ = app.emit("message-complete", ());
    });

    Ok(())
}
