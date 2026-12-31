package com.spotifybrowser.app

import android.app.Notification
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat

class MediaPlaybackService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private var screenOffReceiverRegistered = false
    private val screenOffReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action != Intent.ACTION_SCREEN_OFF) return
            try {
                val prefs = getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
                val autoShow = prefs.getBoolean("lock_auto_show_screen_off", false)
                if (!autoShow) return
                val act = MainActivity.instance ?: return
                if (act.isFinishing || act.isDestroyed || !act.isCurrentlyPlaying()) return
                // Pre-mount Lock Screen DOM & opaque cover immediately while screen turns off (zero app flash on wake)
                act.prepareInstantLockScreen()
                val canOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this@MediaPlaybackService)
                if (!canOverlay) return
                val launch = Intent(this@MediaPlaybackService, MainActivity::class.java).apply {
                    putExtra(MainActivity.EXTRA_OPEN_LOCK_SCREEN, true)
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_SINGLE_TOP or
                            Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or
                            Intent.FLAG_ACTIVITY_NO_ANIMATION
                    )
                }
                startActivity(launch)
            } catch (e: Exception) {
                Logger.warn("MediaPlaybackService", "screenOff launch failed: ${e.message}")
            }
        }
    }
    private val leaveForegroundRunnable = Runnable {
        if (MainActivity.instance?.isCurrentlyPlaying() != true && isForegroundRunning) {
            try {
                ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_DETACH)
            } catch (e: Exception) { Logger.warn("MediaPlaybackService", "Exception: " + (e.message ?: "")) }
            isForegroundRunning = false
            MainActivity.instance?.syncForegroundStoppedFromService()
        }
    }

    override fun onCreate() {
        super.onCreate()
        isServiceAlive = true
        if (!screenOffReceiverRegistered) {
            try {
                val filter = IntentFilter(Intent.ACTION_SCREEN_OFF)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    registerReceiver(screenOffReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
                } else {
                    registerReceiver(screenOffReceiver, filter)
                }
                screenOffReceiverRegistered = true
            } catch (e: Exception) {
                Logger.warn("MediaPlaybackService", "registerReceiver ACTION_SCREEN_OFF failed: ${e.message}")
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        isServiceAlive = true
        val act = intent?.action
        if (act == ACTION_STOP) {
            handler.removeCallbacks(leaveForegroundRunnable)
            try {
                ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            } catch (e: Exception) { Logger.warn("MediaPlaybackService", "Exception: " + (e.message ?: "")) }
            isForegroundRunning = false
            MainActivity.instance?.syncForegroundStoppedFromService()
            stopSelf()
            return START_NOT_STICKY
        }

        val notification: Notification = MainActivity.currentNotification ?: run {
            stopSelf()
            return START_NOT_STICKY
        }

        val fgsType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
        } else {
            0
        }

        if (act == ACTION_PAUSE_GRACE) {
            if (!isForegroundRunning) {
                try {
                    ServiceCompat.startForeground(this, MainActivity.NOTIFICATION_ID, notification, fgsType)
                    isForegroundRunning = true
                } catch (_: Exception) {
                    isForegroundRunning = false
                }
            } else {
                try {
                    NotificationManagerCompat.from(this).notify(MainActivity.NOTIFICATION_ID, notification)
                } catch (e: Exception) { Logger.warn("MediaPlaybackService", "Exception: " + (e.message ?: "")) }
            }
            handler.removeCallbacks(leaveForegroundRunnable)
            handler.postDelayed(leaveForegroundRunnable, PAUSE_GRACE_MS)
            return START_STICKY
        }

        handler.removeCallbacks(leaveForegroundRunnable)
        try {
            ServiceCompat.startForeground(this, MainActivity.NOTIFICATION_ID, notification, fgsType)
            isForegroundRunning = true
        } catch (_: Exception) {
            isForegroundRunning = false
            stopSelf()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        if (screenOffReceiverRegistered) {
            try {
                unregisterReceiver(screenOffReceiver)
            } catch (e: Exception) {
                Logger.warn("MediaPlaybackService", "unregisterReceiver ACTION_SCREEN_OFF failed: ${e.message}")
            }
            screenOffReceiverRegistered = false
        }
        handler.removeCallbacksAndMessages(null)
        isForegroundRunning = false
        isServiceAlive = false
        MainActivity.instance?.syncForegroundStoppedFromService()
        super.onDestroy()
    }

    companion object {
        const val ACTION_UPDATE = "com.spotifybrowser.app.SERVICE_UPDATE"
        const val ACTION_PAUSE_GRACE = "com.spotifybrowser.app.SERVICE_PAUSE_GRACE"
        const val ACTION_STOP = "com.spotifybrowser.app.SERVICE_STOP"
        private const val PAUSE_GRACE_MS = 90_000L

        @Volatile
        var isForegroundRunning: Boolean = false

        @Volatile
        var isServiceAlive: Boolean = false
    }
}
