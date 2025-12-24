// Tauri Bridge - 对外接口

use serde_json::{json, Value};
use tauri::command;
use base64::Engine as _;
use crate::persistence_system::{
    error_handler::PersistenceError,
    db_models::{QueryCondition, Protocol, ConversationInfo, Message, RecursiveConversationInfo, RecursiveNode, KeyboardShortcut, Article, Annotation, QuestionBank, Question, QuestionAnnotation},
    query_builder, query_executor, file_manager, transaction_manager, chat_manager, recursive_chat_manager, keyboard_shortcuts_manager, article_manager, question_bank_manager,
};

// ============= 基础数据库接口 =============

#[command]
pub fn db_read(table: String, conditions: Vec<QueryCondition>) -> Result<Vec<Value>, String> {
    let sql = query_builder::build_select(&table, &conditions)
        .map_err(|e| e.to_string())?;

    let params: Vec<Value> = conditions.iter().map(|c| c.value.clone()).collect();

    query_executor::execute_query(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn db_create(table: String, data: Value) -> Result<i64, String> {
    let (sql, params) = query_builder::build_insert(&table, &data)
        .map_err(|e| e.to_string())?;

    query_executor::execute_insert(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn db_update(table: String, id: i64, data: Value) -> Result<usize, String> {
    let (sql, params) = query_builder::build_update(&table, id, &data)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn db_delete(table: String, id: i64) -> Result<usize, String> {
    let sql = query_builder::build_delete(&table, id)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &[json!(id)])
        .map_err(|e| e.to_string())
}

// ============= 基础文件接口 =============

#[command]
pub fn file_write(file_type: String, file_name: String, data: Vec<u8>) -> Result<String, String> {
    file_manager::save_file(&file_type, &file_name, &data)
        .map_err(|e| e.to_string())
}

#[command]
pub fn file_read(relative_path: String) -> Result<Vec<u8>, String> {
    file_manager::load_file(&relative_path)
        .map_err(|e| e.to_string())
}

#[command]
pub fn file_delete(relative_path: String) -> Result<(), String> {
    file_manager::remove_file(&relative_path)
        .map_err(|e| e.to_string())
}

// ============= AI 供应商管理接口 =============

#[command]
pub fn create_ai_provider(
    name: String,
    base_url: String,
    protocol: String,
    api_key: String,
) -> Result<i64, String> {
    Protocol::from_string(&protocol)
        .ok_or_else(|| format!("Invalid protocol: {}", protocol))?;

    let now = chrono::Utc::now().timestamp();

    let (sql, params) = query_builder::build_insert(
        "ai_providers",
        &json!({
            "name": name,
            "base_url": base_url,
            "protocol": protocol,
            "api_key": api_key,
            "is_active": 1,
            "created_at": now,
            "updated_at": now
        }),
    ).map_err(|e| e.to_string())?;

    query_executor::execute_insert(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn get_ai_providers(active_only: bool) -> Result<Vec<Value>, String> {
    let sql = if active_only {
        "SELECT * FROM ai_providers WHERE is_active = 1".to_string()
    } else {
        "SELECT * FROM ai_providers".to_string()
    };

    query_executor::execute_query(&sql, &[])
        .map_err(|e| e.to_string())
}

#[command]
pub fn update_ai_provider(
    id: i64,
    name: Option<String>,
    base_url: Option<String>,
    protocol: Option<String>,
    api_key: Option<String>,
    is_active: Option<bool>,
) -> Result<usize, String> {
    let mut updates = json!({});

    if let Some(n) = name {
        updates["name"] = json!(n);
    }
    if let Some(u) = base_url {
        updates["base_url"] = json!(u);
    }
    if let Some(p) = protocol {
        Protocol::from_string(&p)
            .ok_or_else(|| format!("Invalid protocol: {}", p))?;
        updates["protocol"] = json!(p);
    }
    if let Some(k) = api_key {
        updates["api_key"] = json!(k);
    }
    if let Some(a) = is_active {
        updates["is_active"] = json!(if a { 1 } else { 0 });
    }

    updates["updated_at"] = json!(chrono::Utc::now().timestamp());

    let (sql, params) = query_builder::build_update("ai_providers", id, &updates)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn delete_ai_provider(id: i64) -> Result<usize, String> {
    let sql = query_builder::build_delete("ai_providers", id)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &[json!(id)])
        .map_err(|e| e.to_string())
}

// ============= AI 角色管理接口 =============

#[command]
pub fn create_ai_role(
    name: String,
    system_prompt: String,
    provider_id: i64,
    model: String,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
    avatar_path: Option<String>,
) -> Result<i64, String> {
    let now = chrono::Utc::now().timestamp();

    let (sql, params) = query_builder::build_insert(
        "ai_roles",
        &json!({
            "name": name,
            "system_prompt": system_prompt,
            "avatar_path": avatar_path,
            "provider_id": provider_id,
            "model": model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "is_active": 1,
            "created_at": now,
            "updated_at": now
        }),
    ).map_err(|e| e.to_string())?;

    query_executor::execute_insert(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn get_ai_roles(active_only: bool) -> Result<Vec<Value>, String> {
    let sql = if active_only {
        "SELECT * FROM ai_roles WHERE is_active = 1".to_string()
    } else {
        "SELECT * FROM ai_roles".to_string()
    };

    query_executor::execute_query(&sql, &[])
        .map_err(|e| e.to_string())
}

#[command]
pub fn get_ai_role(id: i64) -> Result<Value, String> {
    let sql = "SELECT * FROM ai_roles WHERE id = ?1".to_string();

    let results = query_executor::execute_query(&sql, &[json!(id)])
        .map_err(|e| e.to_string())?;

    results.into_iter().next()
        .ok_or_else(|| "AI role not found".to_string())
}

#[command]
pub fn update_ai_role(
    id: i64,
    name: Option<String>,
    system_prompt: Option<String>,
    provider_id: Option<i64>,
    model: Option<String>,
    temperature: Option<f32>,
    max_tokens: Option<i32>,
    avatar_path: Option<String>,
    is_active: Option<bool>,
) -> Result<usize, String> {
    let mut updates = json!({});

    if let Some(n) = name {
        updates["name"] = json!(n);
    }
    if let Some(s) = system_prompt {
        updates["system_prompt"] = json!(s);
    }
    if let Some(p) = provider_id {
        updates["provider_id"] = json!(p);
    }
    if let Some(m) = model {
        updates["model"] = json!(m);
    }
    if let Some(t) = temperature {
        updates["temperature"] = json!(t);
    }
    if let Some(mt) = max_tokens {
        updates["max_tokens"] = json!(mt);
    }
    if let Some(a) = avatar_path {
        updates["avatar_path"] = json!(a);
    }
    if let Some(active) = is_active {
        updates["is_active"] = json!(if active { 1 } else { 0 });
    }

    updates["updated_at"] = json!(chrono::Utc::now().timestamp());

    let (sql, params) = query_builder::build_update("ai_roles", id, &updates)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn delete_ai_role(id: i64) -> Result<usize, String> {
    let sql = query_builder::build_delete("ai_roles", id)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &[json!(id)])
        .map_err(|e| e.to_string())
}

// ============= AI 聊天管理接口 =============

/// 创建新会话
#[command]
pub fn create_conversation(
    role_id: i64,
    title: Option<String>,
) -> Result<i64, String> {
    chat_manager::create_conversation(role_id, title)
        .map_err(|e| e.to_string())
}

/// 获取指定角色的所有会话
#[command]
pub fn get_conversations_by_role(role_id: i64) -> Result<Vec<ConversationInfo>, String> {
    chat_manager::get_conversations_by_role(role_id)
        .map_err(|e| e.to_string())
}

/// 获取单个会话详情
#[command]
pub fn get_conversation(conversation_id: i64) -> Result<ConversationInfo, String> {
    chat_manager::get_conversation(conversation_id)
        .map_err(|e| e.to_string())
}

/// 更新会话标题
#[command]
pub fn update_conversation_title(
    conversation_id: i64,
    title: String,
) -> Result<(), String> {
    chat_manager::update_conversation_title(conversation_id, title)
        .map_err(|e| e.to_string())
}

/// 删除会话
#[command]
pub fn delete_conversation(conversation_id: i64) -> Result<(), String> {
    chat_manager::delete_conversation(conversation_id)
        .map_err(|e| e.to_string())
}

/// 获取会话的所有消息
#[command]
pub fn get_messages(conversation_id: i64) -> Result<Vec<Message>, String> {
    chat_manager::get_messages(conversation_id)
        .map_err(|e| e.to_string())
}

// ============= 图片管理接口 =============

/// 上传聊天图片
///
/// # 参数
/// - `image_data`: 图片的 base64 编码字符串
/// - `extension`: 文件扩展名（如 "jpg", "png"）
///
/// # 返回
/// - 图片的相对路径
#[command]
pub fn upload_chat_image(image_data: String, extension: String) -> Result<String, String> {
    // 解码 base64
    let data = base64::engine::general_purpose::STANDARD.decode(&image_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    crate::persistence_system::image_manager::save_chat_image(&data, &extension)
        .map_err(|e| e.to_string())
}

/// 上传角色头像
///
/// # 参数
/// - `image_data`: 图片的 base64 编码字符串
/// - `extension`: 文件扩展名（如 "jpg", "png"）
///
/// # 返回
/// - 图片的相对路径
#[command]
pub fn upload_avatar(image_data: String, extension: String) -> Result<String, String> {
    // 解码 base64
    let data = base64::engine::general_purpose::STANDARD.decode(&image_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    crate::persistence_system::image_manager::save_avatar(&data, &extension)
        .map_err(|e| e.to_string())
}

/// 获取图片的完整路径（用于前端显示）
///
/// # 参数
/// - `relative_path`: 图片的相对路径
///
/// # 返回
/// - 图片的绝对路径
#[command]
pub fn get_image_path(relative_path: String) -> Result<String, String> {
    crate::persistence_system::image_manager::get_image_full_path(&relative_path)
        .map_err(|e| e.to_string())
}

/// 删除聊天图片
///
/// # 参数
/// - `relative_path`: 图片的相对路径
#[command]
pub fn delete_chat_image(relative_path: String) -> Result<(), String> {
    crate::persistence_system::image_manager::delete_chat_image(&relative_path)
        .map_err(|e| e.to_string())
}

// ============= 递归聊天管理接口 =============

/// 创建递归聊天会话
#[command]
pub fn create_recursive_conversation(
    title: String,
) -> Result<i64, String> {
    recursive_chat_manager::create_conversation(title)
        .map_err(|e| e.to_string())
}

/// 获取所有递归聊天会话
#[command]
pub fn get_all_recursive_conversations() -> Result<Vec<RecursiveConversationInfo>, String> {
    recursive_chat_manager::get_all_conversations()
        .map_err(|e| e.to_string())
}

/// 获取单个递归聊天会话
#[command]
pub fn get_recursive_conversation(conversation_id: i64) -> Result<RecursiveConversationInfo, String> {
    recursive_chat_manager::get_conversation(conversation_id)
        .map_err(|e| e.to_string())
}

/// 更新递归聊天会话标题
#[command]
pub fn update_recursive_conversation_title(
    conversation_id: i64,
    title: String,
) -> Result<(), String> {
    recursive_chat_manager::update_conversation_title(conversation_id, title)
        .map_err(|e| e.to_string())
}

/// 删除递归聊天会话
#[command]
pub fn delete_recursive_conversation(conversation_id: i64) -> Result<(), String> {
    recursive_chat_manager::delete_conversation(conversation_id)
        .map_err(|e| e.to_string())
}

/// 创建递归聊天节点
#[command]
pub fn create_recursive_node(
    id: String,
    conversation_id: i64,
    parent_id: Option<String>,
    role: String,
    content: String,
    ai_role_id: Option<i64>,
    model: Option<String>,
    temp_model: Option<String>,
) -> Result<(), String> {
    recursive_chat_manager::create_node(id, conversation_id, parent_id, role, content, ai_role_id, model, temp_model)
        .map_err(|e| e.to_string())
}

/// 获取会话的所有节点
#[command]
pub fn get_recursive_nodes(conversation_id: i64) -> Result<Vec<RecursiveNode>, String> {
    recursive_chat_manager::get_nodes_by_conversation(conversation_id)
        .map_err(|e| e.to_string())
}

/// 获取单个节点
#[command]
pub fn get_recursive_node(node_id: String) -> Result<RecursiveNode, String> {
    recursive_chat_manager::get_node(node_id)
        .map_err(|e| e.to_string())
}

/// 更新节点内容
#[command]
pub fn update_recursive_node_content(
    node_id: String,
    content: String,
) -> Result<(), String> {
    recursive_chat_manager::update_node_content(node_id, content)
        .map_err(|e| e.to_string())
}

/// 更新节点展开状态
#[command]
pub fn update_recursive_node_expanded(
    node_id: String,
    expanded: bool,
) -> Result<(), String> {
    recursive_chat_manager::update_node_expanded(node_id, expanded)
        .map_err(|e| e.to_string())
}

/// 删除节点（级联删除所有子节点）
#[command]
pub fn delete_recursive_node(node_id: String) -> Result<(), String> {
    recursive_chat_manager::delete_node(node_id)
        .map_err(|e| e.to_string())
}

/// 删除节点但保留其子节点
#[command]
pub fn delete_recursive_node_keep_children(node_id: String) -> Result<(), String> {
    recursive_chat_manager::delete_node_keep_children(node_id)
        .map_err(|e| e.to_string())
}

// ============= 快捷键配置管理接口 =============

/// 获取所有快捷键配置
#[command]
pub fn get_all_keyboard_shortcuts() -> Result<Vec<KeyboardShortcut>, String> {
    keyboard_shortcuts_manager::get_all_keyboard_shortcuts()
        .map_err(|e| e.to_string())
}

/// 更新快捷键配置
#[command]
pub fn update_keyboard_shortcut(
    action: String,
    key_combination: Option<String>,
) -> Result<(), String> {
    keyboard_shortcuts_manager::update_keyboard_shortcut(action, key_combination)
        .map_err(|e| e.to_string())
}

/// 检查快捷键是否已被使用
#[command]
pub fn is_key_combination_used(
    key_combination: String,
    exclude_action: Option<String>,
) -> Result<bool, String> {
    keyboard_shortcuts_manager::is_key_combination_used(
        &key_combination,
        exclude_action.as_deref(),
    )
    .map_err(|e| e.to_string())
}

// ============= 提示词模板管理接口 =============

#[command]
pub fn get_prompt_templates() -> Result<Vec<Value>, String> {
    let sql = "SELECT * FROM prompt_templates ORDER BY created_at DESC";
    query_executor::execute_query(sql, &[])
        .map_err(|e| e.to_string())
}

#[command]
pub fn create_prompt_template(
    name: String,
    content: String,
) -> Result<i64, String> {
    let now = chrono::Utc::now().timestamp();
    let (sql, params) = query_builder::build_insert(
        "prompt_templates",
        &json!({
            "name": name,
            "content": content,
            "created_at": now,
            "updated_at": now
        }),
    ).map_err(|e| e.to_string())?;

    query_executor::execute_insert(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn update_prompt_template(
    id: i64,
    name: Option<String>,
    content: Option<String>,
) -> Result<usize, String> {
    let mut updates = json!({});

    if let Some(n) = name {
        updates["name"] = json!(n);
    }
    if let Some(c) = content {
        updates["content"] = json!(c);
    }

    updates["updated_at"] = json!(chrono::Utc::now().timestamp());

    let (sql, params) = query_builder::build_update("prompt_templates", id, &updates)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn delete_prompt_template(id: i64) -> Result<usize, String> {
    let sql = query_builder::build_delete("prompt_templates", id)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &[json!(id)])
        .map_err(|e| e.to_string())
}

// ============= 工具页面管理接口 =============

#[command]
pub fn get_tool_pages() -> Result<Vec<Value>, String> {
    let sql = "SELECT * FROM tool_pages ORDER BY created_at DESC";
    query_executor::execute_query(sql, &[])
        .map_err(|e| e.to_string())
}

#[command]
pub fn create_tool_page(
    name: String,
    template_ids: String,
) -> Result<i64, String> {
    let now = chrono::Utc::now().timestamp();
    let (sql, params) = query_builder::build_insert(
        "tool_pages",
        &json!({
            "name": name,
            "template_ids": template_ids,
            "created_at": now,
            "updated_at": now
        }),
    ).map_err(|e| e.to_string())?;

    query_executor::execute_insert(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn update_tool_page(
    id: i64,
    name: Option<String>,
    template_ids: Option<String>,
) -> Result<usize, String> {
    let mut updates = json!({});

    if let Some(n) = name {
        updates["name"] = json!(n);
    }
    if let Some(t) = template_ids {
        updates["template_ids"] = json!(t);
    }

    updates["updated_at"] = json!(chrono::Utc::now().timestamp());

    let (sql, params) = query_builder::build_update("tool_pages", id, &updates)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &params)
        .map_err(|e| e.to_string())
}

#[command]
pub fn delete_tool_page(id: i64) -> Result<usize, String> {
    let sql = query_builder::build_delete("tool_pages", id)
        .map_err(|e| e.to_string())?;

    query_executor::execute_update(&sql, &[json!(id)])
        .map_err(|e| e.to_string())
}

// ============= 文章与批注管理接口 =============

/// 创建文章
#[command]
pub fn create_article(
    title: String,
    content: String,
) -> Result<i64, String> {
    article_manager::create_article(title, content)
        .map_err(|e| e.to_string())
}

/// 获取文章列表
#[command]
pub fn get_articles() -> Result<Vec<Article>, String> {
    article_manager::get_articles()
        .map_err(|e| e.to_string())
}

/// 获取单篇文章
#[command]
pub fn get_article(id: i64) -> Result<Article, String> {
    article_manager::get_article(id)
        .map_err(|e| e.to_string())
}

/// 更新文章
#[command]
pub fn update_article(
    id: i64,
    title: Option<String>,
    content: Option<String>,
) -> Result<(), String> {
    article_manager::update_article(id, title, content)
        .map_err(|e| e.to_string())
}

/// 删除文章
#[command]
pub fn delete_article(id: i64) -> Result<(), String> {
    article_manager::delete_article(id)
        .map_err(|e| e.to_string())
}

/// 创建批注
#[command]
pub fn create_annotation(
    article_id: i64,
    selection_text: String,
    selection_start: i64,
    selection_end: i64,
    question: String,
    answer: String,
) -> Result<i64, String> {
    article_manager::create_annotation(
        article_id,
        selection_text,
        selection_start,
        selection_end,
        question,
        answer,
    )
    .map_err(|e| e.to_string())
}

/// 获取文章的批注列表
#[command]
pub fn get_annotations(article_id: i64) -> Result<Vec<Annotation>, String> {
    article_manager::get_annotations(article_id)
        .map_err(|e| e.to_string())
}

/// 删除批注
#[command]
pub fn delete_annotation(id: i64) -> Result<(), String> {
    article_manager::delete_annotation(id)
        .map_err(|e| e.to_string())
}

// ============= 题库与题目管理接口 =============

/// 创建题库
#[command]
pub fn create_question_bank(
    title: String,
    description: Option<String>,
) -> Result<i64, String> {
    question_bank_manager::create_question_bank(title, description)
        .map_err(|e| e.to_string())
}

/// 获取题库列表
#[command]
pub fn get_question_banks() -> Result<Vec<QuestionBank>, String> {
    question_bank_manager::get_question_banks()
        .map_err(|e| e.to_string())
}

/// 获取单个题库
#[command]
pub fn get_question_bank(id: i64) -> Result<QuestionBank, String> {
    question_bank_manager::get_question_bank(id)
        .map_err(|e| e.to_string())
}

/// 更新题库
#[command]
pub fn update_question_bank(
    id: i64,
    title: Option<String>,
    description: Option<String>,
) -> Result<(), String> {
    question_bank_manager::update_question_bank(id, title, description)
        .map_err(|e| e.to_string())
}

/// 删除题库
#[command]
pub fn delete_question_bank(id: i64) -> Result<(), String> {
    question_bank_manager::delete_question_bank(id)
        .map_err(|e| e.to_string())
}

/// 从 JSON 导入题库
#[command]
pub fn import_question_bank_from_json(json_str: String) -> Result<i64, String> {
    question_bank_manager::import_from_json(json_str)
        .map_err(|e| e.to_string())
}

/// 创建题目
#[command]
pub fn create_question(
    bank_id: i64,
    content: String,
    metadata: Option<String>,
) -> Result<i64, String> {
    question_bank_manager::create_question(bank_id, content, metadata)
        .map_err(|e| e.to_string())
}

/// 获取题库下的所有题目
#[command]
pub fn get_questions(bank_id: i64) -> Result<Vec<Question>, String> {
    question_bank_manager::get_questions(bank_id)
        .map_err(|e| e.to_string())
}

/// 获取单个题目
#[command]
pub fn get_question(id: i64) -> Result<Question, String> {
    question_bank_manager::get_question(id)
        .map_err(|e| e.to_string())
}

/// 更新题目
#[command]
pub fn update_question(
    id: i64,
    content: Option<String>,
    metadata: Option<String>,
) -> Result<(), String> {
    question_bank_manager::update_question(id, content, metadata)
        .map_err(|e| e.to_string())
}

/// 删除题目
#[command]
pub fn delete_question(id: i64) -> Result<(), String> {
    question_bank_manager::delete_question(id)
        .map_err(|e| e.to_string())
}

/// 创建题目批注
#[command]
pub fn create_question_annotation(
    question_id: i64,
    selection_text: String,
    selection_start: i64,
    selection_end: i64,
    question: String,
    answer: String,
) -> Result<i64, String> {
    question_bank_manager::create_question_annotation(
        question_id,
        selection_text,
        selection_start,
        selection_end,
        question,
        answer,
    )
    .map_err(|e| e.to_string())
}

/// 获取题目的批注列表
#[command]
pub fn get_question_annotations(question_id: i64) -> Result<Vec<QuestionAnnotation>, String> {
    question_bank_manager::get_question_annotations(question_id)
        .map_err(|e| e.to_string())
}

/// 删除题目批注
#[command]
pub fn delete_question_annotation(id: i64) -> Result<(), String> {
    question_bank_manager::delete_question_annotation(id)
        .map_err(|e| e.to_string())
}

/// 上传题目图片
///
/// # 参数
/// - `image_data`: 图片的 base64 编码字符串
/// - `extension`: 文件扩展名（如 "jpg", "png"）
///
/// # 返回
/// - 图片的相对路径
#[command]
pub fn upload_question_image(image_data: String, extension: String) -> Result<String, String> {
    // 解码 base64
    let data = base64::engine::general_purpose::STANDARD.decode(&image_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    crate::persistence_system::image_manager::save_question_image(&data, &extension)
        .map_err(|e| e.to_string())
}
