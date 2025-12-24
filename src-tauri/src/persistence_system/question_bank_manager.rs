//! 题库与题目管理
//!
//! 提供题库、题目和批注的基础 CRUD 能力。

use crate::persistence_system::{
    db_connection,
    db_models::{Question, QuestionAnnotation, QuestionBank},
    error_handler::PersistenceError,
};
use rusqlite::params;
use serde_json::Value;

// ============= 题库管理 =============

/// 创建题库
pub fn create_question_bank(title: String, description: Option<String>) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "INSERT INTO question_banks (title, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![title, description, now, now],
    )?;

    Ok(conn_guard.last_insert_rowid())
}

/// 获取题库列表（按更新时间倒序）
pub fn get_question_banks() -> Result<Vec<QuestionBank>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, title, description, created_at, updated_at FROM question_banks ORDER BY updated_at DESC",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok(QuestionBank {
            id: row.get(0)?,
            title: row.get(1)?,
            description: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    })?;

    let mut banks = Vec::new();
    for item in rows {
        banks.push(item?);
    }

    Ok(banks)
}

/// 获取单个题库
pub fn get_question_bank(id: i64) -> Result<QuestionBank, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, title, description, created_at, updated_at FROM question_banks WHERE id = ?1",
    )?;

    let bank = stmt.query_row([id], |row| {
        Ok(QuestionBank {
            id: row.get(0)?,
            title: row.get(1)?,
            description: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    })?;

    Ok(bank)
}

/// 更新题库
pub fn update_question_bank(
    id: i64,
    title: Option<String>,
    description: Option<String>,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    let mut fields = vec![];
    let mut values: Vec<rusqlite::types::Value> = vec![];

    if let Some(t) = title {
        fields.push("title = ?".to_string());
        values.push(t.into());
    }
    if let Some(d) = description {
        fields.push("description = ?".to_string());
        values.push(d.into());
    }

    fields.push("updated_at = ?".to_string());
    values.push(now.into());

    if fields.is_empty() {
        return Ok(());
    }

    let sql = format!("UPDATE question_banks SET {} WHERE id = ?", fields.join(", "));
    values.push(id.into());

    let params = rusqlite::params_from_iter(values);
    conn_guard.execute(sql.as_str(), params)?;

    Ok(())
}

/// 删除题库（级联删除题目和批注）
pub fn delete_question_bank(id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute("DELETE FROM question_banks WHERE id = ?1", params![id])?;

    Ok(())
}

// ============= 题目管理 =============

/// 创建题目
pub fn create_question(
    bank_id: i64,
    content: String,
    metadata: Option<String>,
) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    let tx = conn_guard.unchecked_transaction()?;

    tx.execute(
        "INSERT INTO questions (bank_id, content, metadata, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![bank_id, content, metadata, now, now],
    )?;

    let question_id = tx.last_insert_rowid();

    // 更新题库的 updated_at
    tx.execute(
        "UPDATE question_banks SET updated_at = ?1 WHERE id = ?2",
        params![now, bank_id],
    )?;

    tx.commit()?;

    Ok(question_id)
}

/// 获取题库下的所有题目
pub fn get_questions(bank_id: i64) -> Result<Vec<Question>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, bank_id, content, metadata, created_at, updated_at FROM questions WHERE bank_id = ?1 ORDER BY id ASC",
    )?;

    let rows = stmt.query_map([bank_id], |row| {
        Ok(Question {
            id: row.get(0)?,
            bank_id: row.get(1)?,
            content: row.get(2)?,
            metadata: row.get(3)?,
            created_at: row.get(4)?,
            updated_at: row.get(5)?,
        })
    })?;

    let mut questions = Vec::new();
    for item in rows {
        questions.push(item?);
    }

    Ok(questions)
}

/// 获取单个题目
pub fn get_question(id: i64) -> Result<Question, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, bank_id, content, metadata, created_at, updated_at FROM questions WHERE id = ?1",
    )?;

    let question = stmt.query_row([id], |row| {
        Ok(Question {
            id: row.get(0)?,
            bank_id: row.get(1)?,
            content: row.get(2)?,
            metadata: row.get(3)?,
            created_at: row.get(4)?,
            updated_at: row.get(5)?,
        })
    })?;

    Ok(question)
}

/// 更新题目
pub fn update_question(
    id: i64,
    content: Option<String>,
    metadata: Option<String>,
) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 先获取 bank_id
    let bank_id: i64 = conn_guard.query_row(
        "SELECT bank_id FROM questions WHERE id = ?1",
        [id],
        |row| row.get(0),
    )?;

    let mut fields = vec![];
    let mut values: Vec<rusqlite::types::Value> = vec![];

    if let Some(c) = content {
        fields.push("content = ?".to_string());
        values.push(c.into());
    }
    if let Some(m) = metadata {
        fields.push("metadata = ?".to_string());
        values.push(m.into());
    }

    fields.push("updated_at = ?".to_string());
    values.push(now.into());

    if fields.is_empty() {
        return Ok(());
    }

    let tx = conn_guard.unchecked_transaction()?;

    let sql = format!("UPDATE questions SET {} WHERE id = ?", fields.join(", "));
    values.push(id.into());

    let params = rusqlite::params_from_iter(values);
    tx.execute(sql.as_str(), params)?;

    // 更新题库的 updated_at
    tx.execute(
        "UPDATE question_banks SET updated_at = ?1 WHERE id = ?2",
        params![now, bank_id],
    )?;

    tx.commit()?;

    Ok(())
}

