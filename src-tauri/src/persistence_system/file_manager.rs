// 文件管理器

use std::fs;
use std::path::{Path, PathBuf};
use crate::persistence_system::error_handler::PersistenceError;
use crate::persistence_system::path_resolver;

// 写入文件
pub fn write_file(file_path: &Path, data: &[u8]) -> Result<(), PersistenceError> {
    // 确保父目录存在
    if let Some(parent) = file_path.parent() {
        if !parent.exists() {
            fs::create_dir_all(parent)?;
        }
    }

    fs::write(file_path, data)?;
    Ok(())
}

// 读取文件
pub fn read_file(file_path: &Path) -> Result<Vec<u8>, PersistenceError> {
    if !file_path.exists() {
        return Err(PersistenceError::FileSystemError(
            format!("File not found: {}", file_path.display())
        ));
    }

    let data = fs::read(file_path)?;
    Ok(data)
}

// 删除文件
pub fn delete_file(file_path: &Path) -> Result<(), PersistenceError> {
    if !file_path.exists() {
        return Ok(()); // 文件不存在，视为成功
    }

    fs::remove_file(file_path)?;
    Ok(())
}

// 检查文件是否存在
pub fn file_exists(file_path: &Path) -> bool {
    file_path.exists() && file_path.is_file()
}

// 获取文件大小
pub fn get_file_size(file_path: &Path) -> Result<u64, PersistenceError> {
    let metadata = fs::metadata(file_path)?;
    Ok(metadata.len())
}

// 保存文件并返回相对路径（便捷方法）
pub fn save_file(file_type: &str, file_name: &str, data: &[u8]) -> Result<String, PersistenceError> {
    let file_path = path_resolver::generate_file_path(file_type, file_name)?;
    write_file(&file_path, data)?;

    // 返回相对路径
    path_resolver::to_relative_path(&file_path)
}

// 根据相对路径读取文件（便捷方法）
pub fn load_file(relative_path: &str) -> Result<Vec<u8>, PersistenceError> {
    let file_path = path_resolver::resolve_path(relative_path)?;
    read_file(&file_path)
}

// 根据相对路径删除文件（便捷方法）
pub fn remove_file(relative_path: &str) -> Result<(), PersistenceError> {
    let file_path = path_resolver::resolve_path(relative_path)?;
    delete_file(&file_path)
}
