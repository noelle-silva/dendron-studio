//! 聊天图片管理模块
//!
//! 负责保存、读取、删除聊天中的图片附件和角色头像

use std::path::PathBuf;
use uuid::Uuid;
use crate::persistence_system::{file_manager, path_resolver, error_handler::PersistenceError};

/// 保存聊天图片到本地
///
/// # 参数
/// - `image_data`: 图片的二进制数据
/// - `extension`: 文件扩展名（如 "jpg", "png"）
///
/// # 返回
/// - 图片的相对路径（相对于 app_data 目录）
pub fn save_chat_image(image_data: &[u8], extension: &str) -> Result<String, PersistenceError> {
    // 生成唯一文件名
    let file_name = format!("{}.{}", Uuid::new_v4(), extension);

    // 生成完整路径
    let full_path = path_resolver::generate_file_path("chat_images", &file_name)?;

    // 保存文件
    file_manager::write_file(&full_path, image_data)?;

    // 返回相对路径
    path_resolver::to_relative_path(&full_path)
}

/// 保存角色头像到本地
///
/// # 参数
/// - `image_data`: 图片的二进制数据
/// - `extension`: 文件扩展名（如 "jpg", "png"）
///
/// # 返回
/// - 图片的相对路径（相对于 app_data 目录）
pub fn save_avatar(image_data: &[u8], extension: &str) -> Result<String, PersistenceError> {
    // 生成唯一文件名
    let file_name = format!("{}.{}", Uuid::new_v4(), extension);

    // 生成完整路径
    let full_path = path_resolver::generate_file_path("avatars", &file_name)?;

    // 保存文件
    file_manager::write_file(&full_path, image_data)?;

    // 返回相对路径
    path_resolver::to_relative_path(&full_path)
}

/// 读取聊天图片
///
/// # 参数
/// - `relative_path`: 图片的相对路径
///
/// # 返回
/// - 图片的二进制数据
pub fn read_chat_image(relative_path: &str) -> Result<Vec<u8>, PersistenceError> {
    let full_path = path_resolver::resolve_path(relative_path)?;
    file_manager::read_file(&full_path)
}

/// 删除聊天图片
///
/// # 参数
/// - `relative_path`: 图片的相对路径
pub fn delete_chat_image(relative_path: &str) -> Result<(), PersistenceError> {
    let full_path = path_resolver::resolve_path(relative_path)?;
    file_manager::delete_file(&full_path)
}

/// 批量删除聊天图片
///
/// # 参数
/// - `relative_paths`: 图片的相对路径数组
pub fn delete_chat_images(relative_paths: &[String]) -> Result<(), PersistenceError> {
    for path in relative_paths {
        // 忽略单个文件删除失败，继续删除其他文件
        let _ = delete_chat_image(path);
    }
    Ok(())
}

/// 获取图片的完整本地路径（用于前端显示）
///
/// # 参数
/// - `relative_path`: 图片的相对路径
///
/// # 返回
/// - 图片的绝对路径字符串
pub fn get_image_full_path(relative_path: &str) -> Result<String, PersistenceError> {
    let full_path = path_resolver::resolve_path(relative_path)?;
    Ok(full_path.to_string_lossy().to_string())
}

/// 保存题目图片到本地
///
/// # 参数
/// - `image_data`: 图片的二进制数据
/// - `extension`: 文件扩展名（如 "jpg", "png"）
///
/// # 返回
/// - 图片的相对路径（相对于 app_data 目录）
pub fn save_question_image(image_data: &[u8], extension: &str) -> Result<String, PersistenceError> {
    // 生成唯一文件名
    let file_name = format!("{}.{}", Uuid::new_v4(), extension);

    // 生成完整路径
    let full_path = path_resolver::generate_file_path("question_images", &file_name)?;

    // 保存文件
    file_manager::write_file(&full_path, image_data)?;

    // 返回相对路径
    path_resolver::to_relative_path(&full_path)
}
