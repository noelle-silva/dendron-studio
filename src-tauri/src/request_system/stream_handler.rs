//! # stream_handler 模块
//!
//! 功能：处理 SSE 流式响应，逐块解析数据
//! 输入：HTTP 响应流（reqwest::Response）
//! 输出：数据流 Stream<Item = Result<String, RequestError>>

use crate::request_system::error_handler::RequestError;
use futures::stream::Stream;
use futures::StreamExt;
use tokio_stream::wrappers::LinesStream;
use tokio::io::{BufReader, AsyncBufReadExt};
use tokio_util::io::StreamReader;

/// 处理流式响应，返回文本块流
pub fn handle_stream(
    response: reqwest::Response,
) -> impl Stream<Item = Result<String, RequestError>> {
    // 将 HTTP 响应体转换为字节流
    let byte_stream = response.bytes_stream();

    // 转换为异步读取器
    let stream_reader = StreamReader::new(
        byte_stream.map(|result| result.map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e)))
    );

    // 创建缓冲读取器
    let buf_reader = BufReader::new(stream_reader);

    // 按行读取
    let lines_stream = LinesStream::new(buf_reader.lines());

    // 处理每一行，解析 SSE 格式
    lines_stream.filter_map(|line_result| async move {
        match line_result {
            Ok(line) => {
                // SSE 格式：data: {...}
                if line.starts_with("data: ") {
                    let json_str = &line[6..]; // 去掉 "data: " 前缀

                    // 跳过 [DONE] 标记
                    if json_str.trim() == "[DONE]" {
                        return None;
                    }

                    // 解析 JSON
                    match serde_json::from_str::<serde_json::Value>(json_str) {
                        Ok(json) => {
                            // 提取 delta.content
                            if let Some(content) = json["choices"][0]["delta"]["content"].as_str() {
                                return Some(Ok(content.to_string()));
                            }
                        }
                        Err(e) => {
                            return Some(Err(RequestError::ParseError(format!("Failed to parse JSON: {}", e))));
                        }
                    }
                }
                None
            }
            Err(e) => Some(Err(RequestError::NetworkError(format!("Stream read error: {}", e)))),
        }
    })
}
