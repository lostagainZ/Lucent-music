package com.spotifybrowser.app

import android.net.Uri
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * Replaces unrestricted `addJavascriptInterface` with Chromium's origin-locked
 * `WebViewCompat.addWebMessageListener` + `addDocumentStartJavaScript`.
 *
 * Only top-level main-frame documents on https://open.spotify.com can invoke
 * MediaBridge methods or receive the `window.AndroidMedia` / `window.__mpNativeCall` shim.
 */
internal object TrustedBridge {
    private const val BRIDGE_OBJ_NAME = "__LucentNativeBridge"
    private val ALLOWED_ORIGINS = setOf(BridgeOriginPolicy.TRUSTED_ORIGIN)
    private val dispatchExecutor = Executors.newFixedThreadPool(3)
    private val recapExecutor = Executors.newFixedThreadPool(3)

    private val SYNC_CACHE_KEYS = listOf(
        "getAppBrandingJson",
        "getAppVersionInfoJson",
        "getPrefsJson",
        "loadStatsJson",
        "loadResumeStateJson",
        "getHardwareControlsJson",
        "getDownloadedTrackIds",
        "getOfflineCacheStatsJson",
        "getWidgetConfigJson",
        "getSavedAccountsJson",
        "getSupportedRefreshRatesJson",
        "getAudioPipelineJson",
        "getNetworkType",
        "getDisplayRefreshRate",
        "getMaxRefreshRate"
    )

