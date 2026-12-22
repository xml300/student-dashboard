#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager,
};

#[cfg(not(any(target_os = "android", target_os = "ios")))]
use crate::ble::BleController;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use crate::state::SharedAppState;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub fn setup_tray(
    app: &AppHandle,
    state: SharedAppState,
    ble: BleController,
) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "Open AttendIQ Beacon", true, None::<&str>)?;
    let start_item = MenuItem::with_id(app, "start", "Start Advertising", true, None::<&str>)?;
    let stop_item = MenuItem::with_id(app, "stop", "Stop Advertising", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&open_item, &start_item, &stop_item, &quit_item])?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("AttendIQ BLE Beacon")
        .on_menu_event(move |app, event| {
            let state = state.clone();
            let ble = ble.clone();
            match event.id.as_ref() {
                "open" => {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                "start" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        let _ = ble.start_from_state(&app_handle, &state).await;
                    });
                }
                "stop" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        let _ = ble.stop_from_state(&app_handle, &state).await;
                    });
                }
                "quit" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        let _ = ble.stop_from_state(&app_handle, &state).await;
                        app_handle.exit(0);
                    });
                }
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}
