package com.spotifybrowser.app

import org.json.JSONObject

data class WidgetConfig(
    val style: String = STYLE_NOW_PLAYING,
    val theme: String = THEME_FOLLOW_APP,
    val opacity: Int = 92,
    val showLike: Boolean = true,
    val showLyrics: Boolean = true,
    val vinylArtCenter: Boolean = true,
    val statsPeriod: String = "weekly",
    val quoteText: String = "",
    val quoteSong: String = "",
    val quoteArtist: String = "",
    val quoteCover: String = "",
    val playlistId: String = "",
    val playlistName: String = ""
) {
    fun toJson(): String {
        return JSONObject().apply {
            put("style", style)
            put("theme", theme)
            put("opacity", opacity)
            put("showLike", showLike)
            put("showLyrics", showLyrics)
            put("vinylArtCenter", vinylArtCenter)
            put("statsPeriod", statsPeriod)
            put("quoteText", quoteText)
            put("quoteSong", quoteSong)
            put("quoteArtist", quoteArtist)
            put("quoteCover", quoteCover)
            put("playlistId", playlistId)
            put("playlistName", playlistName)
        }.toString()
    }

    companion object {
        const val STYLE_NOW_PLAYING = "now_playing"
        const val STYLE_STATS = "stats"
        const val STYLE_MUSIC_QUOTE = "music_quote"
        const val STYLE_RECENT_PLAYED = "recent_played"
        const val STYLE_PLAYLIST = "playlist"
        const val STYLE_LYRICS_PREVIEW = "lyrics_preview"
        const val STYLE_LISTEN_HISTORY = "listen_history"
        // Legacy aliases kept compatible
        const val STYLE_VINYL_WIDE = "vinyl_wide"
        const val STYLE_MUJI_CD = "muji_cd"
        const val STYLE_VINYL_SQUARE = "vinyl_square"
        const val STYLE_GLASS_STRIP = "glass_strip"

        const val THEME_FOLLOW_APP = "follow_app"
        const val THEME_LIQUID_FROSTED = "frosted"
        const val THEME_LIQUID_REGULAR = "regular"
        const val THEME_LIQUID_DARK = "liquid_dark"
        const val THEME_FROSTED_LIGHT = "frosted_light"
        const val THEME_MUJI_SAND = "muji_sand"
        const val THEME_DYNAMIC_ART = "dynamic_art"

        fun fromJson(raw: String?, defaultStyle: String = STYLE_NOW_PLAYING): WidgetConfig {
            if (raw.isNullOrBlank()) return WidgetConfig(style = defaultStyle)
            return try {
                val obj = JSONObject(raw)
                WidgetConfig(
                    style = obj.optString("style", defaultStyle).ifBlank { defaultStyle },
                    theme = obj.optString("theme", THEME_FOLLOW_APP).ifBlank { THEME_FOLLOW_APP },
                    opacity = obj.optInt("opacity", 92).coerceIn(35, 100),
                    showLike = obj.optBoolean("showLike", true),
                    showLyrics = obj.optBoolean("showLyrics", true),
                    vinylArtCenter = obj.optBoolean("vinylArtCenter", true),
                    statsPeriod = obj.optString("statsPeriod", "weekly").ifBlank { "weekly" },
                    quoteText = obj.optString("quoteText", ""),
                    quoteSong = obj.optString("quoteSong", ""),
                    quoteArtist = obj.optString("quoteArtist", ""),
                    quoteCover = obj.optString("quoteCover", ""),
                    playlistId = obj.optString("playlistId", ""),
                    playlistName = obj.optString("playlistName", "")
                )
            } catch (_: Exception) {
                WidgetConfig(style = defaultStyle)
            }
        }
    }
}
