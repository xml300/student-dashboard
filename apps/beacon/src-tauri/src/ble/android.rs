use tauri::AppHandle;
use tauri_plugin_ble_beacon::{BleBeaconExt, StartBeaconArgs};

use crate::ble::{BleCapabilities, BleStartConfig};
use crate::state::SharedAppState;

pub struct AndroidBleBackend;

impl AndroidBleBackend {
    pub fn new() -> Self {
        Self
    }

    pub async fn check_capabilities(&self, app: &AppHandle) -> BleCapabilities {
        match app.ble_beacon().check_capabilities() {
            Ok(caps) => BleCapabilities {
                platform: "android".to_string(),
                bluetooth_available: caps.bluetooth_available,
                peripheral_role_supported: caps.peripheral_role_supported,
                permissions_granted: caps.permissions_granted,
                detail: caps.detail,
            },
            Err(e) => BleCapabilities {
                platform: "android".to_string(),
                bluetooth_available: false,
                peripheral_role_supported: false,
                permissions_granted: false,
                detail: format!("Android BLE plugin check failed: {e}"),
            },
        }
    }

    pub async fn start(
        &mut self,
        app: AppHandle,
        _state: SharedAppState,
        config: BleStartConfig,
    ) -> Result<(), String> {
        app.ble_beacon()
            .start_beacon(StartBeaconArgs {
                server_name: config.server_name,
                discovery_service_uuid: config.discovery_service_uuid,
                device_service_uuid: config.device_service_uuid,
                token_characteristic_uuid: config.token_characteristic_uuid,
                secret_key: config.secret_key,
                keep_screen_awake: config.keep_screen_awake,
            })
            .map_err(|e| e.to_string())
    }

    pub async fn stop(&mut self, app: &AppHandle) -> Result<(), String> {
        app.ble_beacon().stop_beacon().map_err(|e| e.to_string())
    }
}
