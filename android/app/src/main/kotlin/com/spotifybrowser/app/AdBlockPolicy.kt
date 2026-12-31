package com.spotifybrowser.app

/**
 * Pure URL/host policy for the WebView's native Spotify ad blocking.
 *
 * Kept free of Android framework dependencies so the rules can be exercised by plain JVM unit tests.
 */
internal object AdBlockPolicy {
    private fun hostOf(url: String): String {
        val schemeIdx = url.indexOf("://")
        if (schemeIdx < 0) return ""
        val authorityStart = schemeIdx + 3
        var authorityEnd = url.length
        for (i in authorityStart until url.length) {
            val c = url[i]
            if (c == '/' || c == '?' || c == '#') {
                authorityEnd = i
                break
            }
        }
        var authority = url.substring(authorityStart, authorityEnd)
        val at = authority.lastIndexOf('@')
        if (at >= 0) authority = authority.substring(at + 1)
        if (authority.startsWith("[")) {
            val close = authority.indexOf(']')
            return if (close > 0) authority.substring(0, close + 1) else ""
        }
        val colon = authority.indexOf(':')
        if (colon >= 0) authority = authority.substring(0, colon)
        return authority
    }

    fun isAdAudioHostUrl(url: String, enabled: Boolean = true): Boolean {
        if (!enabled) return false
        val lower = url.lowercase()
        if (lower.startsWith("https://open.spotify.com/__local_audio/")) return false
        val host = hostOf(lower)
        if (host == "adstudio-assets.scdn.co" || host.endsWith(".adstudio-assets.scdn.co")) return true
        if (host == "ads-fa.scdn.co" || host == "ads-fa.spotify.com") return true
        return (host.contains("audio-fa") || host.contains("audio-ak") || host.contains("video-fa")) &&
            lower.contains("/ad")
    }

    fun isAdBlockUrl(url: String, enabled: Boolean = true): Boolean {
        if (!enabled) return false
        val lower = url.lowercase()
        if (lower.startsWith("https://open.spotify.com/__local_audio/")) return false
        if (lower.contains("accounts.spotify.com") || lower.contains("recaptcha") || lower.contains("/license") ||
            lower.contains("widevine") || lower.contains("/storage-resolve/") || lower.contains("/track-playback/")
        ) {
            return false
        }
        val host = hostOf(lower)
        val isSpotifyAdEndpoint =
            (host.endsWith("spclient.spotify.com") || host == "spclient.wg.spotify.com") &&
                (lower.contains("/ads/") || lower.contains("/ad-logic/") || lower.contains("/ads-") ||
                    lower.contains("/ad-break") || lower.contains("/ads-config") ||
                    lower.contains("/sponsored-playlist/") || lower.contains("/sponsorship") || lower.contains("/ad-play"))
        if (isSpotifyAdEndpoint) return true
        if (host.startsWith("adeventmetrics") || host.startsWith("adeventtracker") ||
            host == "ads.spotify.com" || host == "pixel.spotify.com" || host == "log2.spotify.com" ||
            host.contains("quicksilver.spotify.com")
        ) {
            return true
        }
        return lower.contains("doubleclick.net") ||
            lower.contains("googlesyndication.com") ||
            lower.contains("googleadservices.com") ||
            lower.contains("moatads.com") ||
            lower.contains("2mdn.net") ||
            lower.contains("amazon-adsystem.com") ||
            lower.contains("scorecardresearch.com") ||
            lower.contains("demdex.net") ||
            lower.contains("adnxs.com") ||
            lower.contains("pubmatic.com") ||
            lower.contains("rubiconproject.com")
    }
}
