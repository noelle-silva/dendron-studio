//! # message_builder 模块
//!
//! 功能：构造包含文本和图片的消息结构
//! 输入：角色、文本内容、图片路径列表
//! 输出：Message 结构体

use crate::request_system::api_models::{ContentPart, ImageUrl, Message, MessageContent};
use crate::request_system::error_handler::RequestError;
use crate::request_system::image_encoder;

/// 创建纯文本消息
///
/// # 参数
/// - `role`: 角色 (如 "user", "assistant", "system")
/// - `text`: 文本内容
///
/// # 返回
/// - 构造好的 Message 结构
pub fn create_text_message(role: &str, text: &str) -> Message {
    Message {
        role: role.to_string(),
        content: MessageContent::Text {
            content: text.to_string(),
        },
    }
}

/// 创建包含图片的多模态消息
///
/// # 参数
/// - `role`: 角色 (如 "user")
/// - `text`: 文本内容
/// - `image_paths`: 图片文件路径列表
///
/// # 返回
/// - `Ok(Message)`: 构造好的消息
/// - `Err(RequestError)`: 图片编码错误
pub fn create_image_message(
    role: &str,
    text: &str,
    image_paths: Vec<&str>,
) -> Result<Message, RequestError> {
    let mut parts = Vec::new();

    // 添加文本 part
    if !text.is_empty() {
        parts.push(ContentPart {
            content_type: "text".to_string(),
            text: Some(text.to_string()),
            image_url: None,
        });
    }

    // 添加图片 parts
    for path in image_paths {
        let data_uri = image_encoder::encode_image_file(path)?;
        parts.push(ContentPart {
            content_type: "image_url".to_string(),
            text: None,
            image_url: Some(ImageUrl {
                url: data_uri,
                detail: None,
            }),
        });
    }

    Ok(Message {
        role: role.to_string(),
        content: MessageContent::MultiModal { content: parts },
    })
}

/// 创建包含图片的多模态消息，可指定图片细节级别
///
/// # 参数
/// - `role`: 角色 (如 "user")
/// - `text`: 文本内容
/// - `image_paths`: 图片文件路径列表
/// - `detail`: 图片细节级别 ("auto", "low", "high")
///
/// # 返回
/// - `Ok(Message)`: 构造好的消息
/// - `Err(RequestError)`: 图片编码错误
pub fn create_image_message_with_detail(
    role: &str,
    text: &str,
    image_paths: Vec<&str>,
    detail: &str,
) -> Result<Message, RequestError> {
    let mut parts = Vec::new();

    // 添加文本 part
    if !text.is_empty() {
        parts.push(ContentPart {
            content_type: "text".to_string(),
            text: Some(text.to_string()),
            image_url: None,
        });
    }

    // 添加图片 parts
    for path in image_paths {
        let data_uri = image_encoder::encode_image_file(path)?;
        parts.push(ContentPart {
            content_type: "image_url".to_string(),
            text: None,
            image_url: Some(ImageUrl {
                url: data_uri,
                detail: Some(detail.to_string()),
            }),
        });
    }

    Ok(Message {
        role: role.to_string(),
        content: MessageContent::MultiModal { content: parts },
    })
}
