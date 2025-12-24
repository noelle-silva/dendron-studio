// 数据库迁移管理器

use crate::persistence_system::db_connection;
use crate::persistence_system::error_handler::PersistenceError;

// 当前数据库版本
const CURRENT_VERSION: i64 = 16;

// 初始化数据库（创建版本表和基础表）
pub fn initialize_database() -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    // 创建版本表
    conn_guard.execute(
        "CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER PRIMARY KEY,
            applied_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 检查当前版本
    let current_version = get_current_version(&conn_guard)?;

    // 执行迁移
    if current_version < CURRENT_VERSION {
        for version in (current_version + 1)..=CURRENT_VERSION {
            apply_migration(&conn_guard, version)?;
        }
    }

    Ok(())
}

// 获取当前数据库版本
fn get_current_version(conn: &rusqlite::Connection) -> Result<i64, PersistenceError> {
    let version: Result<Option<i64>, rusqlite::Error> = conn.query_row(
        "SELECT MAX(version) FROM schema_version",
        [],
        |row| row.get(0),
    );

    match version {
        Ok(Some(v)) => Ok(v),
        Ok(None) => Ok(0),  // 表存在但没有记录
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(0),
        Err(e) => Err(PersistenceError::DatabaseError(e.to_string())),
    }
}

// 应用迁移
fn apply_migration(conn: &rusqlite::Connection, version: i64) -> Result<(), PersistenceError> {
    match version {
        1 => apply_migration_v1(conn)?,
        2 => apply_migration_v2(conn)?,
        3 => apply_migration_v3(conn)?,
        4 => apply_migration_v4(conn)?,
        5 => apply_migration_v5(conn)?,
        6 => apply_migration_v6(conn)?,
        7 => apply_migration_v7(conn)?,
        8 => apply_migration_v8(conn)?,
        9 => apply_migration_v9(conn)?,
        10 => apply_migration_v10(conn)?,
        11 => apply_migration_v11(conn)?,
        12 => apply_migration_v12(conn)?,
        13 => apply_migration_v13(conn)?,
        14 => apply_migration_v14(conn)?,
        15 => apply_migration_v15(conn)?,
        16 => apply_migration_v16(conn)?,
        _ => {
            return Err(PersistenceError::MigrationError(
                format!("Unknown migration version: {}", version)
            ));
        }
    }

    // 记录版本
    conn.execute(
        "INSERT INTO schema_version (version, applied_at) VALUES (?1, ?2)",
        [version, chrono::Utc::now().timestamp()],
    )?;

    Ok(())
}

// 版本 1 迁移：创建基础表
fn apply_migration_v1(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 创建文件元数据表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            path TEXT UNIQUE NOT NULL,
            size INTEGER NOT NULL,
            mime_type TEXT NOT NULL,
            created_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 创建 AI 供应商表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS ai_providers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            base_url TEXT NOT NULL,
            protocol TEXT NOT NULL CHECK(protocol IN ('openai', 'anthropic', 'gemini')),
            api_key TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 创建 AI 角色表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS ai_roles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            system_prompt TEXT NOT NULL,
            avatar_path TEXT,
            provider_id INTEGER NOT NULL,
            model TEXT NOT NULL,
            temperature REAL,
            max_tokens INTEGER,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 创建索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_ai_roles_provider ON ai_roles(provider_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_ai_providers_active ON ai_providers(is_active)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_ai_roles_active ON ai_roles(is_active)",
        [],
    )?;

    Ok(())
}

// 版本 2 迁移：创建聊天相关表
fn apply_migration_v2(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 创建会话表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role_id INTEGER NOT NULL,
            title TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (role_id) REFERENCES ai_roles(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 创建消息表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            image_paths TEXT,
            created_at INTEGER NOT NULL,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 创建索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_conversations_role ON conversations(role_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id)",
        [],
    )?;

    Ok(())
}

// 版本 3 迁移：修改 AI 角色表,将 avatar_file_id 改为 avatar_path
fn apply_migration_v3(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // SQLite 不支持直接删除列,需要重建表

    // 1. 创建新表
    conn.execute(
        "CREATE TABLE ai_roles_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            system_prompt TEXT NOT NULL,
            avatar_path TEXT,
            provider_id INTEGER NOT NULL,
            model TEXT NOT NULL,
            temperature REAL,
            max_tokens INTEGER,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 2. 复制数据(忽略 avatar_file_id)
    conn.execute(
        "INSERT INTO ai_roles_new (id, name, system_prompt, provider_id, model, temperature, max_tokens, is_active, created_at, updated_at)
         SELECT id, name, system_prompt, provider_id, model, temperature, max_tokens, is_active, created_at, updated_at
         FROM ai_roles",
        [],
    )?;

    // 3. 删除旧表
    conn.execute("DROP TABLE ai_roles", [])?;

    // 4. 重命名新表
    conn.execute("ALTER TABLE ai_roles_new RENAME TO ai_roles", [])?;

    // 5. 重建索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_ai_roles_provider ON ai_roles(provider_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_ai_roles_active ON ai_roles(is_active)",
        [],
    )?;

    Ok(())
}

