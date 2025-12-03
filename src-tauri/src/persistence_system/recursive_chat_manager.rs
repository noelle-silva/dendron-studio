//! # 递归聊天管理模块
//!
//! 功能：管理递归聊天会话和节点的CRUD操作（基于 JSON 存储）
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
    let empty_nodes = "[]";

    conn_guard.execute(
        "INSERT INTO recursive_conversations (title, nodes_data, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![title, empty_nodes, now, now],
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
    ai_role_id: Option<i64>,
    model: Option<String>,
    temp_model: Option<String>,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 读取当前节点数据
    let nodes_json: String = conn_guard.query_row(
        "SELECT nodes_data FROM recursive_conversations WHERE id = ?1",
        [conversation_id],
        |row| row.get(0),
    )?;

    // 反序列化
    let mut nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

    // AI节点默认展开,其他节点默认收起
    let default_expanded = role == "ai";

    // 添加新节点
    nodes.push(RecursiveNode {
        id,
        conversation_id: Some(conversation_id),
        parent_id,
        role,
        content,
        expanded: default_expanded,
        created_at: now,
        ai_role_id,
        model,
        temp_model,
    });

    // 序列化回 JSON
    let updated_json = serde_json::to_string(&nodes)
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

    // 更新数据库
    conn_guard.execute(
        "UPDATE recursive_conversations SET nodes_data = ?1, updated_at = ?2 WHERE id = ?3",
        params![updated_json, now, conversation_id],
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

    // 读取 JSON 数据
    let nodes_json: String = conn_guard.query_row(
        "SELECT nodes_data FROM recursive_conversations WHERE id = ?1",
        [conversation_id],
        |row| row.get(0),
    )?;

    // 反序列化
    let mut nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

    // 补充 conversation_id（为了兼容前端）
    for node in &mut nodes {
        node.conversation_id = Some(conversation_id);
    }

    Ok(nodes)
}

/// 获取单个节点
pub fn get_node(node_id: String) -> Result<RecursiveNode, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    // 查询所有会话，找到包含该节点的会话
    let mut stmt = conn_guard.prepare(
        "SELECT id, nodes_data FROM recursive_conversations"
    )?;

    let conversations: Vec<(i64, String)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;

    for (conv_id, nodes_json) in conversations {
        let nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

        if let Some(mut node) = nodes.into_iter().find(|n| n.id == node_id) {
            node.conversation_id = Some(conv_id);
            return Ok(node);
        }
    }

    Err(PersistenceError::DatabaseError(format!("Node not found: {}", node_id)))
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

    // 查询所有会话，找到包含该节点的会话
    let mut stmt = conn_guard.prepare(
        "SELECT id, nodes_data FROM recursive_conversations"
    )?;

    let conversations: Vec<(i64, String)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    for (conv_id, nodes_json) in conversations {
        let mut nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

        if let Some(node) = nodes.iter_mut().find(|n| n.id == node_id) {
            node.content = content;

            // 序列化并更新
            let updated_json = serde_json::to_string(&nodes)
                .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

            conn_guard.execute(
                "UPDATE recursive_conversations SET nodes_data = ?1, updated_at = ?2 WHERE id = ?3",
                params![updated_json, now, conv_id],
            )?;

            return Ok(());
        }
    }

    Err(PersistenceError::DatabaseError(format!("Node not found: {}", node_id)))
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

    // 查询所有会话，找到包含该节点的会话
    let mut stmt = conn_guard.prepare(
        "SELECT id, nodes_data FROM recursive_conversations"
    )?;

    let conversations: Vec<(i64, String)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    for (conv_id, nodes_json) in conversations {
        let mut nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

        if let Some(node) = nodes.iter_mut().find(|n| n.id == node_id) {
            node.expanded = expanded;

            // 序列化并更新
            let updated_json = serde_json::to_string(&nodes)
                .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

            conn_guard.execute(
                "UPDATE recursive_conversations SET nodes_data = ?1 WHERE id = ?2",
                params![updated_json, conv_id],
            )?;

            return Ok(());
        }
    }

    Err(PersistenceError::DatabaseError(format!("Node not found: {}", node_id)))
}

