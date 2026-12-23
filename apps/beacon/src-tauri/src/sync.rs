use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::ble::BleController;
use crate::state::SharedAppState;
use crate::storage;
use crate::token::{sign_telemetry_request, unix_timestamp_secs, SIGNATURE_HEADER, TIMESTAMP_HEADER};

#[derive(Debug, Deserialize)]
struct ApiEnvelope<T> {
    data: T,
}

#[derive(Debug, Deserialize)]
struct MessagesPayload {
    messages: Vec<String>,
}

#[derive(Debug, Serialize)]
struct ResponsesBody {
    response: Vec<CommandResponseItem>,
}

#[derive(Debug, Serialize)]
struct CommandResponseItem {
    command: String,
    ok: bool,
    message: String,
    timestamp: u64,
}

pub fn spawn_sync_loop(app: AppHandle, state: SharedAppState, ble: BleController) {
    tauri::async_runtime::spawn(async move {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .expect("Failed to construct HTTP client");

        let mut backoff_secs: u64 = 5;

        loop {
            tokio::time::sleep(Duration::from_secs(backoff_secs)).await;

            let (api_base, device_uuid, secret_key) = {
                let guard = state.read().await;
                match (&guard.profile, &guard.secret_key) {
                    (Some(p), Some(s)) if p.connected => (
                        p.api_base_url.trim_end_matches('/').to_string(),
                        p.device_uuid.clone(),
                        s.clone(),
                    ),
                    _ => {
                        backoff_secs = 5;
                        continue;
                    }
                }
            };

            let ts = unix_timestamp_secs();
            let sig = sign_telemetry_request(&device_uuid, ts, &secret_key);
            let url = format!("{api_base}/api/v1/admin/devices/{device_uuid}/messages");

            let resp = client
                .get(&url)
                .header(TIMESTAMP_HEADER, ts.to_string())
                .header(SIGNATURE_HEADER, &sig)
                .send()
                .await;

            match resp {
                Ok(r) if r.status().is_success() => {
                    backoff_secs = 5;
                    let messages = r
                        .json::<ApiEnvelope<MessagesPayload>>()
                        .await
                        .map(|env| env.data.messages)
                        .unwrap_or_default();

                    {
                        let mut guard = state.write().await;
                        guard.last_sync_at = Some(unix_timestamp_secs());
                        guard.last_sync_ok = Some(true);
                    }

                    if !messages.is_empty() {
                        let mut results = Vec::with_capacity(messages.len());
                        for raw in messages {
                            let res = handle_remote_command(&app, &state, &ble, &raw).await;
                            results.push(res);
                        }

                        let post_ts = unix_timestamp_secs();
                        let post_sig = sign_telemetry_request(&device_uuid, post_ts, &secret_key);
                        let resp_url =
                            format!("{api_base}/api/v1/admin/devices/{device_uuid}/responses");

                        let _ = client
                            .post(&resp_url)
                            .header(TIMESTAMP_HEADER, post_ts.to_string())
                            .header(SIGNATURE_HEADER, post_sig)
                            .json(&ResponsesBody { response: results })
                            .send()
                            .await;
                    }

                    let snap = state.read().await.snapshot();
                    let _ = app.emit("beacon:state", snap);
                }
                Ok(r) => {
                    backoff_secs = (backoff_secs * 2).min(60);
                    let mut guard = state.write().await;
                    guard.last_sync_at = Some(unix_timestamp_secs());
                    guard.last_sync_ok = Some(false);
                    guard.push_log(
                        "warn",
                        format!("Backend sync returned HTTP {}", r.status()),
                    );
                    let snap = guard.snapshot();
                    drop(guard);
                    let _ = app.emit("beacon:state", snap);
                }
                Err(e) => {
                    backoff_secs = (backoff_secs * 2).min(60);
                    let mut guard = state.write().await;
                    guard.last_sync_ok = Some(false);
                    guard.push_log("warn", format!("Backend sync unreachable: {e}"));
                    let snap = guard.snapshot();
                    drop(guard);
                    let _ = app.emit("beacon:state", snap);
                }
            }
        }
    });
}

async fn handle_remote_command(
    app: &AppHandle,
    state: &SharedAppState,
    ble: &BleController,
    raw: &str,
) -> CommandResponseItem {
    let mut parts = raw.splitn(2, ':');
    let cmd = parts.next().unwrap_or("").trim();
    let arg = parts.next().unwrap_or("").trim();

    {
        let mut guard = state.write().await;
        guard.push_log("info", format!("Remote command received: {raw}"));
    }

    let (ok, message) = match cmd {
        "ping" => (true, "pong".to_string()),
        "start" => match ble.start_from_state(app, state).await {
            Ok(_) => (true, "Beacon advertising started.".to_string()),
            Err(e) => (false, format!("Failed to start beacon: {e}")),
        },
        "stop" => match ble.stop_from_state(app, state).await {
            Ok(_) => (true, "Beacon advertising stopped.".to_string()),
            Err(e) => (false, format!("Failed to stop beacon: {e}")),
        },
        "restart" => {
            let _ = ble.stop_from_state(app, state).await;
            tokio::time::sleep(Duration::from_secs(1)).await;
            match ble.start_from_state(app, state).await {
                Ok(_) => (true, "Beacon restarted.".to_string()),
                Err(e) => (false, format!("Failed to restart beacon: {e}")),
            }
        }
        "rename" if !arg.is_empty() => {
            let updated = {
                let mut guard = state.write().await;
                if let Some(profile) = guard.profile.as_mut() {
                    profile.server_name = arg.to_string();
                    Some(profile.clone())
                } else {
                    None
                }
            };
            if let Some(profile) = updated {
                let _ = storage::save_profile(app, &profile);
                match ble.rename_from_state(app, state, arg).await {
                    Ok(_) => (true, format!("Renamed beacon to '{arg}'.")),
                    Err(e) => (false, format!("Saved name, but BLE rename failed: {e}")),
                }
            } else {
                (false, "Device not registered.".to_string())
            }
        }
        _ => (false, format!("Unknown or invalid command: '{raw}'")),
    };

    CommandResponseItem {
        command: raw.to_string(),
        ok,
        message,
        timestamp: unix_timestamp_secs(),
    }
}
