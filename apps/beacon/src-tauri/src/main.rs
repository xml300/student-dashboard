#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    attendiq_beacon_lib::run();
}
