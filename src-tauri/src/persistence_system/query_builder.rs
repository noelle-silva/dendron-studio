// SQL 查询构建器

use serde_json::Value;
use crate::persistence_system::error_handler::PersistenceError;
use crate::persistence_system::db_models::{QueryCondition, QueryOperator};

// 构造 SELECT 查询
pub fn build_select(
    table: &str,
    conditions: &[QueryCondition],
) -> Result<String, PersistenceError> {
    validate_table_name(table)?;

    let mut sql = format!("SELECT * FROM {}", table);

    if !conditions.is_empty() {
        sql.push_str(" WHERE ");
        let where_clauses: Vec<String> = conditions
            .iter()
            .map(|c| format!("{} {} ?", c.field, c.operator.to_sql()))
            .collect();
        sql.push_str(&where_clauses.join(" AND "));
    }

    Ok(sql)
}

// 构造 INSERT 查询
pub fn build_insert(
    table: &str,
    data: &Value,
) -> Result<(String, Vec<Value>), PersistenceError> {
    validate_table_name(table)?;

    let obj = data.as_object()
        .ok_or_else(|| PersistenceError::ValidationError("Data must be a JSON object".to_string()))?;

    let fields: Vec<&String> = obj.keys().collect();
    let placeholders: Vec<&str> = vec!["?"; fields.len()];
    let values: Vec<Value> = obj.values().cloned().collect();

    let sql = format!(
        "INSERT INTO {} ({}) VALUES ({})",
        table,
        fields.iter().map(|f| f.as_str()).collect::<Vec<_>>().join(", "),
        placeholders.join(", ")
    );

    Ok((sql, values))
}

// 构造 UPDATE 查询
pub fn build_update(
    table: &str,
    id: i64,
    data: &Value,
) -> Result<(String, Vec<Value>), PersistenceError> {
    validate_table_name(table)?;

    let obj = data.as_object()
        .ok_or_else(|| PersistenceError::ValidationError("Data must be a JSON object".to_string()))?;

    let set_clauses: Vec<String> = obj.keys().map(|k| format!("{} = ?", k)).collect();
    let mut values: Vec<Value> = obj.values().cloned().collect();
    values.push(Value::from(id));

    let sql = format!(
        "UPDATE {} SET {} WHERE id = ?",
        table,
        set_clauses.join(", ")
    );

    Ok((sql, values))
}

// 构造 DELETE 查询
pub fn build_delete(table: &str, id: i64) -> Result<String, PersistenceError> {
    validate_table_name(table)?;
    Ok(format!("DELETE FROM {} WHERE id = ?", table))
}

// 验证表名（防止 SQL 注入）
fn validate_table_name(table: &str) -> Result<(), PersistenceError> {
    if table.is_empty() || !table.chars().all(|c| c.is_alphanumeric() || c == '_') {
        return Err(PersistenceError::ValidationError(
            "Invalid table name".to_string(),
        ));
    }
    Ok(())
}
