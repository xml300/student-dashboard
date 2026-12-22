use std::str::FromStr;
use tauri::{AppHandle, Emitter};
use windows::core::{GUID, HSTRING};
use windows::Devices::Bluetooth::BluetoothAdapter;
use windows::Devices::Bluetooth::GenericAttributeProfile::{
    GattCharacteristicProperties, GattLocalCharacteristicParameters, GattProtectionLevel,
    GattReadRequestedEventArgs, GattServiceProvider, GattServiceProviderAdvertisingParameters,
};
use windows::Foundation::TypedEventHandler;
use windows::Storage::Streams::DataWriter;

use crate::ble::{BleCapabilities, BleStartConfig};
use crate::state::SharedAppState;
use crate::token::{generate_beacon_token, unix_timestamp_secs};

pub struct WindowsBleBackend {
    discovery_provider: Option<GattServiceProvider>,
    device_provider: Option<GattServiceProvider>,
}

// WinRT GattServiceProvider is accessed exclusively behind a Tokio Mutex.
unsafe impl Send for WindowsBleBackend {}

fn parse_guid(uuid_str: &str) -> Result<GUID, String> {
    let parsed = uuid::Uuid::from_str(uuid_str.trim())
        .map_err(|e| format!("Invalid UUID '{uuid_str}': {e}"))?;
    Ok(GUID::from_u128(parsed.as_u128()))
}

impl WindowsBleBackend {
    pub fn new() -> Self {
        Self {
            discovery_provider: None,
            device_provider: None,
        }
    }

    pub async fn check_capabilities(&self, _app: &AppHandle) -> BleCapabilities {
        let check = || -> windows::core::Result<BleCapabilities> {
            let adapter = BluetoothAdapter::GetDefaultAsync()?.get()?;
            let le = adapter.IsLowEnergySupported()?;
            let peripheral = adapter.IsPeripheralRoleSupported()?;
            let detail = if !le {
                "Bluetooth Low Energy is not supported by this adapter.".to_string()
            } else if !peripheral {
                "Bluetooth adapter does not support BLE Peripheral (GATT Server) role.".to_string()
            } else {
                "Windows BLE Peripheral role supported and ready.".to_string()
            };
            Ok(BleCapabilities {
                platform: "windows".to_string(),
                bluetooth_available: le,
                peripheral_role_supported: peripheral,
                permissions_granted: true,
                detail,
            })
        };

        match check() {
            Ok(caps) => caps,
            Err(e) => BleCapabilities {
                platform: "windows".to_string(),
                bluetooth_available: false,
                peripheral_role_supported: false,
                permissions_granted: true,
                detail: format!("No active Bluetooth adapter found: {e}"),
            },
        }
    }

