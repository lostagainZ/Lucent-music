package com.spotifybrowser.app

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Handles checking GitHub Releases for lostagainZ/Lucent-music and securely
 * downloading, verifying (URL, redirect, SHA-256, package/version/signing cert),
 * and launching the Android installer.
 */
internal object MediaBridgeUpdater {
    @Volatile
    private var lastVerifiedApkUrl: String = ""

    @Volatile
    private var lastVerifiedApkSha256: String? = null

    fun checkForGitHubUpdate(): String {
        return try {
            val conn = (URL(UpdatePolicy.RELEASES_API_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                instanceFollowRedirects = false
                connectTimeout = 8000
                readTimeout = 8000
                setRequestProperty("Accept", "application/vnd.github+json")
                setRequestProperty("User-Agent", "LucentMusic/${BuildConfig.VERSION_NAME}")
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() } ?: ""
            conn.disconnect()
            if (code !in 200..299 || body.isBlank()) {
                return JSONObject().apply {
                    put("ok", false)
                    put("currentVersion", BuildConfig.VERSION_NAME)
                    put("error", "GitHub HTTP $code")
                }.toString()
            }
            val obj = JSONObject(body)
            val tag = obj.optString("tag_name", "").trim()
            val cleanLatest = tag.removePrefix("v").removePrefix("V").trim()
            val current = BuildConfig.VERSION_NAME.removePrefix("v").removePrefix("V").trim()
            val hasUpdate = UpdatePolicy.compareSemver(cleanLatest, current) > 0
            val assets = obj.optJSONArray("assets")
            var apkUrl = ""
            var apkSize = 0L
            var apkDigest: String? = null
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val a = assets.optJSONObject(i) ?: continue
                    val nm = a.optString("name", "").lowercase()
                    if (nm.endsWith(".apk")) {
                        val candidateUrl = a.optString("browser_download_url", "")
                        if (UpdatePolicy.isAllowedReleaseApkUrl(candidateUrl)) {
                            apkUrl = candidateUrl
                            apkSize = a.optLong("size", 0L)
                            apkDigest = UpdatePolicy.normalizeSha256Digest(a.optString("digest", ""))
                            break
                        } else {
                            Logger.warn("Updater", "Rejected APK asset URL outside allowed repo: $candidateUrl")
                        }
                    }
                }
            }
            if (hasUpdate && apkUrl.isNotBlank()) {
                lastVerifiedApkUrl = apkUrl
                lastVerifiedApkSha256 = apkDigest
            }
            JSONObject().apply {
                put("ok", true)
                put("hasUpdate", hasUpdate && apkUrl.isNotBlank())
                put("hasRelease", hasUpdate)
                put("currentVersion", current)
                put("latestVersion", cleanLatest.ifBlank { tag })
                put("releaseName", obj.optString("name", tag))
                put("notes", obj.optString("body", "").take(1200))
                put("apkUrl", apkUrl)
                put("apkSize", apkSize)
                put("sha256", apkDigest ?: "")
            }.toString()
        } catch (e: Exception) {
            Logger.warn("Updater", "Update check failed: ${e.message}")
            JSONObject().apply {
                put("ok", false)
                put("currentVersion", BuildConfig.VERSION_NAME)
                put("error", e.message ?: "Update check failed")
            }.toString()
        }
    }

    fun downloadAndInstallApk(activity: MainActivity, apkUrl: String, version: String): Boolean {
        val url = apkUrl.trim()
        if (!UpdatePolicy.isAllowedReleaseApkUrl(url)) {
            Logger.warn("Updater", "Blocked downloadAndInstallApk for untrusted URL: $url")
            return false
        }
        val expectedSha256 = if (url == lastVerifiedApkUrl) lastVerifiedApkSha256 else null
        Thread {
            val notifyJs = { pct: Int, status: String ->
                val safeStatus = JSONObject.quote(status)
                activity.runOnUiThread {
                    try {
                        activity.webViewRef?.evaluateJavascript(
                            "window.__mpOnUpdateProgress && window.__mpOnUpdateProgress($pct, $safeStatus);",
                            null
                        )
                    } catch (e: Exception) {
                        Logger.warn("Updater", "Progress callback failed: ${e.message}")
                    }
                }
            }
            var outFile: File? = null
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
                    notifyJs(-1, "Please allow 'Install unknown apps' for Lucent, then tap Install again.")
                    activity.runOnUiThread {
                        try {
                            val permIntent = Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:${activity.packageName}")
                            ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
                            activity.startActivity(permIntent)
                        } catch (e: Exception) {
                            Logger.warn("Updater", "Could not open unknown apps settings: ${e.message}")
                        }
                    }
                    return@Thread
                }
                val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
                updatesDir.listFiles()?.forEach { runCatching { it.delete() } }
                val safeVer = version.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "latest" }
                val targetFile = File(updatesDir, "lucent_update_$safeVer.apk")
                outFile = targetFile
                notifyJs(0, "Connecting to GitHub…")
                val conn = openVerifiedUpdateConnection(url)
                val total = conn.contentLengthLong
                var downloaded = 0L
                var lastPct = -1
                val sha = MessageDigest.getInstance("SHA-256")
                conn.inputStream.use { inp ->
                    FileOutputStream(targetFile).use { out ->
                        val buf = ByteArray(16384)
                        while (true) {
                            val read = inp.read(buf)
                            if (read <= 0) break
                            out.write(buf, 0, read)
                            sha.update(buf, 0, read)
                            downloaded += read
                            if (total > 0) {
                                val pct = ((downloaded * 100L) / total).toInt().coerceIn(0, 100)
                                if (pct != lastPct && (pct % 2 == 0 || pct == 100)) {
                                    lastPct = pct
                                    notifyJs(pct, "Downloading update… $pct%")
                                }
                            }
                        }
                    }
                }
                conn.disconnect()
                val actualSha = sha.digest().joinToString("") { "%02x".format(it) }
                if (expectedSha256 != null && !actualSha.equals(expectedSha256, ignoreCase = true)) {
                    targetFile.delete()
                    notifyJs(-1, "Update checksum verification failed — download discarded.")
                    Logger.warn("Updater", "SHA-256 mismatch: expected=$expectedSha256 actual=$actualSha")
                    return@Thread
                }
                notifyJs(100, "Verifying update package…")
                val verifyErr = verifyDownloadedApk(activity, targetFile)
                if (verifyErr != null) {
                    targetFile.delete()
                    notifyJs(-1, verifyErr)
                    Logger.warn("Updater", "APK verification failed: $verifyErr")
                    return@Thread
                }
                notifyJs(100, "Launching installer…")
                val apkUri = FileProvider.getUriForFile(
                    activity,
                    "${activity.packageName}.fileprovider",
                    targetFile
                )
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                activity.runOnUiThread {
                    try {
                        activity.startActivity(installIntent)
                    } catch (e: Exception) {
                        notifyJs(-1, "Installer error: ${e.message}")
                    }
                }
            } catch (e: Exception) {
                runCatching { outFile?.delete() }
                Logger.warn("Updater", "Download failed: ${e.message}")
                notifyJs(-1, "Download failed: ${e.message ?: "network error"}")
            }
        }.start()
        return true
    }

    private fun openVerifiedUpdateConnection(initialUrl: String): HttpURLConnection {
        var currentUrl = initialUrl
        for (hop in 0..5) {
            if (hop == 0 && !UpdatePolicy.isAllowedReleaseApkUrl(currentUrl)) {
                throw SecurityException("Blocked update URL outside ${UpdatePolicy.ALLOWED_REPO} releases")
            }
            if (hop > 0 && !UpdatePolicy.isAllowedRedirectUrl(currentUrl)) {
                throw SecurityException("Blocked untrusted update redirect host")
            }
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 15000
                readTimeout = 30000
                setRequestProperty("User-Agent", "LucentMusic/${BuildConfig.VERSION_NAME}")
            }
            val code = conn.responseCode
            if (code in listOf(301, 302, 303, 307, 308)) {
                val nextLoc = conn.getHeaderField("Location") ?: ""
                conn.disconnect()
                currentUrl = URL(URL(currentUrl), nextLoc).toString()
                continue
            }
            if (code !in 200..299) {
                conn.disconnect()
                throw IOException("Update server returned HTTP $code")
            }
            return conn
        }
        throw IOException("Too many redirects while downloading update")
    }

    private fun verifyDownloadedApk(activity: MainActivity, apkFile: File): String? {
        val pm = activity.packageManager
        val archiveFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            PackageManager.GET_SIGNING_CERTIFICATES
        } else {
            @Suppress("DEPRECATION")
            PackageManager.GET_SIGNATURES
        }
        val archiveInfo = pm.getPackageArchiveInfo(apkFile.absolutePath, archiveFlags)
            ?: return "Downloaded file is not a valid Android APK"
        if (archiveInfo.packageName != activity.packageName) {
            return "APK package mismatch (${archiveInfo.packageName})"
        }
        val installedInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(activity.packageName, PackageManager.PackageInfoFlags.of(archiveFlags.toLong()))
        } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(activity.packageName, archiveFlags)
        }
        val archiveCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            archiveInfo.longVersionCode
        } else {
            @Suppress("DEPRECATION")
            archiveInfo.versionCode.toLong()
        }
        val installedCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            installedInfo.longVersionCode
        } else {
            @Suppress("DEPRECATION")
            installedInfo.versionCode.toLong()
        }
        if (archiveCode <= installedCode) {
            return "Downloaded APK is not newer than the installed version"
        }
        val archiveSigs = signingCertDigests(archiveInfo)
        val installedSigs = signingCertDigests(installedInfo)
        if (archiveSigs.isEmpty() || installedSigs.isEmpty() || archiveSigs != installedSigs) {
            return "APK signing certificate does not match this installation"
        }
        return null
    }

    private fun signingCertDigests(info: PackageInfo): Set<String> {
        val sigs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val signingInfo = info.signingInfo ?: return emptySet()
            if (signingInfo.hasMultipleSigners()) signingInfo.apkContentsSigners
            else signingInfo.signingCertificateHistory
        } else {
            @Suppress("DEPRECATION")
            info.signatures
        } ?: return emptySet()
        return sigs.map { sig ->
            MessageDigest.getInstance("SHA-256")
                .digest(sig.toByteArray())
                .joinToString("") { "%02x".format(it) }
        }.toSet()
    }
}
