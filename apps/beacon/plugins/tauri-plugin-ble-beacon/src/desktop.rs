use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::{PluginCapabilities, StartBeaconArgs};

pub fn init<R: Runtime, C: DeserializeOwned>(
    app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<BleBeacon<R>> {
    Ok(BleBeacon(app.clone()))
}

pub struct BleBeacon<R: Runtime>(AppHandle<R>);

impl<R: Runtime> BleBeacon<R> {
    pub fn check_capabilities(&self) -> crate::Result<PluginCapabilities> {
        let _ = &self.0;
        Ok(PluginCapabilities {
            bluetooth_available: false,
            peripheral_role_supported: false,
            permissions_granted: true,
            detail: "Desktop uses native Rust BLE backend.".to_string(),
        })
    }

    pub fn start_beacon(&self, _args: StartBeaconArgs) -> crate::Result<()> {
        Ok(())
    }

    pub fn stop_beacon(&self) -> crate::Result<()> {
        Ok(())
    }
}
