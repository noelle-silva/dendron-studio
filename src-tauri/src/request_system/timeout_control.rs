//! # timeout_control 模块
//!
//! 功能：提供超时配置和策略
//! 输入：超时类型（连接超时、读取超时、总超时）
//! 输出：TimeoutConfig 结构体

use std::time::Duration;
use crate::request_system::error_handler::RequestError;

/// 超时配置
#[derive(Debug, Clone)]
pub struct TimeoutConfig {
    pub connect_timeout: Duration,
    pub read_timeout: Option<Duration>,
    pub total_timeout: Duration,
}

/// 超时策略
#[derive(Debug, Clone)]
pub enum TimeoutStrategy {
    Default,
    Streaming,
    Quick,
    Custom(TimeoutConfig),
}

/// 获取默认超时配置（适合普通非流式请求）
///
/// # 返回
/// - connect_timeout: 10秒
/// - read_timeout: 60秒
/// - total_timeout: 120秒
pub fn default_timeout() -> TimeoutConfig {
    TimeoutConfig {
        connect_timeout: Duration::from_secs(10),
        read_timeout: Some(Duration::from_secs(60)),
        total_timeout: Duration::from_secs(120),
    }
}

/// 获取流式请求超时配置
///
/// # 返回
/// - connect_timeout: 10秒
/// - read_timeout: 30秒（流式响应应该持续有数据）
/// - total_timeout: 300秒（5分钟，允许长对话）
pub fn streaming_timeout() -> TimeoutConfig {
    TimeoutConfig {
        connect_timeout: Duration::from_secs(10),
        read_timeout: Some(Duration::from_secs(30)),
        total_timeout: Duration::from_secs(300),
    }
}

/// 获取快速请求超时配置
///
/// # 返回
/// - connect_timeout: 5秒
/// - read_timeout: 20秒
/// - total_timeout: 30秒
pub fn quick_timeout() -> TimeoutConfig {
    TimeoutConfig {
        connect_timeout: Duration::from_secs(5),
        read_timeout: Some(Duration::from_secs(20)),
        total_timeout: Duration::from_secs(30),
    }
}

/// 从环境变量加载超时配置
///
/// # 环境变量
/// - REQUEST_CONNECT_TIMEOUT: 连接超时（秒）
/// - REQUEST_READ_TIMEOUT: 读取超时（秒）
/// - REQUEST_TOTAL_TIMEOUT: 总超时（秒）
///
/// # 返回
/// 自定义的超时配置，如果环境变量不存在则使用默认值
pub fn load_from_env() -> Result<TimeoutConfig, RequestError> {
    let connect_timeout = std::env::var("REQUEST_CONNECT_TIMEOUT")
        .ok()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(10);

    let read_timeout = std::env::var("REQUEST_READ_TIMEOUT")
        .ok()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(60);

    let total_timeout = std::env::var("REQUEST_TOTAL_TIMEOUT")
        .ok()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(120);

    Ok(TimeoutConfig {
        connect_timeout: Duration::from_secs(connect_timeout),
        read_timeout: Some(Duration::from_secs(read_timeout)),
        total_timeout: Duration::from_secs(total_timeout),
    })
}

/// 根据策略获取超时配置
///
/// # 参数
/// - strategy: 超时策略
///
/// # 返回
/// 对应策略的超时配置
pub fn get_timeout(strategy: TimeoutStrategy) -> TimeoutConfig {
    match strategy {
        TimeoutStrategy::Default => default_timeout(),
        TimeoutStrategy::Streaming => streaming_timeout(),
        TimeoutStrategy::Quick => quick_timeout(),
        TimeoutStrategy::Custom(config) => config,
    }
}
