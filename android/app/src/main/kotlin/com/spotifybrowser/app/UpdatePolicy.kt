package com.spotifybrowser.app

import java.net.URI
import java.util.Locale

/**
 * Pure URL, redirect, semver, and digest validation rules for in-app GitHub Releases updates.
 * Kept free of Android framework dependencies so JVM unit tests can exercise every rule.
 */
internal object UpdatePolicy {
    const val ALLOWED_REPO = "lostagainZ/Lucent-music"
    const val RELEASES_API_URL = "https://api.github.com/repos/$ALLOWED_REPO/releases/latest"
    private const val ALLOWED_DOWNLOAD_PREFIX = "/$ALLOWED_REPO/releases/download/"

    fun isAllowedReleaseApkUrl(rawUrl: String?): Boolean {
        val uri = parseCleanHttpsUri(rawUrl) ?: return false
        val host = uri.host?.lowercase(Locale.ROOT) ?: return false
        if (host != "github.com") return false
        val path = uri.rawPath ?: return false
        if (!path.startsWith(ALLOWED_DOWNLOAD_PREFIX)) return false
        return path.lowercase(Locale.ROOT).endsWith(".apk")
    }

    fun isAllowedRedirectUrl(rawUrl: String?): Boolean {
        val uri = parseCleanHttpsUri(rawUrl) ?: return false
        val host = uri.host?.lowercase(Locale.ROOT) ?: return false
        if (host == "github.com") {
            val path = uri.rawPath ?: return false
            return path.startsWith(ALLOWED_DOWNLOAD_PREFIX)
        }
        return host == "githubusercontent.com" || host.endsWith(".githubusercontent.com")
    }

    fun normalizeSha256Digest(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val cleaned = raw.trim().lowercase(Locale.ROOT).removePrefix("sha256:")
        if (cleaned.length != 64) return null
        return if (cleaned.all { it in '0'..'9' || it in 'a'..'f' }) cleaned else null
    }

    fun compareSemver(a: String, b: String): Int {
        val pa = a.split(Regex("[^0-9]+")).filter { it.isNotBlank() }.mapNotNull { it.toIntOrNull() }
        val pb = b.split(Regex("[^0-9]+")).filter { it.isNotBlank() }.mapNotNull { it.toIntOrNull() }
        val n = maxOf(pa.size, pb.size, 3)
        for (i in 0 until n) {
            val va = pa.getOrElse(i) { 0 }
            val vb = pb.getOrElse(i) { 0 }
            if (va != vb) return va - vb
        }
        return 0
    }

    private fun parseCleanHttpsUri(rawUrl: String?): URI? {
        val s = rawUrl?.trim() ?: return null
        if (s.isEmpty() || !s.startsWith("https://", ignoreCase = true)) return null
        return try {
            val uri = URI(s)
            if (!uri.scheme.equals("https", ignoreCase = true)) return null
            if (!uri.rawUserInfo.isNullOrEmpty()) return null
            if (uri.port != -1 && uri.port != 443) return null
            val host = uri.host ?: return null
            if (host.startsWith('.') || host.endsWith('.')) return null
            uri
        } catch (_: Exception) {
            null
        }
    }
}
