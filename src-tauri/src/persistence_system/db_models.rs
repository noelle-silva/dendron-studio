// 数据库数据模型定义

use serde::{Deserialize, Serialize};
use serde_json::Value;

// 通用查询条件
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QueryCondition {
    pub field: String,
    pub operator: QueryOperator,
    pub value: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum QueryOperator {
    Eq,      // =
    Ne,      // !=
    Gt,      // >
    Gte,     // >=
    Lt,      // <
    Lte,     // <=
    Like,    // LIKE
    In,      // IN
}

impl QueryOperator {
    pub fn to_sql(&self) -> &str {
        match self {
            QueryOperator::Eq => "=",
            QueryOperator::Ne => "!=",
            QueryOperator::Gt => ">",
            QueryOperator::Gte => ">=",
            QueryOperator::Lt => "<",
            QueryOperator::Lte => "<=",
            QueryOperator::Like => "LIKE",
            QueryOperator::In => "IN",
        }
    }
}

// 查询结果（通用 JSON）
pub type QueryResult = Vec<Value>;

// 文件元数据
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileMetadata {
    pub id: Option<i64>,
    pub path: String,
    pub size: i64,
    pub mime_type: String,
    pub created_at: i64,
}

// ============= AI 配置数据模型 =============

// 协议枚举
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Protocol {
    #[serde(rename = "openai")]
    OpenAI,
    #[serde(rename = "anthropic")]
    Anthropic,
    #[serde(rename = "gemini")]
    Gemini,
}

impl Protocol {
    pub fn to_string(&self) -> String {
        match self {
            Protocol::OpenAI => "openai".to_string(),
            Protocol::Anthropic => "anthropic".to_string(),
            Protocol::Gemini => "gemini".to_string(),
        }
    }

    pub fn from_string(s: &str) -> Option<Self> {
        match s {
            "openai" => Some(Protocol::OpenAI),
            "anthropic" => Some(Protocol::Anthropic),
            "gemini" => Some(Protocol::Gemini),
            _ => None,
        }
    }
}

// AI 供应商
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiProvider {
    pub id: Option<i64>,
    pub name: String,
    pub base_url: String,
    pub protocol: Protocol,
    pub api_key: String,
    pub is_active: bool,
    pub created_at: i64,
    pub updated_at: i64,
}

// AI 角色
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiRole {
    pub id: Option<i64>,
    pub name: String,
    pub system_prompt: String,
    pub avatar_path: Option<String>,
    pub provider_id: i64,
    pub model: String,
    pub temperature: Option<f32>,
    pub max_tokens: Option<i32>,
    pub is_active: bool,
    pub created_at: i64,
    pub updated_at: i64,
}

// ============= AI 聊天数据模型 =============

// 会话
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Conversation {
    pub id: Option<i64>,
    pub role_id: i64,
    pub title: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

// 会话信息（包含角色名称）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConversationInfo {
    pub id: i64,
    pub role_id: i64,
    pub role_name: String,
    pub title: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

// 消息
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Message {
    pub id: Option<i64>,
    pub conversation_id: i64,
    pub role: String,  // "user" or "assistant"
    pub content: String,
    pub image_paths: Option<Vec<String>>,
    pub created_at: i64,
}

// ============= 文章与批注数据模型 =============

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Article {
    pub id: Option<i64>,
    pub title: String,
    pub content: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Annotation {
    pub id: Option<i64>,
    pub article_id: i64,
    pub selection_text: String,
    pub selection_start: i64,
    pub selection_end: i64,
    pub question: String,
    pub answer: String,
    pub created_at: i64,
    pub updated_at: i64,
}

// ============= 递归聊天数据模型 =============

// 递归聊天会话
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecursiveConversation {
    pub id: Option<i64>,
    pub title: String,
    pub nodes_data: String,  // JSON 数组存储所有节点
    pub created_at: i64,
    pub updated_at: i64,
}

// 递归聊天会话信息
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecursiveConversationInfo {
    pub id: i64,
    pub title: String,
    pub created_at: i64,
    pub updated_at: i64,
}

// 递归聊天节点
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecursiveNode {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub conversation_id: Option<i64>,  // JSON 中不需要，但保留兼容性
    pub parent_id: Option<String>,
    pub role: String,  // "user" or "ai" or "draft"
    pub content: String,
    pub expanded: bool,
    pub created_at: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ai_role_id: Option<i64>,  // AI 角色 ID（仅 AI 节点）
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,  // 使用的模型名称（仅 AI 节点）
    #[serde(skip_serializing_if = "Option::is_none")]
    pub temp_model: Option<String>,  // 临时覆盖的模型（仅 AI 节点）
}

// ============= 快捷键配置数据模型 =============

// 快捷键配置
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyboardShortcut {
    pub id: Option<i64>,
    pub action: String,
    pub key_combination: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

// ============= 题库与题目数据模型 =============

// 题库
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuestionBank {
    pub id: Option<i64>,
    pub title: String,
    pub description: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

// 题目
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Question {
    pub id: Option<i64>,
    pub bank_id: i64,
    pub content: String,
    pub metadata: Option<String>,  // JSON 格式存储题目类型、选项等
    pub created_at: i64,
    pub updated_at: i64,
}

// 题目批注
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuestionAnnotation {
    pub id: Option<i64>,
    pub question_id: i64,
    pub selection_text: String,
    pub selection_start: i64,
    pub selection_end: i64,
    pub question: String,
    pub answer: String,
    pub created_at: i64,
    pub updated_at: i64,
}
