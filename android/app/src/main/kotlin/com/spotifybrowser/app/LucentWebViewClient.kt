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

internal class LucentWebViewClient(
    private val inner: WebViewClient,
    private val activity: MainActivity
) : WebViewClient() {
    private var mainFrameRetryCount = 0

    private fun isAdAudioHostUrl(url: String): Boolean =
        AdBlockPolicy.isAdAudioHostUrl(url, activity.adBlockNativeEnabled)

    private fun isAdBlockUrl(url: String): Boolean =
        AdBlockPolicy.isAdBlockUrl(url, activity.adBlockNativeEnabled)

    private fun isCookieConsentUrl(url: String): Boolean {
        val lower = url.lowercase()
        val host = try { Uri.parse(lower).host ?: "" } catch (_: Exception) { "" }
        if (host == "cdn.cookielaw.org" || host.endsWith(".cookielaw.org")) return true
        if (host == "geolocation.onetrust.com" || host == "optanon.blob.core.windows.net") return true
        return lower.contains("/otsdkstub") || (host.contains("onetrust") && lower.contains("/consent"))
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val url = request.url?.toString() ?: ""
        if (isCookieConsentUrl(url)) {
            return WebResourceResponse(
                "application/javascript",
                "UTF-8",
                200,
                "OK",
                mapOf(
                    "Access-Control-Allow-Origin" to "*",
                    "Cache-Control" to "public, max-age=3600"
                ),
                ByteArrayInputStream("/* blocked consent */".toByteArray(StandardCharsets.UTF_8))
            )
        }
        if (isAdAudioHostUrl(url)) {
            // Refused like BlockedByClient so Harmony immediately emits jssdk_playback_error and advances past the ad.
            return WebResourceResponse(
                "text/plain",
                "UTF-8",
                403,
                "Blocked",
                mapOf("Cache-Control" to "no-store"),
                ByteArrayInputStream(ByteArray(0))
            )
        }
        if (isAdBlockUrl(url)) {
            val emptyJson = "{\"ads\":[],\"ad_slots\":[],\"slots\":[],\"enabled\":false}"
            return WebResourceResponse(
                "application/json",
                "UTF-8",
                200,
                "OK",
                mapOf(
                    "Access-Control-Allow-Origin" to "https://open.spotify.com",
                    "Cache-Control" to "no-store"
                ),
                ByteArrayInputStream(emptyJson.toByteArray(StandardCharsets.UTF_8))
            )
        }
        if (url.startsWith("https://open.spotify.com/__recap_preview/")) {
            val relPath = url.substringAfter("__recap_preview/").substringBefore('?')
            if (relPath.matches(Regex("^(\\d{4}-\\d{2}-\\d{2}|current)/[a-f0-9]{16,32}\\.m4a$"))) {
                return try {
                    val rootDir = File(activity.cacheDir, "recap_previews")
                    val file = File(rootDir, relPath)
                    if (file.exists() && file.canonicalPath.startsWith(rootDir.canonicalPath + File.separator) && file.length() > 1024L) {
                        val totalLen = file.length()
                        val rangeHeader = request.requestHeaders?.entries
                            ?.firstOrNull { it.key.equals("Range", ignoreCase = true) }?.value
                        val baseHeaders = mutableMapOf(
                            "Access-Control-Allow-Origin" to "https://open.spotify.com",
                            "Cache-Control" to "no-store",
                            "Accept-Ranges" to "bytes"
                        )
                        if (rangeHeader != null && rangeHeader.startsWith("bytes=", ignoreCase = true)) {
                            val spec = rangeHeader.substringAfter("=").substringBefore(',').trim()
                            val parts = spec.split('-')
                            val start = parts.getOrNull(0)?.toLongOrNull() ?: 0L
                            val endRaw = parts.getOrNull(1)?.toLongOrNull()
                            val end = (endRaw ?: (totalLen - 1)).coerceAtMost(totalLen - 1)
                            if (start in 0..end && start < totalLen) {
                                val sliceLen = end - start + 1
                                val fis = FileInputStream(file)
                                var skipped = 0L
                                while (skipped < start) {
                                    val s = fis.skip(start - skipped)
                                    if (s <= 0) break
                                    skipped += s
                                }
                                val bounded = object : java.io.FilterInputStream(fis) {
                                    private var remaining = sliceLen
                                    override fun read(): Int {
                                        if (remaining <= 0L) return -1
                                        val b = super.read()
                                        if (b >= 0) remaining--
                                        return b
                                    }
                                    override fun read(b: ByteArray, off: Int, len: Int): Int {
                                        if (remaining <= 0L) return -1
                                        val toRead = len.toLong().coerceAtMost(remaining).toInt()
                                        val n = super.read(b, off, toRead)
                                        if (n > 0) remaining -= n.toLong()
                                        return n
                                    }
                                }
                                baseHeaders["Content-Range"] = "bytes $start-$end/$totalLen"
                                baseHeaders["Content-Length"] = sliceLen.toString()
                                return WebResourceResponse("audio/mp4", null, 206, "Partial Content", baseHeaders, bounded)
                            }
                        }
                        baseHeaders["Content-Length"] = totalLen.toString()
                        WebResourceResponse("audio/mp4", null, 200, "OK", baseHeaders, FileInputStream(file))
                    } else null
                } catch (_: Exception) {
                    null
                }
            }
        }
        if (url.startsWith("https://open.spotify.com/__offline_audio/")) {
            val safeId = url.substringAfter("__offline_audio/").substringBefore('?').replace(Regex("[^a-zA-Z0-9_-]"), "")
            if (safeId.isNotEmpty()) {
                return try {
                    val file = File(File(activity.filesDir, "offline_tracks"), "$safeId.mp3")
                    if (file.exists() && file.length() > 1024) {
                        WebResourceResponse(
                            "audio/mpeg",
                            null,
                            200,
                            "OK",
                            mapOf(
                                "Access-Control-Allow-Origin" to "https://open.spotify.com",
                                "Cache-Control" to "no-store"
                            ),
                            FileInputStream(file)
                        )
                    } else null
                } catch (_: Exception) {
                    null
                }
            }
        }
        if (url.startsWith("https://open.spotify.com/__local_audio/tree?")) {
            val rawDocUri = url.substringAfter("u=").substringBefore('&')
            return try {
                val decoded = java.net.URLDecoder.decode(rawDocUri, "UTF-8")
                val docUri = Uri.parse(decoded)
                if (docUri.scheme != "content") return null
                val mime = activity.contentResolver.getType(docUri) ?: "audio/mpeg"
                val stream = activity.contentResolver.openInputStream(docUri)
                if (stream != null) {
                    WebResourceResponse(
                        mime,
                        null,
                        200,
                        "OK",
                        mapOf(
                            "Access-Control-Allow-Origin" to "https://open.spotify.com",
                            "Cache-Control" to "no-store"
                        ),
                        stream
                    )
                } else null
            } catch (_: Exception) {
                null
            }
        }
        if (url.startsWith("https://open.spotify.com/__local_audio/")) {
            val mediaId = url.substringAfter("__local_audio/").substringBefore('?').toLongOrNull()
            if (mediaId != null) {
                return try {
                    val contentUri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, mediaId)
                    val mime = activity.contentResolver.getType(contentUri) ?: "audio/mpeg"
                    val stream = activity.contentResolver.openInputStream(contentUri)
                    if (stream != null) {
                        WebResourceResponse(
                            mime,
                            null,
                            200,
                            "OK",
                            mapOf(
                                "Access-Control-Allow-Origin" to "https://open.spotify.com",
                                "Cache-Control" to "no-store"
                            ),
                            stream
                        )
                    } else {
                        null
                    }
                } catch (_: Exception) {
                    null
                }
            }
        }
        return inner.shouldInterceptRequest(view, request)
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url?.toString() ?: ""
        val blocked = inner.shouldOverrideUrlLoading(view, request)
        if (blocked) return true
        if (request.isForMainFrame && activity.syncUaForUrl(view, url)) {
            view.loadUrl(url)
            return true
        }
        return false
    }

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        if (activity.syncUaForUrl(view, url) && url.startsWith("https://")) {
            view.stopLoading()
            view.loadUrl(url)
            return
        }
        inner.onPageStarted(view, url, favicon)
    }

    override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
        inner.doUpdateVisitedHistory(view, url, isReload)
    }

    override fun onPageFinished(view: WebView, url: String) {
        mainFrameRetryCount = 0
        if (url.startsWith("https://")) {
            activity.lastStableUrl = url
        }
        inner.onPageFinished(view, url)
        activity.syncDisplayRefreshRate(true)
        activity.dispatchPendingDeepLink()
        try {
            view.evaluateJavascript(
                "(function(){try{var s=document.getElementById('mp-cookie-hide-style');if(!s&&document.head){s=document.createElement('style');s.id='mp-cookie-hide-style';s.textContent='#onetrust-consent-sdk,#onetrust-banner-sdk,.onetrust-pc-dark-filter,[id^=\"onetrust-\"]{display:none!important;visibility:hidden!important;pointer-events:none!important;}';document.head.appendChild(s);}var b=document.getElementById('onetrust-accept-btn-handler');if(b)b.click();var sdk=document.getElementById('onetrust-consent-sdk');if(sdk)sdk.remove();}catch(e){}})();",
                null
            )
        } catch (e: Exception) { Logger.warn("LucentWebViewClient", "Exception: " + (e.message ?: "")) }
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        if (request.isForMainFrame && mainFrameRetryCount < 2) {
            mainFrameRetryCount++
            val targetUrl = request.url?.toString() ?: activity.lastStableUrl
            view.postDelayed({
                try { view.loadUrl(targetUrl) } catch (e: Exception) { Logger.warn("LucentWebViewClient", "Exception: " + (e.message ?: "")) }
            }, 800L)
            return
        }
        inner.onReceivedError(view, request, error)
    }

    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        activity.uiBooted = false
        view.post {
            try { view.loadUrl(activity.lastStableUrl) } catch (e: Exception) { Logger.warn("LucentWebViewClient", "Exception: " + (e.message ?: "")) }
        }
        return true
    }
}
