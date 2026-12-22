use serde::de::DeserializeOwned;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

use crate::models::{PluginCapabilities, StartBeaconArgs};

#[cfg(target_os = "android")]
const PLUGIN_IDENTIFIER: &str = "com.attendiq.blebeacon";

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<BleBeacon<R>> {
    #[cfg(target_os = "android")]
    let handle = api.register_android_plugin(PLUGIN_IDENTIFIER, "BleBeaconPlugin")?;
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_ble_beacon)?;
    Ok(BleBeacon(handle))
}

pub struct BleBeacon<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> BleBeacon<R> {
    pub fn check_capabilities(&self) -> crate::Result<PluginCapabilities> {
        self.0
            .run_mobile_plugin("checkCapabilities", ())
            .map_err(Into::into)
    }

    pub fn start_beacon(&self, args: StartBeaconArgs) -> crate::Result<()> {
        self.0
            .run_mobile_plugin::<serde_json::Value>("startBeacon", args)
            .map(|_| ())
            .map_err(Into::into)
    }

    pub fn stop_beacon(&self) -> crate::Result<()> {
        self.0
            .run_mobile_plugin::<serde_json::Value>("stopBeacon", ())
            .map(|_| ())
            .map_err(Into::into)
    }
}
