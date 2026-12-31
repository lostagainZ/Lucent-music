package com.spotifybrowser.app

/**
 * Origin and frame policy for the native WebView message bridge.
 *
 * Kept free of Android framework dependencies so JVM unit tests can exercise it directly.
 */
internal object BridgeOriginPolicy {
    const val TRUSTED_ORIGIN = "https://open.spotify.com"
    const val TRUSTED_HOST = "open.spotify.com"

    /**
     * Returns true only for top-level main-frame HTTPS messages from open.spotify.com
     * on the default HTTPS port.
     */
    fun isTrustedBridgeOrigin(
        scheme: String?,
        host: String?,
        port: Int,
        isMainFrame: Boolean
    ): Boolean {
        if (!isMainFrame) return false
        if (!scheme.equals("https", ignoreCase = true)) return false
        val cleanHost = host?.trim()?.lowercase()?.trimEnd('.') ?: return false
        if (cleanHost != TRUSTED_HOST) return false
        return port == -1 || port == 443
    }
}
