# AttendIQ Beacon (`@attendiq/beacon`)

Native BLE GATT Server (Peripheral) app built with **Tauri v2** targeting **Windows** and **Android** (with clean extension points for Linux, macOS, and iOS).

## BLE Protocol Contract

| Constant | Value |
| :--- | :--- |
| Discovery Service UUID (advertised) | `5ef2c791-2ed1-4222-80b1-575224a17970` |
| Device Primary Service UUID | Per-device `DEVICE_UUID` from `POST /api/v1/admin/devices/register` |
| Token Characteristic UUID (`READ`, Plain) | `bfc0c92f-317d-4ba9-976b-cc11ce77b4ca` |
| Token Format | `<base64url(deviceUuid)>.<base64url(unixSec)>.<base64url(hmacSha256)>` |

## One-Time Toolchain Setup

### 1. Rust & Targets
```bash
# Install rustup if not already installed:
# curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Windows target (on Windows, x86_64-pc-windows-msvc is default)
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
```

### 2. Android SDK / NDK / JDK 17
Set environment variables (example for Linux):
```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.1.12297006"
```

### 3. Install Workspace Dependencies
From the repository root:
```bash
npm install
```

## Running & Building

### Desktop (Windows)
```bash
npm run tauri:dev --workspace=@attendiq/beacon
npm run tauri:build --workspace=@attendiq/beacon
```

### Android
Initialize the generated Android Gradle project once, then run or build:
```bash
npm run tauri:android:init --workspace=@attendiq/beacon
npm run tauri:android:dev --workspace=@attendiq/beacon
npm run tauri:android:build --workspace=@attendiq/beacon
```

### Rust Unit Tests (HMAC Token & State Machine)
```bash
cargo test --manifest-path apps/beacon/src-tauri/Cargo.toml
```
