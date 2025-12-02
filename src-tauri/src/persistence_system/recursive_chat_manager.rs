//! # 递归聊天管理模块
//!
//! 功能：管理递归聊天会话和节点的CRUD操作
//! 输入：会话/节点数据
//! 输出：数据库操作结果

use crate::persistence_system::{
    db_connection,
    db_models::{RecursiveConversation, RecursiveConversationInfo, RecursiveNode},
    error_handler::PersistenceError,
};
use rusqlite::params;

// ============= 会话管理 =============

/// 创建新递归聊天会话
pub fn create_conversation(
    title: String,
) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "INSERT INTO recursive_conversations (title, created_at, updated_at) VALUES (?1, ?2, ?3)",
        params![title, now, now],
    )?;

    Ok(conn_guard.last_insert_rowid())
}

/// 获取所有递归聊天会话（按更新时间降序）
pub fn get_all_conversations() -> Result<Vec<RecursiveConversationInfo>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, title, created_at, updated_at
         FROM recursive_conversations
         ORDER BY updated_at DESC"
    )?;

    let conversations = stmt.query_map([], |row| {
        Ok(RecursiveConversationInfo {
            id: row.get(0)?,
            title: row.get(1)?,
            created_at: row.get(2)?,
            updated_at: row.get(3)?,
        })
    })?
    .collect::<Result<Vec<_>, _>>()?;

    Ok(conversations)
}

/// 获取单个会话详情
pub fn get_conversation(conversation_id: i64) -> Result<RecursiveConversationInfo, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let conversation = conn_guard.query_row(
        "SELECT id, title, created_at, updated_at
         FROM recursive_conversations
         WHERE id = ?1",
        [conversation_id],
        |row| {
            Ok(RecursiveConversationInfo {
                id: row.get(0)?,
                title: row.get(1)?,
                created_at: row.get(2)?,
                updated_at: row.get(3)?,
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

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "UPDATE recursive_conversations SET title = ?1, updated_at = ?2 WHERE id = ?3",
        params![title, now, conversation_id],
    )?;

    Ok(())
}

/// 删除会话（级联删除所有节点）
pub fn delete_conversation(conversation_id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute(
        "DELETE FROM recursive_conversations WHERE id = ?1",
        [conversation_id],
    )?;

    Ok(())
}

// ============= 节点管理 =============

/// 创建新节点
pub fn create_node(
    id: String,
    conversation_id: i64,
    parent_id: Option<String>,
    role: String,
    content: String,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 插入节点
    conn_guard.execute(
        "INSERT INTO recursive_nodes (id, conversation_id, parent_id, role, content, expanded, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6)",
        params![id, conversation_id, parent_id, role, content, now],
    )?;

    // 在同一个连接中更新会话的更新时间
    conn_guard.execute(
        "UPDATE recursive_conversations SET updated_at = ?1 WHERE id = ?2",
        params![now, conversation_id],
    )?;

    Ok(())
}

/// 获取会话的所有节点
pub fn get_nodes_by_conversation(conversation_id: i64) -> Result<Vec<RecursiveNode>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, conversation_id, parent_id, role, content, expanded, created_at
         FROM recursive_nodes
         WHERE conversation_id = ?1
         ORDER BY created_at ASC"
    )?;

    let nodes = stmt.query_map([conversation_id], |row| {
        Ok(RecursiveNode {
            id: row.get(0)?,
            conversation_id: row.get(1)?,
            parent_id: row.get(2)?,
            role: row.get(3)?,
            content: row.get(4)?,
            expanded: row.get::<_, i64>(5)? != 0,
            created_at: row.get(6)?,
        })
    })?
    .collect::<Result<Vec<_>, _>>()?;

    Ok(nodes)
}

/// 获取单个节点
pub fn get_node(node_id: String) -> Result<RecursiveNode, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let node = conn_guard.query_row(
        "SELECT id, conversation_id, parent_id, role, content, expanded, created_at
         FROM recursive_nodes
         WHERE id = ?1",
        [&node_id],
        |row| {
            Ok(RecursiveNode {
                id: row.get(0)?,
                conversation_id: row.get(1)?,
                parent_id: row.get(2)?,
                role: row.get(3)?,
                content: row.get(4)?,
                expanded: row.get::<_, i64>(5)? != 0,
                created_at: row.get(6)?,
            })
        },
    )?;

    Ok(node)
}

/// 更新节点内容
pub fn update_node_content(
    node_id: String,
    content: String,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 更新节点内容
    conn_guard.execute(
        "UPDATE recursive_nodes SET content = ?1 WHERE id = ?2",
        params![content, node_id],
    )?;

    // 获取节点的 conversation_id 并在同一连接中更新会话时间
    let conversation_id: i64 = conn_guard.query_row(
        "SELECT conversation_id FROM recursive_nodes WHERE id = ?1",
        [&node_id],
        |row| row.get(0),
    )?;

    conn_guard.execute(
        "UPDATE recursive_conversations SET updated_at = ?1 WHERE id = ?2",
        params![now, conversation_id],
    )?;

    Ok(())
}

/// 更新节点展开状态
pub fn update_node_expanded(
    node_id: String,
    expanded: bool,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute(
        "UPDATE recursive_nodes SET expanded = ?1 WHERE id = ?2",
        params![if expanded { 1 } else { 0 }, node_id],
    )?;

    Ok(())
}

/// 删除节点（级联删除所有子节点）
pub fn delete_node(node_id: String) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 获取 conversation_id 用于更新会话时间
    let conversation_id: i64 = conn_guard.query_row(
        "SELECT conversation_id FROM recursive_nodes WHERE id = ?1",
        [&node_id],
        |row| row.get(0),
    )?;

    // 删除节点
    conn_guard.execute(
        "DELETE FROM recursive_nodes WHERE id = ?1",
        [&node_id],
    )?;

    // 在同一连接中更新会话时间
    conn_guard.execute(
        "UPDATE recursive_conversations SET updated_at = ?1 WHERE id = ?2",
        params![now, conversation_id],
    )?;

    Ok(())
}

/// 获取从根节点到指定节点的路径（用于构建上下文）
/// 返回的节点列表按从根到当前节点的顺序排列
pub fn get_node_path_to_root(node_id: &str) -> Result<Vec<RecursiveNode>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut path = Vec::new();
    let mut current_id = Some(node_id.to_string());

    // 从当前节点向上遍历到根节点
    while let Some(id) = current_id {
        let node = conn_guard.query_row(
            "SELECT id, conversation_id, parent_id, role, content, expanded, created_at
             FROM recursive_nodes
             WHERE id = ?1",
            [&id],
            |row| {
                Ok(RecursiveNode {
                    id: row.get(0)?,
                    conversation_id: row.get(1)?,
                    parent_id: row.get(2)?,
                    role: row.get(3)?,
                    content: row.get(4)?,
                    expanded: row.get(5)?,
                    created_at: row.get(6)?,
                })
            },
        )?;

        current_id = node.parent_id.clone();
        path.push(node);
    }

    // 反转路径，使其从根节点到当前节点
    path.reverse();

    Ok(path)
}
