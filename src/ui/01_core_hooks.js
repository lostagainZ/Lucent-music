// Music Player UI & Spotify Web Integration (v2.0.0)
// Runs at document-start inside open.spotify.com WebView / Userscript environment.
(function () {
  'use strict';

  try {
    if (window.self !== window.top) return;
    if (window.location && window.location.hostname && window.location.hostname !== 'open.spotify.com') {
      return;
    }
  } catch {
    return;
  }

  const pageWin = typeof unsafeWindow !== 'undefined' && unsafeWindow ? unsafeWindow : window;

  try {
    if (pageWin.__mpPlayerUiLoaded) return;
    pageWin.__mpPlayerUiLoaded = true;
  } catch {
    return;
  }

  const _mpLogLast = Object.create(null);
  function mpLogWarn(ctx, err) {
    try {
      const key = String(ctx || 'ui');
      const now = Date.now();
      if (_mpLogLast[key] && now - _mpLogLast[key] < 3000) return;
      _mpLogLast[key] = now;
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn(`[Lucent:${key}]`, err && err.message ? err.message : err);
      }
    } catch (_logErr) {
      // Never throw from logger.
    }
  }

  /* ================== DOCUMENT-START PASSIVE HOOKS ================== */
  const AUTH = {
    accessToken: null,
    clientToken: null,
    clientId: null,
    appVersion: '1.3.6.1874.g61b9bcdb1ef2',
    deviceId: null,
    username: null,
    displayName: null,
    pfpUrl: null,
    country: null,
    isAnonymous: null,
    product: null,
  };

  // Persisted GraphQL operations synced from open.spotify.com bundles (Myspoti GqlOps)
  const GQL_OPS = {
    home: '5fb7da7a03ee2776c0670856609cb85a189a3cecc36cc160b91cde79063b9cf1',
    libraryV3: '390c78e5b951029bad359785e69b07b536a509c581cbcd0aded5e5067f187455',
    fetchLibraryTracks: '087278b20b743578a6262c2b0b4bcd20d879c503cc359a2285baf083ef944240',
    fetchPlaylist: '21ea11a6ac75a5f3e01fd365d29c18e0a4a8b7dc09f89bbb5d73910190c6acaf',
    fetchPlaylistContents: '21ea11a6ac75a5f3e01fd365d29c18e0a4a8b7dc09f89bbb5d73910190c6acaf',
    fetchPlaylistMetadata: '21ea11a6ac75a5f3e01fd365d29c18e0a4a8b7dc09f89bbb5d73910190c6acaf',
    addToLibrary: '896ebcb47815681340860d121cb5d494e157e2a78d3950385cd54e0393c67148',
    removeFromLibrary: '896ebcb47815681340860d121cb5d494e157e2a78d3950385cd54e0393c67148',
    addToPlaylist: 'b907ad6b088d5bf7680fa81198996d58398c2d55dfcdf59fcc959e0be98a418a',
    removeFromPlaylist: 'b907ad6b088d5bf7680fa81198996d58398c2d55dfcdf59fcc959e0be98a418a',
    moveItemsInPlaylist: 'b907ad6b088d5bf7680fa81198996d58398c2d55dfcdf59fcc959e0be98a418a',
    pinLibraryItem: '896ebcb47815681340860d121cb5d494e157e2a78d3950385cd54e0393c67148',
    unpinLibraryItem: '896ebcb47815681340860d121cb5d494e157e2a78d3950385cd54e0393c67148',
    queryArtistOverview: '9f8134ef565e78621f1e1793555bd6633c5ac144ae0f89604ed3ae3f80b3c8e6',
    queryArtistDiscographyAll: '5e07d323febb57b4a56a42abbf781490e58764aa45feb6e3dc0591564fc56599',
    queryArtistRelated: '3d031d6cb22a2aa7c8d203d49b49df731f58b1e2799cc38d9876d58771aa66f3',
    queryArtistAppearsOn: '9a4bb7a20d6720fe52d7b47bc001cfa91940ddf5e7113761460b4a288d18a4c1',
    getAlbum: '11c9cad9cb24c4f9e25ef9456f68621cfd6006a90f679e729c1d2f2fd70dfe16',
    getTrack: 'a8ef9e9f02b836feb0da3003c31dbb30decc6f4b473ef89ca88c882386d668de',
    searchDesktop: 'eef7cc54888d91bdd6802623477873caa3948ae173a0c34fd86827b267e94c03',
    searchTopResultsList: 'dd78eaff943eba629ed70ee25517b9cea0dcaa41193e2592ae2727660b21892c',
    searchTracks: 'b02683192a98dde7966b5e6655a79eeb62713eab703eda9902c932818dd52751',
    searchArtists: '7bf95d754fdbe32c8b161fbbe54d1ae50974900df4dce4c8f1afcbcad153224d',
    searchAlbums: '202cb3305e31e5a0767ba7925f28bd728cf8f8b0217e6da43909056071cd70e9',
    searchPlaylists: 'd520014e748f9ea44f7707d8df1819867ac1205e8b7f3e28f22fe5fc858921b1',
    profileAttributes: '08ffb4730af3746e04a8301396f20875dbbce10c75243803091a9274eacc8ac0',
    accountAttributes: 'd48062d0df0a256ff78ed9e232b83d238dcd710b371efd304b0e178b62595582',
    userTopContent: '61b7353d3625780022dbc63d459eb64cd609e7e5e2a820f9160d65030efe2e15',
    queryWhatsNewFeed: 'd889c8c936ab192af8ced595427f5ba2acdf63478fdc0a181c8d477f8322630e',
    recentSearches: 'ece96d7b82c820fb9938dd1df50dee3e53737d808c3883e3d01c467c423601b0',
    removeRecentSearches: 'ece96d7b82c820fb9938dd1df50dee3e53737d808c3883e3d01c467c423601b0',
    browseAll: 'dbd8b55e09a58afc52eab438bc228ba28fd72ac2f2148c6c26354980e4579001',
    browsePage: 'f5c4e6d668f5716464a231c1cc8b22c1cbf6ad68b09929fd7de813a30581298b',
    fetchEntitiesForRecentlyPlayed: 'cf5d2e94ffd82788470788ae1f6090cc3e9e774fb8fd383580634c6e6f50f7be',
    queryTrackCreditsGroupedModal: 'f135fb9be58a72d041ab5d214d817021a272405d883860468e2627afb01a3ca9',
    smartShuffle: '3384085be84fbf2f855b024f99bc06cded1c0fd71af3a8fb8abb84e9656faba2',
  };
  let gqlOpsRefreshedForBuild = '';

  const SP_MEDIA = {
    handlers: Object.create(null),
    metadata: null,
    liveMeta: null,
    liveMetaTs: 0,
    playbackState: 'none',
    position: 0,
    duration: 0,
    playbackRate: 1,
    audioEl: null,
    lastConnectState: null,
    lastConnectTs: 0,
    lastConnectPosMs: 0,
    spclientOrigin: 'https://gae2-spclient.spotify.com',
    adActive: false,
    adActiveSince: 0,
    intendedPlayTs: 0,
    explicitPauseTs: 0,
    trackZeroUri: '',
    trackZeroSinceTs: 0,
    stallRecoveryCount: 0,
    lastStallRecoveryTs: 0,
    lastReportedTrackKey: '',
    lastReportedPos: 0,
    trackSwitchTs: 0,
    userSeekTs: 0,
    mediaEls: new Set(),
    canvasUrls: new Map(),
    canvasBlobs: new Map(),
    noCanvasUris: new Set(),
    freeVideoUrls: new Map(),
    freeVideoPending: new Set(),
    _activeCanvasBlobUrl: '',
    _npvTriggered: false,
    _lastCanvasGqlUri: '',
    _npvRetryCount: 0,
    _npvLastAttemptTs: 0,
    _trackCanvasKey: '',
    _trackCanvasChangedAt: 0,
    _staleCanvasVideoMap: new WeakMap(),
    _trackToCanvasSrc: new Map(),
    _canvasSrcToTrack: new Map(),
    streamerPlayer: null,
  };

  function isCanvasVideoEl(el) {
    if (!el || String(el.tagName || '').toUpperCase() !== 'VIDEO') return false;
    try {
      const src = String(el.currentSrc || el.src || '').toLowerCase();
      if (src.includes('canvaz') || src.includes('canv')) return true;
      if ((el.videoWidth && el.videoWidth > 0) || (el.videoHeight && el.videoHeight > 0)) return true;
      if (el.loop) return true;
      if (el.closest && el.closest('[data-testid*="canvas" i], [class*="canvas" i], [class*="Canvas"]')) return true;
      if (isFinite(el.duration) && el.duration > 0 && el.duration < 15 && el.muted) return true;
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    return false;
  }

  function isUsableSpotifyAudioEl(el, trackDurSec = 0) {
    if (!el || (el.dataset && el.dataset.mpLocal === '1')) return false;
    if (isCanvasVideoEl(el)) return false;
    const dur = Number(el.duration);
    if (isFinite(dur) && dur > 0) {
      if (dur < 25) return false;
      if (trackDurSec > 25 && Math.abs(dur - trackDurSec) > 18) return false;
    }
    return true;
  }

  function isSpotifyAdData(info) {
    if (!info || typeof info !== 'object') return false;
    const uri = String(info.uri || info.track?.uri || '').trim().toLowerCase();
    if (uri.startsWith('spotify:ad:') || uri.startsWith('spotify:interruption:') || uri.includes(':ad:')) return true;
    const tr = info.track || null;
    const meta = info.meta || tr?.metadata || {};
    const tType = String(tr?.type || tr?.media_type || tr?.track_type || tr?.provider || '').toLowerCase();
    if (
      tType === 'ad' ||
      tType === 'interruption' ||
      meta.is_advertisement === 'true' ||
      Boolean(meta.ad_id) ||
      Boolean(meta.click_url)
    ) {
      return true;
    }
    const title = String(info.title || meta.title || tr?.name || '').trim();
    if (/^advertisement$/i.test(title) || /^sponsored$/i.test(title)) return true;
    return false;
  }

  function muteSpotifyMediaForAd(mute) {
    const toggleNode = (node) => {
      if (!node || (node.dataset && node.dataset.mpLocal === '1')) return;
      // Never touch muted looping Canva/UI backdrop videos (avoids unmuting & decoder stutter)
      if (node.tagName === 'VIDEO' && node.closest && node.closest('#mp-root, #spn-shell, #mp-lock-screen, #tw-shell, #tw-fs')) return;
      try {
        const isWiredMaster = Boolean(typeof masterGainNode !== 'undefined' && masterGainNode && typeof wiredMediaMap !== 'undefined' && wiredMediaMap.get(node));
        if (mute) {
          if (node.dataset && node.dataset.mpAdMuted !== '1') {
            node.dataset.mpAdMuted = '1';
            node.dataset.mpPrevMuted = node.muted ? '1' : '0';
            node.dataset.mpPrevVol = String(typeof node.volume === 'number' ? node.volume : 1);
          }
          // Never use muted=true or volume=0 on hidden WebView media — Chromium pauses it!
          node.muted = false;
          try { node.volume = 0.001; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
        } else if (node.dataset && node.dataset.mpAdMuted === '1') {
          const prevMuted = node.dataset.mpPrevMuted === '1';
          const prevVol = parseFloat(node.dataset.mpPrevVol || '1');
          delete node.dataset.mpAdMuted;
          delete node.dataset.mpPrevMuted;
          delete node.dataset.mpPrevVol;
          // Only restore muted=false when unmuting after adBlock (never leave a real track stuck muted)
          node.muted = Boolean(prevMuted && prevVol === 0);
          if (isWiredMaster) {
            try { node.volume = 1; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          } else if (isFinite(prevVol) && prevVol > 0 && prevVol <= 1) {
            try { node.volume = prevVol; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          } else {
            try { node.volume = Math.max(0.05, Math.min(1, Number(PR.vol ?? 1))); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          }
          try { node.playbackRate = S.speed || 1; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
        } else {
          // Recover any non-local media element left muted or sped up across element swap/recreation
          if (node.muted) node.muted = false;
          if (!isWiredMaster && node.volume === 0 && Number(PR.vol ?? 1) > 0) {
            try { node.volume = Math.max(0.05, Math.min(1, Number(PR.vol ?? 1))); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          }
          if (node.playbackRate && node.playbackRate > 2) {
            try { node.playbackRate = S.speed || 1; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          }
        }
      } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    };
    try {
      document.querySelectorAll('audio, video').forEach(toggleNode);
      if (SP_MEDIA.audioEl) toggleNode(SP_MEDIA.audioEl);
      if (SP_MEDIA.streamerPlayer?._player) toggleNode(SP_MEDIA.streamerPlayer._player);
      if (SP_MEDIA.mediaEls && SP_MEDIA.mediaEls.size) {
        for (const mEl of SP_MEDIA.mediaEls) toggleNode(mEl);
      }
      if (typeof masterGainNode !== 'undefined' && masterGainNode) {
        try {
          masterGainNode.gain.value = mute ? 0 : Math.max(0, Math.min(1, Number(PR.vol ?? 1)));
        } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
      }
      if (SP_MEDIA.streamerPlayer && !SP_MEDIA._streamerGainBroken && typeof SP_MEDIA.streamerPlayer._setAudioGain === 'function') {
        const isWiredSp = Boolean(typeof masterGainNode !== 'undefined' && masterGainNode && typeof wiredMediaMap !== 'undefined' && SP_MEDIA.streamerPlayer._player && wiredMediaMap.get(SP_MEDIA.streamerPlayer._player));
        try {
          SP_MEDIA.streamerPlayer._setAudioGain(mute ? 0 : (isWiredSp ? 1 : Math.max(0, Math.min(1, Number(PR.vol ?? 1)))));
        } catch (_mpErr) {
          if (_mpErr && /getAudioGain/i.test(String(_mpErr.message || _mpErr))) {
            SP_MEDIA._streamerGainBroken = true;
          } else {
            mpLogWarn("01_core_hooks", _mpErr);
          }
        }
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  let notifyPlaybackCb = null;
  let playbackNotifyScheduled = false;
  function schedulePlaybackSync() {
    if (!notifyPlaybackCb || playbackNotifyScheduled) return;
    playbackNotifyScheduled = true;
    Promise.resolve().then(() => {
      playbackNotifyScheduled = false;
      try { notifyPlaybackCb(); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    });
  }

  const nativeFetch =
    typeof pageWin.fetch === 'function'
      ? pageWin.fetch
      : typeof window.fetch === 'function'
        ? window.fetch
        : null;

  function isSpotifyApiHost(urlStr) {
    try {
      const u = new URL(urlStr, pageWin.location.origin);
      return u.hostname === 'spotify.com' || u.hostname.endsWith('.spotify.com');
    } catch {
      return false;
    }
  }

  function isSpotifyAdAudioUrl(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    const lower = urlStr.toLowerCase();
    if (lower.startsWith('https://open.spotify.com/__local_audio/')) return false;
    if (/^https?:\/\/(?:[a-z0-9-]+\.)?adstudio-assets\.scdn\.co\//i.test(lower)) return true;
    if (/^https?:\/\/(?:ads-fa)\.(?:spotify\.com|scdn\.co)\//i.test(lower)) return true;
    return /^https?:\/\/(?:audio-fa|audio-ak|video-fa)[a-z0-9.-]*\.(?:spotify\.com|scdn\.co)\/ad/i.test(lower);
  }

  function stripAdFormatsFromDeviceReg(bodyStr) {
    if (!bodyStr || typeof bodyStr !== 'string') return bodyStr;
    try {
      const root = JSON.parse(bodyStr);
      const formats = root?.device?.capabilities?.manifest_formats;
      if (!Array.isArray(formats)) return bodyStr;
      const adFormats = new Set(['manifest_urls_audio_ad', 'file_urls_mp3']);
      const kept = formats.filter((f) => !adFormats.has(f));
      if (kept.length === formats.length) return bodyStr;
      root.device.capabilities.manifest_formats = kept;
      return JSON.stringify(root);
    } catch {
      return bodyStr;
    }
  }

  function isSpotifyAdRequestUrl(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    const lower = urlStr.toLowerCase();
    if (lower.startsWith('https://open.spotify.com/__local_audio/')) return false;
    if (lower.includes('accounts.spotify.com') || lower.includes('recaptcha') || lower.includes('/license') || lower.includes('widevine') || lower.includes('/storage-resolve/') || lower.includes('/track-playback/')) return false;
    if (isSpotifyAdAudioUrl(lower)) return true;
    if (/^https?:\/\/(?:[a-z0-9-]+-spclient\.spotify\.com|spclient\.wg\.spotify\.com)\/(?:ads|ad-logic|ads-[a-z0-9-]+|ad-break|sponsorship[a-z0-9-]*|ad-play)(?:\/|\?|$)/i.test(lower)) {
      return true;
    }
    if (/^https?:\/\/(?:[a-z0-9-]+\.)?(?:cookielaw\.org|onetrust\.com)\//i.test(lower) || lower.includes('/otsdkstub')) {
      return true;
    }
    if (/^https?:\/\/(?:adeventmetrics|adeventtracker|ads|ads-fa|adstudio-assets|pixel|log2)[a-z0-9.-]*\.(?:spotify\.com|scdn\.co)\//i.test(lower)) {
      return true;
    }
    if (/^https?:\/\/video-fa\.scdn\.co\/ad/i.test(lower)) return true;
    return /(?:doubleclick\.net|googlesyndication\.com|googleadservices\.com|moatads\.com|2mdn\.net|amazon-adsystem\.com|scorecardresearch\.com|demdex\.net|adnxs\.com|pubmatic\.com|rubiconproject\.com)/i.test(lower);
  }

  function isBlockedPathfinderSectionType(typename) {
    if (!typename) return false;
    const t = String(typename);
    if (
      t === 'HomeNativeAdsSectionData' ||
      t === 'HomePromotionSectionData' ||
      t === 'HomeSpotlightSectionData'
    ) return true;
    return /Ads|Promo|Spotlight|Sponsored/i.test(t);
  }

  function filterPathfinderAdPayload(data) {
    let changed = false;
    if (!data || typeof data !== 'object') return { data, changed };
    const filterList = (arr) => {
      if (!Array.isArray(arr)) return arr;
      const out = arr.filter((sec) => {
        const tn = sec?.__typename || sec?.data?.__typename || '';
        return !isBlockedPathfinderSectionType(tn);
      });
      if (out.length !== arr.length) changed = true;
      return out;
    };
    if (Array.isArray(data?.data?.home?.sectionContainer?.sections?.items)) {
      data.data.home.sectionContainer.sections.items = filterList(data.data.home.sectionContainer.sections.items);
    }
    if (Array.isArray(data?.home?.sections)) {
      data.home.sections = filterList(data.home.sections);
    }
    if (Array.isArray(data?.home?.sectionContainer?.sections?.items)) {
      data.home.sectionContainer.sections.items = filterList(data.home.sectionContainer.sections.items);
    }
    return { data, changed };
  }

  function collectCanvasUrlsFromPayload(node, depth = 0, ctxUri = '') {
    if (!node || typeof node !== 'object' || depth > 7) return;
    try {
      const nextUri = (typeof node.uri === 'string' && node.uri.startsWith('spotify:track:'))
        ? node.uri
        : ((typeof node.trackUri === 'string' && node.trackUri.startsWith('spotify:track:'))
          ? node.trackUri
          : ((typeof node.entityUri === 'string' && node.entityUri.startsWith('spotify:track:')) ? node.entityUri : ctxUri));
      const cvUrl = (typeof node.canvas?.url === 'string' && node.canvas.url)
        || (typeof node.canvasUrl === 'string' && node.canvasUrl)
        || (typeof node['canvas.url'] === 'string' && node['canvas.url'])
        || (typeof node.metadata?.['canvas.url'] === 'string' && node.metadata['canvas.url'])
        || ((typeof node.url === 'string' && node.url.includes('canvaz.scdn.co')) ? node.url : '');
      if (cvUrl && nextUri && !cvUrl.startsWith('blob:')) {
        const prevUrl = SP_MEDIA.canvasUrls.get(nextUri) || '';
        SP_MEDIA.canvasUrls.set(nextUri, cvUrl);
        const tid = nextUri.split(':').pop();
        if (tid) SP_MEDIA.canvasUrls.set(tid, cvUrl);
        if (SP_MEDIA.canvasUrls.size > 80) {
          const firstKey = SP_MEDIA.canvasUrls.keys().next().value;
          if (firstKey) SP_MEDIA.canvasUrls.delete(firstKey);
        }
        if (prevUrl !== cvUrl && typeof pageWin.__mpOnCanvasDiscovered === 'function') {
          try { pageWin.__mpOnCanvasDiscovered(nextUri, cvUrl); } catch (_) {}
        }
      }
      if (Array.isArray(node)) {
        for (let i = 0; i < Math.min(node.length, 40); i++) {
          collectCanvasUrlsFromPayload(node[i], depth + 1, nextUri);
        }
      } else {
        const keys = Object.keys(node);
        for (let i = 0; i < Math.min(keys.length, 40); i++) {
          const val = node[keys[i]];
          if (val && typeof val === 'object') collectCanvasUrlsFromPayload(val, depth + 1, nextUri);
        }
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  function inspectHeaders(headersLike) {
    if (!headersLike) return false;
    let changed = false;
    try {
      if (typeof headersLike.get === 'function') {
        const a = headersLike.get('authorization');
        const c = headersLike.get('client-token');
        if (a && /^Bearer\s+/i.test(a)) {
          const tok = a.replace(/^Bearer\s+/i, '').trim();
          if (tok && tok !== AUTH.accessToken) { AUTH.accessToken = tok; changed = true; }
        }
        if (c) {
          const ct = String(c).trim();
          if (ct && ct !== AUTH.clientToken) { AUTH.clientToken = ct; changed = true; }
        }
        return changed;
      }
      if (Array.isArray(headersLike)) {
        for (const pair of headersLike) {
          if (!pair || pair.length < 2) continue;
          const k = String(pair[0]).toLowerCase();
          if (k === 'authorization' && /^Bearer\s+/i.test(pair[1])) {
            const tok = String(pair[1]).replace(/^Bearer\s+/i, '').trim();
            if (tok && tok !== AUTH.accessToken) { AUTH.accessToken = tok; changed = true; }
          } else if (k === 'client-token') {
            const ct = String(pair[1]).trim();
            if (ct && ct !== AUTH.clientToken) { AUTH.clientToken = ct; changed = true; }
          }
        }
        return changed;
      }
      if (typeof headersLike === 'object') {
        for (const k of Object.keys(headersLike)) {
          const v = headersLike[k];
          const kl = k.toLowerCase();
          if (kl === 'authorization' && typeof v === 'string' && /^Bearer\s+/i.test(v)) {
            const tok = v.replace(/^Bearer\s+/i, '').trim();
            if (tok && tok !== AUTH.accessToken) { AUTH.accessToken = tok; changed = true; }
          } else if (kl === 'client-token' && typeof v === 'string') {
            const ct = v.trim();
            if (ct && ct !== AUTH.clientToken) { AUTH.clientToken = ct; changed = true; }
          }
        }
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    return changed;
  }

  function sniffDeviceIdFromUrl(urlStr) {
    try {
      const s = String(urlStr);
      const hm = s.match(/^(https:\/\/(?:[a-z0-9-]+-spclient\.spotify\.com|spclient\.wg\.spotify\.com))\//i);
      if (hm && hm[1] && !hm[1].includes('spclient.wg.spotify.com')) {
        SP_MEDIA.spclientOrigin = hm[1];
      }
      const m = s.match(/\/devices\/(?:hobs_)?([a-zA-Z0-9_-]{8,})/);
      if (m && m[1] && !s.includes('/devices/hobs_')) AUTH.deviceId = m[1];
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  let credsSyncScheduled = false;
  let onCredsReadyCb = null;
  function notifyCredentialsUpdated() {
    if (!onCredsReadyCb || credsSyncScheduled) return;
    credsSyncScheduled = true;
    Promise.resolve().then(() => {
      credsSyncScheduled = false;
      try { onCredsReadyCb(); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    });
  }

  function installPassiveHooks() {
    try {
      if (pageWin.__mpPassiveHooks) return;
      pageWin.__mpPassiveHooks = true;
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    if (nativeFetch) {
      try {
        const mpProxyPending = new Map();
        let mpProxySeq = 1;
        pageWin.__mpProxyResolve = (reqId, payload) => {
          const cb = mpProxyPending.get(reqId);
          if (!cb) return;
          mpProxyPending.delete(reqId);
          cb(payload);
        };
        const collectProxyHeaders = (input, init) => {
          const out = {};
          const append = (src) => {
            if (!src) return;
            try {
              if (typeof src.forEach === 'function') {
                src.forEach((v, k) => { if (k && v != null) out[String(k)] = String(v); });
              } else if (Array.isArray(src)) {
                for (const pair of src) {
                  if (pair && pair.length >= 2) out[String(pair[0])] = String(pair[1]);
                }
              } else if (typeof src === 'object') {
                for (const [k, v] of Object.entries(src)) {
                  if (k && v != null) out[String(k)] = String(v);
                }
              }
            } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          };
          if (input && typeof input === 'object' && input.headers) append(input.headers);
          if (init && init.headers) append(init.headers);
          return out;
        };
        const proxyFetchViaNative = async (reqUrl, input, init) => {
          let method = 'GET';
          if (init && init.method) method = String(init.method).toUpperCase();
          else if (input && typeof input === 'object' && input.method) method = String(input.method).toUpperCase();
          const hdrs = collectProxyHeaders(input, init);
          let bodyStr = null;
          if (init && init.body !== undefined && init.body !== null) {
            if (typeof init.body === 'string') bodyStr = init.body;
            else if (typeof ArrayBuffer !== 'undefined' && (init.body instanceof ArrayBuffer || ArrayBuffer.isView(init.body))) {
              bodyStr = new TextDecoder().decode(init.body);
            } else {
              bodyStr = String(init.body);
            }
          } else if (typeof Request !== 'undefined' && input instanceof Request && method !== 'GET' && method !== 'HEAD') {
            try { bodyStr = await input.clone().text(); } catch { bodyStr = null; }
          }
          if (
            bodyStr &&
            PR.adBlock !== false &&
            (method === 'POST' || method === 'PUT') &&
            (String(reqUrl).split('?')[0].endsWith('/track-playback/v1/devices') ||
              /\/(?:connect-state|track-playback)\/v1\/devices(?:\/|\?|$)/i.test(String(reqUrl)))
          ) {
            bodyStr = stripAdFormatsFromDeviceReg(bodyStr);
          }
          const reqId = 'px_' + (mpProxySeq++) + '_' + Date.now();
          const payload = await new Promise((resolve) => {
            const timer = setTimeout(() => {
              if (mpProxyPending.has(reqId)) {
                mpProxyPending.delete(reqId);
                resolve({ error: 'proxyFetch timeout' });
              }
            }, 25000);
            mpProxyPending.set(reqId, (res) => {
              clearTimeout(timer);
              resolve(res || { error: 'empty proxy response' });
            });
            try {
              pageWin.AndroidMedia.proxyFetch(reqId, method, reqUrl, JSON.stringify(hdrs), bodyStr);
            } catch (err) {
              clearTimeout(timer);
              mpProxyPending.delete(reqId);
              resolve({ error: String(err && err.message || err) });
            }
          });
          if (payload && payload.error) {
            return nativeFetch.apply(pageWin, [input, init]);
          }
          const status = Number(payload.status || 200);
          const respHeaders = new Headers();
          if (payload.headers && typeof payload.headers === 'object') {
            for (const [hk, hv] of Object.entries(payload.headers)) {
              try {
                if (hk && hv != null && !/^(transfer-encoding|content-encoding|content-length|connection)$/i.test(hk)) {
                  respHeaders.set(hk, String(hv));
                }
              } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
            }
          }
          if (reqUrl.includes('/connect-state/v1/') && typeof payload.body === 'string' && payload.body.startsWith('{')) {
            try {
              const data = JSON.parse(payload.body);
              const ps = data && (data.player_state || data.playerState || data.player?.player_state || (data.active_device_id && data));
              if (ps && ps.track) {
                if (PR.adBlock !== false && isSpotifyAdData({ uri: ps.track?.uri, track: ps.track, meta: ps.track?.metadata })) {
                  handleSpotifyAudioAds(true, ps.track?.uri || '');
                } else {
                  SP_MEDIA.lastConnectState = ps;
                  SP_MEDIA.lastConnectTs = Date.now();
                }
                schedulePlaybackSync();
              }
            } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          }
          const nullBodyStatus = status === 204 || status === 205 || status === 304;
          return new Response(nullBodyStatus ? null : (payload.body ?? ''), {
            status,
            statusText: String(payload.statusText || ''),
            headers: respHeaders
          });
        };
        const wrappedFetch = function patchedFetch(input, init) {
          let reqUrl = '';
          let hdrChanged = false;
          try {
            reqUrl = typeof input === 'string' ? input : (input && (input.url || input.href)) || '';
            if (isSpotifyApiHost(reqUrl)) {
              if (input && typeof input === 'object' && input.headers) hdrChanged = inspectHeaders(input.headers) || hdrChanged;
              if (init && init.headers) hdrChanged = inspectHeaders(init.headers) || hdrChanged;
              sniffDeviceIdFromUrl(reqUrl);
              if (hdrChanged && AUTH.accessToken) notifyCredentialsUpdated();
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          if (PR.adBlock !== false && isSpotifyAdAudioUrl(reqUrl)) {
            return Promise.reject(new TypeError('Blocked ad audio'));
          }
          if (PR.adBlock !== false && isSpotifyAdRequestUrl(reqUrl)) {
            return Promise.resolve(
              typeof Response === 'function'
                ? new Response('{"ads":[],"ad_slots":[],"slots":[],"enabled":false}', {
                    status: 200,
                    statusText: 'OK',
                    headers: { 'content-type': 'application/json' },
                  })
                : { ok: true, status: 200, json: async () => ({ ads: [], ad_slots: [], slots: [], enabled: false }), text: async () => '{}' }
            );
          }
          if (
            PR.adBlock !== false &&
            init &&
            typeof init.body === 'string' &&
            /\/(?:connect-state|track-playback)\/v1\/devices(?:\/|\?|$)/i.test(reqUrl)
          ) {
            const stripped = stripAdFormatsFromDeviceReg(init.body);
            if (stripped !== init.body) {
              init = Object.assign({}, init, { body: stripped });
            }
          }
          if (reqUrl && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.proxyFetch === 'function' &&
              /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.spotify\.com\/(?:connect-state|track-playback)\/v1\//i.test(reqUrl)) {
            return proxyFetchViaNative(reqUrl, input, init);
          }
          const p = nativeFetch.apply(pageWin, arguments);
          try {
            if ((reqUrl.includes('/api/token') || reqUrl.includes('/get_access_token')) && p && typeof p.then === 'function') {
              p.then((res) => {
                if (res && res.ok && typeof res.clone === 'function') {
                  res.clone().json().then((d) => {
                    if (d && d.accessToken) AUTH.accessToken = d.accessToken;
                    if (d && typeof d.isAnonymous === 'boolean') AUTH.isAnonymous = d.isAnonymous;
                    if (AUTH.accessToken) notifyCredentialsUpdated();
                  }).catch(() => { });
                }
              }).catch(() => { });
            } else if (reqUrl.includes('clienttoken') && p && typeof p.then === 'function') {
              p.then((res) => {
                if (res && res.ok && typeof res.clone === 'function') {
                  res.clone().json().then((d) => {
                    const tok = d?.granted_token?.token;
                    if (tok) {
                      AUTH.clientToken = tok;
                      if (AUTH.accessToken) notifyCredentialsUpdated();
                    }
                  }).catch(() => { });
                }
              }).catch(() => { });
            } else if (reqUrl.includes('/connect-state/v1/') && p && typeof p.then === 'function') {
              p.then((res) => {
                if (res && res.ok && typeof res.clone === 'function') {
                  res.clone().json().then((data) => {
                    const ps = data && (data.player_state || data.playerState || (data.player?.player_state) || (data.active_device_id && data));
                    if (ps && ps.track) {
                      SP_MEDIA.lastConnectState = ps;
                      SP_MEDIA.lastConnectTs = Date.now();
                      collectCanvasUrlsFromPayload(ps.track, 0, ps.track.uri || '');
                      if (PR.adBlock !== false && isSpotifyAdData({ uri: ps.track?.uri, track: ps.track, meta: ps.track?.metadata })) {
                        handleSpotifyAudioAds(true, ps.track?.uri || '');
                      }
                      schedulePlaybackSync();
                    }
                  }).catch(() => { });
                }
              }).catch(() => { });
            } else if (PR.adBlock !== false && isSpotifyAdRequestUrl(reqUrl) && typeof Response === 'function') {
              return Promise.resolve(new Response('{"ads":[],"ad_slots":[],"slots":[],"enabled":false}', {
                status: 200,
                statusText: 'OK',
                headers: { 'content-type': 'application/json' },
              }));
            } else if (reqUrl.includes('/pathfinder/') && p && typeof p.then === 'function' && typeof Response === 'function') {
              return p.then((res) => {
                if (!res || !res.ok || typeof res.clone !== 'function') return res;
                return res.clone().json().then((data) => {
                  collectCanvasUrlsFromPayload(data);
                  if (PR.adBlock !== false) {
                    const resObj = filterPathfinderAdPayload(data);
                    if (resObj.changed) {
                      return new Response(JSON.stringify(resObj.data), {
                        status: res.status,
                        statusText: res.statusText,
                        headers: { 'content-type': 'application/json' },
                      });
                    }
                  }
                  return res;
                }).catch(() => res);
              });
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return p;
        };
        if (typeof exportFunction === 'function') {
          exportFunction(wrappedFetch, pageWin, { defineAs: 'fetch' });
        } else {
          pageWin.fetch = wrappedFetch;
        }
      } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    }

    try {
      const XHRProto = pageWin.XMLHttpRequest && pageWin.XMLHttpRequest.prototype;
      if (XHRProto) {
        const origOpen = XHRProto.open;
        const origSetHeader = XHRProto.setRequestHeader;
        const origSend = XHRProto.send;
        const openWrap = function patchedOpen(method, url) {
          try {
            this._mpUrl = typeof url === 'string' ? url : '';
            sniffDeviceIdFromUrl(this._mpUrl);
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return origOpen.apply(this, arguments);
        };
        const hdrWrap = function patchedSetHeader(name, value) {
          try {
            if (this._mpUrl && isSpotifyApiHost(this._mpUrl) && typeof name === 'string') {
              const kl = name.toLowerCase();
              if (kl === 'authorization' && typeof value === 'string' && /^Bearer\s+/i.test(value)) {
                const tok = value.replace(/^Bearer\s+/i, '').trim();
                if (tok && tok !== AUTH.accessToken) {
                  AUTH.accessToken = tok;
                  notifyCredentialsUpdated();
                }
              } else if (kl === 'client-token' && typeof value === 'string') {
                const ct = value.trim();
                if (ct && ct !== AUTH.clientToken) {
                  AUTH.clientToken = ct;
                  if (AUTH.accessToken) notifyCredentialsUpdated();
                }
              }
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return origSetHeader.apply(this, arguments);
        };
        const sendWrap = origSend ? function patchedSend(bodyArg) {
          try {
            const u = String(this._mpUrl || '');
            if (PR.adBlock !== false && isSpotifyAdRequestUrl(u)) {
              Object.defineProperty(this, 'readyState', { configurable: true, value: 4 });
              Object.defineProperty(this, 'status', { configurable: true, value: 200 });
              Object.defineProperty(this, 'responseText', { configurable: true, value: '{"ads":[],"ad_slots":[],"slots":[],"enabled":false}' });
              Object.defineProperty(this, 'response', { configurable: true, value: '{"ads":[],"ad_slots":[],"slots":[],"enabled":false}' });
              Promise.resolve().then(() => {
                try { this.dispatchEvent?.(new Event('readystatechange')); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                try { this.dispatchEvent?.(new Event('load')); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              });
              return;
            }
            if (
              PR.adBlock !== false &&
              typeof bodyArg === 'string' &&
              /\/(?:connect-state|track-playback)\/v1\/devices(?:\/|\?|$)/i.test(u)
            ) {
              const strippedXhr = stripAdFormatsFromDeviceReg(bodyArg);
              if (strippedXhr !== bodyArg) {
                return origSend.call(this, strippedXhr);
              }
            }
            if (PR.adBlock !== false && u.includes('/pathfinder/') && typeof this.addEventListener === 'function') {
              this.addEventListener('readystatechange', () => {
                try {
                  if (this.readyState === 4 && this.status >= 200 && this.status < 300 && typeof this.responseText === 'string' && this.responseText) {
                    const parsed = JSON.parse(this.responseText);
                    collectCanvasUrlsFromPayload(parsed);
                    const filtered = filterPathfinderAdPayload(parsed);
                    if (filtered.changed) {
                      const jsonStr = JSON.stringify(filtered.data);
                      Object.defineProperty(this, 'responseText', { configurable: true, get: () => jsonStr });
                      Object.defineProperty(this, 'response', {
                        configurable: true,
                        get: () => (this.responseType === 'json' ? filtered.data : jsonStr),
                      });
                    }
                  }
                } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              });
            } else if ((u.includes('/api/token') || u.includes('clienttoken')) && typeof this.addEventListener === 'function') {
              this.addEventListener('load', () => {
                try {
                  if (this.status >= 200 && this.status < 300 && this.responseText) {
                    const d = JSON.parse(this.responseText);
                    if (d && d.accessToken) AUTH.accessToken = d.accessToken;
                    if (d && typeof d.isAnonymous === 'boolean') AUTH.isAnonymous = d.isAnonymous;
                    if (d && d.granted_token?.token) AUTH.clientToken = d.granted_token.token;
                    if (AUTH.accessToken) notifyCredentialsUpdated();
                  }
                } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              });
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return origSend.apply(this, arguments);
        } : null;
        if (typeof exportFunction === 'function') {
          exportFunction(openWrap, XHRProto, { defineAs: 'open' });
          exportFunction(hdrWrap, XHRProto, { defineAs: 'setRequestHeader' });
          if (sendWrap) exportFunction(sendWrap, XHRProto, { defineAs: 'send' });
        } else {
          XHRProto.open = openWrap;
          XHRProto.setRequestHeader = hdrWrap;
          if (sendWrap) XHRProto.send = sendWrap;
        }
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }

    // Capture detached <audio>/<video> elements created by Desktop Web Player Harmony streamer
    try {
      const MediaProto = pageWin.HTMLMediaElement && pageWin.HTMLMediaElement.prototype;
      if (MediaProto && typeof MediaProto.play === 'function' && !MediaProto.__mpPlayHooked) {
        const origPlay = MediaProto.play;
        MediaProto.__mpPlayHooked = true;
        MediaProto.play = function patchedMediaPlay() {
          try {
            if (!this.dataset || this.dataset.mpLocal !== '1') {
              SP_MEDIA.mediaEls.add(this);
              if (SP_MEDIA.mediaEls.size > 10) {
                for (const item of SP_MEDIA.mediaEls) {
                  if (item !== this && (item.ended || item.paused)) {
                    SP_MEDIA.mediaEls.delete(item);
                    break;
                  }
                }
              }
              if (!isCanvasVideoEl(this)) {
                if (!this.__mpAdMuteBound && typeof this.addEventListener === 'function') {
                  this.__mpAdMuteBound = true;
                  const enforceAdMute = () => {
                    try {
                      if (PR.adBlock !== false && SP_MEDIA.adActive) {
                        if (!this.muted) this.muted = true;
                        if (this.volume > 0) this.volume = 0;
                      }
                    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                  };
                  this.addEventListener('playing', enforceAdMute);
                  this.addEventListener('volumechange', enforceAdMute);
                }
                const srcStr = String(this.currentSrc || this.src || '');
                if (PR.adBlock !== false && srcStr.includes('spotify.com/ad')) {
                  this.muted = true;
                  try { this.volume = 0; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                  try { this.src = ''; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                  try { this.pause(); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                  if (typeof handleSpotifyAudioAds === 'function') handleSpotifyAudioAds(true);
                  return Promise.resolve();
                }
                if (PR.adBlock !== false && SP_MEDIA.adActive) {
                  this.muted = true;
                  try { this.volume = 0; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                } else if (
                  !SP_MEDIA.audioEl ||
                  SP_MEDIA.audioEl.paused ||
                  (isFinite(this.duration) && this.duration > 20) ||
                  String(this.tagName || '').toUpperCase() === 'AUDIO'
                ) {
                  SP_MEDIA.audioEl = this;
                }
              }
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return origPlay.apply(this, arguments);
        };
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }

    // Polyfill MediaMetadata + hook MediaSession metadata/handlers/playbackState at document-start
    try {
      if (typeof pageWin.MediaMetadata !== 'function') {
        pageWin.MediaMetadata = function MediaMetadata(init = {}) {
          this.title = init.title || '';
          this.artist = init.artist || '';
          this.album = init.album || '';
          this.artwork = Array.isArray(init.artwork) ? init.artwork : [];
        };
      }
      if (pageWin.navigator && !pageWin.navigator.mediaSession) {
        const msShim = {
          metadata: null,
          playbackState: 'none',
          setActionHandler() {},
          setPositionState() {},
        };
        try {
          Object.defineProperty(pageWin.navigator, 'mediaSession', {
            configurable: true,
            enumerable: true,
            value: msShim,
          });
        } catch {
          try { pageWin.navigator.mediaSession = msShim; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
        }
      }

      const ms = pageWin.navigator && pageWin.navigator.mediaSession;
      if (ms) {
        const isDeskExtEarly = Boolean(pageWin.__MP_DESKTOP_EXT__);
        if (typeof ms.setActionHandler === 'function') {
          const origSetAction = ms.setActionHandler.bind(ms);
          try { if (isDeskExtEarly) origSetAction('enterpictureinpicture', null); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          ms.setActionHandler = function (action, handler) {
            if (isDeskExtEarly && action === 'enterpictureinpicture') {
              try { return origSetAction('enterpictureinpicture', null); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              return;
            }
            SP_MEDIA.handlers[action] = typeof handler === 'function' ? handler : null;
            try { return origSetAction(action, handler); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          };
        }
        try {
          if (isDeskExtEarly) {
            if (pageWin.documentPictureInPicture) {
              try { pageWin.documentPictureInPicture.window?.close?.(); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              if (typeof pageWin.documentPictureInPicture.requestWindow === 'function' && !pageWin.documentPictureInPicture.__mpPipBlocked) {
                pageWin.documentPictureInPicture.__mpPipBlocked = true;
                pageWin.documentPictureInPicture.requestWindow = function () {
                  return Promise.reject(new DOMException('Picture-in-Picture disabled by extension', 'NotAllowedError'));
                };
              }
            }
            const VidProto = pageWin.HTMLVideoElement && pageWin.HTMLVideoElement.prototype;
            if (VidProto && typeof VidProto.requestPictureInPicture === 'function' && !VidProto.__mpPipBlocked) {
              VidProto.__mpPipBlocked = true;
              VidProto.requestPictureInPicture = function () {
                return Promise.reject(new DOMException('Picture-in-Picture disabled by extension', 'NotAllowedError'));
              };
            }
          }
        } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
        if (typeof ms.setPositionState === 'function') {
          const origSetPos = ms.setPositionState.bind(ms);
          ms.setPositionState = function (posState) {
            if (posState && typeof posState.duration === 'number') SP_MEDIA.duration = posState.duration;
            if (posState && typeof posState.position === 'number') SP_MEDIA.position = posState.position;
            if (posState && typeof posState.playbackRate === 'number') SP_MEDIA.playbackRate = posState.playbackRate;
            try { return origSetPos(posState); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          };
        }

        const recordMeta = (meta) => {
          if (PR.adBlock !== false && meta && isSpotifyAdData({ title: meta.title, artist: meta.artist })) {
            SP_MEDIA.adActive = true;
            if (!SP_MEDIA.adActiveSince) SP_MEDIA.adActiveSince = Date.now();
            muteSpotifyMediaForAd(true);
            schedulePlaybackSync();
            return true;
          }
          if (meta && meta.title) {
            SP_MEDIA.adActive = false;
            SP_MEDIA.adActiveSince = 0;
            muteSpotifyMediaForAd(false);
          }
          SP_MEDIA.metadata = meta || null;
          SP_MEDIA.liveMeta = meta
            ? {
                title: meta.title || '',
                artist: meta.artist || '',
                album: meta.album || '',
                artwork: meta.artwork || [],
              }
            : null;
          SP_MEDIA.liveMetaTs = Date.now();
          schedulePlaybackSync();
          return false;
        };

        const proto = Object.getPrototypeOf(ms);
        const metaDesc =
          Object.getOwnPropertyDescriptor(ms, 'metadata') ||
          (proto && Object.getOwnPropertyDescriptor(proto, 'metadata'));
        if (!metaDesc || metaDesc.configurable) {
          let storedMeta = ms.metadata || null;
          if (storedMeta) recordMeta(storedMeta);
          Object.defineProperty(ms, 'metadata', {
            configurable: true,
            enumerable: true,
            get() {
              if (metaDesc && metaDesc.get) {
                try { return metaDesc.get.call(this); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              }
              return storedMeta;
            },
            set(val) {
              const isAdMeta = recordMeta(val);
              if (isAdMeta) return;
              storedMeta = val || null;
              if (metaDesc && metaDesc.set) {
                try { metaDesc.set.call(this, val); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              }
            },
          });
        }

        const pbDesc =
          Object.getOwnPropertyDescriptor(ms, 'playbackState') ||
          (proto && Object.getOwnPropertyDescriptor(proto, 'playbackState'));
        if (!pbDesc || pbDesc.configurable) {
          let storedPb = ms.playbackState || 'none';
          Object.defineProperty(ms, 'playbackState', {
            configurable: true,
            enumerable: true,
            get() {
              if (pbDesc && pbDesc.get) {
                try { return pbDesc.get.call(this); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              }
              return storedPb;
            },
            set(val) {
              storedPb = val || 'none';
              SP_MEDIA.playbackState = storedPb;
              if (pbDesc && pbDesc.set) {
                try { pbDesc.set.call(this, val); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              }
              schedulePlaybackSync();
            },
          });
        }
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }

    // Capture live Dealer WebSocket player_state pushes
    try {
      const OrigWS = pageWin.WebSocket;
      if (typeof OrigWS === 'function' && !OrigWS._mpWrapped) {
        const inspectWsData = (raw) => {
          try {
            if (typeof raw !== 'string' || (!raw.includes('player_state') && !raw.includes('track_window'))) return;
            const json = JSON.parse(raw);
            const extractPs = (obj, depth = 0) => {
              if (!obj || typeof obj !== 'object' || depth > 5) return null;
              if (obj.player_state && obj.player_state.track) return obj.player_state;
              if (obj.playerState && obj.playerState.track) return obj.playerState;
              if (obj.track && obj.track.metadata) return obj;
              for (const k of Object.keys(obj)) {
                const hit = extractPs(obj[k], depth + 1);
                if (hit) return hit;
              }
              return null;
            };
            const ps = extractPs(json);
            if (ps && ps.track) {
              if (PR.adBlock !== false && isSpotifyAdData({ uri: ps.track.uri, track: ps.track, meta: ps.track.metadata })) {
                SP_MEDIA.adActive = true;
                if (!SP_MEDIA.adActiveSince) SP_MEDIA.adActiveSince = Date.now();
                muteSpotifyMediaForAd(true);
                schedulePlaybackSync();
                return;
              }
              SP_MEDIA.adActive = false;
              SP_MEDIA.adActiveSince = 0;
              muteSpotifyMediaForAd(false);
              SP_MEDIA.lastConnectState = ps;
              SP_MEDIA.lastConnectTs = Date.now();
              collectCanvasUrlsFromPayload(ps.track, 0, ps.track.uri || '');
              if (typeof ps.position_as_of_timestamp === 'number' && ps.position_as_of_timestamp >= 0) {
                SP_MEDIA.lastConnectPosMs = ps.position_as_of_timestamp;
              }
              if (typeof ps.is_paused === 'boolean') SP_MEDIA.playbackState = ps.is_paused ? 'paused' : 'playing';
              if (typeof ps.duration === 'number' && ps.duration > 0) SP_MEDIA.duration = ps.duration / 1000;
              schedulePlaybackSync();
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
        };
        const WrappedWS = function (url, protocols) {
          const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
          try {
            ws.addEventListener('message', (ev) => inspectWsData(ev && ev.data));
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return ws;
        };
        WrappedWS.prototype = OrigWS.prototype;
        WrappedWS.CONNECTING = OrigWS.CONNECTING;
        WrappedWS.OPEN = OrigWS.OPEN;
        WrappedWS.CLOSING = OrigWS.CLOSING;
        WrappedWS.CLOSED = OrigWS.CLOSED;
        WrappedWS._mpWrapped = true;
        pageWin.WebSocket = WrappedWS;
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }

    // Spoof page visibility / desktop platform & hook createElement to fast-skip non-blob audio ads (<40s) and track media elements
    try {
      try {
        const curHost = String(pageWin.location?.hostname || '').toLowerCase();
        if (curHost !== 'accounts.spotify.com' && curHost !== 'challenge.spotify.com' && !curHost.endsWith('.accounts.spotify.com')) {
          const nativeHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
          pageWin.__mpNativeHidden = () => Boolean(nativeHiddenDesc && nativeHiddenDesc.get ? nativeHiddenDesc.get.call(document) : false);
          try { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          try { Object.defineProperty(Document.prototype, 'hidden', { get: () => false, configurable: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          try { Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          try { Object.defineProperty(Document.prototype, 'visibilityState', { get: () => 'visible', configurable: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          try { Object.defineProperty(navigator, 'platform', { get: () => 'Win32', configurable: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          try { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'Win32', configurable: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
        }
      } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
      if (typeof document !== 'undefined' && typeof document.createElement === 'function' && !pageWin.document.__mpCreateElHooked) {
        pageWin.document.__mpCreateElHooked = true;
        const origCreateEl = document.createElement.bind(document);
        let recentCreatedAdSrc = '';
        pageWin.document.createElement = function (tag) {
          const elNode = origCreateEl(tag);
          try {
            const isMediaEl = (typeof pageWin.HTMLMediaElement === 'function' && elNode instanceof pageWin.HTMLMediaElement) ||
              (typeof tag === 'string' && (tag.toLowerCase() === 'audio' || tag.toLowerCase() === 'video'));
            if (isMediaEl && (!elNode.dataset || elNode.dataset.mpLocal !== '1')) {
              SP_MEDIA.mediaEls.add(elNode);
              if (typeof tag === 'string' && tag.toLowerCase() === 'audio' && !SP_MEDIA.audioEl) {
                SP_MEDIA.audioEl = elNode;
              }
              elNode.addEventListener('play', (event) => {
                try {
                  if (PR.adBlock === false) return;
                  const target = event?.currentTarget || elNode;
                  if (!target || (target.dataset && target.dataset.mpLocal === '1') || isCanvasVideoEl(target)) return;
                  const curSrc = String(target.currentSrc || target.src || '');
                  if (curSrc.includes('spotify.com/ad') || isSpotifyAdAudioUrl(curSrc)) {
                    target.muted = true;
                    try { target.volume = 0; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                    try { target.src = ''; } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                    try { target.pause(); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
                    if (typeof handleSpotifyAudioAds === 'function') handleSpotifyAudioAds(true);
                    return;
                  }
                } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
              });
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return elNode;
        };
      }
      if (pageWin.URL && typeof pageWin.URL.createObjectURL === 'function' && !pageWin.URL.__mpBlobHooked) {
        pageWin.URL.__mpBlobHooked = true;
        const origCreateObj = pageWin.URL.createObjectURL.bind(pageWin.URL);
        const origRevokeObj = typeof pageWin.URL.revokeObjectURL === 'function' ? pageWin.URL.revokeObjectURL.bind(pageWin.URL) : null;
        pageWin.URL.createObjectURL = function (obj) {
          const outUrl = origCreateObj(obj);
          try {
            if (obj && typeof Blob !== 'undefined' && obj instanceof Blob && /^video\//i.test(String(obj.type || ''))) {
              if (SP_MEDIA._activeCanvasBlobUrl && SP_MEDIA._activeCanvasBlobUrl !== outUrl && origRevokeObj) {
                const prev = SP_MEDIA._activeCanvasBlobUrl;
                setTimeout(() => { try { origRevokeObj(prev); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); } }, 4000);
              }
              SP_MEDIA._activeCanvasBlobUrl = outUrl;
              SP_MEDIA.canvasBlobs.set(outUrl, true);
            }
          } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
          return outUrl;
        };
        if (origRevokeObj) {
          pageWin.URL.revokeObjectURL = function (u) {
            if (u && SP_MEDIA.canvasBlobs.has(u)) return;
            return origRevokeObj(u);
          };
        }
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  installPassiveHooks();

  /* ================== SAFE DOM & ICON HELPERS ================== */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICON_SPECS = {
    home: { fill: true, evenodd: true, elems: [['path', { d: 'M12.78 2.45a1.25 1.25 0 0 0-1.56 0L3.12 8.95A1.45 1.45 0 0 0 2.55 10.1v9.45A2.45 2.45 0 0 0 5 22h14a2.45 2.45 0 0 0 2.45-2.45V10.1a1.45 1.45 0 0 0-.57-1.15l-8.1-6.5zM9.6 18.8v-3.65a2.4 2.4 0 0 1 4.8 0v3.65a.75.75 0 0 1-.75.75h-3.3a.75.75 0 0 1-.75-.75z' }]] },
    grid: { fill: true, evenodd: true, elems: [['rect', { x: '3', y: '3', width: '8', height: '8', rx: '2.4' }], ['path', { d: 'M15.4 3h3.2A2.4 2.4 0 0 1 21 5.4v3.2a2.4 2.4 0 0 1-2.4 2.4h-3.2A2.4 2.4 0 0 1 13 8.6V5.4A2.4 2.4 0 0 1 15.4 3zM17 4.7l.65 1.65L19.3 7l-1.65.65L17 9.3l-.65-1.65L14.7 7l1.65-.65z' }], ['rect', { x: '3', y: '13', width: '8', height: '8', rx: '2.4' }], ['rect', { x: '13', y: '13', width: '8', height: '8', rx: '2.4' }]] },
    note: { fill: false, elems: [['path', { d: 'M6.8 3.2h10.4a2.3 2.3 0 0 1 2.3 2.3', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.85', 'stroke-linecap': 'round' }], ['rect', { x: '4.2', y: '5.8', width: '15.6', height: '15.2', rx: '3.6', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.95' }], ['path', { d: 'M10.4 16V10.4l4.8-1.15v5.35', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.85', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }], ['ellipse', { cx: '9.1', cy: '16.3', rx: '1.65', ry: '1.3', fill: 'currentColor', stroke: 'none' }], ['ellipse', { cx: '13.9', cy: '15.1', rx: '1.65', ry: '1.3', fill: 'currentColor', stroke: 'none' }]] },
    search: { fill: false, elems: [['circle', { cx: '10.2', cy: '10.2', r: '6.4', 'stroke-width': '2.2' }], ['path', { d: 'M7.2 8.1a3.6 3.6 0 0 1 3.9-1.35', 'stroke-width': '1.5', opacity: '0.6' }], ['path', { d: 'M14.9 14.9l4.8 4.8', 'stroke-width': '2.6' }], ['circle', { cx: '20.1', cy: '20.1', r: '0.9', fill: 'currentColor', stroke: 'none' }]] },
    star: { fill: true, elems: [['path', { d: 'M12 2.55c.44 0 .84.25 1.03.65l2.22 4.68 5.14.72c.44.06.8.37.94.79s.02.88-.3 1.18l-3.75 3.62.9 5.12c.08.43-.1.87-.45 1.13s-.82.29-1.2.09L12 17.95l-4.53 2.58c-.38.2-.85.17-1.2-.09s-.53-.7-.45-1.13l.9-5.12-3.75-3.62a1.15 1.15 0 0 1-.3-1.18c.14-.42.5-.73.94-.79l5.14-.72 2.22-4.68c.19-.4.59-.65 1.03-.65z', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linejoin': 'round' }]] },
    // Classic flat thumbtack silhouette matching user reference, single solid accent fill (currentColor)
    pin: { fill: true, elems: [['path', { d: 'M15.4 2.4c.3-.3.78-.3 1.08 0l5.12 5.12c.3.3.3.78 0 1.08-.45.45-1.15.65-1.85.55l-3.9 3.9.9 3.15c.1.35 0 .74-.26 1l-1.35 1.35c-.3.3-.78.3-1.08 0l-3.4-3.4-6.9 6.15c-.22.2-.55.18-.75-.02s-.22-.53-.02-.75l6.15-6.9-3.4-3.4c-.3-.3-.3-.78 0-1.08l1.35-1.35c.26-.26.65-.36 1-.26l3.15.9 3.9-3.9c-.1-.7.1-1.4.55-1.85z' }]] },
    dots: { fill: true, elems: [['circle', { cx: '5.2', cy: '12', r: '1.9' }], ['circle', { cx: '12', cy: '12', r: '1.9' }], ['circle', { cx: '18.8', cy: '12', r: '1.9' }]] },
    quote: { fill: true, evenodd: true, elems: [['path', { d: 'M6 3.5h12A3.2 3.2 0 0 1 21.2 6.7v8.2a3.2 3.2 0 0 1-3.2 3.2h-6.6l-3.85 3.15c-.62.5-1.55.06-1.55-.74V18.1A3.2 3.2 0 0 1 2.8 14.9V6.7A3.2 3.2 0 0 1 6 3.5zM8.1 7.6a.85.85 0 0 0 0 1.7h7.8a.85.85 0 1 0 0-1.7H8.1zm0 3.3a.85.85 0 0 0 0 1.7h5.9a.85.85 0 1 0 0-1.7H8.1zm0 3.3a.85.85 0 0 0 0 1.7h3.7a.85.85 0 1 0 0-1.7H8.1z' }]] },
    cast: { fill: true, elems: [['path', { d: 'M5.2 17.5A3.2 3.2 0 0 1 2.5 14.35V6.7A3.2 3.2 0 0 1 5.7 3.5h12.6a3.2 3.2 0 0 1 3.2 3.2v7.65a3.2 3.2 0 0 1-2.7 3.15', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.95', 'stroke-linecap': 'round' }], ['path', { d: 'M9 11.4a3.6 3.6 0 0 1 6 0M6.8 8.8a6.8 6.8 0 0 1 10.4 0', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round' }], ['circle', { cx: '12', cy: '13.2', r: '1.35', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M7.8 21.1a.65.65 0 0 1-.52-1.04l4.2-5.45a.65.65 0 0 1 1.04 0l4.2 5.45a.65.65 0 0 1-.52 1.04H7.8z', fill: 'currentColor', stroke: 'none' }]] },
    list: { fill: true, evenodd: true, elems: [['path', { d: 'M5.2 4h13.6A2.2 2.2 0 0 1 21 6.2v2.4a2.2 2.2 0 0 1-2.2 2.2H5.2A2.2 2.2 0 0 1 3 8.6V6.2A2.2 2.2 0 0 1 5.2 4zm.8 2.2a1.2 1.2 0 1 0 0 2.4h12a1.2 1.2 0 1 0 0-2.4H6z' }], ['path', { d: 'M4 14.6h16M4 19h12.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round' }]] },
    rw: { fill: true, elems: [['path', { d: 'M11.6 6.5c0-.98-1.12-1.54-1.91-.96L2.95 10.6a1.75 1.75 0 0 0 0 2.8l6.74 5.06c.79.58 1.91.02 1.91-.96V13.7l5.95 4.76c.79.6 1.95.04 1.95-.96V6.5c0-1-1.16-1.56-1.95-.96L11.6 10.3V6.5z' }]] },
    ff: { fill: true, elems: [['path', { d: 'M12.4 6.5c0-.98 1.12-1.54 1.91-.96l6.74 5.06a1.75 1.75 0 0 1 0 2.8l-6.74 5.06c-.79.58-1.91.02-1.91-.96V13.7l-5.95 4.76c-.79.6-1.95.04-1.95-.96V6.5c0-1 1.16-1.56 1.95-.96L12.4 10.3V6.5z' }]] },
    vl: { fill: false, elems: [['path', { d: 'M4.2 9.4a1.2 1.2 0 0 0-1.2 1.2v2.8a1.2 1.2 0 0 0 1.2 1.2h3.1l4.4 3.7a.85.85 0 0 0 1.4-.65V6.35a.85.85 0 0 0-1.4-.65l-4.4 3.7H4.2z', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M16.1 9.15a4 4 0 0 1 0 5.7', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }]] },
    vh: { fill: false, elems: [['path', { d: 'M3.2 9.4a1.2 1.2 0 0 0-1.2 1.2v2.8a1.2 1.2 0 0 0 1.2 1.2h3l4.3 3.7a.85.85 0 0 0 1.4-.65V6.35a.85.85 0 0 0-1.4-.65L6.2 9.4h-3z', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M14.8 8.85a4.3 4.3 0 0 1 0 6.3M17.8 6.2a7.9 7.9 0 0 1 0 11.6', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }]] },
    share: { fill: false, elems: [['path', { d: 'M12 14.5V3.5M8.2 7.2L12 3.4l3.8 3.8M5 12v6.5a2.5 2.5 0 0 0 2.5 2.5h9a2.5 2.5 0 0 0 2.5-2.5V12', 'stroke-width': '2' }]] },
    spark: { fill: true, elems: [['path', { d: 'M10.2 3.2c.25-.62 1.15-.62 1.4 0l1.48 3.72 3.72 1.48c.62.25.62 1.15 0 1.4l-3.72 1.48-1.48 3.72c-.25.62-1.15.62-1.4 0l-1.48-3.72L5 9.8c-.62-.25-.62-1.15 0-1.4l3.72-1.48L10.2 3.2zM18.1 13.8c.18-.45.82-.45 1 0l.68 1.72 1.72.68c.45.18.45.82 0 1l-1.72.68-.68 1.72c-.18.45-.82.45-1 0l-.68-1.72-1.72-.68c-.45-.18-.45-.82 0-1l1.72-.68.68-1.72z' }]] },
    video: { fill: false, elems: [['rect', { x: '2.8', y: '5.8', width: '13.4', height: '12.4', rx: '3.2', 'stroke-width': '2' }], ['path', { d: 'M16.2 10.6l4.6-2.75a.8.8 0 0 1 1.2.69v6.92a.8.8 0 0 1-1.2.69l-4.6-2.75', 'stroke-width': '2' }]] },
    plist: { fill: false, elems: [['path', { d: 'M3.5 7h8.5M3.5 12h12.5M3.5 17h17M18 4.2v5.8M15.1 7.1h5.8', 'stroke-width': '2' }]] },
    pnext: { fill: false, elems: [['path', { d: 'M3.8 6.5h10M3.8 12h16.4M3.8 17.5h16.4', 'stroke-width': '2' }], ['path', { d: 'M17.2 4.3l3.4 2.2-3.4 2.2z', fill: 'currentColor', stroke: 'none' }]] },
    aqueue: { fill: false, elems: [['path', { d: 'M3.8 6.5h16.4M3.8 12h16.4M3.8 17.5h8.2M15.2 17.5h5.8M18.1 14.6v5.8', 'stroke-width': '2' }]] },
    dl: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '9.2', 'stroke-width': '2' }], ['path', { d: 'M12 7.2v7.8M8.6 11.8L12 15.3l3.4-3.5M8.8 17.2h6.4', 'stroke-width': '2' }]] },
    trash: { fill: false, elems: [['path', { d: 'M4.2 6.8h15.6M9.2 6.8V4.6a1.2 1.2 0 0 1 1.2-1.2h3.2a1.2 1.2 0 0 1 1.2 1.2v2.2M6.4 6.8l.95 12.1A2 2 0 0 0 9.35 20.8h5.3a2 2 0 0 0 2-1.9l.95-12.1M10 10.8v5.8M14 10.8v5.8', 'stroke-width': '1.9' }]] },
    album: { fill: false, elems: [['rect', { x: '4.5', y: '5.5', width: '15', height: '15', rx: '3.2', 'stroke-width': '1.9' }], ['path', { d: 'M7.5 3h9', 'stroke-width': '1.9' }], ['circle', { cx: '12', cy: '13', r: '3.4', 'stroke-width': '1.75' }], ['circle', { cx: '12', cy: '13', r: '1.1', fill: 'currentColor', stroke: 'none' }]] },
    mic: { fill: true, evenodd: true, elems: [['path', { d: 'M12 2.2a3.7 3.7 0 0 0-3.7 3.7v5.2a3.7 3.7 0 0 0 7.4 0V5.9A3.7 3.7 0 0 0 12 2.2zm-1.6 3.5a.65.65 0 0 1 .65-.65h1.9a.65.65 0 1 1 0 1.3h-1.9a.65.65 0 0 1-.65-.65zm0 2.5a.65.65 0 0 1 .65-.65h1.9a.65.65 0 1 1 0 1.3h-1.9a.65.65 0 0 1-.65-.65zm0 2.5a.65.65 0 0 1 .65-.65h1.9a.65.65 0 1 1 0 1.3h-1.9a.65.65 0 0 1-.65-.65z' }], ['path', { d: 'M5.5 10.6a6.5 6.5 0 0 0 13 0M12 17.2v3.6M8.2 20.8h7.6', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.05', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]] },
    info: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '9.2', 'stroke-width': '1.95' }], ['path', { d: 'M12 11.2v5.2', 'stroke-width': '2.1' }], ['circle', { cx: '12', cy: '7.9', r: '1.15', fill: 'currentColor', stroke: 'none' }]] },
    moon: { fill: false, elems: [['path', { d: 'M13.8 3.2a8.8 8.8 0 1 0 7 12.6 7.1 7.1 0 0 1-7-12.6z', 'stroke-width': '2', fill: 'currentColor', 'fill-opacity': '0.16' }], ['path', { d: 'M16.8 5.2l.45 1.15L18.4 6.8l-1.15.45-.45 1.15-.45-1.15-1.15-.45 1.15-.45z', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M17.5 10.6h2.6l-2.3 2.5h2.7', 'stroke-width': '1.6' }]] },
    lyricsOpt: { fill: false, elems: [['rect', { x: '3.2', y: '3.5', width: '13.6', height: '14.2', rx: '3.2', 'stroke-width': '1.9' }], ['path', { d: 'M6.4 8.1h7.2M6.4 11.2h5.2M6.4 14.3h3.4', 'stroke-width': '1.8' }], ['circle', { cx: '16.5', cy: '16.5', r: '3.4', fill: 'var(--bg,#16161a)', 'stroke-width': '1.9' }], ['path', { d: 'M19 19l2.4 2.4', 'stroke-width': '2.2' }]] },
    mobileCanva: { fill: false, elems: [['rect', { x: '3', y: '4.5', width: '18', height: '15', rx: '3.2', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9' }], ['path', { d: 'M10 9l5.2 3-5.2 3z', fill: 'currentColor', stroke: 'none' }]] },
    wave: { fill: false, elems: [['path', { d: 'M3.8 10.2v3.6M7.9 6.6v10.8M12 3.4v17.2M16.1 7.2v9.6M20.2 10.2v3.6', 'stroke-width': '2.25' }]] },
    sliders: { fill: false, elems: [['path', { d: 'M4 6.5h9.5M18.5 6.5H20M4 12h2M11 12h9M4 17.5h11.5M19.5 17.5H20', 'stroke-width': '2' }], ['circle', { cx: '16', cy: '6.5', r: '2.25', 'stroke-width': '2' }], ['circle', { cx: '8.5', cy: '12', r: '2.25', 'stroke-width': '2' }], ['circle', { cx: '17.2', cy: '17.5', r: '2.25', 'stroke-width': '2' }]] },
    bug: { fill: false, elems: [['rect', { x: '8', y: '8', width: '8', height: '12', rx: '4' }], ['path', { d: 'M9 8a3 3 0 0 1 6 0M4 12h4M16 12h4M5 19l3-2M19 19l-3-2M5 6l3 2M19 6l-3 2' }]] },
    hbreak: { fill: false, elems: [['path', { d: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11zM12 8l-2 4 3 2-1 4' }]] },
    plus: { fill: false, elems: [['path', { d: 'M12 4.8v14.4M4.8 12h14.4', 'stroke-width': '2.2' }]] },
    back: { fill: false, elems: [['path', { d: 'M14.7 5.2L8.1 11.7a.42.42 0 0 0 0 .6l6.6 6.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.35', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]] },
    x: { fill: false, elems: [['path', { d: 'M6 6l12 12M18 6L6 18', 'stroke-width': '2.2' }]] },
    user: { fill: false, elems: [['circle', { cx: '12', cy: '8.2', r: '3.6', 'stroke-width': '2' }], ['path', { d: 'M4.8 19.6a7.2 7.2 0 0 1 14.4 0', 'stroke-width': '2' }]] },
    gear: { fill: false, elems: [['path', { d: 'M12.22 2.6h-.44a1.8 1.8 0 0 0-1.8 1.8v.16a1.8 1.8 0 0 1-.9 1.56l-.39.22a1.8 1.8 0 0 1-1.8 0l-.14-.07a1.8 1.8 0 0 0-2.46.66l-.2.34a1.8 1.8 0 0 0 .66 2.46l.13.08a1.8 1.8 0 0 1 .9 1.55v.46a1.8 1.8 0 0 1-.9 1.56l-.13.08a1.8 1.8 0 0 0-.66 2.46l.2.34a1.8 1.8 0 0 0 2.46.66l.14-.07a1.8 1.8 0 0 1 1.8 0l.39.22a1.8 1.8 0 0 1 .9 1.56v.16a1.8 1.8 0 0 0 1.8 1.8h.44a1.8 1.8 0 0 0 1.8-1.8v-.16a1.8 1.8 0 0 1 .9-1.56l.39-.22a1.8 1.8 0 0 1 1.8 0l.14.07a1.8 1.8 0 0 0 2.46-.66l.2-.34a1.8 1.8 0 0 0-.66-2.46l-.13-.08a1.8 1.8 0 0 1-.9-1.56v-.46a1.8 1.8 0 0 1 .9-1.55l.13-.08a1.8 1.8 0 0 0 .66-2.46l-.2-.34a1.8 1.8 0 0 0-2.46-.66l-.14.07a1.8 1.8 0 0 1-1.8 0l-.39-.22a1.8 1.8 0 0 1-.9-1.56V4.4a1.8 1.8 0 0 0-1.8-1.8z', 'stroke-width': '1.8' }], ['circle', { cx: '12', cy: '12', r: '3', 'stroke-width': '1.85' }]] },
    play: { fill: true, elems: [['path', { d: 'M7.4 5.28c0-1 1.1-1.6 1.94-1.06l10.65 6.72a1.25 1.25 0 0 1 0 2.12L9.34 19.78c-.84.54-1.94-.06-1.94-1.06V5.28z' }]] },
    pause: { fill: true, elems: [['rect', { x: '6', y: '4.4', width: '4.5', height: '15.2', rx: '1.6' }], ['rect', { x: '13.5', y: '4.4', width: '4.5', height: '15.2', rx: '1.6' }]] },
    shuf: { fill: false, elems: [['path', { d: 'M3 7h3.2c4.1 0 4.7 10 8.8 10H20M3 17h3.2c1.6 0 2.75-.72 3.65-1.85M20 7h-5c-1.6 0-2.75.72-3.65 1.85', 'stroke-width': '2.15' }], ['path', { d: 'M17.4 4.25L20.5 7l-3.1 2.75M17.4 14.25L20.5 17l-3.1 2.75', 'stroke-width': '2.15' }]] },
    rep: { fill: false, elems: [['path', { d: 'M4 11V9.3A3.8 3.8 0 0 1 7.8 5.5h11.6M16.5 2.5L20 5.5l-3.5 3M20 13v1.7a3.8 3.8 0 0 1-3.8 3.8H4.6M7.5 15.5L4 18.5l3.5 3', 'stroke-width': '2.15' }]] },
    lib: { fill: true, vb: '0 0 24 24', elems: [['rect', { x: '3.6', y: '4.2', width: '3.1', height: '15.8', rx: '1.2' }], ['rect', { x: '8.7', y: '4.2', width: '3.1', height: '15.8', rx: '1.2' }], ['path', { d: 'M14.3 5.1c-.55.14-.9.7-.76 1.25l3.08 12.68c.14.55.7.89 1.25.75l1.82-.45c.55-.14.89-.7.75-1.25l-3.08-12.68a1.03 1.03 0 0 0-1.25-.75l-1.81.45z' }]] },
    radio: { fill: false, elems: [['circle', { cx: '12', cy: '10.6', r: '2.1', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M12 12.8v7.6M9.1 20.4h5.8', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }], ['path', { d: 'M8.1 7.2a5.2 5.2 0 0 0 0 6.8M15.9 7.2a5.2 5.2 0 0 1 0 6.8M5.1 4.5a9.1 9.1 0 0 0 0 12.2M18.9 4.5a9.1 9.1 0 0 1 0 12.2', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.95', 'stroke-linecap': 'round' }]] },
    chevDown: { fill: false, elems: [['path', { d: 'M6 9l6 6 6-6', 'stroke-width': '2.4' }]] },
    expand: { fill: false, elems: [['path', { d: 'M14 4.2h5.8V10M10 19.8H4.2V14M19.8 4.2l-6.3 6.3M4.2 19.8l6.3-6.3', 'stroke-width': '2.1' }]] },
    edit: { fill: false, elems: [['path', { d: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', 'stroke-width': '1.95' }]] },
    minusCircle: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '9', 'stroke-width': '1.9' }], ['path', { d: 'M8 12h8', 'stroke-width': '2' }]] },
    globe: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '9', 'stroke-width': '1.9' }], ['ellipse', { cx: '12', cy: '12', rx: '4', ry: '9', 'stroke-width': '1.75' }], ['path', { d: 'M3.5 12h17', 'stroke-width': '1.75' }]] },
    lock: { fill: false, elems: [['rect', { x: '5', y: '11', width: '14', height: '10', rx: '2.5', 'stroke-width': '1.9' }], ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4', 'stroke-width': '1.9' }]] },
    flag: { fill: false, elems: [['path', { d: 'M5 21V4h11l-2 4.5L16 13H5', 'stroke-width': '1.95' }]] },
    sort: { fill: false, elems: [['path', { d: 'M4 7h16M7 12h10M10 17h4', 'stroke-width': '2.1' }]] },
    vDots: { fill: true, elems: [['circle', { cx: '12', cy: '6', r: '1.75' }], ['circle', { cx: '12', cy: '12', r: '1.75' }], ['circle', { cx: '12', cy: '18', r: '1.75' }]] },
    check: { fill: false, elems: [['path', { d: 'M5 12.5l4.2 4.2L19 7', 'stroke-width': '2.4' }]] },
    grip: { fill: false, elems: [['path', { d: 'M4.5 7.2h15M4.5 12h15M4.5 16.8h15', 'stroke-width': '2.1' }]] },
    homeApp: { fill: false, elems: [['path', { d: 'M3.5 10.5L12 3.5l8.5 7v9.2a1.3 1.3 0 0 1-1.3 1.3h-4.7v-5.5a2.5 2.5 0 0 0-5 0V21H4.8a1.3 1.3 0 0 1-1.3-1.3z', 'stroke-width': '2' }]] },
    searchApp: { fill: false, elems: [['circle', { cx: '10.8', cy: '10.8', r: '6.8', 'stroke-width': '2.1' }], ['path', { d: 'M15.8 15.8L20.5 20.5', 'stroke-width': '2.3' }]] },
    libBars: { fill: false, elems: [['rect', { x: '4', y: '4', width: '3.2', height: '16', rx: '1.2', 'stroke-width': '1.9' }], ['rect', { x: '9.5', y: '4', width: '3.2', height: '16', rx: '1.2', 'stroke-width': '1.9' }], ['path', { d: 'M15 4.8l3.2-.8 3 15.2-3.2.8z', 'stroke-width': '1.9' }]] },
    devices: { fill: false, elems: [['rect', { x: '3.5', y: '4', width: '11', height: '16', rx: '2', 'stroke-width': '1.9' }], ['rect', { x: '13.5', y: '9', width: '7', height: '11', rx: '1.6', fill: 'var(--bg,#121212)', 'stroke-width': '1.9' }], ['circle', { cx: '9', cy: '15.5', r: '2.2', 'stroke-width': '1.8' }]] },
    timer: { fill: false, elems: [['circle', { cx: '12', cy: '13', r: '8', 'stroke-width': '1.95' }], ['path', { d: 'M12 9v4l2.4 1.6M9 2.6h6', 'stroke-width': '1.95' }]] },
    chart: { fill: false, elems: [['path', { d: 'M4 4.5v15.5h16M7 14.5l4-4 3 2.8 5-6', 'stroke-width': '2' }]] },
    clock: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '9', 'stroke-width': '1.95' }], ['path', { d: 'M12 7.2v4.8l3.2 2', 'stroke-width': '1.95' }]] },
    bell: { fill: false, elems: [['path', { d: 'M4 10v4h3l8 5V5L7 10zM18 9a4 4 0 010 6', 'stroke-width': '1.9' }]] },
    pip: { fill: false, elems: [['rect', { x: '3', y: '5', width: '18', height: '14', rx: '2.4', 'stroke-width': '1.9' }], ['rect', { x: '11', y: '11', width: '7.6', height: '5.6', rx: '1.2', fill: 'currentColor', stroke: 'none' }]] },
    prevTrack: { fill: true, elems: [['path', { d: 'M6 5h2v14H6zM20 5v14L9 12z' }]] },
    nextTrack: { fill: true, elems: [['path', { d: 'M16 5h2v14h-2zM4 5v14l11-7z' }]] },
    queueLines: { fill: false, elems: [['path', { d: 'M4 6h16M4 12h16M4 18h10', 'stroke-width': '2' }]] },
    checkCircle: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '10', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M7 12.5l3.5 3.5L17 9', stroke: '#000', 'stroke-width': '2.2' }]] },
    cog: { fill: false, elems: [['path', { d: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z', 'stroke-width': '1.85' }], ['circle', { cx: '12', cy: '12', r: '3', 'stroke-width': '1.85' }]] },
    sortArrows: { fill: false, elems: [['path', { d: 'M7 9l5-5 5 5M7 15l5 5 5-5', 'stroke-width': '2' }]] },
    spHome: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12.5,3.247a1,1 0,0 0,-1 0L4,7.577L4,20h4.5v-6a1,1 0,0 1,1 -1h5a1,1 0,0 1,1 1v6L20,20L20,7.577l-7.5,-4.33zM10.5,1.515a3,3 0,0 1,3 0l7.5,4.33a2,2 0,0 1,1 1.732L22,21a1,1 0,0 1,-1 1h-6.5a1,1 0,0 1,-1 -1v-6h-3v6a1,1 0,0 1,-1 1L3,22a1,1 0,0 1,-1 -1L2,7.577a2,2 0,0 1,1 -1.732l7.5,-4.33z' }]] },
    spHomeActive: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M13.5,1.515a3,3 0,0 0,-3 0L3,5.845a2,2 0,0 0,-1 1.732V21a1,1 0,0 0,1 1h6a1,1 0,0 0,1 -1v-6h4v6a1,1 0,0 0,1 1h6a1,1 0,0 0,1 -1V7.577a2,2 0,0 0,-1 -1.732l-7.5,-4.33z' }]] },
    spSearch: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M10.533,1.279C5.352,1.279 1.126,5.419 1.126,10.558C1.126,15.697 5.352,19.837 10.533,19.837C12.767,19.837 14.823,19.067 16.44,17.779L20.793,22.132C21.183,22.523 21.817,22.523 22.207,22.132C22.598,21.742 22.598,21.108 22.207,20.718L17.863,16.374C19.162,14.785 19.94,12.763 19.94,10.558C19.94,5.419 15.714,1.279 10.533,1.279ZM3.126,10.558C3.126,6.552 6.428,3.279 10.533,3.279C14.638,3.279 17.94,6.552 17.94,10.558C17.94,14.564 14.638,17.837 10.533,17.837C6.428,17.837 3.126,14.564 3.126,10.558Z' }]] },
    spSearchActive: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M15.356,10.558c0,2.623 -2.16,4.75 -4.823,4.75 -2.664,0 -4.824,-2.127 -4.824,-4.75s2.16,-4.75 4.824,-4.75c2.664,0 4.823,2.127 4.823,4.75z' }], ['path', { d: 'M1.126,10.558c0,-5.14 4.226,-9.28 9.407,-9.28 5.18,0 9.407,4.14 9.407,9.28a9.157,9.157 0,0 1,-2.077 5.816l4.344,4.344a1,1 0,0 1,-1.414 1.414l-4.353,-4.353a9.454,9.454 0,0 1,-5.907 2.058c-5.18,0 -9.407,-4.14 -9.407,-9.28zM10.533,3.278c-4.105,0 -7.407,3.274 -7.407,7.28s3.302,7.279 7.407,7.279 7.407,-3.273 7.407,-7.28c0,-4.005 -3.302,-7.278 -7.407,-7.278z' }]] },
    spLibrary: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M14.25,3.1206C14.5285,2.9598 14.8715,2.9598 15.15,3.1206L20.55,6.2383C20.8285,6.399 21,6.6961 21,7.0177V20.1C21,20.5971 20.5971,21 20.1,21H14.7C14.4613,21 14.2324,20.9052 14.0636,20.7364C13.8948,20.5676 13.8,20.3387 13.8,20.1L13.8,3.9C13.8,3.5785 13.9715,3.2813 14.25,3.1206ZM15.6,5.4588L15.6,19.2H19.2L19.2,7.5373L15.6,5.4588Z' }], ['path', { d: 'M3.9,21C3.4029,21 3,20.5971 3,20.1L3,3.9C3,3.4029 3.4029,3 3.9,3V3C4.3971,3 4.8,3.4029 4.8,3.9L4.8,20.1C4.8,20.5971 4.3971,21 3.9,21V21Z' }], ['path', { d: 'M9.3,21C8.8029,21 8.4,20.5971 8.4,20.1L8.4,3.9C8.4,3.4029 8.8029,3 9.3,3V3C9.7971,3 10.2,3.4029 10.2,3.9L10.2,20.1C10.2,20.5971 9.7971,21 9.3,21V21Z' }]] },
    spLibraryActive: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M3.0,22.012 Q2.583,22.012 2.292,21.721 Q2.0,21.429 2.0,21.012 L2.0,3.012 Q2.0,2.595 2.292,2.304 Q2.583,2.012 3.0,2.012 Q3.417,2.012 3.708,2.304 Q4.0,2.595 4.0,3.012 L4.0,21.012 Q4.0,21.429 3.708,21.721 Q3.417,22.012 3.0,22.012 Z M15.5,2.143 Q15.274,2.012 15.0,2.012 Q14.726,2.012 14.5,2.149 Q14.274,2.286 14.137,2.512 Q14.0,2.738 14.0,3.012 L14.0,21.012 Q14.0,21.429 14.291,21.721 Q14.583,22.012 15.0,22.012 L21.0,22.012 Q21.417,22.012 21.709,21.721 Q22.0,21.429 22.0,21.012 L22.0,6.476 Q22.0,6.202 21.863,5.97 Q21.726,5.738 21.5,5.607 Z M9.0,2.012 Q8.583,2.012 8.291,2.304 Q8.0,2.595 8.0,3.012 L8.0,21.012 Q8.0,21.429 8.291,21.721 Q8.583,22.012 9.0,22.012 Q9.417,22.012 9.709,21.721 Q10.0,21.429 10.0,21.012 L10.0,3.012 Q10.0,2.595 9.709,2.304 Q9.417,2.012 9.0,2.012 Z' }]] },
    spPlus: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12,1a1,1 0,0 1,1 1v9h9a1,1 0,1 1,0 2h-9v9a1,1 0,1 1,-2 0v-9H2a1,1 0,1 1,0 -2h9V2a1,1 0,0 1,1 -1z' }]] },
    spPlusAlt: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M11.999,3a9,9 0,1 0,0 18,9 9,0 0,0 0,-18zM0.999,12c0,-6.075 4.925,-11 11,-11s11,4.925 11,11 -4.925,11 -11,11 -11,-4.925 -11,-11z' }], ['path', { d: 'M17.999,12a1,1 0,0 1,-1 1h-4v4a1,1 0,1 1,-2 0v-4h-4a1,1 0,1 1,0 -2h4V7a1,1 0,1 1,2 0v4h4a1,1 0,0 1,1 1z' }]] },
    spCheckAltFill: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M1,12C1,5.925 5.925,1 12,1s11,4.925 11,11 -4.925,11 -11,11S1,18.075 1,12zM17.398,9.62a1,1 0,0 0,-1.414 -1.413l-6.011,6.01 -1.894,-1.893a1,1 0,0 0,-1.414 1.414l3.308,3.308 7.425,-7.425z' }]] },
    spPlay: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'm7.05,3.606 l13.49,7.788a0.7,0.7 0,0 1,0 1.212L7.05,20.394A0.7,0.7 0,0 1,6 19.788V4.212a0.7,0.7 0,0 1,1.05 -0.606z' }]] },
    spPause: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M5.7,3a0.7,0.7 0,0 0,-0.7 0.7v16.6a0.7,0.7 0,0 0,0.7 0.7h2.6a0.7,0.7 0,0 0,0.7 -0.7L9,3.7a0.7,0.7 0,0 0,-0.7 -0.7L5.7,3zM15.7,3a0.7,0.7 0,0 0,-0.7 0.7v16.6a0.7,0.7 0,0 0,0.7 0.7h2.6a0.7,0.7 0,0 0,0.7 -0.7L19,3.7a0.7,0.7 0,0 0,-0.7 -0.7h-2.6z' }]] },
    spSkipBack: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M6.3,3a0.7,0.7 0,0 1,0.7 0.7v6.805l11.95,-6.899a0.7,0.7 0,0 1,1.05 0.606v15.576a0.7,0.7 0,0 1,-1.05 0.606L7,13.495V20.3a0.7,0.7 0,0 1,-0.7 0.7H4.7a0.7,0.7 0,0 1,-0.7 -0.7V3.7a0.7,0.7 0,0 1,0.7 -0.7h1.6z' }]] },
    spSkipForward: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M17.7,3a0.7,0.7 0,0 0,-0.7 0.7v6.805L5.05,3.606A0.7,0.7 0,0 0,4 4.212v15.576a0.7,0.7 0,0 0,1.05 0.606L17,13.495V20.3a0.7,0.7 0,0 0,0.7 0.7h1.6a0.7,0.7 0,0 0,0.7 -0.7V3.7a0.7,0.7 0,0 0,-0.7 -0.7h-1.6z' }]] },
    spShuffle: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M18.788,3.702a1,1 0,0 1,1.414 -1.414L23.914,6l-3.712,3.712a1,1 0,1 1,-1.414 -1.414L20.086,7h-1.518a5,5 0,0 0,-3.826 1.78l-7.346,8.73a7,7 0,0 1,-5.356 2.494H1v-2h1.04a5,5 0,0 0,3.826 -1.781l7.345,-8.73A7,7 0,0 1,18.569 5h1.518l-1.298,-1.298z' }], ['path', { d: 'M18.788,14.289a1,1 0,0 0,0 1.414L20.086,17h-1.518a5,5 0,0 1,-3.826 -1.78l-1.403,-1.668 -1.306,1.554 1.178,1.4A7,7 0,0 0,18.568 19h1.518l-1.298,1.298a1,1 0,1 0,1.414 1.414L23.914,18l-3.712,-3.713a1,1 0,0 0,-1.414 0zM7.396,6.49l2.023,2.404 -1.307,1.553 -2.246,-2.67a5,5 0,0 0,-3.826 -1.78H1v-2h1.04A7,7 0,0 1,7.396 6.49z' }]] },
    spShuffleSmart: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M7.335,0.6a0.667,0.667 0,0 0,-1.327 0c-0.083,0.86 -0.457,2.21 -1.309,3.386C3.86,5.142 2.567,6.126 0.6,6.333a0.667,0.667 0,0 0,0 1.327c1.967,0.207 3.26,1.19 4.099,2.347 0.851,1.176 1.227,2.527 1.307,3.386a0.666,0.666 0,0 0,1.329 0c0.08,-0.86 0.456,-2.21 1.307,-3.386 0.839,-1.156 2.132,-2.14 4.099,-2.348a0.667,0.667 0,0 0,0 -1.326c-1.967,-0.207 -3.26,-1.191 -4.1,-2.347C7.792,2.81 7.417,1.459 7.336,0.6ZM19.314,6.786a1,1 0,0 1,1.415 -1.414l3.211,3.211 -3.212,3.211a1,1 0,0 1,-1.414 -1.414l0.797,-0.797h-0.862a4,4 0,0 0,-3.06 1.425l-6.122,7.275a7.253,7.253 0,0 1,-1.383 1.279c-0.51,0.352 -1.178,0.685 -1.905,0.685v-2c0.137,0 0.4,-0.077 0.768,-0.331 0.35,-0.242 0.7,-0.577 0.99,-0.921l6.12,-7.275a6,6 0,0 1,4.592 -2.137h0.863l-0.798,-0.797Z' }], ['path', { d: 'M19.249,19.584a6,6 0,0 1,-4.591 -2.137l-0.771,-0.917 -0.006,-0.007 -0.003,-0.003 -0.016,-0.02a3.641,3.641 0,0 0,-0.06 -0.07,1.505 1.505,0 0,0,-0.118 -0.12l1.289,-1.53a3.317,3.317 0,0 1,0.42 0.433l0.028,0.035 0.007,0.007 0.76,0.904a4,4 0,0 0,3.06 1.425h0.84l-0.798,-0.797a1,1 0,0 1,1.414 -1.415l3.212,3.212 -3.212,3.211a1,1 0,1 1,-1.414 -1.414l0.797,-0.797h-0.838Z' }]] },
    spRepeat: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M6,2a5,5 0,0 0,-5 5v8a5,5 0,0 0,5 5h1v-2H6a3,3 0,0 1,-3 -3V7a3,3 0,0 1,3 -3h12a3,3 0,0 1,3 3v8a3,3 0,0 1,-3 3h-4.798l1.298,-1.298a1,1 0,1 0,-1.414 -1.414L9.373,19l3.713,3.712a1,1 0,0 0,1.414 -1.414L13.202,20H18a5,5 0,0 0,5 -5V7a5,5 0,0 0,-5 -5H6z' }]] },
    spRepeatOnce: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M1,7a5,5 0,0 1,5 -5h1v2L6,4a3,3 0,0 0,-3 3v8a3,3 0,0 0,3 3h1v2L6,20a5,5 0,0 1,-5 -5L1,7ZM18,4h-1L17,2h1a5,5 0,0 1,5 5v8a5,5 0,0 1,-5 5h-7.202v-2L18,18a3,3 0,0 0,3 -3L21,7a3,3 0,0 0,-3 -3Z' }], ['path', { d: 'M14.5,15.288a1,1 0,0 1,0 1.414L12.202,19l2.298,2.298a1,1 0,0 1,-1.414 1.415L9.373,19l3.713,-3.712a1,1 0,0 1,1.414 0ZM11.967,3.202l1.008,0.91H9.559v-1.4c0.877,-0.065 1.517,-0.229 1.918,-0.49s0.649,-0.649 0.742,-1.162h1.75V11h-2.002V3.202Z' }], ['path', { d: 'm12.975,4.112 l-1.008,-0.91v0.91h1.008Z' }]] },
    spDevices: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M10,19a3,3 0,0 0,3 3h8a3,3 0,0 0,3 -3L24,5a3,3 0,0 0,-3 -3h-8a3,3 0,0 0,-3 3v14zM13,20a1,1 0,0 1,-1 -1L12,5a1,1 0,0 1,1 -1h8a1,1 0,0 1,1 1v14a1,1 0,0 1,-1 1h-8z' }], ['path', { d: 'M18.25,7.25a1.25,1.25 0,1 0,-2.5 0,1.25 1.25,0 0,0 2.5,0zM17,16a1.5,1.5 0,1 1,0 -3,1.5 1.5,0 0,1 0,3zM13.5,14.5a3.5,3.5 0,1 0,7 0,3.5 3.5,0 0,0 -7,0zM0,4a2,2 0,0 1,2 -2h5v2L2,4v11h5v2L2,17a2,2 0,0 1,-2 -2L0,4zM7,22L4,22v-2h3v2z' }]] },
    spQueue: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M21,22L3,22v-2h18v2zM21,16L3,16v-2h18v2zM2.05,6.546a3.5,3.5 0,0 1,3.5 -3.5h13a3.5,3.5 0,0 1,0 7h-13a3.5,3.5 0,0 1,-3.5 -3.5zM5.55,5.046a1.5,1.5 0,0 0,0 3h13a1.5,1.5 0,0 0,0 -3h-13z' }]] },
    spAddToPlaylist: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M3,8L3,5L0,5L0,3h3L3,0h2v3h3v2L5,5v3L3,8zM11,4c0,0.34 -0.024,0.673 -0.07,1L19,5v9.667h-1.5a3.5,3.5 0,1 0,3.5 3.5L21,3L10.93,3c0.046,0.327 0.07,0.66 0.07,1zM19,16.667v1.5a1.5,1.5 0,1 1,-1.5 -1.5L19,16.667zM6,10.71a6.972,6.972 0,0 0,2 -0.965v8.422a3.5,3.5 0,1 1,-3.5 -3.5L6,14.667L6,10.71zM6,16.667L4.5,16.667a1.5,1.5 0,1 0,1.5 1.5v-1.5z' }]] },
    spAddToQueue: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M10.929,5C10.976,4.673 11,4.34 11,4C11,3.66 10.976,3.327 10.929,3H18.55C20.483,3 22.05,4.567 22.05,6.5C22.05,8.433 20.483,10 18.55,10H7.607C8.453,9.491 9.182,8.807 9.745,8H18.55C19.378,8 20.05,7.328 20.05,6.5C20.05,5.672 19.378,5 18.55,5H10.929Z' }], ['path', { d: 'M3,16H21V14H3V16Z' }], ['path', { d: 'M3,22H21V20H3V22Z' }], ['path', { d: 'M5,3H8V5H5V8H3V5H0L0,3H3V0L5,0V3Z' }]] },
    spArtist: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M13.363,10.474L12.842,11.099C12.609,11.379 12.439,11.707 12.346,12.059C12.252,12.411 12.237,12.779 12.301,13.138C12.365,13.497 12.506,13.837 12.715,14.136C12.925,14.434 13.196,14.683 13.512,14.865L13.797,15.029C14.134,14.438 14.57,13.909 15.085,13.464L14.512,13.133C14.449,13.097 14.394,13.047 14.353,12.987C14.311,12.928 14.283,12.86 14.27,12.788C14.257,12.716 14.26,12.642 14.279,12.572C14.297,12.502 14.331,12.436 14.378,12.38L14.898,11.756C15.972,10.545 16.617,9.015 16.735,7.401C16.784,6.561 16.686,5.719 16.445,4.912C16.197,4.154 15.791,3.456 15.254,2.866C14.717,2.276 14.061,1.806 13.329,1.488C12.226,1.003 10.998,0.876 9.819,1.123C8.64,1.371 7.568,1.982 6.753,2.87C6.217,3.462 5.812,4.159 5.563,4.917C5.322,5.724 5.224,6.566 5.273,7.406C5.391,9.021 6.037,10.551 7.111,11.762L7.629,12.384C7.676,12.44 7.709,12.506 7.728,12.576C7.747,12.646 7.75,12.72 7.737,12.792C7.724,12.864 7.696,12.932 7.654,12.991C7.612,13.051 7.558,13.101 7.495,13.137L3.5,15.444C2.74,15.883 2.109,16.514 1.67,17.274C1.231,18.034 1,18.896 1,19.774V22.005H14.54C14.016,21.423 13.612,20.743 13.35,20.005H3V19.774C3,19.247 3.138,18.729 3.401,18.273C3.665,17.817 4.044,17.438 4.5,17.174L8.495,14.867C8.811,14.685 9.082,14.436 9.292,14.138C9.501,13.839 9.642,13.499 9.706,13.14C9.77,12.781 9.755,12.413 9.661,12.061C9.568,11.708 9.398,11.381 9.165,11.101L8.644,10.476C8.039,9.828 7.612,9.035 7.404,8.173C7.196,7.312 7.214,6.411 7.456,5.558C7.616,5.065 7.878,4.61 8.225,4.224C8.578,3.839 9.007,3.532 9.486,3.321C9.964,3.111 10.481,3.002 11.003,3.002C11.525,3.002 12.042,3.111 12.52,3.321C12.999,3.532 13.428,3.839 13.781,4.224C14.127,4.61 14.389,5.065 14.549,5.558C14.706,6.12 14.769,6.704 14.736,7.286C14.643,8.471 14.16,9.592 13.363,10.474ZM21.004,9.301C20.739,9.301 20.484,9.407 20.297,9.594C20.109,9.782 20.004,10.036 20.004,10.301V14.967H19.004C18.411,14.967 17.831,15.143 17.337,15.473C16.844,15.802 16.459,16.271 16.232,16.819C16.005,17.367 15.946,17.971 16.062,18.552C16.177,19.134 16.463,19.669 16.883,20.088C17.302,20.508 17.837,20.794 18.419,20.91C19.001,21.025 19.604,20.966 20.152,20.739C20.7,20.512 21.169,20.127 21.498,19.634C21.828,19.14 22.004,18.56 22.004,17.967V10.301C22.004,10.17 21.978,10.039 21.928,9.918C21.877,9.796 21.803,9.686 21.71,9.593C21.617,9.5 21.506,9.427 21.385,9.376C21.263,9.326 21.133,9.301 21.001,9.301H21.004ZM20.004,17.967C20.004,18.165 19.945,18.358 19.835,18.523C19.726,18.687 19.569,18.815 19.387,18.891C19.204,18.967 19.003,18.986 18.809,18.948C18.615,18.909 18.437,18.814 18.297,18.674C18.157,18.534 18.062,18.356 18.023,18.162C17.985,17.968 18.004,17.767 18.08,17.584C18.156,17.402 18.284,17.246 18.448,17.136C18.613,17.026 18.806,16.967 19.004,16.967H20.004V17.967Z' }]] },
    spAlbum: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12,3a9,9 0,1 0,0 18,9 9,0 0,0 0,-18zM1,12C1,5.925 5.925,1 12,1s11,4.925 11,11 -4.925,11 -11,11S1,18.075 1,12z' }], ['path', { d: 'M12,10a2,2 0,1 0,0 4,2 2,0 0,0 0,-4zM8,12a4,4 0,1 1,8 0,4 4,0 0,1 -8,0z' }]] },
    spVerified: { fill: true, vb: '0 0 16 16', elems: [['path', { d: 'M7.155,0.406a1.18,1.18 0,0 1,1.69 0L10.46,2.06l2.312,-0.027a1.18,1.18 0,0 1,1.195 1.194L13.94,5.54l1.654,1.615a1.18,1.18 0,0 1,0 1.69L13.94,10.46l0.027,2.312a1.18,1.18 0,0 1,-1.195 1.195l-2.312,-0.027 -1.615,1.654a1.18,1.18 0,0 1,-1.69 0L5.54,13.94l-2.312,0.027a1.18,1.18 0,0 1,-1.195 -1.195l0.027,-2.312L0.406,8.845a1.18,1.18 0,0 1,0 -1.69L2.06,5.54l-0.027,-2.313a1.18,1.18 0,0 1,1.195 -1.194l2.312,0.027L7.155,0.406zM11.658,6.473a0.75,0.75 0,0 0,-1.06 -1.06L6.647,9.36 5.446,8.157a0.75,0.75 0,1 0,-1.06 1.06l2.264,2.265 5.009,-5.01z' }]] },
    spChevronRight16: { fill: true, vb: '0 0 16 16', elems: [['path', { d: 'M4.97,0.47a0.75,0.75 0,0 0,0 1.06L11.44,8l-6.47,6.47a0.75,0.75 0,1 0,1.06 1.06L13.56,8 6.03,0.47a0.75,0.75 0,0 0,-1.06 0z' }]] },
    spShareAndroid: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M18.5,4a1.5,1.5 0,1 0,0 3,1.5 1.5,0 0,0 0,-3zM15,5.5a3.5,3.5 0,1 1,1.006 2.455L9,12l7.006,4.045a3.5,3.5 0,1 1,-0.938 1.768l-6.67,-3.85a3.5,3.5 0,1 1,0 -3.924l6.67,-3.852A3.513,3.513 0,0 1,15 5.5zM5.5,10.5a1.5,1.5 0,1 0,0 3,1.5 1.5,0 0,0 0,-3zM18.5,17a1.5,1.5 0,1 0,-0.001 3,1.5 1.5,0 0,0 0.001,-3z' }]] },
    spMoreAndroid: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M10.5,4.5a1.5,1.5 0,1 0,3 0,1.5 1.5,0 0,0 -3,0zM10.5,19.5a1.5,1.5 0,1 0,3 0,1.5 1.5,0 0,0 -3,0zM10.5,12a1.5,1.5 0,1 0,3 0,1.5 1.5,0 0,0 -3,0z' }]] },
    spChevronDown: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M2.793,8.043a1,1 0,0 1,1.414 0L12,15.836l7.793,-7.793a1,1 0,1 1,1.414 1.414L12,18.664 2.793,9.457a1,1 0,0 1,0 -1.414z' }]] },
    spArrowLeft: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M13.414,3.5a0.999,0.999 0,0 0,-1.707 -0.707l-9.207,9.2 9.207,9.202a1,1 0,1 0,1.414 -1.413L6.335,13H20.5a1,1 0,0 0,0 -2H6.322l6.799,-6.794a0.999,0.999 0,0 0,0.293 -0.707z' }]] },
    spX: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M3.293,3.293a1,1 0,0 1,1.414 0L12,10.586l7.293,-7.293a1,1 0,1 1,1.414 1.414L13.414,12l7.293,7.293a1,1 0,0 1,-1.414 1.414L12,13.414l-7.293,7.293a1,1 0,0 1,-1.414 -1.414L10.586,12 3.293,4.707a1,1 0,0 1,0 -1.414z' }]] },
    spSortBy: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M7.793,6.207a1,1 0,0 0,1.414 0L12,3.414l2.793,2.793a1,1 0,1 0,1.414 -1.414L12,0.586 7.793,4.793a1,1 0,0 0,0 1.414zM22,13H2v-2h20v2zM9.207,17.793a1,1 0,0 0,-1.414 1.414L12,23.414l4.207,-4.207a1,1 0,0 0,-1.414 -1.414L12,20.586l-2.793,-2.793z' }]] },
    spGridView: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M1,2a1,1 0,0 1,1 -1h7a1,1 0,0 1,1 1v7a1,1 0,0 1,-1 1L2,10a1,1 0,0 1,-1 -1L1,2zM3,3v5h5L8,3L3,3zM1,15a1,1 0,0 1,1 -1h7a1,1 0,0 1,1 1v7a1,1 0,0 1,-1 1L2,23a1,1 0,0 1,-1 -1v-7zM3,16v5h5v-5L3,16zM14,2a1,1 0,0 1,1 -1h7a1,1 0,0 1,1 1v7a1,1 0,0 1,-1 1h-7a1,1 0,0 1,-1 -1L14,2zM16,3v5h5L21,3h-5zM14,15a1,1 0,0 1,1 -1h7a1,1 0,0 1,1 1v7a1,1 0,0 1,-1 1h-7a1,1 0,0 1,-1 -1v-7zM16,16v5h5v-5h-5z' }]] },
    spListView: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M22,5L8,5L8,3h14v2zM22,21L8,21v-2h14v2zM22,13L8,13v-2h14v2zM5,4a1.5,1.5 0,1 1,-3 0,1.5 1.5,0 0,1 3,0zM5,12a1.5,1.5 0,1 1,-3 0,1.5 1.5,0 0,1 3,0zM5,20a1.5,1.5 0,1 1,-3 0,1.5 1.5,0 0,1 3,0z' }]] },
    spPinActive: { fill: true, vb: '0 0 16 16', elems: [['path', { d: 'M8.822,0.797a2.72,2.72 0,0 1,3.847 0l2.534,2.533a2.72,2.72 0,0 1,0 3.848l-3.678,3.678 -1.337,4.988 -4.486,-4.486L1.28,15.78a0.75,0.75 0,0 1,-1.06 -1.06l4.422,-4.422L0.156,5.812l4.987,-1.337L8.822,0.797z' }]] },
    spDownloaded: { fill: true, vb: '0 0 16 16', elems: [['path', { d: 'M0,8a8,8 0,1 1,16 0A8,8 0,0 1,0 8zM8,3.25a0.75,0.75 0,0 0,-0.75 0.75v5.94L6.055,8.744a0.75,0.75 0,1 0,-1.06 1.06L8,12.811l3.005,-3.006a0.75,0.75 0,1 0,-1.06 -1.06L8.75,9.939L8.75,4A0.75,0.75 0,0 0,8 3.25z' }]] },
    spDownload: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12,3a9,9 0,1 0,0 18,9 9,0 0,0 0,-18zM1,12C1,5.925 5.925,1 12,1s11,4.925 11,11 -4.925,11 -11,11S1,18.075 1,12z' }], ['path', { d: 'M12,6.05a1,1 0,0 1,1 1v7.486l1.793,-1.793a1,1 0,1 1,1.414 1.414L12,18.364l-4.207,-4.207a1,1 0,1 1,1.414 -1.414L11,14.536V7.05a1,1 0,0 1,1 -1z' }]] },
    spHeartActive: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M8.667,1.912a6.257,6.257 0,0 0,-7.462 7.677c0.24,0.906 0.683,1.747 1.295,2.457l7.955,9.482a2.015,2.015 0,0 0,3.09 0l7.956,-9.482a6.188,6.188 0,0 0,1.382 -5.234l-0.49,0.097 0.49,-0.099a6.303,6.303 0,0 0,-5.162 -4.98h-0.002a6.24,6.24 0,0 0,-5.295 1.65,0.623 0.623 0,0 1,-0.848 0 6.257,6.257 0,0 0,-2.91 -1.568z' }]] },
    spExplicit: { fill: true, vb: '0 0 32 32', evenodd: true, elems: [['path', { d: 'M4,0C1.791,0 0,1.791 0,4V28C0,30.209 1.791,32 4,32H28C30.209,32 32,30.209 32,28V4C32,1.791 30.209,0 28,0H4ZM22.222,22.192V25.778H10.667V6.222H22.222V9.808H14.258V14.276H21.467V17.669H14.258V22.192H22.222Z' }]] },
    spPlaylist: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M6,3h15v15.167a3.5,3.5 0,1 1,-3.5 -3.5L19,14.667L19,5L8,5v13.167a3.5,3.5 0,1 1,-3.5 -3.5L6,14.667L6,3zM6,16.667L4.5,16.667a1.5,1.5 0,1 0,1.5 1.5v-1.5zM19,16.667h-1.5a1.5,1.5 0,1 0,1.5 1.5v-1.5z' }]] },
    spNotificationNew: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M17.5,10.5v3.877L19.587,18L4.414,18L6.5,14.378L6.5,8.5a5.5,5.5 0,0 1,5.187 -5.491,5.972 5.972,0 0,1 0.922,-1.985A7.5,7.5 0,0 0,4.5 8.5v5.344L0.954,20h7.582a3.5,3.5 0,1 0,6.929 0h7.581L19.5,13.842v-3.684a5.988,5.988 0,0 1,-2 0.342zM10.5,20.5c0,-0.176 0.03,-0.344 0.085,-0.5h2.83a1.5,1.5 0,1 1,-2.915 0.5z' }], ['path', { d: 'M14.5,4.5a3,3 0,1 0,6 0,3 3,0 0,0 -6,0z' }]] },
    spRecentlyPlayed: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M21.001,12a9,9 0,0 0,-9 -9,1 1,0 1,1 0,-2c6.075,0 11,4.925 11,11s-4.925,11 -11,11 -11,-4.925 -11,-11a1,1 0,1 1,2 0,9 9,0 1,0 18,0zM7.58,4.422a1.25,1.25 0,1 1,-1.25 -2.165,1.25 1.25,0 0,1 1.25,2.165z' }], ['path', { d: 'M11.034,6a1,1 0,0 1,2 0v5H16a1,1 0,1 1,0 2h-4.966V6zM2.67,8.083a1.25,1.25 0,1 0,1.25 -2.165,1.25 1.25,0 0,0 -1.25,2.165z' }]] },
    spGears: { fill: true, vb: '0 0 16 16', elems: [['path', { d: 'm15.51,7.484 l-1.09,-0.406a0.549,0.549 0,0 1,-0.3 -0.412,0.529 0.529,0 0,1 0.1,-0.472l0.8,-0.846a0.764,0.764 0,0 0,0.13 -0.87,8.292 8.292,0 0,0 -2.082,-2.645 0.746,0.746 0,0 0,-0.865 -0.064l-0.9,0.55a0.565,0.565 0,0 1,-0.543 -0.016,0.59 0.59,0 0,1 -0.349,-0.42L10.273,0.818a0.764,0.764 0,0 0,-0.194 -0.417,0.748 0.748,0 0,0 -0.396,-0.227 8.095,8.095 0,0 0,-3.339 0,0.748 0.748,0 0,0 -0.396,0.227 0.764,0.764 0,0 0,-0.194 0.416L5.62,1.851a0.633,0.633 0,0 1,-0.369 0.441,0.602 0.602,0 0,1 -0.569,0.017l-0.88,-0.538a0.744,0.744 0,0 0,-0.865 0.065,8.24 8.24,0 0,0 -1.175,1.216c-0.35,0.444 -0.654,0.923 -0.906,1.43a0.768,0.768 0,0 0,0.13 0.87l0.784,0.826a0.537,0.537 0,0 1,0.1 0.484,0.575 0.575,0 0,1 -0.3,0.424l-1.082,0.406a0.752,0.752 0,0 0,-0.359 0.283,0.767 0.767 0,0 0,-0.13 0.442 8.392,8.392 0,0 0,0.743 3.298,0.752 0.752,0 0,0 0.751,0.44l1.294,-0.122a0.445,0.445 0,0 1,0.366 0.19,0.467 0.467,0 0,1 0.11,0.413l-0.4,1.233a0.77,0.77 0,0 0,0.257 0.84,8.134 8.134,0 0,0 3.007,1.468 0.728,0.728 0,0 0,0.537 -0.069,0.75 0.75,0 0,0 0.27,-0.253l0.76,-1.174a0.457,0.457 0,0 1,0.64 0.013l0.75,1.162a0.75,0.75 0,0 0,0.807 0.321,8.175 8.175,0 0,0 3.008,-1.468 0.76,0.76 0,0 0,0.255 -0.84l-0.41,-1.259a0.455,0.455 0,0 1,0.107 -0.397,0.409 0.409,0 0,1 0.354,-0.183l1.3,0.122a0.745,0.745 0,0 0,0.75 -0.44,8.346 8.346,0 0,0 0.743,-3.297 0.77,0.77 0,0 0,-0.128 -0.445,0.754 0.754,0 0,0 -0.36,-0.286ZM14.334,9.559c-0.063,0.28 -0.143,0.554 -0.24,0.823l-0.747,-0.072a1.92,1.92 0,0 0,-0.918 0.161,1.946 1.946 0,0 0,-0.738 0.576 1.945,1.945 0,0 0,-0.37 1.834l0.236,0.725a6.381,6.381 0,0 1,-0.737 0.42,6.49 6.49 0,0 1,-0.784 0.322l-0.447,-0.692a1.889,1.889 0,0 0,-0.69 -0.62A1.86,1.86 0,0 0,8 12.821a1.823,1.823 0,0 0,-0.883 0.21,1.85 1.85 0,0 0,-0.678 0.612l-0.455,0.71a6.662,6.662 0,0 1,-1.522 -0.743l0.228,-0.7a1.98,1.98 0,0 0,-0.376 -1.852,1.96 1.96 0,0 0,-0.743 -0.579 1.933,1.933 0,0 0,-0.923 -0.162l-0.741,0.071a6.846,6.846 0,0 1,-0.376 -1.667l0.563,-0.212c0.31,-0.131 0.583,-0.335 0.8,-0.595a2.145,2.145 0,0 0,0.427 -1.906,2.143 2.143,0 0,0,-0.466 -0.887l-0.4,-0.421a6.66,6.66 0,0 1,1.053 -1.338l0.405,0.248a2.071,2.071 0,0 0,2 0.048,2.132 2.132,0 0,0,1.2 -1.61l0.062,-0.475a6.636,6.636 0,0 1,1.69 0l0.065,0.507a2.2,2.2 0,0 0,0.404 0.94c0.206,0.276 0.474,0.498 0.782,0.649a2.128,2.128 0,0 0,1.966 -0.051l0.429,-0.262a6.76,6.76 0,0 1,1.053 1.337l-0.421,0.443a2.146,2.146 0,0 0,-0.037 2.772c0.214,0.258 0.486,0.46 0.794,0.59l0.57,0.215a6.948,6.948 0,0 1,-0.136 0.845Z' }], ['path', { d: 'M8,6.25a1.75,1.75 0,1 0,0 3.5,1.75 1.75,0 0,0 0,-3.5ZM4.75,8a3.25,3.25 0,1 1,6.5 0,3.25 3.25,0 0,1 -6.5,0Z' }]] },
    spLogo: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12.438,1.009C6.368,0.769 1.251,5.494 1.008,11.565c-0.24,6.07 4.485,11.186 10.556,11.426 6.07,0.242 11.185,-4.484 11.427,-10.554 0.242,-6.07 -4.484,-11.186 -10.553,-11.428ZM17.082,17.123a0.657,0.657 0,0 1,-0.897 0.246,13.22 13.22 0,0 0,-4.71 -1.602 13.197,13.197 0,0 0,-4.968 0.242,0.658 0.658,0 0,1 -0.31,-1.278 14.497,14.497 0,0 1,5.46 -0.265c1.837,0.257 3.579,0.851 5.177,1.76 0.315,0.178 0.425,0.58 0.246,0.896l0.002,0.002ZM18.527,14.236a0.853,0.853 0,0 1,-1.158 0.344,16.214 16.214 0,0 0,-5.475 -1.797 16.188,16.188 0,0 0,-5.758 0.219,0.855 0.855,0 0,1 -1.018,-0.65 0.852,0.852 0,0 1,0.65 -1.018,17.92 17.92,0 0,1 6.362,-0.241 17.87,17.87 0,0 1,6.049 1.985c0.415,0.224 0.57,0.743 0.344,1.158h0.004ZM20.129,10.981a1.052,1.052 0,0 1,-1.418 0.448,19.673 19.673 0,0 0,-6.341 -2.025 19.642,19.642 0,0 0,-6.655 0.199,1.05 1.05 0,1 1,-0.417,-2.06 21.725,21.725 0,0 1,7.364 -0.22,21.72 21.72,0 0,1 7.019,2.24c0.515,0.268 0.715,0.903 0.448,1.418Z' }]] },
    spBookmark: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M5,2a2,2 0,0 0,-2 2v18l9,-5 9,5V4a2,2 0,0 0,-2 -2H5z' }]] },
    spCamera: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M7.25,3.512 Q7.655,2.821 8.345,2.417 Q9.036,2.012 9.845,2.012 L14.155,2.012 Q14.964,2.012 15.654,2.417 Q16.345,2.821 16.75,3.512 L18.19,6.012 L22.0,6.012 Q22.548,6.012 23.006,6.28 Q23.464,6.548 23.732,7.006 Q24.0,7.464 24.0,8.012 L24.0,20.012 Q24.0,20.56 23.732,21.018 Q23.464,21.476 23.006,21.744 Q22.548,22.012 22.0,22.012 L2.0,22.012 Q1.452,22.012 0.994,21.744 Q0.536,21.476 0.268,21.018 Q0.0,20.56 0.0,20.012 L0.0,8.012 Q0.0,7.464 0.268,7.006 Q0.536,6.548 0.994,6.28 Q1.452,6.012 2.0,6.012 L5.81,6.012 Z M9.845,4.012 Q9.571,4.012 9.339,4.149 Q9.107,4.286 8.976,4.512 L6.964,8.012 L2.0,8.012 L2.0,20.012 L22.0,20.012 L22.0,8.012 L17.036,8.012 L15.024,4.512 Q14.893,4.286 14.661,4.149 Q14.429,4.012 14.155,4.012 Z M12.0,10.012 Q11.19,10.012 10.5,10.416 Q9.81,10.821 9.405,11.511 Q9.0,12.202 9.0,13.011 Q9.0,13.821 9.405,14.511 Q9.81,15.202 10.5,15.607 Q11.19,16.012 12.0,16.012 Q12.81,16.012 13.5,15.607 Q14.19,15.202 14.595,14.511 Q15.0,13.821 15.0,13.011 Q15.0,12.202 14.595,11.511 Q14.19,10.821 13.5,10.416 Q12.81,10.012 12.0,10.012 Z M7.0,13.012 Q7.0,11.655 7.679,10.488 Q8.345,9.357 9.476,8.69 Q10.643,8.012 12.0,8.012 Q13.357,8.012 14.524,8.69 Q15.655,9.357 16.321,10.488 Q17.0,11.655 17.0,13.012 Q17.0,14.369 16.321,15.536 Q15.655,16.667 14.524,17.333 Q13.357,18.012 12.0,18.012 Q10.643,18.012 9.476,17.333 Q8.345,16.667 7.679,15.536 Q7.0,14.369 7.0,13.012 Z' }]] },
    spUserCircle: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M11.999,1c-6.075,0 -11,4.925 -11,11s4.925,11 11,11 11,-4.925 11,-11 -4.925,-11 -11,-11zM2.999,12a9,9 0,1 1,15.763 5.938,4.998 4.998,0 0,0 -2.105,-2.381l-1.618,-0.935a0.478,0.478 0,0 1,-0.193 -0.2,0.5 0.5,0 0,1 0.059,-0.544c0.715,-0.854 1.255,-1.893 1.33,-3.164 0.021,-0.356 0,-0.708 -0.038,-1.011a4.354,4.354 0,0 0,-0.177 -0.812,4.224 4.224,0 0,0 -0.878,-1.509 4.262,4.262 0,0 0,-6.284 0,4.24 4.24,0 0,0 -0.879,1.509 4.354,4.354 0,0 0,-0.176 0.812,5.5 5.5,0 0,0 -0.038,1.011c0.075,1.271 0.615,2.31 1.33,3.164a0.5,0.5 0,0 1,0.059 0.544,0.479 0.479,0 0,1 -0.193,0.2l-1.618,0.935a4.998,4.998,0 0,0 -2.106 2.383A8.966,8.966 0,0 1,3 12zM6.882,19.405a3,3 0,0 1,1.46 -2.116l1.62,-0.935c0.436,-0.252 0.765,-0.613 0.975,-1.025a2.5,2.5 0,0 0,-0.001 -2.273,2.516 2.516,0 0,0 -0.306,-0.46l-0.001,-0.002c-0.516,-0.616 -0.824,-1.26 -0.867,-1.998a3.473,3.473 0,0 1,0.025 -0.638c0.027,-0.21 0.064,-0.36 0.086,-0.424a2.22,2.22 0,0 1,0.46 -0.8,2.263 2.263,0 0,1 3.335,0c0.199,0.217 0.351,0.484 0.459,0.8 0.021,0.064 0.059,0.214 0.086,0.424a3.5,3.5 0,0 1,0.026 0.638c-0.044,0.738 -0.352,1.382 -0.868,1.998l-0.001,0.002a2.5,2.5 0,0 0,-0.306 2.733c0.21,0.412 0.538,0.773 0.975,1.025l1.618,0.935a3,3 0,0 1,1.461 2.114A8.96,8.96 0,0 1,12 21a8.959,8.959 0,0 1,-5.117 -1.595z' }]] },
    spOffline: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M14.86,1.589a1,1 0,0 1,0.366 1.366L4.204,22.045a1,1 0,1 1,-1.732 -1l1.74,-3.013A7,7 0,0 1,7.764 5h3.97l1.758,-3.045a1,1 0,0 1,1.367 -0.366zM10.58,6.999L7.766,6.999A5,5 0,0 0,5.21 16.3L10.58,7zM21.162,1.589a1,1 0,0 1,0.366 1.366l-1.74,3.013A7,7 0,0 1,16.236 19h-3.97l-1.758,3.045a1,1 0,1 1,-1.733 -1l11.022,-19.09a1,1 0,0 1,1.366 -0.366zM13.419,16.999h2.816a5,5 0,0 0,2.554 -9.3l-5.37,9.3z' }]] },
    spSoundwave: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12.0,0.012 Q12.417,0.012 12.709,0.303 Q13.0,0.595 13.0,1.012 L13.0,23.012 Q13.0,23.429 12.709,23.721 Q12.417,24.012 12.0,24.012 Q11.583,24.012 11.291,23.721 Q11.0,23.429 11.0,23.012 L11.0,1.012 Q11.0,0.595 11.291,0.303 Q11.583,0.012 12.0,0.012 Z M17.0,4.012 Q17.417,4.012 17.709,4.303 Q18.0,4.595 18.0,5.012 L18.0,19.012 Q18.0,19.429 17.709,19.721 Q17.417,20.012 17.0,20.012 Q16.583,20.012 16.291,19.721 Q16.0,19.429 16.0,19.012 L16.0,5.012 Q16.0,4.595 16.291,4.303 Q16.583,4.012 17.0,4.012 Z M1.0,9.012 L1.0,15.012 Q1.0,15.429 1.292,15.721 Q1.583,16.012 2.0,16.012 Q2.417,16.012 2.708,15.721 Q3.0,15.429 3.0,15.012 L3.0,9.012 Q3.0,8.595 2.708,8.303 Q2.417,8.012 2.0,8.012 Q1.583,8.012 1.292,8.303 Q1.0,8.595 1.0,9.012 Z M21.0,15.012 L21.0,9.012 Q21.0,8.595 21.291,8.303 Q21.583,8.012 22.0,8.012 Q22.417,8.012 22.709,8.303 Q23.0,8.595 23.0,9.012 L23.0,15.012 Q23.0,15.429 22.709,15.721 Q22.417,16.012 22.0,16.012 Q21.583,16.012 21.291,15.721 Q21.0,15.429 21.0,15.012 Z M8.0,5.012 Q8.0,4.595 7.708,4.303 Q7.417,4.012 7.0,4.012 Q6.583,4.012 6.292,4.303 Q6.0,4.595 6.0,5.012 L6.0,19.012 Q6.0,19.429 6.292,19.721 Q6.583,20.012 7.0,20.012 Q7.417,20.012 7.708,19.721 Q8.0,19.429 8.0,19.012 Z' }]] },
    spTranslation: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M8.16,1a1,1 0,0 1,1 1v1.567h5.006a1,1 0,1 1,0 2h-1.969a10.72,10.72 0,0 1,-2.593 6.718,8.137 8.137,0 0,0 4.333,1.72l1.838,-4.21a1,1 0,0 1,1.833 0L22.764,21.6a1,1 0,0 1,-1.833 0.8l-1.42,-3.249h-5.64l-1.42,3.25a1,1 0,1 1,-1.832 -0.801l2.482,-5.683a10.142,10.142 0,0 1,-4.946 -2.233,10.716 10.716,0 0,1 -5.875,2.32 1,1 0,0 1,-0.154 -1.995,8.712 8.712,0 0,0 4.615,-1.758 10.15,10.15 0,0 1,-1.953 -3.91,1 1,0,1 1,1.94 -0.486A8.148,8.148 0,0 0,8.19 10.86a8.72,8.72 0,0 0,2.006 -5.293L2.152,5.567a1,1 0,1 1,0 -2L7.16,3.567L7.16,2a1,1 0,0 1,1 -1zM14.745,17.151h3.893l-1.947,-4.457 -1.946,4.457z' }]] },
    spLock: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M6,7a6,6 0,1 1,12 0v3h1a2,2 0,0 1,2 2v8a2,2 0,0 1,-2 2L5,22a2,2 0,0 1,-2 -2v-8a2,2 0,0 1,2 -2h1L6,7zM8,10h8L16,7a4,4 0,0 0,-8 0v3zM5,12v8h14v-8L5,12z' }]] },
    spNotifActive: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M9.261,21a2.75,2.75 0,1 0,5.478 0H9.26zM12,1a7.5,7.5 0,0 0,-7.5 7.5v5.344L1.53,19h20.94l-2.97,-5.158V8.5A7.5,7.5 0,0 0,12 1z' }]] },
    spChartBar: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M9.25,3.012 Q9.25,2.595 9.541,2.304 Q9.833,2.012 10.25,2.012 L13.75,2.012 Q14.167,2.012 14.459,2.304 Q14.75,2.595 14.75,3.012 L14.75,17.012 Q14.75,17.429 14.459,17.721 Q14.167,18.012 13.75,18.012 L10.25,18.012 Q9.833,18.012 9.541,17.721 Q9.25,17.429 9.25,17.012 Z M12.75,4.012 L11.25,4.012 L11.25,16.012 L12.75,16.012 Z M22.0,22.012 L2.0,22.012 L2.0,20.012 L22.0,20.012 Z M3.0,10.012 Q2.583,10.012 2.292,10.303 Q2.0,10.595 2.0,11.012 L2.0,17.012 Q2.0,17.429 2.292,17.721 Q2.583,18.012 3.0,18.012 L6.5,18.012 Q6.917,18.012 7.208,17.721 Q7.5,17.429 7.5,17.012 L7.5,11.012 Q7.5,10.595 7.208,10.303 Q6.917,10.012 6.5,10.012 Z M4.0,16.012 L4.0,12.012 L5.5,12.012 L5.5,16.012 Z M16.5,7.012 Q16.5,6.595 16.791,6.303 Q17.083,6.012 17.5,6.012 L21.0,6.012 Q21.417,6.012 21.709,6.303 Q22.0,6.595 22.0,7.012 L22.0,17.012 Q22.0,17.429 21.709,17.721 Q21.417,18.012 21.0,18.012 L17.5,18.012 Q17.083,18.012 16.791,17.721 Q16.5,17.429 16.5,17.012 Z M20.0,16.012 L20.0,8.012 L18.5,8.012 L18.5,16.012 Z' }]] },
    spMegaphone: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M17.452,2.119 Q17.702,2.25 17.851,2.488 Q18.0,2.726 18.0,3.012 L18.0,20.012 Q18.0,20.298 17.851,20.536 Q17.702,20.774 17.452,20.899 Q17.202,21.024 16.922,21.006 Q16.643,20.988 16.417,20.821 L9.94,16.202 Q9.679,16.012 9.357,16.012 L8.786,16.012 L10.917,19.714 Q11.131,20.071 11.024,20.47 Q10.917,20.869 10.548,21.071 L10.25,21.25 Q9.488,21.69 8.821,21.869 Q7.893,22.131 7.012,21.929 Q6.012,21.714 5.119,20.91 Q4.226,20.107 3.405,18.69 L1.369,15.167 Q1.0,14.655 1.0,14.012 L1.0,9.012 Q1.0,8.464 1.268,8.006 Q1.536,7.548 1.994,7.28 Q2.452,7.012 3.0,7.012 L9.357,7.012 Q9.679,7.012 9.94,6.821 L16.417,2.202 Q16.643,2.036 16.922,2.018 Q17.202,2.0 17.452,2.119 Z M3.012,14.012 L9.357,14.012 Q9.833,14.012 10.28,14.155 Q10.726,14.298 11.107,14.571 L16.0,18.071 L16.0,4.952 L11.107,8.452 Q10.726,8.726 10.28,8.869 Q9.833,9.012 9.357,9.012 L3.0,9.012 L3.0,14.0 Z M4.167,16.012 L5.131,17.69 Q5.798,18.833 6.452,19.429 Q6.964,19.869 7.452,19.976 Q7.988,20.107 8.667,19.81 L6.917,16.762 L6.512,16.012 Z M22.893,7.56 Q23.083,7.94 22.952,8.333 Q22.821,8.726 22.452,8.905 L20.452,9.905 Q20.202,10.036 19.928,10.024 Q19.655,10.012 19.428,9.863 Q19.202,9.714 19.077,9.47 Q18.952,9.226 18.97,8.953 Q18.988,8.679 19.149,8.459 Q19.31,8.238 19.548,8.119 L21.548,7.119 Q21.929,6.929 22.322,7.059 Q22.714,7.19 22.893,7.56 Z M19.0,12.012 Q19.0,11.595 19.291,11.303 Q19.583,11.012 20.0,11.012 L22.0,11.012 Q22.417,11.012 22.709,11.303 Q23.0,11.595 23.0,12.012 Q23.0,12.429 22.709,12.721 Q22.417,13.012 22.0,13.012 L20.0,13.012 Q19.583,13.012 19.291,12.721 Q19.0,12.429 19.0,12.012 Z M19.107,14.56 Q19.286,14.19 19.678,14.059 Q20.071,13.929 20.452,14.119 L22.452,15.119 Q22.69,15.238 22.851,15.459 Q23.012,15.679 23.03,15.953 Q23.048,16.226 22.923,16.47 Q22.798,16.714 22.572,16.863 Q22.345,17.012 22.072,17.024 Q21.798,17.036 21.548,16.905 L19.548,15.905 Q19.179,15.726 19.048,15.333 Q18.917,14.94 19.107,14.56 Z' }]] },
    spInfoAlt: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M11,6v2h2L13,6h-2zM11,10v8h2v-8h-2z', }], ['path', { d: 'M12,21a9,9 0,1 1,0 -18,9 9,0 0,1 0,18zM1,12c0,6.075 4.925,11 11,11s11,-4.925 11,-11S18.075,1 12,1 1,5.925 1,12z' }]] },
    spExtLink: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M3,5a1,1 0,0 1,1 -1h8v2H5v14h13v-8h2v9a1,1 0,0 1,-1 1H4a1,1 0,0 1,-1 -1V5z' }], ['path', { d: 'M22,2v5.95a1,1 0,1 1,-2 0V5.414l-5.293,5.293a1,1 0,0 1,-1.414 -1.414L18.586,4H16.05a1,1 0,0 1,0 -2H22z' }]] },
    spJam: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M10.748,13.852L11.475,13.432C11.145,12.825 10.958,12.188 10.913,11.512C10.882,10.958 10.958,10.32 11.108,9.87C11.28,9.338 11.557,8.858 11.948,8.43C12.015,8.363 12.09,8.31 12.158,8.243C12.158,7.928 12.105,7.62 12.052,7.455C11.962,7.178 11.813,6.915 11.61,6.698C11.408,6.48 11.167,6.3 10.89,6.188C10.62,6.068 10.328,6.008 10.028,6.008C9.727,6.008 9.435,6.068 9.165,6.188C8.895,6.308 8.648,6.48 8.445,6.698C8.25,6.915 8.1,7.178 8.002,7.455C7.935,7.643 7.875,8.033 7.898,8.4C7.935,9.06 8.212,9.615 8.618,10.095L8.903,10.432C8.962,10.5 9,10.583 9.023,10.665C9.045,10.748 9.052,10.837 9.03,10.927C9.015,11.017 8.977,11.1 8.932,11.167C8.887,11.235 8.813,11.302 8.738,11.347L6.795,12.472C6.548,12.615 6.345,12.818 6.202,13.065C6.06,13.313 5.985,13.59 5.985,13.875V14.528H9.9C10.14,14.257 10.425,14.025 10.74,13.845L10.748,13.852Z' }], ['path', { d: 'M10.875,17.535V16.882C10.875,16.597 10.95,16.32 11.092,16.073C11.235,15.825 11.438,15.623 11.685,15.48L13.627,14.355C13.703,14.31 13.77,14.25 13.823,14.175C13.875,14.1 13.905,14.017 13.92,13.935C13.935,13.845 13.935,13.755 13.913,13.672C13.89,13.59 13.845,13.507 13.792,13.44L13.507,13.102C13.102,12.623 12.825,12.068 12.788,11.408C12.765,11.04 12.833,10.65 12.892,10.462C12.983,10.185 13.132,9.923 13.335,9.705C13.538,9.488 13.778,9.308 14.055,9.195C14.325,9.075 14.618,9.015 14.917,9.015C15.217,9.015 15.51,9.075 15.78,9.195C16.05,9.315 16.298,9.488 16.5,9.705C16.695,9.923 16.845,10.185 16.942,10.462C17.01,10.65 17.07,11.04 17.048,11.408C17.01,12.068 16.733,12.623 16.327,13.102L16.042,13.44C15.983,13.507 15.945,13.59 15.922,13.672C15.9,13.755 15.892,13.845 15.915,13.935C15.93,14.025 15.967,14.108 16.013,14.175C16.065,14.25 16.132,14.31 16.208,14.355L18.15,15.48C18.397,15.623 18.6,15.825 18.743,16.073C18.885,16.32 18.96,16.597 18.96,16.882V17.535H10.875Z' }], ['path', { d: 'M13.545,2.07C13.683,1.535 14.229,1.213 14.763,1.352C18.593,2.342 21.606,5.341 22.625,9.155C22.768,9.688 22.451,10.237 21.918,10.379C21.384,10.522 20.836,10.205 20.693,9.671C19.86,6.552 17.392,4.097 14.262,3.288C13.728,3.15 13.406,2.604 13.545,2.07Z' }], ['path', { d: 'M2.082,13.62C2.615,13.478 3.163,13.795 3.306,14.328C4.14,17.448 6.607,19.902 9.737,20.712C10.271,20.85 10.593,21.396 10.455,21.93C10.316,22.465 9.771,22.786 9.236,22.648C5.406,21.657 2.393,18.659 1.374,14.845C1.231,14.311 1.548,13.763 2.082,13.62Z' }]] },
    spRadio: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M8.75,6.37A6.497,6.497 0,0 0,5.5 12a6.497,6.497 0,0 0,3.25 5.63l1,-1.732A4.498,4.498 0,0 1,7.5 12a4.5,4.5 0,0 1,2.25 -3.898l-1,-1.732zM14.25,8.102 L15.25,6.37A6.497,6.497 0,0 1,18.5 12a6.497,6.497 0,0 1,-3.25 5.63l-1,-1.732A4.498,4.498 0,0 0,16.5 12a4.5,4.5 0,0 0,-2.25 -3.898zM12,10a2,2 0,1 0,0 4,2 2,0 0,0 0,-4z' }], ['path', { d: 'M6.499,2.472A10.996,10.996 0,0 0,1 12c0,4.071 2.212,7.626 5.499,9.528l1,-1.732A8.997,8.997 0,0 1,3 12c0,-3.33 1.81,-6.24 4.5,-7.795L6.498,2.472zM16.501,4.204 L17.501,2.472A10.996,10.996 0,0 1,23 12c0,4.071 -2.212,7.626 -5.499,9.528l-1,-1.732A8.996,8.996 0,0 0,21 12c0,-3.33 -1.81,-6.24 -4.5,-7.796z' }]] },
    spBan: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12,1C5.925,1 1,5.925 1,12s4.925,11 11,11 11,-4.925 11,-11S18.075,1 12,1zM6.382,4.968a9,9 0,0 1,12.65 12.65L6.382,4.968zM4.968,6.382l12.65,12.65a9,9 0,0 1,-12.65 -12.65z' }]] },
    spMoonOff: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M22.23,1.412a1,1 0,0 0,-1.413 0l-9.235,9.235a8.735,8.735 0,0 1,-1.132 -4.302,8.695 8.695,0 0,1 0.855,-3.776 1,1 0,0 0,-1.14 -1.403C5.48,2.318 2.002,6.547 2.002,11.59c0,2.43 0.807,4.67 2.167,6.47L1.81,20.418a1,1 0,1 0,1.414 1.414L22.232,2.826a1,1 0,0 0,0 -1.414ZM10.125,12.105l-4.519,4.518A8.734,8.734 0,0 1,8.75 3.816c-0.196,0.811 -0.3,1.66 -0.3,2.53 0,2.118 0.614,4.094 1.674,5.758ZM13.09,15.183 L14.533,13.74a8.735,8.735 0,0 0,6.746 1.087,1 1,0 0,1 1.14,1.404 10.736,10.736 0,0 1,-9.683 6.094c-1.951,0 -3.78,-0.52 -5.357,-1.43l1.482,-1.483 0.136,0.066a8.736,8.736 0,0 0,10.54 -2.404,10.685 10.685,0 0,1 -6.447,-1.891Z' }]] },
    spSongCredits: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M22,11.667L22,2h-2v6.667h-1a3,3 0,1 0,3 3zM19,10.667h1v1a1,1 0,1 1,-1 -1zM13,14.667L13,6h-2v5.667h-1a3,3 0,1 0,3 3zM10,13.667h1v1a1,1 0,1 1,-1 -1zM22,22L2,22v-2h20v2zM2,16h2v-2L2,14v2zM8,10L2,10L2,8h6v2zM2,4h15L17,2L2,2v2z' }]] },
    spPreview: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M6.703,7.382A6.073,6.073 0,0 0,6.113 10c0,3.292 2.614,6 5.887,6 3.273,0 5.886,-2.708 5.886,-6 0,-0.936 -0.211,-1.825 -0.589,-2.618 0.573,0.341 1.115,0.744 1.634,1.204 0.674,0.596 1.77,1.793 2.683,3.414 -0.913,1.62 -2.01,2.818 -2.683,3.414C17.037,17.093 14.833,18 12,18s-5.037,-0.907 -6.931,-2.586c-0.674,-0.596 -1.77,-1.793 -2.683,-3.414 0.913,-1.62 2.01,-2.818 2.683,-3.414 0.519,-0.46 1.061,-0.863 1.634,-1.204zM12,4C8.671,4 5.996,5.091 3.742,7.089c-0.896,0.794 -2.3,2.353 -3.381,4.453L0.125,12l0.236,0.458c1.082,2.1 2.485,3.659 3.381,4.453C5.996,18.908 8.672,20 12,20c3.329,0 6.004,-1.091 8.258,-3.089 0.896,-0.794 2.3,-2.353 3.38,-4.453l0.237,-0.458 -0.236,-0.458c-1.082,-2.1 -2.485,-3.659 -3.381,-4.453C18.004,5.09 15.328,4 12,4zM12,6c2.125,0 3.886,1.77 3.886,4S14.125,14 12,14s-3.886,-1.77 -3.886,-4S9.875,6 12,6z' }]] },
    spCopyAlt: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M8,2a2,2 0,0 1,2 -2h11a2,2 0,0 1,2 2v13a2,2 0,0 1,-2 2h-3v-2h3V2H10v1H8V2z' }], ['path', { d: 'M3,5a2,2 0,0 0,-2 2v13a2,2 0,0 0,2 2h11a2,2 0,0 0,2 -2L16,7a2,2 0,0 0,-2 -2L3,5zM3,7h11v13L3,20L3,7z' }]] },
    spWhatsApp: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M2.485,12.087a9.35,9.35 0,0 0,1.363 4.922l-1.714,5.129 5.272,-1.691a9.362,9.362 0,0 0,4.605 1.189c1.295,0 2.53,-0.253 3.704,-0.76a9.6,9.6 0,0 0,3.039 -2.034,9.5 9.5,0 0,0 2.03,-3.044 9.37,9.37 0,0 0,0.754 -3.711c0,-1.295 -0.25,-2.531 -0.753,-3.71a9.607,9.607 0,0 0,-2.03 -3.05,9.502 9.502,0 0,0 -3.038,-2.035 9.331,9.331 0,0 0,-3.706 -0.753,9.33 9.33,0 0,0 -3.706,0.753 9.502,9.502 0,0 0,-3.038 2.035,9.608 9.608,0 0,0 -2.03,3.05 9.367,9.367 0,0 0,-0.753 3.71h0.001zM7.645,18.722 L4.601,19.693 5.594,16.746a7.755,7.755 0,0 1,-1.517 -4.66,7.81 7.81,0 0,1 0.627,-3.088 7.976,7.976 0,0 1,1.692 -2.537,8.032 8.032,0 0,1 2.532,-1.696 7.706,7.706 0,0 1,3.083 -0.633c1.077,0 2.105,0.211 3.083,0.633A7.97,7.97 0,0 1,17.62 6.46a7.991,7.991 0,0 1,1.685 2.537c0.42,0.983 0.629,2.012 0.629,3.089a7.76,7.76 0,0 1,-0.629 3.084,7.99 7.99,0 0,1 -1.685,2.53 7.956,7.956 0,0 1,-2.526 1.698,7.705 7.705,0 0,1 -3.083,0.632 7.772,7.772 0,0 1,-4.366 -1.309z' }]] },
    spInstagram: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M12,3.803c2.67,0 2.986,0.01 4.041,0.059 0.975,0.044 1.504,0.207 1.857,0.344 0.435,0.16 0.828,0.416 1.151,0.748 0.332,0.323 0.588,0.716 0.748,1.151 0.137,0.353 0.3,0.882 0.345,1.857 0.047,1.055 0.058,1.37 0.058,4.041 0,2.67 -0.01,2.986 -0.058,4.041 -0.045,0.975 -0.208,1.505 -0.345,1.857A3.315,3.315 0,0 1,17.9 19.8c-0.352,0.137 -0.882,0.3 -1.856,0.344 -1.055,0.048 -1.371,0.058 -4.041,0.058 -2.67,0 -2.987,-0.01 -4.041,-0.058 -0.975,-0.044 -1.505,-0.207 -1.857,-0.344a3.096,3.096 0,0 1,-1.151 -0.748,3.096 3.096,0 0,1 -0.749,-1.151c-0.137,-0.353 -0.3,-0.883 -0.344,-1.857 -0.048,-1.055 -0.058,-1.371 -0.058,-4.041 0,-2.67 0.01,-2.987 0.058,-4.041 0.045,-0.975 0.207,-1.505 0.344,-1.857a3.08,3.08 0,0 1,0.749 -1.151,3.096 3.096,0 0,1 1.15,-0.749c0.353,-0.137 0.883,-0.3 1.858,-0.344 1.054,-0.048 1.37,-0.058 4.04,-0.058H12zM12.002,2c-2.716,0 -3.057,0.012 -4.124,0.06 -1.066,0.05 -1.793,0.22 -2.428,0.466A4.91,4.91 0,0 0,3.678 3.68a4.91,4.91 0,0 0,-1.153 1.772c-0.247,0.635 -0.416,1.363 -0.465,2.427C2.012,8.943 2,9.286 2,12.002c0,2.715 0.012,3.056 0.06,4.123 0.05,1.066 0.218,1.791 0.465,2.426a4.909,4.909 0,0 0,1.153 1.772c0.5,0.508 1.105,0.902 1.772,1.153 0.635,0.248 1.363,0.417 2.428,0.465 1.064,0.049 1.407,0.06 4.123,0.06s3.056,-0.01 4.123,-0.06c1.067,-0.049 1.79,-0.217 2.426,-0.465a5.111,5.111 0,0 0,2.925 -2.925c0.247,-0.635 0.416,-1.363 0.465,-2.427 0.048,-1.064 0.06,-1.407 0.06,-4.123s-0.012,-3.057 -0.06,-4.123c-0.05,-1.067 -0.218,-1.791 -0.465,-2.426a4.902,4.902 0,0 0,-1.153 -1.771,4.91 4.91 0,0 0,-1.772,-1.155c-0.635,-0.247 -1.363,-0.416 -2.428,-0.464 -1.064,-0.048 -1.406,-0.06 -4.122,-0.06L12.002,2z' }], ['path', { d: 'M12,6.867a5.135,5.135 0,1 0,0 10.27,5.135 5.135,0 0,0 0,-10.27zM12,15.337a3.334,3.334 0,1 1,0 -6.67,3.334 3.334,0 0,1 0,6.67zM17.338,7.864a1.2,1.2 0,1 0,0 -2.4,1.2 1.2,0 0,0 0,2.4z' }]] },
    spTiktok: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M17,2a4.313,4.313 0,0 0,4.313 4.313v2a6.296,6.296 0,0 1,-4.688 -2.085v8.864c-0.008,2.092 -0.671,3.85 -1.82,5.098 -1.159,1.257 -2.758,1.935 -4.492,1.935a6.312,6.312 0,1 1,0 -12.625v2a4.313,4.313 0,0 0,0 8.625c1.199,0 2.256,-0.46 3.02,-1.29 0.767,-0.832 1.292,-2.096 1.292,-3.781V2H17z' }]] },
    spTwitterX: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M13.676,10.622 L20.233,3h-1.554l-5.694,6.618L8.438,3L3.193,3l6.877,10.007L3.193,21h1.554l6.013,-6.989L15.562,21h5.245l-7.132,-10.378ZM11.547,13.096 L10.851,12.099 5.307,4.169h2.387l4.474,6.4 0.696,0.996 5.815,8.319h-2.386l-4.746,-6.788Z' }]] },
    spFacebook: { fill: true, vb: '0 0 24 24', elems: [['path', { d: 'M22,12c0,-5.523 -4.477,-10 -10,-10S2,6.477 2,12c0,4.991 3.657,9.128 8.438,9.878v-6.987h-2.54V12h2.54V9.797c0,-2.506 1.492,-3.89 3.777,-3.89 1.093,0 2.238,0.195 2.238,0.195v2.46h-1.26c-1.243,0 -1.63,0.771 -1.63,1.563V12h2.773l-0.443,2.89h-2.33v6.988C18.343,21.128 22,16.991 22,12z' }]] },
    playNext: { fill: false, elems: [['path', { d: 'M4.5 5.5l7.5 4.7-7.5 4.7z', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M14 7.5h6.5M14 12h6.5M4.5 18.5h16', 'stroke-width': '2' }], ['path', { d: 'M17.5 4.8L20.5 7.5l-3 2.7', 'stroke-width': '1.9' }]] },
    speedGauge: { fill: false, elems: [['path', { d: 'M4.2 17a9 9 0 1 1 15.6 0', 'stroke-width': '2' }], ['circle', { cx: '12', cy: '14.5', r: '1.7', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M12 14.5l4.2-4.6M6.5 12.5h1.5M16 12.5h1.5M12 7v1.5', 'stroke-width': '2' }]] },
    abLoop: { fill: false, elems: [['path', { d: 'M4.5 9.5A5.5 5.5 0 0 1 10 4h8.5M16 1.8L18.8 4 16 6.2M19.5 14.5A5.5 5.5 0 0 1 14 20H5.5M8 17.8L5.2 20 8 22.2', 'stroke-width': '1.95' }], ['circle', { cx: '8.5', cy: '12', r: '1.6', fill: 'currentColor', stroke: 'none' }], ['circle', { cx: '15.5', cy: '12', r: '1.6', fill: 'currentColor', stroke: 'none' }]] },
    spatial3d: { fill: false, elems: [['circle', { cx: '12', cy: '12', r: '2.2', fill: 'currentColor', stroke: 'none' }], ['ellipse', { cx: '12', cy: '12', rx: '9.2', ry: '4.4', 'stroke-width': '1.75' }], ['ellipse', { cx: '12', cy: '12', rx: '4.4', ry: '9.2', 'stroke-width': '1.75' }]] },
    quoteCard: { fill: false, elems: [['rect', { x: '4', y: '3.5', width: '16', height: '17', rx: '3.2', 'stroke-width': '1.9' }], ['path', { d: 'M8 9.2h8M8 13h6M8 16.6h4', 'stroke-width': '1.9' }], ['circle', { cx: '16.5', cy: '16.2', r: '1.4', fill: 'currentColor', stroke: 'none' }]] },
    statsBars: { fill: false, elems: [['rect', { x: '4', y: '13', width: '3.6', height: '7', rx: '1.1', 'stroke-width': '1.85' }], ['rect', { x: '10.2', y: '8.5', width: '3.6', height: '11.5', rx: '1.1', 'stroke-width': '1.85' }], ['rect', { x: '16.4', y: '4.5', width: '3.6', height: '15.5', rx: '1.1', 'stroke-width': '1.85' }]] },
  };

  function buildSvgChild(spec) {
    const [tag, attrs, kids] = spec;
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (Array.isArray(kids)) {
      for (const c of kids) node.appendChild(buildSvgChild(c));
    }
    return node;
  }

  function svgIc(name, extraClass = '') {
    const spec = ICON_SPECS[name] || ICON_SPECS.note;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', spec.vb || '0 0 24 24');
    svg.setAttribute('width', '24');
    svg.setAttribute('height', '24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', extraClass ? `ic ${extraClass}` : 'ic');
    if (spec.evenodd) {
      svg.setAttribute('fill-rule', 'evenodd');
      svg.setAttribute('clip-rule', 'evenodd');
    }
    if (spec.fill) {
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('stroke', 'none');
    } else {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.9');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
    }
    for (const elem of spec.elems) {
      svg.appendChild(buildSvgChild(elem));
    }
    return svg;
  }

  function svgIcSize(name, px, extraClass = '') {
    const s = svgIc(name, extraClass);
    if (px) {
      s.setAttribute('width', String(px));
      s.setAttribute('height', String(px));
      s.style.width = `${px}px`;
      s.style.height = `${px}px`;
    }
    return s;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null) continue;
        if (k === 'text') node.textContent = String(v);
        else if (k === 'className') node.className = String(v);
        else if (k === 'value') node.value = String(v);
        else if (k === 'style' && typeof v === 'string') node.setAttribute('style', v);
        else if (k === 'disabled' || k === 'checked' || k === 'selected' || k === 'hidden') {
          node[k] = Boolean(v);
        } else if (typeof v === 'boolean') {
          if (v) node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (attrs && tag === 'input' && attrs.type === 'range') {
      const updPct = () => {
        const mn = Number(node.min || 0);
        const mx = Number(node.max || 100);
        const v = Number(node.value || 0);
        const pct = mx > mn ? Math.max(0, Math.min(100, ((v - mn) / (mx - mn)) * 100)) : 0;
        node.style.setProperty('--pct', `${pct.toFixed(1)}%`);
      };
      updPct();
      node.addEventListener('input', updPct, { passive: true });
    }
    if (Array.isArray(children)) {
      for (const ch of children) {
        if (ch !== null && ch !== undefined && ch !== false) {
          node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
        }
      }
    }
    return node;
  }

  function clearEl(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function haptic(kind = 'light') {
    try {
      if (typeof PR !== 'undefined' && PR && PR.haptics === false) return;
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.haptic === 'function') {
        pageWin.AndroidMedia.haptic(kind);
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  const fmt = (s) => (isFinite(s) && s >= 0 ? (s / 60 | 0) + ':' + String((s % 60 | 0)).padStart(2, '0') : '0:00');
  const hue = (s) => {
    let h = 0;
    const str = String(s || 'Spotify');
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
    return h;
  };
  const toSec = (s) => {
    if (!s) return 0;
    const p = String(s).trim().split(':').map(Number);
    if (p.some(isNaN)) return 0;
    return p.length === 2 ? p[0] * 60 + p[1] : p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : 0;
  };

  /* ================== UNIFIED MOTION ENGINE (6 SPRING / MORPH ANIMATIONS) ================== */
  let _lastTriggerRect = null;
  let _motionEngineBound = false;

  // ================== MULTI-LANGUAGE (i18n — 20 Languages) ==================
  const APP_LANGS = [
    { code: 'en', label: 'English', dir: 'ltr' },
    { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
    { code: 'es', label: 'Español', dir: 'ltr' },
    { code: 'fr', label: 'Français', dir: 'ltr' },
    { code: 'de', label: 'Deutsch', dir: 'ltr' },
    { code: 'ja', label: '日本語', dir: 'ltr' },
    { code: 'pt', label: 'Português', dir: 'ltr' },
    { code: 'ar', label: 'العربية', dir: 'rtl' },
    { code: 'ko', label: '한국어', dir: 'ltr' },
    { code: 'zh', label: '中文', dir: 'ltr' },
    { code: 'ru', label: 'Русский', dir: 'ltr' },
    { code: 'it', label: 'Italiano', dir: 'ltr' },
    { code: 'tr', label: 'Türkçe', dir: 'ltr' },
    { code: 'id', label: 'Bahasa Indonesia', dir: 'ltr' },
    { code: 'bn', label: 'বাংলা', dir: 'ltr' },
    { code: 'pa', label: 'ਪੰਜਾਬੀ', dir: 'ltr' },
    { code: 'ta', label: 'தமிழ்', dir: 'ltr' },
    { code: 'te', label: 'తెలుగు', dir: 'ltr' },
    { code: 'mr', label: 'मराठी', dir: 'ltr' },
    { code: 'ur', label: 'اردو', dir: 'rtl' },
  ];
  const I18N_DICT = {
    en: {
      home: 'Home', explore: 'Explore', radio: 'Radio', library: 'Library', search: 'Search', settings: 'Settings',
      searchPh: 'Search songs, artists, albums, or playlists',
      all: 'All', songs: 'Songs', artists: 'Artists', albums: 'Albums', playlists: 'Playlists',
      appearance: 'Appearance', widgets: 'Home Screen Widgets', audio: 'Audio',
      lockScreen: 'Lock Screen', homeNav: 'Home & Navigation', performance: 'Performance',
      localMusic: 'Local Music', storage: 'Storage', backupRestore: 'Backup & Restore',
      miscellaneous: 'Miscellaneous', account: 'Account', languageUpdates: 'Language & Updates',
      nowPlaying: 'Now Playing', fontSize: 'Font Size', appFont: 'App Font',
      appFontSub: 'Typeface for menus and player', appPlayerStyle: 'App Player Style',
      importFont: 'Import Custom Font', removeFont: 'Remove Custom Font',
      hideLyrPrev: 'Hide Lyrics Preview', blurUnfocused: 'Blur Unfocused Lyrics',
      signIn: 'Sign in', manageAccount: 'Manage account', on: 'on', off: 'off',
      widgetsSub: 'Customize home screen widgets', backupSub: 'Local storage & Google Drive',
      miscSub: 'Haptics, Bluetooth, diagnostics', quality: 'Quality', equalizer: 'Equalizer & AutoEQ',
      playbackMix: 'Playback & AutoMix',
      lyricsStats: 'Lyrics & Stats', accountCache: 'Account & Cache', language: 'Language',
      noShuffle: 'No Shuffle', playlistShuffle: 'Playlist Shuffle',
      queue: 'Queue', upNext: 'Up Next', lyrics: 'Lyrics', play: 'Play', pause: 'Pause',
      clearQueue: 'Clear Up Next', close: 'Close',
      recentPlays: 'Recent Plays', likedSongs: 'Liked Songs',
      animMode: 'Animations', animAll: 'All', animMin: 'Minimum', animNone: 'None',
      cacheWarming: 'Queue Pre-Cache', checkUpdates: 'Check for Updates', autoUpdates: 'Auto-Check for Updates',
      lyricsOffset: 'Lyrics Sync Offset',
    },
    hi: {
      home: 'होम', explore: 'एक्सप्लोर', radio: 'रेडियो', library: 'लाइब्रेरी', search: 'खोजें', settings: 'सेटिंग्स',
      searchPh: 'गाने, कलाकार, एल्बम या प्लेलिस्ट खोजें',
      all: 'सभी', songs: 'गाने', artists: 'कलाकार', albums: 'एल्बम', playlists: 'प्लेलिस्ट',
      appearance: 'दिखावट', widgets: 'होम स्क्रीन विजेट', audio: 'ऑडियो',
      lockScreen: 'लॉक स्क्रीन', homeNav: 'होम और नेविगेशन', performance: 'परफ़ॉर्मेंस',
      localMusic: 'लोकल म्यूज़िक', storage: 'स्टोरेज', backupRestore: 'बैकअप और रीस्टोर',
      miscellaneous: 'अन्य सेटिंग्स', account: 'अकाउंट', languageUpdates: 'भाषा और अपडेट',
      nowPlaying: 'अभी चल रहा है', fontSize: 'फ़ॉन्ट आकार', appFont: 'ऐप फ़ॉन्ट',
      importFont: 'कस्टम फ़ॉन्ट जोड़ें', removeFont: 'कस्टम फ़ॉन्ट हटाएँ',
      hideLyrPrev: 'लिरिक्स प्रीव्यू छुपाएँ', blurUnfocused: 'बाकी लिरिक्स धुंधले करें',
      signIn: 'साइन इन', on: 'चालू', off: 'बंद',
      lyricsStats: 'लिरिक्स और आँकड़े', accountCache: 'अकाउंट और कैश', language: 'भाषा',
      noShuffle: 'शफ़ल बंद', playlistShuffle: 'प्लेलिस्ट शफ़ल',
      queue: 'कतार', upNext: 'आगे आने वाले', lyrics: 'लिरिक्स', play: 'चलाएँ', pause: 'रोकें',
      clearQueue: 'कतार साफ़ करें', close: 'बंद करें',
      recentPlays: 'हाल में सुने गए', likedSongs: 'पसंदीदा गाने',
      animMode: 'एनीमेशन', animAll: 'सभी', animMin: 'कम', animNone: 'बंद',
      cacheWarming: 'कतार प्री-कैश', checkUpdates: 'अपडेट जाँचें', autoUpdates: 'ऑटो अपडेट जाँच',
      lyricsOffset: 'लिरिक्स सिंक ऑफ़सेट',
    },
    es: {
      home: 'Inicio', explore: 'Explorar', radio: 'Radio', library: 'Biblioteca', search: 'Buscar', settings: 'Ajustes',
      searchPh: 'Busca canciones, artistas, álbumes o playlists',
      all: 'Todo', songs: 'Canciones', artists: 'Artistas', albums: 'Álbumes', playlists: 'Playlists',
      appearance: 'Apariencia', widgets: 'Widgets de inicio', audio: 'Audio',
      lockScreen: 'Pantalla de bloqueo', homeNav: 'Inicio y navegación', performance: 'Rendimiento',
      localMusic: 'Música local', storage: 'Almacenamiento', backupRestore: 'Copia y restauración',
      miscellaneous: 'Varios', account: 'Cuenta', languageUpdates: 'Idioma y actualizaciones',
      nowPlaying: 'Reproduciendo', fontSize: 'Tamaño de fuente', appFont: 'Fuente',
      importFont: 'Importar fuente', removeFont: 'Quitar fuente',
      hideLyrPrev: 'Ocultar vista previa de letra', blurUnfocused: 'Desenfocar letras inactivas',
      signIn: 'Iniciar sesión', on: 'activado', off: 'desactivado',
      lyricsStats: 'Letras y estadísticas', accountCache: 'Cuenta y caché', language: 'Idioma',
      noShuffle: 'Sin aleatorio', playlistShuffle: 'Aleatorio',
      queue: 'Cola', upNext: 'A continuación', lyrics: 'Letras', play: 'Reproducir', pause: 'Pausar',
      clearQueue: 'Vaciar cola', close: 'Cerrar',
      recentPlays: 'Recientes', likedSongs: 'Me gusta',
      animMode: 'Animaciones', animAll: 'Todas', animMin: 'Mínimas', animNone: 'Ninguna',
      cacheWarming: 'Precaché de cola', checkUpdates: 'Buscar actualizaciones', autoUpdates: 'Actualizaciones automáticas',
      lyricsOffset: 'Ajuste de sincronización de letras',
    },
    fr: {
      home: 'Accueil', explore: 'Explorer', radio: 'Radio', library: 'Bibliothèque', search: 'Rechercher', settings: 'Paramètres',
      searchPh: 'Rechercher des titres, artistes, albums ou playlists',
      all: 'Tout', songs: 'Titres', artists: 'Artistes', albums: 'Albums', playlists: 'Playlists',
      appearance: 'Apparence', widgets: 'Widgets d’accueil', audio: 'Audio',
      lockScreen: 'Écran verrouillé', homeNav: 'Accueil et navigation', performance: 'Performances',
      localMusic: 'Musique locale', storage: 'Stockage', backupRestore: 'Sauvegarde',
      miscellaneous: 'Divers', account: 'Compte', languageUpdates: 'Langue et mises à jour',
      nowPlaying: 'En cours', fontSize: 'Taille de police', appFont: 'Police',
      importFont: 'Importer une police', removeFont: 'Supprimer la police',
      hideLyrPrev: 'Masquer l’aperçu des paroles', blurUnfocused: 'Flouter les paroles inactives',
      signIn: 'Connexion', on: 'activé', off: 'désactivé',
      lyricsStats: 'Paroles et stats', accountCache: 'Compte et cache', language: 'Langue',
      noShuffle: 'Lecture normale', playlistShuffle: 'Aléatoire',
      queue: 'File d’attente', upNext: 'À suivre', lyrics: 'Paroles', play: 'Lire', pause: 'Pause',
      clearQueue: 'Vider la file', close: 'Fermer',
      recentPlays: 'Récents', likedSongs: 'Titres likés',
      animMode: 'Animations', animAll: 'Toutes', animMin: 'Minimales', animNone: 'Aucune',
      cacheWarming: 'Pré-cache file', checkUpdates: 'Rechercher des mises à jour', autoUpdates: 'Vérification auto des mises à jour',
      lyricsOffset: 'Décalage synchro paroles',
    },
    de: {
      home: 'Start', explore: 'Entdecken', radio: 'Radio', library: 'Bibliothek', search: 'Suche', settings: 'Einstellungen',
      searchPh: 'Songs, Künstler, Alben oder Playlists suchen',
      all: 'Alle', songs: 'Songs', artists: 'Künstler', albums: 'Alben', playlists: 'Playlists',
      appearance: 'Darstellung & Start', widgets: 'Startbildschirm-Widgets', audio: 'Audio',
      lyricsStats: 'Songtexte & Statistik', accountCache: 'Konto & Cache', language: 'Sprache',
      noShuffle: 'Ohne Zufall', playlistShuffle: 'Zufallswiedergabe',
      queue: 'Warteschlange', upNext: 'Als Nächstes', lyrics: 'Songtexte', play: 'Abspielen', pause: 'Pause',
      clearQueue: 'Warteschlange leeren', close: 'Schließen',
      recentPlays: 'Zuletzt gehört', likedSongs: 'Lieblingssongs',
      animMode: 'Animationen', animAll: 'Alle', animMin: 'Minimal', animNone: 'Aus',
      cacheWarming: 'Warteschlangen-Cache', checkUpdates: 'Nach Updates suchen', autoUpdates: 'Automatisch nach Updates suchen',
      lyricsOffset: 'Songtext-Synchronisation',
    },
    ja: {
      home: 'ホーム', explore: '見つける', radio: 'ラジオ', library: 'ライブラリ', search: '検索', settings: '設定',
      searchPh: '曲、アーティスト、アルバム、プレイリストを検索',
      all: 'すべて', songs: '曲', artists: 'アーティスト', albums: 'アルバム', playlists: 'プレイリスト',
      appearance: '外観とホーム', widgets: 'ホーム画面ウィジェット', audio: 'オーディオ',
      lyricsStats: '歌詞と統計', accountCache: 'アカウントとキャッシュ', language: '言語',
      noShuffle: 'シャッフルなし', playlistShuffle: 'シャッフル再生',
      queue: 'キュー', upNext: '次に再生', lyrics: '歌詞', play: '再生', pause: '一時停止',
      clearQueue: 'キューをクリア', close: '閉じる',
      recentPlays: '最近の再生', likedSongs: 'お気に入り',
      animMode: 'アニメーション', animAll: 'すべて', animMin: '最小', animNone: 'オフ',
      cacheWarming: 'キュー事前キャッシュ', checkUpdates: 'アップデートを確認', autoUpdates: '自動アップデート確認',
      lyricsOffset: '歌詞タイミング調整',
    },
    pt: {
      home: 'Início', explore: 'Explorar', radio: 'Rádio', library: 'Biblioteca', search: 'Buscar', settings: 'Ajustes',
      searchPh: 'Buscar músicas, artistas, álbuns ou playlists',
      all: 'Tudo', songs: 'Músicas', artists: 'Artistas', albums: 'Álbuns', playlists: 'Playlists',
      appearance: 'Aparência e Início', widgets: 'Widgets da tela inicial', audio: 'Áudio',
      lyricsStats: 'Letras e estatísticas', accountCache: 'Conta e cache', language: 'Idioma',
      noShuffle: 'Sem aleatório', playlistShuffle: 'Aleatório',
      queue: 'Fila', upNext: 'A seguir', lyrics: 'Letras', play: 'Tocar', pause: 'Pausar',
      clearQueue: 'Limpar fila', close: 'Fechar',
      recentPlays: 'Recentes', likedSongs: 'Curtidas',
      animMode: 'Animações', animAll: 'Todas', animMin: 'Mínimas', animNone: 'Nenhuma',
      cacheWarming: 'Pré-cache da fila', checkUpdates: 'Verificar atualizações', autoUpdates: 'Verificação automática',
      lyricsOffset: 'Ajuste de sincronia da letra',
    },
    ar: {
      home: 'الرئيسية', explore: 'استكشاف', radio: 'راديو', library: 'المكتبة', search: 'بحث', settings: 'الإعدادات',
      searchPh: 'ابحث عن أغنية أو فنان أو ألبوم أو قائمة',
      all: 'الكل', songs: 'الأغاني', artists: 'الفنانون', albums: 'الألبومات', playlists: 'القوائم',
      appearance: 'المظهر', widgets: 'أدوات الشاشة الرئيسية', audio: 'الصوت',
      lockScreen: 'شاشة القفل', homeNav: 'الرئيسية والتنقل', performance: 'الأداء',
      localMusic: 'الموسيقى المحلية', storage: 'التخزين', backupRestore: 'النسخ الاحتياطي',
      miscellaneous: 'متنوع', account: 'الحساب', languageUpdates: 'اللغة والتحديثات',
      nowPlaying: 'قيد التشغيل', fontSize: 'حجم الخط', appFont: 'الخط',
      importFont: 'استيراد خط', removeFont: 'إزالة الخط',
      hideLyrPrev: 'إخفاء معاينة الكلمات', blurUnfocused: 'طمس الكلمات غير النشطة',
      signIn: 'تسجيل الدخول', on: 'مفعل', off: 'متوقف',
      lyricsStats: 'الكلمات والإحصائيات', accountCache: 'الحساب والتخزين', language: 'اللغة',
      noShuffle: 'بدون عشوائي', playlistShuffle: 'تشغيل عشوائي',
      queue: 'قائمة الانتظار', upNext: 'التالي', lyrics: 'الكلمات', play: 'تشغيل', pause: 'إيقاف مؤقت',
      clearQueue: 'مسح القائمة', close: 'إغلاق',
      recentPlays: 'المستمع إليها مؤخراً', likedSongs: 'الأغاني المفضلة',
      animMode: 'الحركات', animAll: 'الكل', animMin: 'الحد الأدنى', animNone: 'بدون',
      cacheWarming: 'التخزين المسبق للقائمة', checkUpdates: 'التحقق من التحديثات', autoUpdates: 'فحص التحديثات تلقائياً',
      lyricsOffset: 'ضبط تزامن الكلمات',
    },
    ko: { home: '홈', explore: '탐색', radio: '라디오', library: '라이브러리', search: '검색', settings: '설정', searchPh: '노래, 아티스트, 앨범, 플레이리스트 검색', all: '전체', songs: '노래', artists: '아티스트', albums: '앨범', playlists: '플레이리스트', appearance: '외관 및 홈', widgets: '홈 화면 위젯', audio: '오디오', lyricsStats: '가사 및 통계', accountCache: '계정 및 캐시', language: '언어', checkUpdates: '업데이트 확인', autoUpdates: '자동 업데이트 확인', lyricsOffset: '가사 싱크 오프셋' },
    zh: { home: '主页', explore: '发现', radio: '电台', library: '音乐库', search: '搜索', settings: '设置', searchPh: '搜索歌曲、艺人、专辑或歌单', all: '全部', songs: '歌曲', artists: '艺人', albums: '专辑', playlists: '歌单', appearance: '外观', lockScreen: '锁屏', homeNav: '主页与导航', performance: '性能', localMusic: '本地音乐', storage: '存储', backupRestore: '备份与恢复', miscellaneous: '其他', account: '账户', languageUpdates: '语言与更新', nowPlaying: '正在播放', fontSize: '字体大小', appFont: '字体', importFont: '导入字体', removeFont: '移除字体', signIn: '登录', on: '开', off: '关', widgets: '主屏小组件', audio: '音频', lyricsStats: '歌词与统计', accountCache: '账户与缓存', language: '语言', checkUpdates: '检查更新', autoUpdates: '自动检查更新', lyricsOffset: '歌词同步偏移' },
    ru: { home: 'Главная', explore: 'Обзор', radio: 'Радио', library: 'Медиатека', search: 'Поиск', settings: 'Настройки', searchPh: 'Поиск треков, исполнителей, альбомов и плейлистов', all: 'Все', songs: 'Треки', artists: 'Исполнители', albums: 'Альбомы', playlists: 'Плейлисты', appearance: 'Оформление и главная', widgets: 'Виджеты экрана', audio: 'Звук', lyricsStats: 'Тексты и статистика', accountCache: 'Аккаунт и кэш', language: 'Язык', checkUpdates: 'Проверить обновления', autoUpdates: 'Автопроверка обновлений', lyricsOffset: 'Смещение синхронизации текста' },
    it: { home: 'Home', explore: 'Esplora', radio: 'Radio', library: 'Libreria', search: 'Cerca', settings: 'Impostazioni', searchPh: 'Cerca brani, artisti, album o playlist', all: 'Tutto', songs: 'Brani', artists: 'Artisti', albums: 'Album', playlists: 'Playlist', appearance: 'Aspetto e Home', widgets: 'Widget Home', audio: 'Audio', lyricsStats: 'Testi e statistiche', accountCache: 'Account e cache', language: 'Lingua', checkUpdates: 'Controlla aggiornamenti', autoUpdates: 'Controllo automatico', lyricsOffset: 'Sincronizzazione testi' },
    tr: { home: 'Ana Sayfa', explore: 'Keşfet', radio: 'Radyo', library: 'Kitaplık', search: 'Ara', settings: 'Ayarlar', searchPh: 'Şarkı, sanatçı, albüm veya çalma listesi ara', all: 'Tümü', songs: 'Şarkılar', artists: 'Sanatçılar', albums: 'Albümler', playlists: 'Çalma listeleri', appearance: 'Görünüm ve Ana Sayfa', widgets: 'Widgetlar', audio: 'Ses', lyricsStats: 'Sözler ve İstatistikler', accountCache: 'Hesap ve Önbellek', language: 'Dil', checkUpdates: 'Güncellemeleri Denetle', autoUpdates: 'Otomatik güncelleme', lyricsOffset: 'Söz senkronizasyon ayarı' },
    id: { home: 'Beranda', explore: 'Jelajahi', radio: 'Radio', library: 'Koleksi', search: 'Cari', settings: 'Pengaturan', searchPh: 'Cari lagu, artis, album, atau playlist', all: 'Semua', songs: 'Lagu', artists: 'Artis', albums: 'Album', playlists: 'Playlist', appearance: 'Tampilan & Beranda', widgets: 'Widget Layar', audio: 'Audio', lyricsStats: 'Lirik & Statistik', accountCache: 'Akun & Cache', language: 'Bahasa', checkUpdates: 'Periksa Pembaruan', autoUpdates: 'Cek pembaruan otomatis', lyricsOffset: 'Offset Sinkron Lirik' },
    bn: { home: 'হোম', explore: 'এক্সপ্লোর', radio: 'রেডিও', library: 'লাইব্রেরি', search: 'খুঁজুন', settings: 'সেটিংস', searchPh: 'গান, শিল্পী, অ্যালবাম বা প্লেলিস্ট খুঁজুন', all: 'সব', songs: 'গান', artists: 'শিল্পী', albums: 'অ্যালবাম', playlists: 'প্লেলিস্ট', appearance: 'চেহারা ও হোম', widgets: 'উইজেট', audio: 'অডিও', lyricsStats: 'লিরিক্স ও পরিসংখ্যান', accountCache: 'অ্যাকাউন্ট ও ক্যাশ', language: 'ভাষা', checkUpdates: 'আপডেট দেখুন', autoUpdates: 'অটো আপডেট চেক', lyricsOffset: 'লিরিক্স সিঙ্ক অফসেট' },
    pa: { home: 'ਹੋਮ', explore: 'ਐਕਸਪਲੋਰ', radio: 'ਰੇਡੀਓ', library: 'ਲਾਇਬ੍ਰੇਰੀ', search: 'ਖੋਜੋ', settings: 'ਸੈਟਿੰਗਾਂ', searchPh: 'ਗੀਤ, ਕਲਾਕਾਰ, ਐਲਬਮ ਜਾਂ ਪਲੇਲਿਸਟ ਖੋਜੋ', all: 'ਸਾਰੇ', songs: 'ਗੀਤ', artists: 'ਕਲਾਕਾਰ', albums: 'ਐਲਬਮਾਂ', playlists: 'ਪਲੇਲਿਸਟਾਂ', appearance: 'ਦਿੱਖ ਅਤੇ ਹੋਮ', widgets: 'ਵਿਜੇਟਸ', audio: 'ਆਡੀਓ', lyricsStats: 'ਲਿਰਿਕਸ ਅਤੇ ਅੰਕੜੇ', accountCache: 'ਖਾਤਾ ਅਤੇ ਕੈਸ਼', language: 'ਭਾਸ਼ਾ', checkUpdates: 'ਅੱਪਡੇਟ ਜਾਂਚੋ', autoUpdates: 'ਆਟੋ ਅੱਪਡੇਟ ਜਾਂਚ', lyricsOffset: 'ਲਿਰਿਕਸ ਸਿੰਕ ਆਫਸੈੱਟ' },
    ta: { home: 'முகப்பு', explore: 'ஆராய்', radio: 'வானொலி', library: 'நூலகம்', search: 'தேடு', settings: 'அமைப்புகள்', searchPh: 'பாடல்கள், கலைஞர்கள், ஆல்பங்கள் தேடுக', all: 'அனைத்தும்', songs: 'பாடல்கள்', artists: 'கலைஞர்கள்', albums: 'ஆல்பங்கள்', playlists: 'பிளேலிஸ்ட்கள்', appearance: 'தோற்றம் & முகப்பு', widgets: 'விட்ஜெட்கள்', audio: 'ஆடியோ', lyricsStats: 'வரிகள் & புள்ளிவிவரம்', accountCache: 'கணக்கு & கேஷ்', language: 'மொழி', checkUpdates: 'புதுப்பிப்புகளைப் பார்', autoUpdates: 'தானியங்கி புதுப்பிப்பு', lyricsOffset: 'வரிகள் ஒத்திசைவு' },
    te: { home: 'హోమ్', explore: 'అన్వేషించు', radio: 'రేడియో', library: 'లైబ్రరీ', search: 'వెతుకు', settings: 'సెట్టింగ్‌లు', searchPh: 'పాటలు, కళాకారులు, ఆల్బమ్‌లు వెతకండి', all: 'అన్నీ', songs: 'పాటలు', artists: 'కళాకారులు', albums: 'ఆల్బమ్‌లు', playlists: 'ప్లేలిస్ట్‌లు', appearance: 'రూపం & హోమ్', widgets: 'విడ్జెట్లు', audio: 'ఆడియో', lyricsStats: 'లిరిక్స్ & గణాంకాలు', accountCache: 'ఖాతా & క్యాష్', language: 'భాష', checkUpdates: 'అప్‌డేట్‌లను తనిఖీ చేయి', autoUpdates: 'ఆటో అప్‌డేట్ తనిఖీ', lyricsOffset: 'లిరిక్స్ సింక్ ఆఫ్‌సెట్' },
    mr: { home: 'होम', explore: 'एक्सप्लोर', radio: 'रेडिओ', library: 'लायब्ररी', search: 'शोधा', settings: 'सेटिंग्ज', searchPh: 'गाणी, कलाकार, अल्बम किंवा प्लेलिस्ट शोधा', all: 'सर्व', songs: 'गाणी', artists: 'कलाकार', albums: 'अल्बम', playlists: 'प्लेलिस्ट', appearance: 'दिसणे आणि होम', widgets: 'विजेट्स', audio: 'ऑडिओ', lyricsStats: 'लिरिक्स आणि आकडेवारी', accountCache: 'खाते आणि कॅश', language: 'भाषा', checkUpdates: 'अपडेट तपासा', autoUpdates: 'ऑटो अपडेट तपासणी', lyricsOffset: 'लिरिक्स सिंक ऑफसेट' },
    ur: { home: 'ہوم', explore: 'ایکسپلور', radio: 'ریڈیو', library: 'لائبریری', search: 'تلاش', settings: 'سیٹنگز', searchPh: 'گانے، گلوکار، البم یا پلے لسٹ تلاش کریں', all: 'سب', songs: 'گانے', artists: 'گلوکار', albums: 'البمز', playlists: 'پلے لسٹس', appearance: 'ظاہری شکل اور ہوم', widgets: 'ویجٹس', audio: 'آڈیو', lyricsStats: 'بول اور اعدادوشمار', accountCache: 'اکاؤنٹ اور کیش', language: 'زبان', checkUpdates: 'اپ ڈیٹس چیک کریں', autoUpdates: 'خودکار اپ ڈیٹ چیک', lyricsOffset: 'بول سنک آف سیٹ' },
  };
  function getAppLang() {
    try {
      const code = (typeof PR !== 'undefined' && PR && PR.lang) ? String(PR.lang) : 'en';
      return I18N_DICT[code] ? code : 'en';
    } catch { return 'en'; }
  }
  function t(key, fallback) {
    const code = getAppLang();
    return I18N_DICT[code]?.[key] || I18N_DICT.en[key] || fallback || key;
  }
  function applyAppLanguage() {
    const code = getAppLang();
    const meta = APP_LANGS.find((l) => l.code === code) || APP_LANGS[0];
    try {
      document.documentElement.lang = code;
      const rootEl = document.getElementById('mp-root');
      const spnEl = document.getElementById('spn-shell');
      if (rootEl) rootEl.dir = meta.dir;
      if (spnEl) spnEl.dir = meta.dir;
      // Update Chordly bottom bar tab labels
      document.querySelectorAll('#tabs button.nav-tab').forEach((btn) => {
        const key = btn.dataset.t === 'lib' ? 'library' : btn.dataset.t;
        const lblEl = btn.querySelector('span');
        if (lblEl && key && I18N_DICT.en[key]) lblEl.textContent = t(key);
        if (key === 'search') btn.setAttribute('aria-label', t('search'));
      });
      // Update Normal UI bottom nav labels
      document.querySelectorAll('#spn-nav button').forEach((btn) => {
        const v = btn.dataset.v;
        const key = v === 'library' ? 'library' : v;
        const lblEl = btn.querySelector('span');
        if (lblEl && key && I18N_DICT.en[key]) lblEl.textContent = t(key);
      });
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  function initMotionEngine() {
    if (_motionEngineBound || typeof document === 'undefined') return;
    _motionEngineBound = true;
    document.addEventListener('pointerdown', (e) => {
      const btn = e.target && e.target.closest
        ? e.target.closest('button, .tg, .spn-tg, [role="switch"], [role="button"], .row, .card')
        : null;
      if (btn && typeof btn.getBoundingClientRect === 'function') {
        const r = btn.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          _lastTriggerRect = { left: r.left, top: r.top, width: r.width, height: r.height, ts: Date.now() };
        }
      }
    }, { passive: true, capture: true });

    // 1. Toggle Squash micro-interaction (including Settings buttons, rows, swatches, toggles)
    document.addEventListener('click', (e) => {
      const ds = document.documentElement?.dataset;
      if (ds?.animMode === 'none' || ds?.anim === 'none') return;
      const tg = e.target && e.target.closest
        ? e.target.closest('.tg, .mp-tg, .spn-tg, [role="switch"], .seg button, .ch-seg button, .mp-lyr-pill, .spn-chip, .st-row, .st-acc-head, .st-swatch, .ch-btn, .nav-tab, .dock-search-btn')
        : null;
      if (!tg) return;
      tg.classList.remove('mp-squash-hit');
      void tg.offsetWidth;
      tg.classList.add('mp-squash-hit');
      setTimeout(() => tg.classList.remove('mp-squash-hit'), 380);
    }, { passive: true });
    // Low-end device detection & <20% battery saver (essential animations only + notice)
    initBatteryAndPerfMonitor();
  }

  let _lowBatNotified = false;
  let _perfMonitorBound = false;
  function initBatteryAndPerfMonitor() {
    if (_perfMonitorBound || typeof document === 'undefined') return;
    _perfMonitorBound = true;
    try {
      const mem = Number(navigator.deviceMemory || 0);
      const cores = Number(navigator.hardwareConcurrency || 0);
      if ((mem > 0 && mem <= 3) || (cores > 0 && cores <= 4)) {
        document.documentElement.dataset.lowEnd = '1';
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
    const applyBat = (bat) => {
      if (!bat) return;
      const pct = Math.round((Number(bat.level ?? 1)) * 100);
      const isLow = pct <= 20 && !bat.charging;
      const prev = document.documentElement.dataset.lowBattery === '1';
      document.documentElement.dataset.lowBattery = isLow ? '1' : '0';
      document.documentElement.dataset.batteryPct = String(pct);
      if (isLow && !prev && !_lowBatNotified) {
        _lowBatNotified = true;
        try {
          if (typeof toast === 'function') toast(`Battery low (${pct}%) — essential animations only`, { durationMs: 3200 });
        } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
      }
      if (!isLow) _lowBatNotified = false;
      if (prev !== isLow && typeof applyPreferences === 'function') {
        try { applyPreferences({ skipWidgetPush: true }); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
      }
    };
    try {
      if (navigator && typeof navigator.getBattery === 'function') {
        navigator.getBattery().then((bat) => {
          applyBat(bat);
          bat.addEventListener('levelchange', () => applyBat(bat));
          bat.addEventListener('chargingchange', () => applyBat(bat));
        }).catch(() => { });
      }
    } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
  }

  // 2. Gliding Tab (bottom bar + search filter bar + segmented controls)
  function syncGlidingTab(containerEl, activeBtn) {
    if (!containerEl) return;
    let glide = containerEl.querySelector(':scope > .mp-tab-glide');
    if (!glide) {
      glide = document.createElement('span');
      glide.className = 'mp-tab-glide';
      glide.setAttribute('aria-hidden', 'true');
      containerEl.insertBefore(glide, containerEl.firstChild);
    }
    if (!activeBtn || activeBtn.style.display === 'none' || !activeBtn.offsetWidth) {
      glide.style.opacity = '0';
      return;
    }
    glide.style.opacity = '1';
    glide.style.width = `${activeBtn.offsetWidth}px`;
    glide.style.height = `${activeBtn.offsetHeight}px`;
    glide.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
  }

  // 4. Skeleton Handoff
  function buildSkeletonRows(count = 5) {
    const wrap = el('div', { className: 'mp-skel-list' });
    for (let i = 0; i < count; i++) {
      wrap.appendChild(el('div', { className: 'mp-skel-row' }, [
        el('div', { className: 'mp-skel-box', style: 'width:46px;height:46px;flex:none' }),
        el('div', { style: 'flex:1;display:flex;flex-direction:column;gap:7px' }, [
          el('div', { className: 'mp-skel-box', style: `height:12px;width:${62 + (i % 3) * 11}%` }),
          el('div', { className: 'mp-skel-box', style: `height:10px;width:${38 + (i % 2) * 16}%;opacity:.72` }),
        ]),
      ]));
    }
    return wrap;
  }

  function handoffContent(containerEl, buildNodesFn) {
    if (!containerEl || typeof buildNodesFn !== 'function') return;
    const nodes = buildNodesFn();
    clearEl(containerEl);
    const list = Array.isArray(nodes) ? nodes : [nodes];
    for (const n of list) {
      if (!n) continue;
      if (n.classList) n.classList.add('mp-handoff-in');
      containerEl.appendChild(n);
    }
  }

  // 5. Button to Progress
  async function withButtonProgress(btn, asyncTask, opts = {}) {
    if (!btn || typeof asyncTask !== 'function') return asyncTask?.();
    if (btn.classList.contains('is-loading')) return;
    const origNodes = Array.from(btn.childNodes);
    const loadingText = opts.loadingText || 'Working…';
    const doneText = opts.doneText || 'Done';
    btn.classList.add('mp-btn-prog', 'is-loading');
    btn.disabled = true;
    clearEl(btn);
    btn.appendChild(el('span', { className: 'mp-btn-spin', 'aria-hidden': 'true' }));
    btn.appendChild(document.createTextNode(loadingText));
    try {
      const result = await asyncTask();
      btn.classList.remove('is-loading');
      btn.classList.add('is-done');
      clearEl(btn);
      btn.appendChild(document.createTextNode(doneText));
      setTimeout(() => {
        btn.classList.remove('is-done');
        btn.disabled = false;
        clearEl(btn);
        for (const n of origNodes) btn.appendChild(n);
      }, 650);
      return result;
    } catch (err) {
      btn.classList.remove('is-loading', 'is-done');
      btn.disabled = false;
      clearEl(btn);
      for (const n of origNodes) btn.appendChild(n);
      throw err;
    }
  }

  // 6. Elastic Pull (clean visual pill only — no "Pull to refresh" / "Release to refresh" text)
  function attachElasticPull(scrollEl, onRefresh) {
    if (!scrollEl || scrollEl.dataset.mpElastic === '1') return;
    scrollEl.dataset.mpElastic = '1';
    let pill = null;
    let startY = 0;
    let pulling = false;
    let pullDist = 0;
    const ensurePill = () => {
      if (pill && pill.isConnected) return pill;
      pill = el('div', { className: 'mp-elastic-pill', 'aria-hidden': 'true' }, [
        el('span', { className: 'mp-elastic-dot' }),
      ]);
      scrollEl.insertBefore(pill, scrollEl.firstChild);
      return pill;
    };
    const resetPull = (trigger) => {
      if (!pulling) return;
      pulling = false;
      const fired = trigger && pullDist >= 56;
      pullDist = 0;
      scrollEl.style.transition = 'transform .36s cubic-bezier(.22, 1.28, .36, 1)';
      scrollEl.style.transform = '';
      if (pill) { pill.classList.remove('vis', 'ready'); }
      setTimeout(() => { scrollEl.style.transition = ''; }, 380);
      if (fired && typeof onRefresh === 'function') {
        haptic('light');
        try { onRefresh(); } catch (_mpErr) { mpLogWarn("01_core_hooks", _mpErr); }
      }
    };
    scrollEl.addEventListener('touchstart', (e) => {
      if ((scrollEl.scrollTop || 0) <= 1 && e.touches && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        pulling = true;
        pullDist = 0;
      } else {
        pulling = false;
      }
    }, { passive: true });
    scrollEl.addEventListener('touchmove', (e) => {
      if (!pulling || !e.touches || !e.touches[0]) return;
      if ((scrollEl.scrollTop || 0) > 2) { pulling = false; scrollEl.style.transform = ''; return; }
      const dy = e.touches[0].clientY - startY;
      if (dy <= 6) {
        if (pullDist > 0) { pullDist = 0; scrollEl.style.transform = ''; }
        return;
      }
      pullDist = Math.min(72, Math.round(dy * 0.38));
      scrollEl.style.transition = 'none';
      scrollEl.style.transform = `translate3d(0, ${pullDist}px, 0)`;
      const p = ensurePill();
      p.classList.toggle('vis', pullDist > 18);
      p.classList.toggle('ready', pullDist >= 56);
    }, { passive: true });
    scrollEl.addEventListener('touchend', () => resetPull(true), { passive: true });
    scrollEl.addEventListener('touchcancel', () => resetPull(false), { passive: true });
  }

