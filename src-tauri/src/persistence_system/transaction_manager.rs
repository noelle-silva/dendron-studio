// 事务管理器

use rusqlite::Connection;
use crate::persistence_system::db_connection;
use crate::persistence_system::error_handler::PersistenceError;
use crate::persistence_system::query_executor;
use serde_json::Value;

// 简化版：直接在函数闭包内执行事务
pub fn execute_in_transaction<F, T>(f: F) -> Result<T, PersistenceError>
where
    F: FnOnce(&Connection) -> Result<T, PersistenceError>,
{
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let mut conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let tx = conn_guard.transaction()
        .map_err(|e| PersistenceError::TransactionError(format!("Failed to begin transaction: {}", e)))?;

    let result = f(&tx)?;

    tx.commit()
        .map_err(|e| PersistenceError::TransactionError(format!("Commit failed: {}", e)))?;

    Ok(result)
}
