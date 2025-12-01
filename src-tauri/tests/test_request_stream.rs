//! # 集成测试：流式 OpenAI API 请求
//!
//! 测试 request_system 的流式接口 `send_chat_message_stream()` 能否正确工作。
//!
//! ## 前置条件
//! 需要在数据库中预先创建 AI 供应商和角色：
//! - 创建 ai_providers 记录（id=1）
//! - 创建 ai_roles 记录（id=1, provider_id=1）
//!
//! ## 运行方式
//! ```bash
//! cargo test test_request_stream --test test_request_stream -- --nocapture
//! ```

use tauri_atomic_coding_standard_lib::request_system;
use futures::StreamExt;

#[tokio::test]
async fn test_stream_request() {
    println!("=== 开始测试 request_system 流式接口 ===\n");

    let role_id = 1; // 使用 role_id = 1（需在数据库中预先创建）
    println!("使用角色 ID: {}", role_id);
    println!("发送消息: \"Tell me a short story\"");
    println!("模型参数从持久化系统读取\n");
    println!("AI 回复（流式）:\n");

    // 调用流式接口
    let stream = request_system::send_chat_message_stream(
        role_id,
        "Tell me a short story".to_string(),
        None
    )
    .await
    .expect("创建流失败");

    // Pin 流以便使用 .next()
    futures::pin_mut!(stream);

    let mut received_chunks = 0;

    // 逐块接收并打印
    while let Some(chunk_result) = stream.next().await {
        match chunk_result {
            Ok(text) => {
                print!("{}", text);
                use std::io::{self, Write};
                io::stdout().flush().unwrap(); // 立即刷新输出
                received_chunks += 1;
            }
            Err(e) => {
                eprintln!("\n✗ 流式接收错误: {}", e);
                panic!("流式接收失败: {}", e);
            }
        }
    }

    println!("\n\n✓ 流式请求成功");
    println!("收到 {} 个数据块", received_chunks);
    println!("=== 测试完成 ===");

    assert!(received_chunks > 0, "应该收到至少一个数据块");
}
