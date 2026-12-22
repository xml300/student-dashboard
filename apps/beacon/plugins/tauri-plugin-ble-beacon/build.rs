const COMMANDS: &[&str] = &["check_capabilities", "start_beacon", "stop_beacon"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
