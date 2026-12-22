use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

use crate::state::BeaconProfile;

const STORE_FILE: &str = "beacon-config.json";
const PROFILE_KEY: &str = "profile";
const FALLBACK_SECRET_KEY: &str = "secret_key_fallback";
#[cfg(not(any(target_os = "android", target_os = "ios")))]
const KEYRING_SERVICE: &str = "com.attendiq.beacon";
#[cfg(not(any(target_os = "android", target_os = "ios")))]
const KEYRING_USER: &str = "device-secret";

pub fn load_profile(app: &AppHandle) -> Option<BeaconProfile> {
    let store = app.store(STORE_FILE).ok()?;
    let val = store.get(PROFILE_KEY)?;
    serde_json::from_value::<BeaconProfile>(val).ok()
}

pub fn save_profile(app: &AppHandle, profile: &BeaconProfile) -> Result<(), String> {
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    let val = serde_json::to_value(profile).map_err(|e| e.to_string())?;
    store.set(PROFILE_KEY, val);
    store.save().map_err(|e| e.to_string())
}

pub fn clear_profile(app: &AppHandle) -> Result<(), String> {
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    store.delete(PROFILE_KEY);
    store.delete(FALLBACK_SECRET_KEY);
    store.save().map_err(|e| e.to_string())?;
    let _ = delete_secret_key(app);
    Ok(())
}

pub fn save_secret_key(app: &AppHandle, secret_key: &str) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER) {
            if entry.set_password(secret_key).is_ok() {
                return Ok(());
            }
        }
    }

    // Fallback (Android private app storage or headless Linux without secret-service)
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    store.set(FALLBACK_SECRET_KEY, serde_json::Value::String(secret_key.to_string()));
    store.save().map_err(|e| e.to_string())
}

pub fn load_secret_key(app: &AppHandle) -> Option<String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER) {
            if let Ok(secret) = entry.get_password() {
                if !secret.is_empty() {
                    return Some(secret);
                }
            }
        }
    }

    let store = app.store(STORE_FILE).ok()?;
    store
        .get(FALLBACK_SECRET_KEY)
        .and_then(|v| v.as_str().map(|s| s.to_string()))
}

pub fn delete_secret_key(app: &AppHandle) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER) {
            let _ = entry.delete_credential();
        }
    }
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    store.delete(FALLBACK_SECRET_KEY);
    store.save().map_err(|e| e.to_string())
}
