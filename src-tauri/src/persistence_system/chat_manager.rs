//! # 聊天管理模块
//!
//! 功能：管理聊天会话和消息的CRUD操作
//! 输入：会话/消息数据
//! 输出：数据库操作结果

use crate::persistence_system::{
    db_connection, db_models::{Conversation, ConversationInfo, Message}, error_handler::PersistenceError,
};
use rusqlite::params;

// ============= 会话管理 =============

/// 创建新会话
pub fn create_conversation(
    role_id: i64,
    title: Option<String>,
) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "INSERT INTO conversations (role_id, title, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![role_id, title, now, now],
    )?;

    Ok(conn_guard.last_insert_rowid())
}

/// 获取指定角色的所有会话（按更新时间降序）
pub fn get_conversations_by_role(role_id: i64) -> Result<Vec<ConversationInfo>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT c.id, c.role_id, r.name as role_name, c.title, c.created_at, c.updated_at
         FROM conversations c
         JOIN ai_roles r ON c.role_id = r.id
         WHERE c.role_id = ?1
         ORDER BY c.updated_at DESC"
    )?;

    let conversations = stmt.query_map([role_id], |row| {
        Ok(ConversationInfo {
            id: row.get(0)?,
            role_id: row.get(1)?,
            role_name: row.get(2)?,
            title: row.get(3)?,
            created_at: row.get(4)?,
            updated_at: row.get(5)?,
        })
    })?
    .collect::<Result<Vec<_>, _>>()?;

    Ok(conversations)
}

/// 获取单个会话详情
pub fn get_conversation(conversation_id: i64) -> Result<ConversationInfo, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let conversation = conn_guard.query_row(
        "SELECT c.id, c.role_id, r.name as role_name, c.title, c.created_at, c.updated_at
         FROM conversations c
         JOIN ai_roles r ON c.role_id = r.id
         WHERE c.id = ?1",
        [conversation_id],
        |row| {
            Ok(ConversationInfo {
                id: row.get(0)?,
                role_id: row.get(1)?,
                role_name: row.get(2)?,
                title: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        },
    )?;

    Ok(conversation)
}

/// 更新会话标题
pub fn update_conversation_title(
    conversation_id: i64,
    title: String,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute(
        "UPDATE conversations SET title = ?1 WHERE id = ?2",
        params![title, conversation_id],
    )?;

    Ok(())
}

/// 更新会话的 updated_at 时间
pub fn update_conversation_time(conversation_id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "UPDATE conversations SET updated_at = ?1 WHERE id = ?2",
        params![now, conversation_id],
    )?;

    Ok(())
}

/// 删除会话（级联删除所有消息）
pub fn delete_conversation(conversation_id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute(
        "DELETE FROM conversations WHERE id = ?1",
        [conversation_id],
    )?;

    Ok(())
}

// ============= 消息管理 =============

/// 插入一条消息
pub fn insert_message(
    conversation_id: i64,
    role: String,
    content: String,
    image_paths: Option<Vec<String>>,
) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 将 image_paths 转换为 JSON 字符串
    let image_paths_json = image_paths.map(|paths| serde_json::to_string(&paths).unwrap_or_default());

    conn_guard.execute(
        "INSERT INTO messages (conversation_id, role, content, image_paths, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![conversation_id, role, content, image_paths_json, now],
    )?;

    Ok(conn_guard.last_insert_rowid())
}

/// 获取会话的所有消息（按创建时间升序）
pub fn get_messages(conversation_id: i64) -> Result<Vec<Message>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, conversation_id, role, content, image_paths, created_at
         FROM messages
         WHERE conversation_id = ?1
         ORDER BY created_at ASC"
    )?;

    let messages = stmt.query_map([conversation_id], |row| {
        let image_paths_json: Option<String> = row.get(4)?;
        let image_paths = image_paths_json.and_then(|json| serde_json::from_str(&json).ok());

        Ok(Message {
            id: row.get(0)?,
            conversation_id: row.get(1)?,
            role: row.get(2)?,
            content: row.get(3)?,
            image_paths,
            created_at: row.get(5)?,
        })
    })?
    .collect::<Result<Vec<_>, _>>()?;

    Ok(messages)
}
