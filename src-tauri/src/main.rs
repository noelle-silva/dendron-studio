// 防止在 Windows Release 构建时出现控制台窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    dendron_studio_lib::run()
}
