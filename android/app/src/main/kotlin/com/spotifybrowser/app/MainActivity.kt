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
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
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
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import androidx.media.session.MediaButtonReceiver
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
import androidx.activity.result.contract.ActivityResultContracts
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

class MainActivity : WryActivity() {
    // Prevent WryActivity from registering its default history-only Back callback on top of ours.
    override val handleBackNavigation: Boolean = false

    internal var webViewRef: WebView? = null
    internal var wakeLock: PowerManager.WakeLock? = null
    internal var mediaSession: MediaSessionCompat? = null
    private var foregroundStarted = false
    @Volatile private var lastPlayingTrueTs: Long = 0L
    @Volatile private var pauseGraceSent: Boolean = false

    private var lastTrackTitle = "Lucent"
    private var lastArtist = "Music Player"
    @Volatile internal var lastPlayingState = false
    @Volatile internal var lockScreenModeActive = false
    private var lastDurationMs = 0L
    private var lastPositionMs = 0L
    internal var lastArtUrl = ""
    internal var lastIsLiked = false
    internal var lastWidgetNotifSig = ""
    internal var lastWidgetLyricSig = ""
    private var lastMetaSig = ""
    private var lastLightBars: Boolean = false
    private var audioFocusRequest: AudioFocusRequest? = null
    private var hasAudioFocus = false
    private var pausedByTransientFocusLoss = false
    private var mediaBtnClickCount = 0
    private val mediaBtnDispatchRunnable = Runnable {
        val count = mediaBtnClickCount
        mediaBtnClickCount = 0
        when {
            count >= 3 -> handleMediaAction(MediaNotificationReceiver.ACTION_PREV)
            count == 2 -> handleMediaAction(MediaNotificationReceiver.ACTION_NEXT)
            count == 1 -> handleMediaAction(MediaNotificationReceiver.ACTION_PLAY_PAUSE)
        }
    }
    private val audioFocusChangeListener = AudioManager.OnAudioFocusChangeListener { change ->
        // Chromium WebView's built-in AudioFocusDelegate owns playback AudioFocus inside the app.
        // Calling requestAudioFocus/pause from MainActivity fights WebView and pauses Spotify mid-song.
        when (change) {
            AudioManager.AUDIOFOCUS_GAIN -> hasAudioFocus = true
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT,
            AudioManager.AUDIOFOCUS_LOSS -> hasAudioFocus = false
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> { }
        }
    }
    private var noisyReceiverRegistered = false
    private val noisyAudioReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val act = intent?.action ?: return
            if (act == BluetoothA2dp.ACTION_CONNECTION_STATE_CHANGED) {
                val state = intent.getIntExtra(BluetoothProfile.EXTRA_STATE, -1)
                if (state == BluetoothProfile.STATE_CONNECTED) {
                    val btAuto = getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                        .getBoolean("bt_autoplay", false)
                    if (btAuto && !lastPlayingState) {
                        dispatchJsAction("play")
                    }
                    return
                }
            }
            val shouldPause = when (act) {
                AudioManager.ACTION_AUDIO_BECOMING_NOISY -> true
                BluetoothA2dp.ACTION_CONNECTION_STATE_CHANGED ->
                    intent.getIntExtra(BluetoothProfile.EXTRA_STATE, -1) == BluetoothProfile.STATE_DISCONNECTED
                AudioManager.ACTION_HEADSET_PLUG ->
                    !isInitialStickyBroadcast && intent.getIntExtra("state", -1) == 0 && lastPlayingState
                else -> false
            }
            if (shouldPause) {
                lastPlayingState = false
                dispatchJsAction("pause")
            }
        }
    }

    internal val artCache = object : LruCache<String, Bitmap>(16 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = (value.byteCount / 1024).coerceAtLeast(1)
    }
    internal val hueCache = mutableMapOf<String, Int>()
    internal val lyricsCache = ConcurrentHashMap<String, String>()
    internal val ioExecutor = Executors.newCachedThreadPool()
    private var pendingBackupJson: String? = null
    private val backupSaveLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val json = pendingBackupJson
        pendingBackupJson = null
        if (result.resultCode != RESULT_OK || json.isNullOrEmpty()) return@registerForActivityResult
        val uri = result.data?.data ?: return@registerForActivityResult
        ioExecutor.execute {
            try {
                contentResolver.openOutputStream(uri, "wt")?.use { os ->
                    os.write(json.toByteArray(Charsets.UTF_8))
                    os.flush()
                }
                runOnUiThread {
                    webViewRef?.evaluateJavascript(
                        "window.__mpOnSafBackupSaved && window.__mpOnSafBackupSaved(true);",
                        null
                    )
                }
            } catch (e: Exception) {
                Logger.warn("MainActivity", "backupSaveLauncher failed: ${e.message}")
                runOnUiThread {
                    webViewRef?.evaluateJavascript(
                        "window.__mpOnSafBackupSaved && window.__mpOnSafBackupSaved(false);",
                        null
                    )
                }
            }
        }
    }
    private val backupOpenLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode != RESULT_OK) return@registerForActivityResult
        val uri = result.data?.data ?: return@registerForActivityResult
        ioExecutor.execute {
            try {
                val text = contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                val quoted = JSONObject.quote(text)
                runOnUiThread {
                    webViewRef?.evaluateJavascript(
                        "window.__mpOnSafBackupImported && window.__mpOnSafBackupImported($quoted);",
                        null
                    )
                }
            } catch (e: Exception) {
                Logger.warn("MainActivity", "backupOpenLauncher failed: ${e.message}")
                runOnUiThread {
                    webViewRef?.evaluateJavascript(
                        "window.__mpOnSafBackupImported && window.__mpOnSafBackupImported('');",
                        null
                    )
                }
            }
        }
    }
    private val audioFolderPicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == RESULT_OK) {
            val data = result.data ?: return@registerForActivityResult
            val treeUri = data.data ?: return@registerForActivityResult
            try {
                val flags = (data.flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION))
                contentResolver.takePersistableUriPermission(treeUri, flags or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            scanPickedAudioFolder(treeUri)
        }
    }

    private var currentSystemBarColor: Int = Color.BLACK
    @Volatile var lastStableUrl: String = "https://open.spotify.com/"
    @Volatile var uiBooted: Boolean = false
    internal val mainHandler = Handler(Looper.getMainLooper())
    @Volatile var pendingDeepLink: String? = null
    internal var shakeSkipEnabled: Boolean = false
    private var sensorManager: SensorManager? = null
    private var shakeListener: SensorEventListener? = null
    private var lastShakeTs: Long = 0L
    private var displayManager: DisplayManager? = null
    private var displayListenerRegistered: Boolean = false
    @Volatile internal var currentRefreshRateHz: Float = 60f
    @Volatile internal var maxSupportedRefreshRateHz: Float = 60f
    internal var preferredRefreshHz: Float = 0f // 0f = follow phone's adaptive/active refresh rate
    private val displayListener = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(displayId: Int) { syncDisplayRefreshRate(true) }
        override fun onDisplayRemoved(displayId: Int) { }
        override fun onDisplayChanged(displayId: Int) { syncDisplayRefreshRate(true) }
    }
    private var nativeEqualizer: Equalizer? = null
    private var nativeBassBoost: BassBoost? = null
    private var nativeVirtualizer: Virtualizer? = null
    private var nativeDynamics: Any? = null
    internal var lastNativeFxSig: String = ""
    internal var pendingFxRunnable: Runnable? = null
    private var currentSpatialMode: String = "off"
    internal var current8dSpeed: String = "normal"
    private var currentEqPreset: String = "flat"
    private var currentBassBoost: Boolean = false
    private var currentBandsDb: FloatArray = FloatArray(10) { 0f }
    private var orbit8dTheta: Double = 0.0
    private var orbit8dLastMs: Long = 0L
    private var orbit8dAngleDeg: Int = 0
    private var orbit8dPan: Float = 0f
    private var orbit8dRunning: Boolean = false
    private val orbit8dRunnable = object : Runnable {
        override fun run() {
            if (!orbit8dRunning || currentSpatialMode != "8d" || !lastPlayingState || isFinishing || isDestroyed) {
                orbit8dRunning = false
                return
            }
            updateNative8dOrbitStep()
            mainHandler.postDelayed(this, 135L)
        }
    }
    @Volatile internal var adBlockNativeEnabled: Boolean = true
    @Volatile var defaultMobileUa: String = ""
    private val releaseWakeLockRunnable = Runnable {
        try {
            if (!lastPlayingState && wakeLock?.isHeld == true) {
                wakeLock?.release()
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        instance = this
        val prefs = getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        shakeSkipEnabled = prefs.getBoolean("hw_shake_skip", false)
        preferredRefreshHz = prefs.getFloat("ui_preferred_hz", 0f)
        registerDisplayRefreshListener()
        syncDisplayRefreshRate(false)
        captureIntentAction(intent)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        findViewById<View>(android.R.id.content)?.let { contentView ->
            ViewCompat.setOnApplyWindowInsetsListener(contentView) { v, insets ->
                val bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
                )
                val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
                val imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime()) && ime.bottom > bars.bottom
                v.setBackgroundColor(currentSystemBarColor)
                // Edge-to-edge fullscreen: let WebView draw behind status bar, nav bar, and display cutout (zero black borders).
                // Report exact safe-area insets as CSS variables so interactive controls stay clear of system bars & cutout.
                v.setPadding(0, 0, 0, 0)
                val d = resources.displayMetrics.density
                val sTop = (bars.top / d).toInt().coerceAtLeast(0)
                val sRight = (bars.right / d).toInt().coerceAtLeast(0)
                val sBottom = (bars.bottom / d).toInt().coerceAtLeast(0)
                val sLeft = (bars.left / d).toInt().coerceAtLeast(0)
                val imeCssDp = if (imeVisible) {
                    ((ime.bottom - bars.bottom) / d).toInt().coerceAtLeast(0)
                } else {
                    0
                }
                mainHandler.post {
                    try {
                        webViewRef?.evaluateJavascript(
                            "var _rs=document.documentElement.style;_rs.setProperty('--safe-top','${sTop}px');_rs.setProperty('--safe-right','${sRight}px');_rs.setProperty('--safe-bottom','${sBottom}px');_rs.setProperty('--safe-left','${sLeft}px');window.__mpOnImeChange && window.__mpOnImeChange($imeCssDp)",
                            null
                        )
                    } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
                }
                insets
            }
        }
        applySystemBarsTheme(isLight = false)
        if (prefs.getString("brand_name", "") != "lucent" || prefs.getString("brand_logo", "") != "lucent") {
            applyLauncherAlias("lucent", "lucent")
        } else {
            applySavedTaskBranding()
        }
        createNotificationChannel()
        initMediaSession()
        registerNoisyAudioReceiver()
        requestNotificationPermissionIfNeeded()

        // Guard against black screen if Wry's ProcessLifecycleObserver did not attach a WebView after task restart,
        // or if cold-start HTML load stalls before UI mounts.
        mainHandler.postDelayed({
            if (isFinishing || isDestroyed) return@postDelayed
            if (webViewRef == null && hadDestroyInProcess) {
                try {
                    val launch = packageManager.getLaunchIntentForPackage(packageName)
                    if (launch != null) {
                        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                        startActivity(launch)
                        finish()
                        Runtime.getRuntime().exit(0)
                    }
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        }, 1100L)

        mainHandler.postDelayed({
            if (isFinishing || isDestroyed) return@postDelayed
            val wv = webViewRef
            if (wv != null && !uiBooted) {
                try {
                    val url = wv.url
                    if (url.isNullOrBlank() || url == "about:blank") {
                        wv.loadUrl(lastStableUrl)
                    }
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        }, 4200L)

        try {
            val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
            wakeLock = powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SpotifyBrowser::PlaybackWakeLock")
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }

        val backCallback = object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = webViewRef
                if (webView != null) {
                    webView.evaluateJavascript("window.__bcHandleBackPress ? window.__bcHandleBackPress() : false") { result ->
                        if (result != "true") {
                            if (webView.canGoBack() && (webView.url?.contains("accounts.spotify.com") == true)) {
                                webView.goBack()
                            } else {
                                moveTaskToBack(true)
                            }
                        }
                    }
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                    isEnabled = true
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, backCallback)
    }

    internal fun applySystemBarsTheme(isLight: Boolean) {
        lastLightBars = isLight
        val barColor = if (isLight) Color.WHITE else Color.BLACK
        currentSystemBarColor = barColor
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
            window.isStatusBarContrastEnforced = false
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val applyCtrl = {
            WindowInsetsControllerCompat(window, window.decorView).apply {
                isAppearanceLightStatusBars = isLight
                isAppearanceLightNavigationBars = isLight
            }
        }
        applyCtrl()
        window.decorView.post { if (!isFinishing && !isDestroyed) applyCtrl() }
        findViewById<View>(android.R.id.content)?.let { contentView ->
            contentView.setBackgroundColor(barColor)
            ViewCompat.requestApplyInsets(contentView)
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
            if (!granted) {
                try {
                    ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 101)
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        }
    }

    private fun createAppLaunchPendingIntent(): PendingIntent {
        val openIntent = (packageManager.getLaunchIntentForPackage(packageName) ?: Intent(this, MainActivity::class.java)).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        return PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun requestPlaybackAudioFocus() {
        // Deliberately delegated to Chromium WebView's org.chromium.content.browser.AudioFocusDelegate.
        // Requesting a second AUDIOFOCUS_GAIN from MainActivity causes Android to send AUDIOFOCUS_LOSS
        // directly to our own WebView, which immediately abandons focus and self-pauses playback.
        hasAudioFocus = true
    }

    private fun abandonPlaybackAudioFocus() {
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                audioFocusRequest?.let { am.abandonAudioFocusRequest(it) }
            } else {
                @Suppress("DEPRECATION")
                am.abandonAudioFocus(audioFocusChangeListener)
            }
        } catch (_: Exception) { }
        hasAudioFocus = false
        pausedByTransientFocusLoss = false
    }

    private fun initMediaSession() {
        val mediaBtnIntent = Intent(Intent.ACTION_MEDIA_BUTTON).apply {
            setClass(this@MainActivity, MediaButtonReceiver::class.java)
        }
        val mediaBtnPending = PendingIntent.getBroadcast(
            this,
            900,
            mediaBtnIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val mediaBtnComponent = android.content.ComponentName(this, MediaButtonReceiver::class.java)
        mediaSession = MediaSessionCompat(this, "SpotifyMusicPlayer", mediaBtnComponent, mediaBtnPending).apply {
            setSessionActivity(createAppLaunchPendingIntent())
            setMediaButtonReceiver(mediaBtnPending)
            setCallback(object : MediaSessionCompat.Callback() {
                override fun onMediaButtonEvent(mediaButtonEvent: Intent?): Boolean {
                    if (mediaButtonEvent == null || mediaButtonEvent.action != Intent.ACTION_MEDIA_BUTTON) {
                        return super.onMediaButtonEvent(mediaButtonEvent)
                    }
                    val ke: KeyEvent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        mediaButtonEvent.getParcelableExtra(Intent.EXTRA_KEY_EVENT, KeyEvent::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        mediaButtonEvent.getParcelableExtra(Intent.EXTRA_KEY_EVENT)
                    }
                    if (ke == null || ke.action != KeyEvent.ACTION_DOWN || ke.repeatCount > 0) {
                        return true
                    }
                    return when (ke.keyCode) {
                        KeyEvent.KEYCODE_HEADSETHOOK,
                        KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> {
                            mediaBtnClickCount++
                            mainHandler.removeCallbacks(mediaBtnDispatchRunnable)
                            mainHandler.postDelayed(mediaBtnDispatchRunnable, 320L)
                            true
                        }
                        KeyEvent.KEYCODE_MEDIA_PLAY -> {
                            mainHandler.removeCallbacks(mediaBtnDispatchRunnable)
                            mediaBtnClickCount = 0
                            dispatchJsAction("play")
                            true
                        }
                        KeyEvent.KEYCODE_MEDIA_PAUSE,
                        KeyEvent.KEYCODE_MEDIA_STOP -> {
                            mainHandler.removeCallbacks(mediaBtnDispatchRunnable)
                            mediaBtnClickCount = 0
                            dispatchJsAction("pause")
                            true
                        }
                        KeyEvent.KEYCODE_MEDIA_NEXT -> {
                            mainHandler.removeCallbacks(mediaBtnDispatchRunnable)
                            mediaBtnClickCount = 0
                            handleMediaAction(MediaNotificationReceiver.ACTION_NEXT)
                            true
                        }
                        KeyEvent.KEYCODE_MEDIA_PREVIOUS -> {
                            mainHandler.removeCallbacks(mediaBtnDispatchRunnable)
                            mediaBtnClickCount = 0
                            handleMediaAction(MediaNotificationReceiver.ACTION_PREV)
                            true
                        }
                        else -> super.onMediaButtonEvent(mediaButtonEvent)
                    }
                }

                override fun onPlay() {
                    requestPlaybackAudioFocus()
                    dispatchJsAction("play")
                }

                override fun onPause() {
                    dispatchJsAction("pause")
                }

                override fun onStop() {
                    dispatchJsAction("pause")
                }

                override fun onSkipToNext() {
                    handleMediaAction(MediaNotificationReceiver.ACTION_NEXT)
                }

                override fun onSkipToPrevious() {
                    handleMediaAction(MediaNotificationReceiver.ACTION_PREV)
                }

                override fun onSeekTo(pos: Long) {
                    dispatchJsAction("seek:$pos")
                }

                override fun onCustomAction(action: String?, extras: Bundle?) {
                    if (action == "TOGGLE_LIKE") {
                        handleMediaAction(MediaNotificationReceiver.ACTION_TOGGLE_LIKE)
                    }
                }
            })
            isActive = true
        }
    }

    private fun registerNoisyAudioReceiver() {
        if (noisyReceiverRegistered) return
        try {
            val filter = IntentFilter().apply {
                addAction(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
                addAction(BluetoothA2dp.ACTION_CONNECTION_STATE_CHANGED)
                addAction(AudioManager.ACTION_HEADSET_PLUG)
            }
            ContextCompat.registerReceiver(this, noisyAudioReceiver, filter, ContextCompat.RECEIVER_EXPORTED)
            noisyReceiverRegistered = true
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    override fun onWebViewCreate(webView: WebView) {
        webViewRef = webView
        val cookies = CookieManager.getInstance()
        cookies.setAcceptCookie(true)
        cookies.setAcceptThirdPartyCookies(webView, true)
        try {
            val closedDate = "2026-12-01T00:00:00.000Z"
            val consentVal = "isGpcEnabled=0&datestamp=Tue+Dec+01+2026+00:00:00+GMT+0000&version=202405.1.0&browserGpcFlag=0&isIABGlobal=false&hosts=&consentId=lucent-preseed&interactionCount=1&isAnonUser=1&landingPath=NotLandingPage&groups=s00%3A1%2Cf00%3A1%2Cm00%3A1%2Ct00%3A1%2Ci00%3A1"
            for (domain in listOf("https://open.spotify.com", "https://accounts.spotify.com")) {
                if ((cookies.getCookie(domain) ?: "").contains("OptanonAlertBoxClosed").not()) {
                    cookies.setCookie(domain, "OptanonAlertBoxClosed=$closedDate; Domain=.spotify.com; Path=/; Secure; SameSite=Lax; Max-Age=31536000")
                    cookies.setCookie(domain, "OptanonConsent=$consentVal; Domain=.spotify.com; Path=/; Secure; SameSite=Lax; Max-Age=31536000")
                }
            }
            cookies.flush()
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        webView.setBackgroundColor(Color.BLACK)
        webView.overScrollMode = WebView.OVER_SCROLL_NEVER
        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false
        webView.scrollBarStyle = View.SCROLLBARS_INSIDE_OVERLAY
        webView.setLayerType(View.LAYER_TYPE_NONE, null)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            runCatching { webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false) }
        }
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.domStorageEnabled = true
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.settings.useWideViewPort = true
        webView.settings.loadWithOverviewMode = false
        webView.settings.textZoom = 100
        defaultMobileUa = try {
            WebSettings.getDefaultUserAgent(this)
        } catch (_: Exception) {
            webView.settings.userAgentString
        } ?: ""
        val initUrl = webView.url ?: lastStableUrl
        applyUserAgentForMode(webView.settings, isAuthHostUrl(initUrl))
        webView.requestFocus()
        if ((applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        try {
            val prefs = getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
            if (!prefs.getBoolean("desktop_ua_engine_v3", false)) {
                webView.clearCache(true)
                prefs.edit()
                    .remove("use_desktop_ua")
                    .remove("mobile_ua_v2")
                    .remove("mobile_ua_v3")
                    .remove("desktop_ua_engine_v2")
                    .putBoolean("desktop_ua_engine_v3", true)
                    .apply()
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }

        ensureSpotifyWebViewClient(webView)
        // Re-wrap after wry finishes its synchronous setWebViewClient(RustWebViewClient) call.
        webView.post {
            ensureSpotifyWebViewClient(webView)
            applyWindowRefreshRatePreference()
        }

        TrustedBridge.attach(this, webView, MediaBridge(this))
    }

    private fun ensureSpotifyWebViewClient(webView: WebView) {
        try {
            val innerClient = WebViewCompat.getWebViewClient(webView)
            if (innerClient !is LucentWebViewClient) {
                webView.webViewClient = LucentWebViewClient(innerClient, this)
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    private fun applySavedTaskBranding() {
        try {
            val prefs = getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
            if (prefs.getString("brand_name", "") != "lucent" || prefs.getString("brand_logo", "") != "lucent") {
                prefs.edit().putString("brand_name", "lucent").putString("brand_logo", "lucent").apply()
            }
            val displayLabel = "Lucent"
            val bmp = BitmapFactory.decodeResource(resources, R.drawable.brand_preview_lucent)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                setTaskDescription(ActivityManager.TaskDescription.Builder().setLabel(displayLabel).build())
            } else {
                @Suppress("DEPRECATION")
                setTaskDescription(ActivityManager.TaskDescription(displayLabel, bmp))
            }
            title = displayLabel
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    internal fun encodeDrawableDataUri(resId: Int): String {
        return try {
            val bmp = BitmapFactory.decodeResource(resources, resId) ?: return ""
            val baos = ByteArrayOutputStream()
            bmp.compress(Bitmap.CompressFormat.PNG, 95, baos)
            "data:image/png;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
        } catch (_: Exception) {
            ""
        }
    }

    fun applyLauncherAlias(appNameRaw: String, logoRaw: String) {
        val cleanName = "lucent"
        val cleanLogo = "lucent"
        getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
            .putString("brand_name", cleanName)
            .putString("brand_logo", cleanLogo)
            .apply()

        val activeSuffix = "AliasLucentLucent"
        val allAliases = listOf(
            "AliasSpotifySpotify",
            "AliasSpotifyLucent",
            "AliasLucentSpotify",
            "AliasLucentLucent"
        )
        val pm = packageManager
        for (alias in allAliases) {
            val state = if (alias == activeSuffix) {
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED
            } else {
                PackageManager.COMPONENT_ENABLED_STATE_DISABLED
            }
            try {
                pm.setComponentEnabledSetting(
                    ComponentName(packageName, "$packageName.$alias"),
                    state,
                    PackageManager.DONT_KILL_APP
                )
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        }
        applySavedTaskBranding()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        captureIntentAction(intent)
        dispatchPendingDeepLink()
    }

    fun isCurrentlyPlaying(): Boolean = lastPlayingState

    fun syncForegroundStoppedFromService() {
        foregroundStarted = false
    }

    override fun onResume() {
        super.onResume()
        syncDisplayRefreshRate(true)
        updateShakeSensorRegistration()
        try {
            webViewRef?.let { wv ->
                ensureSpotifyWebViewClient(wv)
                wv.evaluateJavascript("document.documentElement && (document.documentElement.dataset.appHidden='0')", null)
                wv.onResume()
                wv.resumeTimers()
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    override fun onPause() {
        unregisterShakeSensor()
        if (lastPlayingState || MediaPlaybackService.isForegroundRunning) {
            ensurePlaybackForegroundService(lastPlayingState)
        }
        super.onPause()
        // Keep JS audio timers alive while switching apps during active playback,
        // but NEVER force webView.onResume() during onPause/onStop (keeps GPU compositor fighting Android launcher!).
        if (shouldKeepWebViewAlive()) {
            try {
                webViewRef?.resumeTimers()
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        }
    }

    override fun onStop() {
        super.onStop()
        try {
            webViewRef?.evaluateJavascript("document.documentElement && (document.documentElement.dataset.appHidden='1')", null)
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        if (shouldKeepWebViewAlive()) {
            try {
                webViewRef?.resumeTimers()
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        }
    }

    override fun onDestroy() {
        releaseNativeAudioFx()
        mainHandler.removeCallbacksAndMessages(null)
        unregisterShakeSensor()
        unregisterDisplayRefreshListener()
        if (noisyReceiverRegistered) {
            try { unregisterReceiver(noisyAudioReceiver) } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            noisyReceiverRegistered = false
        }
        hadDestroyInProcess = !isChangingConfigurations
        if (instance === this) {
            instance = null
        }
        webViewRef = null
        abandonPlaybackAudioFocus()
        try {
            mediaSession?.isActive = false
            mediaSession?.release()
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        try {
            stopService(Intent(this, MediaPlaybackService::class.java))
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        foregroundStarted = false
        try {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        try {
            NotificationManagerCompat.from(this).cancel(NOTIFICATION_ID)
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        ioExecutor.shutdownNow()
        super.onDestroy()
    }

    fun clearRecapPreviewsCache(): Int {
        return try {
            val dir = File(cacheDir, "recap_previews")
            if (!dir.exists()) return 0
            var deleted = 0
            dir.walkBottomUp().forEach { f ->
                try {
                    if (f != dir && f.delete()) deleted++
                } catch (_: Exception) {}
            }
            try { dir.delete() } catch (_: Exception) {}
            deleted
        } catch (e: Exception) {
            Logger.warn("MainActivity", "clearRecapPreviewsCache: " + (e.message ?: ""))
            0
        }
    }

    fun pruneRecapPreviewsForWeek(keepWeekKey: String): Int {
        val safeKeep = if (keepWeekKey.matches(Regex("^\\d{4}-\\d{2}-\\d{2}$"))) keepWeekKey else "current"
        return try {
            val dir = File(cacheDir, "recap_previews")
            if (!dir.exists()) return 0
            var deleted = 0
            dir.listFiles()?.forEach { child ->
                if (child.name == safeKeep) return@forEach
                try {
                    if (child.isDirectory) {
                        child.walkBottomUp().forEach { sub ->
                            try { if (sub.delete()) deleted++ } catch (_: Exception) {}
                        }
                    } else if (child.delete()) {
                        deleted++
                    }
                } catch (_: Exception) {}
            }
            deleted
        } catch (e: Exception) {
            Logger.warn("MainActivity", "pruneRecapPreviewsForWeek: " + (e.message ?: ""))
            0
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.notification_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.notification_channel_desc)
                setShowBadge(false)
                setSound(null, null)
                enableVibration(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    private fun isAuthHostUrl(url: String?): Boolean {
        val u = url ?: return false
        return try {
            val host = Uri.parse(u).host?.lowercase() ?: return false
            host == "accounts.spotify.com" || host == "challenge.spotify.com" || host.endsWith(".accounts.spotify.com")
        } catch (_: Exception) {
            false
        }
    }

    internal fun applyUserAgentForMode(settings: android.webkit.WebSettings, useMobile: Boolean) {
        if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
            try {
                androidx.webkit.WebSettingsCompat.setRequestedWithHeaderOriginAllowList(settings, emptySet())
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        }
        if (defaultMobileUaMetadata == null &&
            androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.USER_AGENT_METADATA)
        ) {
            try {
                defaultMobileUaMetadata = androidx.webkit.WebSettingsCompat.getUserAgentMetadata(settings)
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        }
        if (useMobile) {
            if (defaultMobileUa.isNotBlank()) {
                settings.userAgentString = defaultMobileUa
            }
            if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.USER_AGENT_METADATA)) {
                try {
                    defaultMobileUaMetadata?.let {
                        androidx.webkit.WebSettingsCompat.setUserAgentMetadata(settings, it)
                    }
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        } else {
            settings.userAgentString = DESKTOP_WEB_USER_AGENT
            if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.USER_AGENT_METADATA)) {
                try {
                    androidx.webkit.WebSettingsCompat.setUserAgentMetadata(settings, desktopUaMetadata)
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        }
    }

    fun syncUaForUrl(view: WebView, url: String?): Boolean {
        val u = url ?: return false
        if (!u.startsWith("http")) return false
        return try {
            val host = Uri.parse(u).host?.lowercase() ?: return false
            val isAuth = host == "accounts.spotify.com" || host == "challenge.spotify.com" || host.endsWith(".accounts.spotify.com")
            val targetUa = when {
                isAuth -> defaultMobileUa
                host == "open.spotify.com" -> DESKTOP_WEB_USER_AGENT
                else -> return false
            }
            val changed = targetUa.isNotBlank() && view.settings.userAgentString != targetUa
            applyUserAgentForMode(view.settings, isAuth)
            changed
        } catch (_: Exception) {
            false
        }
    }

    fun updateNotificationState(
        title: String,
        artist: String,
        isPlaying: Boolean,
        durationMs: Long,
        positionMs: Long,
        artUrl: String,
        isLiked: Boolean = lastIsLiked
    ) {
        mainHandler.post {
            if (isFinishing || isDestroyed) return@post
            val fallbackBrandTitle = if (getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).getString("brand_name", "lucent") == "spotify") "Spotify" else "Lucent"
            val prevPlayingState = lastPlayingState
            lastTrackTitle = if (title.isBlank()) fallbackBrandTitle else title
            lastArtist = if (artist.isBlank()) "Music Player" else artist
            lastPlayingState = isPlaying
            lastDurationMs = if (durationMs > 0L) durationMs else 0L
            lastPositionMs = if (positionMs >= 0L) positionMs else 0L
            lastIsLiked = isLiked

            if (!isPlaying && currentSpatialMode == "8d" && orbit8dRunning) {
                pauseNative8dOrbit(resetBalance = false)
            } else if (isPlaying && currentSpatialMode == "8d" && !orbit8dRunning) {
                startNative8dOrbit()
            }

            if (isPlaying) {
                lastPlayingTrueTs = System.currentTimeMillis()
                pausedByTransientFocusLoss = false
                if (!prevPlayingState || !hasAudioFocus) {
                    requestPlaybackAudioFocus()
                }
                mainHandler.removeCallbacks(releaseWakeLockRunnable)
                try {
                    if (wakeLock?.isHeld != true) {
                        wakeLock?.acquire(3 * 60 * 60 * 1000L)
                    }
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            } else {
                // Keep wakeLock briefly so track transitions / buffering in background don't stall playback.
                mainHandler.removeCallbacks(releaseWakeLockRunnable)
                mainHandler.postDelayed(releaseWakeLockRunnable, 15_000L)
            }

            val cleanArtUrl = artUrl.trim()
            if (cleanArtUrl.isNotEmpty() && !cleanArtUrl.startsWith("data:")) {
                val cached = artCache.get(cleanArtUrl)
                if (cached != null) {
                    applyMediaSessionAndNotify(cached)
                } else {
                    lastArtUrl = cleanArtUrl
                    applyMediaSessionAndNotify(null)
                    ioExecutor.execute {
                        val bmp = fetchBitmap(cleanArtUrl)
                        if (bmp != null) {
                            artCache.put(cleanArtUrl, bmp)
                            if (lastArtUrl == cleanArtUrl && !isFinishing && !isDestroyed) {
                                runOnUiThread { applyMediaSessionAndNotify(bmp) }
                            }
                        }
                    }
                }
            } else {
                lastArtUrl = ""
                applyMediaSessionAndNotify(null)
            }
        }
    }

    internal fun applyMediaSessionAndNotify(art: Bitmap?) {
        val actions = PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_STOP or
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
            PlaybackStateCompat.ACTION_SEEK_TO

        val stateCode = if (lastPlayingState) {
            PlaybackStateCompat.STATE_PLAYING
        } else {
            PlaybackStateCompat.STATE_PAUSED
        }

        val likeIcon = if (lastIsLiked) R.drawable.ic_heart_filled else R.drawable.ic_heart_outline
        val likeLabel = getString(if (lastIsLiked) R.string.notification_action_remove_favorite else R.string.notification_action_add_favorite)

        val openPending = createAppLaunchPendingIntent()
        if (lastPlayingState || lastTrackTitle != "Lucent") {
            mediaSession?.isActive = true
        }
        mediaSession?.setSessionActivity(openPending)
        mediaSession?.setPlaybackState(
            PlaybackStateCompat.Builder()
                .setActions(actions)
                .setState(stateCode, lastPositionMs, if (lastPlayingState) 1.0f else 0.0f)
                .addCustomAction("TOGGLE_LIKE", likeLabel, likeIcon)
                .build()
        )

        val metaSig = "$lastTrackTitle|$lastArtist|$lastDurationMs|${art?.generationId ?: 0}"
        if (metaSig != lastMetaSig) {
            lastMetaSig = metaSig
            val metaBuilder = MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, lastTrackTitle)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, lastArtist)
            if (lastDurationMs > 0L) {
                metaBuilder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, lastDurationMs)
            }
            if (art != null) {
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art)
            }
            mediaSession?.setMetadata(metaBuilder.build())
        }

        fun createActionPending(action: String, requestCode: Int): PendingIntent {
            val intent = Intent(this, MediaNotificationReceiver::class.java).apply {
                this.action = action
            }
            return PendingIntent.getBroadcast(
                this,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        val prevPending = createActionPending(MediaNotificationReceiver.ACTION_PREV, 1)
        val playPausePending = createActionPending(MediaNotificationReceiver.ACTION_PLAY_PAUSE, 2)
        val nextPending = createActionPending(MediaNotificationReceiver.ACTION_NEXT, 3)
        val likePending = createActionPending(MediaNotificationReceiver.ACTION_TOGGLE_LIKE, 4)

        val playPauseIcon = if (lastPlayingState) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play
        val playPauseText = getString(if (lastPlayingState) R.string.notification_action_pause else R.string.notification_action_play)

        val brandLogo = getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).getString("brand_logo", "lucent") ?: "lucent"
        val smallIconRes = if (brandLogo == "spotify") R.mipmap.ic_launcher_alt else R.mipmap.ic_launcher_lucent
        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(smallIconRes)
            .setContentTitle(lastTrackTitle)
            .setContentText(lastArtist)
            .setContentIntent(openPending)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(lastPlayingState)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .addAction(android.R.drawable.ic_media_previous, getString(R.string.notification_action_previous), prevPending)
            .addAction(playPauseIcon, playPauseText, playPausePending)
            .addAction(android.R.drawable.ic_media_next, getString(R.string.notification_action_next), nextPending)
            .addAction(likeIcon, getString(if (lastIsLiked) R.string.notification_action_unlike else R.string.notification_action_like), likePending)
            .setStyle(
                androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(mediaSession?.sessionToken)
                    .setShowActionsInCompactView(0, 1, 2)
            )

        if (art != null) {
            builder.setLargeIcon(art)
        }

        val notification = builder.build()
        currentNotification = notification

        try {
            val wHue = if (art != null) computeVibrantHue(art) else 215
            val curArtKey = "${lastTrackTitle}|${lastArtist}|${lastPlayingState}|${lastIsLiked}|${art?.generationId ?: 0}"
            val widgetNeedsRefresh = curArtKey != lastWidgetNotifSig
            if (widgetNeedsRefresh) lastWidgetNotifSig = curArtKey
            getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
                .putString("widget_title", lastTrackTitle)
                .putString("widget_artist", lastArtist)
                .putBoolean("widget_playing", lastPlayingState)
                .putBoolean("widget_liked", lastIsLiked)
                .putInt("widget_hue", wHue)
                .apply()
            WidgetRenderer.cachedArt = art
            if (widgetNeedsRefresh) {
                val appCtx = applicationContext
                ioExecutor.execute {
                    try { WidgetRenderer.refreshAll(appCtx, force = true) } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                TileService.requestListeningState(this, ComponentName(this, PlayerQuickTileService::class.java))
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }

        ensurePlaybackForegroundService(lastPlayingState)
        try {
            NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, notification)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS denied on Android 13+.
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    private fun ensurePlaybackForegroundService(playing: Boolean) {
        try {
            if (playing) {
                pauseGraceSent = false
                if (!MediaPlaybackService.isForegroundRunning || !MediaPlaybackService.isServiceAlive) {
                    foregroundStarted = true
                    val serviceIntent = Intent(this, MediaPlaybackService::class.java).apply {
                        action = MediaPlaybackService.ACTION_UPDATE
                    }
                    ContextCompat.startForegroundService(this, serviceIntent)
                }
            } else if (MediaPlaybackService.isForegroundRunning && !pauseGraceSent) {
                pauseGraceSent = true
                val serviceIntent = Intent(this, MediaPlaybackService::class.java).apply {
                    action = MediaPlaybackService.ACTION_PAUSE_GRACE
                }
                ContextCompat.startForegroundService(this, serviceIntent)
            }
        } catch (e: SecurityException) { Logger.warn("MainActivity", "SecurityException: " + (e.message ?: "")) } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    fun handleMediaAction(action: String) {
        val jsAction = when (action) {
            MediaNotificationReceiver.ACTION_PLAY_PAUSE -> "playPause"
            MediaNotificationReceiver.ACTION_NEXT -> "next"
            MediaNotificationReceiver.ACTION_PREV -> "prev"
            MediaNotificationReceiver.ACTION_TOGGLE_LIKE -> "toggleLike"
            MediaNotificationReceiver.ACTION_WIDGET_PL_PREV,
            MediaNotificationReceiver.ACTION_WIDGET_PL_NEXT,
            MediaNotificationReceiver.ACTION_WIDGET_PL_PLAY -> "playWidgetPlaylist:" + WidgetRenderer.getCurrentCarouselPlaylistId(this)
            else -> return
        }
        dispatchJsAction(jsAction)
    }

    private fun dispatchJsAction(jsAction: String) {
        val quoted = JSONObject.quote(jsAction)
        runOnUiThread {
            webViewRef?.evaluateJavascript(
                "(window.__mpMediaAction || window.__bcMediaAction) && (window.__mpMediaAction || window.__bcMediaAction)($quoted)",
                null
            )
        }
    }

    internal fun fetchBitmap(url: String): Bitmap? {
        return try {
            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 4000
                readTimeout = 4000
                setRequestProperty("User-Agent", USER_AGENT)
            }
            val bytes = conn.inputStream.use { it.readBytes() }
            conn.disconnect()
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            var sample = 1
            while ((bounds.outWidth / sample) > 320 || (bounds.outHeight / sample) > 320) {
                sample *= 2
            }
            val decodeOpts = BitmapFactory.Options().apply {
                inSampleSize = sample
                inPreferredConfig = Bitmap.Config.RGB_565
            }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, decodeOpts)
        } catch (_: Exception) {
            null
        }
    }

    internal fun computeVibrantHue(bitmap: Bitmap): Int {
        val scaled = Bitmap.createScaledBitmap(bitmap, 24, 24, true)
        var weightedCos = 0.0
        var weightedSin = 0.0
        var totalWeight = 0.0
        val hsv = FloatArray(3)
        for (y in 0 until scaled.height) {
            for (x in 0 until scaled.width) {
                val px = scaled.getPixel(x, y)
                if (Color.alpha(px) < 128) continue
                Color.colorToHSV(px, hsv)
                val sat = hsv[1].toDouble()
                val valB = hsv[2].toDouble()
                // Favor vibrant mid-tones over near-black or near-white pixels.
                if (valB < 0.12 || valB > 0.96) continue
                val w = (sat * sat) + 0.04
                val rad = Math.toRadians(hsv[0].toDouble())
                weightedCos += kotlin.math.cos(rad) * w
                weightedSin += kotlin.math.sin(rad) * w
                totalWeight += w
            }
        }
        if (scaled !== bitmap) scaled.recycle()
        if (totalWeight <= 0.001) return 12
        var deg = Math.toDegrees(kotlin.math.atan2(weightedSin, weightedCos))
        if (deg < 0) deg += 360.0
        return deg.roundToInt() % 360
    }

    private var pendingOpenLockScreen = false
    private var lockSplashView: android.view.View? = null
    private val lockSplashHideRunnable = Runnable { dismissLockSplash() }

    private fun showLockSplashInstant() {
        val action = {
            try {
                val root = window.decorView as? android.view.ViewGroup
                if (root != null) {
                    if (lockSplashView == null) {
                        val v = android.view.View(this).apply {
                            setBackgroundColor(Color.parseColor("#08080A"))
                            isClickable = true
                            isFocusable = true
                            elevation = 999f
                            layoutParams = android.view.ViewGroup.LayoutParams(
                                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                                android.view.ViewGroup.LayoutParams.MATCH_PARENT
                            )
                        }
                        lockSplashView = v
                        root.addView(v)
                    } else {
                        lockSplashView?.visibility = android.view.View.VISIBLE
                        lockSplashView?.bringToFront()
                    }
                    mainHandler.removeCallbacks(lockSplashHideRunnable)
                    mainHandler.postDelayed(lockSplashHideRunnable, 2600L)
                }
            } catch (e: Exception) {
                Logger.warn("MainActivity", "showLockSplashInstant failed: ${e.message}")
            }
        }
        if (Looper.myLooper() == Looper.getMainLooper()) action() else runOnUiThread(action)
    }

    internal fun prepareInstantLockScreen() {
        val action = {
            try {
                if (isCurrentlyPlaying()) {
                    showLockSplashInstant()
                    setLockScreenWindowMode(true, true)
                    if (uiBooted) {
                        pendingOpenLockScreen = false
                        webViewRef?.evaluateJavascript(
                            "window.__mpOpenLockScreen && window.__mpOpenLockScreen(true)",
                            null
                        )
                    } else {
                        pendingOpenLockScreen = true
                    }
                }
            } catch (e: Exception) {
                Logger.warn("MainActivity", "prepareInstantLockScreen failed: ${e.message}")
            }
        }
        if (Looper.myLooper() == Looper.getMainLooper()) action() else runOnUiThread(action)
    }

    internal fun dismissLockSplash() {
        val action = {
            mainHandler.removeCallbacks(lockSplashHideRunnable)
            lockSplashView?.visibility = android.view.View.GONE
        }
        if (Looper.myLooper() == Looper.getMainLooper()) action() else runOnUiThread(action)
    }

    private fun captureIntentAction(intent: Intent?) {
        if (intent == null) return
        if (intent.getBooleanExtra(EXTRA_OPEN_LOCK_SCREEN, false)) {
            intent.removeExtra(EXTRA_OPEN_LOCK_SCREEN)
            if (!isCurrentlyPlaying()) {
                pendingOpenLockScreen = false
                setLockScreenWindowMode(false, false)
                dismissLockSplash()
                return
            }
            @Suppress("DEPRECATION")
            overridePendingTransition(0, 0)
            prepareInstantLockScreen()
            return
        }
        val wPlId = intent.getStringExtra("widget_play_playlist_id")
        if (!wPlId.isNullOrBlank()) {
            pendingDeepLink = "lucentapp://playlist/$wPlId"
            return
        }
        if (intent.getBooleanExtra("auto_resume", false)) {
            pendingDeepLink = "lucentapp://resume"
            return
        }
        val dataStr = intent.dataString
        if (!dataStr.isNullOrBlank()) {
            pendingDeepLink = dataStr
        }
    }

    fun dispatchPendingDeepLink() {
        if (!uiBooted) return
        if (pendingOpenLockScreen) {
            pendingOpenLockScreen = false
            showLockSplashInstant()
            setLockScreenWindowMode(true, true)
            runOnUiThread {
                webViewRef?.evaluateJavascript(
                    "window.__mpOpenLockScreen && window.__mpOpenLockScreen(true)",
                    null
                )
            }
        }
        val dl = pendingDeepLink ?: return
        val quoted = JSONObject.quote(dl)
        runOnUiThread {
            webViewRef?.evaluateJavascript(
                "window.__mpHandleDeepLink && window.__mpHandleDeepLink($quoted)",
                null
            )
        }
        pendingDeepLink = null
    }

    fun triggerAlarmPlayback() {
        runOnUiThread {
            webViewRef?.evaluateJavascript(
                "window.__mpHandleDeepLink && window.__mpHandleDeepLink('lucentapp://alarm/play')",
                null
            )
        }
    }

    internal fun updateShakeSensorRegistration() {
        if (!shakeSkipEnabled) {
            unregisterShakeSensor()
            return
        }
        if (shakeListener != null) return
        val sm = getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return
        val accel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
        sensorManager = sm
        val listener = object : SensorEventListener {
            override fun onSensorChanged(ev: SensorEvent) {
                val gx = ev.values[0] / SensorManager.GRAVITY_EARTH
                val gy = ev.values[1] / SensorManager.GRAVITY_EARTH
                val gz = ev.values[2] / SensorManager.GRAVITY_EARTH
                val gForce = sqrt((gx * gx + gy * gy + gz * gz).toDouble())
                if (gForce > 2.45) {
                    val now = System.currentTimeMillis()
                    if (now - lastShakeTs > 1400L) {
                        lastShakeTs = now
                        handleMediaAction(MediaNotificationReceiver.ACTION_NEXT)
                    }
                }
            }
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) { }
        }
        shakeListener = listener
        sm.registerListener(listener, accel, SensorManager.SENSOR_DELAY_UI)
    }

    private fun unregisterShakeSensor() {
        val l = shakeListener
        if (l != null) {
            try { sensorManager?.unregisterListener(l) } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            shakeListener = null
        }
    }

    private fun getActiveDisplay(): Display? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display ?: (getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager)?.getDisplay(Display.DEFAULT_DISPLAY)
            } else {
                @Suppress("DEPRECATION")
                windowManager.defaultDisplay
            }
        } catch (_: Exception) {
            null
        }
    }

    internal fun getSupportedRefreshRatesList(): List<Int> {
        val disp = getActiveDisplay() ?: return listOf(60)
        val rates = linkedSetOf<Int>()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val activeMode = disp.mode
                for (mode in disp.supportedModes) {
                    if (activeMode == null || (mode.physicalWidth == activeMode.physicalWidth && mode.physicalHeight == activeMode.physicalHeight)) {
                        rates.add(mode.refreshRate.roundToInt())
                    }
                }
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        if (rates.isEmpty()) {
            rates.add(disp.refreshRate.roundToInt().coerceAtLeast(60))
        }
        return rates.sorted()
    }

    internal fun applyWindowRefreshRatePreference() {
        val disp = getActiveDisplay() ?: return
        try {
            val lp = window.attributes
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (preferredRefreshHz > 10f) {
                    val activeMode = disp.mode
                    val bestMode = disp.supportedModes
                        .filter { activeMode == null || (it.physicalWidth == activeMode.physicalWidth && it.physicalHeight == activeMode.physicalHeight) }
                        .minByOrNull { kotlin.math.abs(it.refreshRate - preferredRefreshHz) }
                    lp.preferredDisplayModeId = bestMode?.modeId ?: 0
                } else {
                    // 0 = let Android / phone OS dynamically drive display refresh rate (60Hz/90Hz/120Hz/144Hz/LTPO)
                    lp.preferredDisplayModeId = 0
                }
            }
            @Suppress("DEPRECATION")
            lp.preferredRefreshRate = if (preferredRefreshHz > 10f) preferredRefreshHz else currentRefreshRateHz
            window.attributes = lp
            if (Build.VERSION.SDK_INT >= 35) {
                val targetRate = if (preferredRefreshHz > 10f) preferredRefreshHz else currentRefreshRateHz
                try { webViewRef?.requestedFrameRate = targetRate } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    private fun registerDisplayRefreshListener() {
        if (displayListenerRegistered) return
        val dm = getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager ?: return
        displayManager = dm
        try {
            dm.registerDisplayListener(displayListener, mainHandler)
            displayListenerRegistered = true
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    private fun unregisterDisplayRefreshListener() {
        if (!displayListenerRegistered) return
        try { displayManager?.unregisterDisplayListener(displayListener) } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
        displayListenerRegistered = false
    }

    internal fun syncDisplayRefreshRate(notifyWebView: Boolean) {
        val disp = getActiveDisplay() ?: return
        val activeHz = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                disp.mode?.refreshRate ?: disp.refreshRate
            } else {
                disp.refreshRate
            }
        } catch (_: Exception) {
            60f
        }.coerceAtLeast(30f)
        val rates = getSupportedRefreshRatesList()
        val maxHz = (rates.maxOrNull()?.toFloat() ?: activeHz).coerceAtLeast(activeHz)
        val changed = kotlin.math.abs(activeHz - currentRefreshRateHz) >= 1f || kotlin.math.abs(maxHz - maxSupportedRefreshRateHz) >= 1f
        currentRefreshRateHz = activeHz
        maxSupportedRefreshRateHz = maxHz
        applyWindowRefreshRatePreference()
        if (notifyWebView || changed) {
            val arrJson = JSONArray(rates).toString()
            mainHandler.post {
                try {
                    webViewRef?.evaluateJavascript(
                        "window.__mpOnDisplayRefreshRate && window.__mpOnDisplayRefreshRate(${activeHz}, ${maxHz}, $arrJson, ${preferredRefreshHz})",
                        null
                    )
                } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            }
        }
    }

    internal fun stripAdFormatsFromRegistration(rawBody: String): String {
        return try {
            val root = org.json.JSONObject(rawBody)
            val device = root.optJSONObject("device") ?: return rawBody
            val caps = device.optJSONObject("capabilities") ?: return rawBody
            val formats = caps.optJSONArray("manifest_formats") ?: return rawBody
            val kept = org.json.JSONArray()
            var removed = false
            for (i in 0 until formats.length()) {
                val fmt = formats.optString(i, "")
                if (fmt == "manifest_urls_audio_ad" || fmt == "file_urls_mp3") {
                    removed = true
                } else {
                    kept.put(formats.get(i))
                }
            }
            if (!removed) return rawBody
            caps.put("manifest_formats", kept)
            root.toString()
        } catch (_: Exception) {
            rawBody
        }
    }

    internal fun applyNativeHardwareFx(
        preset: String,
        bassBoost: Boolean,
        spatialMode: String,
        customDb: FloatArray? = null
    ) {
        try {
            val bandsDb = customDb ?: when (preset.lowercase()) {
                "bass" -> floatArrayOf(8.5f, 7.5f, 5.5f, 3.0f, 0.5f, 0f, -0.5f, 0f, 0.5f, 1.0f)
                "vocal" -> floatArrayOf(-3.5f, -2.0f, 0f, 1.5f, 4.0f, 5.5f, 6.0f, 4.5f, 2.5f, 1.5f)
                "treble" -> floatArrayOf(-1.5f, -1.0f, 0f, 0.5f, 1.5f, 2.5f, 4.5f, 6.0f, 7.5f, 8.5f)
                "electronic" -> floatArrayOf(6.0f, 5.0f, 3.0f, 0f, -1.5f, 0.5f, 3.0f, 4.5f, 5.5f, 6.0f)
                "rock" -> floatArrayOf(4.5f, 3.5f, 2.0f, 0f, -1.5f, 0f, 2.5f, 4.0f, 5.0f, 5.5f)
                "atmos" -> floatArrayOf(4.0f, 2.5f, -1.5f, 0f, 1.5f, 2.5f, 3.5f, 4.0f, 4.5f, 4.5f)
                else -> FloatArray(10) { 0f }
            }
            val cleanSpatial = when (spatialMode.lowercase()) {
                "8d" -> "8d"
                "3d" -> "3d"
                "atmos" -> "atmos"
                else -> "off"
            }
            currentEqPreset = preset.lowercase()
            currentBassBoost = bassBoost
            currentSpatialMode = cleanSpatial
            currentBandsDb = bandsDb.copyOf()

            val anyEq = bandsDb.any { kotlin.math.abs(it) > 0.25f }
            val useFx = anyEq || currentEqPreset != "flat" || bassBoost || cleanSpatial != "off"
            val fxSig = if (!useFx) "off" else "$currentEqPreset|$bassBoost|$cleanSpatial|$current8dSpeed|${bandsDb.joinToString(",")}"
            if (fxSig == lastNativeFxSig) {
                if (cleanSpatial == "8d" && lastPlayingState && !orbit8dRunning) startNative8dOrbit()
                return
            }
            lastNativeFxSig = fxSig
            if (!useFx) {
                pauseNative8dOrbit(resetBalance = true)
                releaseNativeAudioFx()
                return
            }
            var dpApplied = false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                runCatching {
                    val freqs = floatArrayOf(31f, 62f, 125f, 250f, 500f, 1000f, 2000f, 4000f, 8000f, 16000f)
                    if (nativeDynamics == null) {
                        val cfg = DynamicsProcessing.Config.Builder(
                            DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                            2,
                            true, 10,
                            false, 0,
                            false, 0,
                            false
                        ).build()
                        nativeDynamics = DynamicsProcessing(0, 0, cfg)
                    }
                    val dp = nativeDynamics as? DynamicsProcessing
                    if (dp != null) {
                        if (!dp.enabled) dp.enabled = true
                        val atmosArr = floatArrayOf(2.0f, 1.5f, -0.5f, -0.8f, 0.2f, 0.8f, 1.6f, 2.0f, 2.5f, 2.5f)
                        for (ch in 0..1) {
                            dp.setInputGainbyChannel(ch, 0f)
                            val preEq = DynamicsProcessing.Eq(true, true, 10)
                            for (i in 0 until 10) {
                                val boost = if (bassBoost && i <= 1) (5.0f - i * 1.5f) else if (bassBoost && i == 2) 2.0f else 0f
                                val atmosDelta = if (cleanSpatial == "atmos") atmosArr[i] else 0f
                                val dbVal = if (i < bandsDb.size) bandsDb[i] else 0f
                                val gain = (dbVal + boost + atmosDelta).coerceIn(-12f, 12f)
                                preEq.setBand(i, DynamicsProcessing.EqBand(true, freqs[i], gain))
                            }
                            dp.setPreEqByChannelIndex(ch, preEq)
                        }
                        dpApplied = true
                    }
                }
            }
            if (dpApplied) {
                runCatching { if (nativeEqualizer?.enabled == true) nativeEqualizer?.enabled = false }
                runCatching { if (nativeBassBoost?.enabled == true) nativeBassBoost?.enabled = false }
            } else {
                if (nativeEqualizer == null) {
                    nativeEqualizer = runCatching { Equalizer(0, 0) }.getOrNull()
                }
                nativeEqualizer?.let { eq ->
                    runCatching {
                        if (!eq.enabled) eq.enabled = true
                        val n = eq.numberOfBands.toInt()
                        val minLv = eq.bandLevelRange[0].toInt()
                        val maxLv = eq.bandLevelRange[1].toInt()
                        for (b in 0 until n) {
                            val idx = (b * (bandsDb.size - 1)) / maxOf(1, n - 1)
                            val boost = if (bassBoost && b == 0) 400 else 0
                            val mB = (bandsDb[idx] * 100f).toInt() + boost
                            eq.setBandLevel(b.toShort(), mB.coerceIn(minLv, maxLv).toShort())
                        }
                    }
                }
                if (bassBoost || cleanSpatial != "off") {
                    if (nativeBassBoost == null) {
                        nativeBassBoost = runCatching { BassBoost(0, 0) }.getOrNull()
                    }
                    nativeBassBoost?.let { bb ->
                        runCatching {
                            if (!bb.enabled) bb.enabled = true
                            bb.setStrength(if (bassBoost) 600 else 280)
                        }
                    }
                } else {
                    runCatching { if (nativeBassBoost?.enabled == true) nativeBassBoost?.enabled = false }
                }
            }
            if ((cleanSpatial == "atmos" || cleanSpatial == "8d" || cleanSpatial == "3d") && !dpApplied) {
                if (nativeVirtualizer == null) {
                    nativeVirtualizer = runCatching { Virtualizer(0, 0) }.getOrNull()
                }
                nativeVirtualizer?.let { v ->
                    runCatching {
                        if (!v.enabled) v.enabled = true
                        v.setStrength(if (cleanSpatial == "8d") 700 else if (cleanSpatial == "3d") 580 else 420)
                    }
                }
            } else {
                runCatching { if (nativeVirtualizer?.enabled == true) nativeVirtualizer?.enabled = false }
            }
            if (cleanSpatial == "8d") {
                if (lastPlayingState) startNative8dOrbit() else updateNative8dOrbitStep()
            } else {
                pauseNative8dOrbit(resetBalance = true)
            }
        } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
    }

    private fun startNative8dOrbit() {
        if (currentSpatialMode != "8d" || orbit8dRunning) return
        orbit8dLastMs = System.currentTimeMillis()
        orbit8dRunning = true
        mainHandler.removeCallbacks(orbit8dRunnable)
        mainHandler.post(orbit8dRunnable)
    }

    internal fun pauseNative8dOrbit(resetBalance: Boolean) {
        orbit8dRunning = false
        mainHandler.removeCallbacks(orbit8dRunnable)
        if (resetBalance && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            orbit8dPan = 0f
            orbit8dAngleDeg = 0
            runCatching {
                val dp = nativeDynamics as? DynamicsProcessing ?: return@runCatching
                val freqs = floatArrayOf(31f, 62f, 125f, 250f, 500f, 1000f, 2000f, 4000f, 8000f, 16000f)
                for (ch in 0..1) {
                    dp.setInputGainbyChannel(ch, 0f)
                    val preEq = DynamicsProcessing.Eq(true, true, 10)
                    for (i in 0 until 10) {
                        val boost = if (currentBassBoost && i <= 1) (5.0f - i * 1.5f) else if (currentBassBoost && i == 2) 2.0f else 0f
                        val gain = (currentBandsDb.getOrElse(i) { 0f } + boost).coerceIn(-12f, 12f)
                        preEq.setBand(i, DynamicsProcessing.EqBand(true, freqs[i], gain))
                    }
                    dp.setPreEqByChannelIndex(ch, preEq)
                }
            }
        }
    }

    private fun updateNative8dOrbitStep() {
        if (currentSpatialMode != "8d" || Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return
        val dp = nativeDynamics as? DynamicsProcessing ?: return
        val nowMs = System.currentTimeMillis()
        val dtSec = ((nowMs - if (orbit8dLastMs > 0L) orbit8dLastMs else nowMs) / 1000.0).coerceIn(0.015, 0.14)
        orbit8dLastMs = nowMs
        val period = when (current8dSpeed) {
            "fast" -> 4.2
            "slow" -> 10.5
            else -> 6.8
        }
        orbit8dTheta = (orbit8dTheta + (2.0 * PI * dtSec) / period) % (2.0 * PI)
        val pan = sin(orbit8dTheta).toFloat()
        val frontBack = cos(orbit8dTheta).toFloat()
        orbit8dPan = pan
        orbit8dAngleDeg = ((orbit8dTheta * 180.0 / PI).roundToInt() % 360 + 360) % 360

        // Acoustic 8D HRTF model: smooth per-channel gain attenuation without resetting Eq biquad filters inside the orbit tick (prevents BT earphone audio lag).
        val rightGainDb = if (pan >= 0f) 1.0f + pan * 1.0f else -((-pan) * 14.5f)
        val leftGainDb = if (pan <= 0f) 1.0f + (-pan) * 1.0f else -(pan * 14.5f)
        val depthTrimDb = if (frontBack < 0f) frontBack * 1.4f else frontBack * 0.4f

        runCatching {
            if (!dp.enabled) dp.enabled = true
            dp.setInputGainbyChannel(0, (leftGainDb + depthTrimDb).coerceIn(-16f, 2.5f))
            dp.setInputGainbyChannel(1, (rightGainDb + depthTrimDb).coerceIn(-16f, 2.5f))
        }
    }

    internal fun buildAudioPipelineTelemetryJson(): String {
        val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        val outRate = am?.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE)?.toIntOrNull() ?: 48000
        val outFrames = am?.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER)?.toIntOrNull() ?: 256
        var outDevice = "Phone Speaker"
        if (am != null) {
            val devs = runCatching { am.getDevices(AudioManager.GET_DEVICES_OUTPUTS) }.getOrNull()
            if (devs != null) {
                val bt = devs.firstOrNull {
                    it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                    it.type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
                    it.type == AudioDeviceInfo.TYPE_BLE_SPEAKER
                }
                val wired = devs.firstOrNull {
                    it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                    it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
                    it.type == AudioDeviceInfo.TYPE_USB_HEADSET ||
                    it.type == AudioDeviceInfo.TYPE_USB_DEVICE
                }
                val picked = bt ?: wired
                if (picked != null) {
                    outDevice = picked.productName?.toString()?.takeIf { it.isNotBlank() } ?: when (picked.type) {
                        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, AudioDeviceInfo.TYPE_BLE_HEADSET -> "Bluetooth Headphones"
                        AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_WIRED_HEADSET -> "Wired Headphones"
                        AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_USB_DEVICE -> "USB Audio DAC"
                        else -> "External Output"
                    }
                }
            }
        }
        val dpOn = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && (nativeDynamics as? DynamicsProcessing)?.enabled == true
        val eqOn = nativeEqualizer?.enabled == true
        val virtOn = nativeVirtualizer?.enabled == true
        val bandsArr = JSONArray().apply {
            for (v in currentBandsDb) put(v.toDouble())
        }
        return JSONObject().apply {
            put("outputSampleRateHz", outRate)
            put("framesPerBuffer", outFrames)
            put("outputDevice", outDevice)
            put("backend", if (dpOn) "Android DynamicsProcessing (Session 0)" else if (eqOn) "Android Equalizer (Session 0)" else "Direct Hardware AudioTrack")
            put("dynamicsEnabled", dpOn)
            put("equalizerEnabled", eqOn)
            put("virtualizerEnabled", virtOn)
            put("spatialMode", currentSpatialMode)
            put("speed8d", current8dSpeed)
            put("eqPreset", currentEqPreset)
            put("bassBoost", currentBassBoost)
            put("orbitRunning", orbit8dRunning)
            put("orbitAngleDeg", orbit8dAngleDeg)
            put("orbitPan", orbit8dPan.toDouble())
            put("bandsDb", bandsArr)
        }.toString()
    }

    internal fun releaseNativeAudioFx() {
        orbit8dRunning = false
        mainHandler.removeCallbacks(orbit8dRunnable)
        lastNativeFxSig = "off"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            runCatching { (nativeDynamics as? DynamicsProcessing)?.release() }
        }
        runCatching { nativeEqualizer?.release() }
        runCatching { nativeBassBoost?.release() }
        runCatching { nativeVirtualizer?.release() }
        nativeDynamics = null
        nativeEqualizer = null
        nativeBassBoost = null
        nativeVirtualizer = null
    }

    private fun scanPickedAudioFolder(treeUri: Uri) {
        ioExecutor.execute {
            val arr = JSONArray()
            try {
                val allowedExt = setOf("mp3", "m4a", "flac", "wav", "ogg", "aac", "opus", "alac", "aiff")
                fun walkTree(parentDocId: String, depth: Int) {
                    if (depth > 3 || arr.length() >= 150) return
                    val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentDocId)
                    contentResolver.query(
                        childrenUri,
                        arrayOf(
                            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                            DocumentsContract.Document.COLUMN_MIME_TYPE
                        ),
                        null, null, null
                    )?.use { cur ->
                        val idIdx = cur.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                        val nameIdx = cur.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                        val mimeIdx = cur.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
                        while (cur.moveToNext() && arr.length() < 150) {
                            val docId = if (idIdx >= 0) cur.getString(idIdx) else continue
                            val name = (if (nameIdx >= 0) cur.getString(nameIdx) else "") ?: continue
                            val mime = (if (mimeIdx >= 0) cur.getString(mimeIdx) else "") ?: ""
                            if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                                walkTree(docId, depth + 1)
                                continue
                            }
                            val ext = name.substringAfterLast('.', "").lowercase(Locale.ROOT)
                            if (!mime.startsWith("audio/") && !allowedExt.contains(ext)) continue
                            val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
                            var title = name.substringBeforeLast('.')
                            var artist = "Local Folder"
                            var durSec = 0
                            val mmr = MediaMetadataRetriever()
                            try {
                                mmr.setDataSource(this, docUri)
                                val mTitle = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE)?.trim()
                                val mArtist = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)?.trim()
                                val mDurMs = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
                                if (!mTitle.isNullOrBlank()) title = mTitle
                                if (!mArtist.isNullOrBlank()) artist = mArtist
                                if (mDurMs > 0L) durSec = (mDurMs / 1000L).toInt()
                            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) } finally {
                                runCatching { mmr.release() }
                            }
                            val obj = JSONObject().apply {
                                put("title", title)
                                put("artist", artist)
                                put("dur", durSec)
                                put("src", "https://open.spotify.com/__local_audio/tree?u=${URLEncoder.encode(docUri.toString(), "UTF-8")}")
                            }
                            arr.put(obj)
                        }
                    }
                }
                val rootDocId = DocumentsContract.getTreeDocumentId(treeUri)
                walkTree(rootDocId, 0)
            } catch (e: Exception) { Logger.warn("MainActivity", "Exception: " + (e.message ?: "")) }
            val qPayload = JSONObject.quote(arr.toString())
            runOnUiThread {
                webViewRef?.evaluateJavascript(
                    "window.__mpOnNativeFolderPicked && window.__mpOnNativeFolderPicked($qPayload)",
                    null
                )
            }
        }
    }

    internal fun launchAudioFolderPicker() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        audioFolderPicker.launch(intent)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    }

    companion object {
        var instance: MainActivity? = null
        @Volatile
        var hadDestroyInProcess: Boolean = false
        @Volatile
        var currentNotification: Notification? = null
        const val CHANNEL_ID = "spotify_playback_channel"
        const val NOTIFICATION_ID = 1001
        const val EXTRA_OPEN_LOCK_SCREEN = "open_lucent_lock_screen"

        fun shouldKeepWebViewAlive(): Boolean {
            val act = instance ?: return MediaPlaybackService.isForegroundRunning
            if (act.isFinishing || act.isDestroyed) return false
            if (act.lastPlayingState || MediaPlaybackService.isForegroundRunning) return true
            return (System.currentTimeMillis() - act.lastPlayingTrueTs) < 15_000L
        }
        private var defaultMobileUaMetadata: androidx.webkit.UserAgentMetadata? = null

        private val desktopUaMetadata: androidx.webkit.UserAgentMetadata by lazy {
            androidx.webkit.UserAgentMetadata.Builder()
                .setBrandVersionList(
                    listOf(
                        androidx.webkit.UserAgentMetadata.BrandVersion.Builder()
                            .setBrand("Google Chrome")
                            .setMajorVersion("131")
                            .setFullVersion("131.0.6778.205")
                            .build(),
                        androidx.webkit.UserAgentMetadata.BrandVersion.Builder()
                            .setBrand("Chromium")
                            .setMajorVersion("131")
                            .setFullVersion("131.0.6778.205")
                            .build(),
                        androidx.webkit.UserAgentMetadata.BrandVersion.Builder()
                            .setBrand("Not_A Brand")
                            .setMajorVersion("24")
                            .setFullVersion("24.0.0.0")
                            .build()
                    )
                )
                .setFullVersion("131.0.6778.205")
                .setPlatform("Windows")
                .setPlatformVersion("15.0.0")
                .setArchitecture("x86")
                .setModel("")
                .setMobile(false)
                .setBitness(64)
                .setWow64(false)
                .build()
        }

        internal const val USER_AGENT = "SpotifyMusicPlayer/2.0 (Android)"
        internal const val DESKTOP_WEB_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    }

    internal fun setKeepScreenOn(enabled: Boolean) {
        runOnUiThread {
            try {
                if (enabled) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } catch (e: Exception) {
                Logger.warn("MainActivity", "setKeepScreenOn failed: ${e.message}")
            }
        }
    }

    internal fun setBluetoothAutoplayEnabled(enabled: Boolean) {
        try {
            getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                .edit()
                .putBoolean("bt_autoplay", enabled)
                .apply()
        } catch (e: Exception) {
            Logger.warn("MainActivity", "setBluetoothAutoplayEnabled failed: ${e.message}")
        }
    }

    internal fun saveBackupWithPicker(json: String, fileName: String) {
        pendingBackupJson = json
        runOnUiThread {
            try {
                val safeName = fileName.ifBlank { "lucent-backup.json" }
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, safeName)
                }
                backupSaveLauncher.launch(intent)
            } catch (e: Exception) {
                pendingBackupJson = null
                Logger.warn("MainActivity", "saveBackupWithPicker failed: ${e.message}")
                webViewRef?.evaluateJavascript("window.__mpOnSafBackupSaved && window.__mpOnSafBackupSaved(false);", null)
            }
        }
    }

    internal fun openBackupWithPicker() {
        runOnUiThread {
            try {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "application/octet-stream"))
                }
                backupOpenLauncher.launch(intent)
            } catch (e: Exception) {
                Logger.warn("MainActivity", "openBackupWithPicker failed: ${e.message}")
                webViewRef?.evaluateJavascript("window.__mpOnSafBackupImported && window.__mpOnSafBackupImported('');", null)
            }
        }
    }

    internal fun canDrawOverlays(): Boolean {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || android.provider.Settings.canDrawOverlays(this)
    }

    internal fun openOverlayPermissionSettings() {
        runOnUiThread {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return@runOnUiThread
            try {
                val intent = Intent(
                    android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    android.net.Uri.parse("package:$packageName")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
            } catch (e: Exception) {
                Logger.warn("MainActivity", "openOverlayPermissionSettings failed: ${e.message}")
                try {
                    startActivity(
                        Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                } catch (_: Exception) { }
            }
        }
    }

    internal fun openAppInfoSettings() {
        runOnUiThread {
            try {
                val intent = Intent(
                    android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    android.net.Uri.parse("package:$packageName")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
            } catch (e: Exception) {
                Logger.warn("MainActivity", "openAppInfoSettings failed: ${e.message}")
            }
        }
    }

    internal fun setAutoShowOnLockScreen(enabled: Boolean) {
        try {
            getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                .edit()
                .putBoolean("lock_auto_show_screen_off", enabled)
                .apply()
        } catch (e: Exception) {
            Logger.warn("MainActivity", "setAutoShowOnLockScreen failed: ${e.message}")
        }
    }

    internal fun isDeviceKeyguardLocked(): Boolean {
        return try {
            val km = getSystemService(Context.KEYGUARD_SERVICE) as? android.app.KeyguardManager
            km?.isKeyguardLocked == true
        } catch (e: Exception) {
            Logger.warn("MainActivity", "isDeviceKeyguardLocked failed: ${e.message}")
            false
        }
    }

    internal fun setLockScreenWindowMode(active: Boolean, allowShowWhenLocked: Boolean) {
        lockScreenModeActive = active
        val showOnLock = active && allowShowWhenLocked
        val keepAwake = active && lastPlayingState
        runOnUiThread {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                    setShowWhenLocked(showOnLock)
                } else {
                    @Suppress("DEPRECATION")
                    if (showOnLock) {
                        window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
                    } else {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
                    }
                }
                if (keepAwake) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else if (!active) {
                    // Only force-clear when leaving lock screen; app keepScreenOn is managed separately.
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            } catch (e: Exception) {
                Logger.warn("MainActivity", "setLockScreenWindowMode failed: ${e.message}")
            }
        }
    }

    internal fun requestUnlockToExitLockScreen() {
        runOnUiThread {
            val notify = { unlocked: Boolean ->
                try {
                    webViewRef?.evaluateJavascript(
                        "window.__mpOnLockScreenUnlocked && window.__mpOnLockScreenUnlocked($unlocked);",
                        null
                    )
                } catch (e: Exception) {
                    Logger.warn("MainActivity", "unlock callback failed: ${e.message}")
                }
            }
            if (!isDeviceKeyguardLocked()) {
                setLockScreenWindowMode(false, false)
                notify(true)
                return@runOnUiThread
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val km = getSystemService(Context.KEYGUARD_SERVICE) as? android.app.KeyguardManager
                if (km == null) {
                    notify(false)
                    return@runOnUiThread
                }
                km.requestDismissKeyguard(
                    this,
                    object : android.app.KeyguardManager.KeyguardDismissCallback() {
                        override fun onDismissSucceeded() {
                            setLockScreenWindowMode(false, false)
                            notify(true)
                        }

                        override fun onDismissCancelled() {
                            notify(false)
                        }

                        override fun onDismissError() {
                            notify(false)
                        }
                    }
                )
            } else {
                // Below Android 8.0 (API 24-25), requestDismissKeyguard does not exist.
                // Keep lock-screen mode active until the user unlocks the device manually.
                android.widget.Toast.makeText(
                    this,
                    "Please unlock your device to exit Lock Screen mode.",
                    android.widget.Toast.LENGTH_SHORT
                ).show()
                notify(false)
            }
        }
    }
}