/// 删除节点（级联删除所有子节点）
pub fn delete_node(node_id: String) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 查询所有会话，找到包含该节点的会话
    let mut stmt = conn_guard.prepare(
        "SELECT id, nodes_data FROM recursive_conversations"
    )?;

    let conversations: Vec<(i64, String)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    for (conv_id, nodes_json) in conversations {
        let nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

        // 查找要删除的节点
        if nodes.iter().any(|n| n.id == node_id) {
            // 递归收集要删除的节点 ID（包括所有子节点）
            let mut to_delete = vec![node_id.clone()];
            let mut i = 0;
            while i < to_delete.len() {
                let parent = to_delete[i].clone();  // 克隆 parent 避免借用冲突
                for node in &nodes {
                    if node.parent_id.as_ref() == Some(&parent) {
                        to_delete.push(node.id.clone());
                    }
                }
                i += 1;
            }

            // 过滤掉要删除的节点
            let filtered_nodes: Vec<RecursiveNode> = nodes
                .into_iter()
                .filter(|n| !to_delete.contains(&n.id))
                .collect();

            // 序列化并更新
            let updated_json = serde_json::to_string(&filtered_nodes)
                .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

            conn_guard.execute(
                "UPDATE recursive_conversations SET nodes_data = ?1, updated_at = ?2 WHERE id = ?3",
                params![updated_json, now, conv_id],
            )?;

            return Ok(());
        }
    }

    Err(PersistenceError::DatabaseError(format!("Node not found: {}", node_id)))
}

/// 删除节点但保留其子节点（子节点连接到被删除节点的父节点）
pub fn delete_node_keep_children(node_id: String) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 查询所有会话，找到包含该节点的会话
    let mut stmt = conn_guard.prepare(
        "SELECT id, nodes_data FROM recursive_conversations"
    )?;

    let conversations: Vec<(i64, String)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    for (conv_id, nodes_json) in conversations {
        let mut nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

        // 查找要删除的节点
        if let Some(target_node) = nodes.iter().find(|n| n.id == node_id) {
            let target_parent_id = target_node.parent_id.clone();

            // 更新所有直接子节点的 parent_id
            for node in &mut nodes {
                if node.parent_id.as_ref() == Some(&node_id) {
                    node.parent_id = target_parent_id.clone();
                }
            }

            // 移除目标节点
            nodes.retain(|n| n.id != node_id);

            // 序列化并更新
            let updated_json = serde_json::to_string(&nodes)
                .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

            conn_guard.execute(
                "UPDATE recursive_conversations SET nodes_data = ?1, updated_at = ?2 WHERE id = ?3",
                params![updated_json, now, conv_id],
            )?;

            return Ok(());
        }
    }

    Err(PersistenceError::DatabaseError(format!("Node not found: {}", node_id)))
}

/// 获取从根节点到指定节点的路径（用于构建上下文）
/// 返回的节点列表按从根到当前节点的顺序排列
pub fn get_node_path_to_root(node_id: &str) -> Result<Vec<RecursiveNode>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    // 查询所有会话，找到包含该节点的会话
    let mut stmt = conn_guard.prepare(
        "SELECT id, nodes_data FROM recursive_conversations"
    )?;

    let conversations: Vec<(i64, String)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;

    for (conv_id, nodes_json) in conversations {
        let nodes: Vec<RecursiveNode> = serde_json::from_str(&nodes_json)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to deserialize nodes: {}", e)))?;

        // 检查节点是否在这个会话中
        if nodes.iter().any(|n| n.id == node_id) {
            // 构建路径
            let mut path = Vec::new();
            let mut current_id = Some(node_id.to_string());

            while let Some(id) = current_id {
                if let Some(node) = nodes.iter().find(|n| n.id == id) {
                    let mut node_clone = node.clone();
                    node_clone.conversation_id = Some(conv_id);
                    current_id = node_clone.parent_id.clone();
                    path.push(node_clone);
                } else {
                    break;
                }
            }

            // 反转路径，使其从根节点到当前节点
            path.reverse();
            return Ok(path);
        }
    }

    Err(PersistenceError::DatabaseError(format!("Node not found: {}", node_id)))
}
