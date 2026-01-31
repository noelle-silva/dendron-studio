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
mod tauri_commands;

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
        .invoke_handler(tauri_commands::invoke_handler())
        .run(tauri::generate_context!())
        .expect("启动 Tauri 应用时出错");
}
