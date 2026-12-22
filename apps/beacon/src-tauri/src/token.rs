use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::time::{SystemTime, UNIX_EPOCH};

type HmacSha256 = Hmac<Sha256>;

pub const DISCOVERY_SERVICE_UUID: &str = "5ef2c791-2ed1-4222-80b1-575224a17970";
pub const TOKEN_CHARACTERISTIC_UUID: &str = "bfc0c92f-317d-4ba9-976b-cc11ce77b4ca";
pub const SIGNATURE_HEADER: &str = "x-device-signature";
pub const TIMESTAMP_HEADER: &str = "x-device-timestamp";

pub fn unix_timestamp_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn hmac_sha256_b64url(value: &str, secret_key: &str) -> String {
    let mut mac = HmacSha256::new_from_slice(secret_key.as_bytes())
        .expect("HMAC accepts keys of any length");
    mac.update(value.as_bytes());
    let digest = mac.finalize().into_bytes();
    URL_SAFE_NO_PAD.encode(digest)
}

/// Generates a time-sensitive HMAC-SHA256 BLE beacon token matching
/// `apps/api/src/lib/beaconCrypto.ts`:
/// `<base64url(deviceUuid)>.<base64url(unixSeconds)>.<base64url(hmacSha256)>`
pub fn generate_beacon_token(device_uuid: &str, secret_key: &str, timestamp_sec: u64) -> String {
    let payload = URL_SAFE_NO_PAD.encode(device_uuid.as_bytes());
    let ts = URL_SAFE_NO_PAD.encode(timestamp_sec.to_string().as_bytes());
    let unsigned = format!("{payload}.{ts}");
    let signature = hmac_sha256_b64url(&unsigned, secret_key);
    format!("{unsigned}.{signature}")
}

/// Signs telemetry requests (`GET /:uuid/messages`, `POST /:uuid/responses`).
pub fn sign_telemetry_request(device_uuid: &str, timestamp_sec: u64, secret_key: &str) -> String {
    let message = format!("{device_uuid}.{timestamp_sec}");
    hmac_sha256_b64url(&message, secret_key)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generates_deterministic_token_format() {
        let token = generate_beacon_token(
            "3b9c855e-e529-49c7-bd95-9573b7b580a3",
            "test-secret-key",
            1700000000,
        );
        let parts: Vec<&str> = token.split('.').collect();
        assert_eq!(parts.len(), 3);
        let decoded_uuid =
            String::from_utf8(URL_SAFE_NO_PAD.decode(parts[0]).unwrap()).unwrap();
        let decoded_ts =
            String::from_utf8(URL_SAFE_NO_PAD.decode(parts[1]).unwrap()).unwrap();
        assert_eq!(decoded_uuid, "3b9c855e-e529-49c7-bd95-9573b7b580a3");
        assert_eq!(decoded_ts, "1700000000");
        assert_eq!(
            token,
            "M2I5Yzg1NWUtZTUyOS00OWM3LWJkOTUtOTU3M2I3YjU4MGEz.MTcwMDAwMDAwMA.W2wPapO-45IT0mNlC2_eR7ffEmSXMqAtUVl08Cb4_Ro"
        );
        assert_eq!(token.len(), 107);
    }

    #[test]
    fn telemetry_signature_is_url_safe() {
        let sig = sign_telemetry_request("dev-123", 1700000000, "secret-abc");
        assert_eq!(sig.len(), 43); // 32 bytes base64url without padding
        assert!(!sig.contains('='));
    }
}
