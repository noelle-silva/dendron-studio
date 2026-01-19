//! # request_system Tauri Bridge
//!
//! 协调层：连接前端、persistence_system 和 request_system
//! - 从 persistence_system 获取配置和历史消息
//! - 转换数据格式
//! - 调用 request_system 发送请求

use tauri::{command, AppHandle, Emitter};
use futures::StreamExt;
use crate::{request_system, persistence_system};
use request_system::{ChatConfig, SimpleChatMessage};

// ============= 辅助函数：数据转换 =============

/// 将 persistence_system 的 RoleConfig 转换为 request_system 的 ChatConfig
fn to_chat_config(role_config: &persistence_system::ai_config_manager::RoleConfig) -> ChatConfig {
    ChatConfig {
        api_key: role_config.api_key.clone(),
        base_url: role_config.base_url.clone(),
        model: role_config.model.clone(),
        system_prompt: role_config.system_prompt.clone(),
        temperature: role_config.temperature,
        max_tokens: role_config.max_tokens,
        top_p: None,
        top_k: None,
    }
}

/// 将 persistence_system 的 Message 转换为 SimpleChatMessage
fn to_simple_message(msg: &persistence_system::db_models::Message) -> SimpleChatMessage {
    SimpleChatMessage {
        role: msg.role.clone(),
        content: msg.content.clone(),
        image_paths: msg.image_paths.clone(),
    }
}

/// 将 RecursiveNode 转换为 SimpleChatMessage
fn node_to_simple_message(node: &persistence_system::db_models::RecursiveNode) -> SimpleChatMessage {
    SimpleChatMessage {
        role: if node.role == "user" { "user".to_string() } else { "assistant".to_string() },
        content: node.content.clone(),
        image_paths: None,
    }
}

// ============= 简单聊天接口（无历史记录）=============

