use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginCapabilities {
    pub bluetooth_available: bool,
    pub peripheral_role_supported: bool,
    pub permissions_granted: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartBeaconArgs {
    pub server_name: String,
    pub discovery_service_uuid: String,
    pub device_service_uuid: String,
    pub token_characteristic_uuid: String,
    pub secret_key: String,
    pub keep_screen_awake: bool,
}