    fun attach(activity: MainActivity, webView: WebView, bridge: MediaBridge) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Logger.warn(
                "TrustedBridge",
                "WEB_MESSAGE_LISTENER unsupported on this WebView; refusing unrestricted addJavascriptInterface"
            )
            return
        }

        val listener = WebViewCompat.WebMessageListener { _, message, sourceOrigin, isMainFrame, replyProxy ->
            if (!isTrustedUri(sourceOrigin, isMainFrame)) {
                Logger.warn("TrustedBridge", "Blocked bridge message from origin=$sourceOrigin mainFrame=$isMainFrame")
                return@WebMessageListener
            }
            val raw = try {
                message.data
            } catch (e: Exception) {
                Logger.warn("TrustedBridge", "Ignored non-text bridge message: ${e.message}")
                null
            } ?: return@WebMessageListener

            val isRecapFetch = try {
                JSONObject(raw).optString("m", "") == "fetchRecapPreview"
            } catch (_: Exception) { false }
            val exec = if (isRecapFetch) recapExecutor else dispatchExecutor
            exec.execute {
                handleMessage(bridge, raw, replyProxy)
            }
        }

        WebViewCompat.addWebMessageListener(webView, BRIDGE_OBJ_NAME, ALLOWED_ORIGINS, listener)

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            val shim = buildShimScript(buildInitialSnapshotJson(bridge))
            WebViewCompat.addDocumentStartJavaScript(webView, shim, ALLOWED_ORIGINS)
        } else {
            Logger.warn("TrustedBridge", "DOCUMENT_START_SCRIPT unsupported; bridge shim will not auto-inject")
        }
    }

    private fun isTrustedUri(origin: Uri?, isMainFrame: Boolean): Boolean {
        if (origin == null) return false
        return BridgeOriginPolicy.isTrustedBridgeOrigin(
            origin.scheme,
            origin.host,
            origin.port,
            isMainFrame
        )
    }

    private fun buildInitialSnapshotJson(bridge: MediaBridge): String {
        val snap = JSONObject()
        try {
            snap.put("getAppBrandingJson", bridge.getAppBrandingJson())
            snap.put("getAppVersionInfoJson", bridge.getAppVersionInfoJson())
            snap.put("getPrefsJson", bridge.getPrefsJson())
            snap.put("loadStatsJson", bridge.loadStatsJson())
            snap.put("loadResumeStateJson", bridge.loadResumeStateJson())
            snap.put("getHardwareControlsJson", bridge.getHardwareControlsJson())
            snap.put("getDownloadedTrackIds", bridge.getDownloadedTrackIds())
            snap.put("getOfflineCacheStatsJson", bridge.getOfflineCacheStatsJson())
            snap.put("getWidgetConfigJson", bridge.getWidgetConfigJson())
            snap.put("getSavedAccountsJson", bridge.getSavedAccountsJson())
            snap.put("getSupportedRefreshRatesJson", bridge.getSupportedRefreshRatesJson())
            snap.put("getAudioPipelineJson", bridge.getAudioPipelineJson())
            snap.put("getNetworkType", bridge.getNetworkType())
            snap.put("getDisplayRefreshRate", bridge.getDisplayRefreshRate().toDouble())
            snap.put("getMaxRefreshRate", bridge.getMaxRefreshRate().toDouble())
        } catch (e: Exception) {
            Logger.warn("TrustedBridge", "Failed building initial snapshot: ${e.message}")
        }
        return snap.toString()
    }

    private fun handleMessage(bridge: MediaBridge, raw: String, replyProxy: JavaScriptReplyProxy) {
        var reqId = ""
        try {
            val obj = JSONObject(raw)
            reqId = obj.optString("id", "")
            val method = obj.optString("m", "")
            val args = obj.optJSONArray("args") ?: JSONArray()
            val result = invokeMethod(bridge, method, args)
            if (reqId.isNotEmpty()) {
                val res = JSONObject()
                res.put("id", reqId)
                res.put("ok", true)
                res.put("v", result ?: JSONObject.NULL)
                replyProxy.postMessage(res.toString())
            }
        } catch (e: Exception) {
            Logger.warn("TrustedBridge", "Bridge dispatch failed: ${e.message}")
            if (reqId.isNotEmpty()) {
                try {
                    val err = JSONObject()
                    err.put("id", reqId)
                    err.put("ok", false)
                    err.put("err", e.message ?: "bridge_error")
                    replyProxy.postMessage(err.toString())
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun s(args: JSONArray, idx: Int): String = args.optString(idx, "")
    private fun b(args: JSONArray, idx: Int): Boolean = args.optBoolean(idx, false)
    private fun i(args: JSONArray, idx: Int): Int = args.optInt(idx, 0)
    private fun l(args: JSONArray, idx: Int): Long = args.optLong(idx, 0L)
    private fun f(args: JSONArray, idx: Int): Float = args.optDouble(idx, 0.0).toFloat()

    private fun invokeMethod(bridge: MediaBridge, method: String, args: JSONArray): Any? = when (method) {
        "updateTrack" -> { bridge.updateTrack(s(args, 0), s(args, 1), b(args, 2)); null }
        "updateTrackWithArt" -> { bridge.updateTrackWithArt(s(args, 0), s(args, 1), b(args, 2), l(args, 3), l(args, 4), s(args, 5)); null }
        "updateTrackRich" -> { bridge.updateTrackRich(s(args, 0), s(args, 1), b(args, 2), l(args, 3), l(args, 4), s(args, 5), b(args, 6)); null }
        "updateLikedState" -> { bridge.updateLikedState(b(args, 0)); null }
        "setThemeLight" -> { bridge.setThemeLight(b(args, 0)); null }
        "haptic" -> { bridge.haptic(s(args, 0)); null }
        "shareSong" -> { bridge.shareSong(s(args, 0), s(args, 1), s(args, 2)); null }
        "saveAccountProfile" -> { bridge.saveAccountProfile(s(args, 0)); null }
        "getSavedAccountsJson" -> bridge.getSavedAccountsJson()
        "switchAccount" -> bridge.switchAccount(s(args, 0))
        "addAnotherAccount" -> { bridge.addAnotherAccount(); null }
        "removeSavedAccount" -> bridge.removeSavedAccount(s(args, 0))
        "signOut" -> { bridge.signOut(); null }
        "extractArtHue" -> { bridge.extractArtHue(s(args, 0), s(args, 1)); null }
        "fetchLyrics" -> { bridge.fetchLyrics(s(args, 0), s(args, 1), s(args, 2)); null }
        "fetchLyricsFromProvider" -> { bridge.fetchLyricsFromProvider(s(args, 0), s(args, 1), s(args, 2), s(args, 3)); null }
        "notifyUiReady" -> { bridge.notifyUiReady(); null }
        "getAppBrandingJson" -> bridge.getAppBrandingJson()
        "setAppBranding" -> { bridge.setAppBranding(s(args, 0), s(args, 1)); null }
        "saveResumeStateJson" -> { bridge.saveResumeStateJson(s(args, 0)); null }
        "loadResumeStateJson" -> bridge.loadResumeStateJson()
        "getDownloadedTrackIds" -> bridge.getDownloadedTrackIds()
        "getOfflineAudioUri" -> bridge.getOfflineAudioUri(s(args, 0))
        "deleteOfflineAudio" -> bridge.deleteOfflineAudio(s(args, 0))
        "downloadAudioTrack" -> { bridge.downloadAudioTrack(s(args, 0), s(args, 1), s(args, 2), s(args, 3), s(args, 4)); null }
        "updateWidgetLyric" -> { bridge.updateWidgetLyric(s(args, 0)); null }
        "updateWidgetDataJson" -> { bridge.updateWidgetDataJson(s(args, 0)); null }
        "updateWidgetLyricState" -> { bridge.updateWidgetLyricState(s(args, 0), s(args, 1), f(args, 2)); null }
        "getWidgetConfigJson" -> bridge.getWidgetConfigJson()
        "saveWidgetConfigJson" -> { bridge.saveWidgetConfigJson(s(args, 0)); null }
        "pinWidgetStyle" -> bridge.pinWidgetStyle(s(args, 0))
        "restartApp" -> { bridge.restartApp(); null }
        "fetchRecapPreview" -> bridge.fetchRecapPreview(s(args, 0), s(args, 1), s(args, 2))
        "pruneRecapPreviews" -> bridge.pruneRecapPreviews(s(args, 0))
        "clearRecapPreviews" -> bridge.clearRecapPreviews()
        "nativeHttpGet" -> bridge.nativeHttpGet(s(args, 0))
        "nativeHttpPostForm" -> bridge.nativeHttpPostForm(s(args, 0), s(args, 1))
        "cacheAudioTrack" -> { bridge.cacheAudioTrack(s(args, 0), s(args, 1), s(args, 2)); null }
        "resolveAndCacheAudioTrack" -> { bridge.resolveAndCacheAudioTrack(s(args, 0), s(args, 1), s(args, 2), s(args, 3), s(args, 4)); null }
        "getOfflineTrackDetailsJson" -> bridge.getOfflineTrackDetailsJson()
        "saveImageDataUrl" -> bridge.saveImageDataUrl(s(args, 0), s(args, 1))
        "shareImageDataUrl" -> { bridge.shareImageDataUrl(s(args, 0), s(args, 1)); null }
        "setHardwareControls" -> { bridge.setHardwareControls(b(args, 0)); null }
        "getHardwareControlsJson" -> bridge.getHardwareControlsJson()
        "getOfflineCacheStatsJson" -> bridge.getOfflineCacheStatsJson()
        "setOfflineCacheLimitMb" -> bridge.setOfflineCacheLimitMb(i(args, 0))
        "clearOfflineAudioCache" -> bridge.clearOfflineAudioCache()
        "pruneOfflineCache" -> bridge.pruneOfflineCache(i(args, 0))
        "saveStatsJson" -> { bridge.saveStatsJson(s(args, 0)); null }
        "loadStatsJson" -> bridge.loadStatsJson()
        "consumePendingDeepLink" -> bridge.consumePendingDeepLink()
        "pickLocalAudioFolder" -> bridge.pickLocalAudioFolder()
        "getOfflineAudioHttpUrl" -> bridge.getOfflineAudioHttpUrl(s(args, 0))
        "proxyFetch" -> {
            val bodyArg = if (args.isNull(4)) null else args.optString(4, null)
            bridge.proxyFetch(s(args, 0), s(args, 1), s(args, 2), s(args, 3), bodyArg)
            null
        }
        "checkLocalLlm" -> { bridge.checkLocalLlm(s(args, 0), s(args, 1)); null }
        "callLocalLlm" -> { bridge.callLocalLlm(s(args, 0), s(args, 1), s(args, 2), s(args, 3), s(args, 4)); null }
        "savePrefsJson" -> { bridge.savePrefsJson(s(args, 0)); null }
        "getPrefsJson" -> bridge.getPrefsJson()
        "prepareLoginUa" -> { bridge.prepareLoginUa(); null }
        "setAdBlockEnabled" -> { bridge.setAdBlockEnabled(b(args, 0)); null }
        "adjustMediaVolume" -> bridge.adjustMediaVolume(i(args, 0))
        "getNetworkType" -> bridge.getNetworkType()
        "openSystemEqualizer" -> bridge.openSystemEqualizer()
        "applyNativeAudioFx" -> { bridge.applyNativeAudioFx(s(args, 0), b(args, 1), s(args, 2)); null }
        "applyNativeAudioFxCustom" -> {
            if (args.length() >= 6) {
                bridge.applyNativeAudioFxCustom(s(args, 0), b(args, 1), s(args, 2), s(args, 3), s(args, 4), b(args, 5))
            } else {
                bridge.applyNativeAudioFxCustom(s(args, 0), b(args, 1), s(args, 2), s(args, 3))
            }
            null
        }
        "getAudioPipelineJson" -> bridge.getAudioPipelineJson()
        "getDisplayRefreshRate" -> bridge.getDisplayRefreshRate().toDouble()
        "getMaxRefreshRate" -> bridge.getMaxRefreshRate().toDouble()
        "getSupportedRefreshRatesJson" -> bridge.getSupportedRefreshRatesJson()
        "setPreferredRefreshRate" -> { bridge.setPreferredRefreshRate(f(args, 0)); null }
        "openExternalUrl" -> bridge.openExternalUrl(s(args, 0))
        "getAppVersionInfoJson" -> bridge.getAppVersionInfoJson()
        "checkForGitHubUpdate" -> bridge.checkForGitHubUpdate()
        "downloadAndInstallApk" -> bridge.downloadAndInstallApk(s(args, 0), s(args, 1))
        "setKeepScreenOn" -> { bridge.setKeepScreenOn(b(args, 0)); null }
        "setBluetoothAutoplayEnabled" -> { bridge.setBluetoothAutoplayEnabled(b(args, 0)); null }
        "setLockScreenWindowMode" -> { bridge.setLockScreenWindowMode(b(args, 0), b(args, 1)); null }
        "isDeviceKeyguardLocked" -> bridge.isDeviceKeyguardLocked()
        "requestUnlockToExitLockScreen" -> { bridge.requestUnlockToExitLockScreen(); null }
        "canDrawOverlays" -> bridge.canDrawOverlays()
        "openOverlayPermissionSettings" -> { bridge.openOverlayPermissionSettings(); null }
        "openAppInfoSettings" -> { bridge.openAppInfoSettings(); null }
        "setAutoShowOnLockScreen" -> { bridge.setAutoShowOnLockScreen(b(args, 0)); null }
        "saveBackupWithPicker" -> { bridge.saveBackupWithPicker(s(args, 0), s(args, 1)); null }
        "openBackupWithPicker" -> { bridge.openBackupWithPicker(); null }
        "dismissLockSplash" -> { bridge.dismissLockSplash(); null }
        else -> {
            Logger.warn("TrustedBridge", "Rejected unknown bridge method: $method")
            throw IllegalArgumentException("Unknown bridge method")
        }
    }

    private fun buildShimScript(initialSnapshotJson: String): String {
        val syncKeysJson = JSONArray(SYNC_CACHE_KEYS).toString()
        return """
            (function () {
              'use strict';
              if (window.self !== window.top) return;
              if (!window.location || window.location.origin !== '${BridgeOriginPolicy.TRUSTED_ORIGIN}') return;
              if (window.__mpNativeBridgeReady) return;
              var rawBridge = window.$BRIDGE_OBJ_NAME;
              if (!rawBridge || typeof rawBridge.postMessage !== 'function') return;
              window.__mpNativeBridgeReady = true;

              var seq = 0;
              var pending = Object.create(null);
              var cache = $initialSnapshotJson || {};
              var syncKeys = $syncKeysJson;
              var syncKeyMap = Object.create(null);
              for (var k = 0; k < syncKeys.length; k++) syncKeyMap[syncKeys[k]] = 1;

              rawBridge.onmessage = function (ev) {
                try {
                  var msg = JSON.parse(String((ev && ev.data) || '{}'));
                  if (!msg || !msg.id) return;
                  var entry = pending[msg.id];
                  if (!entry) return;
                  delete pending[msg.id];
                  clearTimeout(entry.t);
                  if (msg.ok) {
                    if (entry.m && syncKeyMap[entry.m]) cache[entry.m] = msg.v;
                    entry.res(msg.v);
                  } else {
                    entry.rej(new Error(msg.err || 'bridge_error'));
                  }
                } catch (e) {
                  if (window.console && console.warn) console.warn('[LucentBridge] reply parse failed', e);
                }
              };

              function send(method, args) {
                try {
                  rawBridge.postMessage(JSON.stringify({ id: '', m: method, args: args || [] }));
                } catch (e) {
                  if (window.console && console.warn) console.warn('[LucentBridge] send failed', method, e);
                }
              }

              function call(method) {
                var args = Array.prototype.slice.call(arguments, 1);
                return new Promise(function (resolve, reject) {
                  var id = 'nb_' + (++seq);
                  var timer = setTimeout(function () {
                    if (pending[id]) {
                      delete pending[id];
                      reject(new Error('bridge_timeout:' + method));
                    }
                  }, 20000);
                  pending[id] = { res: resolve, rej: reject, t: timer, m: method };
                  try {
                    rawBridge.postMessage(JSON.stringify({ id: id, m: method, args: args }));
                  } catch (e) {
                    clearTimeout(timer);
                    delete pending[id];
                    reject(e);
                  }
                });
              }

              window.__mpNativeCall = call;
              window.__mpNativeCache = cache;

              var am = {
                __originRestricted: true,
                call: call,
                getOfflineAudioHttpUrl: function (trackId) {
                  var safe = String(trackId || '').replace(/[^a-zA-Z0-9_-]/g, '');
                  return safe ? 'https://open.spotify.com/__offline_audio/' + safe : '';
                }
              };

              var voidMethods = [
                'updateTrack', 'updateTrackWithArt', 'updateTrackRich', 'updateLikedState',
                'setThemeLight', 'haptic', 'shareSong', 'saveAccountProfile', 'addAnotherAccount',
                'signOut', 'extractArtHue', 'fetchLyrics', 'fetchLyricsFromProvider',
                'notifyUiReady', 'downloadAudioTrack', 'updateWidgetLyric', 'updateWidgetDataJson',
                'updateWidgetLyricState', 'restartApp', 'cacheAudioTrack', 'resolveAndCacheAudioTrack',
                'shareImageDataUrl', 'setHardwareControls', 'proxyFetch', 'checkLocalLlm',
                'callLocalLlm', 'prepareLoginUa', 'setAdBlockEnabled', 'applyNativeAudioFx',
                'applyNativeAudioFxCustom', 'setPreferredRefreshRate',
                'setKeepScreenOn', 'setBluetoothAutoplayEnabled',
                'setLockScreenWindowMode', 'requestUnlockToExitLockScreen',
                'openOverlayPermissionSettings', 'openAppInfoSettings', 'setAutoShowOnLockScreen',
                'saveBackupWithPicker', 'openBackupWithPicker', 'dismissLockSplash'
              ];
              voidMethods.forEach(function (name) {
                am[name] = function () { send(name, Array.prototype.slice.call(arguments)); };
              });

              var cachedMutators = {
                savePrefsJson: 'getPrefsJson',
                saveStatsJson: 'loadStatsJson',
                saveResumeStateJson: 'loadResumeStateJson',
                saveWidgetConfigJson: 'getWidgetConfigJson'
              };
              Object.keys(cachedMutators).forEach(function (name) {
                var key = cachedMutators[name];
                am[name] = function (val) {
                  cache[key] = String(val == null ? '' : val);
                  send(name, [cache[key]]);
                };
              });
              am.setAppBranding = function (appName, logoId) {
                send('setAppBranding', [String(appName || ''), String(logoId || '')]);
              };

              syncKeys.forEach(function (name) {
                am[name] = function () {
                  call(name).catch(function () {});
                  var v = cache[name];
                  return v === undefined ? (name.indexOf('Rate') >= 0 ? 0 : '') : v;
                };
              });

              var asyncMethods = [
                'switchAccount', 'removeSavedAccount', 'getOfflineAudioUri', 'deleteOfflineAudio',
                'pinWidgetStyle', 'fetchRecapPreview', 'pruneRecapPreviews', 'clearRecapPreviews',
                'nativeHttpGet', 'nativeHttpPostForm', 'getOfflineTrackDetailsJson',
                'saveImageDataUrl', 'setOfflineCacheLimitMb', 'clearOfflineAudioCache',
                'pruneOfflineCache', 'consumePendingDeepLink', 'pickLocalAudioFolder',
                'adjustMediaVolume', 'openSystemEqualizer', 'openExternalUrl',
                'checkForGitHubUpdate', 'downloadAndInstallApk', 'isDeviceKeyguardLocked',
                'canDrawOverlays'
              ];
              asyncMethods.forEach(function (name) {
                am[name] = function () {
                  var args = Array.prototype.slice.call(arguments);
                  return call.apply(null, [name].concat(args));
                };
              });

              window.AndroidMedia = am;
            })();
        """.trimIndent()
    }
}
