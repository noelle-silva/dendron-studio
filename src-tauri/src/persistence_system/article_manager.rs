//! 文章与批注管理
//!
//! 提供文章与批注的基础 CRUD 能力。

use crate::persistence_system::{
    db_connection,
    db_models::{Annotation, Article},
    error_handler::PersistenceError,
};
use rusqlite::params;

// ============= 文章管理 =============

/// 创建文章
pub fn create_article(title: String, content: String) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    conn_guard.execute(
        "INSERT INTO articles (title, content, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![title, content, now, now],
    )?;

    Ok(conn_guard.last_insert_rowid())
}

/// 获取文章列表（按更新时间倒序）
pub fn get_articles() -> Result<Vec<Article>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, title, content, created_at, updated_at FROM articles ORDER BY updated_at DESC",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok(Article {
            id: row.get(0)?,
            title: row.get(1)?,
            content: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    })?;

    let mut articles = Vec::new();
    for item in rows {
        articles.push(item?);
    }

    Ok(articles)
}

/// 获取单篇文章
pub fn get_article(id: i64) -> Result<Article, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, title, content, created_at, updated_at FROM articles WHERE id = ?1",
    )?;

    let article = stmt.query_row([id], |row| {
        Ok(Article {
            id: row.get(0)?,
            title: row.get(1)?,
            content: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    })?;

    Ok(article)
}

/// 更新文章（标题和/或内容）
pub fn update_article(
    id: i64,
    title: Option<String>,
    content: Option<String>,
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
    if let Some(c) = content {
        fields.push("content = ?".to_string());
        values.push(c.into());
    }

    // 只更新时间
    fields.push("updated_at = ?".to_string());
    values.push(now.into());

    // 没有字段可更新则直接返回
    if fields.is_empty() {
        return Ok(());
    }

    let sql = format!("UPDATE articles SET {} WHERE id = ?", fields.join(", "));
    values.push(id.into());

    let params = rusqlite::params_from_iter(values);
    conn_guard.execute(sql.as_str(), params)?;

    Ok(())
}

/// 删除文章（级联删除批注）
pub fn delete_article(id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute("DELETE FROM articles WHERE id = ?1", params![id])?;

    Ok(())
}

// ============= 批注管理 =============

/// 创建批注
pub fn create_annotation(
    article_id: i64,
    selection_text: String,
    selection_start: i64,
    selection_end: i64,
    question: String,
    answer: String,
) -> Result<i64, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let mut conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let now = chrono::Utc::now().timestamp();

    let tx = conn_guard.transaction()?;

    tx.execute(
        "INSERT INTO annotations (article_id, selection_text, selection_start, selection_end, question, answer, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            article_id,
            selection_text,
            selection_start,
            selection_end,
            question,
            answer,
            now,
            now
        ],
    )?;

    // 同步更新文章的 updated_at
    tx.execute(
        "UPDATE articles SET updated_at = ?1 WHERE id = ?2",
        params![now, article_id],
    )?;

    let id = tx.last_insert_rowid();
    tx.commit()?;

    Ok(id)
}

/// 获取文章的批注列表（按创建时间正序）
pub fn get_annotations(article_id: i64) -> Result<Vec<Annotation>, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let mut stmt = conn_guard.prepare(
        "SELECT id, article_id, selection_text, selection_start, selection_end, question, answer, created_at, updated_at
         FROM annotations
         WHERE article_id = ?1
         ORDER BY created_at ASC",
    )?;

    let rows = stmt.query_map([article_id], |row| {
        Ok(Annotation {
            id: row.get(0)?,
            article_id: row.get(1)?,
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
pub fn delete_annotation(id: i64) -> Result<(), PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    conn_guard.execute("DELETE FROM annotations WHERE id = ?1", params![id])?;

    Ok(())
}
