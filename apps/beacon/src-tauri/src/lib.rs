pub mod ble;
pub mod state;
pub mod storage;
pub mod sync;
pub mod token;
pub mod tray;

use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::RwLock;

use crate::ble::{BleCapabilities, BleController};
use crate::state::{
    AppStateInner, BeaconLifecycleState, BeaconMode, BeaconProfile, BeaconSnapshot, SharedAppState,
};
use crate::token::{
    sign_telemetry_request, unix_timestamp_secs, SIGNATURE_HEADER, TIMESTAMP_HEADER,
};

struct ManagedApp {
    state: SharedAppState,
    ble: BleController,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RegisterArgs {
    api_base_url: String,
    username: String,
    server_name: String,
    mode: BeaconMode,
    auto_start_advertising: bool,
}

#[derive(Debug, Deserialize)]
struct ApiEnvelope<T> {
    data: T,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RegisterApiResponse {
    device_id: i64,
    device_uuid: String,
    secret_key: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateSettingsArgs {
    mode: BeaconMode,
    auto_start_advertising: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ActiveSessionInfo {
    id: i64,
    course_code: String,
    course_name: String,
    started_at: String,
    duration: i64,
    status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ActiveSessionSummary {
    attendees: i64,
    total_students: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SessionStudentRow {
    record_id: i64,
    student_id: i64,
    username: String,
    matric_no: String,
    attended: bool,
    recorded_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ActiveSessionPayload {
    session: Option<ActiveSessionInfo>,
    summary: ActiveSessionSummary,
    students: Vec<SessionStudentRow>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct OverrideAttendanceArgs {
    session_id: i64,
    student_id: i64,
    attended: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct OverrideAttendanceResult {
    session_id: i64,
    student_id: i64,
    attended: bool,
    recorded_at: Option<String>,
}

#[tauri::command]
async fn get_snapshot(managed: State<'_, ManagedApp>) -> Result<BeaconSnapshot, String> {
    let guard = managed.state.read().await;
    Ok(guard.snapshot())
}

#[tauri::command]
async fn check_capabilities(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
) -> Result<BleCapabilities, String> {
    let caps = managed.ble.check_capabilities(&app).await;
    let mut guard = managed.state.write().await;
    guard.capabilities = caps.clone();
    let snap = guard.snapshot();
    drop(guard);
    let _ = app.emit("beacon:state", snap);
    Ok(caps)
}

#[tauri::command]
async fn register_device(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
    args: RegisterArgs,
) -> Result<BeaconSnapshot, String> {
    let api_base = args.api_base_url.trim().trim_end_matches('/').to_string();
    let username = args.username.trim().to_string();
    let server_name = args.server_name.trim().to_string();
    if api_base.is_empty() || username.is_empty() || server_name.is_empty() {
        return Err("API URL, lecturer username, and beacon name are required.".to_string());
    }

    let device_type = if cfg!(target_os = "android") || cfg!(target_os = "ios") {
        "Phone"
    } else {
        "Laptop"
    };

    let client = reqwest::Client::new();
    let url = format!("{api_base}/api/v1/admin/devices/register");
    let response = client
        .post(&url)
        .json(&serde_json::json!({
            "username": username,
            "deviceType": device_type,
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to reach AttendIQ server: {e}"))?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        return Err(format!("Registration failed (HTTP {status}): {body}"));
    }

    let envelope = response
        .json::<ApiEnvelope<RegisterApiResponse>>()
        .await
        .map_err(|e| format!("Invalid registration response from server: {e}"))?;

    let profile = BeaconProfile {
        api_base_url: api_base,
        username,
        device_id: envelope.data.device_id,
        device_uuid: envelope.data.device_uuid,
        server_name,
        device_type: device_type.to_string(),
        mode: args.mode,
        auto_start_advertising: args.auto_start_advertising,
    };

    storage::save_profile(&app, &profile)?;
    storage::save_secret_key(&app, &envelope.data.secret_key)?;

    {
        let mut guard = managed.state.write().await;
        guard.profile = Some(profile.clone());
        guard.secret_key = Some(envelope.data.secret_key);
        guard.state = BeaconLifecycleState::Idle;
        guard.last_error = None;
        guard.push_log(
            "info",
            format!(
                "Registered beacon '{}' with UUID {}",
                profile.server_name, profile.device_uuid
            ),
        );
    }

    if profile.auto_start_advertising {
        let _ = managed.ble.start_from_state(&app, &managed.state).await;
    }

    let snap = managed.state.read().await.snapshot();
    let _ = app.emit("beacon:state", snap.clone());
    Ok(snap)
}

#[tauri::command]
async fn unregister_device(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
) -> Result<BeaconSnapshot, String> {
    let _ = managed.ble.stop_from_state(&app, &managed.state).await;
    storage::clear_profile(&app)?;

    let mut guard = managed.state.write().await;
    guard.profile = None;
    guard.secret_key = None;
    guard.state = BeaconLifecycleState::Unregistered;
    guard.read_count = 0;
    guard.last_error = None;
    guard.push_log("info", "Device unregistered and local credentials cleared.");
    let snap = guard.snapshot();
    drop(guard);
    let _ = app.emit("beacon:state", snap.clone());
    Ok(snap)
}

#[tauri::command]
async fn start_beacon(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
) -> Result<BeaconSnapshot, String> {
    managed.ble.start_from_state(&app, &managed.state).await?;
    Ok(managed.state.read().await.snapshot())
}

#[tauri::command]
async fn stop_beacon(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
) -> Result<BeaconSnapshot, String> {
    managed.ble.stop_from_state(&app, &managed.state).await?;
    Ok(managed.state.read().await.snapshot())
}

#[tauri::command]
async fn rename_beacon(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
    new_name: String,
) -> Result<BeaconSnapshot, String> {
    let trimmed = new_name.trim().to_string();
    if trimmed.is_empty() {
        return Err("Beacon name cannot be empty.".to_string());
    }

    let updated = {
        let mut guard = managed.state.write().await;
        let profile = guard
            .profile
            .as_mut()
            .ok_or_else(|| "Device is not registered.".to_string())?;
        profile.server_name = trimmed.clone();
        profile.clone()
    };
    storage::save_profile(&app, &updated)?;
    managed
        .ble
        .rename_from_state(&app, &managed.state, &trimmed)
        .await?;
    Ok(managed.state.read().await.snapshot())
}

#[tauri::command]
async fn update_settings(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
    args: UpdateSettingsArgs,
) -> Result<BeaconSnapshot, String> {
    let updated = {
        let mut guard = managed.state.write().await;
        let cloned = {
            let profile = guard
                .profile
                .as_mut()
                .ok_or_else(|| "Device is not registered.".to_string())?;
            profile.mode = args.mode;
            profile.auto_start_advertising = args.auto_start_advertising;
            profile.clone()
        };
        guard.push_log(
            "info",
            format!(
                "Updated settings: mode={:?}, autoStart={}",
                args.mode, args.auto_start_advertising
            ),
        );
        cloned
    };
    storage::save_profile(&app, &updated)?;
    let snap = managed.state.read().await.snapshot();
    let _ = app.emit("beacon:state", snap.clone());
    Ok(snap)
}

#[tauri::command]
async fn get_active_session(
    managed: State<'_, ManagedApp>,
) -> Result<ActiveSessionPayload, String> {
    let (api_base, device_uuid, secret_key) = {
        let guard = managed.state.read().await;
        match (&guard.profile, &guard.secret_key) {
            (Some(p), Some(s)) => (
                p.api_base_url.trim_end_matches('/').to_string(),
                p.device_uuid.clone(),
                s.clone(),
            ),
            _ => return Err("Device is not registered.".to_string()),
        }
    };

    let ts = unix_timestamp_secs();
    let sig = sign_telemetry_request(&device_uuid, ts, &secret_key);
    let url = format!("{api_base}/api/v1/admin/devices/{device_uuid}/active-session");

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let resp = client
        .get(&url)
        .header(TIMESTAMP_HEADER, ts.to_string())
        .header(SIGNATURE_HEADER, sig)
        .send()
        .await
        .map_err(|e| format!("Failed to reach server: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("Failed to load session (HTTP {status}): {body}"));
    }

    let envelope = resp
        .json::<ApiEnvelope<ActiveSessionPayload>>()
        .await
        .map_err(|e| format!("Invalid session response: {e}"))?;

    Ok(envelope.data)
}

#[tauri::command]
async fn override_attendance(
    app: AppHandle,
    managed: State<'_, ManagedApp>,
    args: OverrideAttendanceArgs,
) -> Result<OverrideAttendanceResult, String> {
    let (api_base, device_uuid, secret_key) = {
        let guard = managed.state.read().await;
        match (&guard.profile, &guard.secret_key) {
            (Some(p), Some(s)) => (
                p.api_base_url.trim_end_matches('/').to_string(),
                p.device_uuid.clone(),
                s.clone(),
            ),
            _ => return Err("Device is not registered.".to_string()),
        }
    };

    let ts = unix_timestamp_secs();
    let sig = sign_telemetry_request(&device_uuid, ts, &secret_key);
    let url = format!(
        "{api_base}/api/v1/admin/devices/{device_uuid}/sessions/{}/attendance",
        args.session_id
    );

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let resp = client
        .patch(&url)
        .header(TIMESTAMP_HEADER, ts.to_string())
        .header(SIGNATURE_HEADER, sig)
        .json(&serde_json::json!({
            "studentId": args.student_id,
            "attended": args.attended,
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to reach server: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("Override failed (HTTP {status}): {body}"));
    }

    let envelope = resp
        .json::<ApiEnvelope<OverrideAttendanceResult>>()
        .await
        .map_err(|e| format!("Invalid override response: {e}"))?;

    {
        let mut guard = managed.state.write().await;
        guard.push_log(
            "info",
            format!(
                "Manual override: student #{} marked {} (session #{})",
                args.student_id,
                if args.attended { "present" } else { "absent" },
                args.session_id
            ),
        );
        let snap = guard.snapshot();
        drop(guard);
        let _ = app.emit("beacon:state", snap);
    }

    Ok(envelope.data)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shared_state: SharedAppState = Arc::new(RwLock::new(AppStateInner::default()));
    let ble_controller = BleController::new();

    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_ble_beacon::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ));
    }

    builder
        .manage(ManagedApp {
            state: shared_state.clone(),
            ble: ble_controller.clone(),
        })
        .setup(move |app| {
            let handle = app.handle().clone();
            let state_clone = shared_state.clone();
            let ble_clone = ble_controller.clone();

            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            {
                let _ = tray::setup_tray(&handle, state_clone.clone(), ble_clone.clone());

                // Minimize to tray on close when running in classroom mode
                if let Some(window) = app.get_webview_window("main") {
                    let state_for_close = state_clone.clone();
                    let win_clone = window.clone();
                    window.on_window_event(move |event| {
                        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                            let is_classroom = state_for_close
                                .try_read()
                                .ok()
                                .and_then(|g| g.profile.as_ref().map(|p| p.mode == BeaconMode::Classroom))
                                .unwrap_or(false);
                            if is_classroom {
                                api.prevent_close();
                                let _ = win_clone.hide();
                            }
                        }
                    });
                }
            }

            tauri::async_runtime::spawn(async move {
                let caps = ble_clone.check_capabilities(&handle).await;
                let saved_profile = storage::load_profile(&handle);
                let saved_secret = storage::load_secret_key(&handle);

                let should_auto_start = {
                    let mut guard = state_clone.write().await;
                    guard.capabilities = caps;
                    if let (Some(profile), Some(secret)) = (saved_profile, saved_secret) {
                        let auto = profile.auto_start_advertising;
                        guard.profile = Some(profile);
                        guard.secret_key = Some(secret);
                        guard.state = BeaconLifecycleState::Idle;
                        guard.push_log("info", "Loaded saved beacon configuration.");
                        auto
                    } else {
                        guard.state = BeaconLifecycleState::Unregistered;
                        false
                    }
                };

                if should_auto_start {
                    let _ = ble_clone.start_from_state(&handle, &state_clone).await;
                }

                let snap = state_clone.read().await.snapshot();
                let _ = handle.emit("beacon:state", snap);

                sync::spawn_sync_loop(handle, state_clone, ble_clone);
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_snapshot,
            check_capabilities,
            register_device,
            unregister_device,
            start_beacon,
            stop_beacon,
            rename_beacon,
            update_settings,
            get_active_session,
            override_attendance,
        ])
        .run(tauri::generate_context!())
        .expect("error while running AttendIQ Beacon");
}
