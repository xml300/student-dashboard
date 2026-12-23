use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex;

use crate::state::{BeaconLifecycleState, SharedAppState};

#[cfg(windows)]
mod windows;
#[cfg(target_os = "android")]
mod android;
#[cfg(not(any(windows, target_os = "android")))]
mod stub;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BleCapabilities {
    pub platform: String,
    pub bluetooth_available: bool,
    pub peripheral_role_supported: bool,
    pub permissions_granted: bool,
    pub detail: String,
}

impl Default for BleCapabilities {
    fn default() -> Self {
        Self {
            platform: std::env::consts::OS.to_string(),
            bluetooth_available: false,
            peripheral_role_supported: false,
            permissions_granted: false,
            detail: "Capabilities not checked yet.".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BleStartConfig {
    pub server_name: String,
    pub discovery_service_uuid: String,
    pub device_service_uuid: String,
    pub token_characteristic_uuid: String,
    pub secret_key: String,
    pub keep_screen_awake: bool,
}

#[derive(Clone)]
pub struct BleController {
    #[cfg(windows)]
    inner: Arc<Mutex<windows::WindowsBleBackend>>,
    #[cfg(target_os = "android")]
    inner: Arc<Mutex<android::AndroidBleBackend>>,
    #[cfg(not(any(windows, target_os = "android")))]
    inner: Arc<Mutex<stub::StubBleBackend>>,
}

impl BleController {
    pub fn new() -> Self {
        Self {
            #[cfg(windows)]
            inner: Arc::new(Mutex::new(windows::WindowsBleBackend::new())),
            #[cfg(target_os = "android")]
            inner: Arc::new(Mutex::new(android::AndroidBleBackend::new())),
            #[cfg(not(any(windows, target_os = "android")))]
            inner: Arc::new(Mutex::new(stub::StubBleBackend::new())),
        }
    }

    pub async fn check_capabilities(&self, app: &AppHandle) -> BleCapabilities {
        let backend = self.inner.lock().await;
        backend.check_capabilities(app).await
    }

    pub async fn start_from_state(
        &self,
        app: &AppHandle,
        state: &SharedAppState,
    ) -> Result<(), String> {
        let (profile, secret_key) = {
            let mut guard = state.write().await;
            let profile = guard
                .profile
                .clone()
                .ok_or_else(|| "Device is not registered yet.".to_string())?;
            if !profile.connected {
                return Err("Device is disconnected. Reconnect before broadcasting.".to_string());
            }
            let secret_key = guard
                .secret_key
                .clone()
                .ok_or_else(|| "Missing device secret key.".to_string())?;
            guard.state = BeaconLifecycleState::Starting;
            guard.last_error = None;
            guard.push_log(
                "info",
                format!("Starting BLE beacon '{}' ({})...", profile.server_name, profile.device_uuid),
            );
            let snap = guard.snapshot();
            let _ = app.emit("beacon:state", snap);
            (profile, secret_key)
        };

        let config = BleStartConfig {
            server_name: profile.server_name.clone(),
            discovery_service_uuid: crate::token::DISCOVERY_SERVICE_UUID.to_string(),
            device_service_uuid: profile.device_uuid.clone(),
            token_characteristic_uuid: crate::token::TOKEN_CHARACTERISTIC_UUID.to_string(),
            secret_key,
            keep_screen_awake: matches!(profile.mode, crate::state::BeaconMode::Classroom),
        };

        let result = {
            let mut backend = self.inner.lock().await;
            backend.start(app.clone(), state.clone(), config).await
        };

        let mut guard = state.write().await;
        match result {
            Ok(()) => {
                guard.state = BeaconLifecycleState::Advertising;
                guard.last_error = None;
                guard.push_log(
                    "info",
                    format!("BLE beacon advertising as '{}'.", profile.server_name),
                );
                let snap = guard.snapshot();
                drop(guard);
                let _ = app.emit("beacon:state", snap);
                Ok(())
            }
            Err(err) => {
                guard.state = BeaconLifecycleState::Error;
                guard.last_error = Some(err.clone());
                guard.push_log("error", format!("Failed to start BLE beacon: {err}"));
                let snap = guard.snapshot();
                drop(guard);
                let _ = app.emit("beacon:state", snap);
                Err(err)
            }
        }
    }

    pub async fn stop_from_state(
        &self,
        app: &AppHandle,
        state: &SharedAppState,
    ) -> Result<(), String> {
        let result = {
            let mut backend = self.inner.lock().await;
            backend.stop(app).await
        };

        let mut guard = state.write().await;
        match result {
            Ok(()) => {
                guard.state = match &guard.profile {
                    Some(p) if p.connected => BeaconLifecycleState::Idle,
                    Some(_) => BeaconLifecycleState::Disconnected,
                    None => BeaconLifecycleState::Unregistered,
                };
                guard.push_log("info", "BLE beacon stopped.");
                let snap = guard.snapshot();
                drop(guard);
                let _ = app.emit("beacon:state", snap);
                Ok(())
            }
            Err(err) => {
                guard.state = BeaconLifecycleState::Error;
                guard.last_error = Some(err.clone());
                guard.push_log("error", format!("Failed to stop BLE beacon: {err}"));
                let snap = guard.snapshot();
                drop(guard);
                let _ = app.emit("beacon:state", snap);
                Err(err)
            }
        }
    }

    pub async fn rename_from_state(
        &self,
        app: &AppHandle,
        state: &SharedAppState,
        new_name: &str,
    ) -> Result<(), String> {
        let was_advertising = {
            let guard = state.read().await;
            guard.state == BeaconLifecycleState::Advertising
        };

        if !was_advertising {
            let mut guard = state.write().await;
            guard.push_log("info", format!("Beacon display name updated to '{new_name}'."));
            let snap = guard.snapshot();
            drop(guard);
            let _ = app.emit("beacon:state", snap);
            return Ok(());
        }

        self.stop_from_state(app, state).await?;
        tokio::time::sleep(std::time::Duration::from_millis(750)).await;
        self.start_from_state(app, state).await
    }
}