// 版本 4 迁移：创建递归聊天相关表
fn apply_migration_v4(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 创建递归聊天会话表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS recursive_conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            role_id INTEGER,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (role_id) REFERENCES ai_roles(id) ON DELETE SET NULL
        )",
        [],
    )?;

    // 创建递归聊天节点表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS recursive_nodes (
            id TEXT PRIMARY KEY,
            conversation_id INTEGER NOT NULL,
            parent_id TEXT,
            role TEXT NOT NULL CHECK(role IN ('user', 'ai', 'draft')),
            content TEXT NOT NULL,
            expanded INTEGER DEFAULT 1,
            position_x REAL,
            position_y REAL,
            created_at INTEGER NOT NULL,
            FOREIGN KEY (conversation_id) REFERENCES recursive_conversations(id) ON DELETE CASCADE,
            FOREIGN KEY (parent_id) REFERENCES recursive_nodes(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 创建索引优化查询
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_conversations_role ON recursive_conversations(role_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_conversations_updated ON recursive_conversations(updated_at)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_nodes_conversation ON recursive_nodes(conversation_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_nodes_parent ON recursive_nodes(parent_id)",
        [],
    )?;

    Ok(())
}

// 版本 5 迁移：修改递归聊天表结构
fn apply_migration_v5(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 1. 创建新的 recursive_conversations 表（删除 role_id）
    conn.execute(
        "CREATE TABLE recursive_conversations_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 2. 复制数据
    conn.execute(
        "INSERT INTO recursive_conversations_new (id, title, created_at, updated_at)
         SELECT id, title, created_at, updated_at FROM recursive_conversations",
        [],
    )?;

    // 3. 删除旧表
    conn.execute("DROP TABLE recursive_conversations", [])?;

    // 4. 重命名新表
    conn.execute("ALTER TABLE recursive_conversations_new RENAME TO recursive_conversations", [])?;

    // 5. 创建新的 recursive_nodes 表（删除坐标字段，添加 draft 支持）
    conn.execute(
        "CREATE TABLE recursive_nodes_new (
            id TEXT PRIMARY KEY,
            conversation_id INTEGER NOT NULL,
            parent_id TEXT,
            role TEXT NOT NULL CHECK(role IN ('user', 'ai', 'draft')),
            content TEXT NOT NULL,
            expanded INTEGER DEFAULT 1,
            created_at INTEGER NOT NULL,
            FOREIGN KEY (conversation_id) REFERENCES recursive_conversations(id) ON DELETE CASCADE,
            FOREIGN KEY (parent_id) REFERENCES recursive_nodes(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 6. 复制节点数据
    conn.execute(
        "INSERT INTO recursive_nodes_new (id, conversation_id, parent_id, role, content, expanded, created_at)
         SELECT id, conversation_id, parent_id, role, content, expanded, created_at FROM recursive_nodes",
        [],
    )?;

    // 7. 删除旧表
    conn.execute("DROP TABLE recursive_nodes", [])?;

    // 8. 重命名新表
    conn.execute("ALTER TABLE recursive_nodes_new RENAME TO recursive_nodes", [])?;

    // 9. 重建索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_conversations_updated ON recursive_conversations(updated_at)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_nodes_conversation ON recursive_nodes(conversation_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_nodes_parent ON recursive_nodes(parent_id)",
        [],
    )?;

    Ok(())
}

// 版本 6 迁移：将节点数据迁移到 JSON 存储
fn apply_migration_v6(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 1. 创建新的 recursive_conversations 表（添加 nodes_data 字段）
    conn.execute(
        "CREATE TABLE recursive_conversations_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            nodes_data TEXT NOT NULL DEFAULT '[]',
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 2. 获取所有会话 ID
    let mut stmt = conn.prepare("SELECT id, title, created_at, updated_at FROM recursive_conversations")?;
    let conversations: Vec<(i64, String, i64, i64)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    // 3. 对每个会话，查询其节点并序列化为 JSON
    for (conv_id, title, created_at, updated_at) in conversations {
        // 查询该会话的所有节点
        let mut node_stmt = conn.prepare(
            "SELECT id, parent_id, role, content, expanded, created_at
             FROM recursive_nodes
             WHERE conversation_id = ?1
             ORDER BY created_at ASC"
        )?;

        let nodes: Vec<serde_json::Value> = node_stmt
            .query_map([conv_id], |row| {
                let id: String = row.get(0)?;
                let parent_id: Option<String> = row.get(1)?;
                let role: String = row.get(2)?;
                let content: String = row.get(3)?;
                let expanded: i64 = row.get(4)?;
                let node_created_at: i64 = row.get(5)?;

                Ok(serde_json::json!({
                    "id": id,
                    "parent_id": parent_id,
                    "role": role,
                    "content": content,
                    "expanded": expanded != 0,
                    "created_at": node_created_at
                }))
            })?
            .collect::<Result<Vec<_>, _>>()?;
        drop(node_stmt);

        // 序列化为 JSON 字符串
        let nodes_json = serde_json::to_string(&nodes)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

        // 插入到新表
        conn.execute(
            "INSERT INTO recursive_conversations_new (id, title, nodes_data, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            rusqlite::params![conv_id, title, nodes_json, created_at, updated_at],
        )?;
    }

    // 4. 删除旧的节点表
    conn.execute("DROP TABLE recursive_nodes", [])?;

    // 5. 删除旧的会话表
    conn.execute("DROP TABLE recursive_conversations", [])?;

    // 6. 重命名新表
    conn.execute("ALTER TABLE recursive_conversations_new RENAME TO recursive_conversations", [])?;

    // 7. 重建索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_recursive_conversations_updated ON recursive_conversations(updated_at)",
        [],
    )?;

    Ok(())
}

// 版本 7 迁移：创建快捷键配置表
fn apply_migration_v7(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 创建快捷键配置表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS keyboard_shortcuts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            action TEXT NOT NULL UNIQUE,
            key_combination TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 插入默认的操作记录（快捷键为空）
    let now = chrono::Utc::now().timestamp();
    let default_actions = vec![
        "toggle_selected_node",
        "toggle_context_path",
        "toggle_all_nodes",
        "create_child_draft",
        "create_sibling_draft",
    ];

    for action in default_actions {
        conn.execute(
            "INSERT INTO keyboard_shortcuts (action, key_combination, created_at, updated_at)
             VALUES (?1, NULL, ?2, ?3)",
            rusqlite::params![action, now, now],
        )?;
    }

    Ok(())
}

// 版本 8 迁移：清理旧的快捷键操作，统一为 toggle 操作
fn apply_migration_v8(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 删除旧的分开的 expand/collapse 操作
    let old_actions = vec![
        "expand_selected_node",
        "collapse_selected_node",
        "expand_context_path",
        "collapse_context_path",
    ];

    for action in old_actions {
        conn.execute(
            "DELETE FROM keyboard_shortcuts WHERE action = ?1",
            [action],
        )?;
    }

    // 确保新的 toggle 操作存在
    let now = chrono::Utc::now().timestamp();
    let new_actions = vec![
        "toggle_selected_node",
        "toggle_context_path",
    ];

    for action in new_actions {
        // 使用 INSERT OR IGNORE 避免重复插入
        conn.execute(
            "INSERT OR IGNORE INTO keyboard_shortcuts (action, key_combination, created_at, updated_at)
             VALUES (?1, NULL, ?2, ?3)",
            rusqlite::params![action, now, now],
        )?;
    }

    Ok(())
}

// 版本 9 迁移：将 expand_all_nodes 和 collapse_all_nodes 合并为 toggle_all_nodes
fn apply_migration_v9(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 删除旧的分开的 expand_all/collapse_all 操作
    conn.execute(
        "DELETE FROM keyboard_shortcuts WHERE action IN ('expand_all_nodes', 'collapse_all_nodes')",
        [],
    )?;

    // 添加新的 toggle_all_nodes 操作
    let now = chrono::Utc::now().timestamp();
    conn.execute(
        "INSERT OR IGNORE INTO keyboard_shortcuts (action, key_combination, created_at, updated_at)
         VALUES ('toggle_all_nodes', NULL, ?1, ?2)",
        rusqlite::params![now, now],
    )?;

    Ok(())
}

// 版本 10 迁移：添加 focus_draft_input 快捷键操作
fn apply_migration_v10(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    let now = chrono::Utc::now().timestamp();
    conn.execute(
        "INSERT OR IGNORE INTO keyboard_shortcuts (action, key_combination, created_at, updated_at)
         VALUES ('focus_draft_input', NULL, ?1, ?2)",
        rusqlite::params![now, now],
    )?;

    Ok(())
}

// 版本 11 迁移：为递归聊天节点添加 AI 角色和模型字段
fn apply_migration_v11(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 获取所有递归会话
    let mut stmt = conn.prepare("SELECT id, title, nodes_data, created_at, updated_at FROM recursive_conversations")?;
    let conversations: Vec<(i64, String, String, i64, i64)> = stmt
        .query_map([], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    // 对每个会话，更新节点数据添加新字段
    for (conv_id, title, nodes_data, created_at, updated_at) in conversations {
        // 解析 JSON 节点数据
        let mut nodes: Vec<serde_json::Value> = serde_json::from_str(&nodes_data)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to parse nodes_data: {}", e)))?;

        // 为每个节点添加新字段（如果不存在）
        for node in nodes.iter_mut() {
            if let Some(obj) = node.as_object_mut() {
                // 添加 ai_role_id 字段
                if !obj.contains_key("ai_role_id") {
                    obj.insert("ai_role_id".to_string(), serde_json::Value::Null);
                }
                // 添加 model 字段
                if !obj.contains_key("model") {
                    obj.insert("model".to_string(), serde_json::Value::Null);
                }
                // 添加 temp_model 字段
                if !obj.contains_key("temp_model") {
                    obj.insert("temp_model".to_string(), serde_json::Value::Null);
                }
            }
        }

        // 序列化回 JSON
        let updated_nodes_data = serde_json::to_string(&nodes)
            .map_err(|e| PersistenceError::DatabaseError(format!("Failed to serialize nodes: {}", e)))?;

        // 更新数据库
        conn.execute(
            "UPDATE recursive_conversations SET nodes_data = ?1 WHERE id = ?2",
            rusqlite::params![updated_nodes_data, conv_id],
        )?;
    }

    Ok(())
}

// 版本 12 迁移：添加视角缩放快捷键操作
fn apply_migration_v12(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    let now = chrono::Utc::now().timestamp();

    // 添加视角放大快捷键
    conn.execute(
        "INSERT OR IGNORE INTO keyboard_shortcuts (action, key_combination, created_at, updated_at)
         VALUES ('viewport_zoom_in', NULL, ?1, ?2)",
        rusqlite::params![now, now],
    )?;

    // 添加视角缩小快捷键
    conn.execute(
        "INSERT OR IGNORE INTO keyboard_shortcuts (action, key_combination, created_at, updated_at)
         VALUES ('viewport_zoom_out', NULL, ?1, ?2)",
        rusqlite::params![now, now],
    )?;

    Ok(())
}

// 版本 13 迁移：创建提示词模板表
fn apply_migration_v13(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS prompt_templates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_prompt_templates_name ON prompt_templates(name)",
        [],
    )?;

    Ok(())
}

// 版本 14 迁移：创建工具页面表
fn apply_migration_v14(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS tool_pages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            template_ids TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_tool_pages_name ON tool_pages(name)",
        [],
    )?;

    Ok(())
}

// 版本 15 迁移：创建文章与批注表
fn apply_migration_v15(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 文章表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS articles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 批注表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS annotations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            article_id INTEGER NOT NULL,
            selection_text TEXT NOT NULL,
            selection_start INTEGER NOT NULL,
            selection_end INTEGER NOT NULL,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_articles_updated ON articles(updated_at)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_annotations_article ON annotations(article_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_annotations_updated ON annotations(updated_at)",
        [],
    )?;

    Ok(())
}

// 版本 16 迁移：创建题库、题目与题目批注表
fn apply_migration_v16(conn: &rusqlite::Connection) -> Result<(), PersistenceError> {
    // 题库表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS question_banks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )",
        [],
    )?;

    // 题目表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bank_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            metadata TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (bank_id) REFERENCES question_banks(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 题目批注表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS question_annotations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            question_id INTEGER NOT NULL,
            selection_text TEXT NOT NULL,
            selection_start INTEGER NOT NULL,
            selection_end INTEGER NOT NULL,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
        )",
        [],
    )?;

    // 索引
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_question_banks_updated ON question_banks(updated_at)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_questions_bank ON questions(bank_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_questions_updated ON questions(updated_at)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_question_annotations_question ON question_annotations(question_id)",
        [],
    )?;

    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_question_annotations_updated ON question_annotations(updated_at)",
        [],
    )?;

    Ok(())
}
