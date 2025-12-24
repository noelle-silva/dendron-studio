//! # Tauri 应用库
//!
//! 桌面应用的库入口，负责：
//! - 导出子系统模块
//! - 提供应用运行函数
//! - 注册所有 Tauri Commands

// 防止在 Windows Release 构建时出现控制台窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

pub mod persistence_system;
pub mod request_system;

use persistence_system::{migration_manager, db_connection, path_resolver};
use std::path::PathBuf;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // 获取应用数据目录 - 使用项目目录下的 app_data 文件夹
    let current_dir = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));

    // 如果当前目录是 src-tauri，则退回到父目录
    let project_root = if current_dir.ends_with("src-tauri") {
        current_dir.parent().unwrap_or(&current_dir).to_path_buf()
    } else {
        current_dir
    };

    let app_data_dir = project_root.join("app_data");

    // 确保应用数据目录存在
    if let Err(e) = std::fs::create_dir_all(&app_data_dir) {
        eprintln!("创建应用数据目录失败: {}", e);
        std::process::exit(1);
    }

    // 初始化路径解析器
    if let Err(e) = path_resolver::init_app_data_dir(app_data_dir.clone()) {
        eprintln!("初始化路径解析器失败: {}", e);
        std::process::exit(1);
    }

    // 数据库文件路径
    let db_path = app_data_dir.join("app.db");

    // 初始化数据库连接池
    if let Err(e) = db_connection::init_pool(db_path) {
        eprintln!("初始化数据库连接池失败: {}", e);
        std::process::exit(1);
    }

    // 初始化数据库（创建表结构）
    if let Err(e) = migration_manager::initialize_database() {
        eprintln!("数据库初始化失败: {}", e);
        std::process::exit(1);
    }

    tauri::Builder::default()
        // 注册 persistence_system 的 Commands
        .invoke_handler(tauri::generate_handler![
            // 基础数据库操作
            persistence_system::tauri_bridge::db_read,
            persistence_system::tauri_bridge::db_create,
            persistence_system::tauri_bridge::db_update,
            persistence_system::tauri_bridge::db_delete,
            // 基础文件操作
            persistence_system::tauri_bridge::file_write,
            persistence_system::tauri_bridge::file_read,
            persistence_system::tauri_bridge::file_delete,
            // AI 提供商管理
            persistence_system::tauri_bridge::create_ai_provider,
            persistence_system::tauri_bridge::get_ai_providers,
            persistence_system::tauri_bridge::update_ai_provider,
            persistence_system::tauri_bridge::delete_ai_provider,
            // AI 角色管理
            persistence_system::tauri_bridge::create_ai_role,
            persistence_system::tauri_bridge::get_ai_roles,
            persistence_system::tauri_bridge::get_ai_role,
            persistence_system::tauri_bridge::update_ai_role,
            persistence_system::tauri_bridge::delete_ai_role,
            // AI 聊天管理
            persistence_system::tauri_bridge::create_conversation,
            persistence_system::tauri_bridge::get_conversations_by_role,
            persistence_system::tauri_bridge::get_conversation,
            persistence_system::tauri_bridge::update_conversation_title,
            persistence_system::tauri_bridge::delete_conversation,
            persistence_system::tauri_bridge::get_messages,
            persistence_system::tauri_bridge::upload_chat_image,
            persistence_system::tauri_bridge::upload_avatar,
            persistence_system::tauri_bridge::get_image_path,
            persistence_system::tauri_bridge::delete_chat_image,
            // 递归聊天管理
            persistence_system::tauri_bridge::create_recursive_conversation,
            persistence_system::tauri_bridge::get_all_recursive_conversations,
            persistence_system::tauri_bridge::get_recursive_conversation,
            persistence_system::tauri_bridge::update_recursive_conversation_title,
            persistence_system::tauri_bridge::delete_recursive_conversation,
            persistence_system::tauri_bridge::create_recursive_node,
            persistence_system::tauri_bridge::get_recursive_nodes,
            persistence_system::tauri_bridge::get_recursive_node,
            persistence_system::tauri_bridge::update_recursive_node_content,
            persistence_system::tauri_bridge::update_recursive_node_expanded,
            persistence_system::tauri_bridge::delete_recursive_node,
            persistence_system::tauri_bridge::delete_recursive_node_keep_children,
            // 快捷键配置管理
            persistence_system::tauri_bridge::get_all_keyboard_shortcuts,
            persistence_system::tauri_bridge::update_keyboard_shortcut,
            persistence_system::tauri_bridge::is_key_combination_used,
            // 提示词模板管理
            persistence_system::tauri_bridge::get_prompt_templates,
            persistence_system::tauri_bridge::create_prompt_template,
            persistence_system::tauri_bridge::update_prompt_template,
            persistence_system::tauri_bridge::delete_prompt_template,
            // 工具页面管理
            persistence_system::tauri_bridge::get_tool_pages,
            persistence_system::tauri_bridge::create_tool_page,
            persistence_system::tauri_bridge::update_tool_page,
            persistence_system::tauri_bridge::delete_tool_page,
            // 文章与批注管理
            persistence_system::tauri_bridge::create_article,
            persistence_system::tauri_bridge::get_articles,
            persistence_system::tauri_bridge::get_article,
            persistence_system::tauri_bridge::update_article,
            persistence_system::tauri_bridge::delete_article,
            persistence_system::tauri_bridge::create_annotation,
            persistence_system::tauri_bridge::get_annotations,
            persistence_system::tauri_bridge::delete_annotation,
            // 题库与题目管理
            persistence_system::tauri_bridge::create_question_bank,
            persistence_system::tauri_bridge::get_question_banks,
            persistence_system::tauri_bridge::get_question_bank,
            persistence_system::tauri_bridge::update_question_bank,
            persistence_system::tauri_bridge::delete_question_bank,
            persistence_system::tauri_bridge::import_question_bank_from_json,
            persistence_system::tauri_bridge::create_question,
            persistence_system::tauri_bridge::get_questions,
            persistence_system::tauri_bridge::get_question,
            persistence_system::tauri_bridge::update_question,
            persistence_system::tauri_bridge::delete_question,
            persistence_system::tauri_bridge::create_question_annotation,
            persistence_system::tauri_bridge::get_question_annotations,
            persistence_system::tauri_bridge::delete_question_annotation,
            persistence_system::tauri_bridge::upload_question_image,
            // request_system 的 Commands
            request_system::tauri_bridge::send_chat_message,
            request_system::tauri_bridge::send_chat_message_stream,
            request_system::tauri_bridge::send_conversation_message,
            request_system::tauri_bridge::send_conversation_message_stream,
            request_system::tauri_bridge::send_recursive_node_message,
            request_system::tauri_bridge::send_recursive_node_message_stream,
            request_system::tauri_bridge::get_available_models,
            request_system::tauri_bridge::send_direct_message,
            request_system::tauri_bridge::send_direct_message_stream,
        ])
        .run(tauri::generate_context!())
        .expect("启动 Tauri 应用时出错");
}
