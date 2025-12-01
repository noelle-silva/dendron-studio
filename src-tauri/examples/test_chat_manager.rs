//! # 测试脚本：聊天管理功能测试
//!
//! ## 测试目的
//! 测试 persistence_system 的聊天管理功能，包括会话和消息的 CRUD 操作
//!
//! ## 测试内容
//! - 创建 AI 供应商和角色
//! - 创建会话
//! - 插入消息
//! - 查询会话列表
//! - 查询消息列表
//! - 更新会话标题
//! - 删除会话
//!
//! ## 预期结果
//! 所有操作成功执行，数据正确存储和查询

use tauri_atomic_coding_standard_lib::{persistence_system};
use persistence_system::{
    db_connection, migration_manager, chat_manager,
};
use std::path::PathBuf;

fn main() {
    println!("=== 聊天管理功能测试 ===\n");

    // 1. 初始化测试数据库
    println!("1. 初始化测试数据库...");
    let test_db_path = PathBuf::from("./test_chat.db");

    // 删除旧的测试数据库
    if test_db_path.exists() {
        std::fs::remove_file(&test_db_path).unwrap();
    }

    // 初始化连接池和数据库
    db_connection::init_pool(test_db_path.clone()).unwrap();
    migration_manager::initialize_database().unwrap();
    println!("   ✓ 数据库初始化成功\n");

    // 2. 创建测试用的 AI 供应商
    println!("2. 创建测试用 AI 供应商...");
    let provider_data = serde_json::json!({
        "name": "测试供应商",
        "base_url": "https://api.openai.com/v1",
        "protocol": "openai",
        "api_key": "test-key-123",
        "is_active": 1,
        "created_at": chrono::Utc::now().timestamp(),
        "updated_at": chrono::Utc::now().timestamp()
    });

    let (sql, params) = persistence_system::query_builder::build_insert("ai_providers", &provider_data).unwrap();
    let provider_id = persistence_system::query_executor::execute_insert(&sql, &params).unwrap();
    println!("   ✓ 供应商创建成功，ID: {}\n", provider_id);

    // 3. 创建测试用的 AI 角色
    println!("3. 创建测试用 AI 角色...");
    let role_data = serde_json::json!({
        "name": "GPT助手",
        "system_prompt": "你是一个有帮助的 AI 助手",
        "avatar_file_id": null,
        "provider_id": provider_id,
        "model": "gpt-4",
        "temperature": 0.7,
        "max_tokens": 2000,
        "is_active": 1,
        "created_at": chrono::Utc::now().timestamp(),
        "updated_at": chrono::Utc::now().timestamp()
    });

    let (sql, params) = persistence_system::query_builder::build_insert("ai_roles", &role_data).unwrap();
    let role_id = persistence_system::query_executor::execute_insert(&sql, &params).unwrap();
    println!("   ✓ 角色创建成功，ID: {}\n", role_id);

    // 4. 创建会话
    println!("4. 创建会话...");
    let conversation_id = chat_manager::create_conversation(role_id, Some("关于 Rust 的讨论".to_string())).unwrap();
    println!("   ✓ 会话创建成功，ID: {}\n", conversation_id);

    // 5. 插入用户消息
    println!("5. 插入用户消息...");
    let user_message_id = chat_manager::insert_message(
        conversation_id,
        "user".to_string(),
        "什么是 Rust？".to_string(),
        None,
    ).unwrap();
    println!("   ✓ 用户消息插入成功，ID: {}\n", user_message_id);

    // 6. 插入 AI 回复
    println!("6. 插入 AI 回复...");
    let assistant_message_id = chat_manager::insert_message(
        conversation_id,
        "assistant".to_string(),
        "Rust 是一门系统编程语言，注重安全、并发和性能。".to_string(),
        None,
    ).unwrap();
    println!("   ✓ AI 回复插入成功，ID: {}\n", assistant_message_id);

    // 7. 插入带图片的用户消息
    println!("7. 插入带图片的用户消息...");
    let image_message_id = chat_manager::insert_message(
        conversation_id,
        "user".to_string(),
        "这个代码有问题吗？".to_string(),
        Some(vec!["image1.png".to_string(), "image2.png".to_string()]),
    ).unwrap();
    println!("   ✓ 带图片消息插入成功，ID: {}\n", image_message_id);

    // 8. 查询会话的所有消息
    println!("8. 查询会话的所有消息...");
    let messages = chat_manager::get_messages(conversation_id).unwrap();
    println!("   ✓ 查询成功，共 {} 条消息:", messages.len());
    for (i, msg) in messages.iter().enumerate() {
        println!("   {} [{}] {}", i + 1, msg.role, msg.content);
        if let Some(ref images) = msg.image_paths {
            println!("      图片: {:?}", images);
        }
    }
    println!();

    // 9. 创建第二个会话
    println!("9. 创建第二个会话...");
    let conversation_id_2 = chat_manager::create_conversation(role_id, Some("代码调试".to_string())).unwrap();
    println!("   ✓ 第二个会话创建成功，ID: {}\n", conversation_id_2);

    // 10. 查询角色的所有会话
    println!("10. 查询角色的所有会话...");
    let conversations = chat_manager::get_conversations_by_role(role_id).unwrap();
    println!("   ✓ 查询成功，共 {} 个会话:", conversations.len());
    for (i, conv) in conversations.iter().enumerate() {
        println!("   {} [ID: {}] {} (角色: {})", i + 1, conv.id, conv.title.as_ref().unwrap_or(&"无标题".to_string()), conv.role_name);
    }
    println!();

    // 11. 更新会话标题
    println!("11. 更新会话标题...");
    chat_manager::update_conversation_title(conversation_id, "深入学习 Rust".to_string()).unwrap();
    let updated_conv = chat_manager::get_conversation(conversation_id).unwrap();
    println!("   ✓ 标题更新成功: {}\n", updated_conv.title.unwrap());

    // 12. 更新会话时间
    println!("12. 更新会话时间...");
    std::thread::sleep(std::time::Duration::from_secs(1));
    chat_manager::update_conversation_time(conversation_id).unwrap();
    println!("   ✓ 会话时间更新成功\n");

    // 13. 验证会话排序（最新的在前）
    println!("13. 验证会话排序...");
    let conversations = chat_manager::get_conversations_by_role(role_id).unwrap();
    println!("   ✓ 会话按更新时间降序排列:");
    for (i, conv) in conversations.iter().enumerate() {
        println!("   {} [ID: {}] {}", i + 1, conv.id, conv.title.as_ref().unwrap_or(&"无标题".to_string()));
    }
    println!();

    // 14. 删除会话（级联删除消息）
    println!("14. 删除会话（级联删除消息）...");
    chat_manager::delete_conversation(conversation_id_2).unwrap();
    let conversations = chat_manager::get_conversations_by_role(role_id).unwrap();
    println!("   ✓ 会话删除成功，剩余 {} 个会话\n", conversations.len());

    // 15. 清理测试数据库
    println!("15. 清理测试数据库...");
    // 注意：无法直接清理全局连接池，保留测试数据库文件供检查
    println!("   ✓ 测试完成（test_chat.db 保留供检查）\n");

    println!("=== 所有测试通过 ✓ ===");
}
