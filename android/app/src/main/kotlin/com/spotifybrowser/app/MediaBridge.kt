package com.spotifybrowser.app

import android.Manifest
import android.app.ActivityManager
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.bluetooth.BluetoothA2dp
import android.bluetooth.BluetoothProfile
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.display.DisplayManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.media.audiofx.AudioEffect
import android.media.audiofx.BassBoost
import android.media.audiofx.DynamicsProcessing
import android.media.audiofx.Equalizer
import android.media.audiofx.Virtualizer
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.media.MediaMetadataRetriever
import java.io.FileInputStream
import android.service.quicksettings.TileService
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.util.Base64
import android.util.LruCache
import android.view.Display
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.Locale
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorCompletionService
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

class MediaBridge(private val activity: MainActivity) {
    @JavascriptInterface
    fun updateTrack(title: String, artist: String, isPlaying: Boolean) {
        activity.runOnUiThread {
            activity.updateNotificationState(title, artist, isPlaying, 0L, 0L, "")
        }
    }

    @JavascriptInterface
    fun updateTrackWithArt(
        title: String,
        artist: String,
        isPlaying: Boolean,
        durationMs: Long,
        positionMs: Long,
        artUrl: String
    ) {
        activity.runOnUiThread {
            activity.updateNotificationState(title, artist, isPlaying, durationMs, positionMs, artUrl)
        }
    }

    @JavascriptInterface
    fun updateTrackRich(
        title: String,
        artist: String,
        isPlaying: Boolean,
        durationMs: Long,
        positionMs: Long,
        artUrl: String,
        isLiked: Boolean
    ) {
        activity.runOnUiThread {
            activity.updateNotificationState(title, artist, isPlaying, durationMs, positionMs, artUrl, isLiked)
        }
    }

    @JavascriptInterface
    fun updateLikedState(isLiked: Boolean) {
        activity.runOnUiThread {
            if (activity.lastIsLiked != isLiked) {
                activity.lastIsLiked = isLiked
                val cached = if (activity.lastArtUrl.isNotEmpty()) activity.artCache.get(activity.lastArtUrl) else null
                activity.applyMediaSessionAndNotify(cached)
            }
        }
    }

    @JavascriptInterface
    fun setThemeLight(isLight: Boolean) {
        activity.runOnUiThread {
            activity.applySystemBarsTheme(isLight)
        }
    }

