use tauri::AppHandle;

use crate::ble::{BleCapabilities, BleStartConfig};
use crate::state::SharedAppState;

pub struct StubBleBackend {
    running: bool,
}

impl StubBleBackend {
    pub fn new() -> Self {
        Self { running: false }
    }

    pub async fn check_capabilities(&self, _app: &AppHandle) -> BleCapabilities {
        BleCapabilities {
            platform: std::env::consts::OS.to_string(),
            bluetooth_available: true,
            peripheral_role_supported: false,
            permissions_granted: true,
            detail: format!(
                "Simulated BLE peripheral on {} (native adapters enabled for Windows & Android).",
                std::env::consts::OS
            ),
        }
    }

    pub async fn start(
        &mut self,
        _app: AppHandle,
        _state: SharedAppState,
        _config: BleStartConfig,
    ) -> Result<(), String> {
        self.running = true;
        Ok(())
    }

    pub async fn stop(&mut self, _app: &AppHandle) -> Result<(), String> {
        self.running = false;
        Ok(())
    }
}
