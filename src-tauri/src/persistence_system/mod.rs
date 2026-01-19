// 持久化系统模块声明

pub mod error_handler;
pub mod db_models;
pub mod db_connection;
pub mod query_builder;
pub mod query_executor;
pub mod path_resolver;
pub mod file_manager;
pub mod transaction_manager;
pub mod migration_manager;
pub mod chat_manager;
pub mod recursive_chat_manager;
pub mod image_manager;
pub mod keyboard_shortcuts_manager;
pub mod article_manager;
pub mod question_bank_manager;
pub mod ai_config_manager;
pub mod tauri_bridge;

// 重导出常用类型
pub use error_handler::PersistenceError;
pub use db_models::*;
pub use chat_manager::*;
pub use tauri_bridge::*;