    @JavascriptInterface
    fun haptic(type: String) {
        activity.runOnUiThread {
            try {
                // Fire view-level haptic feedback first (reliable on Motorola & Android 14+ linear motors)
                val decor = activity.window?.decorView
                if (decor != null) {
                    val fb = when (type) {
                        "heavy" -> android.view.HapticFeedbackConstants.LONG_PRESS
                        "medium" -> android.view.HapticFeedbackConstants.CONTEXT_CLICK
                        else -> android.view.HapticFeedbackConstants.VIRTUAL_KEY
                    }
                    decor.performHapticFeedback(fb, android.view.HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING)
                }
                val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                    vm?.defaultVibrator
                } else {
                    @Suppress("DEPRECATION")
                    activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                }
                if (vibrator?.hasVibrator() == true) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val pre = when (type) {
                            "heavy" -> VibrationEffect.EFFECT_HEAVY_CLICK
                            "medium" -> VibrationEffect.EFFECT_CLICK
                            else -> VibrationEffect.EFFECT_TICK
                        }
                        vibrator.vibrate(VibrationEffect.createPredefined(pre))
                    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        val ms = when (type) {
                            "heavy" -> 42L
                            "medium" -> 26L
                            else -> 20L
                        }
                        vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
                    } else {
                        @Suppress("DEPRECATION")
                        vibrator.vibrate(if (type == "heavy") 40L else 20L)
                    }
                }
            } catch (e: Exception) {
                Logger.warn("MediaBridge", "haptic failed: ${e.message}")
            }
        }
    }

    @JavascriptInterface
    fun shareSong(title: String, artist: String, url: String) {
        activity.runOnUiThread {
            try {
                val body = if (url.isNotBlank()) "$title – $artist\n$url" else "$title – $artist"
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, "$title – $artist")
                    putExtra(Intent.EXTRA_TEXT, body)
                }
                activity.startActivity(Intent.createChooser(intent, "Share song"))
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    private fun vaultPrefs() =
        activity.getSharedPreferences("mp_accounts_vault", Context.MODE_PRIVATE)

    private fun parseCookiePairs(cookieHeader: String): LinkedHashMap<String, String> {
        val map = LinkedHashMap<String, String>()
        if (cookieHeader.isBlank()) return map
        for (part in cookieHeader.split(";")) {
            val trimmed = part.trim()
            val idx = trimmed.indexOf('=')
            if (idx <= 0) continue
            val name = trimmed.substring(0, idx).trim()
            val value = trimmed.substring(idx + 1).trim()
            if (name.isNotBlank()) map[name] = value
        }
        return map
    }

    private fun extractCookieVal(cookieHeader: String, key: String): String {
        return parseCookiePairs(cookieHeader)[key] ?: ""
    }

    private fun readVaultArray(): JSONArray {
        val raw = vaultPrefs().getString("accounts", "[]") ?: "[]"
        return try { JSONArray(raw) } catch (_: Exception) { JSONArray() }
    }

    private fun writeVaultArray(arr: JSONArray, activeUser: String?) {
        val ed = vaultPrefs().edit().putString("accounts", arr.toString())
        if (activeUser != null) ed.putString("active_username", activeUser)
        ed.apply()
    }

    private fun refreshActiveAccountCookiesInVault() {
        try {
            val activeUser = vaultPrefs().getString("active_username", "") ?: ""
            if (activeUser.isBlank()) return
            val cm = CookieManager.getInstance()
            val openCookies = cm.getCookie("https://open.spotify.com") ?: ""
            val spDc = extractCookieVal(openCookies, "sp_dc")
            if (spDc.isBlank()) return
            val accountsCookies = cm.getCookie("https://accounts.spotify.com") ?: ""
            val arr = readVaultArray()
            var updated = false
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (obj.optString("username", "") == activeUser) {
                    obj.put("openCookies", openCookies)
                    obj.put("accountsCookies", accountsCookies)
                    obj.put("spDc", spDc)
                    obj.put("savedAt", System.currentTimeMillis())
                    updated = true
                    break
                }
            }
            if (updated) writeVaultArray(arr, null)
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    private fun applyVaultCookies(openCookies: String, accountsCookies: String) {
        val cm = CookieManager.getInstance()
        val openMap = parseCookiePairs(openCookies)
        for ((name, value) in openMap) {
            val isHttpOnly = name == "sp_dc" || name == "sp_landing"
            val line = buildString {
                append(name).append("=").append(value)
                if (!name.startsWith("__Host-")) {
                    append("; Domain=.spotify.com")
                }
                append("; Path=/; Secure; SameSite=None; Max-Age=31536000")
                if (isHttpOnly) append("; HttpOnly")
            }
            cm.setCookie("https://open.spotify.com", line)
        }
        val accMap = parseCookiePairs(accountsCookies)
        for ((name, value) in accMap) {
            if (openMap.containsKey(name)) continue
            if (name == "sp_dc" || name == "sp_key" || name == "sp_t" || name == "sp_landing" || name == "sp_new" || name == "sp_gaid") continue
            val line = buildString {
                append(name).append("=").append(value)
                if (!name.startsWith("__Host-")) {
                    append("; Domain=.accounts.spotify.com")
                }
                append("; Path=/; Secure; SameSite=Lax; Max-Age=31536000")
                if (name == "__Host-device_id") append("; HttpOnly")
            }
            cm.setCookie("https://accounts.spotify.com", line)
        }
        cm.flush()
    }

    @JavascriptInterface
    fun saveAccountProfile(metaJson: String) {
        try {
            val meta = JSONObject(metaJson)
            val username = meta.optString("username", "").trim()
            if (username.isBlank() || username.equals("anonymous", ignoreCase = true) || username.equals("null", ignoreCase = true)) {
                return
            }
            val displayName = meta.optString("displayName", "").trim().ifBlank { username }
            val pfpUrl = meta.optString("pfpUrl", "").trim()
            val cm = CookieManager.getInstance()
            val openCookies = cm.getCookie("https://open.spotify.com") ?: ""
            val spDc = extractCookieVal(openCookies, "sp_dc")
            if (spDc.isBlank()) return
            val accountsCookies = cm.getCookie("https://accounts.spotify.com") ?: ""

            val arr = readVaultArray()
            val nextArr = JSONArray()
            var inserted = false
            for (i in 0 until arr.length()) {
                val existing = arr.optJSONObject(i) ?: continue
                val exUser = existing.optString("username", "")
                val exDc = existing.optString("spDc", "")
                if (exUser == username || (exDc.isNotBlank() && exDc == spDc)) {
                    existing.put("username", username)
                    existing.put("displayName", displayName)
                    if (pfpUrl.isNotBlank()) existing.put("pfpUrl", pfpUrl)
                    existing.put("openCookies", openCookies)
                    existing.put("accountsCookies", accountsCookies)
                    existing.put("spDc", spDc)
                    existing.put("savedAt", System.currentTimeMillis())
                    nextArr.put(existing)
                    inserted = true
                } else {
                    nextArr.put(existing)
                }
            }
            if (!inserted) {
                nextArr.put(JSONObject().apply {
                    put("username", username)
                    put("displayName", displayName)
                    put("pfpUrl", pfpUrl)
                    put("openCookies", openCookies)
                    put("accountsCookies", accountsCookies)
                    put("spDc", spDc)
                    put("savedAt", System.currentTimeMillis())
                })
            }
            writeVaultArray(nextArr, username)
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun getSavedAccountsJson(): String {
        return try {
            val prefs = vaultPrefs()
            val activeUser = prefs.getString("active_username", "") ?: ""
            val arr = readVaultArray()
            val safeArr = JSONArray()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val u = obj.optString("username", "")
                if (u.isBlank() || obj.optString("spDc", "").isBlank()) continue
                safeArr.put(JSONObject().apply {
                    put("username", u)
                    put("displayName", obj.optString("displayName", u))
                    put("pfpUrl", obj.optString("pfpUrl", ""))
                    put("savedAt", obj.optLong("savedAt", 0L))
                    put("active", u == activeUser)
                })
            }
            safeArr.toString()
        } catch (_: Exception) {
            "[]"
        }
    }

    @JavascriptInterface
    fun switchAccount(username: String): Boolean {
        val targetUser = username.trim()
        if (targetUser.isBlank()) return false
        refreshActiveAccountCookiesInVault()
        val arr = readVaultArray()
        var targetObj: JSONObject? = null
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            if (obj.optString("username", "") == targetUser) {
                targetObj = obj
                break
            }
        }
        val openCookies = targetObj?.optString("openCookies", "") ?: ""
        val accountsCookies = targetObj?.optString("accountsCookies", "") ?: ""
        if (targetObj == null || extractCookieVal(openCookies, "sp_dc").isBlank()) {
            return false
        }
        vaultPrefs().edit().putString("active_username", targetUser).apply()
        activity.runOnUiThread {
            try {
                activity.stopService(Intent(activity, MediaPlaybackService::class.java))
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            try {
                activity.mediaSession?.isActive = false
                NotificationManagerCompat.from(activity).cancel(MainActivity.NOTIFICATION_ID)
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            try {
                val cookies = CookieManager.getInstance()
                cookies.removeAllCookies {
                    try {
                        applyVaultCookies(openCookies, accountsCookies)
                    } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                    activity.runOnUiThread {
                        try {
                            activity.uiBooted = false
                            activity.lastStableUrl = "https://open.spotify.com/"
                            activity.webViewRef?.let { wv ->
                                activity.applyUserAgentForMode(wv.settings, useMobile = false)
                                wv.clearCache(true)
                                wv.clearHistory()
                                wv.loadUrl("https://open.spotify.com/")
                            }
                        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                    }
                }
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
        return true
    }

    @JavascriptInterface
    fun addAnotherAccount() {
        refreshActiveAccountCookiesInVault()
        vaultPrefs().edit().putString("active_username", "").apply()
        activity.runOnUiThread {
            try {
                activity.stopService(Intent(activity, MediaPlaybackService::class.java))
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            try {
                activity.mediaSession?.isActive = false
                NotificationManagerCompat.from(activity).cancel(MainActivity.NOTIFICATION_ID)
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            val finishLogin = Runnable {
                try {
                    activity.uiBooted = false
                    activity.lastStableUrl = "https://open.spotify.com/"
                    activity.webViewRef?.let { wv ->
                        activity.applyUserAgentForMode(wv.settings, useMobile = true)
                        wv.clearCache(true)
                        wv.clearHistory()
                        wv.loadUrl("https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F")
                    }
                } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
            try {
                val cookies = CookieManager.getInstance()
                cookies.removeAllCookies {
                    try { cookies.flush() } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                    activity.runOnUiThread(finishLogin)
                }
            } catch (_: Exception) {
                finishLogin.run()
            }
        }
    }

    @JavascriptInterface
    fun removeSavedAccount(username: String): Boolean {
        val target = username.trim()
        if (target.isBlank()) return false
        val arr = readVaultArray()
        val nextArr = JSONArray()
        var removed = false
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            if (obj.optString("username", "") == target) {
                removed = true
            } else {
                nextArr.put(obj)
            }
        }
        val active = vaultPrefs().getString("active_username", "") ?: ""
        writeVaultArray(nextArr, if (active == target) "" else null)
        return removed
    }

    @JavascriptInterface
    fun signOut() {
        val activeUser = vaultPrefs().getString("active_username", "") ?: ""
        if (activeUser.isNotBlank()) {
            removeSavedAccount(activeUser)
        }
        activity.runOnUiThread {
            try {
                activity.stopService(Intent(activity, MediaPlaybackService::class.java))
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            try {
                activity.mediaSession?.isActive = false
                NotificationManagerCompat.from(activity).cancel(MainActivity.NOTIFICATION_ID)
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            try {
                if (activity.wakeLock?.isHeld == true) {
                    activity.wakeLock?.release()
                }
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            val finishReload = Runnable {
                try {
                    activity.uiBooted = false
                    activity.lastStableUrl = "https://open.spotify.com/"
                    activity.webViewRef?.let { wv ->
                        activity.applyUserAgentForMode(wv.settings, useMobile = true)
                        wv.clearCache(true)
                        wv.clearHistory()
                        wv.loadUrl("https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F")
                    }
                } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
            try {
                val cookies = CookieManager.getInstance()
                cookies.removeAllCookies {
                    try {
                        cookies.flush()
                    } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                    activity.runOnUiThread(finishReload)
                }
            } catch (_: Exception) {
                finishReload.run()
            }
        }
    }

    @JavascriptInterface
    fun extractArtHue(url: String, callbackId: String) {
        if (url.isBlank()) return
        activity.hueCache[url]?.let { cachedHue ->
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__mpOnArtHue && window.__mpOnArtHue(${JSONObject.quote(callbackId)}, $cachedHue)",
                    null
                )
            }
            return
        }
        activity.ioExecutor.execute {
            val bmp = activity.artCache.get(url) ?: activity.fetchBitmap(url)?.also {
                activity.artCache.put(url, it)
            }
            val h = if (bmp != null) activity.computeVibrantHue(bmp) else 12
            activity.hueCache[url] = h
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__mpOnArtHue && window.__mpOnArtHue(${JSONObject.quote(callbackId)}, $h)",
                    null
                )
            }
        }
    }

    @JavascriptInterface
    fun fetchLyrics(title: String, artist: String, callbackId: String) {
        fetchLyricsFromProvider("auto", title, artist, callbackId)
    }

    @JavascriptInterface
    fun fetchLyricsFromProvider(provider: String, title: String, artist: String, callbackId: String) {
        val cleanProv = provider.lowercase().trim().ifEmpty { "auto" }
        val cacheKey = "$cleanProv|${title.trim().lowercase()}|${artist.trim().lowercase()}"
        activity.lyricsCache[cacheKey]?.let { cachedJson ->
            val quotedId = JSONObject.quote(callbackId)
            val quotedPayload = JSONObject.quote(cachedJson)
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__bcOnLyricsResult && window.__bcOnLyricsResult($quotedId, $quotedPayload)",
                    null
                )
            }
            return
        }
        activity.ioExecutor.execute {
            val payload = try {
                resolveLyrics(cleanProv, title, artist)
            } catch (_: Exception) {
                JSONObject().put("ok", false).put("candidates", JSONArray())
            }
            val jsonStr = payload.toString()
            if (payload.optBoolean("ok")) {
                if (activity.lyricsCache.size > 160) activity.lyricsCache.clear()
                activity.lyricsCache[cacheKey] = jsonStr
            }
            val quotedId = JSONObject.quote(callbackId)
            val quotedPayload = JSONObject.quote(jsonStr)
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__bcOnLyricsResult && window.__bcOnLyricsResult($quotedId, $quotedPayload)",
                    null
                )
            }
        }
    }

    private fun httpGet(url: String, referer: String? = null, timeoutMs: Int = 2400): String? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = minOf(timeoutMs, 2000)
                readTimeout = timeoutMs
                setRequestProperty("User-Agent", MainActivity.USER_AGENT)
                setRequestProperty("Accept", "application/json, text/plain, */*")
                if (referer != null) setRequestProperty("Referer", referer)
            }
            if (conn.responseCode in 200..299) {
                conn.inputStream.bufferedReader(StandardCharsets.UTF_8).use { it.readText() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            try { conn?.disconnect() } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    private fun cleanJsonStr(obj: JSONObject?, key: String, fallback: String = ""): String {
        if (obj == null || obj.isNull(key)) return fallback
        val raw = obj.optString(key, fallback).trim()
        return if (raw.equals("null", ignoreCase = true) || raw.equals("undefined", ignoreCase = true)) {
            fallback
        } else {
            raw
        }
    }

    private fun cleanLyricsTitle(raw: String): String {
        var s = raw.trim()
        s = s.replace(Regex("\\s*[\\(\\[](?:feat\\.?|ft\\.?|with|from|remaster(?:ed)?|live|acoustic|version|edit|radio|mono|stereo|deluxe|bonus|slowed|reverb|lofi|sped\\s*up|explicit)[^\\)\\]]*[\\)\\]]", RegexOption.IGNORE_CASE), "")
        s = s.replace(Regex("\\s+-\\s+(?:from\\s+\"?.*|remaster(?:ed)?.*|live.*|acoustic.*|version.*|edit.*|radio.*|slowed.*|lofi.*)$", RegexOption.IGNORE_CASE), "")
        s = s.replace(Regex("\\s+(?:feat\\.?|ft\\.?)\\s+.*$", RegexOption.IGNORE_CASE), "")
        val cleaned = s.replace(Regex("\\s+"), " ").trim()
        return cleaned.ifBlank { raw.trim() }
    }

    private fun primaryArtistName(raw: String): String {
        val parts = raw.split(Regex("\\s*(?:,|&|\\band\\b|\\bfeat\\.?|\\bft\\.?|/|×)\\s*", RegexOption.IGNORE_CASE))
        return parts.firstOrNull { it.isNotBlank() }?.trim() ?: raw.trim()
    }

    private fun hasCjkOrKana(s: String): Boolean {
        for (ch in s) {
            val c = ch.code
            if (c in 0x3040..0x30FF || c in 0x31F0..0x31FF || c in 0x4E00..0x9FFF || c in 0xAC00..0xD7AF) {
                return true
            }
        }
        return false
    }

    private fun cjkKanaRatio(rawText: String): Double {
        val stripped = rawText.replace(Regex("\\[\\d{1,2}:\\d{2}(?:\\.\\d+)?\\]"), "")
        var letters = 0
        var cjk = 0
        for (ch in stripped) {
            if (ch.isLetter()) {
                letters++
                val c = ch.code
                if (c in 0x3040..0x30FF || c in 0x31F0..0x31FF || c in 0x4E00..0x9FFF || c in 0xAC00..0xD7AF) {
                    cjk++
                }
            }
        }
        return if (letters == 0) 0.0 else cjk.toDouble() / letters.toDouble()
    }

    private fun normTokens(s: String): Set<String> {
        return Regex("[\\p{L}\\p{N}]+")
            .findAll(s.lowercase())
            .map { it.value }
            .filter { it.isNotEmpty() }
            .toSet()
    }

    private fun tokenOverlap(aRaw: String, bRaw: String): Double {
        val a = aRaw.trim().lowercase()
        val b = bRaw.trim().lowercase()
        if (a.isEmpty() || b.isEmpty()) return 0.0
        if (a == b) return 1.0
        if (a.contains(b) || b.contains(a)) return 0.86
        val ta = normTokens(a)
        val tb = normTokens(b)
        if (ta.isEmpty() || tb.isEmpty()) return 0.0
        val inter = ta.count { tb.contains(it) }
        if (inter == 0) return 0.0
        val denom = maxOf(ta.size, tb.size).coerceAtLeast(1)
        return 0.78 * (inter.toDouble() / denom.toDouble())
    }

    private fun isSyncedLrc(text: String): Boolean {
        return Regex("\\[\\d{1,2}:\\d{2}(?:\\.\\d+)?\\]").containsMatchIn(text)
    }

    private fun makeCandidate(
        providerId: String,
        providerLabel: String,
        trackTitle: String,
        trackArtist: String,
        text: String
    ): JSONObject? {
        val cleanLines = text.lineSequence()
            .map { it.trimEnd() }
            .filter { ln ->
                val body = ln.replace(Regex("^\\[[^\\]]+\\]\\s*"), "")
                    .replace(Regex("<\\d{1,2}:\\d{2}(?:\\.\\d+)?>"), "")
                    .trim()
                body.isNotEmpty() &&
                    !body.equals("null", ignoreCase = true) &&
                    !body.equals("undefined", ignoreCase = true)
            }
            .toList()
        val clean = cleanLines.joinToString("\n").trim()
        if (clean.isEmpty()) return null
        val preview = clean.lineSequence()
            .map { it.replace(Regex("^\\[[^\\]]+\\]\\s*"), "").trim() }
            .firstOrNull { it.isNotEmpty() && !it.equals("null", ignoreCase = true) } ?: ""
        if (preview.isEmpty()) return null
        return JSONObject()
            .put("provider", providerId)
            .put("label", providerLabel)
            .put("title", trackTitle.ifBlank { "Unknown" })
            .put("artist", trackArtist)
            .put("synced", isSyncedLrc(clean))
            .put("preview", preview)
            .put("text", clean)
    }

    private fun scoreCandidate(reqTitle: String, reqArtist: String, cand: JSONObject): Double {
        val cTitle = cand.optString("title", "")
        val cArtist = cand.optString("artist", "")
        val cText = cand.optString("text", "")
        val prov = cand.optString("provider", "")
        val synced = cand.optBoolean("synced", false)
        val cleanReqTitle = cleanLyricsTitle(reqTitle)
        val titleScore = maxOf(tokenOverlap(reqTitle, cTitle), tokenOverlap(cleanReqTitle, cleanLyricsTitle(cTitle)))
        val cleanReqArtist = if (reqArtist.equals("Spotify", ignoreCase = true)) "" else reqArtist.trim()
        val primaryReqArtist = primaryArtistName(cleanReqArtist)
        val artistScore = if (cleanReqArtist.isBlank()) {
            0.45
        } else {
            maxOf(tokenOverlap(cleanReqArtist, cArtist), tokenOverlap(primaryReqArtist, primaryArtistName(cArtist)))
        }
        var score = (titleScore * 120.0) + (artistScore * 95.0) + (if (synced) 36.0 else 0.0)
        score += when (prov) {
            "lrclib" -> 16.0
            "lyrics.ovh" -> 6.0
            "netease" -> 0.0
            "kugou" -> -4.0
            else -> 0.0
        }
        val queryIsCjk = hasCjkOrKana("$reqTitle $cleanReqArtist")
        val textCjkRatio = cjkKanaRatio(cText)
        if (!queryIsCjk && textCjkRatio > 0.25) {
            score -= 260.0
        }
        if (cleanReqArtist.isNotBlank() && artistScore == 0.0 && titleScore < 0.85) {
            score -= 90.0
        }
        return score
    }

    private fun isRejectedAutoMatch(reqTitle: String, reqArtist: String, cand: JSONObject): Boolean {
        val prov = cand.optString("provider", "")
        val cTitle = cand.optString("title", "")
        val cArtist = cand.optString("artist", "")
        val cText = cand.optString("text", "")
        val cleanReqArtist = if (reqArtist.equals("Spotify", ignoreCase = true)) "" else reqArtist.trim()
        val queryIsCjk = hasCjkOrKana("$reqTitle $cleanReqArtist")
        val textCjkRatio = cjkKanaRatio(cText)
        val titleScore = maxOf(tokenOverlap(reqTitle, cTitle), tokenOverlap(cleanLyricsTitle(reqTitle), cleanLyricsTitle(cTitle)))
        val artistScore = if (cleanReqArtist.isBlank()) 0.5 else maxOf(
            tokenOverlap(cleanReqArtist, cArtist),
            tokenOverlap(primaryArtistName(cleanReqArtist), primaryArtistName(cArtist))
        )
        if (!queryIsCjk && textCjkRatio > 0.25) {
            if (prov == "kugou" || prov == "netease") return true
            if (titleScore < 0.75 || artistScore < 0.45) return true
        }
        if ((prov == "kugou" || prov == "netease") && (titleScore < 0.45 || (cleanReqArtist.isNotBlank() && artistScore == 0.0))) {
            return true
        }
        return titleScore < 0.25 && (cleanReqArtist.isNotBlank() && artistScore < 0.25)
    }

    private fun queryLrclib(title: String, artist: String): List<JSONObject> {
        val out = mutableListOf<JSONObject>()
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val tryGet = { t: String, a: String ->
            val encTitle = URLEncoder.encode(t, "UTF-8")
            val encArtist = URLEncoder.encode(a, "UTF-8")
            val body = httpGet("https://lrclib.net/api/get?track_name=$encTitle&artist_name=$encArtist")
            if (body != null) {
                val obj = JSONObject(body)
                val synced = cleanJsonStr(obj, "syncedLyrics")
                val plain = cleanJsonStr(obj, "plainLyrics")
                val raw = synced.ifEmpty { plain }
                if (raw.isNotEmpty()) {
                    makeCandidate(
                        "lrclib",
                        "LRCLIB",
                        cleanJsonStr(obj, "trackName", t),
                        cleanJsonStr(obj, "artistName", a),
                        raw
                    )?.let { if (out.none { ex -> ex.optString("text") == it.optString("text") }) out.add(it) }
                }
            }
        }
        tryGet(title, artist)
        if ((out.isEmpty() || !out[0].optBoolean("synced")) && (cleanTitle != title || primaryArt != artist)) {
            tryGet(cleanTitle, primaryArt)
        }
        if (out.isEmpty() || !out[0].optBoolean("synced")) {
            val queries = linkedSetOf("$title $artist".trim(), "$cleanTitle $primaryArt".trim()).filter { it.isNotEmpty() }
            for (qStr in queries) {
                if (out.any { it.optBoolean("synced") }) break
                val q = URLEncoder.encode(qStr, "UTF-8")
                val searchBody = httpGet("https://lrclib.net/api/search?q=$q")
                if (searchBody != null && searchBody.trimStart().startsWith("[")) {
                    val arr = JSONArray(searchBody)
                    for (i in 0 until minOf(arr.length(), 5)) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val synced = cleanJsonStr(obj, "syncedLyrics")
                        val plain = cleanJsonStr(obj, "plainLyrics")
                        val raw = synced.ifEmpty { plain }
                        if (raw.isNotEmpty()) {
                            makeCandidate(
                                "lrclib",
                                "LRCLIB",
                                cleanJsonStr(obj, "trackName", cleanTitle),
                                cleanJsonStr(obj, "artistName", primaryArt),
                                raw
                            )?.let { cand ->
                                if (out.none { it.optString("text") == cand.optString("text") }) out.add(cand)
                            }
                        }
                    }
                }
            }
        }
        return out
    }

    private fun queryKugou(title: String, artist: String): List<JSONObject> {
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val kw = if (primaryArt.isNotBlank() && !primaryArt.equals("Spotify", true)) "$primaryArt - $cleanTitle" else cleanTitle
        val q = URLEncoder.encode(kw, "UTF-8")
        val searchBody = httpGet("https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&keyword=$q") ?: return emptyList()
        val arr = JSONObject(searchBody).optJSONArray("candidates") ?: return emptyList()
        val out = mutableListOf<JSONObject>()
        for (i in 0 until minOf(arr.length(), 3)) {
            val item = arr.optJSONObject(i) ?: continue
            val id = cleanJsonStr(item, "id")
            val key = cleanJsonStr(item, "accesskey")
            if (id.isEmpty() || key.isEmpty()) continue
            val dlBody = httpGet("https://lyrics.kugou.com/download?ver=1&client=pc&id=$id&accesskey=$key&fmt=lrc&charset=utf8")
                ?: continue
            val b64 = cleanJsonStr(JSONObject(dlBody), "content")
            if (b64.isEmpty()) continue
            val decoded = String(Base64.decode(b64, Base64.DEFAULT), StandardCharsets.UTF_8).trim()
            if (decoded.isNotEmpty()) {
                makeCandidate(
                    "kugou",
                    "Kugou",
                    cleanJsonStr(item, "song", cleanTitle),
                    cleanJsonStr(item, "singer", primaryArt),
                    decoded
                )?.let { out.add(it) }
            }
        }
        return out
    }

    private fun queryNetease(title: String, artist: String): List<JSONObject> {
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val kw = if (primaryArt.isNotBlank() && !primaryArt.equals("Spotify", true)) "$cleanTitle $primaryArt" else cleanTitle
        val q = URLEncoder.encode(kw, "UTF-8")
        val searchBody = httpGet(
            "https://music.163.com/api/search/get?s=$q&type=1&offset=0&limit=4",
            referer = "https://music.163.com/"
        ) ?: return emptyList()
        val songs = JSONObject(searchBody).optJSONObject("result")?.optJSONArray("songs") ?: return emptyList()
        val out = mutableListOf<JSONObject>()
        for (i in 0 until minOf(songs.length(), 3)) {
            val song = songs.optJSONObject(i) ?: continue
            val sid = song.optLong("id", 0L)
            if (sid <= 0L) continue
            val lyrBody = httpGet(
                "https://music.163.com/api/song/lyric?os=pc&id=$sid&lv=-1&kv=-1&tv=-1",
                referer = "https://music.163.com/"
            ) ?: continue
            val lrc = cleanJsonStr(JSONObject(lyrBody).optJSONObject("lrc"), "lyric")
            if (lrc.isNotEmpty()) {
                val artName = cleanJsonStr(song.optJSONArray("artists")?.optJSONObject(0), "name", primaryArt)
                makeCandidate(
                    "netease",
                    "NetEase",
                    cleanJsonStr(song, "name", cleanTitle),
                    artName,
                    lrc
                )?.let { out.add(it) }
            }
        }
        return out
    }

    private fun queryLyricsOvh(title: String, artist: String): List<JSONObject> {
        val out = mutableListOf<JSONObject>()
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val tryDirect = { a: String, t: String ->
            if (a.isNotBlank() && t.isNotBlank()) {
                val encArtist = URLEncoder.encode(a, "UTF-8").replace("+", "%20")
                val encTitle = URLEncoder.encode(t, "UTF-8").replace("+", "%20")
                val body = httpGet("https://api.lyrics.ovh/v1/$encArtist/$encTitle")
                if (body != null) {
                    val txt = cleanJsonStr(JSONObject(body), "lyrics")
                    if (txt.isNotEmpty()) {
                        makeCandidate("lyrics.ovh", "Lyrics.ovh", t, a, txt)?.let { out.add(it) }
                    }
                }
            }
        }
        tryDirect(artist, title)
        if (out.isEmpty() && (primaryArt != artist || cleanTitle != title)) {
            tryDirect(primaryArt, cleanTitle)
        }
        if (out.isEmpty()) {
            val kw = if (primaryArt.isNotBlank() && !primaryArt.equals("Spotify", true)) "$cleanTitle $primaryArt" else cleanTitle
            val encQ = URLEncoder.encode(kw, "UTF-8").replace("+", "%20")
            val sugBody = httpGet("https://api.lyrics.ovh/suggest/$encQ")
            if (sugBody != null) {
                val dataArr = JSONObject(sugBody).optJSONArray("data")
                if (dataArr != null) {
                    for (i in 0 until minOf(dataArr.length(), 4)) {
                        val item = dataArr.optJSONObject(i) ?: continue
                        val sTitle = cleanJsonStr(item, "title")
                        val sArtist = cleanJsonStr(item.optJSONObject("artist"), "name")
                        if (sTitle.isBlank() || sArtist.isBlank()) continue
                        val tOv = tokenOverlap(cleanTitle, cleanLyricsTitle(sTitle))
                        val aOv = if (primaryArt.isBlank() || primaryArt.equals("Spotify", true)) 0.5 else tokenOverlap(primaryArt, primaryArtistName(sArtist))
                        if (tOv >= 0.4 && aOv >= 0.35) {
                            tryDirect(sArtist, sTitle)
                            if (out.isNotEmpty()) break
                        }
                    }
                }
            }
        }
        return out
    }

    private fun msToLrcTag(msRaw: Long): String {
        val ms = maxOf(0L, msRaw)
        val totalSec = ms / 1000L
        val min = totalSec / 60L
        val sec = totalSec % 60L
        val cs = (ms % 1000L) / 10L
        return String.format(java.util.Locale.US, "[%02d:%02d.%02d]", min, sec, cs)
    }

    private fun parseTtmlTimeToMs(raw: String): Long {
        val s = raw.trim().lowercase()
        if (s.endsWith("ms")) return s.removeSuffix("ms").toDoubleOrNull()?.toLong() ?: 0L
        if (s.endsWith("s")) return ((s.removeSuffix("s").toDoubleOrNull() ?: 0.0) * 1000.0).toLong()
        val parts = s.split(":")
        return when (parts.size) {
            3 -> {
                val h = parts[0].toLongOrNull() ?: 0L
                val m = parts[1].toLongOrNull() ?: 0L
                val sec = parts[2].toDoubleOrNull() ?: 0.0
                ((h * 3600L + m * 60L) * 1000L) + (sec * 1000.0).toLong()
            }
            2 -> {
                val m = parts[0].toLongOrNull() ?: 0L
                val sec = parts[1].toDoubleOrNull() ?: 0.0
                (m * 60L * 1000L) + (sec * 1000.0).toLong()
            }
            else -> ((s.toDoubleOrNull() ?: 0.0) * 1000.0).toLong()
        }
    }

    private fun convertTtmlToLrc(ttml: String): String {
        if (!ttml.contains("<p", ignoreCase = true)) return ttml
        val out = StringBuilder()
        val pRegex = Regex("<p\\b([^>]*)>([\\s\\S]*?)</p>", RegexOption.IGNORE_CASE)
        val beginRegex = Regex("""begin\s*=\s*["']([^"']+)["']""", RegexOption.IGNORE_CASE)
        val tagRegex = Regex("<[^>]+>")
        for (m in pRegex.findAll(ttml)) {
            val attrs = m.groupValues[1]
            val inner = m.groupValues[2].replace(tagRegex, " ").replace(Regex("\\s+"), " ").trim()
            if (inner.isBlank()) continue
            val bMatch = beginRegex.find(attrs)
            if (bMatch != null) {
                val ms = parseTtmlTimeToMs(bMatch.groupValues[1])
                out.append(msToLrcTag(ms)).append(inner).append('\n')
            } else {
                out.append(inner).append('\n')
            }
        }
        return out.toString().trim()
    }

    private fun queryBetterLyrics(title: String, artist: String): List<JSONObject> {
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val qTitle = URLEncoder.encode(cleanTitle, "UTF-8")
        val qArtist = URLEncoder.encode(primaryArt, "UTF-8")
        val body = httpGet("https://unison.betterlyrics.org/lyrics?title=$qTitle&artist=$qArtist", timeoutMs = 2600)
            ?: return emptyList()
        val root = runCatching { JSONObject(body) }.getOrNull() ?: return emptyList()
        val data = root.optJSONObject("data") ?: root
        val rawLyrics = cleanJsonStr(data, "lyrics").ifBlank { cleanJsonStr(data, "ttml") }
        if (rawLyrics.isBlank()) return emptyList()
        val converted = if (rawLyrics.contains("<p", ignoreCase = true)) convertTtmlToLrc(rawLyrics) else rawLyrics
        val cand = makeCandidate("betterlyrics", "BetterLyrics", cleanTitle, primaryArt, converted) ?: return emptyList()
        return listOf(cand)
    }

    private fun queryBiniLyrics(title: String, artist: String): List<JSONObject> {
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val qTitle = URLEncoder.encode(cleanTitle, "UTF-8")
        val qArtist = URLEncoder.encode(primaryArt, "UTF-8")
        val urls = listOf(
            "https://lrc.red/api/lyrics?title=$qTitle&artist=$qArtist",
            "https://unison.betterlyrics.org/lyrics?title=$qTitle&artist=$qArtist&provider=binilyrics"
        )
        for (u in urls) {
            val body = httpGet(u, timeoutMs = 2400) ?: continue
            if (body.trimStart().startsWith("{")) {
                val root = runCatching { JSONObject(body) }.getOrNull() ?: continue
                val data = root.optJSONObject("data") ?: root
                val raw = cleanJsonStr(data, "lyrics")
                    .ifBlank { cleanJsonStr(data, "lrc") }
                    .ifBlank { cleanJsonStr(data, "ttml") }
                if (raw.isNotBlank()) {
                    val txt = if (raw.contains("<p", ignoreCase = true)) convertTtmlToLrc(raw) else raw
                    makeCandidate("binilyrics", "lrc.red (BiniLyrics)", cleanTitle, primaryArt, txt)?.let { return listOf(it) }
                }
            } else if (body.isNotBlank()) {
                makeCandidate("binilyrics", "lrc.red (BiniLyrics)", cleanTitle, primaryArt, body)?.let { return listOf(it) }
            }
        }
        return emptyList()
    }

    private fun queryLyricsPlus(title: String, artist: String): List<JSONObject> {
        val cleanTitle = cleanLyricsTitle(title)
        val primaryArt = primaryArtistName(artist)
        val qTitle = URLEncoder.encode(cleanTitle, "UTF-8")
        val qArtist = URLEncoder.encode(primaryArt, "UTF-8")
        val endpoints = listOf(
            "https://lyricsplus.binimum.org/v2/lyrics/get?title=$qTitle&artist=$qArtist&source=apple,lyricsplus,musixmatch,spotify",
            "https://lyricsplus.prjktla.workers.dev/v2/lyrics/get?title=$qTitle&artist=$qArtist&source=apple,lyricsplus,musixmatch,spotify"
        )
        for (u in endpoints) {
            val body = httpGet(u, timeoutMs = 2600) ?: continue
            val root = runCatching { JSONObject(body) }.getOrNull() ?: continue
            val arr = root.optJSONArray("lyrics") ?: continue
            val sb = StringBuilder()
            for (i in 0 until arr.length()) {
                val row = arr.optJSONObject(i) ?: continue
                val lineText = cleanJsonStr(row, "text").ifBlank { cleanJsonStr(row, "words") }
                if (lineText.isBlank()) continue
                val startMs = row.optLong("startTime", row.optLong("time", -1L))
                if (startMs >= 0L) sb.append(msToLrcTag(startMs)).append(lineText).append('\n')
                else sb.append(lineText).append('\n')
            }
            val lrc = sb.toString().trim()
            if (lrc.isNotBlank()) {
                makeCandidate("lyricsplus", "LyricsPlus", cleanTitle, primaryArt, lrc)?.let { return listOf(it) }
            }
        }
        return emptyList()
    }

    private fun resolveLyrics(provider: String, title: String, artist: String): JSONObject {
        val all = mutableListOf<JSONObject>()
        val isAuto = provider == "auto" || provider.isBlank()
        when (provider) {
            "lrclib" -> all.addAll(queryLrclib(title, artist))
            "betterlyrics" -> all.addAll(queryBetterLyrics(title, artist))
            "lyricsplus" -> all.addAll(queryLyricsPlus(title, artist))
            "binilyrics", "lrc.red" -> all.addAll(queryBiniLyrics(title, artist))
            "kugou" -> all.addAll(queryKugou(title, artist))
            "netease" -> all.addAll(queryNetease(title, artist))
            "lyrics.ovh" -> all.addAll(queryLyricsOvh(title, artist))
            "all", "auto", "" -> {
                val tasks = listOf(
                    Callable { try { queryLrclib(title, artist) } catch (_: Exception) { emptyList() } },
                    Callable { try { queryLyricsPlus(title, artist) } catch (_: Exception) { emptyList() } },
                    Callable { try { queryBetterLyrics(title, artist) } catch (_: Exception) { emptyList() } },
                    Callable { try { queryBiniLyrics(title, artist) } catch (_: Exception) { emptyList() } },
                    Callable { try { queryLyricsOvh(title, artist) } catch (_: Exception) { emptyList() } },
                    Callable { try { queryKugou(title, artist) } catch (_: Exception) { emptyList() } },
                    Callable { try { queryNetease(title, artist) } catch (_: Exception) { emptyList() } },
                )
                val ecs = ExecutorCompletionService<List<JSONObject>>(activity.ioExecutor)
                val futures = tasks.map { ecs.submit(it) }
                val deadline = System.currentTimeMillis() + if (isAuto) 2800L else 3600L
                var received = 0
                while (received < futures.size) {
                    val rem = deadline - System.currentTimeMillis()
                    if (rem <= 0L) break
                    val f = try { ecs.poll(rem, TimeUnit.MILLISECONDS) } catch (_: Exception) { null } ?: break
                    received++
                    val chunk = try { f.get() } catch (_: Exception) { emptyList() }
                    all.addAll(chunk)
                    val hasGoodSynced = chunk.any { it.optBoolean("synced") && !isRejectedAutoMatch(title, artist, it) && scoreCandidate(title, artist, it) >= 85.0 }
                    if (isAuto && hasGoodSynced) {
                        val graceEnd = minOf(deadline, System.currentTimeMillis() + 180L)
                        while (received < futures.size) {
                            val gRem = graceEnd - System.currentTimeMillis()
                            if (gRem <= 0L) break
                            val gf = try { ecs.poll(gRem, TimeUnit.MILLISECONDS) } catch (_: Exception) { null } ?: break
                            received++
                            try { all.addAll(gf.get()) } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                        }
                        break
                    }
                }
                futures.forEach { if (!it.isDone) it.cancel(true) }
            }
        }

        val creditLineRe = Regex("^\\s*(?:\\[\\d{1,2}:\\d{2}(?:\\.\\d+)?\\]\\s*)*(?:\\[by:|作[词曲]\\s*[:：]|编曲\\s*[:：]|混音\\s*[:：]|母带\\s*[:：]|制作人?\\s*[:：]|录音\\s*[:：]|和声\\s*[:：]|监制\\s*[:：]|统筹\\s*[:：]|出品\\s*[:：]).*$", RegexOption.IGNORE_CASE)
        all.forEach { cand ->
            val rawT = cand.optString("text", "")
            if (rawT.isNotBlank()) {
                val cleanedT = rawT.lines().filterNot { creditLineRe.matches(it) }.joinToString("\n").trim()
                if (cleanedT.isNotBlank() && cleanedT != rawT) cand.put("text", cleanedT)
            }
        }
        val pool = if (isAuto) {
            val filtered = all.filter { !isRejectedAutoMatch(title, artist, it) }
            filtered
        } else {
            all
        }
        val scored = pool
            .map { cand -> Pair(cand, scoreCandidate(title, artist, cand)) }
            .sortedByDescending { it.second }
            .map { it.first }
        val best = scored.firstOrNull()
        val arr = JSONArray()
        scored.forEach { arr.put(it) }
        val syncedText = if (best?.optBoolean("synced") == true) cleanJsonStr(best, "text") else ""
        val plainText = if (best?.optBoolean("synced") == false) cleanJsonStr(best, "text") else ""
        return JSONObject().apply {
            put("ok", best != null)
            put("provider", best?.optString("provider") ?: provider)
            put("label", best?.optString("label") ?: "")
            put("syncedLyrics", syncedText)
            put("plainLyrics", plainText)
            put("text", cleanJsonStr(best, "text"))
            put("candidates", arr)
        }
    }

    @JavascriptInterface
    fun notifyUiReady() {
        activity.uiBooted = true
        activity.dispatchPendingDeepLink()
    }

    @JavascriptInterface
    fun getAppBrandingJson(): String {
        return JSONObject().apply {
            put("appName", "lucent")
            put("logoId", "lucent")
            put("lucentLogoUrl", activity.encodeDrawableDataUri(R.drawable.brand_preview_lucent))
        }.toString()
    }

    @JavascriptInterface
    fun setAppBranding(appName: String, logoId: String) {
        activity.runOnUiThread {
            activity.applyLauncherAlias("lucent", "lucent")
        }
    }

    @JavascriptInterface
    fun saveResumeStateJson(json: String) {
        try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                .edit()
                .putString("resume_playback_state_v1", json)
                .apply()
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun loadResumeStateJson(): String {
        return try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                .getString("resume_playback_state_v1", "") ?: ""
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun getDownloadedTrackIds(): String {
        val arr = JSONArray()
        try {
            val dir = File(activity.filesDir, "offline_tracks")
            if (dir.exists()) {
                dir.listFiles()?.forEach { f ->
                    if (f.isFile && f.length() > 1024 && f.name.endsWith(".mp3")) {
                        arr.put(f.name.removeSuffix(".mp3"))
                    }
                }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        return arr.toString()
    }

    @JavascriptInterface
    fun getOfflineAudioUri(trackId: String): String {
        return try {
            val safeId = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "")
            if (safeId.isEmpty()) return ""
            val file = File(File(activity.filesDir, "offline_tracks"), "$safeId.mp3")
            if (!file.exists() || file.length() <= 1024 || file.length() > 12 * 1024 * 1024) return ""
            val bytes = file.readBytes()
            "data:audio/mpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun deleteOfflineAudio(trackId: String): Boolean {
        return try {
            val safeId = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "")
            val file = File(File(activity.filesDir, "offline_tracks"), "$safeId.mp3")
            !file.exists() || file.delete()
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun downloadAudioTrack(audioUrl: String, trackId: String, title: String, artist: String, callbackId: String) {
        activity.ioExecutor.execute {
            val res = JSONObject()
            try {
                val safeId = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "")
                if (safeId.isEmpty() || audioUrl.isBlank()) {
                    throw IllegalArgumentException("Missing audio source")
                }
                val conn = (URL(audioUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 15000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", MainActivity.USER_AGENT)
                }
                if (conn.responseCode !in 200..299) {
                    throw IllegalStateException("HTTP ${conn.responseCode}")
                }
                val bytes = conn.inputStream.use { it.readBytes() }
                conn.disconnect()
                if (bytes.size < 1024) {
                    throw IllegalStateException("Audio payload empty")
                }
                val offDir = File(activity.filesDir, "offline_tracks").apply { mkdirs() }
                File(offDir, "$safeId.mp3").writeBytes(bytes)
                val limitMb = activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                    .getInt("offline_cache_limit_mb", 500).coerceIn(50, 10240)
                pruneOfflineCacheMbInternal(limitMb)

                // Also export copy into Android public Downloads folder for user convenience
                val safeFileName = ("$title - $artist".replace(Regex("[\\\\/:*?\"<>|]"), "_").trim().take(60).ifEmpty { safeId }) + ".mp3"
                var exported = false
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val cv = ContentValues().apply {
                            put(MediaStore.Downloads.DISPLAY_NAME, safeFileName)
                            put(MediaStore.Downloads.MIME_TYPE, "audio/mpeg")
                            put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/Lucent")
                        }
                        val resolver = activity.contentResolver
                        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv)
                        if (uri != null) {
                            resolver.openOutputStream(uri)?.use { it.write(bytes) }
                            exported = true
                        }
                    } else {
                        @Suppress("DEPRECATION")
                        val dlDir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Lucent").apply { mkdirs() }
                        FileOutputStream(File(dlDir, safeFileName)).use { it.write(bytes) }
                        exported = true
                    }
                } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }

                res.put("ok", true)
                res.put("trackId", safeId)
                res.put("sizeBytes", bytes.size)
                res.put("savedToDownloads", exported)
            } catch (ex: Exception) {
                res.put("ok", false)
                res.put("error", ex.message ?: "Download failed")
            }
            val qId = JSONObject.quote(callbackId)
            val qPayload = JSONObject.quote(res.toString())
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__mpOnDownloadDone && window.__mpOnDownloadDone($qId, $qPayload)",
                    null
                )
            }
        }
    }

    @JavascriptInterface
    fun updateWidgetLyric(lyricLine: String) {
        try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
                .putString("widget_lyric", lyricLine)
                .apply()
            WidgetRenderer.refreshAll(activity)
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun updateWidgetDataJson(json: String) {
        try {
            val obj = JSONObject(json)
            val prefs = activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
            prefs.putString("widget_data_json", json)
            if (obj.has("liquidType")) prefs.putString("lg_type", obj.optString("liquidType", "frosted"))
            if (obj.has("liquidBlur")) prefs.putInt("lg_blur", obj.optInt("liquidBlur", 24))
            if (obj.has("liquidRefract")) prefs.putInt("lg_refract", obj.optInt("liquidRefract", 55))
            if (obj.has("lyricActive")) prefs.putString("widget_lyric", obj.optString("lyricActive", ""))
            if (obj.has("lyricNext")) prefs.putString("widget_lyric_next", obj.optString("lyricNext", ""))
            if (obj.has("lyricWordRatio")) prefs.putFloat("widget_lyric_ratio", obj.optDouble("lyricWordRatio", 1.0).toFloat())
            prefs.apply()
            val appCtx = activity.applicationContext
            activity.ioExecutor.execute {
                try { WidgetRenderer.refreshAll(appCtx, force = true) } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun updateWidgetLyricState(lyricActive: String, lyricNext: String, wordRatio: Float) {
        try {
            val cleanCur = lyricActive.trim()
            val cleanNext = lyricNext.trim()
            val cleanRatio = wordRatio.coerceIn(0f, 1f)
            val bucket = (cleanRatio * 10f).toInt()
            val sig = "$cleanCur|$cleanNext|$bucket"
            if (sig == activity.lastWidgetLyricSig) return
            activity.lastWidgetLyricSig = sig
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
                .putString("widget_lyric", cleanCur)
                .putString("widget_lyric_next", cleanNext)
                .putFloat("widget_lyric_ratio", cleanRatio)
                .apply()
            val appCtx = activity.applicationContext
            activity.ioExecutor.execute {
                try { WidgetRenderer.refreshLyricsOnly(appCtx) } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun getWidgetConfigJson(): String {
        return WidgetRenderer.getDefaultConfig(activity).toJson()
    }

    @JavascriptInterface
    fun saveWidgetConfigJson(json: String) {
        try {
            val cur = WidgetRenderer.getDefaultConfig(activity)
            val parsed = WidgetConfig.fromJson(json, cur.style)
            WidgetRenderer.saveDefaultConfig(activity, parsed)
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun pinWidgetStyle(style: String): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val mgr = android.appwidget.AppWidgetManager.getInstance(activity)
                if (!mgr.isRequestPinAppWidgetSupported) return false
                val cls = when (style) {
                    WidgetConfig.STYLE_VINYL_WIDE -> VinylWidgetProvider::class.java
                    WidgetConfig.STYLE_MUJI_CD -> MujiCdWidgetProvider::class.java
                    WidgetConfig.STYLE_VINYL_SQUARE -> SquareVinylWidgetProvider::class.java
                    WidgetConfig.STYLE_STATS -> StatsWidgetProvider::class.java
                    WidgetConfig.STYLE_MUSIC_QUOTE -> QuoteWidgetProvider::class.java
                    WidgetConfig.STYLE_LYRICS_PREVIEW -> LyricsWidgetProvider::class.java
                    WidgetConfig.STYLE_RECENT_PLAYED -> RecentWidgetProvider::class.java
                    WidgetConfig.STYLE_PLAYLIST -> PlaylistWidgetProvider::class.java
                    WidgetConfig.STYLE_LISTEN_HISTORY -> HistoryWidgetProvider::class.java
                    else -> PlayerWidgetProvider::class.java
                }
                val provider = ComponentName(activity, cls)
                mgr.requestPinAppWidget(provider, null, null)
            } else {
                false
            }
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun restartApp() {
        activity.runOnUiThread {
            try {
                activity.mainHandler.removeCallbacksAndMessages(null)
                activity.pauseNative8dOrbit(resetBalance = true)
                activity.releaseNativeAudioFx()
                activity.lastNativeFxSig = ""
                activity.lastWidgetNotifSig = ""
                activity.lastWidgetLyricSig = ""
                val wv = activity.webViewRef
                if (wv != null) {
                    wv.stopLoading()
                    wv.clearCache(false)
                    wv.reload()
                } else {
                    val launchIntent = activity.packageManager.getLaunchIntentForPackage(activity.packageName)
                        ?: Intent(activity, MainActivity::class.java)
                    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                    activity.startActivity(launchIntent)
                }
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    @JavascriptInterface
    fun fetchRecapPreview(title: String, artist: String, weekKey: String = ""): String {
        val rawTitle = title.trim()
        val rawArtist = artist.trim()
        if (rawTitle.isEmpty()) {
            return JSONObject().put("ok", false).put("error", "Empty title").toString()
        }
        val safeWeek = if (weekKey.trim().matches(Regex("^\\d{4}-\\d{2}-\\d{2}$"))) weekKey.trim() else "current"
        val cleanTitle = rawTitle
            .replace(Regex("""\s*[\(\[][^)\]]*(?:from|feat|ft\.|remaster|version|edit|soundtrack|original|deluxe|bonus|live)[^)\]]*[\)\]]""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""\s*-\s*(?:from|remaster|single|version|live|edit|acoustic).*$""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""\s+"""), " ")
            .trim()
            .ifEmpty { rawTitle }
        val primaryArtist = rawArtist
            .split(Regex("""[,&/]|\b(?:feat\.?|ft\.?|x)\b""", RegexOption.IGNORE_CASE))
            .firstOrNull()?.trim() ?: ""

        val keyInput = "${cleanTitle.lowercase(Locale.US)}|${primaryArtist.lowercase(Locale.US)}"
        val safeKey = try {
            val md = java.security.MessageDigest.getInstance("SHA-256")
            md.digest(keyInput.toByteArray(StandardCharsets.UTF_8))
                .joinToString("") { "%02x".format(it) }
                .take(24)
        } catch (_: Exception) {
            keyInput.hashCode().toUInt().toString(16).padStart(8, '0').repeat(3)
        }

        val rootDir = File(activity.cacheDir, "recap_previews")
        val dir = File(rootDir, safeWeek)
        if (!dir.exists()) dir.mkdirs()
        val destFile = File(dir, "$safeKey.m4a")
        val serveUrl = "https://open.spotify.com/__recap_preview/$safeWeek/$safeKey.m4a"
        if (destFile.exists() && destFile.length() > 8192L) {
            return JSONObject()
                .put("ok", true)
                .put("cached", true)
                .put("trimmed", true)
                .put("key", safeKey)
                .put("weekKey", safeWeek)
                .put("url", serveUrl)
                .put("bytes", destFile.length())
                .put("trackName", rawTitle)
                .put("artistName", rawArtist)
                .toString()
        }

        val queryTerm = if (primaryArtist.isNotEmpty()) "$cleanTitle $primaryArtist" else cleanTitle
        val match = searchItunesPreview(queryTerm, "IN", cleanTitle, primaryArtist)
            ?: searchItunesPreview(queryTerm, null, cleanTitle, primaryArtist)
            ?: (if (primaryArtist.isNotEmpty()) searchItunesPreview(cleanTitle, "IN", cleanTitle, primaryArtist) else null)
            ?: return JSONObject().put("ok", false).put("error", "Preview not found").toString()

        val previewUrl = match.optString("previewUrl", "")
        if (!isAllowedPreviewHost(previewUrl)) {
            return JSONObject().put("ok", false).put("error", "Disallowed preview host").toString()
        }

        val tmpRaw = File(dir, "$safeKey.raw.tmp")
        val tmpTrim = File(dir, "$safeKey.trim.m4a")
        val targetDurUs = 10_000_000L
        return try {
            // Method 2: fetch only first ~370 KB via HTTP Range (~10-11s of faststart AAC), then losslessly remux to a valid 10s .m4a
            var netBytes = downloadPreviewToFile(previewUrl, tmpRaw, 379_999, 420 * 1024)
            var trimRes = if (netBytes > 16384L) trimM4aClip(tmpRaw, tmpTrim, targetDurUs) else (-1L to "range_small:$netBytes")
            var durMs = trimRes.first
            var trimErr = trimRes.second
            var trimmed = durMs > 0L

            if (!trimmed) {
                // Fallback for non-faststart MP4 or rejected partial container: download full preview, then trim locally
                try { tmpRaw.delete() } catch (_: Exception) {}
                netBytes = downloadPreviewToFile(previewUrl, tmpRaw, null, 2 * 1024 * 1024)
                if (netBytes < 8192L) {
                    return JSONObject().put("ok", false).put("error", "Download failed").put("trimErr", trimErr).toString()
                }
                trimRes = trimM4aClip(tmpRaw, tmpTrim, targetDurUs)
                durMs = trimRes.first
                trimErr = "range($trimErr)|full(${trimRes.second})"
                trimmed = durMs > 0L
            }

            val winner = if (trimmed && tmpTrim.exists() && tmpTrim.length() > 8192L) tmpTrim else tmpRaw
            if (destFile.exists()) destFile.delete()
            if (!winner.renameTo(destFile)) {
                winner.copyTo(destFile, overwrite = true)
                winner.delete()
            }
            JSONObject()
                .put("ok", true)
                .put("cached", false)
                .put("trimmed", trimmed)
                .put("trimErr", if (trimmed) "" else trimErr)
                .put("netBytes", netBytes)
                .put("key", safeKey)
                .put("weekKey", safeWeek)
                .put("url", serveUrl)
                .put("bytes", destFile.length())
                .put("trackName", match.optString("trackName", rawTitle))
                .put("artistName", match.optString("artistName", rawArtist))
                .put("durationMs", if (trimmed) durMs else match.optLong("trackTimeMillis", 30000L))
                .toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", e.message ?: "Download failed").toString()
        } finally {
            try { tmpRaw.delete() } catch (_: Exception) {}
            try { tmpTrim.delete() } catch (_: Exception) {}
        }
    }

    private fun normalizePreviewMatch(s: String): String =
        s.lowercase(Locale.US)
            .replace(Regex("""\s*[\(\[][^)\]]*[\)\]]"""), "")
            .replace(Regex("""[^a-z0-9\s]"""), " ")
            .replace(Regex("""\s+"""), " ")
            .trim()

    private fun isAllowedPreviewHost(urlStr: String): Boolean {
        return try {
            val u = Uri.parse(urlStr)
            val scheme = u.scheme?.lowercase(Locale.US) ?: ""
            val host = u.host?.lowercase(Locale.US) ?: ""
            scheme == "https" && (
                host == "audio-ssl.itunes.apple.com" ||
                host.endsWith(".itunes.apple.com") ||
                host.endsWith(".mzstatic.com")
            )
        } catch (_: Exception) { false }
    }

    private fun downloadPreviewToFile(urlStr: String, targetFile: File, rangeEndBytes: Int?, maxBytes: Int): Long {
        var conn: HttpURLConnection? = null
        return try {
            val c = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                instanceFollowRedirects = true
                connectTimeout = 7000
                readTimeout = 10000
                setRequestProperty("User-Agent", "LucentMusic/1.0 (Android)")
                if (rangeEndBytes != null && rangeEndBytes > 0) {
                    setRequestProperty("Range", "bytes=0-$rangeEndBytes")
                }
            }
            conn = c
            if (c.responseCode !in 200..299) return -1L
            val finalHost = c.url?.host?.lowercase(Locale.US) ?: ""
            if (!(finalHost == "audio-ssl.itunes.apple.com" || finalHost.endsWith(".itunes.apple.com") || finalHost.endsWith(".mzstatic.com"))) {
                return -1L
            }
            var total = 0L
            val buf = ByteArray(16384)
            c.inputStream.use { inp ->
                FileOutputStream(targetFile).use { out ->
                    while (true) {
                        val remain = maxBytes.toLong() - total
                        if (remain <= 0L) break
                        val n = inp.read(buf, 0, minOf(buf.size.toLong(), remain).toInt())
                        if (n <= 0) break
                        out.write(buf, 0, n)
                        total += n.toLong()
                    }
                    out.flush()
                }
            }
            total
        } catch (_: Exception) {
            try { targetFile.delete() } catch (_: Exception) {}
            -1L
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    private fun patchTruncatedMdatSize(file: File) {
        try {
            java.io.RandomAccessFile(file, "rw").use { raf ->
                val len = raf.length()
                var off = 0L
                val hdr = ByteArray(8)
                while (off + 8L <= len) {
                    raf.seek(off)
                    if (raf.read(hdr) != 8) break
                    val sz = ((hdr[0].toLong() and 0xFF) shl 24) or
                        ((hdr[1].toLong() and 0xFF) shl 16) or
                        ((hdr[2].toLong() and 0xFF) shl 8) or
                        (hdr[3].toLong() and 0xFF)
                    val type = String(hdr, 4, 4, StandardCharsets.US_ASCII)
                    if (type == "mdat") {
                        if (off + sz > len && len - off > 16L) {
                            val newSz = (len - off).toInt()
                            raf.seek(off)
                            raf.writeInt(newSz)
                        }
                        break
                    }
                    if (sz < 8L) break
                    off += sz
                }
            }
        } catch (_: Exception) {}
    }

    private fun trimM4aClip(srcFile: File, dstFile: File, maxUs: Long): Pair<Long, String> {
        var extractor: android.media.MediaExtractor? = null
        var muxer: android.media.MediaMuxer? = null
        var muxerStarted = false
        var stage = "init"
        return try {
            patchTruncatedMdatSize(srcFile)
            stage = "setDataSource"
            val ex = android.media.MediaExtractor()
            extractor = ex
            ex.setDataSource(srcFile.absolutePath)
            stage = "findTrack"
            var audioTrackIdx = -1
            var rawFmt: android.media.MediaFormat? = null
            for (i in 0 until ex.trackCount) {
                val f = ex.getTrackFormat(i)
                val mime = f.getString(android.media.MediaFormat.KEY_MIME) ?: ""
                if (mime.startsWith("audio/")) {
                    audioTrackIdx = i
                    rawFmt = f
                    break
                }
            }
            if (audioTrackIdx < 0 || rawFmt == null) return -1L to "no_audio_track"
            val mime = rawFmt.getString(android.media.MediaFormat.KEY_MIME) ?: "audio/mp4a-latm"
            val sampleRate = rawFmt.getInteger(android.media.MediaFormat.KEY_SAMPLE_RATE)
            val channelCount = rawFmt.getInteger(android.media.MediaFormat.KEY_CHANNEL_COUNT)
            val cleanFmt = android.media.MediaFormat.createAudioFormat(mime, sampleRate, channelCount)
            if (rawFmt.containsKey("csd-0")) cleanFmt.setByteBuffer("csd-0", rawFmt.getByteBuffer("csd-0"))
            if (rawFmt.containsKey("csd-1")) cleanFmt.setByteBuffer("csd-1", rawFmt.getByteBuffer("csd-1"))
            if (rawFmt.containsKey(android.media.MediaFormat.KEY_AAC_PROFILE)) {
                cleanFmt.setInteger(android.media.MediaFormat.KEY_AAC_PROFILE, rawFmt.getInteger(android.media.MediaFormat.KEY_AAC_PROFILE))
            }
            if (rawFmt.containsKey(android.media.MediaFormat.KEY_BIT_RATE)) {
                cleanFmt.setInteger(android.media.MediaFormat.KEY_BIT_RATE, rawFmt.getInteger(android.media.MediaFormat.KEY_BIT_RATE))
            }
            ex.selectTrack(audioTrackIdx)
            if (dstFile.exists()) dstFile.delete()
            stage = "muxerStart"
            val mx = android.media.MediaMuxer(
                dstFile.absolutePath,
                android.media.MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4
            )
            muxer = mx
            val outTrack = mx.addTrack(cleanFmt)
            mx.start()
            muxerStarted = true
            val maxInput = if (rawFmt.containsKey(android.media.MediaFormat.KEY_MAX_INPUT_SIZE)) {
                rawFmt.getInteger(android.media.MediaFormat.KEY_MAX_INPUT_SIZE).coerceIn(16384, 512 * 1024)
            } else {
                128 * 1024
            }
            val buf = java.nio.ByteBuffer.allocate(maxInput)
            val info = android.media.MediaCodec.BufferInfo()
            var firstPts = -1L
            var lastOutPts = 0L
            var sampleCount = 0
            stage = "copySamples"
            while (true) {
                buf.clear()
                val size = ex.readSampleData(buf, 0)
                if (size < 0) break
                val pts = ex.sampleTime
                if (pts >= 0L) {
                    if (firstPts < 0L) firstPts = pts
                    val outPts = (pts - firstPts).coerceAtLeast(0L)
                    if (outPts > maxUs) break
                    buf.position(0)
                    buf.limit(size)
                    info.set(
                        0,
                        size,
                        outPts,
                        if ((ex.sampleFlags and android.media.MediaExtractor.SAMPLE_FLAG_SYNC) != 0) {
                            android.media.MediaCodec.BUFFER_FLAG_KEY_FRAME
                        } else 0
                    )
                    mx.writeSampleData(outTrack, buf, info)
                    lastOutPts = outPts
                    sampleCount++
                }
                if (!ex.advance()) break
            }
            stage = "muxerStop"
            mx.stop()
            muxerStarted = false
            if (sampleCount >= 20 && lastOutPts >= 3_000_000L && dstFile.exists() && dstFile.length() > 8192L) {
                (lastOutPts / 1000L) to ""
            } else {
                try { dstFile.delete() } catch (_: Exception) {}
                -1L to "short(samples=$sampleCount,lastMs=${lastOutPts / 1000L},len=${dstFile.length()})"
            }
        } catch (e: Exception) {
            try { dstFile.delete() } catch (_: Exception) {}
            -1L to "$stage:${e.javaClass.simpleName}:${e.message ?: ""}"
        } finally {
            try { if (muxerStarted) muxer?.stop() } catch (_: Exception) {}
            try { muxer?.release() } catch (_: Exception) {}
            try { extractor?.release() } catch (_: Exception) {}
        }
    }

    private fun searchItunesPreview(term: String, country: String?, cleanTitle: String, primaryArtist: String): JSONObject? {
        var conn: HttpURLConnection? = null
        return try {
            val encoded = URLEncoder.encode(term, "UTF-8")
            val cParam = if (!country.isNullOrBlank()) "&country=$country" else ""
            val searchUrl = "https://itunes.apple.com/search?term=$encoded&entity=song&limit=6$cParam"
            val c = (URL(searchUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 6000
                readTimeout = 8000
                setRequestProperty("User-Agent", "LucentMusic/1.0 (Android)")
                setRequestProperty("Accept", "application/json")
            }
            conn = c
            if (c.responseCode !in 200..299) return null
            val body = c.inputStream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() } ?: return null
            val results = JSONObject(body).optJSONArray("results") ?: return null
            val normT = normalizePreviewMatch(cleanTitle)
            val normA = normalizePreviewMatch(primaryArtist)
            var bestObj: JSONObject? = null
            var bestScore = -1
            for (idx in 0 until results.length()) {
                val item = results.optJSONObject(idx) ?: continue
                val pUrl = item.optString("previewUrl", "")
                if (pUrl.isEmpty() || !isAllowedPreviewHost(pUrl)) continue
                val rT = normalizePreviewMatch(item.optString("trackName", ""))
                val rA = normalizePreviewMatch(item.optString("artistName", ""))
                var score = 1
                if (normT.isNotEmpty() && rT == normT) score += 10
                else if (normT.isNotEmpty() && (rT.contains(normT) || normT.contains(rT))) score += 6
                if (normA.isNotEmpty() && (rA.contains(normA) || normA.contains(rA))) score += 7
                else if (normA.isNotEmpty()) {
                    val firstWord = normA.split(' ').firstOrNull { it.length >= 3 } ?: ""
                    if (firstWord.isNotEmpty() && rA.contains(firstWord)) score += 3
                }
                if (score > bestScore) {
                    bestScore = score
                    bestObj = item
                }
            }
            if (bestObj != null && (bestScore >= 6 || normT.isEmpty())) bestObj else null
        } catch (_: Exception) {
            null
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    @JavascriptInterface
    fun pruneRecapPreviews(keepWeekKey: String): Int = activity.pruneRecapPreviewsForWeek(keepWeekKey)

    @JavascriptInterface
    fun clearRecapPreviews(): Int = activity.clearRecapPreviewsCache()

    @JavascriptInterface
    fun nativeHttpGet(urlStr: String): String {
        val trimmed = urlStr.trim()
        val allowed = trimmed.startsWith("https://api.stats.fm/") ||
            trimmed.startsWith("https://ws.audioscrobbler.com/") ||
            trimmed.startsWith("https://translate.googleapis.com/") ||
            trimmed.startsWith("https://inputtools.google.com/")
        if (!allowed) {
            return JSONObject().put("ok", false).put("status", 403).put("error", "Host not allowed").toString()
        }
        val isGoogle = trimmed.startsWith("https://translate.googleapis.com/") || trimmed.startsWith("https://inputtools.google.com/")
        val future = activity.ioExecutor.submit(Callable {
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(trimmed).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 7000
                    readTimeout = 8000
                    setRequestProperty("User-Agent", if (isGoogle) "BitChord/1.7.1" else "LucentMusic/1.0 (Android)")
                    setRequestProperty("Accept", "application/json")
                }
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
                val body = stream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() } ?: ""
                JSONObject().put("ok", code in 200..299).put("status", code).put("body", body).toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("status", 0).put("error", e.message ?: "Request failed").toString()
            } finally {
                try { conn?.disconnect() } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
        })
        return try {
            future.get(10L, TimeUnit.SECONDS)
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("status", 0).put("error", e.message ?: "Timeout").toString()
        }
    }

    @JavascriptInterface
    fun nativeHttpPostForm(urlStr: String, formJson: String): String {
        val trimmed = urlStr.trim()
        val allowed = trimmed.startsWith("https://translate.googleapis.com/") ||
            trimmed.startsWith("https://inputtools.google.com/")
        if (!allowed) {
            return JSONObject().put("ok", false).put("status", 403).put("error", "Host not allowed").toString()
        }
        val future = activity.ioExecutor.submit(Callable {
            var conn: HttpURLConnection? = null
            try {
                val params = JSONObject(formJson.ifBlank { "{}" })
                val encoded = StringBuilder()
                val keys = params.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    val v = params.optString(k, "")
                    if (encoded.isNotEmpty()) encoded.append('&')
                    encoded.append(java.net.URLEncoder.encode(k, "UTF-8"))
                    encoded.append('=')
                    encoded.append(java.net.URLEncoder.encode(v, "UTF-8"))
                }
                val postBytes = encoded.toString().toByteArray(StandardCharsets.UTF_8)
                conn = (URL(trimmed).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    doOutput = true
                    connectTimeout = 6000
                    readTimeout = 10000
                    setRequestProperty("User-Agent", "BitChord/1.7.1")
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
                    setFixedLengthStreamingMode(postBytes.size)
                }
                conn.outputStream.use { it.write(postBytes) }
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
                val body = stream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() } ?: ""
                JSONObject().put("ok", code in 200..299).put("status", code).put("body", body).toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("status", 0).put("error", e.message ?: "POST failed").toString()
            } finally {
                try { conn?.disconnect() } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
        })
        return try {
            future.get(12L, TimeUnit.SECONDS)
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("status", 0).put("error", e.message ?: "Timeout").toString()
        }
    }

    @JavascriptInterface
    fun cacheAudioTrack(audioUrl: String, trackId: String, callbackId: String) {
        activity.ioExecutor.execute {
            val res = JSONObject()
            try {
                val safeId = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "")
                if (safeId.isEmpty() || audioUrl.isBlank()) throw IllegalArgumentException("Missing audio source")
                val offDir = File(activity.filesDir, "offline_tracks").apply { mkdirs() }
                val dest = File(offDir, "$safeId.mp3")
                if (dest.exists() && dest.length() > 4096) {
                    dest.setLastModified(System.currentTimeMillis())
                    res.put("ok", true)
                    res.put("cached", true)
                    res.put("sizeBytes", dest.length())
                } else {
                    val conn = (URL(audioUrl).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 7000
                        readTimeout = 15000
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", MainActivity.USER_AGENT)
                    }
                    if (conn.responseCode !in 200..299) throw IllegalStateException("HTTP ${conn.responseCode}")
                    val bytes = conn.inputStream.use { it.readBytes() }
                    conn.disconnect()
                    if (bytes.size < 2048 || bytes.size > 32 * 1024 * 1024) throw IllegalStateException("Skip cache size")
                    dest.writeBytes(bytes)
                    val limitMb = activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                        .getInt("offline_cache_limit_mb", 500).coerceIn(50, 10240)
                    pruneOfflineCacheMbInternal(limitMb)
                    res.put("ok", true)
                    res.put("cached", true)
                    res.put("sizeBytes", bytes.size)
                }
                res.put("trackId", safeId)
                res.put("stats", JSONObject(getOfflineCacheStatsJson()))
            } catch (ex: Exception) {
                res.put("ok", false)
                res.put("error", ex.message ?: "Cache failed")
            }
            val qId = JSONObject.quote(callbackId)
            val qPayload = JSONObject.quote(res.toString())
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__mpOnCacheDone && window.__mpOnCacheDone($qId, $qPayload)",
                    null
                )
            }
        }
    }

    private fun fetchJsonStrQuick(urlStr: String, timeoutMs: Int = 8000): String {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36")
        }
        return try {
            if (conn.responseCode !in 200..299) "" else conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            try { conn.disconnect() } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    @JavascriptInterface
    fun resolveAndCacheAudioTrack(trackId: String, audioUrl: String, title: String, artist: String, callbackId: String) {
        activity.ioExecutor.execute {
            val res = JSONObject()
            try {
                val safeId = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "")
                if (safeId.isEmpty()) throw IllegalArgumentException("Invalid trackId")
                val offDir = File(activity.filesDir, "offline_tracks").apply { mkdirs() }
                val dest = File(offDir, "$safeId.mp3")
                if (dest.exists() && dest.length() > 4096) {
                    dest.setLastModified(System.currentTimeMillis())
                    res.put("ok", true)
                    res.put("cached", true)
                    res.put("source", "disk")
                    res.put("sizeBytes", dest.length())
                } else {
                    var candidateUrl = if (audioUrl.startsWith("http")) audioUrl else ""
                    var resolvedSource = if (candidateUrl.isNotBlank()) "direct" else ""
                    val qTitle = title.replace(Regex("\\([^)]*\\)|\\[[^\\]]*\\]"), " ").trim()
                    val mainArtist = artist.split(",").firstOrNull()?.trim() ?: ""
                    val cleanQuery = "$qTitle $mainArtist".trim()

                    if (candidateUrl.isBlank() && cleanQuery.isNotBlank()) {
                        val encodedQ = URLEncoder.encode(cleanQuery, "UTF-8")
                        val saavnEndpoints = listOf(
                            "https://saavn.dev/api/search/songs?query=$encodedQ&limit=4",
                            "https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=$encodedQ&limit=4"
                        )
                        for (ep in saavnEndpoints) {
                            if (candidateUrl.isNotBlank()) break
                            try {
                                val raw = fetchJsonStrQuick(ep, 6500)
                                if (raw.isBlank()) continue
                                val root = JSONObject(raw)
                                val results = root.optJSONObject("data")?.optJSONArray("results")
                                    ?: root.optJSONArray("results")
                                if (results != null && results.length() > 0) {
                                    for (i in 0 until results.length()) {
                                        val item = results.optJSONObject(i) ?: continue
                                        val dls = item.optJSONArray("downloadUrl")
                                        if (dls != null && dls.length() > 0) {
                                            var bestUrl = ""
                                            var bestQual = -1
                                            for (j in 0 until dls.length()) {
                                                val dObj = dls.optJSONObject(j) ?: continue
                                                val u = dObj.optString("url", dObj.optString("link", ""))
                                                if (!u.startsWith("http")) continue
                                                val qNum = dObj.optString("quality", "").replace(Regex("[^0-9]"), "").toIntOrNull() ?: 96
                                                if (qNum > bestQual) { bestQual = qNum; bestUrl = u }
                                            }
                                            if (bestUrl.isNotBlank()) {
                                                candidateUrl = bestUrl
                                                resolvedSource = "lossless-cache (${bestQual}kbps)"
                                                break
                                            }
                                        }
                                    }
                                }
                            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                        }
                    }

                    if (candidateUrl.isBlank() && cleanQuery.isNotBlank()) {
                        try {
                            val encodedQ = URLEncoder.encode(cleanQuery, "UTF-8")
                            val raw = fetchJsonStrQuick("https://itunes.apple.com/search?media=music&entity=song&limit=3&term=$encodedQ", 6500)
                            if (raw.isNotBlank()) {
                                val results = JSONObject(raw).optJSONArray("results")
                                if (results != null) {
                                    for (i in 0 until results.length()) {
                                        val pUrl = results.optJSONObject(i)?.optString("previewUrl", "") ?: ""
                                        if (pUrl.startsWith("http")) {
                                            candidateUrl = pUrl
                                            resolvedSource = "aac-cache"
                                            break
                                        }
                                    }
                                }
                            }
                        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                    }

                    if (candidateUrl.isBlank()) throw IllegalStateException("No downloadable audio stream found for \"$title\"")
                    val conn = (URL(candidateUrl).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 9000
                        readTimeout = 25000
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", MainActivity.USER_AGENT)
                    }
                    if (conn.responseCode !in 200..299) throw IllegalStateException("HTTP ${conn.responseCode}")
                    val bytes = conn.inputStream.use { it.readBytes() }
                    conn.disconnect()
                    if (bytes.size < 4096 || bytes.size > 48 * 1024 * 1024) throw IllegalStateException("Invalid audio payload (${bytes.size}B)")
                    dest.writeBytes(bytes)
                    val limitMb = activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                        .getInt("offline_cache_limit_mb", 500).coerceIn(50, 10240)
                    pruneOfflineCacheMbInternal(limitMb)
                    res.put("ok", true)
                    res.put("cached", true)
                    res.put("source", resolvedSource)
                    res.put("sizeBytes", bytes.size)
                }
                res.put("trackId", safeId)
                res.put("stats", JSONObject(getOfflineCacheStatsJson()))
            } catch (ex: Exception) {
                res.put("ok", false)
                res.put("trackId", trackId)
                res.put("error", ex.message ?: "Download failed")
            }
            val qId = JSONObject.quote(callbackId)
            val qPayload = JSONObject.quote(res.toString())
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__mpOnCacheDone && window.__mpOnCacheDone($qId, $qPayload)",
                    null
                )
            }
        }
    }

    @JavascriptInterface
    fun getOfflineTrackDetailsJson(): String {
        val arr = JSONArray()
        try {
            val dir = File(activity.filesDir, "offline_tracks")
            if (dir.exists()) {
                dir.listFiles()?.filter { it.isFile && it.length() > 0 && it.name.endsWith(".mp3") }
                    ?.sortedByDescending { it.lastModified() }
                    ?.forEach { f ->
                        val id = f.name.removeSuffix(".mp3")
                        arr.put(JSONObject().apply {
                            put("id", id)
                            put("sizeBytes", f.length())
                            put("modifiedMs", f.lastModified())
                        })
                    }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        return arr.toString()
    }

    @JavascriptInterface
    fun saveImageDataUrl(dataUrl: String, fileName: String): Boolean {
        val cleanB64 = dataUrl.substringAfter("base64,", "")
        if (cleanB64.isBlank()) return false
        val baseName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "lucent_${System.currentTimeMillis()}.png" }
        val safeName = if (baseName.endsWith(".png", ignoreCase = true) || baseName.endsWith(".jpg", ignoreCase = true)) baseName else "$baseName.png"
        activity.ioExecutor.execute {
            var ok = false
            var errMsg = ""
            try {
                val bytes = Base64.decode(cleanB64, Base64.DEFAULT)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val cv = ContentValues().apply {
                        put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
                        put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                        put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Lucent")
                        put(MediaStore.Images.Media.IS_PENDING, 1)
                    }
                    val resolver = activity.contentResolver
                    val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv)
                    if (uri != null) {
                        resolver.openOutputStream(uri)?.use { it.write(bytes) }
                        cv.clear()
                        cv.put(MediaStore.Images.Media.IS_PENDING, 0)
                        resolver.update(uri, cv, null, null)
                        ok = true
                    }
                } else {
                    @Suppress("DEPRECATION")
                    val picDir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "Lucent").apply { mkdirs() }
                    val outFile = File(picDir, safeName)
                    FileOutputStream(outFile).use { it.write(bytes) }
                    ok = true
                }
            } catch (ex: Exception) {
                errMsg = ex.message ?: "Save failed"
            }
            val qName = JSONObject.quote(safeName)
            val qErr = JSONObject.quote(errMsg)
            activity.runOnUiThread {
                activity.webViewRef?.evaluateJavascript(
                    "window.__mpOnImageSaved && window.__mpOnImageSaved($ok, $qName, $qErr)",
                    null
                )
            }
        }
        return true
    }

    @JavascriptInterface
    fun shareImageDataUrl(dataUrl: String, caption: String) {
        activity.ioExecutor.execute {
            try {
                val cleanB64 = dataUrl.substringAfter("base64,", "")
                if (cleanB64.isBlank()) return@execute
                val bytes = Base64.decode(cleanB64, Base64.DEFAULT)
                val dir = File(activity.cacheDir, "shared").apply { mkdirs() }
                dir.listFiles()?.filter { it.isFile && System.currentTimeMillis() - it.lastModified() > 86400000L }?.forEach { it.delete() }
                val outFile = File(dir, "lucent_card_${System.currentTimeMillis()}.png")
                FileOutputStream(outFile).use { it.write(bytes) }
                val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", outFile)
                activity.runOnUiThread {
                    val intent = Intent(Intent.ACTION_SEND).apply {
                        type = "image/png"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        if (caption.isNotBlank()) putExtra(Intent.EXTRA_TEXT, caption)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    activity.startActivity(Intent.createChooser(intent, "Share via Lucent"))
                }
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    @JavascriptInterface
    fun setHardwareControls(shakeSkip: Boolean) {
        activity.shakeSkipEnabled = shakeSkip
        activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
            .putBoolean("hw_shake_skip", shakeSkip)
            .apply()
        activity.runOnUiThread {
            activity.updateShakeSensorRegistration()
        }
    }

    @JavascriptInterface
    fun getHardwareControlsJson(): String {
        val prefs = activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        return JSONObject().apply {
            put("shakeSkip", prefs.getBoolean("hw_shake_skip", false))
        }.toString()
    }

    private fun pruneOfflineCacheMbInternal(maxMb: Int): Pair<Int, Long> {
        var removed = 0
        var totalBytes = 0L
        try {
            val limitBytes = maxMb.coerceIn(50, 10240).toLong() * 1024L * 1024L
            val dir = File(activity.filesDir, "offline_tracks")
            if (!dir.exists()) return Pair(0, 0L)
            val files = dir.listFiles()?.filter { it.isFile }?.sortedByDescending { it.lastModified() } ?: return Pair(0, 0L)
            for (f in files) {
                val len = f.length()
                if (totalBytes + len > limitBytes && totalBytes > 0L) {
                    if (f.delete()) removed++
                } else if (len > limitBytes && f.delete()) {
                    removed++
                } else {
                    totalBytes += len
                }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        return Pair(removed, totalBytes)
    }

    @JavascriptInterface
    fun getOfflineCacheStatsJson(): String {
        var trackCount = 0
        var totalBytes = 0L
        try {
            val dir = File(activity.filesDir, "offline_tracks")
            if (dir.exists()) {
                dir.listFiles()?.forEach { f ->
                    if (f.isFile && f.length() > 0) {
                        trackCount++
                        totalBytes += f.length()
                    }
                }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        val limitMb = activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
            .getInt("offline_cache_limit_mb", 500).coerceIn(50, 10240)
        return JSONObject().apply {
            put("trackCount", trackCount)
            put("totalBytes", totalBytes)
            put("totalMb", Math.round((totalBytes / (1024.0 * 1024.0)) * 10.0) / 10.0)
            put("limitMb", limitMb)
        }.toString()
    }

    @JavascriptInterface
    fun setOfflineCacheLimitMb(maxMb: Int): String {
        val clean = maxMb.coerceIn(50, 10240)
        activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
            .putInt("offline_cache_limit_mb", clean)
            .apply()
        val (removed, remainingBytes) = pruneOfflineCacheMbInternal(clean)
        return JSONObject().apply {
            put("removed", removed)
            put("limitMb", clean)
            put("totalBytes", remainingBytes)
            put("totalMb", Math.round((remainingBytes / (1024.0 * 1024.0)) * 10.0) / 10.0)
        }.toString()
    }

    @JavascriptInterface
    fun clearOfflineAudioCache(): Boolean {
        return try {
            val dir = File(activity.filesDir, "offline_tracks")
            dir.listFiles()?.forEach { it.delete() }
            activity.clearRecapPreviewsCache()
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun pruneOfflineCache(maxCount: Int): Int {
        var removed = 0
        try {
            val limit = maxCount.coerceIn(1, 500)
            val dir = File(activity.filesDir, "offline_tracks")
            if (!dir.exists()) return 0
            val files = dir.listFiles()?.filter { it.isFile && it.name.endsWith(".mp3") }
                ?.sortedByDescending { it.lastModified() } ?: return 0
            if (files.size > limit) {
                files.drop(limit).forEach { f ->
                    if (f.delete()) removed++
                }
            }
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        return removed
    }

    @JavascriptInterface
    fun saveStatsJson(json: String) {
        try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
                .putString("listen_stats_v1", json)
                .apply()
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun loadStatsJson(): String {
        return try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                .getString("listen_stats_v1", "") ?: ""
        } catch (_: Exception) { "" }
    }

    @JavascriptInterface
    fun consumePendingDeepLink(): String {
        val dl = activity.pendingDeepLink ?: ""
        activity.pendingDeepLink = null
        return dl
    }

    @JavascriptInterface
    fun pickLocalAudioFolder(): Boolean {
        return try {
            activity.runOnUiThread {
                activity.launchAudioFolderPicker()
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getOfflineAudioHttpUrl(trackId: String): String {
        val safeId = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "")
        if (safeId.isEmpty()) return ""
        val file = File(File(activity.filesDir, "offline_tracks"), "$safeId.mp3")
        return if (file.exists() && file.length() > 1024) {
            "https://open.spotify.com/__offline_audio/$safeId"
        } else {
            ""
        }
    }

    private val proxyExecutor = java.util.concurrent.Executors.newCachedThreadPool()

    @JavascriptInterface
    fun proxyFetch(reqId: String, method: String, url: String, headersJson: String, body: String?) {
        proxyExecutor.execute {
            try {
                val parsed = Uri.parse(url)
                val scheme = parsed.scheme?.lowercase() ?: ""
                val host = parsed.host?.lowercase() ?: ""
                val allowed = scheme == "https" && (
                    host == "open.spotify.com" ||
                    host == "api.spotify.com" ||
                    host == "spclient.wg.spotify.com" ||
                    host.endsWith("-spclient.spotify.com") ||
                    host.endsWith(".spotify.com")
                )
                if (!allowed) {
                    val errJson = org.json.JSONObject().apply { put("error", "Disallowed host") }
                    val js = "window.__mpProxyResolve && window.__mpProxyResolve(${org.json.JSONObject.quote(reqId)}, $errJson)"
                    activity.runOnUiThread { activity.webViewRef?.evaluateJavascript(js, null) }
                    return@execute
                }

                val upperMethod = method.uppercase().ifBlank { "GET" }
                val conn = (java.net.URL(url).openConnection() as java.net.HttpURLConnection).apply {
                    requestMethod = upperMethod
                    connectTimeout = 15000
                    readTimeout = 20000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", MainActivity.DESKTOP_WEB_USER_AGENT)
                    setRequestProperty("Origin", "https://open.spotify.com")
                    setRequestProperty("Referer", "https://open.spotify.com/")
                }

                val cookies = runCatching { android.webkit.CookieManager.getInstance()?.getCookie(url) }.getOrNull()
                if (!cookies.isNullOrBlank()) {
                    conn.setRequestProperty("Cookie", cookies)
                }

                var hasContentType = false
                if (headersJson.isNotBlank()) {
                    val hObj = org.json.JSONObject(headersJson)
                    val keys = hObj.keys()
                    while (keys.hasNext()) {
                        val k = keys.next()
                        val v = hObj.optString(k, "")
                        val kl = k.lowercase()
                        if (kl == "x-requested-with" || kl == "accept-encoding" || kl == "content-length" ||
                            kl == "host" || kl == "connection" || kl.startsWith("sec-")) {
                            continue
                        }
                        if (kl == "content-type" && v.isNotBlank()) hasContentType = true
                        conn.setRequestProperty(k, v)
                    }
                }

                // Strip ad manifest formats during Harmony device registration (Myspoti AdBlock pattern)
                val outboundBody = if (
                    body != null &&
                    activity.adBlockNativeEnabled &&
                    upperMethod == "POST" &&
                    url.substringBefore('?').endsWith("/track-playback/v1/devices")
                ) {
                    activity.stripAdFormatsFromRegistration(body)
                } else {
                    body
                }

                if (outboundBody != null && upperMethod != "GET" && upperMethod != "HEAD") {
                    if (!hasContentType) {
                        conn.setRequestProperty("Content-Type", "application/json")
                    }
                    conn.doOutput = true
                    val bytes = outboundBody.toByteArray(Charsets.UTF_8)
                    conn.setFixedLengthStreamingMode(bytes.size)
                    conn.outputStream.use { it.write(bytes) }
                }

                val statusCode = conn.responseCode
                val statusMsg = conn.responseMessage ?: ""
                val rawBytes = try {
                    val stream = if (statusCode < 400) conn.inputStream else (conn.errorStream ?: conn.inputStream)
                    stream?.use { it.readBytes() } ?: ByteArray(0)
                } catch (_: Exception) {
                    ByteArray(0)
                }
                val bodyText = rawBytes.toString(Charsets.UTF_8)

                val respHeaders = org.json.JSONObject()
                for ((hk, hvList) in conn.headerFields) {
                    if (hk == null || hvList == null) continue
                    val hkl = hk.lowercase()
                    if (hkl == "transfer-encoding" || hkl == "content-encoding" || hkl == "content-length" || hkl == "connection" || hkl == "set-cookie") {
                        continue
                    }
                    respHeaders.put(hk, hvList.joinToString(", "))
                }

                val resObj = org.json.JSONObject().apply {
                    put("status", statusCode)
                    put("statusText", statusMsg)
                    put("headers", respHeaders)
                    put("body", bodyText)
                }
                val js = "window.__mpProxyResolve && window.__mpProxyResolve(${org.json.JSONObject.quote(reqId)}, $resObj)"
                activity.runOnUiThread {
                    try {
                        activity.webViewRef?.evaluateJavascript(js, null)
                    } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                }
            } catch (e: Exception) {
                val errJson = org.json.JSONObject().apply { put("error", e.message ?: "proxy error") }
                val js = "window.__mpProxyResolve && window.__mpProxyResolve(${org.json.JSONObject.quote(reqId)}, $errJson)"
                activity.runOnUiThread {
                    try {
                        activity.webViewRef?.evaluateJavascript(js, null)
                    } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
                }
            }
        }
    }

    private fun isPrivateLocalHost(host: String): Boolean {
        val h = host.lowercase().trim()
        if (h == "localhost" || h == "127.0.0.1" || h == "10.0.2.2" || h == "::1") return true
        if (h.startsWith("192.168.") || h.startsWith("10.")) return true
        if (h.startsWith("172.")) {
            val seg = h.removePrefix("172.").substringBefore('.').toIntOrNull() ?: -1
            if (seg in 16..31) return true
        }
        return false
    }

    private fun emitJsCallback(fnName: String, reqId: String, obj: JSONObject) {
        val js = "window.$fnName && window.$fnName(${JSONObject.quote(reqId)}, $obj)"
        activity.runOnUiThread {
            try {
                activity.webViewRef?.evaluateJavascript(js, null)
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    @JavascriptInterface
    fun checkLocalLlm(reqId: String, endpointUrl: String) {
        proxyExecutor.execute {
            try {
                val clean = endpointUrl.trim().trimEnd('/')
                val tagsUrl = when {
                    clean.endsWith("/api/chat") -> clean.removeSuffix("/api/chat") + "/api/tags"
                    clean.endsWith("/api/generate") -> clean.removeSuffix("/api/generate") + "/api/tags"
                    clean.endsWith("/v1/chat/completions") -> clean.removeSuffix("/v1/chat/completions") + "/v1/models"
                    clean.endsWith("/api") -> "$clean/tags"
                    clean.endsWith("/v1") -> "$clean/models"
                    else -> "$clean/api/tags"
                }
                val parsed = Uri.parse(tagsUrl)
                val scheme = parsed.scheme?.lowercase() ?: ""
                val host = parsed.host?.lowercase() ?: ""
                if ((scheme != "http" && scheme != "https") || !isPrivateLocalHost(host)) {
                    emitJsCallback("__mpLlmResolve", reqId, JSONObject().apply {
                        put("ok", false)
                        put("error", "Local AI URL must point to localhost or LAN IP")
                    })
                    return@execute
                }
                val conn = (URL(tagsUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 3500
                    readTimeout = 4500
                    setRequestProperty("Accept", "application/json")
                }
                val code = conn.responseCode
                val stream = if (code >= 400) conn.errorStream else conn.inputStream
                val txt = stream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() } ?: ""
                conn.disconnect()
                emitJsCallback("__mpLlmResolve", reqId, JSONObject().apply {
                    put("ok", code in 200..299)
                    put("status", code)
                    put("body", txt)
                })
            } catch (e: Exception) {
                emitJsCallback("__mpLlmResolve", reqId, JSONObject().apply {
                    put("ok", false)
                    put("error", e.message ?: "Local AI unreachable")
                })
            }
        }
    }

    @JavascriptInterface
    fun callLocalLlm(reqId: String, endpointUrl: String, model: String, systemPrompt: String, userPrompt: String) {
        proxyExecutor.execute {
            try {
                val clean = endpointUrl.trim()
                val parsed = Uri.parse(clean)
                val scheme = parsed.scheme?.lowercase() ?: ""
                val host = parsed.host?.lowercase() ?: ""
                if ((scheme != "http" && scheme != "https") || !isPrivateLocalHost(host)) {
                    emitJsCallback("__mpLlmResolve", reqId, JSONObject().apply {
                        put("ok", false)
                        put("error", "Local AI URL must point to localhost or LAN IP")
                    })
                    return@execute
                }
                val isOpenAi = clean.contains("/v1/chat/completions")
                val msgs = JSONArray().apply {
                    put(JSONObject().apply { put("role", "system"); put("content", systemPrompt) })
                    put(JSONObject().apply { put("role", "user"); put("content", userPrompt) })
                }
                val payload = JSONObject().apply {
                    put("model", model.ifBlank { "llama3.2" })
                    put("stream", false)
                    if (!isOpenAi) put("format", "json")
                    put("messages", msgs)
                }
                val conn = (URL(clean).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 5000
                    readTimeout = 22000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Accept", "application/json")
                }
                conn.outputStream.use { os ->
                    os.write(payload.toString().toByteArray(StandardCharsets.UTF_8))
                }
                val code = conn.responseCode
                val stream = if (code >= 400) conn.errorStream else conn.inputStream
                val txt = stream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() } ?: ""
                conn.disconnect()
                emitJsCallback("__mpLlmResolve", reqId, JSONObject().apply {
                    put("ok", code in 200..299)
                    put("status", code)
                    put("body", txt)
                })
            } catch (e: Exception) {
                emitJsCallback("__mpLlmResolve", reqId, JSONObject().apply {
                    put("ok", false)
                    put("error", e.message ?: "Local AI call failed")
                })
            }
        }
    }

    @JavascriptInterface
    fun savePrefsJson(json: String) {
        try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
                .putString("app_prefs_json", json)
                .commit()
        } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
    }

    @JavascriptInterface
    fun getPrefsJson(): String {
        return try {
            activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                .getString("app_prefs_json", "") ?: ""
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun prepareLoginUa() {
        activity.runOnUiThread {
            try {
                val wv = activity.webViewRef ?: return@runOnUiThread
                activity.applyUserAgentForMode(wv.settings, useMobile = true)
            } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
        }
    }

    @JavascriptInterface
    fun setAdBlockEnabled(enabled: Boolean) {
        activity.adBlockNativeEnabled = enabled
    }

    @JavascriptInterface
    fun adjustMediaVolume(delta: Int): Boolean {
        return try {
            val am = activity.getSystemService(Context.AUDIO_SERVICE) as? android.media.AudioManager ?: return false
            val dir = if (delta >= 0) android.media.AudioManager.ADJUST_RAISE else android.media.AudioManager.ADJUST_LOWER
            am.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC, dir, android.media.AudioManager.FLAG_SHOW_UI)
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getNetworkType(): String {
        return try {
            val cm = activity.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return "wifi"
            val net = cm.activeNetwork ?: return "none"
            val caps = cm.getNetworkCapabilities(net) ?: return "none"
            when {
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "wifi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
                else -> "other"
            }
        } catch (_: Exception) {
            "wifi"
        }
    }

    @JavascriptInterface
    fun openSystemEqualizer(): Boolean {
        return try {
            val intent = Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL).apply {
                putExtra(AudioEffect.EXTRA_AUDIO_SESSION, 0)
                putExtra(AudioEffect.EXTRA_PACKAGE_NAME, activity.packageName)
                putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC)
            }
            if (intent.resolveActivity(activity.packageManager) != null) {
                activity.startActivity(intent)
                true
            } else {
                false
            }
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun applyNativeAudioFx(preset: String, bassBoost: Boolean, spatialMode: String) {
        activity.mainHandler.post {
            activity.applyNativeHardwareFx(preset, bassBoost, spatialMode, null)
        }
    }

    @JavascriptInterface
    fun applyNativeAudioFxCustom(preset: String, bassBoost: Boolean, spatialMode: String, bandsJson: String) {
        applyNativeAudioFxCustom(preset, bassBoost, spatialMode, bandsJson, activity.current8dSpeed, activity.lastPlayingState)
    }

    @JavascriptInterface
    fun applyNativeAudioFxCustom(
        preset: String,
        bassBoost: Boolean,
        spatialMode: String,
        bandsJson: String,
        speed8d: String,
        playing: Boolean
    ) {
        val customDb = runCatching {
            val arr = JSONArray(bandsJson)
            if (arr.length() >= 10) {
                FloatArray(10) { idx -> arr.optDouble(idx, 0.0).toFloat().coerceIn(-12f, 12f) }
            } else if (arr.length() == 5) {
                val b5 = FloatArray(5) { idx -> arr.optDouble(idx, 0.0).toFloat().coerceIn(-12f, 12f) }
                floatArrayOf(b5[0], b5[0] * 0.85f + b5[1] * 0.15f, b5[1], (b5[1] + b5[2]) * 0.5f, b5[2], (b5[2] + b5[3]) * 0.5f, b5[3], (b5[3] + b5[4]) * 0.5f, b5[4], b5[4])
            } else {
                FloatArray(10) { idx -> arr.optDouble(idx, 0.0).toFloat().coerceIn(-12f, 12f) }
            }
        }.getOrNull()
        activity.current8dSpeed = when (speed8d.lowercase()) {
            "slow", "fast" -> speed8d.lowercase()
            else -> "normal"
        }
        if (playing) activity.lastPlayingState = true
        activity.pendingFxRunnable?.let { activity.mainHandler.removeCallbacks(it) }
        val r = Runnable {
            activity.applyNativeHardwareFx(preset, bassBoost, spatialMode, customDb)
        }
        activity.pendingFxRunnable = r
        activity.mainHandler.postDelayed(r, 35L)
    }

    @JavascriptInterface
    fun getAudioPipelineJson(): String {
        return activity.buildAudioPipelineTelemetryJson()
    }

    @JavascriptInterface
    fun getDisplayRefreshRate(): Float {
        return activity.currentRefreshRateHz
    }

    @JavascriptInterface
    fun getMaxRefreshRate(): Float {
        return activity.maxSupportedRefreshRateHz
    }

    @JavascriptInterface
    fun getSupportedRefreshRatesJson(): String {
        val arr = JSONArray()
        for (r in activity.getSupportedRefreshRatesList()) {
            arr.put(r)
        }
        return JSONObject().apply {
            put("current", activity.currentRefreshRateHz.toDouble())
            put("max", activity.maxSupportedRefreshRateHz.toDouble())
            put("preferred", activity.preferredRefreshHz.toDouble())
            put("supported", arr)
        }.toString()
    }

    @JavascriptInterface
    fun setPreferredRefreshRate(hz: Float) {
        activity.preferredRefreshHz = if (hz > 10f) hz else 0f
        activity.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
            .edit()
            .putFloat("ui_preferred_hz", activity.preferredRefreshHz)
            .apply()
        activity.mainHandler.post {
            activity.applyWindowRefreshRatePreference()
            activity.syncDisplayRefreshRate(true)
        }
    }

    @JavascriptInterface
    fun openExternalUrl(url: String): Boolean {
        val trimmed = url.trim()
        if (!trimmed.startsWith("https://")) return false
        return try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(trimmed)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.runOnUiThread {
                try {
                    activity.startActivity(intent)
                } catch (e: Exception) { Logger.warn("MediaBridge", "Exception: " + (e.message ?: "")) }
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getAppVersionInfoJson(): String {
        return JSONObject().apply {
            put("versionName", BuildConfig.VERSION_NAME)
            put("versionCode", BuildConfig.VERSION_CODE)
            put("repo", "lostagainZ/Lucent-music")
        }.toString()
    }

    @JavascriptInterface
    fun checkForGitHubUpdate(): String = MediaBridgeUpdater.checkForGitHubUpdate()

    @JavascriptInterface
    fun downloadAndInstallApk(apkUrl: String, version: String): Boolean =
        MediaBridgeUpdater.downloadAndInstallApk(activity, apkUrl, version)

    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) = activity.setKeepScreenOn(enabled)

    @JavascriptInterface
    fun setBluetoothAutoplayEnabled(enabled: Boolean) = activity.setBluetoothAutoplayEnabled(enabled)

    @JavascriptInterface
    fun setLockScreenWindowMode(active: Boolean, allowShowWhenLocked: Boolean) =
        activity.setLockScreenWindowMode(active, allowShowWhenLocked)

    @JavascriptInterface
    fun isDeviceKeyguardLocked(): Boolean = activity.isDeviceKeyguardLocked()

    @JavascriptInterface
    fun requestUnlockToExitLockScreen() = activity.requestUnlockToExitLockScreen()

    @JavascriptInterface
    fun canDrawOverlays(): Boolean = activity.canDrawOverlays()

    @JavascriptInterface
    fun openOverlayPermissionSettings() = activity.openOverlayPermissionSettings()

    @JavascriptInterface
    fun openAppInfoSettings() = activity.openAppInfoSettings()

    @JavascriptInterface
    fun setAutoShowOnLockScreen(enabled: Boolean) = activity.setAutoShowOnLockScreen(enabled)

    @JavascriptInterface
    fun saveBackupWithPicker(json: String, fileName: String) = activity.saveBackupWithPicker(json, fileName)

    @JavascriptInterface
    fun openBackupWithPicker() = activity.openBackupWithPicker()

    @JavascriptInterface
    fun dismissLockSplash() = activity.dismissLockSplash()
}
