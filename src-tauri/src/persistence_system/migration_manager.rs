// 数据库迁移管理器

use crate::persistence_system::db_connection;
use crate::persistence_system::error_handler::PersistenceError;

// 当前数据库版本
const CURRENT_VERSION: i64 = 3;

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
