package com.attendiq.blebeacon

import android.util.Base64
import java.nio.charset.StandardCharsets
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * Generates time-sensitive HMAC-SHA256 BLE beacon tokens matching
 * `apps/api/src/lib/beaconCrypto.ts` and `apps/beacon/src-tauri/src/token.rs`:
 * `<base64url(deviceUuid)>.<base64url(unixSeconds)>.<base64url(hmacSha256)>`
 */
object BeaconToken {
    private const val B64_FLAGS = Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP

    private fun base64Url(bytes: ByteArray): String =
        Base64.encodeToString(bytes, B64_FLAGS)

    private fun hmacSha256Base64Url(value: String, secretKey: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secretKey.toByteArray(StandardCharsets.UTF_8), "HmacSHA256"))
        val digest = mac.doFinal(value.toByteArray(StandardCharsets.UTF_8))
        return base64Url(digest)
    }

    fun generate(
        deviceUuid: String,
        secretKey: String,
        timestampSec: Long = System.currentTimeMillis() / 1000L
    ): String {
        val payload = base64Url(deviceUuid.toByteArray(StandardCharsets.UTF_8))
        val ts = base64Url(timestampSec.toString().toByteArray(StandardCharsets.UTF_8))
        val unsigned = "$payload.$ts"
        val signature = hmacSha256Base64Url(unsigned, secretKey)
        return "$unsigned.$signature"
    }
}
