//! # config_manager 模块
//!
//! 功能：管理和提供 AI 角色配置
//! 输入：role_id（从持久化系统读取）
//! 输出：RoleConfig 结构体，包含 API key、base URL、模型参数等配置

use crate::request_system::error_handler::RequestError;
use crate::persistence_system::{query_executor, db_models::Protocol};
use serde_json::json;

/// AI 角色配置结构体
#[derive(Debug, Clone)]
pub struct RoleConfig {
    pub api_key: String,
    pub base_url: String,
    pub protocol: Protocol,
    pub model: String,
    pub system_prompt: String,
    pub temperature: Option<f32>,
    pub max_tokens: Option<i32>,
    pub top_p: Option<f32>,
    pub top_k: Option<i32>,
}

/// 根据角色 ID 加载配置
///
/// # 参数
/// - `role_id`: AI 角色的 ID
///
/// # 返回
/// - `Ok(RoleConfig)`: 角色配置信息
/// - `Err(RequestError)`: 错误信息
///
/// # 流程
/// 1. 查询 ai_roles 表获取角色信息
/// 2. 通过 provider_id 查询 ai_providers 表获取供应商信息
/// 3. 组装 RoleConfig 返回
pub fn load_role_config(role_id: i64) -> Result<RoleConfig, RequestError> {
    // 1. 查询角色信息
    let role_sql = "SELECT * FROM ai_roles WHERE id = ? AND is_active = 1";
    let role_params = vec![json!(role_id)];

    let roles = query_executor::execute_query(role_sql, &role_params)
        .map_err(|e| RequestError::DatabaseError(e.to_string()))?;

    if roles.is_empty() {
        return Err(RequestError::RoleNotFound(role_id));
    }

    let role = &roles[0];

    // 2. 提取角色字段
    let provider_id = role["provider_id"]
        .as_i64()
        .ok_or_else(|| RequestError::ConfigError("Invalid provider_id".to_string()))?;

    let model = role["model"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid model".to_string()))?
        .to_string();

    let system_prompt = role["system_prompt"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid system_prompt".to_string()))?
        .to_string();

    let temperature = role["temperature"].as_f64().map(|v| v as f32);
    let max_tokens = role["max_tokens"].as_i64().map(|v| v as i32);

    // top_p 和 top_k 在 ai_roles 表中不存在，设为 None
    // 如果未来需要这些参数，需要在数据库表中添加字段
    let top_p = None;
    let top_k = None;

    // 3. 查询供应商信息
    let provider_sql = "SELECT * FROM ai_providers WHERE id = ? AND is_active = 1";
    let provider_params = vec![json!(provider_id)];

    let providers = query_executor::execute_query(provider_sql, &provider_params)
        .map_err(|e| RequestError::DatabaseError(e.to_string()))?;

    if providers.is_empty() {
        return Err(RequestError::ProviderNotFound(provider_id));
    }

    let provider = &providers[0];

    // 4. 提取供应商字段
    let api_key = provider["api_key"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid api_key".to_string()))?
        .to_string();

    let base_url = provider["base_url"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid base_url".to_string()))?
        .to_string();

    let protocol_str = provider["protocol"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid protocol".to_string()))?;

    let protocol = Protocol::from_string(protocol_str)
        .ok_or_else(|| RequestError::ConfigError(format!("Unknown protocol: {}", protocol_str)))?;

    // 5. 组装配置
    Ok(RoleConfig {
        api_key,
        base_url,
        protocol,
        model,
        system_prompt,
        temperature,
        max_tokens,
        top_p,
        top_k,
    })
}

/// Provider 配置结构体（用于获取模型列表）
#[derive(Debug, Clone)]
pub struct ProviderConfig {
    pub api_key: String,
    pub base_url: String,
    pub protocol: Protocol,
}

/// 根据 Provider ID 加载配置
pub fn load_provider_config(provider_id: i64) -> Result<ProviderConfig, RequestError> {
    let provider_sql = "SELECT * FROM ai_providers WHERE id = ? AND is_active = 1";
    let provider_params = vec![json!(provider_id)];

    let providers = query_executor::execute_query(provider_sql, &provider_params)
        .map_err(|e| RequestError::DatabaseError(e.to_string()))?;

    if providers.is_empty() {
        return Err(RequestError::ProviderNotFound(provider_id));
    }

    let provider = &providers[0];

    let api_key = provider["api_key"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid api_key".to_string()))?
        .to_string();

    let base_url = provider["base_url"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid base_url".to_string()))?
        .to_string();

    let protocol_str = provider["protocol"]
        .as_str()
        .ok_or_else(|| RequestError::ConfigError("Invalid protocol".to_string()))?;

    let protocol = Protocol::from_string(protocol_str)
        .ok_or_else(|| RequestError::ConfigError(format!("Unknown protocol: {}", protocol_str)))?;

    Ok(ProviderConfig {
        api_key,
        base_url,
        protocol,
    })
}
