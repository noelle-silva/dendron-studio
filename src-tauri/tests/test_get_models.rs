//! # 集成测试：获取模型列表
//!
//! 测试 request_system 的 `get_available_models()` 接口能否正确工作。
//!
//! ## 前置条件
//! 需要在数据库中预先创建 AI 供应商：
//! - 创建 ai_providers 记录（id=1）
//!
//! ## 运行方式
//! ```bash
//! cargo test test_get_models --test test_get_models -- --nocapture
//! ```

use tauri_atomic_coding_standard_lib::request_system;

#[tokio::test]
async fn test_get_models() {
    println!("=== 开始测试获取模型列表接口 ===\n");

    let provider_id = 1; // 使用 provider_id = 1（需在数据库中预先创建）
    println!("使用供应商 ID: {}", provider_id);
    println!("正在获取可用模型列表...\n");

    // 调用获取模型列表接口
    let models = request_system::get_available_models(provider_id)
        .await
        .expect("获取模型列表失败");

    println!("✓ 获取成功\n");
    println!("可用模型数量: {}", models.len());
    println!("模型列表:");
    for (i, model) in models.iter().enumerate() {
        println!("  {}. {}", i + 1, model);
    }
    println!("\n=== 测试完成 ===");

    assert!(!models.is_empty(), "模型列表不应为空");
}
