//! # 集成测试：基础 OpenAI API 请求
//!
//! 测试 request_system 的高层接口 `send_chat_message()` 能否正确工作。
//!
//! ## 前置条件
//! 需要在数据库中预先创建 AI 供应商和角色：
//! - 创建 ai_providers 记录（id=1）
//! - 创建 ai_roles 记录（id=1, provider_id=1）
//!
//! ## 运行方式
//! ```bash
//! cargo test test_request_basic --test test_request_basic -- --nocapture
//! ```

use tauri_atomic_coding_standard_lib::request_system;

#[tokio::test]
async fn test_basic_request() {
    println!("=== 开始测试 request_system 高层接口 ===\n");

    let role_id = 1; // 使用 role_id = 1（需在数据库中预先创建）
    println!("使用角色 ID: {}", role_id);
    println!("发送消息: \"Hello, how are you?\"");
    println!("模型参数从持久化系统读取\n");

    // 调用高层接口（参数从持久化系统读取）
    let response = request_system::send_chat_message(role_id, "Hello, how are you?".to_string(), None)
        .await
        .expect("请求失败");

    println!("✓ 请求成功\n");
    println!("AI 回复: {}\n", response);
    println!("=== 测试完成 ===");

    assert!(!response.is_empty(), "响应不应为空");
}
