// 持久化系统统一错误类型

use std::fmt;

#[derive(Debug)]
pub enum PersistenceError {
    DatabaseError(String),
    FileSystemError(String),
    PathError(String),
    TransactionError(String),
    MigrationError(String),
    ValidationError(String),
}

impl fmt::Display for PersistenceError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            PersistenceError::DatabaseError(msg) => write!(f, "Database error: {}", msg),
            PersistenceError::FileSystemError(msg) => write!(f, "File system error: {}", msg),
            PersistenceError::PathError(msg) => write!(f, "Path error: {}", msg),
            PersistenceError::TransactionError(msg) => write!(f, "Transaction error: {}", msg),
            PersistenceError::MigrationError(msg) => write!(f, "Migration error: {}", msg),
            PersistenceError::ValidationError(msg) => write!(f, "Validation error: {}", msg),
        }
    }
}

impl std::error::Error for PersistenceError {}

// 转换为字符串（给 Tauri 用）
impl From<PersistenceError> for String {
    fn from(err: PersistenceError) -> String {
        err.to_string()
    }
}

// 从 rusqlite 错误转换
impl From<rusqlite::Error> for PersistenceError {
    fn from(err: rusqlite::Error) -> Self {
        PersistenceError::DatabaseError(err.to_string())
    }
}

// 从 IO 错误转换
impl From<std::io::Error> for PersistenceError {
    fn from(err: std::io::Error) -> Self {
        PersistenceError::FileSystemError(err.to_string())
    }
}
