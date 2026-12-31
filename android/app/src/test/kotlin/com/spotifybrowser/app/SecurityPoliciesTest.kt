package com.spotifybrowser.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SecurityPoliciesTest {
    @Test
    fun bridgeOriginPolicyAllowsOnlyMainFrameOpenSpotifyHttps() {
        assertTrue(BridgeOriginPolicy.isTrustedBridgeOrigin("https", "open.spotify.com", -1, true))
        assertTrue(BridgeOriginPolicy.isTrustedBridgeOrigin("https", "OPEN.SPOTIFY.COM", 443, true))

        assertFalse(BridgeOriginPolicy.isTrustedBridgeOrigin("https", "open.spotify.com", 443, false))
        assertFalse(BridgeOriginPolicy.isTrustedBridgeOrigin("http", "open.spotify.com", 80, true))
        assertFalse(BridgeOriginPolicy.isTrustedBridgeOrigin("https", "accounts.spotify.com", 443, true))
        assertFalse(BridgeOriginPolicy.isTrustedBridgeOrigin("https", "open.spotify.com.evil.com", 443, true))
        assertFalse(BridgeOriginPolicy.isTrustedBridgeOrigin("https", "open.spotify.com", 8443, true))
        assertFalse(BridgeOriginPolicy.isTrustedBridgeOrigin("https", null, -1, true))
    }

    @Test
    fun updatePolicyAllowsOnlyRepoReleasesAndValidRedirects() {
        val validApk = "https://github.com/DG181/Lucent-Spotify-web/releases/download/v1.2.0/lucent.apk"
        assertTrue(UpdatePolicy.isAllowedReleaseApkUrl(validApk))
        assertFalse(UpdatePolicy.isAllowedReleaseApkUrl("https://github.com/other/repo/releases/download/v1.2.0/app.apk"))
        assertFalse(UpdatePolicy.isAllowedReleaseApkUrl("http://github.com/DG181/Lucent-Spotify-web/releases/download/v1.2.0/lucent.apk"))
        assertFalse(UpdatePolicy.isAllowedReleaseApkUrl("https://github.com/DG181/Lucent-Spotify-web/releases/download/v1.2.0/file.zip"))
        assertFalse(UpdatePolicy.isAllowedReleaseApkUrl("https://user@github.com/DG181/Lucent-Spotify-web/releases/download/v1.2.0/lucent.apk"))

        assertTrue(UpdatePolicy.isAllowedRedirectUrl("https://objects.githubusercontent.com/github-production-release-asset/123"))
        assertTrue(UpdatePolicy.isAllowedRedirectUrl("https://release-assets.githubusercontent.com/asset"))
        assertFalse(UpdatePolicy.isAllowedRedirectUrl("https://evil.example.com/lucent.apk"))
        assertFalse(UpdatePolicy.isAllowedRedirectUrl("http://objects.githubusercontent.com/asset"))
    }

    @Test
    fun updatePolicyNormalizesSha256AndComparesSemver() {
        val hex = "a".repeat(64)
        assertEquals(hex, UpdatePolicy.normalizeSha256Digest("sha256:${hex.uppercase()}"))
        assertEquals(hex, UpdatePolicy.normalizeSha256Digest(hex))
        assertNull(UpdatePolicy.normalizeSha256Digest("sha256:1234"))
        assertNull(UpdatePolicy.normalizeSha256Digest("z".repeat(64)))

        assertTrue(UpdatePolicy.compareSemver("1.2.0", "1.1.9") > 0)
        assertTrue(UpdatePolicy.compareSemver("1.1.2", "1.1.2") == 0)
        assertTrue(UpdatePolicy.compareSemver("1.0.9", "1.1.0") < 0)
    }

    @Test
    fun adBlockPolicyExemptsLocalAudioAndAuth() {
        assertFalse(AdBlockPolicy.isAdAudioHostUrl("https://open.spotify.com/__local_audio/123"))
        assertFalse(AdBlockPolicy.isAdBlockUrl("https://open.spotify.com/__local_audio/123"))
        assertFalse(AdBlockPolicy.isAdBlockUrl("https://accounts.spotify.com/login"))
        assertTrue(AdBlockPolicy.isAdAudioHostUrl("https://ads-fa.scdn.co/audio/test"))
        assertTrue(AdBlockPolicy.isAdBlockUrl("https://spclient.wg.spotify.com/ads/v2/config"))
    }
}
