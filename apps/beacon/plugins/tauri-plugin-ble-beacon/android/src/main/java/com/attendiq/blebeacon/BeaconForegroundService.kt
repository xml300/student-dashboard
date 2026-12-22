package com.attendiq.blebeacon

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.BluetoothLeAdvertiser
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.ParcelUuid
import androidx.core.app.NotificationCompat
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

class BeaconForegroundService : Service() {

    companion object {
        const val CHANNEL_ID = "attendiq_beacon_channel"
        const val NOTIFICATION_ID = 4107

        const val ACTION_START = "com.attendiq.blebeacon.ACTION_START"
        const val ACTION_STOP = "com.attendiq.blebeacon.ACTION_STOP"

        const val EXTRA_SERVER_NAME = "server_name"
        const val EXTRA_DISCOVERY_UUID = "discovery_uuid"
        const val EXTRA_DEVICE_UUID = "device_uuid"
        const val EXTRA_CHAR_UUID = "char_uuid"
        const val EXTRA_SECRET_KEY = "secret_key"
    }

    private var gattServer: BluetoothGattServer? = null
    private var advertiser: BluetoothLeAdvertiser? = null
    private var activeDeviceUuid: String = ""
    private var activeCharUuid: UUID? = null
    private var activeSecretKey: String = ""

    // Cache token per client address during multi-packet BLE long reads (offset > 0)
    private val inFlightTokens = ConcurrentHashMap<String, ByteArray>()

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
            // Advertising active
        }

        override fun onStartFailure(errorCode: Int) {
            stopBeaconInternal()
            stopSelf()
        }
    }

    private val gattCallback = object : BluetoothGattServerCallback() {
        @SuppressLint("MissingPermission")
        override fun onCharacteristicReadRequest(
            device: BluetoothDevice,
            requestId: Int,
            offset: Int,
            characteristic: BluetoothGattCharacteristic
        ) {
            if (characteristic.uuid != activeCharUuid) {
                gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_FAILURE, offset, null)
                return
            }

            val fullBytes = if (offset == 0 || !inFlightTokens.containsKey(device.address)) {
                val token = BeaconToken.generate(activeDeviceUuid, activeSecretKey)
                val bytes = token.toByteArray(StandardCharsets.UTF_8)
                inFlightTokens[device.address] = bytes
                bytes
            } else {
                inFlightTokens[device.address] ?: ByteArray(0)
            }

            if (offset >= fullBytes.size) {
                gattServer?.sendResponse(
                    device,
                    requestId,
                    BluetoothGatt.GATT_SUCCESS,
                    offset,
                    ByteArray(0)
                )
                inFlightTokens.remove(device.address)
                return
            }

            val slice = fullBytes.copyOfRange(offset, fullBytes.size)
            gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, slice)
        }

        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
            if (newState == android.bluetooth.BluetoothProfile.STATE_DISCONNECTED) {
                inFlightTokens.remove(device.address)
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopBeaconInternal()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_START -> {
                val serverName = intent.getStringExtra(EXTRA_SERVER_NAME) ?: "AttendIQ"
                val discoveryUuid = intent.getStringExtra(EXTRA_DISCOVERY_UUID) ?: return START_NOT_STICKY
                val deviceUuid = intent.getStringExtra(EXTRA_DEVICE_UUID) ?: return START_NOT_STICKY
                val charUuid = intent.getStringExtra(EXTRA_CHAR_UUID) ?: return START_NOT_STICKY
                val secretKey = intent.getStringExtra(EXTRA_SECRET_KEY) ?: return START_NOT_STICKY

                ensureNotificationChannel()
                val notification = buildNotification(serverName)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(
                        NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
                    )
                } else {
                    startForeground(NOTIFICATION_ID, notification)
                }

                startBeaconInternal(serverName, discoveryUuid, deviceUuid, charUuid, secretKey)
                return START_STICKY
            }
        }
        return START_NOT_STICKY
    }

    @SuppressLint("MissingPermission")
    private fun startBeaconInternal(
        serverName: String,
        discoveryUuidStr: String,
        deviceUuidStr: String,
        charUuidStr: String,
        secretKey: String
    ) {
        stopBeaconInternal()

        val bluetoothManager = getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
        val adapter = bluetoothManager.adapter ?: return
        val leAdvertiser = adapter.bluetoothLeAdvertiser ?: return

        activeDeviceUuid = deviceUuidStr
        activeCharUuid = UUID.fromString(charUuidStr)
        activeSecretKey = secretKey

        // Set local adapter name (appears in ScanResponse)
        try {
            adapter.name = serverName.take(20)
        } catch (_: SecurityException) {
            // Some OEM builds restrict adapter.name; ScanResponse still advertises the service UUID.
        }

        val server = bluetoothManager.openGattServer(this, gattCallback) ?: return
        val deviceService = BluetoothGattService(
            UUID.fromString(deviceUuidStr),
            BluetoothGattService.SERVICE_TYPE_PRIMARY
        )
        val tokenCharacteristic = BluetoothGattCharacteristic(
            activeCharUuid,
            BluetoothGattCharacteristic.PROPERTY_READ,
            BluetoothGattCharacteristic.PERMISSION_READ
        )
        deviceService.addCharacteristic(tokenCharacteristic)
        server.addService(deviceService)

        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
            .setConnectable(true)
            .setTimeout(0)
            .build()

        // Primary advertisement carries the shared Discovery UUID (fits 31-byte legacy BLE limit)
        val advertiseData = AdvertiseData.Builder()
            .setIncludeDeviceName(false)
            .addServiceUuid(ParcelUuid(UUID.fromString(discoveryUuidStr)))
            .build()

        // Scan response carries the device display name
        val scanResponse = AdvertiseData.Builder()
            .setIncludeDeviceName(true)
            .build()

        leAdvertiser.startAdvertising(settings, advertiseData, scanResponse, advertiseCallback)

        gattServer = server
        advertiser = leAdvertiser
    }

    @SuppressLint("MissingPermission")
    private fun stopBeaconInternal() {
        try {
            advertiser?.stopAdvertising(advertiseCallback)
        } catch (_: Exception) {
        }
        try {
            gattServer?.close()
        } catch (_: Exception) {
        }
        advertiser = null
        gattServer = null
        inFlightTokens.clear()
    }

    override fun onDestroy() {
        stopBeaconInternal()
        super.onDestroy()
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "AttendIQ BLE Beacon",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps the classroom BLE attendance beacon active in the background."
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(serverName: String): Notification {
        val stopIntent = Intent(this, BeaconForegroundService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPendingIntent = PendingIntent.getService(
            this,
            0,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("AttendIQ Beacon Active")
            .setContentText("Advertising as $serverName")
            .setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
            .setOngoing(true)
            .addAction(android.R.drawable.ic_media_pause, "Stop Beacon", stopPendingIntent)
            .build()
    }
}
