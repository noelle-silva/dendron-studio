// 防止在 Windows Release 构建时出现控制台窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri_atomic_coding_standard_lib::run()
}
