// 路径解析器

use std::path::{Path, PathBuf};
use crate::persistence_system::error_handler::PersistenceError;

// 应用数据根目录
static mut APP_DATA_DIR: Option<PathBuf> = None;

// 初始化应用数据目录
pub fn init_app_data_dir(dir: PathBuf) -> Result<(), PersistenceError> {
    if !dir.exists() {
        std::fs::create_dir_all(&dir)?;
    }

    unsafe {
        APP_DATA_DIR = Some(dir);
    }
    Ok(())
}

// 获取应用数据目录
pub fn get_app_data_dir() -> Result<&'static PathBuf, PersistenceError> {
    unsafe {
        APP_DATA_DIR.as_ref()
            .ok_or_else(|| PersistenceError::PathError("App data directory not initialized".to_string()))
    }
}

// 解析相对路径为绝对路径
pub fn resolve_path(relative_path: &str) -> Result<PathBuf, PersistenceError> {
    let app_dir = get_app_data_dir()?;
    let full_path = app_dir.join(relative_path);

    // 确保父目录存在
    if let Some(parent) = full_path.parent() {
        if !parent.exists() {
            std::fs::create_dir_all(parent)?;
        }
    }

    Ok(full_path)
}

// 将绝对路径转换为相对路径
pub fn to_relative_path(absolute_path: &Path) -> Result<String, PersistenceError> {
    let app_dir = get_app_data_dir()?;

    absolute_path
        .strip_prefix(app_dir)
        .map(|p| p.to_string_lossy().to_string())
        .map_err(|_| PersistenceError::PathError(
            format!("Path {} is not under app data directory", absolute_path.display())
        ))
}

// 生成文件存储路径（按类型分类）
pub fn generate_file_path(file_type: &str, file_name: &str) -> Result<PathBuf, PersistenceError> {
    validate_file_name(file_name)?;

    let relative_path = format!("files/{}/{}", file_type, file_name);
    resolve_path(&relative_path)
}

// 验证文件名（防止路径遍历攻击）
fn validate_file_name(file_name: &str) -> Result<(), PersistenceError> {
    if file_name.contains("..") || file_name.contains('/') || file_name.contains('\\') {
        return Err(PersistenceError::PathError(
            "Invalid file name: contains path traversal characters".to_string(),
        ));
    }
    Ok(())
}
