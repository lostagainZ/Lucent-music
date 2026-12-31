package com.spotifybrowser.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.SweepGradient
import android.graphics.Typeface
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

object WidgetRenderer {
    @Volatile
    var cachedArt: Bitmap? = null

    @Volatile
    private var lastRefreshMs: Long = 0L

    @Volatile
    private var lastLyricsRefreshMs: Long = 0L

    private const val PREF_DEFAULT_KEY = "widget_cfg_default"

    fun getDefaultConfig(context: Context): WidgetConfig {
        val prefs = context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        return WidgetConfig.fromJson(prefs.getString(PREF_DEFAULT_KEY, null), WidgetConfig.STYLE_NOW_PLAYING)
    }

    fun saveDefaultConfig(context: Context, cfg: WidgetConfig) {
        context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
            .edit()
            .putString(PREF_DEFAULT_KEY, cfg.toJson())
            .apply()
        refreshAll(context, force = true)
    }

    fun getConfigForWidget(context: Context, appWidgetId: Int, fallbackStyle: String): WidgetConfig {
        val prefs = context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        val perIdRaw = prefs.getString("widget_cfg_$appWidgetId", null)
        if (!perIdRaw.isNullOrBlank()) {
            return WidgetConfig.fromJson(perIdRaw, fallbackStyle)
        }
        val defRaw = prefs.getString(PREF_DEFAULT_KEY, null)
        if (!defRaw.isNullOrBlank()) {
            val base = WidgetConfig.fromJson(defRaw, fallbackStyle)
            return if (fallbackStyle == WidgetConfig.STYLE_NOW_PLAYING || fallbackStyle == WidgetConfig.STYLE_GLASS_STRIP) base else base.copy(style = fallbackStyle)
        }
        return WidgetConfig(style = fallbackStyle, theme = WidgetConfig.THEME_FOLLOW_APP)
    }

    fun saveConfigForWidget(context: Context, appWidgetId: Int, cfg: WidgetConfig) {
        context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
            .edit()
            .putString("widget_cfg_$appWidgetId", cfg.toJson())
            .apply()
    }

