use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::ble::BleCapabilities;
use crate::token::unix_timestamp_secs;

const MAX_LOG_ENTRIES: usize = 200;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BeaconMode {
    Personal,
    Classroom,
}

impl Default for BeaconMode {
    fn default() -> Self {
        Self::Personal
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BeaconLifecycleState {
    Unregistered,
    Disconnected,
    Idle,
    Starting,
    Advertising,
    Error,
}

fn default_connected() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeaconProfile {
    pub api_base_url: String,
    pub username: String,
    #[serde(default)]
    pub device_id: i64,
    pub device_uuid: String,
    pub server_name: String,
    pub device_type: String,
    pub mode: BeaconMode,
    pub auto_start_advertising: bool,
    #[serde(default = "default_connected")]
    pub connected: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeaconLogEntry {
    pub timestamp: u64,
    pub level: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeaconSnapshot {
    pub state: BeaconLifecycleState,
    pub profile: Option<BeaconProfile>,
    pub capabilities: BleCapabilities,
    pub read_count: u64,
    pub last_sync_at: Option<u64>,
    pub last_sync_ok: Option<bool>,
    pub last_error: Option<String>,
    pub logs: Vec<BeaconLogEntry>,
}

pub struct AppStateInner {
    pub state: BeaconLifecycleState,
    pub profile: Option<BeaconProfile>,
    pub secret_key: Option<String>,
    pub capabilities: BleCapabilities,
    pub read_count: u64,
    pub last_sync_at: Option<u64>,
    pub last_sync_ok: Option<bool>,
    pub last_error: Option<String>,
    pub logs: VecDeque<BeaconLogEntry>,
}

impl Default for AppStateInner {
    fn default() -> Self {
        Self {
            state: BeaconLifecycleState::Unregistered,
            profile: None,
            secret_key: None,
            capabilities: BleCapabilities::default(),
            read_count: 0,
            last_sync_at: None,
            last_sync_ok: None,
            last_error: None,
            logs: VecDeque::with_capacity(MAX_LOG_ENTRIES),
        }
    }
}

impl AppStateInner {
    pub fn push_log(&mut self, level: &str, message: impl Into<String>) {
        if self.logs.len() >= MAX_LOG_ENTRIES {
            self.logs.pop_front();
        }
        self.logs.push_back(BeaconLogEntry {
            timestamp: unix_timestamp_secs(),
            level: level.to_string(),
            message: message.into(),
        });
    }

    pub fn snapshot(&self) -> BeaconSnapshot {
        BeaconSnapshot {
            state: self.state,
            profile: self.profile.clone(),
            capabilities: self.capabilities.clone(),
            read_count: self.read_count,
            last_sync_at: self.last_sync_at,
            last_sync_ok: self.last_sync_ok,
            last_error: self.last_error.clone(),
            logs: self.logs.iter().cloned().collect(),
        }
    }
}

pub type SharedAppState = Arc<RwLock<AppStateInner>>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn log_ring_buffer_caps_at_max() {
        let mut inner = AppStateInner::default();
        for i in 0..250 {
            inner.push_log("info", format!("entry {i}"));
        }
        assert_eq!(inner.logs.len(), MAX_LOG_ENTRIES);
        assert_eq!(inner.logs.front().unwrap().message, "entry 50");
        assert_eq!(inner.logs.back().unwrap().message, "entry 249");
    }
}
