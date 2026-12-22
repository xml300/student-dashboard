use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime,
};

pub use models::{PluginCapabilities, StartBeaconArgs};

#[cfg(desktop)]
mod desktop;
#[cfg(mobile)]
mod mobile;

mod models;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[cfg(mobile)]
    #[error(transparent)]
    PluginInvoke(#[from] tauri::plugin::mobile::PluginInvokeError),
    #[error("{0}")]
    Message(String),
}

pub type Result<T> = std::result::Result<T, Error>;

#[cfg(desktop)]
use desktop::BleBeacon;
#[cfg(mobile)]
use mobile::BleBeacon;

pub trait BleBeaconExt<R: Runtime> {
    fn ble_beacon(&self) -> &BleBeacon<R>;
}

impl<R: Runtime, T: Manager<R>> BleBeaconExt<R> for T {
    fn ble_beacon(&self) -> &BleBeacon<R> {
        self.state::<BleBeacon<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ble-beacon")
        .setup(|app, api| {
            #[cfg(mobile)]
            let beacon = mobile::init(app, api)?;
            #[cfg(desktop)]
            let beacon = desktop::init(app, api)?;
            app.manage(beacon);
            Ok(())
        })
        .build()
}
