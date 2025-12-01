//! # image_encoder 模块
//!
//! 功能：将图片编码为 base64 data URI
//! 输入：图片文件路径或字节数据
//! 输出：base64 编码的 data URI 字符串

use base64::{engine::general_purpose, Engine as _};
use std::fs;
use std::path::Path;

use crate::request_system::error_handler::RequestError;
use crate::persistence_system::path_resolver;

/// 将图片文件编码为 base64 data URI
///
/// # 参数
/// - `file_path`: 图片文件的相对路径（相对于应用数据目录）
///
/// # 返回
/// - `Ok(String)`: data URI 格式的字符串 (data:image/jpeg;base64,...)
/// - `Err(RequestError)`: 文件读取或编码错误
pub fn encode_image_file(file_path: &str) -> Result<String, RequestError> {
    // 将相对路径解析为绝对路径
    let absolute_path = path_resolver::resolve_path(file_path)
        .map_err(|e| RequestError::FileNotFound(format!("{}: {}", file_path, e)))?;

    if !absolute_path.exists() {
        return Err(RequestError::FileNotFound(file_path.to_string()));
    }

    let path = absolute_path.as_path();

    let bytes = fs::read(path)
        .map_err(|e| RequestError::IoError(format!("Failed to read image file: {}", e)))?;

    let mime_type = detect_mime_type(path)?;

    Ok(encode_image_bytes(&bytes, &mime_type))
}

/// 将图片字节编码为 base64 data URI
///
/// # 参数
/// - `bytes`: 图片字节数据
/// - `mime_type`: MIME 类型 (如 "image/jpeg", "image/png")
///
/// # 返回
/// - data URI 格式的字符串
pub fn encode_image_bytes(bytes: &[u8], mime_type: &str) -> String {
    let base64_string = general_purpose::STANDARD.encode(bytes);
    format!("data:{};base64,{}", mime_type, base64_string)
}

/// 根据文件扩展名检测 MIME 类型
fn detect_mime_type(path: &Path) -> Result<String, RequestError> {
    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .ok_or_else(|| RequestError::InvalidImageFormat("No file extension".to_string()))?;

    let mime_type = match extension.to_lowercase().as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        _ => return Err(RequestError::InvalidImageFormat(
            format!("Unsupported image format: {}", extension)
        )),
    };

    Ok(mime_type.to_string())
}