    pub async fn start(
        &mut self,
        app: AppHandle,
        state: SharedAppState,
        config: BleStartConfig,
    ) -> Result<(), String> {
        let _ = self.stop(&app).await;

        let caps = self.check_capabilities(&app).await;
        if !caps.bluetooth_available || !caps.peripheral_role_supported {
            return Err(caps.detail);
        }

        let discovery_guid = parse_guid(&config.discovery_service_uuid)?;
        let device_guid = parse_guid(&config.device_service_uuid)?;
        let char_guid = parse_guid(&config.token_characteristic_uuid)?;

        // 1. Primary device service carrying the signed-token characteristic
        let device_result = GattServiceProvider::CreateAsync(device_guid)
            .map_err(|e| format!("WinRT CreateAsync(device) failed: {e}"))?
            .get()
            .map_err(|e| format!("WinRT CreateAsync(device).get() failed: {e}"))?;
        let device_provider = device_result
            .ServiceProvider()
            .map_err(|e| format!("Failed to get device ServiceProvider: {e}"))?;
        let service = device_provider
            .Service()
            .map_err(|e| format!("Failed to get GattLocalService: {e}"))?;

        let char_params = GattLocalCharacteristicParameters::new()
            .map_err(|e| format!("Failed to allocate characteristic params: {e}"))?;
        char_params
            .SetCharacteristicProperties(GattCharacteristicProperties::Read)
            .map_err(|e| format!("SetCharacteristicProperties failed: {e}"))?;
        char_params
            .SetReadProtectionLevel(GattProtectionLevel::Plain)
            .map_err(|e| format!("SetReadProtectionLevel failed: {e}"))?;
        char_params
            .SetUserDescription(&HSTRING::from("AttendIQ Signed Beacon Token"))
            .map_err(|e| format!("SetUserDescription failed: {e}"))?;

        let char_result = service
            .CreateCharacteristicAsync(char_guid, &char_params)
            .map_err(|e| format!("CreateCharacteristicAsync failed: {e}"))?
            .get()
            .map_err(|e| format!("CreateCharacteristicAsync.get() failed: {e}"))?;
        let characteristic = char_result
            .Characteristic()
            .map_err(|e| format!("Failed to extract GattLocalCharacteristic: {e}"))?;

        let device_uuid_for_cb = config.device_service_uuid.clone();
        let secret_for_cb = config.secret_key.clone();
        let app_for_cb = app.clone();
        let state_for_cb = state.clone();

        characteristic
            .ReadRequested(&TypedEventHandler::new(
                move |_sender, args: &Option<GattReadRequestedEventArgs>| {
                    if let Some(args) = args {
                        let deferral = args.GetDeferral()?;
                        if let Ok(request) = args.GetRequestAsync()?.get() {
                            let offset = request.Offset()? as usize;
                            let token = generate_beacon_token(
                                &device_uuid_for_cb,
                                &secret_for_cb,
                                unix_timestamp_secs(),
                            );
                            let bytes = token.as_bytes();
                            let slice = if offset < bytes.len() {
                                &bytes[offset..]
                            } else {
                                &[]
                            };

                            let writer = DataWriter::new()?;
                            writer.WriteBytes(slice)?;
                            let buffer = writer.DetachBuffer()?;
                            request.RespondWithValue(&buffer)?;

                            if offset == 0 {
                                let app_clone = app_for_cb.clone();
                                let state_clone = state_for_cb.clone();
                                tauri::async_runtime::spawn(async move {
                                    let mut guard = state_clone.write().await;
                                    guard.read_count += 1;
                                    let count = guard.read_count;
                                    guard.push_log(
                                        "info",
                                        format!("Served signed beacon token (read #{count})"),
                                    );
                                    let snap = guard.snapshot();
                                    drop(guard);
                                    let _ = app_clone.emit("beacon:state", snap);
                                });
                            }
                        }
                        deferral.Complete()?;
                    }
                    Ok(())
                },
            ))
            .map_err(|e| format!("Failed to register ReadRequested handler: {e}"))?;

        // 2. Shared discovery service advertised so Web Bluetooth filters match AttendIQ beacons
        let discovery_result = GattServiceProvider::CreateAsync(discovery_guid)
            .map_err(|e| format!("WinRT CreateAsync(discovery) failed: {e}"))?
            .get()
            .map_err(|e| format!("WinRT CreateAsync(discovery).get() failed: {e}"))?;
        let discovery_provider = discovery_result
            .ServiceProvider()
            .map_err(|e| format!("Failed to get discovery ServiceProvider: {e}"))?;

        let adv_params = GattServiceProviderAdvertisingParameters::new()
            .map_err(|e| format!("Failed to allocate advertising params: {e}"))?;
        adv_params
            .SetIsDiscoverable(true)
            .map_err(|e| format!("SetIsDiscoverable failed: {e}"))?;
        adv_params
            .SetIsConnectable(true)
            .map_err(|e| format!("SetIsConnectable failed: {e}"))?;

        device_provider
            .StartAdvertisingWithParameters(&adv_params)
            .map_err(|e| format!("Failed to start device GATT service advertising: {e}"))?;
        discovery_provider
            .StartAdvertisingWithParameters(&adv_params)
            .map_err(|e| format!("Failed to start discovery GATT service advertising: {e}"))?;

        self.device_provider = Some(device_provider);
        self.discovery_provider = Some(discovery_provider);
        Ok(())
    }

    pub async fn stop(&mut self, _app: &AppHandle) -> Result<(), String> {
        if let Some(provider) = self.discovery_provider.take() {
            let _ = provider.StopAdvertising();
        }
        if let Some(provider) = self.device_provider.take() {
            let _ = provider.StopAdvertising();
        }
        Ok(())
    }
}