    fun deleteWidgetConfig(context: Context, appWidgetIds: IntArray) {
        val ed = context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE).edit()
        for (id in appWidgetIds) ed.remove("widget_cfg_$id")
        ed.apply()
    }

    fun refreshLyricsOnly(context: Context) {
        val now = System.currentTimeMillis()
        if (now - lastLyricsRefreshMs < 260L) return
        lastLyricsRefreshMs = now
        try {
            val mgr = AppWidgetManager.getInstance(context)
            val lyrProviders = listOf(
                LyricsWidgetProvider::class.java to Pair(WidgetConfig.STYLE_LYRICS_PREVIEW, false),
                VinylWidgetProvider::class.java to Pair(WidgetConfig.STYLE_VINYL_WIDE, false),
                SquareVinylWidgetProvider::class.java to Pair(WidgetConfig.STYLE_VINYL_SQUARE, false),
                PlayerWidgetProvider::class.java to Pair(WidgetConfig.STYLE_NOW_PLAYING, true)
            )
            for ((cls, meta) in lyrProviders) {
                val ids = mgr.getAppWidgetIds(ComponentName(context, cls))
                if (ids.isNotEmpty()) {
                    updateProviderWidgets(context, mgr, ids, meta.first, isConfigurableRoot = meta.second)
                }
            }
        } catch (e: Exception) { Logger.warn("WidgetRenderer", "Exception: " + (e.message ?: "")) }
    }

    fun refreshAll(context: Context, force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastRefreshMs < 600L) return
        lastRefreshMs = now
        try {
            val mgr = AppWidgetManager.getInstance(context)
            val providers = listOf(
                PlayerWidgetProvider::class.java to WidgetConfig.STYLE_NOW_PLAYING,
                VinylWidgetProvider::class.java to WidgetConfig.STYLE_VINYL_WIDE,
                MujiCdWidgetProvider::class.java to WidgetConfig.STYLE_MUJI_CD,
                SquareVinylWidgetProvider::class.java to WidgetConfig.STYLE_VINYL_SQUARE,
                StatsWidgetProvider::class.java to WidgetConfig.STYLE_STATS,
                QuoteWidgetProvider::class.java to WidgetConfig.STYLE_MUSIC_QUOTE,
                LyricsWidgetProvider::class.java to WidgetConfig.STYLE_LYRICS_PREVIEW,
                RecentWidgetProvider::class.java to WidgetConfig.STYLE_RECENT_PLAYED,
                PlaylistWidgetProvider::class.java to WidgetConfig.STYLE_PLAYLIST,
                HistoryWidgetProvider::class.java to WidgetConfig.STYLE_LISTEN_HISTORY
            )
            for ((cls, defaultStyle) in providers) {
                val ids = mgr.getAppWidgetIds(ComponentName(context, cls))
                if (ids.isNotEmpty()) {
                    updateProviderWidgets(context, mgr, ids, defaultStyle, isConfigurableRoot = (cls == PlayerWidgetProvider::class.java))
                }
            }
        } catch (e: Exception) { Logger.warn("WidgetRenderer", "Exception: " + (e.message ?: "")) }
    }

    fun updateProviderWidgets(
        context: Context,
        mgr: AppWidgetManager,
        ids: IntArray,
        providerStyle: String,
        isConfigurableRoot: Boolean = false
    ) {
        val prefs = context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        val rawTitle = prefs.getString("widget_title", "Not playing") ?: "Not playing"
        val artist = prefs.getString("widget_artist", "Tap Play to resume") ?: "Tap Play to resume"
        val lyric = prefs.getString("widget_lyric", "") ?: ""
        val lyricNext = prefs.getString("widget_lyric_next", "") ?: ""
        val lyricRatio = prefs.getFloat("widget_lyric_ratio", 1.0f).coerceIn(0f, 1f)
        val isPlaying = prefs.getBoolean("widget_playing", false)
        val isLiked = prefs.getBoolean("widget_liked", false)
        val artHue = prefs.getInt("widget_hue", 215)
        val dataJsonRaw = prefs.getString("widget_data_json", "{}") ?: "{}"
        val dataObj = try { JSONObject(dataJsonRaw) } catch (_: Exception) { JSONObject() }
        val art = cachedArt

        val appLgType = dataObj.optString("liquidType", prefs.getString("lg_type", "frosted") ?: "frosted")
        val appLgBlur = dataObj.optInt("liquidBlur", prefs.getInt("lg_blur", 24))
        val appLgRefract = dataObj.optInt("liquidRefract", prefs.getInt("lg_refract", 55))

        val launchIntent = (context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?: Intent(context, MainActivity::class.java)).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val openPending = PendingIntent.getActivity(
            context, 10, launchIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        fun actionPending(action: String, code: Int): PendingIntent {
            val i = Intent(context, MediaNotificationReceiver::class.java).apply { this.action = action }
            return PendingIntent.getBroadcast(
                context, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        val prevPending = actionPending(MediaNotificationReceiver.ACTION_PREV, 11)
        val ppPending = actionPending(MediaNotificationReceiver.ACTION_PLAY_PAUSE, 12)
        val nextPending = actionPending(MediaNotificationReceiver.ACTION_NEXT, 13)
        val likePending = actionPending(MediaNotificationReceiver.ACTION_TOGGLE_LIKE, 14)

        val isLand = context.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        val density = context.resources.displayMetrics.density.coerceIn(1.5f, 3.5f)

        for (appWidgetId in ids) {
            val cfg = getConfigForWidget(context, appWidgetId, providerStyle)
            val resolvedStyle = if (isConfigurableRoot) {
                val perId = prefs.getString("widget_cfg_$appWidgetId", null)
                if (!perId.isNullOrBlank()) cfg.style else getDefaultConfig(context).style
            } else {
                cfg.style
            }

            // Compute exact DP size of this widget instance (prefer API 31+ exact SizeF slots so resize never stretches/shrinks text)
            val opts = try { mgr.getAppWidgetOptions(appWidgetId) } catch (_: Exception) { null }
            val defW = if (resolvedStyle == WidgetConfig.STYLE_VINYL_SQUARE) 156 else 310
            val defH = when (resolvedStyle) {
                WidgetConfig.STYLE_VINYL_SQUARE -> 156
                WidgetConfig.STYLE_GLASS_STRIP -> 72
                WidgetConfig.STYLE_NOW_PLAYING -> 124
                else -> 158
            }
            var measuredWdp = 0
            var measuredHdp = 0
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S && opts != null) {
                try {
                    val sizes: ArrayList<android.util.SizeF>? = if (android.os.Build.VERSION.SDK_INT >= 33) {
                        opts.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES, android.util.SizeF::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        opts.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES)
                    }
                    if (!sizes.isNullOrEmpty()) {
                        val picked = if (sizes.size == 1) sizes[0] else {
                            sizes.firstOrNull { sz ->
                                if (isLand) sz.width >= sz.height else sz.height >= sz.width * 0.42f
                            } ?: sizes[0]
                        }
                        measuredWdp = kotlin.math.round(picked.width).toInt()
                        measuredHdp = kotlin.math.round(picked.height).toInt()
                    }
                } catch (e: Exception) { Logger.warn("WidgetRenderer", "Exception: " + (e.message ?: "")) }
            }
            val optW = if (measuredWdp > 45) measuredWdp else if (isLand) {
                opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0) ?: 0
            } else {
                opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) ?: 0
            }
            val optH = if (measuredHdp > 32) measuredHdp else if (isLand) {
                opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) ?: 0
            } else {
                opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) ?: 0
            }
            val wDp = (if (optW > 45) optW else defW).coerceIn(108, 640)
            val hDp = (if (optH > 32) optH else defH).coerceIn(52, 640)

            // Cap bitmap pixel area safely under Android RemoteViews Binder IPC limit while keeping ultra-sharp DPI
            val idealScale = density.coerceIn(1.9f, 2.5f)
            val maxPixelArea = 460_000f
            val areaScale = sqrt(maxPixelArea / (wDp * hDp).toFloat().coerceAtLeast(1f))
            val pxPerDp = min(idealScale, areaScale).coerceIn(1.25f, 2.5f)

            val w = (wDp * pxPerDp).toInt().coerceIn(220, 1120)
            val h = (hDp * pxPerDp).toInt().coerceIn(108, 1120)
            val dp = w.toFloat() / wDp.toFloat()

            // Corner radius adapts naturally with widget dimensions
            val minSideDp = min(wDp, hDp).toFloat()
            val cornerPx = when {
                hDp < 84 -> min(w, h) * 0.36f
                minSideDp < 150f -> 18f * dp
                else -> (minSideDp * 0.135f * dp).coerceIn(20f * dp, 28f * dp)
            }.coerceIn(14f * dp, min(w, h) * 0.44f)

            if (resolvedStyle == WidgetConfig.STYLE_VINYL_SQUARE) {
                val views = RemoteViews(context.packageName, R.layout.widget_vinyl_square)
                val pal = resolvePalette(cfg.theme, cfg.opacity, artHue, appLgType)
                views.setImageViewBitmap(
                    R.id.widget_bg_img,
                    createLiquidGlassCardBitmap(w, h, cornerPx, pal, art, appLgBlur, appLgRefract, tintArt = false)
                )
                views.setTextViewText(R.id.widget_title, rawTitle.uppercase())
                views.setTextColor(R.id.widget_title, pal.fg)
                val sqSub = if (cfg.showLyrics && lyric.isNotBlank() && isPlaying) "$artist\n♪ $lyric" else artist
                views.setTextViewText(R.id.widget_sub, sqSub)
                views.setTextColor(R.id.widget_sub, pal.sub)
                val vw = (w * 0.86f).toInt().coerceAtLeast(180)
                val vh = (h * 0.52f).toInt().coerceAtLeast(110)
                views.setImageViewBitmap(R.id.widget_pp, createHalfVinylBitmap(vw, vh, art, artHue, isPlaying, cfg.vinylArtCenter))
                views.setOnClickPendingIntent(R.id.widget_root, openPending)
                views.setOnClickPendingIntent(R.id.widget_pp, ppPending)
                views.setContentDescription(R.id.widget_root, "$rawTitle - $artist")
                views.setContentDescription(
                    R.id.widget_pp,
                    context.getString(if (isPlaying) R.string.notification_action_pause else R.string.notification_action_play) + " - " + rawTitle
                )
                mgr.updateAppWidget(appWidgetId, views)
                continue
            }

            val views = RemoteViews(context.packageName, R.layout.widget_canvas_card)
            val pal = resolvePalette(cfg.theme, cfg.opacity, artHue, appLgType)
            val isPlaybackInteractive = resolvedStyle == WidgetConfig.STYLE_NOW_PLAYING ||
                resolvedStyle == WidgetConfig.STYLE_GLASS_STRIP ||
                resolvedStyle == WidgetConfig.STYLE_VINYL_WIDE ||
                resolvedStyle == WidgetConfig.STYLE_MUJI_CD

            val useArtAura = (resolvedStyle == WidgetConfig.STYLE_NOW_PLAYING ||
                resolvedStyle == WidgetConfig.STYLE_LYRICS_PREVIEW ||
                resolvedStyle == WidgetConfig.STYLE_MUSIC_QUOTE ||
                resolvedStyle == WidgetConfig.STYLE_VINYL_WIDE) && pal.glassType != "regular"

            val cardBmp = if (resolvedStyle == WidgetConfig.STYLE_PLAYLIST) {
                Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            } else {
                createLiquidGlassCardBitmap(w, h, cornerPx, pal, art, appLgBlur, appLgRefract, tintArt = useArtAura)
            }
            val c = Canvas(cardBmp)

            when (resolvedStyle) {
                WidgetConfig.STYLE_STATS -> drawStatsWidget(c, w, h, wDp, hDp, dp, cfg, dataObj, pal.fg, pal.sub, pal.isLight)
                WidgetConfig.STYLE_MUSIC_QUOTE -> drawMusicQuoteWidget(c, w, h, wDp, hDp, dp, cfg, rawTitle, artist, lyric, art, pal.fg, pal.sub)
                WidgetConfig.STYLE_LYRICS_PREVIEW -> drawLyricsPreviewWidget(c, w, h, wDp, hDp, dp, rawTitle, artist, lyric, lyricNext, lyricRatio, dataObj, art, pal.fg, pal.sub)
                WidgetConfig.STYLE_RECENT_PLAYED -> drawTrackListWidget(c, w, h, wDp, hDp, dp, "RECENTLY PLAYED", dataObj.optJSONArray("recentTracks"), false, pal.fg, pal.sub, pal.isLight)
                WidgetConfig.STYLE_LISTEN_HISTORY -> drawTrackListWidget(c, w, h, wDp, hDp, dp, "LISTENING HISTORY", dataObj.optJSONArray("historyTracks"), true, pal.fg, pal.sub, pal.isLight, context)
                WidgetConfig.STYLE_PLAYLIST -> drawPlaylistWidget(c, w, h, wDp, hDp, dp, prefs, appWidgetId, cfg, dataObj, art, pal.fg, pal.sub, pal.isLight)
                WidgetConfig.STYLE_VINYL_WIDE -> drawNowPlayingWidget(c, w, h, wDp, hDp, dp, rawTitle, artist, lyric, isPlaying, isLiked, art, artHue, cfg, pal.fg, pal.sub, useVinyl = true)
                else -> drawNowPlayingWidget(c, w, h, wDp, hDp, dp, rawTitle, artist, lyric, isPlaying, isLiked, art, artHue, cfg, pal.fg, pal.sub, useVinyl = false)
            }

            views.setImageViewBitmap(R.id.widget_bg_img, cardBmp)
            views.setOnClickPendingIntent(R.id.widget_root, openPending)
            views.setContentDescription(
                R.id.widget_root,
                if (resolvedStyle == WidgetConfig.STYLE_PLAYLIST) context.getString(R.string.widget_cd_playlist_root) else "$rawTitle - $artist"
            )
            if (resolvedStyle == WidgetConfig.STYLE_PLAYLIST) {
                views.setViewVisibility(R.id.widget_controls_bar, View.GONE)
                views.setViewVisibility(R.id.widget_pl_bar, View.VISIBLE)
                views.setOnClickPendingIntent(R.id.widget_pl_prev, actionPending(MediaNotificationReceiver.ACTION_WIDGET_PL_PREV, 21))
                views.setOnClickPendingIntent(R.id.widget_pl_play, actionPending(MediaNotificationReceiver.ACTION_WIDGET_PL_PLAY, 22))
                views.setOnClickPendingIntent(R.id.widget_pl_next, actionPending(MediaNotificationReceiver.ACTION_WIDGET_PL_NEXT, 23))
            } else if (isPlaybackInteractive) {
                views.setViewVisibility(R.id.widget_pl_bar, View.GONE)
                val showFullTransport = wDp >= 215
                views.setViewVisibility(R.id.widget_controls_bar, View.VISIBLE)
                views.setViewVisibility(R.id.widget_like, if (cfg.showLike && wDp >= 250 && hDp >= 84) View.VISIBLE else View.GONE)
                views.setViewVisibility(R.id.widget_prev, if (showFullTransport) View.VISIBLE else View.GONE)
                views.setViewVisibility(R.id.widget_next, if (wDp >= 150) View.VISIBLE else View.GONE)
                views.setOnClickPendingIntent(R.id.widget_like, likePending)
                views.setOnClickPendingIntent(R.id.widget_prev, prevPending)
                views.setOnClickPendingIntent(R.id.widget_pp, ppPending)
                views.setOnClickPendingIntent(R.id.widget_next, nextPending)
            } else {
                views.setViewVisibility(R.id.widget_controls_bar, View.GONE)
                views.setViewVisibility(R.id.widget_pl_bar, View.GONE)
            }
            mgr.updateAppWidget(appWidgetId, views)
        }
    }

    private data class WidgetPalette(
        val bg: Int,
        val fg: Int,
        val sub: Int,
        val border: Int,
        val isLight: Boolean,
        val glassType: String
    )

    private fun resolvePalette(theme: String, opacityPct: Int, hueDeg: Int, appLgType: String): WidgetPalette {
        val alpha = ((opacityPct.coerceIn(35, 100) / 100f) * 255f).toInt().coerceIn(72, 255)
        val effTheme = if (theme == WidgetConfig.THEME_FOLLOW_APP) {
            when (appLgType) {
                "regular" -> WidgetConfig.THEME_LIQUID_REGULAR
                "dark" -> WidgetConfig.THEME_LIQUID_DARK
                else -> WidgetConfig.THEME_LIQUID_FROSTED
            }
        } else theme

        return when (effTheme) {
            WidgetConfig.THEME_FROSTED_LIGHT -> WidgetPalette(
                bg = Color.argb(min(244, alpha + 20), 248, 249, 253),
                fg = Color.parseColor("#111319"),
                sub = Color.parseColor("#545B6E"),
                border = Color.TRANSPARENT,
                isLight = true,
                glassType = "frosted"
            )
            WidgetConfig.THEME_LIQUID_REGULAR -> WidgetPalette(
                // Optical clear glass tint — zero harsh white border
                bg = Color.argb(min(136, (alpha * 0.44f).toInt()), 24, 28, 38),
                fg = Color.WHITE,
                sub = Color.argb(228, 238, 242, 255),
                border = Color.TRANSPARENT,
                isLight = false,
                glassType = "regular"
            )
            WidgetConfig.THEME_LIQUID_FROSTED -> WidgetPalette(
                bg = Color.argb(min(224, (alpha * 0.86f).toInt()), 26, 29, 38),
                fg = Color.WHITE,
                sub = Color.argb(220, 224, 229, 242),
                border = Color.TRANSPARENT,
                isLight = false,
                glassType = "frosted"
            )
            WidgetConfig.THEME_MUJI_SAND -> WidgetPalette(
                bg = Color.argb(alpha, 220, 213, 205),
                fg = Color.parseColor("#1B1917"),
                sub = Color.parseColor("#5D5751"),
                border = Color.TRANSPARENT,
                isLight = true,
                glassType = "frosted"
            )
            WidgetConfig.THEME_DYNAMIC_ART -> {
                val baseRgb = Color.HSVToColor(floatArrayOf(((hueDeg % 360) + 360) % 360f, 0.46f, 0.28f))
                WidgetPalette(
                    bg = Color.argb(min(234, alpha + 8), Color.red(baseRgb), Color.green(baseRgb), Color.blue(baseRgb)),
                    fg = Color.WHITE,
                    sub = Color.argb(224, 242, 245, 255),
                    border = Color.TRANSPARENT,
                    isLight = false,
                    glassType = appLgType
                )
            }
            else -> WidgetPalette(
                // Smoked obsidian dark glass — zero perimeter white line
                bg = Color.argb(min(242, (alpha * 0.92f).toInt()), 10, 11, 16),
                fg = Color.WHITE,
                sub = Color.argb(208, 216, 222, 236),
                border = Color.TRANSPARENT,
                isLight = false,
                glassType = "dark"
            )
        }
    }

    private val smallThumbCache = object : android.util.LruCache<String, Bitmap>(32) { }

    private val thumbFetchInFlight = java.util.Collections.synchronizedSet(mutableSetOf<String>())
    private val thumbExecutor = java.util.concurrent.Executors.newFixedThreadPool(2)

    private fun fetchSmallThumb(url: String?, context: Context? = null): Bitmap? {
        val clean = url?.trim() ?: ""
        if (clean.isBlank() || !clean.startsWith("http")) return null
        smallThumbCache.get(clean)?.let { if (!it.isRecycled) return it }
        // Never block or throw NetworkOnMainThreadException on UI thread — fetch async and refresh widget!
        if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) {
            if (context != null && thumbFetchInFlight.add(clean)) {
                val appCtx = context.applicationContext
                thumbExecutor.execute {
                    try {
                        fetchSmallThumb(clean, null)
                        android.os.Handler(android.os.Looper.getMainLooper()).post {
                            refreshAll(appCtx, force = true)
                        }
                    } finally {
                        thumbFetchInFlight.remove(clean)
                    }
                }
            }
            return null
        }
        return try {
            val conn = (java.net.URL(clean).openConnection() as java.net.HttpURLConnection).apply {
                connectTimeout = 2800
                readTimeout = 3200
                setRequestProperty("User-Agent", "LucentMusic/1.0")
            }
            val bytes = conn.inputStream.use { it.readBytes() }
            conn.disconnect()
            val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
            android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            var sample = 1
            while ((bounds.outWidth / sample) > 220 || (bounds.outHeight / sample) > 220) sample *= 2
            val opts = android.graphics.BitmapFactory.Options().apply {
                inSampleSize = sample
                inPreferredConfig = Bitmap.Config.ARGB_8888
            }
            val bmp = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
            if (bmp != null) smallThumbCache.put(clean, bmp)
            bmp
        } catch (_: Exception) {
            null
        }
    }

    fun getCurrentCarouselPlaylistId(context: Context): String {
        val prefs = context.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        val dataJsonRaw = prefs.getString("widget_data_json", "{}") ?: "{}"
        val dataObj = try { JSONObject(dataJsonRaw) } catch (_: Exception) { JSONObject() }
        val pls = dataObj.optJSONArray("playlists") ?: return ""
        if (pls.length() == 0) return ""
        val rawIdx = prefs.getInt("pl_carousel_idx", 0)
        val idx = ((rawIdx % pls.length()) + pls.length()) % pls.length()
        return pls.optJSONObject(idx)?.optString("id", "") ?: ""
    }

    fun stepPlaylistCarousel(context: Context, delta: Int) {
        val appCtx = context.applicationContext
        val prefs = appCtx.getSharedPreferences("mp_prefs", Context.MODE_PRIVATE)
        val dataJsonRaw = prefs.getString("widget_data_json", "{}") ?: "{}"
        val dataObj = try { JSONObject(dataJsonRaw) } catch (_: Exception) { JSONObject() }
        val pls = dataObj.optJSONArray("playlists")
        val len = pls?.length() ?: 0
        if (len > 0) {
            val cur = prefs.getInt("pl_carousel_idx", 0)
            val next = ((cur + delta) % len + len) % len
            prefs.edit().putInt("pl_carousel_idx", next).apply()
        }
        Thread {
            try {
                val mgr = AppWidgetManager.getInstance(appCtx) ?: return@Thread
                val comp = android.content.ComponentName(appCtx, PlaylistWidgetProvider::class.java)
                val ids = mgr.getAppWidgetIds(comp)
                if (ids != null && ids.isNotEmpty()) {
                    updateProviderWidgets(appCtx, mgr, ids, WidgetConfig.STYLE_PLAYLIST, false)
                }
            } catch (e: Exception) { Logger.warn("WidgetRenderer", "Exception: " + (e.message ?: "")) }
        }.start()
    }

    private fun createLiquidGlassCardBitmap(
        w: Int,
        h: Int,
        radius: Float,
        pal: WidgetPalette,
        art: Bitmap?,
        blurStrength: Int,
        refractStrength: Int,
        tintArt: Boolean
    ): Bitmap {
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val rect = RectF(0f, 0f, w.toFloat(), h.toFloat())
        val blNorm = (blurStrength.coerceIn(0, 50) / 50f)

        // Subtle ambient art diffusion underneath glass tint (gives clean BitChord/Apple card depth without harsh stripes or white border)
        if (tintArt && art != null) {
            try {
                val tiny = Bitmap.createScaledBitmap(art, 22, 22, true)
                val ambient = Bitmap.createScaledBitmap(tiny, w, h, true)
                val ambPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { alpha = if (pal.isLight) 54 else 104 }
                c.drawBitmap(ambient, 0f, 0f, ambPaint)
                tiny.recycle()
                ambient.recycle()
            } catch (e: Exception) { Logger.warn("WidgetRenderer", "Exception: " + (e.message ?: "")) }
        }

        // Core liquid glass fill (smooth depth gradient, zero white perimeter ring)
        val topAlpha = Color.alpha(pal.bg)
        val botColor = Color.argb(
            min(255, topAlpha + 22),
            max(0, Color.red(pal.bg) - 8),
            max(0, Color.green(pal.bg) - 8),
            max(0, Color.blue(pal.bg) - 5)
        )
        val basePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(0f, 0f, w.toFloat(), h.toFloat(), pal.bg, botColor, Shader.TileMode.CLAMP)
        }
        c.drawRect(rect, basePaint)

        // Interior soft glass light sheen (only interior fade, never an outline border)
        if (pal.glassType == "frosted" || pal.glassType == "regular") {
            val topHighlight = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(
                    0f, 0f, 0f, h * 0.55f,
                    Color.argb((14 + blNorm * 18).toInt().coerceIn(10, 34), 255, 255, 255),
                    Color.TRANSPARENT,
                    Shader.TileMode.CLAMP
                )
            }
            c.drawRect(rect, topHighlight)
        }

        // Razor-clean PorterDuff SRC_IN corner mask so corners are 100% smooth and free of any white border
        val masked = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val mc = Canvas(masked)
        val maskPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.BLACK }
        mc.drawRoundRect(rect, radius, radius, maskPaint)
        maskPaint.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
        mc.drawBitmap(bmp, 0f, 0f, maskPaint)
        bmp.recycle()
        return masked
    }

    private fun drawNowPlayingWidget(
        c: Canvas, w: Int, h: Int, wDp: Int, hDp: Int, dp: Float,
        title: String, artist: String, lyric: String,
        isPlaying: Boolean, isLiked: Boolean, art: Bitmap?, artHue: Int,
        cfg: WidgetConfig, fg: Int, sub: Int, useVinyl: Boolean
    ) {
        val pad = 14f * dp
        val iconP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fg; style = Paint.Style.FILL; strokeCap = Paint.Cap.ROUND }

        if (hDp < 84) {
            // 4x1 Slim Capsule Bar
            val artSz = (h - pad * 1.4f).toInt().coerceAtLeast(36)
            val artX = pad * 0.8f
            val artY = (h - artSz) / 2f
            drawArtOrPlaceholder(c, art, artX, artY, artSz, 12f * dp, fg)

            val showNext = wDp >= 150
            val ctrlW = (if (showNext) 90f else 48f) * dp
            val textX = artX + artSz + 11f * dp
            val maxTW = max(40f, w - textX - ctrlW - pad)

            val tP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = fg; textSize = 14.5f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val aP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 11.5f * dp }
            c.drawText(ellipsize(title, tP, maxTW), textX, h * 0.46f, tP)
            c.drawText(ellipsize(if (cfg.showLyrics && lyric.isNotBlank() && isPlaying) "♪ $lyric" else artist, aP, maxTW), textX, h * 0.74f, aP)

            val btnY = h * 0.5f
            val nextX = w - 26f * dp
            val ppX = if (showNext) nextX - 42f * dp else nextX
            c.drawCircle(ppX, btnY, 17f * dp, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(44, Color.red(fg), Color.green(fg), Color.blue(fg)) })
            if (isPlaying) drawPauseGlyph(c, ppX, btnY, 8.5f * dp, iconP) else drawPlayGlyph(c, ppX, btnY, 9.5f * dp, iconP)
            if (showNext) drawNextGlyph(c, nextX, btnY, 9f * dp, iconP)
            return
        }

        if (wDp < 215) {
            // 2x2 / 2x3 Compact Square Card
            val artSz = min((h * 0.42f).toInt(), (w * 0.48f).toInt()).coerceAtLeast(44)
            if (useVinyl) {
                val disc = createVinylDiscBitmap(artSz, art, artHue, isPlaying, cfg.vinylArtCenter)
                c.drawBitmap(disc, pad, pad, Paint(Paint.ANTI_ALIAS_FLAG))
            } else {
                drawArtOrPlaceholder(c, art, pad, pad, artSz, 14f * dp, fg)
            }

            if (isPlaying) {
                val pillP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(38, Color.red(fg), Color.green(fg), Color.blue(fg)) }
                c.drawRoundRect(RectF(w - 58f * dp, pad, w - pad, pad + 20f * dp), 10f * dp, 10f * dp, pillP)
                val bP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fg; textSize = 9.5f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER }
                c.drawText("LIVE", w - pad - 22f * dp, pad + 13.5f * dp, bP)
            }

            val textTop = pad + artSz + 18f * dp
            val maxTW = w - pad * 2f - 48f * dp
            val tP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fg; textSize = 15f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD) }
            val aP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 12f * dp }
            c.drawText(ellipsize(title, tP, w - pad * 2f), pad, min(h - 46f * dp, textTop), tP)
            val compactSub = if (cfg.showLyrics && lyric.isNotBlank() && isPlaying) "♪ $lyric" else artist
            c.drawText(ellipsize(compactSub, aP, maxTW), pad, min(h - 26f * dp, textTop + 17f * dp), aP)

            val btnY = h - 25f * dp
            val nextX = w - 26f * dp
            val ppX = if (wDp >= 150) nextX - 42f * dp else nextX
            c.drawCircle(ppX, btnY, 17f * dp, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(44, Color.red(fg), Color.green(fg), Color.blue(fg)) })
            if (isPlaying) drawPauseGlyph(c, ppX, btnY, 8.5f * dp, iconP) else drawPlayGlyph(c, ppX, btnY, 9.5f * dp, iconP)
            if (wDp >= 150) drawNextGlyph(c, nextX, btnY, 9f * dp, iconP)
            return
        }

        // Standard / Large Card (4x2, 4x3, 4x4)
        val artSide = if (useVinyl) {
            min(h - pad * 1.4f, w * 0.34f).toInt().coerceAtLeast(64)
        } else {
            min(h - pad * 2.0f, w * 0.31f).toInt().coerceAtLeast(64)
        }
        val artX = pad
        val artY = (h - artSide) / 2f
        if (useVinyl) {
            val disc = createVinylDiscBitmap(artSide, art, artHue, isPlaying, cfg.vinylArtCenter)
            c.drawBitmap(disc, artX - 2f * dp, artY, Paint(Paint.ANTI_ALIAS_FLAG))
        } else {
            drawArtOrPlaceholder(c, art, artX, artY, artSide, 16f * dp, fg)
        }

        val textX = artX + artSide + 16f * dp
        val maxTextW = max(60f, w - textX - pad)

        val badgeP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = sub; textSize = 10f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); letterSpacing = 0.08f
        }
        c.drawText(if (isPlaying) "NOW PLAYING" else "PAUSED", textX, pad + 14f * dp, badgeP)

        val titleP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = (if (hDp >= 170) 19f else 16.5f) * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val titleY = pad + 38f * dp
        c.drawText(ellipsize(title, titleP, maxTextW), textX, titleY, titleP)

        val subP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = sub; textSize = (if (hDp >= 170) 14f else 12.8f) * dp
        }
        c.drawText(ellipsize(artist, subP, maxTextW), textX, titleY + 20f * dp, subP)

        // Minimal sleek accent divider line under artist/lyrics (zero fake progress)
        val barTop = titleY + (if (cfg.showLyrics && lyric.isNotBlank() && hDp >= 125) 52f else 32f) * dp
        if (barTop + 3f * dp < h - 46f * dp) {
            val barH = 1.5f * dp
            val divP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(if (Color.red(fg) < 60) 28 else 36, Color.red(fg), Color.green(fg), Color.blue(fg))
            }
            c.drawRoundRect(RectF(textX, barTop, textX + maxTextW, barTop + barH), barH, barH, divP)
        }

        if (cfg.showLyrics && lyric.isNotBlank() && hDp >= 125) {
            val lyrP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(232, Color.red(fg), Color.green(fg), Color.blue(fg))
                textSize = 12f * dp
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.ITALIC)
            }
            c.drawText(ellipsize(lyric, lyrP, maxTextW), textX, titleY + 41f * dp, lyrP)
        }

        // Transport hit targets aligned with widget_controls_bar (bottom-right)
        val btnY = h - 28f * dp
        val nextX = w - 28f * dp
        val ppX = nextX - 42f * dp
        val prevX = ppX - 40f * dp
        val likeX = prevX - 38f * dp
        if (cfg.showLike && wDp >= 250 && hDp >= 84) {
            drawStarGlyph(c, likeX, btnY, 9f * dp, isLiked, if (isLiked) Color.parseColor("#FFCC4D") else sub)
        }
        drawPrevGlyph(c, prevX, btnY, 9f * dp, iconP)
        c.drawCircle(ppX, btnY, 17f * dp, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(44, Color.red(fg), Color.green(fg), Color.blue(fg)) })
        if (isPlaying) drawPauseGlyph(c, ppX, btnY, 8.5f * dp, iconP) else drawPlayGlyph(c, ppX, btnY, 9.5f * dp, iconP)
        drawNextGlyph(c, nextX, btnY, 9f * dp, iconP)
    }

    private fun drawLyricsPreviewWidget(
        c: Canvas, w: Int, h: Int, wDp: Int, hDp: Int, dp: Float,
        title: String, artist: String, prefLyric: String, prefNext: String, prefRatio: Float,
        dataObj: JSONObject, art: Bitmap?, fg: Int, sub: Int
    ) {
        val activeLine = prefLyric.ifBlank { dataObj.optString("lyricActive", "") }.ifBlank { "Play a song for live lyrics" }
        val nextLine = prefNext.ifBlank { dataObj.optString("lyricNext", "") }.ifBlank { artist }
        val wordRatio = if (prefLyric.isNotBlank()) prefRatio else dataObj.optDouble("lyricWordRatio", 1.0).toFloat().coerceIn(0f, 1f)

        val pad = 16f * dp
        var startY = pad + 18f * dp
        if (hDp >= 95) {
            var tx = pad
            if (art != null) {
                val thumb = (24f * dp).toInt().coerceAtLeast(20)
                c.drawBitmap(createRoundedArtBitmap(art, thumb, 6f * dp), pad, pad, Paint(Paint.ANTI_ALIAS_FLAG))
                tx = pad + thumb + 8f * dp
            }
            val hdrP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = sub; textSize = 11.5f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            c.drawText(ellipsize("$title · $artist", hdrP, w - tx - pad), tx, pad + 16f * dp, hdrP)
            startY = pad + 48f * dp
        }

        val lyrTextSize = when {
            hDp < 95 -> 15f * dp
            hDp >= 190 -> 20f * dp
            else -> 17.5f * dp
        }
        val lineStep = lyrTextSize * 1.28f
        val lyrP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg
            textSize = lyrTextSize
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val maxW = w - pad * 2f
        val maxY = if (hDp >= 125) h - 38f * dp else h - pad * 0.6f
        val words = activeLine.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        val litCount = if (words.isEmpty()) 0 else max(1, (wordRatio * words.size + 0.35f).toInt().coerceAtMost(words.size))
        var curX = pad
        var curY = startY
        words.forEachIndexed { idx, word ->
            val seg = if (idx < words.lastIndex) "$word " else word
            val segW = lyrP.measureText(seg)
            if (curX + segW > pad + maxW && curX > pad) {
                curX = pad
                curY += lineStep
            }
            if (curY <= maxY) {
                val isLit = idx < litCount
                lyrP.color = if (isLit) Color.WHITE else Color.argb(118, Color.red(fg), Color.green(fg), Color.blue(fg))
                if (isLit) lyrP.setShadowLayer(8f * dp, 0f, 0f, Color.argb(215, 255, 255, 255))
                else lyrP.clearShadowLayer()
                c.drawText(seg, curX, curY, lyrP)
            }
            curX += segW
        }
        lyrP.clearShadowLayer()

        if (hDp >= 125 && nextLine.isNotBlank()) {
            val nextP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(150, Color.red(sub), Color.green(sub), Color.blue(sub))
                textSize = 12.5f * dp
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            c.drawText(ellipsize(nextLine, nextP, maxW), pad, h - pad * 0.9f, nextP)
        }
    }

    private fun drawStatsWidget(
        c: Canvas, w: Int, h: Int, wDp: Int, hDp: Int, dp: Float,
        cfg: WidgetConfig, dataObj: JSONObject,
        fg: Int, sub: Int, isLightBg: Boolean,
        context: Context? = null
    ) {
        val pad = 16f * dp
        val isDaily = cfg.statsPeriod == "daily"
        val srcLabel = dataObj.optString("statsSource", "LOCAL").uppercase()
        val mins = if (isDaily) dataObj.optInt("dailyMin", 0) else dataObj.optInt("weeklyMin", 0)
        val plays = if (isDaily) dataObj.optInt("dailyPlays", 0) else dataObj.optInt("weeklyPlays", 0)
        val topArt = dataObj.optString("weeklyTopArtist", "Keep listening")
        val topTrack = dataObj.optString("weeklyTopTrack", "")

        val pillP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(34, Color.red(fg), Color.green(fg), Color.blue(fg)) }
        val badgeText = if (isDaily) "DAILY STATS" else "WEEKLY STATS"
        val badgeP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = 10f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val pillW = badgeP.measureText(badgeText) + 18f * dp
        c.drawRoundRect(RectF(pad, pad, pad + pillW, pad + 21f * dp), 10.5f * dp, 10.5f * dp, pillP)
        c.drawText(badgeText, pad + 9f * dp, pad + 14f * dp, badgeP)

        val srcP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = sub; textSize = 10f * dp; textAlign = Paint.Align.RIGHT; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        c.drawText(srcLabel, w - pad, pad + 14f * dp, srcP)

        val bigP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = (if (hDp >= 180) 32f else 27f) * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val bigY = pad + 56f * dp
        c.drawText("${mins}m", pad, bigY, bigP)
        val playsP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = sub; textSize = 12.5f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        if (wDp >= 225) {
            c.drawText("$plays streams", pad + bigP.measureText("${mins}m") + 8f * dp, bigY - 2f * dp, playsP)
        } else {
            c.drawText("$plays streams", pad, bigY + 18f * dp, playsP)
        }

        // Responsive 7-day bar chart on right when width allows (>= 225dp)
        if (wDp >= 225 && hDp >= 110) {
            val daysArr = dataObj.optJSONArray("weeklyDays")
            val vals = FloatArray(7) { 1f }
            val labels = Array(7) { "M" }
            val defLbls = arrayOf("M", "T", "W", "T", "F", "S", "S")
            var maxV = 1f
            for (i in 0 until 7) {
                val dObj = daysArr?.optJSONObject(i)
                val v = dObj?.optDouble("min", 0.0)?.toFloat() ?: 0f
                vals[i] = v
                labels[i] = dObj?.optString("label", defLbls[i])?.take(1)?.uppercase() ?: defLbls[i]
                if (v > maxV) maxV = v
            }
            val chartW = min(w * 0.44f, 154f * dp)
            val chartX0 = w - pad - chartW
            val barBaseY = h - (if (hDp >= 150) 34f else 26f) * dp
            val maxBarH = max(24f * dp, barBaseY - (pad + 34f * dp))
            val colStep = chartW / 7f
            val barW = colStep * 0.56f
            val barPaint = Paint(Paint.ANTI_ALIAS_FLAG)
            val lblP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 9.5f * dp; textAlign = Paint.Align.CENTER }
            for (i in 0 until 7) {
                val bx = chartX0 + i * colStep
                val bh = max(6f * dp, (vals[i] / maxV) * maxBarH)
                barPaint.color = if (vals[i] >= maxV * 0.85f && vals[i] > 0f) fg else Color.argb(if (isLightBg) 68 else 78, Color.red(fg), Color.green(fg), Color.blue(fg))
                c.drawRoundRect(RectF(bx, barBaseY - bh, bx + barW, barBaseY), barW / 2f, barW / 2f, barPaint)
                c.drawText(labels[i], bx + barW / 2f, barBaseY + 13f * dp, lblP)
            }
        }

        val footerMaxW = if (wDp >= 225) w * 0.48f else w - pad * 2f
        val footP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = 12f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val footSubP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 11f * dp }
        val footY = h - (if (topTrack.isNotBlank() && hDp >= 135) 30f else 15f) * dp
        c.drawText(ellipsize("Top: $topArt", footP, footerMaxW), pad, footY, footP)
        if (topTrack.isNotBlank() && hDp >= 135) {
            c.drawText(ellipsize(topTrack, footSubP, footerMaxW), pad, h - 14f * dp, footSubP)
        }
    }

    private fun drawMusicQuoteWidget(
        c: Canvas, w: Int, h: Int, wDp: Int, hDp: Int, dp: Float,
        cfg: WidgetConfig, curTitle: String, curArtist: String, curLyric: String,
        art: Bitmap?, fg: Int, sub: Int
    ) {
        val pad = 16f * dp
        val quote = cfg.quoteText.ifBlank { curLyric.ifBlank { "Pick a song lyric or add your quote inside Widget Studio" } }
        val song = cfg.quoteSong.ifBlank { curTitle }
        val artist = cfg.quoteArtist.ifBlank { curArtist }
        val qArt = if (cfg.quoteCover.isNotBlank()) (fetchSmallThumb(cfg.quoteCover) ?: art) else art

        val qMarkP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(88, Color.red(fg), Color.green(fg), Color.blue(fg))
            textSize = 36f * dp; typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        }
        c.drawText("“", pad - 2f * dp, pad + 26f * dp, qMarkP)

        val bodySize = if (hDp >= 180) 17f * dp else 14.5f * dp
        val bodyP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = bodySize; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val footerH = 48f * dp
        val maxLines = ((h - footerH - pad - 22f * dp) / (bodySize * 1.3f)).toInt().coerceIn(2, 5)
        val lines = wrapText(quote, bodyP, w - pad * 2f - 10f * dp, maxLines)
        var y = pad + 38f * dp
        for (ln in lines) {
            c.drawText(ln, pad + 4f * dp, y, bodyP)
            y += bodySize * 1.3f
        }

        val divY = h - 44f * dp
        c.drawLine(pad, divY, w - pad, divY, Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(38, Color.red(fg), Color.green(fg), Color.blue(fg)); strokeWidth = 1f * dp
        })
        var tx = pad
        val aSz = (28f * dp).toInt().coerceAtLeast(22)
        if (qArt != null) {
            c.drawBitmap(createRoundedArtBitmap(qArt, aSz, 7f * dp), pad, h - 36f * dp, Paint(Paint.ANTI_ALIAS_FLAG))
            tx = pad + aSz + 10f * dp
        }
        val songP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = 12f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val artSubP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 10.5f * dp }
        c.drawText(ellipsize(song, songP, w - tx - pad), tx, h - 22f * dp, songP)
        c.drawText(ellipsize(artist, artSubP, w - tx - pad), tx, h - 9f * dp, artSubP)
    }

    private fun drawTrackListWidget(
        c: Canvas, w: Int, h: Int, wDp: Int, hDp: Int, dp: Float,
        heading: String, arr: JSONArray?, showTime: Boolean,
        fg: Int, sub: Int, isLightBg: Boolean,
        context: Context? = null
    ) {
        val pad = 16f * dp
        val hdrP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = sub; textSize = 10.5f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); letterSpacing = 0.08f
        }
        c.drawText(heading, pad, pad + 12f * dp, hdrP)

        val rowBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(if (isLightBg) 18 else 20, Color.red(fg), Color.green(fg), Color.blue(fg))
        }
        val titleP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fg; textSize = 13f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val artP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 11f * dp }
        val timeP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = sub; textSize = 10f * dp; textAlign = Paint.Align.RIGHT }

        val topY = pad + 24f * dp
        val availH = h - topY - pad * 0.6f
        val desiredRows = if (hDp >= 210) 4 else if (hDp >= 155) 3 else 2
        val rowPitch = (availH / desiredRows.coerceAtLeast(1)).coerceIn(34f * dp, 48f * dp)
        val rowH = (rowPitch - 6f * dp).coerceAtLeast(28f * dp)
        val maxRows = min(desiredRows, max(1, (availH / rowPitch).toInt()))
        val count = min(maxRows, arr?.length() ?: 0)
        if (count == 0) {
            c.drawText("Play songs in Lucent to populate", pad, topY + 26f * dp, titleP)
            return
        }
        val thumbSize = (rowH - 6f * dp).toInt().coerceAtLeast(20)
        for (i in 0 until count) {
            val item = arr?.optJSONObject(i) ?: continue
            val ry = topY + i * rowPitch
            c.drawRoundRect(RectF(pad, ry, w - pad, ry + rowH), 11f * dp, 11f * dp, rowBg)
            val tTitle = item.optString("title", "Unknown")
            val tArtist = item.optString("artist", "Spotify")
            val tCover = item.optString("cover", "")
            val tTime = item.optString("timeAgo", "")
            val hasTime = showTime && tTime.isNotBlank() && wDp >= 200
            val thumbX = pad + 4f * dp
            val thumbY = ry + (rowH - thumbSize) / 2f
            val thumbBmp = if (tCover.isNotBlank()) fetchSmallThumb(tCover, context) else null
            if (thumbBmp != null) {
                c.drawBitmap(createRoundedArtBitmap(thumbBmp, thumbSize, 7f * dp), thumbX, thumbY, Paint(Paint.ANTI_ALIAS_FLAG))
            } else {
                val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(38, Color.red(fg), Color.green(fg), Color.blue(fg)) }
                c.drawRoundRect(RectF(thumbX, thumbY, thumbX + thumbSize, thumbY + thumbSize), 7f * dp, 7f * dp, badgePaint)
                val glyphP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = fg; textSize = 11f * dp; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
                }
                c.drawText(tTitle.take(1).uppercase(), thumbX + thumbSize / 2f, thumbY + thumbSize * 0.67f, glyphP)
            }
            val textX = thumbX + thumbSize + 10f * dp
            val maxTW = w - textX - pad - (if (hasTime) 56f * dp else 10f * dp)
            c.drawText(ellipsize(tTitle, titleP, maxTW), textX, ry + rowH * 0.44f, titleP)
            c.drawText(ellipsize(tArtist, artP, maxTW), textX, ry + rowH * 0.78f, artP)
            if (hasTime) {
                c.drawText(tTime, w - pad - 10f * dp, ry + rowH * 0.58f, timeP)
            }
        }
    }

    private fun drawTiltedCoverCard(c: Canvas, art: Bitmap?, cx: Float, cy: Float, side: Float, angleSide: Int, radius: Float, fg: Int) {
        // 3D Cover Flow perspective tilt (-1 = left tilted toward right, +1 = right tilted toward left)
        val halfW = side * 0.42f
        val halfH = side * 0.50f
        val skewH = halfH * 0.76f
        val baseCard = Bitmap.createBitmap(side.toInt().coerceAtLeast(32), side.toInt().coerceAtLeast(32), Bitmap.Config.ARGB_8888)
        val bc = Canvas(baseCard)
        val sSz = baseCard.width
        if (art != null) {
            bc.drawBitmap(createRoundedArtBitmap(art, sSz, radius), 0f, 0f, Paint(Paint.ANTI_ALIAS_FLAG))
        } else {
            val ph = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(68, Color.red(fg), Color.green(fg), Color.blue(fg)) }
            bc.drawRoundRect(RectF(0f, 0f, sSz.toFloat(), sSz.toFloat()), radius, radius, ph)
        }
        val dimOverlay = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(72, 0, 0, 0) }
        bc.drawRoundRect(RectF(0f, 0f, sSz.toFloat(), sSz.toFloat()), radius, radius, dimOverlay)

        val m = android.graphics.Matrix()
        val srcPts = floatArrayOf(0f, 0f, sSz.toFloat(), 0f, sSz.toFloat(), sSz.toFloat(), 0f, sSz.toFloat())
        val dstPts = if (angleSide < 0) {
            floatArrayOf(
                cx - halfW, cy - skewH,
                cx + halfW, cy - halfH,
                cx + halfW, cy + halfH,
                cx - halfW, cy + skewH
            )
        } else {
            floatArrayOf(
                cx - halfW, cy - halfH,
                cx + halfW, cy - skewH,
                cx + halfW, cy + skewH,
                cx - halfW, cy + halfH
            )
        }
        m.setPolyToPoly(srcPts, 0, dstPts, 0, 4)
        c.drawBitmap(baseCard, m, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
        baseCard.recycle()
    }

    private fun drawPlaylistWidget(
        c: Canvas, w: Int, h: Int, wDp: Int, hDp: Int, dp: Float,
        prefs: android.content.SharedPreferences, appWidgetId: Int,
        cfg: WidgetConfig, dataObj: JSONObject, fallbackArt: Bitmap?,
        fg: Int, sub: Int, isLightBg: Boolean,
        context: Context? = null
    ) {
        val pad = 14f * dp
        val pls = dataObj.optJSONArray("playlists")
        val len = pls?.length() ?: 0
        val rawIdx = prefs.getInt("pl_carousel_idx", 0)
        val centerIdx = if (len > 0) ((rawIdx % len) + len) % len else 0
        val prevIdx = if (len > 1) (centerIdx - 1 + len) % len else 0
        val nextIdx = if (len > 1) (centerIdx + 1) % len else 0

        val centerObj = if (len > 0) pls?.optJSONObject(centerIdx) else null
        val prevObj = if (len > 1) pls?.optJSONObject(prevIdx) else null
        val nextObj = if (len > 2 || len == 2) pls?.optJSONObject(nextIdx) else null

        val plName = centerObj?.optString("name", "").takeIf { !it.isNullOrBlank() }
            ?: cfg.playlistName.ifBlank { "Liked Songs" }
        val plCount = centerObj?.optInt("count", 0) ?: 0
        val totalDur = centerObj?.optDouble("totalDur", 0.0)?.toLong() ?: 0L
        val durStr = if (totalDur >= 3600) "${totalDur / 3600}h ${(totalDur % 3600) / 60}m"
        else if (totalDur >= 60) "${totalDur / 60}m"
        else ""
        val metaStr = buildString {
            append(if (plCount > 0) "$plCount songs" else "Playlist")
            if (durStr.isNotBlank()) append(" · $durStr")
            if (len > 1) append("  ·  ${centerIdx + 1}/$len")
        }

        val cArt = centerObj?.optString("cover", "").takeIf { !it.isNullOrBlank() }?.let { fetchSmallThumb(it) } ?: fallbackArt
        val lArt = prevObj?.optString("cover", "").takeIf { !it.isNullOrBlank() }?.let { fetchSmallThumb(it) }
        val rArt = nextObj?.optString("cover", "").takeIf { !it.isNullOrBlank() }?.let { fetchSmallThumb(it) }

        // Pure floating 3D Cover Flow (no glass box, no bottom transport bar; tapping any cover opens that playlist)
        val metaBandH = 42f * dp
        val stageTop = pad * 0.45f
        val stageH = max(56f * dp, h - stageTop - metaBandH - pad * 0.35f)
        val centerSide = min(stageH * 0.94f, w * 0.44f).toInt().coerceAtLeast(52)
        val cx = w / 2f
        val cy = stageTop + stageH / 2f

        // 3D Cover Flow deck (side tilted cards behind center hero card)
        if (len > 1 && wDp >= 160) {
            val sideCard = centerSide * 0.80f
            val offsetX = centerSide * 0.62f
            drawTiltedCoverCard(c, lArt, cx - offsetX, cy, sideCard, -1, 12f * dp, Color.WHITE)
            if (len > 2 || wDp >= 200) {
                drawTiltedCoverCard(c, rArt, cx + offsetX, cy, sideCard, 1, 12f * dp, Color.WHITE)
            }
        }

        // Elevation shadow + hero centered cover
        val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(130, 0, 0, 0) }
        val heroX = cx - centerSide / 2f
        val heroY = cy - centerSide / 2f
        c.drawRoundRect(
            RectF(heroX + 2f * dp, heroY + 6f * dp, heroX + centerSide + 2f * dp, heroY + centerSide + 9f * dp),
            14f * dp, 14f * dp, shadowPaint
        )
        drawArtOrPlaceholder(c, cArt, heroX.toFloat(), heroY.toFloat(), centerSide, 14f * dp, Color.WHITE)

        // Centered Playlist Title & Metadata with crisp shadow so it reads cleanly directly on wallpaper
        val nameP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = (if (hDp >= 175) 15.5f else 14f) * dp
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
            setShadowLayer(7f * dp, 0f, 1.5f * dp, Color.argb(210, 0, 0, 0))
        }
        val subP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(230, 240, 244, 248)
            textSize = 11.2f * dp
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
            setShadowLayer(6f * dp, 0f, 1f * dp, Color.argb(210, 0, 0, 0))
        }
        val titleY = stageTop + stageH + 17f * dp
        c.drawText(ellipsize(plName, nameP, w - pad * 1.5f), cx, titleY, nameP)
        c.drawText(ellipsize(metaStr, subP, w - pad * 1.5f), cx, titleY + 15.5f * dp, subP)
    }

    private fun drawArtOrPlaceholder(c: Canvas, art: Bitmap?, x: Float, y: Float, size: Int, radius: Float, fg: Int) {
        if (art != null) {
            c.drawBitmap(createRoundedArtBitmap(art, size, radius), x, y, Paint(Paint.ANTI_ALIAS_FLAG))
        } else {
            val ph = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(48, Color.red(fg), Color.green(fg), Color.blue(fg)) }
            c.drawRoundRect(RectF(x, y, x + size, y + size), radius, radius, ph)
        }
    }

    private fun ellipsize(text: String, paint: Paint, maxW: Float): String {
        if (paint.measureText(text) <= maxW) return text
        var end = text.length
        while (end > 1 && paint.measureText(text.substring(0, end) + "…") > maxW) end--
        return text.substring(0, end) + "…"
    }

    private fun wrapText(text: String, paint: Paint, maxW: Float, maxLines: Int): List<String> {
        val out = mutableListOf<String>()
        val words = text.trim().split(Regex("\\s+"))
        var line = StringBuilder()
        for (w in words) {
            val cand = if (line.isEmpty()) w else "$line $w"
            if (paint.measureText(cand) <= maxW) {
                line = StringBuilder(cand)
            } else {
                if (line.isNotEmpty()) out.add(line.toString())
                line = StringBuilder(w)
                if (out.size >= maxLines) break
            }
        }
        if (line.isNotEmpty() && out.size < maxLines) out.add(line.toString())
        return out
    }

    private fun drawStarGlyph(c: Canvas, cx: Float, cy: Float, r: Float, filled: Boolean, col: Int) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = col
            style = if (filled) Paint.Style.FILL else Paint.Style.STROKE
            strokeWidth = 3f
        }
        val path = Path()
        for (i in 0 until 10) {
            val rad = if (i % 2 == 0) r else r * 0.44f
            val ang = Math.toRadians((-90 + i * 36).toDouble())
            val px = cx + (Math.cos(ang) * rad).toFloat()
            val py = cy + (Math.sin(ang) * rad).toFloat()
            if (i == 0) path.moveTo(px, py) else path.lineTo(px, py)
        }
        path.close()
        c.drawPath(path, p)
    }

    private fun drawPlayGlyph(c: Canvas, cx: Float, cy: Float, r: Float, p: Paint) {
        val path = Path().apply {
            moveTo(cx - r * 0.42f, cy - r * 0.72f)
            lineTo(cx + r * 0.78f, cy)
            lineTo(cx - r * 0.42f, cy + r * 0.72f)
            close()
        }
        c.drawPath(path, p)
    }

    private fun drawPauseGlyph(c: Canvas, cx: Float, cy: Float, r: Float, p: Paint) {
        c.drawRoundRect(RectF(cx - r * 0.56f, cy - r * 0.65f, cx - r * 0.16f, cy + r * 0.65f), 4f, 4f, p)
        c.drawRoundRect(RectF(cx + r * 0.16f, cy - r * 0.65f, cx + r * 0.56f, cy + r * 0.65f), 4f, 4f, p)
    }

    private fun drawPrevGlyph(c: Canvas, cx: Float, cy: Float, r: Float, p: Paint) {
        c.drawRoundRect(RectF(cx - r * 0.65f, cy - r * 0.6f, cx - r * 0.42f, cy + r * 0.6f), 3f, 3f, p)
        val path = Path().apply {
            moveTo(cx + r * 0.62f, cy - r * 0.62f)
            lineTo(cx - r * 0.34f, cy)
            lineTo(cx + r * 0.62f, cy + r * 0.62f)
            close()
        }
        c.drawPath(path, p)
    }

    private fun drawNextGlyph(c: Canvas, cx: Float, cy: Float, r: Float, p: Paint) {
        c.drawRoundRect(RectF(cx + r * 0.42f, cy - r * 0.6f, cx + r * 0.65f, cy + r * 0.6f), 3f, 3f, p)
        val path = Path().apply {
            moveTo(cx - r * 0.62f, cy - r * 0.62f)
            lineTo(cx + r * 0.34f, cy)
            lineTo(cx - r * 0.62f, cy + r * 0.62f)
            close()
        }
        c.drawPath(path, p)
    }

    private fun createRoundedArtBitmap(src: Bitmap, size: Int, radius: Float): Bitmap {
        val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(out)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        val rect = RectF(0f, 0f, size.toFloat(), size.toFloat())
        c.drawRoundRect(rect, radius, radius, p)
        p.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
        c.drawBitmap(src, null, rect, p)
        return out
    }

    private fun createVinylDiscBitmap(size: Int, art: Bitmap?, hueDeg: Int, isPlaying: Boolean, showArtCenter: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val cx = size * 0.47f
        val cy = size * 0.52f
        val r = size * 0.44f

        val shadow = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(95, 0, 0, 0) }
        c.drawCircle(cx + 3f, cy + 5f, r, shadow)
        c.drawCircle(cx, cy, r, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#111215") })

        val sweep = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = SweepGradient(
                cx, cy,
                intArrayOf(
                    Color.argb(12, 255, 255, 255),
                    Color.argb(56, 255, 255, 255),
                    Color.argb(10, 255, 255, 255),
                    Color.argb(52, 255, 255, 255),
                    Color.argb(12, 255, 255, 255)
                ),
                null
            )
        }
        c.drawCircle(cx, cy, r * 0.96f, sweep)

        val groove = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.2f
            color = Color.argb(42, 255, 255, 255)
        }
        for (pct in listOf(0.88f, 0.80f, 0.72f, 0.64f, 0.56f)) c.drawCircle(cx, cy, r * pct, groove)

        val labelR = r * 0.44f
        if (showArtCenter && art != null) {
            val scaled = Bitmap.createScaledBitmap(art, (labelR * 2).toInt().coerceAtLeast(16), (labelR * 2).toInt().coerceAtLeast(16), true)
            val artPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
            c.save()
            c.translate(cx - labelR, cy - labelR)
            c.drawCircle(labelR, labelR, labelR, artPaint)
            c.restore()
        } else {
            val hueRgb = Color.HSVToColor(floatArrayOf(((hueDeg % 360) + 360) % 360f, 0.55f, 0.88f))
            c.drawCircle(cx, cy, labelR, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = hueRgb })
        }
        c.drawCircle(cx, cy, r * 0.09f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#E8E8EC") })
        c.drawCircle(cx, cy, r * 0.045f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#1B1C20") })

        val pivotX = size * 0.89f
        val pivotY = size * 0.14f
        val armPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#DADDE4")
            style = Paint.Style.STROKE
            strokeWidth = 6f
            strokeCap = Paint.Cap.ROUND
        }
        val tipX = if (isPlaying) cx + r * 0.62f else cx + r * 0.88f
        val tipY = if (isPlaying) cy + r * 0.36f else cy + r * 0.10f
        val path = Path().apply {
            moveTo(pivotX, pivotY)
            lineTo(pivotX - size * 0.02f, cy - r * 0.18f)
            lineTo(tipX, tipY)
        }
        c.drawPath(path, armPaint)
        c.drawCircle(pivotX, pivotY, 10f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#B5B8C0") })
        c.drawCircle(pivotX, pivotY, 5f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#2E3036") })
        c.drawCircle(tipX, tipY, 5f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#222429") })
        return bmp
    }

    private fun createHalfVinylBitmap(w: Int, h: Int, art: Bitmap?, hueDeg: Int, isPlaying: Boolean, showArtCenter: Boolean): Bitmap {
        val discSize = min(w, (h * 1.48f).toInt())
        val full = createVinylDiscBitmap(discSize, art, hueDeg, isPlaying, showArtCenter)
        val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(out)
        c.drawBitmap(full, (w - discSize) / 2f, 8f, Paint(Paint.ANTI_ALIAS_FLAG))
        return out
    }
}