/// 删除题目（级联删除批注）
pub fn delete_question(id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 获取 bank_id
    let bank_id: i64 = conn_guard.query_row(
        "SELECT bank_id FROM questions WHERE id = ?1",
        [id],
        |row| row.get(0),
    )?;

    let tx = conn_guard.unchecked_transaction()?;

    tx.execute("DELETE FROM questions WHERE id = ?1", params![id])?;

    // 更新题库的 updated_at
    tx.execute(
        "UPDATE question_banks SET updated_at = ?1 WHERE id = ?2",
        params![now, bank_id],
    )?;

    tx.commit()?;

    Ok(())
}

// ============= JSON 导入 =============

/// 从 JSON 导入题库和题目
pub fn import_from_json(json_str: String) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    // 解析 JSON
    let data: Value = serde_json::from_str(&json_str)
        .map_err(|e| PersistenceError::ValidationError(format!("Invalid JSON: {}", e)))?;

    // 验证格式
    if !data.is_array() {
        return Err(PersistenceError::ValidationError(
            "JSON must be an array of questions".to_string(),
        ));
    }

    let questions = data.as_array().unwrap();
    if questions.is_empty() {
        return Err(PersistenceError::ValidationError(
            "Question array cannot be empty".to_string(),
        ));
    }

    let now = chrono::Utc::now().timestamp();

    let tx = conn_guard.unchecked_transaction()?;

    // 创建题库（使用第一个题目的信息或默认值）
    let bank_title = format!("导入题库 {}", chrono::Utc::now().format("%Y-%m-%d %H:%M:%S"));
    tx.execute(
        "INSERT INTO question_banks (title, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![bank_title, None::<String>, now, now],
    )?;

    let bank_id = tx.last_insert_rowid();

    // 批量插入题目
    for q in questions {
        let content = q["question"]
            .as_str()
            .ok_or_else(|| PersistenceError::ValidationError("Missing 'question' field".to_string()))?
            .to_string();

        // 将整个题目对象作为 metadata 存储
        let metadata = serde_json::to_string(&q)
            .map_err(|e| PersistenceError::ValidationError(format!("Failed to serialize metadata: {}", e)))?;

        tx.execute(
            "INSERT INTO questions (bank_id, content, metadata, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![bank_id, content, metadata, now, now],
        )?;
    }

    tx.commit()?;

    Ok(bank_id)
}

// ============= 批注管理 =============

/// 创建题目批注
pub fn create_question_annotation(
    question_id: i64,
    selection_text: String,
    selection_start: i64,
    selection_end: i64,
    question: String,
    answer: String,
) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    let tx = conn_guard.unchecked_transaction()?;

    tx.execute(
        "INSERT INTO question_annotations (question_id, selection_text, selection_start, selection_end, question, answer, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![question_id, selection_text, selection_start, selection_end, question, answer, now, now],
    )?;

    let annotation_id = tx.last_insert_rowid();

    // 更新题目的 updated_at
    tx.execute(
        "UPDATE questions SET updated_at = ?1 WHERE id = ?2",
        params![now, question_id],
    )?;

    // 更新题库的 updated_at
    tx.execute(
        "UPDATE question_banks SET updated_at = ?1 WHERE id = (SELECT bank_id FROM questions WHERE id = ?2)",
        params![now, question_id],
    )?;

    tx.commit()?;

    Ok(annotation_id)
}

/// 获取题目的所有批注
pub fn get_question_annotations(question_id: i64) -> Result<Vec<QuestionAnnotation>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, question_id, selection_text, selection_start, selection_end, question, answer, created_at, updated_at
         FROM question_annotations WHERE question_id = ?1 ORDER BY created_at ASC",
    )?;

    let rows = stmt.query_map([question_id], |row| {
        Ok(QuestionAnnotation {
            id: row.get(0)?,
            question_id: row.get(1)?,
            selection_text: row.get(2)?,
            selection_start: row.get(3)?,
            selection_end: row.get(4)?,
            question: row.get(5)?,
            answer: row.get(6)?,
            created_at: row.get(7)?,
            updated_at: row.get(8)?,
        })
    })?;

    let mut annotations = Vec::new();
    for item in rows {
        annotations.push(item?);
    }

    Ok(annotations)
}

/// 删除批注
pub fn delete_question_annotation(id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    // 获取 question_id
    let question_id: i64 = conn_guard.query_row(
        "SELECT question_id FROM question_annotations WHERE id = ?1",
        [id],
        |row| row.get(0),
    )?;

    let tx = conn_guard.unchecked_transaction()?;

    tx.execute("DELETE FROM question_annotations WHERE id = ?1", params![id])?;

    // 更新题目的 updated_at
    tx.execute(
        "UPDATE questions SET updated_at = ?1 WHERE id = ?2",
        params![now, question_id],
    )?;

    // 更新题库的 updated_at
    tx.execute(
        "UPDATE question_banks SET updated_at = ?1 WHERE id = (SELECT bank_id FROM questions WHERE id = ?2)",
        params![now, question_id],
    )?;

    tx.commit()?;

    Ok(())
}