/// 发送聊天消息（非流式）
#[command]
pub async fn send_chat_message(
    role_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<String, String> {
    // 1. 获取角色配置
    let role_config = persistence_system::ai_config_manager::get_role_config(role_id)
        .map_err(|e| e.to_string())?;

    // 2. 转换配置
    let chat_config = to_chat_config(&role_config);

    // 3. 构建消息列表（只有当前消息）
    let messages = vec![SimpleChatMessage {
        role: "user".to_string(),
        content: user_message,
        image_paths,
    }];

    // 4. 调用 request_system
    request_system::send_chat(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())
}

/// 发送聊天消息（流式）
#[command]
pub async fn send_chat_message_stream(
    app: AppHandle,
    role_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<(), String> {
    // 1. 获取角色配置
    let role_config = persistence_system::ai_config_manager::get_role_config(role_id)
        .map_err(|e| e.to_string())?;

    // 2. 转换配置
    let chat_config = to_chat_config(&role_config);

    // 3. 构建消息列表
    let messages = vec![SimpleChatMessage {
        role: "user".to_string(),
        content: user_message,
        image_paths,
    }];

    // 4. 调用 request_system
    let stream = request_system::send_chat_stream(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())?;

    // 5. 处理流式响应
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

// ============= 会话聊天接口（带历史记录）=============

/// 发送会话消息（非流式）
#[command]
pub async fn send_conversation_message(
    conversation_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<String, String> {
    // 1. 获取会话信息
    let conversation = persistence_system::chat_manager::get_conversation(conversation_id)
        .map_err(|e| e.to_string())?;

    // 2. 获取角色配置
    let role_config = persistence_system::ai_config_manager::get_role_config(conversation.role_id)
        .map_err(|e| e.to_string())?;

    // 3. 插入用户消息
    persistence_system::chat_manager::insert_message(
        conversation_id,
        "user".to_string(),
        user_message.clone(),
        image_paths.clone(),
    ).map_err(|e| e.to_string())?;

    // 4. 获取历史消息
    let history = persistence_system::chat_manager::get_messages(conversation_id)
        .map_err(|e| e.to_string())?;

    // 5. 转换数据
    let chat_config = to_chat_config(&role_config);
    let messages: Vec<SimpleChatMessage> = history.iter().map(to_simple_message).collect();

    // 6. 调用 request_system
    let response = request_system::send_chat(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())?;

    // 7. 保存 AI 回复
    persistence_system::chat_manager::insert_message(
        conversation_id,
        "assistant".to_string(),
        response.clone(),
        None,
    ).map_err(|e| e.to_string())?;

    // 8. 更新会话时间
    let _ = persistence_system::chat_manager::update_conversation_time(conversation_id);

    Ok(response)
}

/// 发送会话消息（流式）
#[command]
pub async fn send_conversation_message_stream(
    app: AppHandle,
    conversation_id: i64,
    user_message: String,
    image_paths: Option<Vec<String>>
) -> Result<(), String> {
    // 1. 获取会话信息
    let conversation = persistence_system::chat_manager::get_conversation(conversation_id)
        .map_err(|e| e.to_string())?;

    // 2. 获取角色配置
    let role_config = persistence_system::ai_config_manager::get_role_config(conversation.role_id)
        .map_err(|e| e.to_string())?;

    // 3. 插入用户消息
    persistence_system::chat_manager::insert_message(
        conversation_id,
        "user".to_string(),
        user_message.clone(),
        image_paths.clone(),
    ).map_err(|e| e.to_string())?;

    // 4. 获取历史消息（包含刚插入的用户消息）
    let history = persistence_system::chat_manager::get_messages(conversation_id)
        .map_err(|e| e.to_string())?;

    // 5. 转换数据
    let chat_config = to_chat_config(&role_config);
    let messages: Vec<SimpleChatMessage> = history.iter().map(to_simple_message).collect();

    // 6. 调用 request_system
    let stream = request_system::send_chat_stream(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())?;

    // 7. 处理流式响应
    tokio::spawn(async move {
        let mut stream = Box::pin(stream);
        let mut full_response = String::new();

        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    full_response.push_str(&chunk);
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

        // 保存 AI 回复
        match persistence_system::chat_manager::insert_message(
            conversation_id,
            "assistant".to_string(),
            full_response,
            None,
        ) {
            Ok(assistant_message_id) => {
                let _ = persistence_system::chat_manager::update_conversation_time(conversation_id);
                let _ = app.emit("message-complete", serde_json::json!({
                    "assistant_message_id": assistant_message_id,
                    "conversation_id": conversation_id
                }));
            }
            Err(e) => {
                let _ = app.emit("message-error", format!("Failed to save: {}", e));
            }
        }
    });

    Ok(())
}

// ============= 递归聊天接口 =============

/// 发送递归节点消息（非流式）
#[command]
pub async fn send_recursive_node_message(
    node_id: String,
    role_id: i64,
) -> Result<String, String> {
    // 1. 获取从根到当前节点的路径
    let nodes = persistence_system::recursive_chat_manager::get_node_path_to_root(&node_id)
        .map_err(|e| e.to_string())?;

    // 2. 获取角色配置
    let role_config = persistence_system::ai_config_manager::get_role_config(role_id)
        .map_err(|e| e.to_string())?;

    // 3. 转换数据
    let chat_config = to_chat_config(&role_config);
    let messages: Vec<SimpleChatMessage> = nodes.iter().map(node_to_simple_message).collect();

    // 4. 调用 request_system
    request_system::send_chat(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())
}

/// 发送递归节点消息（流式）
#[command]
pub async fn send_recursive_node_message_stream(
    app: AppHandle,
    node_id: String,
    role_id: i64,
    temp_model: Option<String>,
) -> Result<(), String> {
    let node_id_clone = node_id.clone();

    // 1. 获取从根到当前节点的路径
    let nodes = persistence_system::recursive_chat_manager::get_node_path_to_root(&node_id)
        .map_err(|e| e.to_string())?;

    // 2. 获取角色配置
    let role_config = persistence_system::ai_config_manager::get_role_config(role_id)
        .map_err(|e| e.to_string())?;

    // 3. 转换数据，支持临时模型覆盖
    let mut chat_config = to_chat_config(&role_config);
    if let Some(model) = temp_model {
        if !model.is_empty() {
            chat_config.model = model;
        }
    }
    let messages: Vec<SimpleChatMessage> = nodes.iter().map(node_to_simple_message).collect();

    // 4. 调用 request_system
    let stream = request_system::send_chat_stream(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())?;

    // 5. 处理流式响应
    tokio::spawn(async move {
        let node_id = node_id_clone;
        let mut stream = Box::pin(stream);
        let mut full_response = String::new();

        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    full_response.push_str(&chunk);
                    if let Err(e) = app.emit("recursive-message-chunk", serde_json::json!({
                        "node_id": node_id,
                        "chunk": chunk
                    })) {
                        eprintln!("Failed to emit: {}", e);
                        break;
                    }
                }
                Err(e) => {
                    let _ = app.emit("recursive-message-error", serde_json::json!({
                        "node_id": node_id,
                        "error": e.to_string()
                    }));
                    return;
                }
            }
        }

        let _ = app.emit("recursive-message-complete", serde_json::json!({
            "node_id": node_id,
            "content": full_response
        }));
    });

    Ok(())
}

// ============= 模型管理接口 =============

/// 获取可用模型列表
#[command]
pub async fn get_available_models(provider_id: i64) -> Result<Vec<String>, String> {
    // 1. 获取供应商配置
    let provider_config = persistence_system::ai_config_manager::get_provider_config(provider_id)
        .map_err(|e| e.to_string())?;

    // 2. 调用 request_system
    request_system::get_available_models(
        provider_config.api_key,
        provider_config.base_url,
    )
    .await
    .map_err(|e| e.to_string())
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
    // 1. 获取供应商配置
    let provider_config = persistence_system::ai_config_manager::get_provider_config(provider_id)
        .map_err(|e| e.to_string())?;

    // 2. 构建配置
    let chat_config = ChatConfig {
        api_key: provider_config.api_key,
        base_url: provider_config.base_url,
        model,
        system_prompt,
        temperature,
        max_tokens,
        top_p: None,
        top_k: None,
    };

    // 3. 构建消息
    let messages = vec![SimpleChatMessage {
        role: "user".to_string(),
        content: user_message,
        image_paths: None,
    }];

    // 4. 调用 request_system
    request_system::send_chat(&chat_config, messages)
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
    // 1. 获取供应商配置
    let provider_config = persistence_system::ai_config_manager::get_provider_config(provider_id)
        .map_err(|e| e.to_string())?;

    // 2. 构建配置
    let chat_config = ChatConfig {
        api_key: provider_config.api_key,
        base_url: provider_config.base_url,
        model,
        system_prompt,
        temperature,
        max_tokens,
        top_p: None,
        top_k: None,
    };

    // 3. 构建消息
    let messages = vec![SimpleChatMessage {
        role: "user".to_string(),
        content: user_message,
        image_paths: None,
    }];

    // 4. 调用 request_system
    let stream = request_system::send_chat_stream(&chat_config, messages)
        .await
        .map_err(|e| e.to_string())?;

    // 5. 处理流式响应
    tokio::spawn(async move {
        let mut stream = Box::pin(stream);
        while let Some(result) = stream.next().await {
            match result {
                Ok(chunk) => {
                    if let Err(e) = app.emit("message-chunk", chunk) {
                        eprintln!("Failed to emit: {}", e);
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
