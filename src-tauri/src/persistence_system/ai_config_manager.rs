//! # AI 配置管理模块
//!
//! 功能：管理 AI 角色和供应商配置的读取
//! 这是 persistence_system 对外提供的配置查询接口

use crate::persistence_system::{
    db_connection,
    db_models::Protocol,
    error_handler::PersistenceError,
};
use rusqlite::params;

/// AI 角色配置（包含供应商信息）
#[derive(Debug, Clone)]
pub struct RoleConfig {
    pub role_id: i64,
    pub role_name: String,
    pub api_key: String,
    pub base_url: String,
    pub protocol: Protocol,
    pub model: String,
    pub system_prompt: String,
    pub temperature: Option<f32>,
    pub max_tokens: Option<i32>,
}

/// AI 供应商配置
#[derive(Debug, Clone)]
pub struct ProviderConfig {
    pub provider_id: i64,
    pub name: String,
    pub api_key: String,
    pub base_url: String,
    pub protocol: Protocol,
}

/// 根据角色 ID 获取完整配置（包含供应商信息）
pub fn get_role_config(role_id: i64) -> Result<RoleConfig, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    // 联表查询角色和供应商信息
    let config = conn_guard.query_row(
        "SELECT
            r.id, r.name, r.model, r.system_prompt, r.temperature, r.max_tokens,
            p.api_key, p.base_url, p.protocol
         FROM ai_roles r
         JOIN ai_providers p ON r.provider_id = p.id
         WHERE r.id = ?1 AND r.is_active = 1 AND p.is_active = 1",
        params![role_id],
        |row| {
            let protocol_str: String = row.get(8)?;
            let protocol = Protocol::from_string(&protocol_str)
                .unwrap_or(Protocol::OpenAI);

            Ok(RoleConfig {
                role_id: row.get(0)?,
                role_name: row.get(1)?,
                model: row.get(2)?,
                system_prompt: row.get(3)?,
                temperature: row.get(4)?,
                max_tokens: row.get(5)?,
                api_key: row.get(6)?,
                base_url: row.get(7)?,
                protocol,
            })
        },
    ).map_err(|e| match e {
        rusqlite::Error::QueryReturnedNoRows => {
            PersistenceError::DatabaseError(format!("Role not found or inactive: {}", role_id))
        }
        _ => PersistenceError::DatabaseError(e.to_string()),
    })?;

    Ok(config)
}

/// 根据供应商 ID 获取配置
pub fn get_provider_config(provider_id: i64) -> Result<ProviderConfig, PersistenceError> {
    let pool = db_connection::get_pool()?;
    let conn = pool.get_connection();
    let conn_guard = conn
        .lock()
        .map_err(|e| PersistenceError::DatabaseError(format!("Failed to lock connection: {}", e)))?;

    let config = conn_guard.query_row(
        "SELECT id, name, api_key, base_url, protocol
         FROM ai_providers
         WHERE id = ?1 AND is_active = 1",
        params![provider_id],
        |row| {
            let protocol_str: String = row.get(4)?;
            let protocol = Protocol::from_string(&protocol_str)
                .unwrap_or(Protocol::OpenAI);

            Ok(ProviderConfig {
                provider_id: row.get(0)?,
                name: row.get(1)?,
                api_key: row.get(2)?,
                base_url: row.get(3)?,
                protocol,
            })
        },
    ).map_err(|e| match e {
        rusqlite::Error::QueryReturnedNoRows => {
            PersistenceError::DatabaseError(format!("Provider not found or inactive: {}", provider_id))
        }
        _ => PersistenceError::DatabaseError(e.to_string()),
    })?;

    Ok(config)
}
