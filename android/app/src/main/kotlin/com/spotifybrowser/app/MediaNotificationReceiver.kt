package com.spotifybrowser.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class MediaNotificationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        val action = intent?.action ?: return
        val appCtx = context?.applicationContext
        if (appCtx != null && (action == ACTION_WIDGET_PL_PREV || action == ACTION_WIDGET_PL_NEXT || action == ACTION_WIDGET_PL_PLAY)) {
            if (action == ACTION_WIDGET_PL_PREV) WidgetRenderer.stepPlaylistCarousel(appCtx, -1)
            else if (action == ACTION_WIDGET_PL_NEXT) WidgetRenderer.stepPlaylistCarousel(appCtx, 1)
            val plId = WidgetRenderer.getCurrentCarouselPlaylistId(appCtx)
            val launch = (appCtx.packageManager.getLaunchIntentForPackage(appCtx.packageName)
                ?: Intent(appCtx, MainActivity::class.java)).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra("widget_play_playlist_id", plId)
            }
            try { appCtx.startActivity(launch) } catch (e: Exception) { Logger.warn("MediaNotificationReceiver", "Exception: " + (e.message ?: "")) }
            MainActivity.instance?.handleMediaAction(ACTION_WIDGET_PL_PLAY)
            return
        }
        val act = MainActivity.instance
        if (act != null) {
            act.handleMediaAction(action)
        } else if (context != null && action == ACTION_PLAY_PAUSE) {
            val launch = (context.packageManager.getLaunchIntentForPackage(context.packageName)
                ?: Intent(context, MainActivity::class.java)).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra("auto_resume", true)
            }
            try { context.startActivity(launch) } catch (e: Exception) { Logger.warn("MediaNotificationReceiver", "Exception: " + (e.message ?: "")) }
        }
    }

    companion object {
        const val ACTION_PLAY_PAUSE = "com.spotifybrowser.app.ACTION_PLAY_PAUSE"
        const val ACTION_NEXT = "com.spotifybrowser.app.ACTION_NEXT"
        const val ACTION_PREV = "com.spotifybrowser.app.ACTION_PREV"
        const val ACTION_TOGGLE_LIKE = "com.spotifybrowser.app.ACTION_TOGGLE_LIKE"
        const val ACTION_WIDGET_PL_PREV = "com.spotifybrowser.app.ACTION_WIDGET_PL_PREV"
        const val ACTION_WIDGET_PL_NEXT = "com.spotifybrowser.app.ACTION_WIDGET_PL_NEXT"
        const val ACTION_WIDGET_PL_PLAY = "com.spotifybrowser.app.ACTION_WIDGET_PL_PLAY"
    }
}
