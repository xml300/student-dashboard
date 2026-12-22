package com.attendiq.blebeacon

import android.Manifest
import android.app.Activity
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.view.WindowManager
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class StartBeaconRequest {
    lateinit var serverName: String
    lateinit var discoveryServiceUuid: String
    lateinit var deviceServiceUuid: String
    lateinit var tokenCharacteristicUuid: String
    lateinit var secretKey: String
    var keepScreenAwake: Boolean = false
}

@TauriPlugin
class BleBeaconPlugin(private val activity: Activity) : Plugin(activity) {

    private fun requiredPermissions(): Array<String> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            arrayOf(
                Manifest.permission.BLUETOOTH_ADVERTISE,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.POST_NOTIFICATIONS
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            arrayOf(
                Manifest.permission.BLUETOOTH_ADVERTISE,
                Manifest.permission.BLUETOOTH_CONNECT
            )
        } else {
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        }
    }

    private fun hasAllPermissions(): Boolean {
        return requiredPermissions().all { perm ->
            ContextCompat.checkSelfPermission(activity, perm) == PackageManager.PERMISSION_GRANTED
        }
    }

    @Command
    fun checkCapabilities(invoke: Invoke) {
        val bm = activity.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        val adapter = bm?.adapter
        val enabled = adapter?.isEnabled == true
        val peripheral = enabled && adapter?.isMultipleAdvertisementSupported == true
        val permsGranted = hasAllPermissions()

        if (!permsGranted) {
            ActivityCompat.requestPermissions(activity, requiredPermissions(), 4108)
        }

        val detail = when {
            adapter == null -> "Device does not have a Bluetooth adapter."
            !enabled -> "Bluetooth is currently turned off. Please enable Bluetooth."
            !peripheral -> "This Android device does not support BLE Peripheral advertising."
            !permsGranted -> "Bluetooth advertising permissions requested; please allow and retry."
            else -> "Android BLE Peripheral ready (Foreground Service supported)."
        }

        val result = JSObject().apply {
            put("bluetoothAvailable", enabled)
            put("peripheralRoleSupported", peripheral)
            put("permissionsGranted", permsGranted)
            put("detail", detail)
        }
        invoke.resolve(result)
    }

    @Command
    fun startBeacon(invoke: Invoke) {
        if (!hasAllPermissions()) {
            ActivityCompat.requestPermissions(activity, requiredPermissions(), 4108)
            invoke.reject("Bluetooth permissions not granted yet. Please allow them and try again.")
            return
        }

        val args = invoke.parseArgs(StartBeaconRequest::class.java)
        val intent = Intent(activity, BeaconForegroundService::class.java).apply {
            action = BeaconForegroundService.ACTION_START
            putExtra(BeaconForegroundService.EXTRA_SERVER_NAME, args.serverName)
            putExtra(BeaconForegroundService.EXTRA_DISCOVERY_UUID, args.discoveryServiceUuid)
            putExtra(BeaconForegroundService.EXTRA_DEVICE_UUID, args.deviceServiceUuid)
            putExtra(BeaconForegroundService.EXTRA_CHAR_UUID, args.tokenCharacteristicUuid)
            putExtra(BeaconForegroundService.EXTRA_SECRET_KEY, args.secretKey)
        }

        ContextCompat.startForegroundService(activity, intent)

        activity.runOnUiThread {
            if (args.keepScreenAwake) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }

        invoke.resolve(JSObject().apply { put("started", true) })
    }

    @Command
    fun stopBeacon(invoke: Invoke) {
        val intent = Intent(activity, BeaconForegroundService::class.java).apply {
            action = BeaconForegroundService.ACTION_STOP
        }
        activity.startService(intent)

        activity.runOnUiThread {
            activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        invoke.resolve(JSObject().apply { put("stopped", true) })
    }
}
