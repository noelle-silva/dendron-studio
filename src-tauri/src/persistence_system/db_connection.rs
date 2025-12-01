// 数据库连接池管理

use rusqlite::{Connection, OpenFlags};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use crate::persistence_system::error_handler::PersistenceError;

// 连接池（简化版，单连接 + Mutex）
pub struct ConnectionPool {
    db_path: PathBuf,
    connection: Arc<Mutex<Connection>>,
}

impl ConnectionPool {
    // 初始化连接池
    pub fn new(db_path: PathBuf) -> Result<Self, PersistenceError> {
        let conn = Connection::open_with_flags(
            &db_path,
            OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_CREATE,
        )?;

        // 启用外键约束
        conn.execute("PRAGMA foreign_keys = ON", [])?;

        Ok(Self {
            db_path,
            connection: Arc::new(Mutex::new(conn)),
        })
    }

    // 获取连接
    pub fn get_connection(&self) -> Arc<Mutex<Connection>> {
        Arc::clone(&self.connection)
    }

    // 获取数据库路径
    pub fn db_path(&self) -> &PathBuf {
        &self.db_path
    }
}

// 全局连接池实例
static mut POOL: Option<ConnectionPool> = None;

// 初始化全局连接池
pub fn init_pool(db_path: PathBuf) -> Result<(), PersistenceError> {
    unsafe {
        POOL = Some(ConnectionPool::new(db_path)?);
    }
    Ok(())
}

// 获取全局连接池
pub fn get_pool() -> Result<&'static ConnectionPool, PersistenceError> {
    unsafe {
        POOL.as_ref()
            .ok_or_else(|| PersistenceError::DatabaseError("Connection pool not initialized".to_string()))
    }
}
