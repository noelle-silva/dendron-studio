//! # error_handler 模块
//!
//! 功能：定义请求系统的统一错误类型
//! 输入：无（类型定义模块）
//! 输出：提供 RequestError 枚举

use std::fmt;

#[derive(Debug)]
pub enum RequestError {
    NetworkError(String),
    ApiError(String),
    ParseError(String),
    ConfigError(String),
    FileNotFound(String),
    IoError(String),
    InvalidImageFormat(String),
    RoleNotFound(i64),
    ProviderNotFound(i64),
    DatabaseError(String),
}

impl fmt::Display for RequestError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            RequestError::NetworkError(msg) => write!(f, "Network error: {}", msg),
            RequestError::ApiError(msg) => write!(f, "API error: {}", msg),
            RequestError::ParseError(msg) => write!(f, "Parse error: {}", msg),
            RequestError::ConfigError(msg) => write!(f, "Config error: {}", msg),
            RequestError::FileNotFound(msg) => write!(f, "File not found: {}", msg),
            RequestError::IoError(msg) => write!(f, "IO error: {}", msg),
            RequestError::InvalidImageFormat(msg) => write!(f, "Invalid image format: {}", msg),
            RequestError::RoleNotFound(id) => write!(f, "AI role not found: {}", id),
            RequestError::ProviderNotFound(id) => write!(f, "AI provider not found: {}", id),
            RequestError::DatabaseError(msg) => write!(f, "Database error: {}", msg),
        }
    }
}

impl std::error::Error for RequestError {}
