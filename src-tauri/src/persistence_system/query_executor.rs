// 查询执行器

use rusqlite::{params_from_iter, Connection, Row};
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use crate::persistence_system::db_connection;
use crate::persistence_system::db_models::QueryResult;
use crate::persistence_system::error_handler::PersistenceError;

// 执行查询（非事务模式）
pub fn execute_query(sql: &str, params: &[Value]) -> Result<QueryResult, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    execute_on_connection(&conn_guard, sql, params)
}

// 执行更新（非事务模式）
pub fn execute_update(sql: &str, params: &[Value]) -> Result<usize, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    execute_update_on_connection(&conn_guard, sql, params)
}

// 执行插入（非事务模式），返回插入的 ID
pub fn execute_insert(sql: &str, params: &[Value]) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn.lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    execute_update_on_connection(&conn_guard, sql, params)?;
    Ok(conn_guard.last_insert_rowid())
}

// 在指定连接上执行查询（内部方法，给事务用）
pub fn execute_on_connection(
    conn: &Connection,
    sql: &str,
    params: &[Value],
) -> Result<QueryResult, PersistenceError> {
    let mut stmt = conn.prepare(sql)?;
    let column_count = stmt.column_count();

    let rows = stmt.query_map(params_from_iter(params.iter().map(json_to_rusqlite_value)), |row| {
        row_to_json(row, column_count)
    })?;

    let mut results = Vec::new();
    for row in rows {
        results.push(row?);
    }

    Ok(results)
}

// 在指定连接上执行更新（内部方法，给事务用）
pub fn execute_update_on_connection(
    conn: &Connection,
    sql: &str,
    params: &[Value],
) -> Result<usize, PersistenceError> {
    let mut stmt = conn.prepare(sql)?;
    let affected = stmt.execute(params_from_iter(params.iter().map(json_to_rusqlite_value)))?;
    Ok(affected)
}

// 将 Row 转换为 JSON
fn row_to_json(row: &Row, column_count: usize) -> rusqlite::Result<Value> {
    let mut map = serde_json::Map::new();

    for i in 0..column_count {
        let column_name = row.as_ref().column_name(i)?.to_string();
        let value: Value = match row.get_ref(i)? {
            rusqlite::types::ValueRef::Null => Value::Null,
            rusqlite::types::ValueRef::Integer(v) => json!(v),
            rusqlite::types::ValueRef::Real(v) => json!(v),
            rusqlite::types::ValueRef::Text(v) => {
                json!(String::from_utf8_lossy(v))
            }
            rusqlite::types::ValueRef::Blob(v) => {
                json!(v)
            }
        };
        map.insert(column_name, value);
    }

    Ok(Value::Object(map))
}

// 将 JSON Value 转换为 rusqlite Value
fn json_to_rusqlite_value(v: &Value) -> rusqlite::types::Value {
    match v {
        Value::Null => rusqlite::types::Value::Null,
        Value::Bool(b) => rusqlite::types::Value::Integer(if *b { 1 } else { 0 }),
        Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                rusqlite::types::Value::Integer(i)
            } else if let Some(f) = n.as_f64() {
                rusqlite::types::Value::Real(f)
            } else {
                rusqlite::types::Value::Null
            }
        }
        Value::String(s) => rusqlite::types::Value::Text(s.clone()),
        _ => rusqlite::types::Value::Text(v.to_string()),
    }
}
