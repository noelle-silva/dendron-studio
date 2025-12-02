// 快捷键配置管理器

use crate::persistence_system::db_connection;
use crate::persistence_system::db_models::KeyboardShortcut;
use crate::persistence_system::error_handler::PersistenceError;

// 获取所有快捷键配置
pub fn get_all_keyboard_shortcuts() -> Result<Vec<KeyboardShortcut>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, action, key_combination, created_at, updated_at
         FROM keyboard_shortcuts
         ORDER BY id ASC"
    )?;

    let shortcuts = stmt.query_map([], |row| {
        Ok(KeyboardShortcut {
            id: Some(row.get(0)?),
            action: row.get(1)?,
            key_combination: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    })?
    .collect::<Result<Vec<_>, _>>()?;

    Ok(shortcuts)
}

// 更新快捷键配置
pub fn update_keyboard_shortcut(
    action: String,
    key_combination: Option<String>,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "UPDATE keyboard_shortcuts
         SET key_combination = ?1, updated_at = ?2
         WHERE action = ?3",
        rusqlite::params![key_combination, now, action],
    )?;

    Ok(())
}

// 检查快捷键是否已被其他操作使用
pub fn is_key_combination_used(
    key_combination: &str,
    exclude_action: Option<&str>,
) -> Result<bool, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let query = if let Some(action) = exclude_action {
        conn_guard.query_row(
            "SELECT COUNT(*) FROM keyboard_shortcuts
             WHERE key_combination = ?1 AND action != ?2",
            rusqlite::params![key_combination, action],
            |row| row.get::<_, i64>(0),
        )
    } else {
        conn_guard.query_row(
            "SELECT COUNT(*) FROM keyboard_shortcuts
             WHERE key_combination = ?1",
            rusqlite::params![key_combination],
            |row| row.get::<_, i64>(0),
        )
    }?;

    Ok(query > 0)
}
