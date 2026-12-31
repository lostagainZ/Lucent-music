  /* ================== PREFERENCES, TOAST & IDLE ================== */
  let rootMounted = false;
  const mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: true };

  function getActiveNetworkType() {
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getNetworkType === 'function') {
        const net = String(pageWin.AndroidMedia.getNetworkType() || '').toLowerCase();
        if (net === 'wifi' || net === 'cellular' || net === 'none') return net;
      }
      const conn = pageWin.navigator?.connection || navigator?.connection;
      if (conn && conn.type === 'cellular') return 'cellular';
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    return 'wifi';
  }

  function getEffectiveStreamingQuality() {
    if (PR.dataSaver) return 'normal';
    const net = getActiveNetworkType();
    const raw = net === 'cellular' ? (PR.cellularQuality || 'high') : (PR.wifiQuality || 'lossless');
    if (raw === 'lossless' && PR.losslessEnabled === false) return 'very_high';
    return raw;
  }

  let gaplessPreloadEl = null;
  let gaplessPreloadedId = '';
  const queuePreloadPool = new Map(); // id -> { el, img, ts }
  const queueMetaPrefetched = new Set();
  function collectUpcomingQueueTracks(limit = 3) {
    const out = [];
    const seen = new Set();
    const curId = getCurrentTrack()?.id || (S.qi >= 0 ? S.queue[S.qi] : '') || '';
    if (curId) seen.add(curId);
    const pushId = (id) => {
      if (!id || seen.has(id) || out.length >= limit) return;
      const tr = getTrack(id);
      if (!tr) return;
      seen.add(id);
      out.push(tr);
    };
    if (Array.isArray(S.upNext)) {
      for (const id of S.upNext) pushId(id);
    }
    if (Array.isArray(S.queue) && S.queue.length > 1) {
      const start = S.qi >= 0 ? S.qi + 1 : 0;
      for (let i = 0; i < S.queue.length && out.length < limit; i++) {
        const idx = (start + i) % S.queue.length;
        pushId(S.queue[idx]);
      }
    }
    if (Array.isArray(S.spLiveNextIds)) {
      for (const id of S.spLiveNextIds) pushId(id);
    }
    return out;
  }
  function precacheUpcomingQueue(limit = 3) {
    if (PR.gapless === false && !PR.autoMix && !Number(PR.crossfadeSec || 0)) return;
    const upcoming = collectUpcomingQueueTracks(limit);
    if (!upcoming.length) return;
    const keepIds = new Set(upcoming.map((x) => x.id));
    // Evict stale preloaded audio elements so RAM stays low
    for (const [id, entry] of queuePreloadPool.entries()) {
      if (!keepIds.has(id)) {
        try {
          if (entry?.el) { entry.el.pause(); entry.el.src = ''; entry.el.load?.(); }
        } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
        queuePreloadPool.delete(id);
      }
    }
    upcoming.forEach((tr, idx) => {
      // 1. Preload cover art for zero-flicker transitions
      if (tr.cover && !queueMetaPrefetched.has(`cov:${tr.id}`)) {
        queueMetaPrefetched.add(`cov:${tr.id}`);
        try {
          const im = new Image();
          im.decoding = 'async';
          im.src = upgradeSpotifyArtUrl(tr.cover);
        } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }
      // 2. Preload local / direct HTTP audio streams into hidden 3-slot pool
      if (tr.source !== 'spotify' && (tr.url || tr.src)) {
        const audioSrc = tr.url || tr.src;
        if (!queuePreloadPool.has(tr.id)) {
          try {
            const ae = document.createElement('audio');
            ae.preload = 'auto';
            ae.muted = true;
            ae.src = audioSrc;
            ae.load();
            queuePreloadPool.set(tr.id, { el: ae, ts: Date.now() });
            if (idx === 0) {
              gaplessPreloadEl = ae;
              gaplessPreloadedId = tr.id;
            }
          } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
        }
      } else if (tr.source === 'spotify' && !queueMetaPrefetched.has(`sp:${tr.id}`)) {
        // 3. Warm Spotify track metadata, canvas/video URL & synced lyrics ahead of time
        queueMetaPrefetched.add(`sp:${tr.id}`);
        if (queueMetaPrefetched.size > 60) {
          queueMetaPrefetched.delete(queueMetaPrefetched.values().next().value);
        }
        try {
          const lyrKey = lyricsTrackKey(tr) || `${tr.title}|${tr.artist || ''}`;
          if (tr.title && !lyrCache.has(lyrKey) && typeof queryLyricsProvider === 'function') {
            setTimeout(() => {
              queryLyricsProvider(PR.lyrProv || 'auto', tr.title, tr.artist || '', { trackId: getLyricsSpotifyTrackId(tr) })
                .then((res) => {
                  const best = res?.candidates?.[0];
                  if (best?.text) {
                    const entry = { ...best, candidates: res.candidates || [] };
                    lyrCache.set(lyrKey, entry);
                    lyrCache.set(`${tr.title}|${tr.artist || ''}`, entry);
                  }
                }).catch(() => { });
            }, 350 * (idx + 1));
          }
          const tid = String(tr.uri || tr.id || '').split(':').pop();
          if (tid && !tr.dur && AUTH.accessToken && typeof pageFetch === 'function') {
            setTimeout(() => {
              pageFetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(tid)}`, { headers: spHeaders(false) })
                .then((r) => (r && r.ok ? r.json() : null))
                .then((d) => {
                  if (d && d.id) {
                    upsertTrack({
                      id: d.id,
                      uri: d.uri || `spotify:track:${d.id}`,
                      title: d.name || tr.title,
                      artist: (d.artists || []).map((a) => a.name).join(', ') || tr.artist,
                      album: d.album?.name || tr.album || '',
                      cover: d.album?.images?.[0]?.url || tr.cover || '',
                      dur: d.duration_ms ? d.duration_ms / 1000 : tr.dur || 0,
                      source: 'spotify',
                    });
                  }
                }).catch(() => { });
            }, 250 * (idx + 1));
          }
        } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }
    });
  }
  function gaplessPreloadNextTrack() {
    precacheUpcomingQueue(2);
  }

  function applyPlaybackTempoAndPitch() {
    const semi = Math.max(-6, Math.min(6, Number(PR.pitchSemitones || 0)));
    const pitchRatio = Math.pow(2, semi / 12);
    const userSpeed = Math.max(0.5, Math.min(2.0, Number(S.speed || PR.playbackSpeed || 1) || 1));
    const finalRate = Math.max(0.5, Math.min(2.2, userSpeed * pitchRatio));
    const preservePitch = semi === 0 && Boolean(PR.autoMix ? PR.autoMixTempoSync !== false : true);
    const targets = [];
    if (typeof A !== 'undefined' && A) targets.push(A);
    const spEl = getSpotifyAudioEl();
    if (spEl && !isDrmOrVideoMedia(spEl)) targets.push(spEl);
    targets.forEach((elNode) => {
      try {
        elNode.preservesPitch = preservePitch;
        if ('mozPreservesPitch' in elNode) elNode.mozPreservesPitch = preservePitch;
        if ('webkitPreservesPitch' in elNode) elNode.webkitPreservesPitch = preservePitch;
        elNode.playbackRate = finalRate;
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    });
  }

  function syncHardwareControlsToNative() {
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setHardwareControls === 'function') {
      try { pageWin.AndroidMedia.setHardwareControls(Boolean(PR.shakeSkip)); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
  }

  let _glassLiveRaf = 0;
  let _prefSaveDebounce = 0;
  function computeGlassVars() {
    const lgType = ['frosted', 'regular', 'dark'].includes(PR.lgType) ? PR.lgType : 'frosted';
    const lgBlurVal = Math.max(0, Math.min(50, Number(PR.lgBlur ?? 24)));
    const lgRefractVal = Math.max(0, Math.min(120, Number(PR.lgRefract ?? 55)));
    const rfNorm = lgRefractVal / 120;
    const lowEnd = typeof document !== 'undefined' && document.documentElement?.dataset?.lowEnd === '1';
    const lowBat = typeof document !== 'undefined' && document.documentElement?.dataset?.lowBattery === '1';
    const isMobileVp = typeof window !== 'undefined' && window.innerWidth < 1025;
    const effBlurPx = (lowBat ? Math.min(lgBlurVal, 10) : (lowEnd ? Math.min(lgBlurVal, 14) : (isMobileVp ? Math.min(lgBlurVal, 18) : lgBlurVal)));
    const finalBlurPx = lgType === 'regular' ? Math.max(4, Math.round(effBlurPx * 0.28)) : (lgType === 'dark' ? Math.round(effBlurPx * 0.96) : effBlurPx);
    const lgSat = lgType === 'regular' ? (1.22 + rfNorm * 0.28).toFixed(2) : (lgType === 'frosted' ? '1.62' : '1.34');
    const lgBright = lgType === 'regular' ? '1.08' : (lgType === 'dark' ? '0.95' : '1.08');
    const lgBgDark = lgType === 'regular'
      ? `rgba(255, 255, 255, ${(0.07 + rfNorm * 0.06).toFixed(3)})`
      : (lgType === 'dark' ? 'rgba(12, 14, 22, 0.62)' : 'rgba(255, 255, 255, 0.16)');
    const lgBgLight = lgType === 'regular'
      ? `rgba(255, 255, 255, ${(0.28 + rfNorm * 0.12).toFixed(3)})`
      : (lgType === 'dark' ? 'rgba(18, 20, 30, 0.72)' : 'rgba(255, 255, 255, 0.72)');
    const lgBorderDark = lgType === 'regular'
      ? `rgba(255, 255, 255, ${(0.22 + rfNorm * 0.24).toFixed(2)})`
      : (lgType === 'dark' ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.28)');
    const lgBorderLight = lgType === 'dark'
      ? 'rgba(255, 255, 255, 0.20)'
      : 'rgba(255, 255, 255, 0.84)';
    const lgShadowDark = lgType === 'regular'
      ? `0 12px 32px rgba(0, 0, 0, 0.26), inset 0 1px 0 rgba(255, 255, 255, ${(0.32 + rfNorm * 0.34).toFixed(2)}), inset 0 -1px 0 rgba(255, 255, 255, ${(0.08 + rfNorm * 0.16).toFixed(2)})`
      : (lgType === 'dark'
        ? '0 16px 40px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.20), inset 0 -1px 0 rgba(255, 255, 255, 0.06)'
        : '0 14px 36px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.32), inset 0 -1px 0 rgba(255, 255, 255, 0.10)');
    const lgShadowLight = lgType === 'dark'
      ? '0 14px 36px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.22)'
      : '0 12px 30px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.94), inset 0 -1px 0 rgba(15, 23, 42, 0.06)';
    const lgRimGrad = lgType === 'dark'
      ? `linear-gradient(155deg, rgba(255,255,255,${(0.14 + rfNorm * 0.14).toFixed(2)}) 0%, rgba(255,255,255,0.03) 34%, rgba(255,255,255,0) 62%, rgba(160,210,255,${(rfNorm * 0.12).toFixed(2)}) 100%)`
      : `linear-gradient(155deg, rgba(255,255,255,${(0.22 + rfNorm * 0.24).toFixed(2)}) 0%, rgba(255,255,255,0.06) 34%, rgba(255,255,255,0) 62%, rgba(160,220,255,${(0.05 + rfNorm * 0.16).toFixed(2)}) 100%)`;
    const allowSvgRefract = typeof window !== 'undefined' && window.innerWidth >= 1025;
    const refractScale = (allowSvgRefract && lgRefractVal > 0) ? Math.round((lgType === 'regular' ? 38 : 24) * rfNorm) : 0;
    const lgRefractFilter = refractScale > 0 ? 'url(#mp-lg-filter)' : '';
    const lgRimOp = (0.35 + rfNorm * 0.65).toFixed(2);
    return {
      lgType, finalBlurPx, lgSat, lgBright, rfNorm, lgRimOp,
      lgBgDark, lgBgLight, lgBorderDark, lgBorderLight,
      lgShadowDark, lgShadowLight, lgRimGrad, refractScale, lgRefractFilter,
    };
  }
  function applyGlassVarsFast(g) {
    const root = document.getElementById('mp-root');
    const applyTo = (st) => {
      st.setProperty('--lg-blur-px', `${g.finalBlurPx}px`);
      st.setProperty('--lg-sat', g.lgSat);
      st.setProperty('--lg-bright', g.lgBright);
      st.setProperty('--lg-refract-norm', g.rfNorm.toFixed(3));
      st.setProperty('--lg-rim-op', g.lgRimOp);
      st.setProperty('--lg-bg', g.lgBgDark);
      st.setProperty('--lg-bg-light', g.lgBgLight);
      st.setProperty('--lg-border', g.lgBorderDark);
      st.setProperty('--lg-border-light', g.lgBorderLight);
      st.setProperty('--lg-shadow', g.lgShadowDark);
      st.setProperty('--lg-shadow-light', g.lgShadowLight);
      st.setProperty('--lg-rim-grad', g.lgRimGrad);
    };
    applyTo(document.documentElement.style);
    if (root) applyTo(root.style);
  }
  function scheduleApplyGlassLive(previewEl) {
    if (_glassLiveRaf) return;
    _glassLiveRaf = requestAnimationFrame(() => {
      _glassLiveRaf = 0;
      const g = computeGlassVars();
      if (previewEl && previewEl.style) {
        // Fast path during slider drag: update ONLY the isolated preview pill (zero full-page backdrop recalc!)
        previewEl.style.setProperty('--lg-blur-px', `${g.finalBlurPx}px`);
        previewEl.style.setProperty('--lg-sat', g.lgSat);
        previewEl.style.setProperty('--lg-bright', g.lgBright);
        previewEl.style.setProperty('--lg-bg', g.lgBgDark);
        previewEl.style.setProperty('--lg-bg-light', g.lgBgLight);
        previewEl.style.setProperty('--lg-border', g.lgBorderDark);
        previewEl.style.setProperty('--lg-shadow', g.lgShadowDark);
        previewEl.style.setProperty('--lg-rim-grad', g.lgRimGrad);
        previewEl.style.backdropFilter = `blur(${g.finalBlurPx}px) saturate(${g.lgSat}) brightness(${g.lgBright})`;
        previewEl.style.webkitBackdropFilter = `blur(${g.finalBlurPx}px) saturate(${g.lgSat}) brightness(${g.lgBright})`;
        return;
      }
      applyGlassVarsFast(g);
    });
  }
  function commitGlassLivePrefs() {
    if (_glassLiveRaf) { cancelAnimationFrame(_glassLiveRaf); _glassLiveRaf = 0; }
    const g = computeGlassVars();
    applyGlassVarsFast(g);
    document.documentElement.style.setProperty('--lg-refract-filter', g.lgRefractFilter);
    const root = document.getElementById('mp-root');
    if (root) root.style.setProperty('--lg-refract-filter', g.lgRefractFilter);
    try {
      const dispEl = document.getElementById('mp-lg-disp');
      if (dispEl) dispEl.setAttribute('scale', String(g.refractScale));
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    savePR();
    clearTimeout(_prefSaveDebounce);
    _prefSaveDebounce = setTimeout(() => {
      if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot();
    }, 180);
  }
  function syncRangePct(inp) {
    if (!inp) return;
    const min = Number(inp.min || 0);
    const max = Number(inp.max || 100);
    const val = Number(inp.value || 0);
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    inp.style.setProperty('--pct', `${pct.toFixed(1)}%`);
  }
  function applyPreferences(opts = {}) {
    const resolvedAnim = PR.animMode === 'none' || PR.animMode === 'minimum' || PR.animMode === 'all'
      ? PR.animMode
      : (PR.rm ? 'none' : 'all');
    PR.animMode = resolvedAnim;
    PR.rm = resolvedAnim === 'none';
    const root = document.getElementById('mp-root');
    const resolvedTheme = PR.th === 'auto' ? (mqDark.matches ? 'dark' : 'light') : PR.th;
    const accent = PR.ac || '#fa2d48';
    PR.playerBg = 'blur';
    const bgMode = 'blur';
    const g = computeGlassVars();
    const {
      lgType, finalBlurPx, lgSat, lgBright,
      lgBgDark, lgBgLight, lgBorderDark, lgBorderLight,
      lgShadowDark, lgShadowLight, lgRimGrad, refractScale, lgRefractFilter,
    } = g;
    try {
      const dispEl = document.getElementById('mp-lg-disp');
      if (dispEl) dispEl.setAttribute('scale', String(refractScale));
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }

    document.documentElement.style.setProperty('--ac', accent);
    document.documentElement.style.setProperty('--lg-blur-px', `${finalBlurPx}px`);
    document.documentElement.style.setProperty('--lg-refract-filter', lgRefractFilter);
    document.documentElement.style.setProperty('--lg-sat', lgSat);
    document.documentElement.style.setProperty('--lg-bright', lgBright);
    document.documentElement.style.setProperty('--lg-bg', lgBgDark);
    document.documentElement.style.setProperty('--lg-bg-light', lgBgLight);
    document.documentElement.style.setProperty('--lg-border', lgBorderDark);
    document.documentElement.style.setProperty('--lg-border-light', lgBorderLight);
    document.documentElement.style.setProperty('--lg-shadow', lgShadowDark);
    document.documentElement.style.setProperty('--lg-shadow-light', lgShadowLight);
    document.documentElement.style.setProperty('--lg-rim-grad', lgRimGrad);
    document.documentElement.dataset.lgType = lgType;
    document.documentElement.dataset.playerBg = bgMode;
    document.documentElement.dataset.animMode = resolvedAnim;
    if (root) {
      setDataAttr(root, 'theme', resolvedTheme);
      root.dataset.th = resolvedTheme;
      setDataAttr(root, 'amoled', PR.amoled ? '1' : '0');
      setDataAttr(root, 'playerBg', bgMode);
      setDataAttr(root, 'lgType', lgType);
      root.style.setProperty('--ac', accent);
      root.style.setProperty('--ui-card-r', `${Number(PR.uiCardRadius || 18)}px`);
      root.style.setProperty('--ui-glass-blur', `${finalBlurPx}px`);
      root.style.setProperty('--lg-blur-px', `${finalBlurPx}px`);
      root.style.setProperty('--lg-refract-filter', lgRefractFilter);
      root.style.setProperty('--lg-sat', lgSat);
      root.style.setProperty('--lg-bright', lgBright);
      root.style.setProperty('--lg-bg', lgBgDark);
      root.style.setProperty('--lg-bg-light', lgBgLight);
      root.style.setProperty('--lg-border', lgBorderDark);
      root.style.setProperty('--lg-shadow', lgShadowDark);
      root.style.setProperty('--lg-shadow-light', lgShadowLight);
      root.style.setProperty('--lg-rim-grad', lgRimGrad);
      root.classList.toggle('rm', resolvedAnim === 'none');
      setDataAttr(root, 'anim', resolvedAnim);
      setDataAttr(root, 'peek', PR.peekWeb ? '1' : '0');
    }
    if (!opts.skipWidgetPush && typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot();
    const spnShell = document.getElementById('spn-shell');
    if (spnShell) {
      setDataAttr(spnShell, 'theme', resolvedTheme);
      setDataAttr(spnShell, 'amoled', PR.amoled ? '1' : '0');
      spnShell.style.setProperty('--ac', accent);
      spnShell.style.setProperty('--green', accent);
      spnShell.style.setProperty('--bright-accent', accent);
    }
    document.documentElement.dataset.mpPeek = PR.peekWeb ? '1' : '0';
    document.documentElement.dataset.mpExtNative = PR.extNative ? '1' : '0';
    document.documentElement.dataset.mpAdblock = PR.adBlock === false ? '0' : '1';
    if (typeof applyAppLanguage === 'function') applyAppLanguage();
    if (IS_DESKTOP_EXT) {
      document.documentElement.dataset.theme = resolvedTheme;
      document.documentElement.dataset.mpDesktopUi = PR.desktopUi === 'normal' ? 'normal' : 'tidewater';
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setThemeLight === 'function') {
      try { pageWin.AndroidMedia.setThemeLight(resolvedTheme === 'light' && !PR.extNative); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.onExtStateChanged === 'function') {
      try {
        pageWin.AndroidMedia.onExtStateChanged(JSON.stringify({
          uiMode: IS_DESKTOP_EXT ? (PR.desktopUi === 'normal' ? 'normal' : 'tidewater') : (PR.extNative ? 'native' : (PR.peekWeb ? 'normal' : 'chordly')),
          theme: resolvedTheme,
          amoled: Boolean(PR.amoled),
          adBlock: PR.adBlock !== false,
        }));
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onPrefsChanged === 'function') {
      try { pageWin.__mpDesktopUi.onPrefsChanged(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setAdBlockEnabled === 'function') {
      try { pageWin.AndroidMedia.setAdBlockEnabled(PR.adBlock !== false); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    if (typeof S !== 'undefined') S.open = S.open || null;
    if (PR.adBlock === false) {
      if (SP_MEDIA.adActive) {
        SP_MEDIA.adActive = false;
        SP_MEDIA.adActiveSince = 0;
        adAttemptByUri.clear();
      }
      muteSpotifyMediaForAd(false);
    } else {
      adAttemptByUri.clear();
      lastAdDomCleanTs = 0;
      lastPromoDomScanTs = 0;
      removeSpotifyAdElements(true);
      setTimeout(() => { try { pollSpotifyRuntime(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); } }, 80);
    }
    syncNativeDisplayRefreshInfo();
    applyPerfCssMetrics();
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setPreferredRefreshRate === 'function') {
      try { pageWin.AndroidMedia.setPreferredRefreshRate(Number(PR.refreshRateHz || 0)); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    applyEqAndFxSettings();
    applyPlaybackTempoAndPitch();
    syncDockTabsLayout();
    syncHardwareControlsToNative();
    enforceCacheLimitMb(PR.cacheLimitMb || 500, true);
    savePR();
    if (PR.peekWeb && !PR.extNative) {
      refreshNormalSpotifyOverlays();
    } else {
      closeNormalSpotifyOverlays();
    }
  }

  /* ================== SHARED ENGINE: SHUFFLE (3-WAY), CACHE LIMIT, EQ, STATS, ALARM, LOCAL SCAN, ARTIST PAGE, QUEUE DRAG ================== */
  const SHUFFLE_MODES = ['off', 'shuffle', 'smart'];
  const getActiveShuffleModes = () => (PR.includeSmartShuffle === true ? ['off', 'shuffle', 'smart'] : ['off', 'shuffle']);
  const SHUFFLE_LABELS = {
    off: 'No Shuffle',
    shuffle: 'Playlist Shuffle',
    smart: 'Smart Shuffle',
  };

  function setShuffleMode(nextMode) {
    const allowed = getActiveShuffleModes();
    const normalized = nextMode === 'smart' && !allowed.includes('smart') ? 'shuffle' : nextMode;
    const mode = allowed.includes(normalized) ? normalized : 'off';
    S.shuffleMode = mode;
    S.shuffle = mode !== 'off';
    PR.shuffleMode = mode;
    savePR();

    // Sync queue order immediately with active shuffle mode so Queue UI reflects upcoming songs
    if (S.queue.length > 0) {
      const curId = getCurrentTrack()?.id || S.queue[S.qi] || '';
      const origHasCur = Boolean(curId && Array.isArray(S.origQueue) && S.origQueue.includes(curId));
      if (!S.origQueue || !S.origQueue.length || (S.queue.length > 1 && !origHasCur)) {
        S.origQueue = [...new Set(S.queue.filter(Boolean))];
      }
      const built = buildQueueForShuffleMode(S.origQueue, curId, mode);
      if (built.queue.length) {
        S.queue = built.queue;
        S.qi = built.qi;
        S.hist = [];
      }
      savePlaybackResumeState(true);
    }

    if (S.engine === 'spotify') {
      // Keep Spotify's internal shuffle OFF when our app queue already manages shuffled order (prevents double-shuffle mismatch)
      const spShuffleTarget = S.queue.length > 1 ? false : (mode !== 'off');
      try {
        const pApi = getMwebBridges().playerApi;
        if (pApi && typeof pApi.setShuffle === 'function') Promise.resolve(pApi.setShuffle(spShuffleTarget)).catch(() => { });
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      dispatchSpotifyStoreAction({ type: 'SET_SHUFFLE', shuffle: spShuffleTarget });
      if (!spRestPremiumBlocked && AUTH.accessToken && AUTH.deviceId) {
        pageFetch(`https://api.spotify.com/v1/me/player/shuffle?state=${spShuffleTarget ? 'true' : 'false'}&device_id=${encodeURIComponent(AUTH.deviceId)}`, {
          method: 'PUT',
          headers: spHeaders(false),
        }).then((r) => { if (r.status === 403) spRestPremiumBlocked = true; }).catch(() => { });
      }
    }
    document.querySelectorAll('#mp-root [data-shuf-mode]').forEach((btn) => {
      btn.setAttribute('data-shuf-mode', mode);
      btn.classList.toggle('on', mode !== 'off');
      btn.setAttribute('aria-label', SHUFFLE_LABELS[mode] || 'No Shuffle');
      if (btn.id === 'bshuf') {
        btn.style.color = mode === 'smart' ? '#4aa3ff' : (mode === 'shuffle' ? 'var(--ac, #1ed760)' : '');
      }
    });
    const qPane = document.getElementById('q');
    if (qPane && (S.mode === 'q' || qPane.childElementCount > 0)) {
      renderQueuePane();
    }
    if (SPN.queueOpen && typeof renderNormalQueue === 'function') {
      renderNormalQueue();
    }
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi) {
      try { pageWin.__mpDesktopUi.onUpdateUI?.(); pageWin.__mpDesktopUi.onQueueChanged?.(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    if (PR.peekWeb && typeof renderNormalShellPlaylist === 'function') {
      try {
        if (SPN.view === 'playlist') renderNormalShellPlaylist();
        if (SPN.npOpen) { lastNormalNpSig = ''; renderNormalNP(); }
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
  }

  function cycleShuffleMode(silent = false) {
    haptic('light');
    const modes = getActiveShuffleModes();
    const curIdx = Math.max(0, modes.indexOf(S.shuffleMode || 'off'));
    const next = modes[(curIdx + 1) % modes.length];
    setShuffleMode(next);
    updateUI();
    if (!silent) toast(next === 'off' ? t('noShuffle') : (next === 'shuffle' ? t('playlistShuffle') : SHUFFLE_LABELS[next]));
    return next;
  }

  // Web Audio Equalizer + Bass Boost + 8D Binaural Orbit + Dolby Atmos Spatial Audio + Crossfade Pipeline
  let audioCtx = null;
  let eqFilters = [];
  let masterGainNode = null;
  let spatialHeadShadowFilter = null;
  let spatialDepthGain = null;
  let spatialDelayL = null;
  let spatialDelayR = null;
  let spatialPannerNode = null;
  let msSplitterNode = null;
  let msMergerNode = null;
  let msMidGainL = null;
  let msMidGainR = null;
  let msSideGainL = null;
  let msSideGainR = null;
  let spatialDryGain = null;
  let spatialWetGain = null;
  let spatialConvolver = null;
  let spatialCompressor = null;
  let lastBuiltIrMode = '';
  let orbitRafId = 0;
  let orbitTheta = 0;
  let orbitLastMs = 0;
  let dspMirrorInFlightUri = '';
  const wiredMediaMap = new WeakMap();
  const EQ_BAND_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const EQ_BAND_LABELS = ['31Hz', '62Hz', '125Hz', '250Hz', '500Hz', '1k', '2k', '4k', '8k', '16k'];
  const EQ_PRESETS = {
    flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [8.5, 7.5, 5.5, 3.0, 0.5, 0, -0.5, 0, 0.5, 1.0],
    vocal: [-3.5, -2.0, 0, 1.5, 4.0, 5.5, 6.0, 4.5, 2.5, 1.5],
    treble: [-1.5, -1.0, 0, 0.5, 1.5, 2.5, 4.5, 6.0, 7.5, 8.5],
    electronic: [6.0, 5.0, 3.0, 0, -1.5, 0.5, 3.0, 4.5, 5.5, 6.0],
    rock: [4.5, 3.5, 2.0, 0, -1.5, 0, 2.5, 4.0, 5.0, 5.5],
    atmos: [4.0, 2.5, -1.5, 0, 1.5, 2.5, 3.5, 4.0, 4.5, 4.5],
  };

  const AUTOEQ_PROFILES = {
    '': { name: 'None', bands10: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    'Harman Over-Ear 2018': { name: 'Harman Over-Ear 2018', bands10: [4.2, 3.4, 1.2, -0.8, -0.4, 0.8, 2.6, 2.2, 1.0, 0.4] },
    'Sony WH-1000XM5': { name: 'Sony WH-1000XM5', bands10: [-3.2, -4.4, -3.5, -1.6, 0.8, 2.4, 3.8, 3.2, 1.8, 1.2] },
    'Apple AirPods Pro 2': { name: 'Apple AirPods Pro 2', bands10: [1.6, 1.2, 0.4, -0.6, 0.2, 1.4, 2.4, 1.8, 0.6, -0.4] },
    'Sennheiser HD 600': { name: 'Sennheiser HD 600', bands10: [5.4, 4.2, 1.8, 0.2, -0.6, -0.8, -0.4, 1.4, 2.2, 1.8] },
    'Moondrop Blessing 2': { name: 'Moondrop Blessing 2', bands10: [2.8, 2.2, 0.6, -0.4, -0.2, 0.4, 1.6, 1.2, -0.8, 0.6] },
  };

  function getDefaultParametricBands() {
    return [
      { freq: 80, q: 1.1, gain: 0, type: 'lowshelf' },
      { freq: 320, q: 1.4, gain: 0, type: 'peaking' },
      { freq: 1200, q: 1.2, gain: 0, type: 'peaking' },
      { freq: 4500, q: 1.2, gain: 0, type: 'peaking' },
      { freq: 10500, q: 0.9, gain: 0, type: 'highshelf' },
    ];
  }

  const PARAMETRIC_BAND_RANGES = [
    [20, 250],
    [80, 1200],
    [250, 5000],
    [1000, 12000],
    [3500, 20000],
  ];

  function getParametricBands() {
    if (Array.isArray(PR.parametricBands) && PR.parametricBands.length) {
      return PR.parametricBands.map((b, i) => {
        const [minF, maxF] = PARAMETRIC_BAND_RANGES[i] || [20, 20000];
        const fallbackF = getDefaultParametricBands()[i % 5].freq;
        return {
          freq: Math.max(minF, Math.min(maxF, Number(b?.freq || fallbackF))),
          q: Math.max(0.3, Math.min(10, Number(b?.q || 1.2))),
          gain: Math.max(-12, Math.min(12, Number(b?.gain || 0))),
          type: ['peaking', 'lowshelf', 'highshelf'].includes(b?.type) ? b.type : 'peaking',
        };
      });
    }
    return getDefaultParametricBands();
  }

  function parametricTo10BandCurve(pBands) {
    return EQ_BAND_FREQS.map((f) => {
      let sum = 0;
      pBands.forEach((pb) => {
        const ratio = Math.log2(Math.max(20, f) / Math.max(20, pb.freq));
        if (pb.type === 'lowshelf') {
          sum += f <= pb.freq ? pb.gain : pb.gain * Math.exp(-ratio * ratio * 1.4);
        } else if (pb.type === 'highshelf') {
          sum += f >= pb.freq ? pb.gain : pb.gain * Math.exp(-ratio * ratio * 1.4);
        } else {
          const bw = 1.1 / Math.max(0.35, pb.q);
          sum += pb.gain * Math.exp(-(ratio * ratio) / (2 * bw * bw));
        }
      });
      return Math.max(-12, Math.min(12, Number(sum.toFixed(1))));
    });
  }

  function parseAutoEqText(rawText) {
    const txt = String(rawText || '').trim();
    if (!txt) return null;
    if (txt.startsWith('{')) {
      try {
        const obj = JSON.parse(txt);
        if (Array.isArray(obj.bands10) && obj.bands10.length === 10) {
          return { name: obj.name || 'Imported AutoEQ', bands10: obj.bands10.map((v) => Math.max(-12, Math.min(12, Number(v) || 0))) };
        }
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
    const filters = [];
    txt.split(/\r?\n/).forEach((ln) => {
      const m = ln.match(/Filter\s+\d+:\s+ON\s+(PK|LSC|HSC|LS|HS)\s+Fc\s+([\d.]+)\s*Hz\s+Gain\s+([+-]?[\d.]+)\s*dB(?:\s+Q\s+([\d.]+))?/i);
      if (m) {
        const kind = m[1].toUpperCase().startsWith('LS') ? 'lowshelf' : (m[1].toUpperCase().startsWith('HS') ? 'highshelf' : 'peaking');
        filters.push({
          type: kind,
          freq: Math.max(20, Math.min(20000, parseFloat(m[2]) || 1000)),
          gain: Math.max(-12, Math.min(12, parseFloat(m[3]) || 0)),
          q: Math.max(0.3, Math.min(10, parseFloat(m[4] || '1.2') || 1.2)),
        });
      }
    });
    if (filters.length) {
      return { name: 'Imported AutoEQ (.txt)', bands10: parametricTo10BandCurve(filters), parametric: filters.slice(0, 5) };
    }
    return null;
  }

  function getActiveEqBands() {
    if (PR.eqMode === 'parametric') {
      return parametricTo10BandCurve(getParametricBands());
    }
    if (PR.autoEqProfile && Array.isArray(PR.autoEqBands10) && PR.autoEqBands10.length === 10) {
      return PR.autoEqBands10.map((v) => Math.max(-12, Math.min(12, Number(v) || 0)));
    }
    if (PR.eqPreset === 'custom' && Array.isArray(PR.customEq)) {
      if (PR.customEq.length === 10) {
        return PR.customEq.map((v) => Math.max(-12, Math.min(12, Number(v) || 0)));
      }
      if (PR.customEq.length === 5) {
        const b = PR.customEq.map((v) => Math.max(-12, Math.min(12, Number(v) || 0)));
        return [b[0], b[0], b[1], (b[1] + b[2]) / 2, b[2], (b[2] + b[3]) / 2, b[3], (b[3] + b[4]) / 2, b[4], b[4]];
      }
    }
    return [...(EQ_PRESETS[PR.eqPreset || 'flat'] || EQ_PRESETS.flat)];
  }

  function hasNonFlatAudioDsp() {
    const sm = ['8d', '3d', 'atmos'].includes(PR.spatialMode) ? PR.spatialMode : 'off';
    const b = getActiveEqBands();
    const anyEq = (PR.eqPreset && PR.eqPreset !== 'flat') || b.some((x) => Math.abs(Number(x) || 0) > 0.2);
    return sm !== 'off' || Boolean(PR.bassBoost) || Boolean(PR.monoAudio) || anyEq;
  }

  function buildSpatialImpulseBuffer(ctx, mode) {
    try {
      const sr = ctx.sampleRate || 44100;
      const is8d = mode === '8d';
      const durSec = is8d ? 1.12 : 0.52;
      const len = Math.max(1024, Math.floor(sr * durSec));
      const buf = ctx.createBuffer(2, len, sr);
      const decay = is8d ? 2.8 : 4.8;
      let seedL = 1337;
      let seedR = 7331;
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let seed = ch === 0 ? seedL : seedR;
        let lp = 0;
        for (let i = 0; i < len; i++) {
          seed = (seed * 16807) % 2147483647;
          const white = (seed / 1073741823.5) - 1.0;
          const t = i / len;
          const env = Math.pow(1 - t, decay) * (i < sr * 0.015 ? i / (sr * 0.015) : 1);
          lp = lp * (is8d ? 0.62 : 0.48) + white * (is8d ? 0.38 : 0.52);
          data[i] = lp * env * (is8d ? 0.72 : 0.65);
        }
      }
      return buf;
    } catch {
      return null;
    }
  }

  let orbitTimerId = 0;
  let last8dAngleDeg = 0;
  let last8dPan = 0;
  let last8dItdUs = 0;
  let songInfoPipelineTimer = 0;

  function stopSongInfoPipelineTimer() {
    if (songInfoPipelineTimer) {
      clearInterval(songInfoPipelineTimer);
      songInfoPipelineTimer = 0;
    }
  }

  function stopSpatial8dOrbit() {
    if (orbitTimerId) {
      clearInterval(orbitTimerId);
      orbitTimerId = 0;
    }
    if (orbitRafId) {
      try { cancelAnimationFrame(orbitRafId); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      orbitRafId = 0;
    }
    orbitLastMs = 0;
    last8dAngleDeg = 0;
    last8dPan = 0;
    last8dItdUs = 0;
    try {
      if (spatialPannerNode && audioCtx) spatialPannerNode.pan.setValueAtTime(0, audioCtx.currentTime);
      if (spatialHeadShadowFilter && audioCtx) spatialHeadShadowFilter.gain.setValueAtTime(0, audioCtx.currentTime);
      if (spatialDepthGain && audioCtx) spatialDepthGain.gain.setValueAtTime(1, audioCtx.currentTime);
      if (spatialDelayL && audioCtx) spatialDelayL.delayTime.setValueAtTime(0, audioCtx.currentTime);
      if (spatialDelayR && audioCtx) {
        spatialDelayR.delayTime.setValueAtTime(PR.spatialMode === 'atmos' && !PR.monoAudio ? 0.004 : 0, audioCtx.currentTime);
      }
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
  }

  function startSpatial8dOrbit() {
    if (orbitTimerId || PR.spatialMode !== '8d' || !spatialPannerNode || !audioCtx) return;
    orbitLastMs = Date.now();
    orbitTimerId = setInterval(() => {
      if (PR.spatialMode !== '8d' || !spatialPannerNode || !audioCtx || S.engine !== 'local') {
        stopSpatial8dOrbit();
        return;
      }
      const nowMs = Date.now();
      const dt = Math.min(0.12, Math.max(0.01, (nowMs - (orbitLastMs || nowMs)) / 1000));
      orbitLastMs = nowMs;
      if (isCurrentPaused()) return;
      const period = PR.audio8dSpeed === 'fast' ? 4.2 : (PR.audio8dSpeed === 'slow' ? 10.5 : 6.8);
      orbitTheta = (orbitTheta + (2 * Math.PI * dt) / period) % (2 * Math.PI);
      const sinT = Math.sin(orbitTheta);
      const cosT = Math.cos(orbitTheta);
      const panVal = sinT * 0.94;
      const maxItd = 0.00052;
      const itdL = sinT > 0 ? sinT * maxItd : 0;
      const itdR = sinT < 0 ? (-sinT) * maxItd : 0;
      last8dAngleDeg = Math.round((orbitTheta * 180) / Math.PI) % 360;
      last8dPan = Number(panVal.toFixed(2));
      last8dItdUs = Math.round(Math.max(itdL, itdR) * 1e6);
      try {
        const nowT = audioCtx.currentTime;
        spatialPannerNode.pan.setTargetAtTime(panVal, nowT, 0.035);
        if (spatialDelayL) spatialDelayL.delayTime.setTargetAtTime(itdL, nowT, 0.025);
        if (spatialDelayR) spatialDelayR.delayTime.setTargetAtTime(itdR, nowT, 0.025);
        if (spatialHeadShadowFilter) {
          spatialHeadShadowFilter.gain.setTargetAtTime(cosT < 0 ? cosT * 6.2 : cosT * 1.1, nowT, 0.035);
        }
        if (spatialDepthGain) {
          spatialDepthGain.gain.setTargetAtTime(0.92 + cosT * 0.1, nowT, 0.035);
        }
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }, 85);
  }

  function resumeAudioContextSafe() {
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume().catch(() => { }); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    }
  }

  function isDrmOrVideoMedia(mediaEl) {
    if (!mediaEl) return true;
    if (mediaEl.dataset && mediaEl.dataset.mpLocal === '1') return false;
    try {
      if (mediaEl.mediaKeys) return true;
      if (SP_MEDIA.streamerPlayer?._currentContent?._protection) return true;
      if (String(mediaEl.tagName || '').toUpperCase() === 'VIDEO') return true;
      const srcStr = String(mediaEl.currentSrc || mediaEl.src || '');
      if (srcStr.startsWith('blob:')) return true;
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    return false;
  }

  function ensureWebAudioPipeline(mediaEl) {
    // Wire Lucent's local audio element AND (on Desktop Extension) non-EME Spotify streams.
    // Never capture EME/Widevine-encrypted elements (mediaEl.mediaKeys) because hardware decoders output silence through WebAudio.
    if (!mediaEl) return false;
    const isLocalEl = Boolean(mediaEl.dataset && mediaEl.dataset.mpLocal === '1');
    if (!isLocalEl && (!IS_DESKTOP_EXT || mediaEl.mediaKeys)) return false;
    if (mediaEl.dataset && mediaEl.dataset.mpAdMuted === '1') return false;
    try {
      const AC = pageWin.AudioContext || pageWin.webkitAudioContext || window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!audioCtx) {
        try { audioCtx = new AC({ latencyHint: 'playback' }); }
        catch { audioCtx = new AC(); }
      }
      if (!eqFilters.length && audioCtx) {
        eqFilters = EQ_BAND_FREQS.map((f, idx) => {
          const biq = audioCtx.createBiquadFilter();
          biq.type = idx === 0 ? 'lowshelf' : (idx === EQ_BAND_FREQS.length - 1 ? 'highshelf' : 'peaking');
          biq.frequency.value = f;
          biq.Q.value = 1.05;
          return biq;
        });
        for (let i = 0; i < eqFilters.length - 1; i++) {
          eqFilters[i].connect(eqFilters[i + 1]);
        }

        spatialHeadShadowFilter = audioCtx.createBiquadFilter();
        spatialHeadShadowFilter.type = 'highshelf';
        spatialHeadShadowFilter.frequency.value = 3400;
        spatialHeadShadowFilter.gain.value = 0;
        eqFilters[eqFilters.length - 1].connect(spatialHeadShadowFilter);

        // Stereo Mid-Side Widener (Dolby Atmos) + Binaural ITD Delay (8D/Atmos) + StereoPanner
        msSplitterNode = audioCtx.createChannelSplitter(2);
        msMergerNode = audioCtx.createChannelMerger(2);
        msMidGainL = audioCtx.createGain();
        msMidGainR = audioCtx.createGain();
        msSideGainL = audioCtx.createGain();
        msSideGainR = audioCtx.createGain();
        spatialDelayL = typeof audioCtx.createDelay === 'function' ? audioCtx.createDelay(0.05) : null;
        spatialDelayR = typeof audioCtx.createDelay === 'function' ? audioCtx.createDelay(0.05) : null;
        spatialDepthGain = audioCtx.createGain();

        spatialHeadShadowFilter.connect(msSplitterNode);
        msSplitterNode.connect(msMidGainL, 0);
        msSplitterNode.connect(msMidGainR, 1);
        msSplitterNode.connect(msSideGainL, 0);
        msSplitterNode.connect(msSideGainR, 1);
        const mixL = audioCtx.createGain();
        const mixR = audioCtx.createGain();
        msMidGainL.connect(mixL);
        msSideGainR.connect(mixL);
        msMidGainR.connect(mixR);
        msSideGainL.connect(mixR);
        if (spatialDelayL && spatialDelayR) {
          mixL.connect(spatialDelayL);
          mixR.connect(spatialDelayR);
          spatialDelayL.connect(msMergerNode, 0, 0);
          spatialDelayR.connect(msMergerNode, 0, 1);
        } else {
          mixL.connect(msMergerNode, 0, 0);
          mixR.connect(msMergerNode, 0, 1);
        }

        spatialPannerNode = typeof audioCtx.createStereoPanner === 'function' ? audioCtx.createStereoPanner() : audioCtx.createGain();
        msMergerNode.connect(spatialDepthGain);
        spatialDepthGain.connect(spatialPannerNode);

        spatialDryGain = audioCtx.createGain();
        spatialWetGain = audioCtx.createGain();
        spatialConvolver = typeof audioCtx.createConvolver === 'function' ? audioCtx.createConvolver() : null;
        spatialDryGain.gain.value = 1;
        spatialWetGain.gain.value = 0;

        spatialCompressor = typeof audioCtx.createDynamicsCompressor === 'function' ? audioCtx.createDynamicsCompressor() : audioCtx.createGain();
        if (spatialCompressor.threshold) {
          spatialCompressor.threshold.value = -1;
          spatialCompressor.knee.value = 30;
          spatialCompressor.ratio.value = 1;
          spatialCompressor.attack.value = 0.01;
          spatialCompressor.release.value = 0.2;
        }

        masterGainNode = audioCtx.createGain();
        masterGainNode.gain.value = Math.max(0, Math.min(1, Number(PR.vol ?? 1)));

        spatialPannerNode.connect(spatialDryGain);
        spatialDryGain.connect(spatialCompressor);
        if (spatialConvolver) {
          spatialPannerNode.connect(spatialConvolver);
          spatialConvolver.connect(spatialWetGain);
          spatialWetGain.connect(spatialCompressor);
        }
        spatialCompressor.connect(masterGainNode);
        masterGainNode.connect(audioCtx.destination);
      }
      if (audioCtx && !wiredMediaMap.has(mediaEl) && !mediaEl.mediaKeys && typeof audioCtx.createMediaElementSource === 'function') {
        const spAp = SP_MEDIA.streamerPlayer?._audioProcessor;
        if (spAp && spAp._mediaElementSource?.mediaElement === mediaEl && spAp._audioContext) {
          wiredMediaMap.set(mediaEl, null);
        } else {
          const srcNode = audioCtx.createMediaElementSource(mediaEl);
          srcNode.connect(eqFilters[0] || masterGainNode || audioCtx.destination);
          wiredMediaMap.set(mediaEl, srcNode);
        }
      }
      resumeAudioContextSafe();
      return Boolean(audioCtx);
    } catch {
      return false;
    }
  }

  function applyEqAndFxSettings() {
    const preset = getActiveEqBands();
    const isPara = PR.eqMode === 'parametric';
    const pBands = isPara ? getParametricBands() : null;
    const spatialMode = ['8d', '3d', 'atmos'].includes(PR.spatialMode) ? PR.spatialMode : 'off';
    const bassBoostDb = PR.bassBoost ? 6.0 : 0;
    const atmosExtra = spatialMode === 'atmos'
      ? [3.0, 2.0, -1.0, -1.5, 0.5, 1.2, 2.2, 2.8, 3.4, 3.6]
      : (spatialMode === '3d' ? [2.0, 1.2, 0.2, -0.4, 0.4, 1.0, 1.8, 2.2, 2.5, 2.0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const fxRequested = hasNonFlatAudioDsp() || Number(PR.crossfadeSec || 0) > 0;
    try {
      const desktopStreamEl = IS_DESKTOP_EXT && SP_MEDIA.audioEl && !SP_MEDIA.audioEl.mediaKeys ? SP_MEDIA.audioEl : null;
      if (fxRequested || audioCtx) {
        if (S.engine === 'local' && typeof A !== 'undefined' && A && typeof A.addEventListener === 'function') {
          ensureWebAudioPipeline(A);
        } else if (desktopStreamEl) {
          ensureWebAudioPipeline(desktopStreamEl);
        }
      }
      if (audioCtx && eqFilters.length) {
        eqFilters.forEach((f, i) => {
          if (isPara && pBands) {
            if (i < pBands.length) {
              f.type = pBands[i].type;
              f.frequency.value = pBands[i].freq;
              f.Q.value = pBands[i].q;
              f.gain.value = Math.max(-15, Math.min(15, pBands[i].gain + (i === 0 ? bassBoostDb : 0)));
            } else {
              f.type = 'peaking';
              f.frequency.value = EQ_BAND_FREQS[i] || 1000;
              f.Q.value = 1.05;
              f.gain.value = atmosExtra[i] || 0;
            }
          } else {
            f.type = i === 0 ? 'lowshelf' : (i === EQ_BAND_FREQS.length - 1 ? 'highshelf' : 'peaking');
            f.frequency.value = EQ_BAND_FREQS[i] || 1000;
            f.Q.value = 1.05;
            const bbAdd = i === 0 ? bassBoostDb : (i === 1 ? bassBoostDb * 0.7 : (i === 2 ? bassBoostDb * 0.35 : 0));
            f.gain.value = Math.max(-15, Math.min(15, (preset[i] || 0) + bbAdd + (atmosExtra[i] || 0)));
          }
        });
        audioCtx.destination.channelCount = PR.monoAudio ? 1 : Math.min(2, audioCtx.destination.maxChannelCount || 2);

        if (msMidGainL && msMidGainR && msSideGainL && msSideGainR) {
          const wide = (spatialMode === 'atmos' || spatialMode === '3d') && !PR.monoAudio;
          const direct = spatialMode === 'atmos' && !PR.monoAudio ? 1.28 : (spatialMode === '3d' && !PR.monoAudio ? 1.18 : 1.0);
          const cross = spatialMode === 'atmos' && !PR.monoAudio ? -0.32 : (spatialMode === '3d' && !PR.monoAudio ? -0.22 : 0.0);
          msMidGainL.gain.value = direct;
          msMidGainR.gain.value = direct;
          msSideGainL.gain.value = cross;
          msSideGainR.gain.value = cross;
        }
        if (spatialDelayL && spatialDelayR && spatialMode !== '8d') {
          spatialDelayL.delayTime.value = 0;
          spatialDelayR.delayTime.value = !PR.monoAudio
            ? (spatialMode === 'atmos' ? 0.0055 : (spatialMode === '3d' ? 0.0038 : 0))
            : 0;
        }
        if (spatialDepthGain && spatialMode !== '8d') {
          spatialDepthGain.gain.value = (spatialMode === 'atmos' || spatialMode === '3d') ? 1.06 : 1.0;
        }

        if (spatialConvolver && spatialDryGain && spatialWetGain) {
          if ((spatialMode === '8d' || spatialMode === '3d' || spatialMode === 'atmos') && !PR.monoAudio) {
            if (lastBuiltIrMode !== spatialMode || !spatialConvolver.buffer) {
              const ir = buildSpatialImpulseBuffer(audioCtx, spatialMode);
              if (ir) {
                spatialConvolver.buffer = ir;
                lastBuiltIrMode = spatialMode;
              }
            }
            spatialDryGain.gain.value = spatialMode === '8d' ? 0.84 : (spatialMode === '3d' ? 0.88 : 0.90);
            spatialWetGain.gain.value = spatialMode === '8d' ? 0.28 : (spatialMode === '3d' ? 0.24 : 0.22);
          } else {
            spatialDryGain.gain.value = 1.0;
            spatialWetGain.gain.value = 0.0;
          }
        }

        if (spatialCompressor && spatialCompressor.threshold) {
          if (spatialMode === 'atmos') {
            spatialCompressor.threshold.value = -15;
            spatialCompressor.knee.value = 16;
            spatialCompressor.ratio.value = 3.0;
            spatialCompressor.attack.value = 0.007;
            spatialCompressor.release.value = 0.15;
          } else if (PR.eqPreset === 'bass' || PR.bassBoost) {
            spatialCompressor.threshold.value = -9;
            spatialCompressor.knee.value = 20;
            spatialCompressor.ratio.value = 2.0;
          } else {
            spatialCompressor.threshold.value = -1;
            spatialCompressor.knee.value = 30;
            spatialCompressor.ratio.value = 1;
          }
        }

        const web8dAllowed = S.engine === 'local' || (IS_DESKTOP_EXT && Boolean(SP_MEDIA.audioEl && !SP_MEDIA.audioEl.mediaKeys && wiredMediaMap.get(SP_MEDIA.audioEl)));
        if (spatialMode === '8d' && !PR.monoAudio && web8dAllowed) {
          startSpatial8dOrbit();
        } else {
          stopSpatial8dOrbit();
        }
      }
      if (pageWin.AndroidMedia) {
        try {
          if (typeof pageWin.AndroidMedia.applyNativeAudioFxCustom === 'function') {
            pageWin.AndroidMedia.applyNativeAudioFxCustom(
              String(PR.eqPreset || 'flat'),
              Boolean(PR.bassBoost),
              spatialMode,
              JSON.stringify(preset),
              String(PR.audio8dSpeed || 'normal'),
              !isCurrentPaused()
            );
          } else if (typeof pageWin.AndroidMedia.applyNativeAudioFx === 'function') {
            pageWin.AndroidMedia.applyNativeAudioFx(String(PR.eqPreset || 'flat'), Boolean(PR.bassBoost), spatialMode);
          }
        } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
  }

  function getNativeAudioPipelineTelemetry() {
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getAudioPipelineJson === 'function') {
        const raw = pageWin.AndroidMedia.getAudioPipelineJson();
        if (raw) return JSON.parse(raw);
      }
    } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
    return null;
  }

  function getAudioPipelineReport(track) {
    const t = track || getCurrentTrack() || {};
    const nat = getNativeAudioPipelineTelemetry();
    const bands = getActiveEqBands();
    const spatialMode = PR.spatialMode === '8d' ? '8d' : (PR.spatialMode === 'atmos' ? 'atmos' : 'off');
    const isLocalEngine = S.engine === 'local';
    const sa = isLocalEngine ? A : getSpotifyAudioEl();
    const srcKind = t.source === 'regional' ? `Regional ${t.region || 'PK'} Stream` : (t.source === 'local' ? 'Local Audio File' : 'Spotify Streaming');
    const fmtLabel = t.source === 'local'
      ? String(t.mime || t.ext || (t.name || '').split('.').pop() || 'Audio File').toUpperCase()
      : (t.source === 'regional' ? 'AAC / MP3 Stream' : 'Widevine EME / Ogg-AAC');
    const outRate = nat?.outputSampleRateHz || audioCtx?.sampleRate || 48000;
    const srcRate = t.sampleRate || (t.source === 'spotify' ? 44100 : (audioCtx?.sampleRate || 44100));
    const ctxRate = isLocalEngine ? (audioCtx?.sampleRate || outRate) : outRate;
    const frames = nat?.framesPerBuffer || 256;
    const chStr = PR.monoAudio ? 'Mono 1.0 (Summed)' : 'Stereo 2.0 (48k Frame Sync)';
    const spd = Number(S.speed || 1);
    const orbitDeg = isLocalEngine ? last8dAngleDeg : (nat?.orbitAngleDeg ?? 0);
    const orbitPan = isLocalEngine ? last8dPan : Number(nat?.orbitPan ?? 0);
    const panSide = orbitPan > 0.08 ? `R +${Math.round(orbitPan * 100)}%` : (orbitPan < -0.08 ? `L ${Math.round(orbitPan * 100)}%` : 'Center');

    const dspNodes = [];
    const eqSummary = EQ_BAND_LABELS.map((lbl, idx) => `${lbl}:${bands[idx] >= 0 ? '+' : ''}${Number(bands[idx] || 0).toFixed(1)}`).join(' · ');
    dspNodes.push(`5-Band EQ (${String(PR.eqPreset || 'flat').toUpperCase()}): ${eqSummary}`);
    if (PR.bassBoost) dspNodes.push('Bass Boost (+5.0 to +6.5 dB Low-Shelf)');
    if (spatialMode === '8d') {
      dspNodes.push(`8D Binaural Orbit (${String(PR.audio8dSpeed || 'normal').toUpperCase()}) · Azimuth ${orbitDeg}° · Pan ${panSide}${isLocalEngine && last8dItdUs ? ` · ITD ${last8dItdUs}µs` : ' · Dual-Ch HRTF Shadow'}`);
    } else if (spatialMode === 'atmos') {
      dspNodes.push(`Dolby Atmos Spatial (${isLocalEngine ? 'M/S Widener + Haas + Convolver' : 'Virtualizer + Presence Curve'})`);
    } else {
      dspNodes.push('Spatializer: Stereo Direct');
    }
    if (PR.crossfadeSec > 0) dspNodes.push(`Crossfade: ${PR.crossfadeSec}s`);

    return [
      {
        stage: 'Track Info',
        badge: fmtLabel,
        summary: `${t.title || 'No track loaded'} · ${t.artist || 'Unknown Artist'}`,
        detail: `${srcKind} · Duration ${fmt(getCurrentDuration())}${t.album ? ` · ${t.album}` : ''}`,
      },
      {
        stage: 'Decoder',
        badge: isLocalEngine ? (audioCtx ? 'MediaElement Float32' : 'HTMLAudio Decoder') : 'Widevine CDM AudioTrack',
        summary: isLocalEngine
          ? `Decoded ${chStr} (${sa?.readyState >= 2 ? 'Ready · Buffered' : 'Buffering'})`
          : `Hardware DRM Stream Decoder · ${chStr}`,
        detail: nat?.outputDevice ? `Routing -> ${nat.outputDevice}` : 'Active Web Audio / Media Pipeline',
      },
      {
        stage: 'Resampler',
        badge: `${(outRate / 1000).toFixed(1)} kHz`,
        summary: srcRate !== outRate
          ? `${(srcRate / 1000).toFixed(1)} kHz -> ${(ctxRate / 1000).toFixed(1)} kHz -> ${(outRate / 1000).toFixed(1)} kHz Sinc`
          : `Bit-Matched ${(outRate / 1000).toFixed(1)} kHz Pass-through`,
        detail: `Buffer ${frames} frames · Tempo ${spd}x · Pitch-preserved`,
      },
      {
        stage: 'DSP',
        badge: isLocalEngine
          ? (audioCtx ? 'WebAudio Float32' : 'Bypassed')
          : (nat?.backend || 'Native DSP'),
        summary: dspNodes[0],
        detail: dspNodes.slice(1).join(' | '),
      },
    ];
  }

  function renderPipelineStagesInto(container, track, updateOnly = false) {
    if (!container) return;
    const stages = getAudioPipelineReport(track);
    if (updateOnly) {
      const cardNodes = container.querySelectorAll('.pipe-stage');
      if (cardNodes.length === stages.length) {
        stages.forEach((st, idx) => {
          const card = cardNodes[idx];
          const b = card.querySelector('.pipe-badge');
          if (b && b.textContent !== st.badge) b.textContent = st.badge;
          const subs = card.querySelectorAll('.pipe-sub');
          if (subs[0] && subs[0].textContent !== st.summary) subs[0].textContent = st.summary;
          if (subs[1] && st.detail && subs[1].textContent !== st.detail) subs[1].textContent = st.detail;
        });
        const liveTxt = container.querySelector('.pipe-live-chip span:last-child');
        const nextLbl = PR.spatialMode === '8d' ? '8D LIVE' : 'CONNECTED';
        if (liveTxt && liveTxt.textContent !== nextLbl) liveTxt.textContent = nextLbl;
        return;
      }
    }
    const connLabels = ['PCM / Bitstream', 'Sample Sync', 'Float32 DSP'];
    clearEl(container);
    container.appendChild(el('div', { className: 'pipe-title' }, [
      el('span', { text: 'Audio Signal Flow' }),
      el('span', { className: 'pipe-live-chip' }, [
        el('span', { className: 'pipe-live-dot' }),
        el('span', { text: PR.spatialMode === '8d' ? '8D LIVE' : 'CONNECTED' }),
      ]),
    ]));
    stages.forEach((st, idx) => {
      const stageEl = el('div', {
        className: 'pipe-stage',
        style: `animation-delay:${idx * 70}ms`,
      }, [
        el('div', { className: 'pipe-stage-hd' }, [
          el('span', { className: 'pipe-stage-name', text: `${idx + 1}. ${st.stage}` }),
          el('span', { className: 'pipe-badge', text: st.badge }),
        ]),
        el('div', { className: 'pipe-sub', text: st.summary }),
        st.detail ? el('div', { className: 'pipe-sub', style: 'opacity:.74;margin-top:2px', text: st.detail }) : null,
      ]);
      container.appendChild(stageEl);
      if (idx < stages.length - 1) {
        container.appendChild(el('div', { className: 'pipe-conn' }, [
          el('div', { className: 'pipe-conn-line' }, [
            el('span', { className: 'pipe-flow-dot', style: `animation-delay:${idx * 0.28}s` }),
          ]),
          el('span', { className: 'pipe-conn-tag', text: connLabels[idx] || 'Signal' }),
        ]));
      }
    });
  }

  function buildLiveAudioPipelineCard(track) {
    const wrap = el('div', { className: 'pipe-wrap', id: 'mp-audio-pipeline-card' });
    renderPipelineStagesInto(wrap, track, false);
    stopSongInfoPipelineTimer();
    songInfoPipelineTimer = setInterval(() => {
      if (!wrap.isConnected) {
        stopSongInfoPipelineTimer();
        return;
      }
      renderPipelineStagesInto(wrap, track, true);
    }, 350);
    return wrap;
  }

  function reconnectAudioEngine(silent = false) {
    try {
      SP_MEDIA.adActive = false;
      SP_MEDIA.stallRecoveryCount = 0;
      stallWatchRecoveryAttempts = 0;
      stallWatchSinceTs = 0;
      SP_MEDIA.trackSwitchTs = 0;
      lastSpGainApplied = -1;
      if (typeof invalidatePlaybackBridges === 'function') invalidatePlaybackBridges();
      else if (typeof resetMwebBridgeRefs === 'function') resetMwebBridgeRefs();
      const b = getMwebBridges();
      if (typeof ensureDesktopPlayerSubscription === 'function') {
        ensureDesktopPlayerSubscription(true);
      }
      if (SP_MEDIA.streamerPlayer) {
        if (typeof SP_MEDIA.streamerPlayer.activateElement === 'function') Promise.resolve(SP_MEDIA.streamerPlayer.activateElement()).catch(() => { });
        else if (typeof SP_MEDIA.streamerPlayer._activateElement === 'function') Promise.resolve(SP_MEDIA.streamerPlayer._activateElement()).catch(() => { });
        setSpotifyStreamerVolume(SP_MEDIA.streamerPlayer, Number(PR.vol ?? 1));
      }
      if (b?.playerApi?._harmony) {
        if (typeof b.playerApi._harmony.activateElement === 'function') Promise.resolve(b.playerApi._harmony.activateElement()).catch(() => { });
        else if (typeof b.playerApi._harmony._activateElement === 'function') try { b.playerApi._harmony._activateElement(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }
      const hSt = b?.playerApi?.getState?.();
      if (SP_MEDIA.streamerPlayer && hSt?.item?.uri && /^spotify:track:/.test(hSt.item.uri) && typeof unwedgeSpotifyMseTrack === 'function') {
        const rpEl = SP_MEDIA.streamerPlayer._player;
        if (rpEl && rpEl.readyState === 0 && rpEl.networkState === 2) {
          unwedgeSpotifyMseTrack(hSt.item.uri, b.playerApi);
        }
      } else if (hSt?.isPaused === true && SP_MEDIA.intendedPlayTs > SP_MEDIA.explicitPauseTs && typeof b?.playerApi?.resume === 'function') {
        Promise.resolve(b.playerApi.resume()).catch(() => { });
      }
      applyEqAndFxSettings();
      resumeAudioContextSafe();
      pollSpotifyRuntime();
      if (!silent) toast('Audio engine reconnected');
      return true;
    } catch {
      return false;
    }
  }

  function exportLibraryBackup(format = 'json') {
    const pls = getAllPlaylists();
    const liked = getLikedTrackIds().map((id) => getTrack(id)).filter(Boolean);
    let body = '';
    if (format === 'm3u') {
      const lines = ['#EXTM3U'];
      for (const t of [...liked, ...S.tracks.slice(0, 200)]) {
        lines.push(`#EXTINF:${Math.round(t.dur || 180)},${t.artist || 'Artist'} - ${t.title || 'Track'}`);
        lines.push(t.uri || t.src || t.id);
      }
      body = lines.join('\n');
    } else {
      body = JSON.stringify({
        exportedAt: new Date().toISOString(),
        liked: liked.map((t) => ({ id: t.id, title: t.title, artist: t.artist, uri: t.uri })),
        playlists: pls.map((p) => ({ name: p.name, owner: p.owner, isLocal: Boolean(p.isLocal), ids: p.ids || [] })),
        stats: STATS,
      }, null, 2);
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
      pageWin.AndroidMedia.shareSong(`Lucent Backup (${format.toUpperCase()})`, body.slice(0, 6000), '');
      toast(`Backup ready (${format.toUpperCase()})`);
      return;
    }
    try {
      const blob = new Blob([body], { type: format === 'm3u' ? 'audio/x-mpegurl' : 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: `lucent-backup.${format}` });
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast(`Exported lucent-backup.${format}`);
    } catch { toast('Export prepared'); }
  }

  pageWin.__mpOnImageSaved = function (ok, fileName, err) {
    if (ok) toast(`Saved to Pictures/Lucent/${fileName || 'card.png'}`);
    else toast(err || 'Could not save image');
  };

  function openImageCardPreviewModal(title, dataUrl, fileName, caption) {
    if (!dataUrl) return toast('Could not render image');
    const previewImg = el('img', {
      src: dataUrl,
      alt: title,
      style: 'width:100%;max-height:54dvh;object-fit:contain;border-radius:16px;margin-bottom:14px;display:block;background:#0a0a0d',
    });
    const isNorm = Boolean(PR.peekWeb);
    const shareBtn = el('button', {
      type: 'button',
      className: isNorm ? 'btn-primary-green' : 'ch-btn',
      style: 'flex:1',
      text: 'Share Image',
    });
    shareBtn.addEventListener('click', () => {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareImageDataUrl === 'function') {
        pageWin.AndroidMedia.shareImageDataUrl(dataUrl, caption || title);
        toast('Opening share sheet…');
      } else if (navigator.share) {
        fetch(dataUrl).then((r) => r.blob()).then((b) => {
          const file = new File([b], fileName || 'lucent-card.png', { type: 'image/png' });
          navigator.share({ title, text: caption || title, files: [file] }).catch(() => { });
        }).catch(() => { });
      } else {
        toast('Save the image to share from device gallery');
      }
    });
    const saveBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-pill-btn' : 'ch-btn sec',
      style: 'flex:1',
      text: 'Save to Device',
    });
    saveBtn.addEventListener('click', () => {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.saveImageDataUrl === 'function') {
        pageWin.AndroidMedia.saveImageDataUrl(dataUrl, fileName || `lucent_${Date.now()}.png`);
      } else {
        const a = el('a', { href: dataUrl, download: fileName || 'lucent-card.png' });
        a.click();
        toast('Downloading PNG…');
      }
    });
    const nodes = [
      previewImg,
      el('div', { style: 'display:flex;gap:10px' }, [saveBtn, shareBtn]),
    ];
    if (isNorm && typeof openNormalModal === 'function') openNormalModal(title, nodes);
    else openModal(title, nodes);
  }

  async function renderLyricQuotePosterDataUrl(t, selectedLines) {
    const W = 820;
    const H = 1040;
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');
    if (!ctx) return '';
    const [c1, c2] = trackColors(t);
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, c1 || '#2c3e50');
    grad.addColorStop(0.55, '#121216');
    grad.addColorStop(1, c2 || '#0b0b0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.roundRect(42, 42, W - 84, H - 84, 34);
    ctx.fill();

    const covImg = await loadImageForCanvas(t.cover || '');
    if (covImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(78, 82, 86, 86, 16);
      ctx.clip();
      ctx.drawImage(covImg, 78, 82, 86, 86);
      ctx.restore();
    } else {
      ctx.fillStyle = '#27272e';
      ctx.beginPath();
      ctx.roundRect(78, 82, 86, 86, 16);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(String(t.title || 'Song').slice(0, 24), 184, 120);
    ctx.fillStyle = '#d4d4d8';
    ctx.font = '24px sans-serif';
    ctx.fillText(String(t.artist || 'Artist').slice(0, 32), 184, 156);

    const linesToDraw = (Array.isArray(selectedLines) && selectedLines.length ? selectedLines : [t.title || '♪']).slice(0, 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = linesToDraw.length >= 4 ? 'bold 34px sans-serif' : 'bold 42px sans-serif';
    const lineH = linesToDraw.length >= 4 ? 46 : 56;
    const maxW = W - 156;
    const wrapped = [];
    for (const rawL of linesToDraw) {
      const words = String(rawL || '').trim().split(/\s+/).filter(Boolean);
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width > maxW && cur) {
          wrapped.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) wrapped.push(cur);
      if (wrapped.length >= 11) break;
    }
    const blockH = wrapped.length * lineH;
    let y = Math.max(255, Math.round(540 - blockH / 2));
    const drawLines = wrapped.slice(0, 12);
    // Hang opening quote mark outside the left text edge so every line starts on one crisp edge
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    const qFont = linesToDraw.length >= 4 ? 'bold 50px Georgia, serif' : 'bold 62px Georgia, serif';
    ctx.font = qFont;
    ctx.textAlign = 'right';
    ctx.fillText('“', 70, y + 6);
    ctx.restore();
    drawLines.forEach((ln, idx) => {
      ctx.fillText(ln, 78, y);
      if (idx === drawLines.length - 1) {
        const endW = ctx.measureText(ln).width;
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.font = qFont;
        ctx.fillText('”', Math.min(W - 48, 78 + endW + 6), y + 6);
        ctx.restore();
      }
      y += lineH;
    });

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('Shared from Lucent', 78, H - 84);
    ctx.fillStyle = '#1ed760';
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('LUCENT', W - 78, H - 84);
    try { return cvs.toDataURL('image/png'); } catch { return ''; }
  }

  function shareLyricQuoteCard(track, lyricLine) {
    const t = track || getCurrentTrack();
    if (!t) return toast('Play a song first');
    const taKey = `${t.title}|${t.artist || ''}`;
    const fullKey = lyricsTrackKey(t) || taKey;
    const picked = lyrOverrides[taKey] || lyrCache.get(fullKey) || lyrCache.get(taKey);
    let parsedLines = [];
    if (picked && picked.text) {
      parsedLines = parseLyrics(picked.text);
    } else if (t.id && getCurrentTrack()?.id === t.id && Array.isArray(LY) && LY.length) {
      parsedLines = LY;
    }
    let allLines = parsedLines.map((l) => String(l.s || '').trim()).filter(Boolean);
    const startIdx = Math.max(0, activeLyricIdx || 0);
    const chosenIndices = new Set();
    if (lyricLine) {
      const idx = allLines.findIndex((s) => s === lyricLine);
      if (idx >= 0) chosenIndices.add(idx);
    }
    if (!chosenIndices.size && allLines.length) {
      for (let i = startIdx; i < Math.min(allLines.length, startIdx + 3); i++) chosenIndices.add(i);
    }

    const srcRow = el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:12px;color:var(--mut,#a1a1aa)' }, [
      el('span', { id: 'mp-share-lyr-prov', text: `Lyrics: ${picked?.label || (PR.lyrProv && PR.lyrProv !== 'auto' ? PR.lyrProv.toUpperCase() : 'Auto')}` }),
      el('button', {
        type: 'button',
        style: 'color:var(--ac,#1ed760);font-weight:700;font-size:12px;cursor:pointer',
        text: 'Switch provider ›',
      }),
    ]);
    srcRow.querySelector('button')?.addEventListener('click', () => {
      if (PR.peekWeb && typeof closeNormalModal === 'function') closeNormalModal();
      else closeModal();
      openLyricsChooserSheet();
    });

    const customInp = el('input', {
      type: 'text',
      className: PR.peekWeb ? 'spn-fld' : 'in',
      placeholder: 'Or type custom lyric quote…',
      value: allLines.length ? '' : (lyricLine || t.title),
      style: 'margin:0 0 10px',
    });
    const listWrap = el('div', { style: 'max-height:240px;overflow-y:auto;margin-bottom:12px;border-radius:12px;background:rgba(255,255,255,.04);padding:6px' });
    const countLbl = el('small', { style: 'display:block;color:var(--mut,#a1a1aa);margin-bottom:8px' });

    const refreshList = (autoScroll = false) => {
      clearEl(listWrap);
      for (const ci of Array.from(chosenIndices)) {
        if (ci < 0 || ci >= allLines.length) chosenIndices.delete(ci);
      }
      countLbl.textContent = allLines.length
        ? `Select 1–6 lyric lines (${chosenIndices.size} selected)`
        : 'Loading lyrics for selected provider…';
      let firstPickedRow = null;
      allLines.forEach((lineTxt, idx) => {
        const picked = chosenIndices.has(idx);
        const row = el('button', {
          type: 'button',
          style: `width:100%;display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;text-align:left;margin-bottom:4px;background:${picked ? 'rgba(255,255,255,0.14)' : 'transparent'};color:#fff;font-size:13.5px;line-height:1.3`,
        }, [
          el('span', {
            style: `width:18px;height:18px;border-radius:50%;border:1.5px solid ${picked ? '#fff' : 'rgba(255,255,255,.35)'};background:${picked ? '#fff' : 'transparent'};color:#000;display:grid;place-items:center;font-size:11px;font-weight:800;flex:none`,
            text: picked ? '✓' : '',
          }),
          el('span', { style: 'flex:1', text: lineTxt }),
        ]);
        if (picked && !firstPickedRow) firstPickedRow = row;
        row.addEventListener('click', () => {
          if (chosenIndices.has(idx)) {
            chosenIndices.delete(idx);
          } else {
            if (chosenIndices.size >= 6) return toast('Select up to 6 lines');
            chosenIndices.add(idx);
          }
          refreshList(false);
        });
        listWrap.appendChild(row);
      });
      if (autoScroll && firstPickedRow) {
        requestAnimationFrame(() => {
          try { firstPickedRow.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (_) {}
        });
      }
    };
    refreshList(true);

    const makeCardBtn = el('button', {
      type: 'button',
      className: PR.peekWeb ? 'btn-primary-green' : 'ch-btn',
      style: 'width:100%',
      text: 'Create Lyric Image',
    });
    makeCardBtn.addEventListener('click', async () => {
      const picked = allLines.length
        ? Array.from(chosenIndices).sort((a, b) => a - b).map((i) => allLines[i]).filter(Boolean)
        : [];
      const custom = (customInp.value || '').trim();
      const lines = custom ? [custom, ...picked] : (picked.length ? picked : [lyricLine || t.title]);
      makeCardBtn.disabled = true;
      makeCardBtn.textContent = 'Rendering Card…';
      const dataUrl = await renderLyricQuotePosterDataUrl(t, lines);
      makeCardBtn.disabled = false;
      makeCardBtn.textContent = 'Create Lyric Image';
      const safeSlug = String(t.title || 'lyrics').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 24);
      openImageCardPreviewModal('Lyric Quote Card', dataUrl, `lucent_lyrics_${safeSlug}.png`, `${t.title} – ${t.artist}`);
    });

    const modalNodes = [srcRow, countLbl, listWrap, customInp, makeCardBtn];
    if (!allLines.length) listWrap.style.display = 'none';
    if (!allLines.length && t.title) {
      queryLyricsProvider(PR.lyrProv || 'auto', t.title, t.artist || '', { trackId: getLyricsSpotifyTrackId(t) }).then((res) => {
        const best = res?.candidates?.[0] || null;
        if (best?.text && listWrap.isConnected) {
          const entry = { ...best, candidates: res.candidates || [] };
          lyrCache.set(fullKey, entry);
          lyrCache.set(taKey, entry);
          allLines = parseLyrics(best.text).map((l) => String(l.s || '').trim()).filter(Boolean);
          chosenIndices.clear();
          for (let i = 0; i < Math.min(allLines.length, 3); i++) chosenIndices.add(i);
          listWrap.style.display = '';
          const lbl = document.getElementById('mp-share-lyr-prov');
          if (lbl) lbl.textContent = `Lyrics: ${best.label || (PR.lyrProv || 'Auto')}`;
          refreshList();
        }
      }).catch(() => { });
    }
    if (PR.peekWeb && typeof openNormalModal === 'function') openNormalModal('Select Lyrics to Share', modalNodes);
    else openModal('Select Lyrics to Share', modalNodes);
  }

  function buildCacheLimitControl(onChanged) {
    const valMb = getCacheLimitMb();
    const st = getOfflineCacheStats();
    const statsLine = (limitMb, curSt) => `Cache Limit: ${formatSizeMbLabel(limitMb)} · Used ${formatSizeMbLabel(curSt.totalMb)} (${curSt.trackCount} files)`;
    const labelEl = el('small', {
      style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:6px',
      text: statsLine(valMb, st),
    });
    const range = el('input', {
      type: 'range',
      className: 'ch-range',
      min: '100',
      max: '4096',
      step: '50',
      value: String(Math.max(100, Math.min(4096, valMb))),
      'aria-label': 'Cache size limit in MB',
    });
    range.addEventListener('input', () => {
      syncRangePct(range);
      const next = Number(range.value) || 500;
      labelEl.textContent = statsLine(next, getOfflineCacheStats());
    });
    syncRangePct(range);
    range.addEventListener('change', () => {
      const next = Number(range.value) || 500;
      enforceCacheLimitMb(next, false);
      labelEl.textContent = statsLine(getCacheLimitMb(), getOfflineCacheStats());
      if (typeof onChanged === 'function') onChanged(next);
    });
    return el('div', { style: 'padding:10px 4px 14px' }, [labelEl, range]);
  }

  function buildQueueOrderFromState() {
    const curTrack = getCurrentTrack();
    const curId = curTrack?.id || (S.qi >= 0 ? S.queue[S.qi] : '') || '';
    const up = (S.upNext || []).filter((x) => x && x !== curId);
    const filtered = (S.queue || []).filter(Boolean);
    const curPos = curId ? filtered.indexOf(curId) : -1;
    let tailContext = [];
    if (curPos >= 0 && filtered.length > 1) {
      tailContext = [...filtered.slice(curPos + 1), ...filtered.slice(0, curPos)];
    } else if (Array.isArray(S.spLiveNextIds) && S.spLiveNextIds.length) {
      tailContext = S.spLiveNextIds.filter((x) => x && x !== curId);
    } else if (curPos >= 0) {
      tailContext = filtered.slice(curPos + 1);
    }
    const main = curId ? [curId, ...tailContext] : [...tailContext];
    const headId = curId || tailContext[0] || '';
    const all = headId ? [headId, ...up, ...tailContext] : [...up, ...tailContext];
    return {
      headId,
      hasCurHead: Boolean(headId),
      upStart: headId ? 1 : 0,
      up,
      main,
      all,
    };
  }

  function commitReorderedQueueList(newAllIds, upCount, upStart = 0) {
    const curId = getCurrentTrack()?.id || '';
    const safeStart = Math.max(0, Math.min(upStart, newAllIds.length));
    const clampedUp = Math.max(0, Math.min(upCount, newAllIds.length - safeStart));
    if (clampedUp === 0) {
      S.upNext = [];
      S.queue = [...newAllIds];
    } else {
      S.upNext = newAllIds.slice(safeStart, safeStart + clampedUp);
      S.queue = [...newAllIds.slice(0, safeStart), ...newAllIds.slice(safeStart + clampedUp)];
    }
    if ((S.shuffleMode || 'off') === 'off') {
      S.origQueue = [...S.queue];
    }
    if (curId && S.queue.includes(curId)) {
      S.qi = S.queue.indexOf(curId);
    } else if (S.qi >= S.queue.length) {
      S.qi = Math.max(0, S.queue.length - 1);
    }
    savePlaybackResumeState(true);
  }

  function makeQueueReorderList(containerEl, opts = {}) {
    if (!containerEl) return;

    const shufMode = S.shuffleMode || 'off';
    const repMode = S.rep || 0;
    const state = buildQueueOrderFromState();
    const overflowTail = state.all.slice(42);
    const orderedIds = state.all.slice(0, 42);
    const upStart = state.upStart || 0;
    const curTrack = getCurrentTrack();
    const hasCurSec = Boolean(curTrack && state.hasCurHead && orderedIds[0] === curTrack.id);
    const nextIds = hasCurSec ? orderedIds.slice(1) : orderedIds;
    const upBoundary = Math.min(state.up.length, nextIds.length);
    const curId = curTrack?.id || '';
    const nextHeadId = curId || nextIds[0] || '';
    const qSig = `${curId}|${nextIds.join(',')}|${upBoundary}|${shufMode}|${repMode}|${opts.headClass || 'qh'}`;

    const mkShufBtnIcon = (btn, mode) => {
      clearEl(btn);
      btn.appendChild(svgIc(mode === 'smart' ? 'spShuffleSmart' : 'spShuffle'));
      btn.className = mode !== 'off' ? 'on' : '';
      btn.setAttribute('data-q-shuf', mode);
      btn.setAttribute('aria-label', SHUFFLE_LABELS[mode] || 'No Shuffle');
      btn.title = SHUFFLE_LABELS[mode] || 'No Shuffle';
      btn.style.color = mode === 'smart' ? '#4aa3ff' : '';
    };
    const mkRepBtnIcon = (btn, mode) => {
      clearEl(btn);
      btn.appendChild(svgIc(mode === 2 ? 'spRepeatOnce' : 'spRepeat'));
      btn.className = mode ? 'on' : '';
      btn.setAttribute('data-q-rep', String(mode || 0));
      const repLbl = ['Repeat off', 'Repeat all', 'Repeat one'][mode || 0];
      btn.setAttribute('aria-label', repLbl);
      btn.title = repLbl;
    };

    let qState = containerEl._mpQState;
    if (!qState || !qState.listWrap || qState.listWrap.parentNode !== containerEl || qState.headClass !== (opts.headClass || 'qh')) {
      clearEl(containerEl);
      const shufBtn = el('button', { type: 'button' });
      mkShufBtnIcon(shufBtn, shufMode);
      shufBtn.addEventListener('click', () => {
        cycleShuffleMode();
        makeQueueReorderList(containerEl, { ...opts, force: true });
      });

      const rpBtn = el('button', { type: 'button' });
      mkRepBtnIcon(rpBtn, repMode);
      rpBtn.addEventListener('click', () => {
        ACT.rep();
        makeQueueReorderList(containerEl, { ...opts, force: true });
      });

      const clearTopBtn = el('button', {
        type: 'button',
        className: 'q-clear-top',
        'data-q-clr-top': '1',
        text: 'Clear all',
      });
      clearTopBtn.addEventListener('click', () => clearUpcomingQueue());

      const headEl = el('div', { className: opts.headClass || 'qh', 'data-q-head': '1' }, [shufBtn, rpBtn]);
      const curHdEl = el('div', { className: 'q-sec-hd', text: 'Currently Playing' });
      const curWrapEl = el('div', { className: 'q-cur-wrap' });
      const dividerEl = el('div', { className: 'q-sec-divider', 'aria-hidden': 'true' });
      const nextCountEl = el('span', { style: 'opacity:.7;font-weight:600' });
      const nextHdEl = el('div', { className: 'q-sec-hd' }, [
        el('span', { text: 'Next Songs' }),
        el('div', { style: 'display:inline-flex;align-items:center;gap:8px' }, [nextCountEl, clearTopBtn]),
      ]);
      const emptyEl = el('p', { style: 'color:var(--mut,#b3b3b3);padding:14px 4px;font-size:14px;display:none', text: 'No upcoming songs in queue.' });
      const listWrap = el('div', { className: 'q-drag-list', 'data-q-list': '1' });
      const clearFootBtn = el('button', {
        type: 'button',
        className: 'q-clear-foot',
        'data-q-clr': '1',
        text: 'Clear up next',
      });
      clearFootBtn.addEventListener('click', () => {
        clearUpcomingQueue();
      });

      containerEl.appendChild(headEl);
      containerEl.appendChild(curHdEl);
      containerEl.appendChild(curWrapEl);
      containerEl.appendChild(dividerEl);
      containerEl.appendChild(nextHdEl);
      containerEl.appendChild(emptyEl);
      containerEl.appendChild(listWrap);
      containerEl.appendChild(clearFootBtn);

      qState = {
        headClass: opts.headClass || 'qh',
        headEl,
        shufBtn,
        rpBtn,
        curHdEl,
        curWrapEl,
        dividerEl,
        nextHdEl,
        nextCountEl,
        clearTopBtn,
        emptyEl,
        listWrap,
        clearFootBtn,
        orderedIds: [],
        overflowTail: [],
        upStart,
        upBoundary: 0,
        prevHeadId: '',
        sig: '',
        onReorder: opts.onReorder,
      };
      containerEl._mpQState = qState;
    } else {
      if (!opts.force && qState.sig === qSig) return;
      qState.onReorder = opts.onReorder;
      mkShufBtnIcon(qState.shufBtn, shufMode);
      mkRepBtnIcon(qState.rpBtn, repMode);
    }

    const listWrap = qState.listWrap;
    const prevHeadId = qState.prevHeadId;
    qState.orderedIds = [...nextIds];
    qState.overflowTail = overflowTail;
    qState.upStart = hasCurSec ? 1 : 0;
    qState.upBoundary = upBoundary;
    qState.prevHeadId = nextHeadId;
    qState.sig = qSig;

    clearEl(qState.curWrapEl);
    if (hasCurSec && curTrack) {
      qState.curHdEl.style.display = '';
      qState.curWrapEl.style.display = '';
      qState.dividerEl.style.display = '';
      const curCv = makeCv(curTrack);
      const curRow = el('div', { className: 'q-drag-row on cur', 'data-track-id': curTrack.id }, [
        el('div', { className: 'q-drag-main', style: 'padding-left:4px' }, [
          curCv,
          el('div', { className: 'q-drag-meta' }, [
            el('b', { text: curTrack.title }),
            el('small', { text: `Now Playing · ${curTrack.artist || 'Spotify'}` }),
          ]),
        ]),
      ]);
      curRow.addEventListener('click', () => ACT.play());
      qState.curWrapEl.appendChild(curRow);
    } else {
      qState.curHdEl.style.display = 'none';
      qState.curWrapEl.style.display = 'none';
      qState.dividerEl.style.display = 'none';
    }

    const totalNext = nextIds.length + overflowTail.length;
    qState.nextCountEl.textContent = totalNext ? `${totalNext} song${totalNext === 1 ? '' : 's'}` : '';
    if (qState.clearTopBtn) {
      qState.clearTopBtn.disabled = totalNext === 0;
      qState.clearTopBtn.style.display = totalNext > 0 ? '' : 'none';
    }
    qState.clearFootBtn.disabled = totalNext === 0;
    qState.clearFootBtn.style.display = nextIds.length ? '' : 'none';

    if (!nextIds.length) {
      clearEl(listWrap);
      qState.emptyEl.style.display = 'block';
      return;
    }
    qState.emptyEl.style.display = 'none';

    let dragState = null;
    let autoScrollRaf = 0;
    const stopAutoScroll = () => {
      if (autoScrollRaf && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(autoScrollRaf);
      }
      autoScrollRaf = 0;
    };

    const syncLiveRowIndices = () => {
      const liveRows = Array.from(listWrap.querySelectorAll('.q-drag-row:not(.q-exiting):not(.q-exiting-prep)'));
      liveRows.forEach((node, i) => {
        node._mpIdx = i;
        node._mpIsUp = i < qState.upBoundary;
        const gb = node.querySelector('.q-grip');
        if (gb) gb.setAttribute('data-q-grip', String(i));
      });
    };

    const getMinDragIdx = () => 0;

    const removeQueueRow = (rowNode) => {
      if (!rowNode || rowNode.classList.contains('cur')) return;
      const trackId = rowNode._mpId || rowNode.dataset?.qId || '';
      const rowIdx = Number(rowNode._mpIdx);
      if (rowNode._mpIsUp) {
        if (rowIdx >= 0 && S.upNext[rowIdx] === trackId) {
          S.upNext.splice(rowIdx, 1);
        } else {
          const fallbackUp = S.upNext.indexOf(trackId);
          if (fallbackUp >= 0) S.upNext.splice(fallbackUp, 1);
        }
      } else {
        const startAt = Math.max(0, (S.qi || 0) + 1);
        let qIdx = S.queue.indexOf(trackId, startAt);
        if (qIdx < 0 && S.queue.length > 0 && S.queue[S.qi] !== trackId) {
          qIdx = S.queue.indexOf(trackId);
        }
        if (qIdx >= 0) {
          S.queue.splice(qIdx, 1);
          if (qIdx < S.qi) S.qi = Math.max(0, S.qi - 1);
        }
        if (Array.isArray(S.origQueue) && S.origQueue.length) {
          const oIdx = S.origQueue.lastIndexOf(trackId);
          if (oIdx >= 0 && oIdx !== S.qi) S.origQueue.splice(oIdx, 1);
        }
      }
      savePlaybackResumeState(true);
      haptic('light');
      makeQueueReorderList(containerEl, { ...opts, force: true });
      if (typeof qState.onReorder === 'function') qState.onReorder(qState.orderedIds);
    };

    const swapPositions = (fromIdx, toIdx) => {
      const ids = qState.orderedIds;
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= ids.length || toIdx >= ids.length) return false;
      const moved = ids.splice(fromIdx, 1)[0];
      ids.splice(toIdx, 0, moved);
      const rows = Array.from(listWrap.querySelectorAll('.q-drag-row:not(.q-exiting):not(.q-exiting-prep)'));
      const movedNode = rows[fromIdx];
      const displacedNode = rows[toIdx];
      const refNode = fromIdx < toIdx ? displacedNode?.nextSibling : displacedNode;
      if (movedNode) listWrap.insertBefore(movedNode, refNode || null);
      if (displacedNode && dragState) {
        const shiftPx = (fromIdx < toIdx ? 1 : -1) * (dragState.rowHeight || 56);
        displacedNode.style.transition = 'none';
        displacedNode.style.transform = `translate3d(0, ${shiftPx}px, 0)`;
        void displacedNode.offsetHeight;
        displacedNode.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
        displacedNode.style.transform = '';
      }
      syncLiveRowIndices();
      const activeHeadId = getCurrentTrack()?.id || '';
      const mergedAll = activeHeadId ? [activeHeadId, ...ids, ...(qState.overflowTail || [])] : [...ids, ...(qState.overflowTail || [])];
      commitReorderedQueueList(mergedAll, qState.upBoundary, activeHeadId ? 1 : 0);
      qState.sig = `${activeHeadId}|${ids.join(',')}|${qState.upBoundary}|${S.shuffleMode || 'off'}|${S.rep || 0}|${qState.headClass}`;
      haptic('light');
      if (typeof qState.onReorder === 'function') qState.onReorder(ids);
      return true;
    };

    const createRowEl = (tr) => {
      const cv = makeCv(tr);
      try {
        const cvImg = cv && cv.querySelector('img');
        if (cvImg) {
          cvImg.loading = 'lazy';
          cvImg.decoding = 'async';
        }
      } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      const bEl = el('b', { text: tr.title });
      const smEl = el('small', { text: tr.artist || 'Spotify' });
      const remBtn = el('button', {
        type: 'button',
        className: 'q-rem',
        'aria-label': `Remove ${tr.title} from queue`,
      }, [svgIcSize('spX', 14)]);
      remBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        removeQueueRow(rowEl);
      });
      const mainBtn = el('button', { type: 'button', className: 'q-drag-main' }, [
        cv,
        el('div', { className: 'q-drag-meta' }, [bEl, smEl]),
      ]);
      const gripBtn = el('button', {
        type: 'button',
        className: 'q-grip',
        'data-q-grip': '0',
        'aria-label': `Drag to reorder ${tr.title}`,
      }, [svgIc('grip')]);

      const rowEl = el('div', {
        className: 'q-drag-row',
        'data-q-id': tr.id,
        'data-track-id': tr.id,
      }, [remBtn, mainBtn, gripBtn]);
      rowEl._mpRem = remBtn;
      rowEl._mpTitleEl = bEl;
      rowEl._mpSubEl = smEl;
      rowEl._mpGrip = gripBtn;

      mainBtn.addEventListener('click', () => {
        const trackObj = getTrack(rowEl._mpId) || tr;
        if (rowEl._mpIsUp) {
          const upIdx = Math.max(0, Number(rowEl._mpIdx || 0));
          const curT = getCurrentTrack();
          if (curT?.id) pushPlayedHistory(curT.id);
          S.upNext = (S.upNext || []).slice(upIdx + 1);
          playResolvedTrackById(trackObj.id, {
            contextUri: S.activeContextUri || null,
            clearContext: !S.activeContextUri,
            oneOff: !S.activeContextUri,
          });
          refreshQueueViewsIfOpen();
          return;
        }
        const ctxMain = buildQueueOrderFromState().main;
        const jumpIdx = ctxMain.indexOf(trackObj.id);
        S._clearedQueueTrackUri = '';
        if (jumpIdx >= 0) {
          const keptUp = Array.isArray(S.upNext) ? [...S.upNext] : [];
          playIds(ctxMain, jumpIdx, { contextUri: S.activeContextUri || null, preserveOrder: true });
          if (keptUp.length) S.upNext = keptUp.filter((id) => id !== trackObj.id);
          savePlaybackResumeState(true);
          refreshQueueViewsIfOpen();
        } else {
          playOneOffTrack(trackObj);
        }
      });

      const getClientY = (ev) => ev?.touches?.[0]?.clientY ?? ev?.changedTouches?.[0]?.clientY ?? ev?.clientY ?? 0;

      const stepDragAtY = (y) => {
        if (!dragState || dragState.rowEl !== rowEl) return;
        const rowH = dragState.rowHeight || 56;
        const stepPx = Math.max(24, Math.min(60, rowH * 0.52));
        const maxLen = qState.orderedIds.length;
        let dy = y - dragState.anchorY;
        if (dy > stepPx && dragState.idx < maxLen - 1) {
          while (dy > stepPx && dragState.idx < maxLen - 1) {
            swapPositions(dragState.idx, dragState.idx + 1);
            dragState.idx += 1;
            dragState.anchorY += rowH;
            dy = y - dragState.anchorY;
          }
        } else if (dy < -stepPx && dragState.idx > 0) {
          while (dy < -stepPx && dragState.idx > 0) {
            swapPositions(dragState.idx, dragState.idx - 1);
            dragState.idx -= 1;
            dragState.anchorY -= rowH;
            dy = y - dragState.anchorY;
          }
        }
        const clampedDy = Math.max(-rowH, Math.min(rowH, dy));
        rowEl.style.transform = `translate3d(0, ${clampedDy.toFixed(1)}px, 0) scale(1.02)`;
      };

      const startDrag = (ev) => {
        const evKind = ev?.type?.startsWith('touch') ? 'touch' : 'pointer';
        if (dragState && dragState.kind !== evKind) return;
        if (ev.cancelable && typeof ev.preventDefault === 'function') ev.preventDefault();
        ev.stopPropagation();
        if (evKind === 'pointer' && typeof gripBtn.setPointerCapture === 'function' && ev.pointerId !== undefined) {
          try { gripBtn.setPointerCapture(ev.pointerId); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
        }
        const liveRows = Array.from(listWrap.querySelectorAll('.q-drag-row:not(.q-exiting):not(.q-exiting-prep)'));
        const curIdx = liveRows.indexOf(rowEl);
        if (curIdx < 0) return;
        const rectH = typeof rowEl.getBoundingClientRect === 'function' ? rowEl.getBoundingClientRect().height : 56;
        const startY = getClientY(ev);
        dragState = {
          kind: evKind,
          rowEl,
          idx: curIdx,
          anchorY: startY,
          lastY: startY,
          rowHeight: rectH || 56,
        };
        rowEl.classList.add('dragging');
        rowEl.style.transition = 'none';
        rowEl.style.transform = 'translate3d(0, 0, 0) scale(1.02)';
        haptic('medium');
      };

      const kickEdgeAutoScroll = () => {
        if (autoScrollRaf || !dragState || !containerEl) return;
        const scrollTick = () => {
          if (!dragState || dragState.rowEl !== rowEl) {
            autoScrollRaf = 0;
            return;
          }
          const cRect = containerEl.getBoundingClientRect();
          const edge = Math.min(64, Math.max(36, cRect.height * 0.2));
          let speed = 0;
          if (dragState.lastY > cRect.bottom - edge && containerEl.scrollTop + containerEl.clientHeight < containerEl.scrollHeight - 1) {
            speed = Math.min(7, 2 + ((dragState.lastY - (cRect.bottom - edge)) / edge) * 5);
          } else if (dragState.lastY < cRect.top + edge && containerEl.scrollTop > 1) {
            speed = -Math.min(7, 2 + (((cRect.top + edge) - dragState.lastY) / edge) * 5);
          }
          if (speed !== 0) {
            const beforeTop = containerEl.scrollTop;
            containerEl.scrollTop += speed;
            const actualDelta = containerEl.scrollTop - beforeTop;
            if (actualDelta !== 0) {
              dragState.anchorY -= actualDelta;
              stepDragAtY(dragState.lastY);
            }
          }
          autoScrollRaf = requestAnimationFrame(scrollTick);
        };
        autoScrollRaf = requestAnimationFrame(scrollTick);
      };

      const moveDrag = (ev) => {
        if (!dragState || dragState.rowEl !== rowEl) return;
        if (ev.cancelable && typeof ev.preventDefault === 'function') ev.preventDefault();
        const y = getClientY(ev);
        dragState.lastY = y;
        stepDragAtY(y);
        kickEdgeAutoScroll();
      };

      const endDrag = () => {
        if (!dragState || dragState.rowEl !== rowEl) return;
        stopAutoScroll();
        rowEl.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), background 150ms, box-shadow 150ms';
        rowEl.style.transform = '';
        rowEl.classList.remove('dragging');
        setTimeout(() => {
          if (!dragState || dragState.rowEl !== rowEl) rowEl.style.transition = '';
        }, 210);
        dragState = null;
      };

      gripBtn.addEventListener('pointerdown', startDrag);
      gripBtn.addEventListener('pointermove', moveDrag);
      gripBtn.addEventListener('pointerup', endDrag);
      gripBtn.addEventListener('pointercancel', endDrag);
      gripBtn.addEventListener('touchstart', startDrag, { passive: false });
      gripBtn.addEventListener('touchmove', moveDrag, { passive: false });
      gripBtn.addEventListener('touchend', endDrag, { passive: true });
      gripBtn.addEventListener('touchcancel', endDrag, { passive: true });

      gripBtn.addEventListener('keydown', (ev) => {
        const liveRows = Array.from(listWrap.querySelectorAll('.q-drag-row:not(.q-exiting):not(.q-exiting-prep)'));
        const curIdx = liveRows.indexOf(rowEl);
        const minIdx = getMinDragIdx();
        if (ev.key === 'ArrowUp' && curIdx > minIdx) {
          ev.preventDefault();
          swapPositions(curIdx, curIdx - 1);
        } else if (ev.key === 'ArrowDown' && curIdx >= minIdx && curIdx < qState.orderedIds.length - 1) {
          ev.preventDefault();
          swapPositions(curIdx, curIdx + 1);
        }
      });

      return rowEl;
    };

    // FLIP reconcile existing rows cleanly without flashing/rebuilding covers (animate only visible top rows for 60fps)
    listWrap.querySelectorAll('.q-exiting, .q-exiting-prep').forEach((n) => n.remove());
    const prevRows = Array.from(listWrap.querySelectorAll('.q-drag-row'));
    const hadRowsBefore = prevRows.length > 0;
    const firstTopByRow = new Map();
    const rowBuckets = new Map();
    const maxFlipRows = 16;
    prevRows.forEach((rEl, rIdx) => {
      rEl.classList.remove('q-now-enter');
      rEl.style.transition = 'none';
      rEl.style.transform = '';
      if (rIdx < maxFlipRows) firstTopByRow.set(rEl, rEl.getBoundingClientRect().top);
      const qid = rEl.dataset.qId || '';
      if (!rowBuckets.has(qid)) rowBuckets.set(qid, []);
      rowBuckets.get(qid).push(rEl);
    });

    const headSwitched = Boolean(hadRowsBefore && prevHeadId && nextHeadId && prevHeadId !== nextHeadId);
    let exitGhost = null;
    if (headSwitched && prevRows[0]?.dataset.qId === prevHeadId) {
      try {
        const exitH = Math.round(prevRows[0].getBoundingClientRect().height || 64);
        exitGhost = prevRows[0].cloneNode(true);
        exitGhost.classList.remove('on', 'cur', 'dragging', 'q-now-enter');
        exitGhost.classList.add('q-exiting-prep');
        exitGhost.style.maxHeight = `${exitH}px`;
      } catch {
        exitGhost = null;
      }
    }

    const desiredNodes = [];
    const enterNodes = [];
    let newHeadNode = null;
    if (exitGhost) desiredNodes.push(exitGhost);

    nextIds.forEach((id, idx) => {
      const tr = getTrack(id);
      if (!tr) return;
      const isUpNextRow = idx < upBoundary;
      const bucket = rowBuckets.get(id);
      let rowEl = bucket && bucket.length ? bucket.shift() : null;
      if (!rowEl) {
        rowEl = createRowEl(tr);
        if (hadRowsBefore && idx < maxFlipRows) {
          rowEl.classList.add('q-entering');
          enterNodes.push(rowEl);
        }
      }
      rowEl.classList.remove('on', 'cur');
      rowEl._mpIdx = idx;
      rowEl._mpIsUp = isUpNextRow;
      rowEl._mpId = tr.id;
      if (rowEl._mpTitleEl && rowEl._mpTitleEl.textContent !== tr.title) {
        rowEl._mpTitleEl.textContent = tr.title;
      }
      const nextSub = `${isUpNextRow ? 'Up Next · ' : ''}${tr.artist || 'Spotify'}`;
      if (rowEl._mpSubEl && rowEl._mpSubEl.textContent !== nextSub) {
        rowEl._mpSubEl.textContent = nextSub;
      }
      if (rowEl._mpRem) rowEl._mpRem.disabled = false;
      if (rowEl._mpGrip) {
        rowEl._mpGrip.disabled = false;
        rowEl._mpGrip.setAttribute('data-q-grip', String(idx));
      }
      desiredNodes.push(rowEl);
    });

    for (const leftovers of rowBuckets.values()) {
      for (const stale of leftovers) {
        try { stale.remove(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }
    }

    let cursor = listWrap.firstChild;
    for (const node of desiredNodes) {
      if (cursor === node) {
        cursor = cursor.nextSibling;
      } else {
        listWrap.insertBefore(node, cursor || null);
      }
    }
    while (cursor) {
      const next = cursor.nextSibling;
      if (!desiredNodes.includes(cursor)) {
        try { cursor.remove(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }
      cursor = next;
    }

    if (hadRowsBefore && (exitGhost || enterNodes.length || firstTopByRow.size)) {
      const flipRows = [];
      let visCheckIdx = 0;
      for (const node of desiredNodes) {
        if (node === exitGhost) continue;
        if (visCheckIdx++ >= maxFlipRows || !firstTopByRow.has(node)) {
          node.style.transition = '';
          continue;
        }
        const firstTop = firstTopByRow.get(node);
        const lastTop = node.getBoundingClientRect().top;
        const dy = firstTop - lastTop;
        if (Math.abs(dy) > 1 && Math.abs(dy) < 900) {
          node.style.transition = 'none';
          node.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
          flipRows.push(node);
        } else {
          node.style.transition = '';
        }
      }
      void listWrap.offsetHeight;
      const rafFn = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
      rafFn(() => {
        if (exitGhost && exitGhost.parentNode) {
          exitGhost.classList.remove('q-exiting-prep');
          exitGhost.classList.add('q-exiting');
          setTimeout(() => {
            try { if (exitGhost.parentNode) exitGhost.remove(); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
          }, 290);
        }
        if (newHeadNode) {
          setTimeout(() => {
            try { newHeadNode.classList.remove('q-now-enter'); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
          }, 600);
        }
        for (const r of enterNodes) {
          r.classList.remove('q-entering');
        }
        for (const r of flipRows) {
          r.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
          r.style.transform = '';
          setTimeout(() => {
            if (!dragState || dragState.rowEl !== r) r.style.transition = '';
          }, 280);
        }
      });
    }
  }

  function openArtistMoreModal(artistName, infoObj, hooks = {}, anchorEl = null) {
    const cleanName = String(artistName || 'Artist').split(',')[0].trim() || 'Artist';
    const isFol = isArtistFollowed(cleanName);
    const artistUrl = infoObj?.uri?.includes(':artist:') && infoObj.id
      ? `https://open.spotify.com/artist/${infoObj.id}`
      : '';
    const popItems = [
      { label: 'Play Top Songs', icon: 'spPlay', onClick: () => hooks.onPlay?.() },
      { label: 'Shuffle Artist', icon: 'spShuffle', onClick: () => hooks.onShuffle?.() },
      { label: isFol ? 'Unfollow Artist' : 'Follow Artist', icon: 'spArtist', onClick: () => hooks.onToggleFollow?.() },
      { label: 'Start Artist Radio', icon: 'radio', onClick: () => hooks.onRadio?.() },
      { sep: true },
      {
        label: 'Share Artist',
        sub: artistUrl ? 'Spotify link' : cleanName,
        icon: 'share',
        onClick: () => {
          if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
            pageWin.AndroidMedia.shareSong(cleanName, 'Artist', artistUrl);
          } else if (navigator.clipboard && artistUrl) {
            navigator.clipboard.writeText(artistUrl).then(() => toast('Artist link copied')).catch(() => toast(cleanName));
          } else {
            toast(`Share ${cleanName}`);
          }
        },
      },
    ];
    if (anchorEl && typeof openAnchoredPopMenu === 'function') {
      openAnchoredPopMenu(anchorEl, cleanName, popItems);
      return;
    }
    const rows = popItems.filter((it) => !it.sep).map((it) => makeModalLi(it.label, it.sub || '', () => { closeModal(); it.onClick(); }));
    openModal(cleanName, [el('div', { className: 'ch-grp' }, rows)]);
  }

  function buildArtistPageNode(artistName, opts = {}) {
    const cleanName = String(artistName || 'Artist').split(',')[0].trim() || 'Artist';
    const matchingTracks = S.tracks.filter((t) => trackMatchesArtistName(t, cleanName));
    const exactLeadTrack = matchingTracks.find((t) =>
      artistNamesMatch(String(t.artist || '').split(',')[0].trim(), cleanName)
    ) || null;
    const cachedArt = artistInfoCache.get(normalizeArtistKey(cleanName) || cleanName.toLowerCase());
    // ONLY use a verified real artist avatar — NEVER seed the hero PFP from a song's album cover!
    const realCachedImg = (cachedArt && !cachedArt.unverified && !cachedArt.imageIsFallback && cachedArt.image) ? cachedArt.image : '';
    const seedTrack = exactLeadTrack
      ? { ...exactLeadTrack, artist: cleanName }
      : { title: cleanName, artist: cleanName, cover: '' };
    const [ac1] = trackColors({ title: cleanName, cover: realCachedImg });

    const wrap = el('div', { className: opts.spn ? 'spn-artist-page' : 'ch-artist-page' });
    const backBtn = el('button', {
      type: 'button',
      className: opts.spn ? 'spn-round' : 'ch-pl-circle',
      'aria-label': 'Back',
    }, [svgIc(opts.spn ? 'spArrowLeft' : 'back')]);
    backBtn.addEventListener('click', () => {
      haptic('light');
      if (typeof opts.onBack === 'function') opts.onBack();
    });

    const verifiedBadgeEl = el('span', {
      className: 'ch-art-verified-dot',
      style: `display:${cachedArt && cachedArt.verified ? 'inline-flex' : 'none'}`,
      'aria-label': 'Verified Artist',
    }, [svgIc('spVerified')]);

    const listenersTxt = cachedArt && !cachedArt.unverified && cachedArt.monthlyListeners > 0
      ? `${cachedArt.monthlyListeners >= 1e6 ? `${(cachedArt.monthlyListeners / 1e6).toFixed(1)}M` : cachedArt.monthlyListeners.toLocaleString()} monthly listeners`
      : '';
    const listenersLabelEl = el('span', {
      text: listenersTxt || (matchingTracks.length ? `${matchingTracks.length} song${matchingTracks.length === 1 ? '' : 's'} in library` : 'Artist'),
    });
    const listenersRowEl = el('div', { className: 'ch-art-listeners-b' }, [
      svgIc('spArtist'),
      listenersLabelEl,
    ]);

    const dedupeTopTracks = (arr) => {
      const seen = new Set();
      const out = [];
      for (const tr of (arr || [])) {
        if (!tr || !tr.title) continue;
        const key = String(tr.title).toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim() || tr.id;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(tr);
      }
      return out;
    };
    let currentTopTracks = dedupeTopTracks(cachedArt?.topTracks?.length ? cachedArt.topTracks : matchingTracks);
    let currentAlbums = [...(cachedArt?.albums || [])];
    let currentSingles = [...(cachedArt?.singles || [])];
    let currentRelated = [...(cachedArt?.relatedArtists || [])];
    let currentInfo = cachedArt || null;
    let detailsLoading = Boolean(!isInvalidArtistName(cleanName) && (!cachedArt || (!cachedArt.albums?.length && !cachedArt.singles?.length)));
    let wikiBioText = '';
    let wikiBioRequested = false;
    let expandSongs = false;
    let expandAlbums = false;
    let expandSingles = false;

    const playArtistAll = (shuffled = false) => {
      const pool = currentTopTracks.length ? currentTopTracks : matchingTracks;
      const ids = pool.map((x) => x.id).filter(Boolean);
      if (!ids.length) return toast('No songs loaded yet for artist');
      const playList = [...ids];
      if (shuffled) {
        for (let i = playList.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [playList[i], playList[j]] = [playList[j], playList[i]];
        }
      }
      playIds(playList, 0);
    };

    const followBtn = el('button', {
      type: 'button',
      className: opts.spn ? `follow-pill ${isArtistFollowed(cleanName) ? 'following' : ''}` : `ch-art-pill-glass ${isArtistFollowed(cleanName) ? 'on' : ''}`.trim(),
      text: isArtistFollowed(cleanName) ? 'Following' : 'Follow',
    });
    const doToggleFollow = () => {
      haptic('light');
      const nowFol = toggleFollowArtist(cleanName, currentInfo?.uri || seedTrack.artistUri || '');
      followBtn.textContent = nowFol ? 'Following' : 'Follow';
      followBtn.className = opts.spn
        ? `follow-pill ${nowFol ? 'following' : ''}`
        : `ch-art-pill-glass ${nowFol ? 'on' : ''}`.trim();
      toast(nowFol ? `Following ${cleanName}` : `Unfollowed ${cleanName}`);
    };
    followBtn.addEventListener('click', doToggleFollow);

    const playBtn = el('button', {
      type: 'button',
      className: opts.spn ? 'detail-play-fab' : 'ch-art-pill-play',
      'aria-label': 'Play Artist',
    }, opts.spn ? [svgIc('spPlay')] : [svgIc('spPlay'), el('span', { text: 'Play' })]);
    playBtn.addEventListener('click', () => playArtistAll(S.shuffleMode && S.shuffleMode !== 'off'));

    const shufBtn = el('button', {
      type: 'button',
      className: opts.spn ? `icon-btn ${S.shuffleMode && S.shuffleMode !== 'off' ? 'active-green' : 'subdued'}` : 'ch-art-pill-glass',
      'aria-label': 'Shuffle Artist',
    }, opts.spn ? [svgIc(S.shuffleMode === 'smart' ? 'spShuffleSmart' : 'spShuffle')] : [svgIc('spShuffle'), el('span', { text: 'Shuffle' })]);
    shufBtn.addEventListener('click', () => {
      haptic('light');
      playArtistAll(true);
    });

    const openMenuFn = (anchorEl = null) => {
      haptic('light');
      openArtistMoreModal(cleanName, currentInfo, {
        onPlay: () => playArtistAll(false),
        onShuffle: () => playArtistAll(true),
        onToggleFollow: doToggleFollow,
        onRadio: () => {
          playArtistAll(true);
          toast(`${cleanName} Radio started`);
        },
      }, anchorEl);
    };

    const moreArtBtn = el('button', {
      type: 'button',
      className: opts.spn ? 'spn-round' : 'ch-pl-circle',
      'aria-label': 'Artist options',
    }, [svgIc('dots')]);
    moreArtBtn.addEventListener('click', (e) => { e.stopPropagation(); openMenuFn(moreArtBtn); });

    const spnShareBtn = el('button', { type: 'button', className: 'spn-round', style: 'background:rgba(0,0,0,0.45)', 'aria-label': 'Artist options' }, [svgIc('dots')]);
    spnShareBtn.addEventListener('click', (e) => { e.stopPropagation(); openMenuFn(spnShareBtn); });

    const heroFbEl = el('div', {
      className: 'ch-art-hero-fb',
      text: cleanName[0].toUpperCase(),
      style: realCachedImg ? 'display:none' : '',
    });

    const heroImgEl = opts.spn
      ? el('img', {
          className: 'artist-hero-img',
          alt: cleanName,
          referrerpolicy: 'no-referrer',
          src: realCachedImg || '',
          style: realCachedImg ? '' : 'display:none',
        })
      : null;
    if (heroImgEl) {
      heroImgEl.addEventListener('error', () => { heroImgEl.style.display = 'none'; });
      heroImgEl.addEventListener('load', () => { heroImgEl.style.display = ''; });
    }
    const heroImgBgEl = !opts.spn
      ? el('img', {
          className: 'ch-art-hero-bg',
          alt: cleanName,
          referrerpolicy: 'no-referrer',
          src: realCachedImg || '',
          style: realCachedImg ? '' : 'display:none',
        })
      : null;
    if (heroImgBgEl) {
      heroImgBgEl.crossOrigin = 'anonymous';
      heroImgBgEl.addEventListener('error', () => {
        heroImgBgEl.style.display = 'none';
        heroFbEl.style.display = '';
      });
      heroImgBgEl.addEventListener('load', () => {
        heroImgBgEl.style.display = '';
        heroFbEl.style.display = 'none';
        try {
          const cv = document.createElement('canvas');
          cv.width = 16;
          cv.height = 16;
          const ctx = cv.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(heroImgBgEl, 0, 0, 16, 16);
            const data = ctx.getImageData(0, 0, 16, 16).data;
            let r = 0, g = 0, b = 0, n = 0;
            for (let i = 0; i < data.length; i += 4) {
              const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
              if (lum < 24 || lum > 235) continue;
              r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
            }
            if (n > 0) {
              const rr = Math.round((r / n) * 0.44);
              const gg = Math.round((g / n) * 0.44);
              const bb = Math.round((b / n) * 0.50);
              const dom = `rgb(${rr}, ${gg}, ${bb})`;
              wrap.style.setProperty('--artist-bg', dom);
              hero.style.setProperty('--pl-c1', dom);
            }
          }
        } catch (_err) { /* keep sampled fallback */ }
      });
    }
    wrap.style.setProperty('--artist-bg', `color-mix(in srgb, ${ac1} 36%, #14161e)`);

    const hero = opts.spn
      ? el('div', { className: 'artist-hero', style: `background:linear-gradient(155deg,${ac1},#121212)` }, [
          heroImgEl,
          el('div', { className: 'artist-hero-overlay' }),
          el('div', { className: 'artist-hero-top' }, [backBtn, spnShareBtn]),
          el('div', { className: 'artist-hero-bottom' }, [
            el('div', { style: 'display:inline-flex;align-items:center;gap:6px' }, [
              verifiedBadgeEl,
              el('span', { style: 'font-size:12px;font-weight:700;color:#fff', text: cachedArt && cachedArt.verified ? 'Verified Artist' : '' }),
            ]),
            el('h1', { className: 'artist-name-xl', text: cleanName }),
          ]),
        ])
      : el('div', { className: 'ch-art-hero ch-art-hero-b', style: `--pl-c1:${ac1}` }, [
          heroFbEl,
          heroImgBgEl,
          el('div', { className: 'ch-art-hero-scrim' }),
          el('div', { className: 'ch-art-topbar' }, [backBtn, moreArtBtn]),
          el('div', { className: 'ch-art-name-row' }, [
            el('h1', { className: 'ch-art-name-b', text: cleanName }),
            verifiedBadgeEl,
          ]),
          listenersRowEl,
          el('div', { className: 'ch-art-pills-row' }, [
            playBtn,
            followBtn,
          ]),
        ]);
    wrap.appendChild(hero);

    if (opts.spn) {
      wrap.appendChild(el('div', { style: 'padding:4px 16px 10px;font-size:13px;color:var(--text-subdued)', id: 'spn-art-listeners', text: listenersTxt || 'Artist' }));
      wrap.appendChild(el('div', { className: 'artist-controls-bar' }, [
        el('div', { style: 'display:flex;align-items:center;gap:12px' }, [followBtn]),
        el('div', { style: 'display:flex;align-items:center;gap:10px' }, [shufBtn, playBtn]),
      ]));
    }

    const tracksWrap = el('div', { style: opts.spn ? 'padding:0 16px' : 'padding:2px 16px 0' });
    const albumsWrap = el('div', { style: opts.spn ? 'padding:12px 16px 0' : 'padding:8px 16px 0' });
    const singlesWrap = el('div', { style: opts.spn ? 'padding:12px 16px 0' : 'padding:8px 16px 0' });
    const relatedWrap = el('div', { style: opts.spn ? 'padding:14px 16px 0' : 'padding:12px 16px 0' });
    const bioCardWrap = el('div', { style: opts.spn ? 'padding:14px 16px 24px' : 'padding:12px 16px 24px' });

    const makeReleaseCard = (al, isSingle = false) => {
      const yearStr = al.releaseDate ? al.releaseDate.slice(0, 4) : '';
      const subStr = isSingle
        ? `${Number(al.totalTracks || 0) > 1 ? 'EP' : 'Single'}${yearStr ? ` · ${yearStr}` : ''}`
        : `${yearStr || 'Album'}${al.totalTracks ? ` · ${al.totalTracks} songs` : ''}`;
      const card = el('button', {
        type: 'button',
        className: opts.spn ? 'media-card' : 'ch-art-rel-card',
        style: opts.spn ? 'text-align:left' : '',
      }, [
        opts.spn
          ? el('div', { className: 'media-card-art-wrap' }, [al.image ? el('img', { className: 'media-card-art', src: al.image, alt: al.name }) : makeSpnCover(al.name, '', al.id)])
          : makeCv({ title: al.name, cover: al.image, id: al.id }),
        el('b', { className: opts.spn ? 'media-card-title' : '', text: al.name }),
        el('small', { className: opts.spn ? 'media-card-sub' : '', text: subStr }),
      ]);
      card.addEventListener('click', () => {
        haptic('light');
        if (al.uri) openCatalogEntryByMode({ ...al, type: 'album', title: al.name, subtitle: al.artist || cleanName, cover: al.image }, Boolean(opts.spn));
        else {
          const albumTracks = S.tracks.filter((x) => x.album && x.album.toLowerCase() === al.name.toLowerCase());
          if (albumTracks.length) playIds(albumTracks.map((x) => x.id), 0);
          else searchSpotifyTracks(`${cleanName} ${al.name}`).then((hits) => hits.length && playOneOffTrack(hits[0]));
        }
      });
      return card;
    };

    const makeSecHeader = (title, actionLabel = null, onAction = null) => {
      const children = [el('h3', { text: title })];
      if (actionLabel && typeof onAction === 'function') {
        const sa = el('button', { type: 'button', className: 'ch-art-see-all', text: actionLabel });
        sa.addEventListener('click', () => { haptic('light'); onAction(); });
        children.push(sa);
      }
      return el('div', { className: 'ch-art-sec-hdr' }, children);
    };

    const renderTracks = () => {
      clearEl(tracksWrap);
      tracksWrap.style.display = '';
      const ids = currentTopTracks.map((x) => x.id);
      if (!currentTopTracks.length) {
        tracksWrap.appendChild(makeSecHeader('Top Songs'));
        tracksWrap.appendChild(buildSkeletonRows(4));
        return;
      }
      const list = expandSongs ? currentTopTracks.slice(0, 20) : currentTopTracks.slice(0, 5);
      tracksWrap.appendChild(makeSecHeader(
        'Top Songs',
        currentTopTracks.length > 5 ? (expandSongs ? 'Show Less' : 'See All') : null,
        () => { expandSongs = !expandSongs; renderTracks(); }
      ));
      if (typeof opts.renderTracks === 'function') {
        opts.renderTracks(tracksWrap, list, ids);
        return;
      }
      list.forEach((tr, idx) => {
        const rowNode = opts.spn ? makeNormalTrackRow(tr, ids, null, idx + 1) : makeChordlyRow(tr, { ctxIds: ids });
        if (!opts.spn) {
          const smallEl = rowNode.querySelector('small');
          if (smallEl) smallEl.textContent = tr.album ? `${tr.album}` : (tr.artist || 'Single');
        }
        tracksWrap.appendChild(rowNode);
      });
    };

    const buildReleaseSkeletonRow = () => {
      const box = el('div', { className: opts.spn ? 'carousel-row' : 'ch-art-rel-row' });
      for (let i = 0; i < 3; i++) {
        box.appendChild(el('div', { className: 'mp-skel-card' }, [
          el('div', { className: 'mp-skel-box mp-skel-sq' }),
          el('div', { className: 'mp-skel-box', style: 'height:12px;width:82%;border-radius:6px' }),
          el('div', { className: 'mp-skel-box', style: 'height:10px;width:54%;border-radius:6px' }),
        ]));
      }
      return box;
    };

    const renderAlbums = () => {
      clearEl(albumsWrap);
      if (!currentAlbums.length) {
        if (detailsLoading) {
          albumsWrap.style.display = '';
          albumsWrap.appendChild(makeSecHeader('Albums'));
          albumsWrap.appendChild(buildReleaseSkeletonRow());
        } else {
          albumsWrap.style.display = 'none';
        }
        return;
      }
      albumsWrap.style.display = '';
      albumsWrap.appendChild(makeSecHeader(
        'Albums',
        currentAlbums.length > 2 ? (expandAlbums ? 'Show Less' : 'See All') : null,
        () => { expandAlbums = !expandAlbums; renderAlbums(); }
      ));
      const box = el('div', {
        className: expandAlbums ? 'ch-art-rel-grid' : (opts.spn ? 'carousel-row' : 'ch-art-rel-row'),
      });
      for (const al of currentAlbums.slice(0, 14)) {
        box.appendChild(makeReleaseCard(al, false));
      }
      albumsWrap.appendChild(box);
    };

    const renderSingles = () => {
      clearEl(singlesWrap);
      if (!currentSingles.length) {
        if (detailsLoading) {
          singlesWrap.style.display = '';
          singlesWrap.appendChild(makeSecHeader('Singles & EPs'));
          singlesWrap.appendChild(buildReleaseSkeletonRow());
        } else {
          singlesWrap.style.display = 'none';
        }
        return;
      }
      singlesWrap.style.display = '';
      singlesWrap.appendChild(makeSecHeader(
        'Singles & EPs',
        currentSingles.length > 2 ? (expandSingles ? 'Show Less' : 'See All') : null,
        () => { expandSingles = !expandSingles; renderSingles(); }
      ));
      const box = el('div', {
        className: expandSingles ? 'ch-art-rel-grid' : (opts.spn ? 'carousel-row' : 'ch-art-rel-row'),
      });
      for (const al of currentSingles.slice(0, 14)) {
        box.appendChild(makeReleaseCard(al, true));
      }
      singlesWrap.appendChild(box);
    };

    const renderRelated = () => {
      clearEl(relatedWrap);
      if (!currentRelated.length) { relatedWrap.style.display = 'none'; return; }
      relatedWrap.style.display = '';
      relatedWrap.appendChild(makeSecHeader('Fans also like'));
      const row = el('div', { className: opts.spn ? 'carousel-row' : 'hs', style: opts.spn ? 'padding:0' : '' });
      for (const ra of currentRelated.slice(0, 10)) {
        const card = el('button', { type: 'button', className: opts.spn ? 'media-card artist' : 'pc ch-artist-tile', style: opts.spn ? '' : 'width:106px;flex:none;text-align:center' }, [
          el('div', { className: opts.spn ? 'media-card-art-wrap circle' : '', style: opts.spn ? '' : 'width:88px;height:88px;border-radius:50%;overflow:hidden;margin:0 auto 6px;background:rgba(255,255,255,0.12)' }, [
            ra.image ? el('img', { className: opts.spn ? 'media-card-art' : '', style: opts.spn ? '' : 'width:100%;height:100%;object-fit:cover', src: ra.image, alt: ra.name, loading: 'lazy' }) : el('span', { style: 'display:grid;place-items:center;height:100%;font-weight:800', text: (ra.name || 'A')[0].toUpperCase() }),
          ]),
          el('p', null, [el('b', { text: ra.name })]),
        ]);
        card.addEventListener('click', () => {
          const infoObj = { uri: ra.uri, id: ra.id, name: ra.name, image: ra.image, imageIsFallback: !ra.image, monthlyListeners: ra.followers || 0, verified: true, bio: '' };
          if (opts.spn) openNormalArtistView(ra.name, infoObj);
          else openArtistPage(ra.name, infoObj);
        });
        row.appendChild(card);
      }
      relatedWrap.appendChild(row);
    };

    const maybeFetchWikiBio = () => {
      if (wikiBioRequested || isInvalidArtistName(cleanName)) return;
      wikiBioRequested = true;
      fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanName.replace(/\s+/g, '_'))}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const ext = String(d?.extract || '').trim();
          if (ext && d?.type !== 'disambiguation' && !/may refer to/i.test(ext) && /music|singer|rapper|band|artist|song|album|composer|producer|musician|vocalist|record/i.test(ext)) {
            wikiBioText = ext.length > 320 ? `${ext.slice(0, 317).replace(/\s+\S*$/, '')}…` : ext;
            if (wrap.parentNode) renderBioCard();
          }
        })
        .catch(() => { });
    };

    const renderBioCard = () => {
      clearEl(bioCardWrap);
      const rawBioRaw = String(currentInfo?.bio || '').trim();
      const isPlaceholderBio = !rawBioRaw || /verified spotify artist|spotify artist|available to stream/i.test(rawBioRaw) || (rawBioRaw.length < 44 && rawBioRaw.includes('·'));
      const rawBio = isPlaceholderBio ? '' : rawBioRaw;
      const lst = Number(currentInfo?.monthlyListeners || 0);
      if (!rawBio && !wikiBioText && !detailsLoading) maybeFetchWikiBio();
      const fallbackParts = [];
      if (currentAlbums.length) fallbackParts.push(`${currentAlbums.length} album${currentAlbums.length === 1 ? '' : 's'}`);
      if (currentSingles.length) fallbackParts.push(`${currentSingles.length} single${currentSingles.length === 1 ? '' : 's'} & EP${currentSingles.length === 1 ? '' : 's'}`);
      if (currentTopTracks.length) fallbackParts.push(`${currentTopTracks.length} top track${currentTopTracks.length === 1 ? '' : 's'}`);
      const bio = wikiBioText || rawBio || (fallbackParts.length ? `${cleanName} — featuring ${fallbackParts.join(', ')} available to stream now.` : rawBioRaw);
      if (!bio && !lst) { bioCardWrap.style.display = 'none'; return; }
      bioCardWrap.style.display = '';
      bioCardWrap.appendChild(makeSecHeader('About'));
      bioCardWrap.appendChild(el('div', {
        className: 'about-artist-card',
        style: opts.spn ? 'margin:0' : 'padding:16px;border-radius:16px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.10)',
      }, [
        ...(lst > 0 ? [el('div', { style: 'font-size:11px;font-weight:700;letter-spacing:.08em;color:rgba(255,255,255,0.62);margin-bottom:6px', text: `${lst.toLocaleString()} MONTHLY LISTENERS` })] : []),
        ...(bio ? [el('div', { style: 'font-size:13.5px;line-height:1.5;color:rgba(255,255,255,0.88)', text: bio })] : []),
      ]));
    };

    const renderSections = () => {
      renderTracks();
      renderAlbums();
      renderSingles();
      renderRelated();
      renderBioCard();
    };

    renderSections();
    wrap.appendChild(tracksWrap);
    wrap.appendChild(albumsWrap);
    wrap.appendChild(singlesWrap);
    wrap.appendChild(relatedWrap);
    wrap.appendChild(bioCardWrap);

    if (!isInvalidArtistName(cleanName) && typeof fetchArtistDetails === 'function') {
      fetchArtistDetails(seedTrack).then((info) => {
        detailsLoading = false;
        if (!info || !artistNamesMatch(info.name, cleanName) || !wrap.parentNode) {
          if (wrap.parentNode) renderSections();
          return;
        }
        currentInfo = info;
        if (info.uri) seedTrack.artistUri = info.uri;
        if (typeof info.followed === 'boolean') {
          followBtn.textContent = info.followed ? 'Following' : 'Follow';
          followBtn.className = opts.spn
            ? `follow-pill ${info.followed ? 'following' : ''}`
            : `ch-art-pill-glass ${info.followed ? 'on' : ''}`.trim();
        }
        if (info.image && !info.imageIsFallback) {
          if (opts.spn) {
            if (heroImgEl) {
              heroImgEl.src = info.image;
              heroImgEl.style.display = '';
            }
            hero.style.backgroundImage = `url("${info.image.replace(/"/g, '\\"')}")`;
          } else if (heroImgBgEl) {
            heroImgBgEl.src = info.image;
            heroImgBgEl.style.display = '';
            heroFbEl.style.display = 'none';
          }
        }
        verifiedBadgeEl.style.display = info.verified ? 'inline-flex' : 'none';
        if (info.monthlyListeners > 0) {
          const fmtLst = `${info.monthlyListeners >= 1e6 ? `${(info.monthlyListeners / 1e6).toFixed(1)}M` : info.monthlyListeners.toLocaleString()} monthly listeners`;
          listenersLabelEl.textContent = fmtLst;
          const spnLst = document.getElementById('spn-art-listeners');
          if (spnLst) spnLst.textContent = fmtLst;
        }
        if (Array.isArray(info.topTracks) && info.topTracks.length) {
          const merged = [...info.topTracks];
          for (const t of matchingTracks) {
            if (!merged.some((x) => x.id === t.id)) merged.push(t);
          }
          currentTopTracks = merged;
        }
        if (Array.isArray(info.albums) && info.albums.length) currentAlbums = info.albums;
        if (Array.isArray(info.singles) && info.singles.length) currentSingles = info.singles;
        if (Array.isArray(info.relatedArtists) && info.relatedArtists.length) currentRelated = info.relatedArtists;
        renderSections();
      }).catch(() => {
        detailsLoading = false;
        if (wrap.parentNode) renderSections();
      });
    }
    searchSpotifyTracks(cleanName).then((hits) => {
      if (!hits.length || !wrap.parentNode) return;
      const combined = [...currentTopTracks];
      for (const h of hits) {
        if (trackMatchesArtistName(h, cleanName) && !combined.some((x) => x.id === h.id)) {
          combined.push(h);
        }
      }
      if (combined.length > currentTopTracks.length && !currentInfo?.topTracks?.length) {
        currentTopTracks = combined;
        renderTracks();
      }
    }).catch(() => { });
    return wrap;
  }

  function openArtistPage(name, infoOpt = null) {
    if (!name) return;
    if (infoOpt && infoOpt.name) {
      const aKey = normalizeArtistKey(infoOpt.name) || infoOpt.name.toLowerCase();
      const prevCached = artistInfoCache.get(aKey);
      const validNewImg = Boolean(infoOpt.image && !infoOpt.imageIsFallback && infoOpt.verified);
      const mergedImg = (prevCached && !prevCached.imageIsFallback && prevCached.image)
        ? prevCached.image
        : (validNewImg ? infoOpt.image : '');
      if (!prevCached || infoOpt.verified || infoOpt.topTracks?.length) {
        artistInfoCache.set(aKey, {
          ...prevCached,
          ...infoOpt,
          image: mergedImg,
          imageIsFallback: !mergedImg,
        });
      }
    }
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.openArtist === 'function') {
      pageWin.__mpDesktopUi.openArtist(name, infoOpt);
      return;
    }
    S.openArtist = name;
    go('lib');
  }

  function fmtStatDur(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    if (s < 60) return `${s}s`;
    const mins = Math.round(s / 60);
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }

  let statsPeriodView = 'week';

  function shiftIsoDay(isoDay, deltaDays) {
    try {
      const [y, m, d] = String(isoDay).split('-').map(Number);
      const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
      dt.setUTCDate(dt.getUTCDate() + deltaDays);
      return dt.toISOString().slice(0, 10);
    } catch {
      return isoDay;
    }
  }

  function computePeriodStatsData(period = 'week') {
    const todayKey = todayIsoKey();
    // Authoritative external recap: use EXACT stats.fm snapshot when connected (never mix with stale local counts!)
    const sfm = (PR.statsfmEnabled && PR.statsfmSummary) ? PR.statsfmSummary : null;
    if (sfm) {
      const isWeek = period === 'week';
      const isYear = period === 'year';
      const hasLife = sfm.hasLifetime !== false;
      const useLife = !isWeek && hasLife;
      const pSec = useLife ? (Number(sfm.mins || 0) * 60) : (Number(sfm.weekMins || sfm.mins || 0) * 60);
      const pPlays = useLife ? Number(sfm.count || 0) : Number(sfm.weekCount || sfm.count || 0);
      const topA = (useLife ? (sfm.lifeTopArtists || sfm.topArtists) : (sfm.weekTopArtists || sfm.topArtists)) || [];
      const topT = (useLife ? (sfm.lifeTopTracks || sfm.topTracks) : (sfm.weekTopTracks || sfm.topTracks)) || [];
      if (PR.statsfmUsername && Date.now() - Number(PR.statsfmLastSyncTs || 0) > 60000 && typeof syncStatsFromStatsFm === 'function') {
        PR.statsfmLastSyncTs = Date.now();
        syncStatsFromStatsFm(PR.statsfmUsername).catch(() => {});
      }
      return {
        period,
        badge: `STATS.FM · @${PR.statsfmUsername || sfm.displayName || 'user'}`,
        subtitle: isWeek
          ? 'Synced from stats.fm (Last 4 Weeks)'
          : (useLife
            ? (isYear ? 'Synced from stats.fm (Lifetime — yearly split requires Plus export)' : 'Synced from stats.fm (Lifetime)')
            : 'Synced from stats.fm (4-Week Window — Plus needed for Yearly/Lifetime)'),
        periodSec: pSec,
        periodPlays: pPlays,
        activeDays: sfm.dayCount > 0 ? 1 : 0,
        activeOutOf: isWeek ? 28 : 365,
        buckets: topA.slice(0, 7).map((a) => ({ key: a.name, label: String(a.name || '').slice(0, 6), sec: Number(a.seconds || (a.playedMs || 0) / 1000 || 0), plays: Number(a.streams ?? a.count ?? 0) })),
        topTracks: topT.slice(0, 10),
        topArtists: topA.slice(0, 10),
      };
    }
    const dailySec = STATS.dailySeconds || {};
    const dailyPl = STATS.dailyPlays || {};
    const dailyTr = STATS.dailyTracks || {};
    const trackMap = STATS.trackCounts || {};
    const artistMap = STATS.artistCounts || {};
    const filterValidArtists = (arr) => arr.filter((a) => {
      const low = String(a?.name || '').trim().toLowerCase();
      return Boolean(low && low !== 'spotify' && low !== 'artist' && low !== 'unknown artist');
    });
    const normArtKey = (nm) => String(nm || '').split(',')[0].replace(/\s+/g, ' ').trim().toLowerCase();
    const estPlaysFromSec = (base, sec) => {
      const dur = Number(base?.dur || 0) >= 30 ? Number(base.dur) : 180;
      return sec > 0 ? Math.max(1, Math.round(sec / dur)) : 0;
    };

    if (period === 'week') {
      const buckets = [];
      let periodSec = 0;
      let periodPlays = 0;
      let activeDays = 0;
      const trackSecAcc = new Map();
      const weekStart = shiftIsoDay(todayKey, -6);
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (let i = 6; i >= 0; i--) {
        const dk = shiftIsoDay(todayKey, -i);
        const sec = Math.max(0, Number(dailySec[dk] || 0));
        const pl = Math.max(0, Number(dailyPl[dk] || 0));
        if (sec >= 3 || pl > 0) activeDays += 1;
        periodSec += sec;
        periodPlays += pl;
        const perDayTracks = dailyTr[dk] || {};
        for (const [tid, sVal] of Object.entries(perDayTracks)) {
          trackSecAcc.set(tid, (trackSecAcc.get(tid) || 0) + Math.max(0, Number(sVal || 0)));
        }
        const [yy, mm, dd] = dk.split('-').map(Number);
        const wd = new Date(Date.UTC(yy, (mm || 1) - 1, dd || 1)).getUTCDay();
        buckets.push({ key: dk, label: dayNames[wd] || dk.slice(5), sec, plays: pl });
      }
      if (!periodPlays && periodSec > 0) periodPlays = Math.max(1, Math.round(periodSec / 180));
      const allWeekTracks = Array.from(trackSecAcc.entries())
        .map(([tid, sec]) => {
          const base = trackMap[tid] || getTrack(tid);
          if (!base || sec <= 0) return null;
          const estP = Math.min(Math.max(1, Number(base.count || 0) || 1), estPlaysFromSec(base, sec));
          return { ...base, seconds: sec, count: estP };
        })
        .filter(Boolean)
        .sort((a, b) => b.seconds - a.seconds);
      const topTracks = allWeekTracks.length
        ? allWeekTracks.slice(0, 6)
        : Object.values(trackMap)
          .filter((x) => x && x.lastDay && x.lastDay >= weekStart)
          .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
          .slice(0, 6);
      const artAcc = new Map();
      const artSource = allWeekTracks.length ? allWeekTracks : topTracks;
      for (const tr of artSource) {
        const nm = String(tr.artist || '').split(',')[0].trim();
        if (isInvalidArtistName(nm)) continue;
        const k = normArtKey(nm);
        const ex = artAcc.get(k) || { name: nm, seconds: 0, count: 0, cover: tr.cover || artistMap[k]?.cover || '' };
        ex.seconds += Number(tr.seconds || 0);
        ex.count += Number(tr.count || 0);
        if (!ex.cover && tr.cover) ex.cover = tr.cover;
        artAcc.set(k, ex);
      }
      const topArtists = filterValidArtists(Array.from(artAcc.values())).sort((a, b) => b.seconds - a.seconds).slice(0, 5);
      return {
        period: 'week',
        badge: 'WEEKLY WRAPPED',
        subtitle: `${weekStart.slice(5)} → ${todayKey.slice(5)}`,
        periodSec,
        periodPlays,
        activeDays,
        activeOutOf: 7,
        buckets,
        topTracks,
        topArtists,
      };
    }

    if (period === 'year') {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const [curY, curM] = todayKey.split('-').map(Number);
      const buckets = [];
      const bucketMap = new Map();
      for (let mOff = 11; mOff >= 0; mOff--) {
        const dt = new Date(Date.UTC(curY, (curM || 1) - 1 - mOff, 1));
        const ymKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
        const item = { key: ymKey, label: monthNames[dt.getUTCMonth()], sec: 0, plays: 0 };
        buckets.push(item);
        bucketMap.set(ymKey, item);
      }
      const yearStart = buckets[0]?.key ? `${buckets[0].key}-01` : `${curY - 1}-01-01`;
      let periodSec = 0;
      let periodPlays = 0;
      const activeDaySet = new Set();
      for (const [dk, sVal] of Object.entries(dailySec)) {
        const s = Math.max(0, Number(sVal || 0));
        const b = bucketMap.get(dk.slice(0, 7));
        if (b && s > 0) {
          b.sec += s;
          periodSec += s;
          if (s >= 3) activeDaySet.add(dk);
        }
      }
      for (const [dk, pVal] of Object.entries(dailyPl)) {
        const p = Math.max(0, Number(pVal || 0));
        const b = bucketMap.get(dk.slice(0, 7));
        if (b && p > 0) {
          b.plays += p;
          periodPlays += p;
        }
      }
      if (!periodPlays && periodSec > 0) periodPlays = Math.max(1, Math.round(periodSec / 180));
      const trackSecAcc = new Map();
      for (const [dk, perDay] of Object.entries(dailyTr)) {
        if (dk < yearStart) continue;
        for (const [tid, sVal] of Object.entries(perDay || {})) {
          trackSecAcc.set(tid, (trackSecAcc.get(tid) || 0) + Math.max(0, Number(sVal || 0)));
        }
      }
      // Strictly aggregate yearly top tracks & top artists from past-12-month listening data
      const allYearTracks = Array.from(trackSecAcc.entries())
        .map(([tid, sec]) => {
          const base = trackMap[tid] || getTrack(tid);
          if (!base || sec <= 0) return null;
          const totalTrSec = Number(base.seconds || 0);
          const countVal = (totalTrSec > 0 && sec >= totalTrSec * 0.95 && Number(base.count || 0) > 0)
            ? Number(base.count)
            : Math.min(Math.max(1, Number(base.count || 0) || 1), estPlaysFromSec(base, sec));
          return { ...base, seconds: sec, count: countVal };
        })
        .filter(Boolean)
        .sort((a, b) => b.seconds - a.seconds);
      const topTracks = allYearTracks.length
        ? allYearTracks.slice(0, 6)
        : Object.values(trackMap)
          .filter((x) => x && x.lastDay && x.lastDay >= yearStart)
          .sort((a, b) => (Number(b.seconds || 0) - Number(a.seconds || 0)) || (Number(b.count || 0) - Number(a.count || 0)))
          .slice(0, 6);
      const artYearAcc = new Map();
      const artYearSource = allYearTracks.length ? allYearTracks : Object.values(trackMap).filter((x) => x && x.lastDay && x.lastDay >= yearStart);
      for (const tr of artYearSource) {
        const nm = String(tr.artist || '').split(',')[0].trim();
        if (isInvalidArtistName(nm)) continue;
        const k = normArtKey(nm);
        const ex = artYearAcc.get(k) || { name: nm, seconds: 0, count: 0, cover: tr.cover || artistMap[k]?.cover || '' };
        ex.seconds += Number(tr.seconds || 0);
        ex.count += Number(tr.count || 0);
        if (!ex.cover && tr.cover) ex.cover = tr.cover;
        artYearAcc.set(k, ex);
      }
      const topArtists = filterValidArtists(Array.from(artYearAcc.values()))
        .sort((a, b) => (b.seconds - a.seconds) || (b.count - a.count))
        .slice(0, 5);
      return {
        period: 'year',
        badge: 'YEARLY WRAPPED',
        subtitle: `Past 12 Months (${buckets[0]?.key} – ${todayKey.slice(0, 7)})`,
        periodSec,
        periodPlays,
        activeDays: activeDaySet.size,
        activeOutOf: 365,
        buckets,
        topTracks,
        topArtists,
      };
    }

    // All-time overview: derive artist totals strictly from trackCounts for exact consistency
    const weekPreview = computePeriodStatsData('week');
    const allTrackEntries = Object.values(trackMap).filter((x) => x && x.title);
    const sumTrackSec = allTrackEntries.reduce((acc, x) => acc + Math.max(0, Number(x.seconds || 0)), 0);
    const sumTrackPlays = allTrackEntries.reduce((acc, x) => acc + Math.max(0, Number(x.count || 0)), 0);
    const topTracks = [...allTrackEntries]
      .sort((a, b) => (Number(b.seconds || 0) - Number(a.seconds || 0)) || (Number(b.count || 0) - Number(a.count || 0)))
      .slice(0, 6);
    const artAllAcc = new Map();
    for (const tr of allTrackEntries) {
      const nm = String(tr.artist || '').split(',')[0].trim();
      if (isInvalidArtistName(nm)) continue;
      const k = normArtKey(nm);
      const ex = artAllAcc.get(k) || { name: nm, seconds: 0, count: 0, cover: tr.cover || '' };
      ex.seconds += Math.max(0, Number(tr.seconds || 0));
      ex.count += Math.max(0, Number(tr.count || 0));
      if (!ex.cover && tr.cover) ex.cover = tr.cover;
      artAllAcc.set(k, ex);
    }
    const topArtists = filterValidArtists(artAllAcc.size ? Array.from(artAllAcc.values()) : Object.values(artistMap))
      .sort((a, b) => (Number(b.seconds || 0) - Number(a.seconds || 0)) || (Number(b.count || 0) - Number(a.count || 0)))
      .slice(0, 5);
    return {
      period: 'all',
      badge: 'ALL-TIME STATS',
      subtitle: 'Lifetime Listening Summary',
      periodSec: Math.max(0, sumTrackSec, Number(STATS.totalSeconds || 0)),
      periodPlays: Math.max(0, sumTrackPlays, Number(STATS.totalPlays || 0)),
      activeDays: Object.keys(dailySec).filter((k) => (dailySec[k] || 0) >= 3).length,
      activeOutOf: Math.max(1, Object.keys(dailySec).length),
      buckets: weekPreview.buckets,
      topTracks,
      topArtists,
    };
  }

  async function loadImageForCanvas(srcUrl) {
    if (!srcUrl) return null;
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, 1800);
      img.onload = () => { if (!done) { done = true; clearTimeout(timer); resolve(img); } };
      img.onerror = () => { if (!done) { done = true; clearTimeout(timer); resolve(null); } };
      img.src = srcUrl;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  async function generateStatsPosterDataUrl(statsData) {
    const W = 900;
    const H = 1220;
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');
    if (!ctx) return '';

    // Rich Spotify Wrapped Carbon + Emerald gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#091a11');
    bgGrad.addColorStop(0.38, '#111113');
    bgGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const orb = ctx.createRadialGradient(160, 140, 20, 160, 140, 440);
    orb.addColorStop(0, 'rgba(30,215,96,0.34)');
    orb.addColorStop(1, 'rgba(30,215,96,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, W, 620);

    const orb2 = ctx.createRadialGradient(780, 1020, 20, 780, 1020, 380);
    orb2.addColorStop(0, 'rgba(139,92,246,0.22)');
    orb2.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(280, 620, 620, 600);

    // Header: Avatar + User + Period pill
    const pfpImg = await loadImageForCanvas(AUTH.pfpUrl || '');
    ctx.save();
    ctx.beginPath();
    ctx.arc(82, 82, 34, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (pfpImg) {
      ctx.drawImage(pfpImg, 48, 48, 68, 68);
    } else {
      ctx.fillStyle = '#1ed760';
      ctx.fillRect(48, 48, 68, 68);
      ctx.fillStyle = '#000';
      ctx.font = '800 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((AUTH.displayName || 'S')[0].toUpperCase(), 82, 84);
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1ed760';
    ctx.font = '800 20px sans-serif';
    ctx.fillText(statsData.badge, 134, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px sans-serif';
    ctx.fillText((AUTH.displayName || 'Spotify Listener').slice(0, 24), 134, 110);

    ctx.fillStyle = '#b3b3b3';
    ctx.font = '500 21px sans-serif';
    ctx.fillText(statsData.subtitle, 48, 160);

    // 4 Hero Metric Cards
    const totMins = Math.round((statsData.periodSec || 0) / 60);
    const streak = Math.max(0, Number(STATS.dayStreak || 0));
    const cards = [
      [statsData.periodSec > 0 && statsData.periodSec < 60 ? `${Math.round(statsData.periodSec)}s` : `${totMins}m`, 'Time Listened'],
      [String(statsData.periodPlays || 0), 'Tracks Played'],
      [`${streak}d Streak`, `${statsData.activeDays} Active Day${statsData.activeDays === 1 ? '' : 's'}`],
      [statsData.topArtists[0]?.name?.slice(0, 16) || 'Fresh Mix', '#1 Top Artist'],
    ];
    cards.forEach(([val, lbl], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 48 + col * 412;
      const cy = 190 + row * 126;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      drawRoundedRect(ctx, cx, cy, 392, 110, 22);
      ctx.fill();
      ctx.fillStyle = idx === 3 ? '#ffffff' : '#1ed760';
      ctx.font = '800 36px sans-serif';
      ctx.fillText(String(val), cx + 22, cy + 56);
      ctx.fillStyle = '#b3b3b3';
      ctx.font = '600 19px sans-serif';
      ctx.fillText(lbl, cx + 22, cy + 88);
    });

    // Activity Bar Chart
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    drawRoundedRect(ctx, 48, 456, 804, 210, 22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px sans-serif';
    ctx.fillText(statsData.period === 'year' ? 'Monthly Activity' : 'Daily Activity', 72, 496);
    const bList = statsData.buckets || [];
    const maxSec = Math.max(60, ...bList.map((b) => b.sec || 0));
    const chartLeft = 74;
    const chartW = 752;
    const barSlot = chartW / Math.max(1, bList.length);
    const barW = Math.min(46, Math.max(18, barSlot * 0.56));
    bList.forEach((bk, bi) => {
      const bx = chartLeft + bi * barSlot + (barSlot - barW) / 2;
      const frac = Math.max(0.06, Math.min(1, (bk.sec || 0) / maxSec));
      const bh = Math.round(frac * 102);
      const by = 622 - bh;
      const barGrad = ctx.createLinearGradient(0, by, 0, 622);
      barGrad.addColorStop(0, '#1ed760');
      barGrad.addColorStop(1, 'rgba(30,215,96,0.28)');
      ctx.fillStyle = (bk.sec || 0) > 0 ? barGrad : 'rgba(255,255,255,0.12)';
      drawRoundedRect(ctx, bx, by, barW, bh, 8);
      ctx.fill();
      ctx.fillStyle = '#b3b3b3';
      ctx.font = '600 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bk.label, bx + barW / 2, 648);
    });
    ctx.textAlign = 'left';

    // Top Artists & Top Tracks Columns
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px sans-serif';
    ctx.fillText('Top Artists', 48, 712);
    ctx.fillText('Most Played Tracks', 460, 712);

    const artRows = statsData.topArtists.slice(0, 5);
    const trRows = statsData.topTracks.slice(0, 5);
    const artImgs = await Promise.all(artRows.map((a) => loadImageForCanvas(a.cover || '')));
    const trImgs = await Promise.all(trRows.map((t) => loadImageForCanvas(t.cover || '')));

    artRows.forEach((a, i) => {
      const ry = 738 + i * 76;
      ctx.fillStyle = '#1ed760';
      ctx.font = '800 22px sans-serif';
      ctx.fillText(String(i + 1), 50, ry + 38);
      ctx.save();
      ctx.beginPath();
      ctx.arc(106, ry + 30, 26, 0, Math.PI * 2);
      ctx.clip();
      if (artImgs[i]) ctx.drawImage(artImgs[i], 80, ry + 4, 52, 52);
      else { ctx.fillStyle = '#2a2a2e'; ctx.fillRect(80, ry + 4, 52, 52); }
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px sans-serif';
      ctx.fillText(String(a.name || '').slice(0, 22), 146, ry + 26);
      ctx.fillStyle = '#b3b3b3';
      ctx.font = '500 17px sans-serif';
      ctx.fillText(`${a.count || 1} plays · ${fmtStatDur(a.seconds || 0)}`, 146, ry + 50);
    });

    trRows.forEach((tr, i) => {
      const ry = 738 + i * 76;
      ctx.fillStyle = '#b3b3b3';
      ctx.font = '800 22px sans-serif';
      ctx.fillText(String(i + 1), 462, ry + 38);
      ctx.save();
      drawRoundedRect(ctx, 494, ry + 4, 52, 52, 10);
      ctx.clip();
      if (trImgs[i]) ctx.drawImage(trImgs[i], 494, ry + 4, 52, 52);
      else { ctx.fillStyle = '#2a2a2e'; ctx.fillRect(494, ry + 4, 52, 52); }
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px sans-serif';
      ctx.fillText(String(tr.title || '').slice(0, 22), 560, ry + 26);
      ctx.fillStyle = '#b3b3b3';
      ctx.font = '500 17px sans-serif';
      ctx.fillText(`${String(tr.artist || '').slice(0, 18)} · ${tr.count || 1}×`, 560, ry + 50);
    });

    // Footer watermark
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 19px sans-serif';
    ctx.fillText('Generated live from Lucent Listening Tracker', 48, 1172);
    ctx.fillStyle = '#1ed760';
    ctx.textAlign = 'right';
    ctx.font = '800 20px sans-serif';
    ctx.fillText('Lucent Stats Card', W - 48, 1172);

    try { return cvs.toDataURL('image/png'); } catch { return ''; }
  }

  function buildStatsNodes(onRefresh = null) {
    const isNorm = Boolean(PR.peekWeb);
    const refreshSelf = () => {
      if (typeof onRefresh === 'function') onRefresh();
      else if (isNorm) renderNormalStats();
      else openListeningStatsModal();
    };
    const data = computePeriodStatsData(statsPeriodView);
    const todayKey = todayIsoKey();
    const todaySec = Math.max(0, Number(STATS.dailySeconds?.[todayKey] || 0));
    const streak = Math.max(0, Number(STATS.dayStreak || 0));
    const totSec = data.periodSec || 0;
    const mins = Math.max(0, Math.round(totSec / 60));

    const periodSeg = el('div', { className: 'ch-seg', style: 'margin-bottom:14px' }, [
      ['week', 'Weekly'],
      ['year', 'Yearly'],
      ['all', 'All Time'],
    ].map(([pKey, lbl]) => {
      const b = el('button', { type: 'button', className: statsPeriodView === pKey ? 'on' : '', text: lbl });
      b.addEventListener('click', () => {
        haptic('light');
        statsPeriodView = pKey;
        refreshSelf();
      });
      return b;
    }));

    const mkCard = (val, lbl, sub) => el('div', { style: 'background:var(--card,#ffffff14);padding:14px;border-radius:14px' }, [
      el('b', { style: 'font-size:24px;display:block;color:var(--ac,#1ed760)', text: val }),
      el('small', { style: 'color:var(--mut,#b3b3b3);display:block', text: lbl }),
      ...(sub ? [el('small', { style: 'color:var(--mut,#888);font-size:11px;display:block;margin-top:2px', text: sub })] : []),
    ]);

    const grid = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px' }, [
      mkCard(totSec > 0 && totSec < 60 ? `${Math.round(totSec)}s` : `${mins}`, data.period === 'week' ? 'Minutes this week' : (data.period === 'year' ? 'Minutes this year' : 'Minutes listened'), `Total: ${fmtStatDur(totSec)}`),
      mkCard(String(data.periodPlays || 0), data.period === 'week' ? 'Plays this week' : (data.period === 'year' ? 'Plays this year' : 'Songs played'), data.subtitle),
      mkCard(fmtStatDur(todaySec), 'Listened today', `${data.activeDays} active day${data.activeDays === 1 ? '' : 's'}`),
      mkCard(`${streak}d`, 'Listening streak', streak >= 2 ? 'Active daily streak' : 'Listen daily to grow'),
    ]);

    // Interactive Weekly / Yearly Bar Chart
    const bList = data.buckets || [];
    const maxBucketSec = Math.max(60, ...bList.map((b) => b.sec || 0));
    const chartBars = el('div', { style: 'display:flex;align-items:flex-end;gap:6px;height:112px;padding-top:16px' }, bList.map((bk) => {
      const pct = Math.max(6, Math.round(((bk.sec || 0) / maxBucketSec) * 100));
      const col = el('div', { style: 'flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;height:100%;justify-content:flex-end' }, [
        el('span', { style: 'font-size:9.5px;color:var(--mut,#b3b3b3);font-variant-numeric:tabular-nums', text: bk.sec >= 60 ? `${Math.round(bk.sec / 60)}m` : (bk.sec > 0 ? `${Math.round(bk.sec)}s` : '') }),
        el('div', { style: `width:100%;max-width:28px;height:${Math.round(pct * 0.72)}px;border-radius:6px 6px 2px 2px;background:${bk.sec > 0 ? 'linear-gradient(180deg,#1ed760,rgba(30,215,96,0.34))' : 'rgba(255,255,255,0.10)'}` }),
        el('span', { style: 'font-size:10px;font-weight:700;color:var(--mut,#b3b3b3)', text: bk.label }),
      ]);
      return col;
    }));
    const chartCard = el('div', { style: 'background:var(--card,#ffffff14);padding:14px;border-radius:16px;margin-bottom:14px' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, [
        el('b', { style: 'font-size:14px', text: data.period === 'year' ? 'Yearly Listening Trend (12 Months)' : '7-Day Listening Activity' }),
        el('span', { style: 'font-size:11px;color:var(--ac,#1ed760);font-weight:700', text: data.badge }),
      ]),
      chartBars,
    ]);

    const out = [periodSeg, grid, chartCard];
    // GitHub-style Yearly Listening Activity Heatmap (Jan-Dec, Mon/Wed/Fri, tap any day for details)
    if (data.period === 'year' || data.period === 'all') {
      const hmDaily = STATS.dailySeconds || {};
      const todayD = new Date();
      todayD.setHours(0, 0, 0, 0);
      // Start on the Monday ~52 weeks ago so columns align cleanly Mon..Sun
      const startD = new Date(todayD);
      startD.setDate(startD.getDate() - 364);
      const dowStart = (startD.getDay() + 6) % 7; // Mon=0..Sun=6
      startD.setDate(startD.getDate() - dowStart);

      const cols = [];
      const monthLabels = [];
      let lastMonth = -1;
      const curD = new Date(startD);
      let maxDaySec = 300;
      while (curD <= todayD) {
        const week = [];
        const weekMonth = curD.getMonth();
        if (weekMonth !== lastMonth) {
          lastMonth = weekMonth;
          monthLabels.push({ colIdx: cols.length, text: curD.toLocaleDateString(undefined, { month: 'short' }) });
        }
        for (let r = 0; r < 7; r++) {
          const pad = (n) => String(n).padStart(2, '0');
          const key = `${curD.getFullYear()}-${pad(curD.getMonth() + 1)}-${pad(curD.getDate())}`;
          const sec = curD <= todayD ? Math.max(0, Number(hmDaily[key] || 0)) : -1;
          if (sec > maxDaySec) maxDaySec = sec;
          week.push({ key, sec, label: curD.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) });
          curD.setDate(curD.getDate() + 1);
        }
        cols.push(week);
      }

      const hmDetail = el('small', {
        style: 'display:block;font-size:11.5px;color:var(--mut,#b3b3b3);margin-top:8px;min-height:16px',
        text: 'Tap any square to see that day’s listening time',
      });
      const CELL = 10;
      const GAP = 3;
      const PITCH = CELL + GAP;
      const hmColors = ['#1b1f27', '#0e4429', '#006d32', '#26a641', '#39d353'];
      const pickColor = (sec) => {
        if (sec <= 0) return hmColors[0];
        const ratio = sec / maxDaySec;
        if (ratio < 0.2) return hmColors[1];
        if (ratio < 0.45) return hmColors[2];
        if (ratio < 0.72) return hmColors[3];
        return hmColors[4];
      };

      const monthRow = el('div', { style: `position:relative;height:14px;width:${cols.length * PITCH}px;margin-bottom:3px` }, monthLabels.map((m) =>
        el('span', { style: `position:absolute;left:${m.colIdx * PITCH}px;top:0;font-size:9.5px;color:var(--mut,#9aa0ac);white-space:nowrap`, text: m.text })
      ));
      const gridWrap = el('div', { style: `display:flex;gap:${GAP}px` }, cols.map((wk) =>
        el('div', { style: `display:flex;flex-direction:column;gap:${GAP}px` }, wk.map((cell) => {
          const sq = el('button', {
            type: 'button',
            'aria-label': cell.sec >= 0 ? `${cell.label}: ${fmtStatDur(cell.sec)}` : '',
            style: `width:${CELL}px;height:${CELL}px;padding:0;border:none;border-radius:2.5px;background:${cell.sec < 0 ? 'transparent' : pickColor(cell.sec)};cursor:${cell.sec < 0 ? 'default' : 'pointer'};flex:none`,
          });
          if (cell.sec >= 0) {
            sq.addEventListener('click', () => {
              haptic('light');
              hmDetail.textContent = `${cell.label} · ${cell.sec > 0 ? fmtStatDur(cell.sec) : 'No listening logged'}`;
            });
          }
          return sq;
        }))
      ));
      const hmScroller = el('div', { style: 'overflow-x:auto;padding-bottom:4px;flex:1;scrollbar-width:none' }, [monthRow, gridWrap]);
      // Scroll right to show today's month immediately
      setTimeout(() => { try { hmScroller.scrollLeft = hmScroller.scrollWidth; } catch {} }, 30);

      const dayCol = el('div', { style: `display:flex;flex-direction:column;gap:${GAP}px;padding-top:17px;margin-right:6px;flex:none;font-size:9px;color:var(--mut,#9aa0ac)` }, [
        el('span', { style: `height:${CELL}px;line-height:${CELL}px`, text: 'Mon' }),
        el('span', { style: `height:${CELL}px`, text: '' }),
        el('span', { style: `height:${CELL}px;line-height:${CELL}px`, text: 'Wed' }),
        el('span', { style: `height:${CELL}px`, text: '' }),
        el('span', { style: `height:${CELL}px;line-height:${CELL}px`, text: 'Fri' }),
        el('span', { style: `height:${CELL}px`, text: '' }),
        el('span', { style: `height:${CELL}px`, text: '' }),
      ]);
      const legend = el('div', { style: 'display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:6px;font-size:10px;color:var(--mut,#9aa0ac)' }, [
        el('span', { text: 'Less' }),
        ...hmColors.map((c) => el('span', { style: `width:9px;height:9px;border-radius:2px;background:${c};display:inline-block` })),
        el('span', { text: 'More' }),
      ]);
      out.push(el('div', { style: 'background:var(--card,#ffffff14);padding:14px;border-radius:16px;margin-bottom:14px' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px' }, [
          el('b', { style: 'font-size:14px', text: 'Yearly Listening Activity' }),
          el('span', { style: 'font-size:11px;color:#39d353;font-weight:700', text: `${data.activeDays} active days` }),
        ]),
        el('div', { style: 'display:flex;align-items:flex-start' }, [dayCol, hmScroller]),
        hmDetail,
        legend,
      ]));
    }
    const topArtists = data.topArtists;
    const topTracks = data.topTracks;

    if (topArtists.length) {
      out.push(el('p', { style: 'font-weight:700;margin:12px 0 6px', text: 'Top Artists' }));
      for (const art of topArtists) {
        const artBtn = el('button', {
          type: 'button',
          style: 'width:100%;display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid #ffffff12;text-align:left;background:transparent;color:inherit',
        }, [
          el('div', {
            style: 'width:38px;height:38px;border-radius:50%;overflow:hidden;background:#ffffff18;display:grid;place-items:center;font-weight:700;flex-shrink:0',
          }, art.cover ? [el('img', { src: art.cover, alt: art.name, style: 'width:100%;height:100%;object-fit:cover' })] : [(art.name || 'A')[0].toUpperCase()]),
          el('div', { style: 'min-width:0;flex:1' }, [
            el('b', { style: 'display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: art.name }),
            el('small', {
              style: 'color:var(--mut,#b3b3b3)',
              text: `${art.count || 1} play${(art.count || 1) === 1 ? '' : 's'}${(art.seconds || 0) >= 5 ? ` · ${fmtStatDur(art.seconds)}` : ''}`,
            }),
          ]),
        ]);
        artBtn.addEventListener('click', () => {
          closeModal();
          if (typeof closeNormalModal === 'function') closeNormalModal();
          if (isNorm) openNormalArtistView(art.name);
          else openArtistPage(art.name);
        });
        out.push(artBtn);
      }
    }

    if (topTracks.length) {
      out.push(el('p', { style: 'font-weight:700;margin:14px 0 6px', text: 'Most Played Tracks' }));
      for (const tr of topTracks) {
        const trBtn = el('button', {
          type: 'button',
          style: 'width:100%;display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid #ffffff12;text-align:left;background:transparent;color:inherit',
        }, [
          el('div', {
            style: 'width:38px;height:38px;border-radius:6px;overflow:hidden;background:#ffffff18;display:grid;place-items:center;font-weight:700;flex-shrink:0',
          }, tr.cover ? [el('img', { src: tr.cover, alt: tr.title, style: 'width:100%;height:100%;object-fit:cover' })] : [(tr.title || '♪')[0].toUpperCase()]),
          el('div', { style: 'min-width:0;flex:1' }, [
            el('b', { style: 'display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: tr.title }),
            el('small', { style: 'color:var(--mut,#b3b3b3)', text: tr.artist }),
          ]),
          el('span', {
            style: 'color:var(--mut,#b3b3b3);font-size:12.5px;flex-shrink:0',
            text: `${tr.count || 1}×${(tr.seconds || 0) >= 5 ? ` · ${fmtStatDur(tr.seconds)}` : ''}`,
          }),
        ]);
        trBtn.addEventListener('click', () => {
          const resolved = (tr.id && getTrack(tr.id)) || S.tracks.find((x) => x.title === tr.title && x.artist === tr.artist);
          if (resolved) {
            closeModal();
            playOneOffTrack(resolved);
          } else {
            toast('Track not in current session library');
          }
        });
        out.push(trBtn);
      }
    }

    if (!topTracks.length && !topArtists.length) {
      out.push(el('p', { style: 'color:var(--mut,#b3b3b3);padding:14px 0', text: 'Play songs for a few seconds to build your Weekly & Yearly Wrapped stats.' }));
    }

    const shareImgBtn = el('button', {
      type: 'button',
      className: isNorm ? 'btn-primary-green' : 'ch-btn',
      style: 'flex:1.6',
      text: 'Share Stats Image',
    });
    shareImgBtn.addEventListener('click', async () => {
      shareImgBtn.disabled = true;
      shareImgBtn.textContent = 'Rendering Card…';
      const dataUrl = await generateStatsPosterDataUrl(data);
      shareImgBtn.disabled = false;
      shareImgBtn.textContent = 'Share Stats Image';
      const cap = `${data.badge}: ${fmtStatDur(totSec)} · ${data.periodPlays || 0} plays`;
      openImageCardPreviewModal('Listening Stats Card', dataUrl, `lucent-${data.period}-stats.png`, cap);
    });

    const resetBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-pill-btn' : 'ch-btn sec',
      style: 'color:#ff6b81',
      text: 'Reset',
    });
    resetBtn.addEventListener('click', () => {
      STATS = { totalPlays: 0, totalSeconds: 0, dailySeconds: {}, dailyPlays: {}, dailyTracks: {}, dayStreak: 0, lastStatDay: '', trackCounts: {}, artistCounts: {}, recentHistory: [] };
      lastRecordedStatSig = '';
      statCandidateSig = '';
      statCandidateSec = 0;
      saveStats(true);
      refreshSelf();
      toast('Listening stats reset');
    });

    const syncCard = el('div', { style: 'background:var(--card,#ffffff14);padding:14px;border-radius:14px;margin-top:14px' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px' }, [
        el('b', { style: 'font-size:14px', text: 'stats.fm Sync' }),
        el('span', { style: 'font-size:11px;color:var(--ac,#1ed760);font-weight:700', text: PR.statsfmEnabled && PR.statsfmUsername ? 'Connected' : 'Ready' }),
      ]),
      el('small', {
        style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:10px',
        text: PR.statsfmUsername ? `Linked to @${PR.statsfmUsername}` : 'Connect stats.fm to sync your weekly stats across devices',
      }),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, [
        (() => {
          const b = el('button', { type: 'button', className: isNorm ? 'spn-pill-btn' : 'ch-btn sec', style: 'flex:1;min-width:110px', text: PR.statsfmUsername ? 'stats.fm Settings' : 'Connect stats.fm' });
          b.addEventListener('click', () => openStatsfmConnectModal(refreshSelf));
          return b;
        })(),
        ...(PR.statsfmUsername ? [(() => {
          const b = el('button', { type: 'button', className: isNorm ? 'btn-primary-green' : 'ch-btn', style: 'width:100%', text: 'Sync stats.fm Now' });
          b.addEventListener('click', async () => {
            b.disabled = true; b.textContent = 'Syncing…';
            await syncStatsFromStatsFm();
            refreshSelf();
            toast('stats.fm synced ✓');
          });
          return b;
        })()] : []),
      ]),
    ]);
    out.push(syncCard);

    out.push(el('div', { style: 'display:flex;gap:10px;margin-top:14px' }, [shareImgBtn, resetBtn]));
    return out;
  }

  function openListeningStatsModal() {
    const nodes = buildStatsNodes();
    openModal('Listening Stats', nodes);
  }

  function buildEqSvgCurveGraph(onBandsChanged) {
    const W = 320;
    const H = 180;
    const PAD_X = 24;
    const PAD_TOP = 16;
    const PAD_BOT = 18;
    const USABLE_H = H - PAD_TOP - PAD_BOT;
    const xs = EQ_BAND_LABELS.map((_, i) => PAD_X + (i * (W - PAD_X * 2)) / (EQ_BAND_LABELS.length - 1));
    const dbToY = (db) => PAD_TOP + ((12 - Math.max(-12, Math.min(12, db))) / 24) * USABLE_H;
    const yToDb = (y) => Math.round(Math.max(-12, Math.min(12, 12 - ((y - PAD_TOP) / USABLE_H) * 24)));

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'eq-svg');

    const defs = document.createElementNS(SVG_NS, 'defs');
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.setAttribute('id', 'spEqAreaGrad');
    grad.setAttribute('x1', '0');
    grad.setAttribute('y1', '0');
    grad.setAttribute('x2', '0');
    grad.setAttribute('y2', '1');
    const isEqNorm = Boolean(PR.peekWeb);
    const eqAccent = isEqNorm ? '#1ed760' : (PR.ac || '#fa2d48');
    const s1 = document.createElementNS(SVG_NS, 'stop');
    s1.setAttribute('offset', '0%');
    s1.setAttribute('stop-color', eqAccent);
    s1.setAttribute('stop-opacity', '0.36');
    const s2 = document.createElementNS(SVG_NS, 'stop');
    s2.setAttribute('offset', '100%');
    s2.setAttribute('stop-color', eqAccent);
    s2.setAttribute('stop-opacity', '0.02');
    grad.appendChild(s1);
    grad.appendChild(s2);
    defs.appendChild(grad);
    svg.appendChild(defs);

    const resolvedThEq = PR.th === 'auto' ? (mqDark.matches ? 'dark' : 'light') : PR.th;
    const isEqLight = resolvedThEq === 'light' || document.getElementById('mp-root')?.dataset?.theme === 'light';
    const eqStrokeMain = isEqLight ? '#14151a' : '#ffffff';
    const eqGlowCol = isEqLight ? 'rgba(250, 45, 72, 0.24)' : 'rgba(255, 255, 255, 0.16)';
    const eqGridZero = isEqLight ? 'rgba(15, 23, 42, 0.28)' : 'rgba(255, 255, 255, 0.22)';
    const eqGridMinor = isEqLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.08)';
    const eqLabelCol = isEqLight ? 'rgba(15, 23, 42, 0.62)' : 'rgba(255, 255, 255, 0.45)';

    // Horizontal reference lines (+12, +6, 0, -6, -12 dB)
    for (const refDb of [12, 6, 0, -6, -12]) {
      const ry = dbToY(refDb);
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', '4');
      ln.setAttribute('x2', String(W - 4));
      ln.setAttribute('y1', ry.toFixed(1));
      ln.setAttribute('y2', ry.toFixed(1));
      ln.setAttribute('stroke', refDb === 0 ? eqGridZero : eqGridMinor);
      ln.setAttribute('stroke-width', refDb === 0 ? '1.3' : '1');
      if (refDb !== 0) ln.setAttribute('stroke-dasharray', '3 3');
      svg.appendChild(ln);

      if (refDb === 12 || refDb === 0 || refDb === -12) {
        const lbl = document.createElementNS(SVG_NS, 'text');
        lbl.setAttribute('x', '4');
        lbl.setAttribute('y', String(ry - 3));
        lbl.setAttribute('fill', eqLabelCol);
        lbl.setAttribute('font-size', '8.5');
        lbl.setAttribute('font-weight', '700');
        lbl.textContent = refDb > 0 ? `+${refDb}` : String(refDb);
        svg.appendChild(lbl);
      }
    }

    // Vertical frequency guides
    xs.forEach((xPos) => {
      const vl = document.createElementNS(SVG_NS, 'line');
      vl.setAttribute('x1', String(xPos));
      vl.setAttribute('x2', String(xPos));
      vl.setAttribute('y1', String(PAD_TOP));
      vl.setAttribute('y2', String(H - PAD_BOT));
      vl.setAttribute('stroke', eqGridMinor);
      vl.setAttribute('stroke-width', '1');
      svg.appendChild(vl);
    });

    const areaPath = document.createElementNS(SVG_NS, 'path');
    areaPath.setAttribute('fill', 'url(#spEqAreaGrad)');
    svg.appendChild(areaPath);

    const glowPath = document.createElementNS(SVG_NS, 'path');
    glowPath.setAttribute('fill', 'none');
    glowPath.setAttribute('stroke', eqGlowCol);
    glowPath.setAttribute('stroke-width', '5');
    glowPath.setAttribute('stroke-linecap', 'round');
    svg.appendChild(glowPath);

    const linePath = document.createElementNS(SVG_NS, 'path');
    linePath.setAttribute('fill', 'none');
    linePath.setAttribute('stroke', eqStrokeMain);
    linePath.setAttribute('stroke-width', '2.2');
    linePath.setAttribute('stroke-linecap', 'round');
    svg.appendChild(linePath);

    const readoutPills = EQ_BAND_LABELS.map((freqLbl) => {
      const valNode = el('b', { text: '0dB' });
      const pill = el('div', { className: 'eq-readout-pill' }, [
        valNode,
        el('span', { text: freqLbl }),
      ]);
      return { pill, valNode };
    });

    const nodeRings = [];
    const nodeDots = [];
    const buildSmoothSpline = (pts) => {
      if (!pts.length) return '';
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = Math.max(PAD_TOP - 4, Math.min(H - PAD_BOT + 4, p1.y + (p2.y - p0.y) / 6));
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = Math.max(PAD_TOP - 4, Math.min(H - PAD_BOT + 4, p2.y - (p3.y - p1.y) / 6));
        d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      }
      return d;
    };

    const renderCurveState = (bands) => {
      const pts = bands.map((db, idx) => ({ x: xs[idx], y: dbToY(db) }));
      const strokeD = buildSmoothSpline(pts);
      const baseD = `${strokeD} L ${pts[pts.length - 1].x.toFixed(1)} ${(H - PAD_BOT).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(H - PAD_BOT).toFixed(1)} Z`;
      linePath.setAttribute('d', strokeD);
      glowPath.setAttribute('d', strokeD);
      areaPath.setAttribute('d', baseD);
      pts.forEach((pt, idx) => {
        nodeRings[idx].setAttribute('cx', String(pt.x));
        nodeRings[idx].setAttribute('cy', pt.y.toFixed(1));
        nodeDots[idx].setAttribute('cx', String(pt.x));
        nodeDots[idx].setAttribute('cy', pt.y.toFixed(1));
        const v = Number(bands[idx] || 0);
        readoutPills[idx].valNode.textContent = `${v > 0 ? '+' : ''}${v}dB`;
      });
    };

    let activeBand = -1;
    const applyPointerY = (clientX, clientY, isCommit = false) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const svgX = ((clientX - rect.left) / rect.width) * W;
      const svgY = ((clientY - rect.top) / rect.height) * H;
      if (activeBand < 0) {
        let bestIdx = 0;
        let bestDist = Infinity;
        xs.forEach((bx, idx) => {
          const d = Math.abs(svgX - bx);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        activeBand = bestIdx;
      }
      const nextDb = yToDb(svgY);
      const base = getActiveEqBands();
      if (base[activeBand] !== nextDb || isCommit) {
        base[activeBand] = nextDb;
        PR.customEq = base;
        PR.eqPreset = 'custom';
        renderCurveState(base);
        applyEqAndFxSettings();
        if (typeof onBandsChanged === 'function') onBandsChanged(base, isCommit);
      }
    };

    EQ_BAND_LABELS.forEach((_, idx) => {
      const ring = document.createElementNS(SVG_NS, 'circle');
      ring.setAttribute('r', '10');
      ring.setAttribute('fill', isEqLight ? 'rgba(250,45,72,0.16)' : 'rgba(255,255,255,0.16)');
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('r', '5.5');
      dot.setAttribute('fill', eqStrokeMain);
      dot.setAttribute('stroke', isEqLight ? '#ffffff' : '#18181c');
      dot.setAttribute('stroke-width', '2');
      nodeRings.push(ring);
      nodeDots.push(dot);
      svg.appendChild(ring);
      svg.appendChild(dot);

      const lane = document.createElementNS(SVG_NS, 'rect');
      const laneW = (W - PAD_X * 2) / (EQ_BAND_LABELS.length - 1);
      lane.setAttribute('x', String(xs[idx] - laneW * 0.48));
      lane.setAttribute('y', '0');
      lane.setAttribute('width', String(laneW * 0.96));
      lane.setAttribute('height', String(H));
      lane.setAttribute('fill', 'transparent');
      lane.style.cursor = 'ns-resize';
      lane.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        activeBand = idx;
        try { svg.setPointerCapture(ev.pointerId); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
        applyPointerY(ev.clientX, ev.clientY, false);
      });
      svg.appendChild(lane);
    });

    svg.addEventListener('pointerdown', (ev) => {
      if (activeBand < 0) applyPointerY(ev.clientX, ev.clientY, false);
    });
    svg.addEventListener('pointermove', (ev) => {
      if (activeBand >= 0) {
        ev.preventDefault();
        applyPointerY(ev.clientX, ev.clientY, false);
      }
    });
    const finishDrag = (ev) => {
      if (activeBand >= 0) {
        applyPointerY(ev.clientX, ev.clientY, true);
        activeBand = -1;
        savePR();
      }
    };
    svg.addEventListener('pointerup', finishDrag);
    svg.addEventListener('pointercancel', () => { activeBand = -1; });

    const initialBands = getActiveEqBands();
    renderCurveState(initialBands);

    return el('div', { className: 'eq-curve-box' }, [
      svg,
      el('div', { className: 'eq-readout-row' }, readoutPills.map((r) => r.pill)),
    ]);
  }

  function buildEqModeSwitcherTabs(activeTab, onBack) {
    const thumb = el('span', { className: 'mp-morph2-thumb' });
    const eqTab = el('button', { type: 'button', className: activeTab === 'eq' ? 'on' : '', text: 'Equalizer' });
    const fxTab = el('button', { type: 'button', className: activeTab === 'fx' ? 'on' : '', text: 'Audio FX (3D, 8D & Atmos)' });
    const seg = el('div', { className: 'mp-morph2', 'data-idx': activeTab === 'fx' ? '1' : '0', style: 'margin-bottom:14px' }, [thumb, eqTab, fxTab]);
    const morphSwap = (targetFn) => {
      if (PR.animMode === 'none') {
        targetFn();
        return;
      }
      seg.dataset.idx = activeTab === 'fx' ? '0' : '1';
      eqTab.classList.toggle('on', activeTab !== 'eq');
      fxTab.classList.toggle('on', activeTab !== 'fx');
      setTimeout(() => {
        targetFn();
        try {
          const bd = document.querySelector('#mp-root .ch-modal-body, #spn-shell .spn-modal-body');
          if (bd) {
            bd.classList.remove('eq-morph-stage');
            void bd.offsetWidth;
            bd.classList.add('eq-morph-stage');
          }
        } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
      }, 150);
    };
    eqTab.addEventListener('click', () => { if (activeTab !== 'eq') { haptic('light'); morphSwap(() => openEqualizerModal(onBack)); } });
    fxTab.addEventListener('click', () => { if (activeTab !== 'fx') { haptic('light'); morphSwap(() => openAudioFxModal(onBack)); } });
    return seg;
  }

  function openEqualizerModal(onBack) {
    const isPara = PR.eqMode === 'parametric';
    const presetTag = el('span', { style: 'color:var(--fg,#fff)', text: isPara ? 'PARAMETRIC' : (PR.autoEqProfile || (PR.eqPreset || 'flat').toUpperCase()) });

    const modeThumb = el('span', { className: 'mp-morph2-thumb' });
    const gBtn = el('button', { type: 'button', className: !isPara ? 'on' : '', text: '10-Band Graphic' });
    const pBtn = el('button', { type: 'button', className: isPara ? 'on' : '', text: 'Parametric EQ' });
    const modeWrap = el('div', { className: 'mp-morph2', 'data-idx': isPara ? '1' : '0', style: 'margin:4px 0 12px' }, [modeThumb, gBtn, pBtn]);
    gBtn.addEventListener('click', () => {
      if (!isPara) return;
      haptic('light');
      PR.eqMode = 'graphic';
      applyEqAndFxSettings();
      savePR();
      openEqualizerModal(onBack);
    });
    pBtn.addEventListener('click', () => {
      if (isPara) return;
      haptic('light');
      PR.eqMode = 'parametric';
      applyEqAndFxSettings();
      savePR();
      openEqualizerModal(onBack);
    });

    const nodes = [
      buildEqModeSwitcherTabs('eq', onBack),
      modeWrap,
      el('div', { className: 'eq-sec-lbl', style: 'margin-top:2px' }, [
        el('span', { text: isPara ? 'Parametric Response Preview' : '10-Band Frequency Response' }),
        presetTag,
      ]),
    ];

    if (!isPara) {
      const presetKeys = [...Object.keys(EQ_PRESETS), 'custom'];
      const presetRow = el('div', { className: 'eq-preset-grid' }, presetKeys.map((k) => {
        const b = el('button', {
          type: 'button',
          className: `eq-preset-chip ${!PR.autoEqProfile && (PR.eqPreset || 'flat') === k ? 'on' : ''}`.trim(),
          text: k[0].toUpperCase() + k.slice(1),
        });
        b.addEventListener('click', () => {
          haptic('light');
          PR.autoEqProfile = '';
          PR.autoEqBands10 = null;
          PR.eqPreset = k;
          applyEqAndFxSettings();
          savePR();
          openEqualizerModal(onBack);
          toast(`Equalizer: ${b.textContent}`);
        });
        return b;
      }));
      nodes.push(presetRow);

      nodes.push(buildEqSvgCurveGraph(() => {
        presetTag.textContent = PR.autoEqProfile || (PR.eqPreset || 'flat').toUpperCase();
      }));
    } else {
      nodes.push(buildEqSvgCurveGraph(() => { }));
      const pBands = getParametricBands();
      const friendlyBandNames = ['Sub Bass', 'Low-Mid Warmth', 'Vocal Mid', 'Presence', 'Treble Air'];
      const paraCard = el('div', { className: 'ch-grp', style: 'padding:12px 14px;margin-bottom:12px' });
      let _paraSaveTm = 0;
      pBands.forEach((band, idx) => {
        const [minF, maxF] = PARAMETRIC_BAND_RANGES[idx] || [20, 20000];
        const freqStep = maxF <= 500 ? 5 : (maxF <= 2000 ? 10 : 50);
        const bName = friendlyBandNames[idx] || `Band ${idx + 1}`;
        const dbBadge = el('span', {
          style: 'font-size:12.5px;color:var(--fg,#fff);font-weight:800;font-variant-numeric:tabular-nums',
          text: `${band.gain >= 0 ? `+${band.gain.toFixed(1)}` : band.gain.toFixed(1)} dB`,
        });
        const gainInp = el('input', { type: 'range', className: 'ch-range', min: '-12', max: '12', step: '0.5', value: String(band.gain), style: 'flex:1', 'aria-label': `${bName} gain` });
        const freqSl = el('input', { type: 'range', className: 'ch-range', min: String(minF), max: String(maxF), step: String(freqStep), value: String(Math.round(band.freq)), style: 'flex:1', 'aria-label': `${bName} frequency` });
        const freqLbl = el('small', { style: 'font-size:11px;color:var(--mut,#a1a1aa);min-width:56px;text-align:right', text: `${Math.round(band.freq)} Hz` });
        const syncBand = () => {
          syncRangePct(gainInp);
          syncRangePct(freqSl);
          pBands[idx].freq = Math.max(minF, Math.min(maxF, Number(freqSl.value) || band.freq));
          pBands[idx].gain = Math.max(-12, Math.min(12, Number(gainInp.value) || 0));
          PR.parametricBands = pBands;
          dbBadge.textContent = `${pBands[idx].gain >= 0 ? `+${pBands[idx].gain.toFixed(1)}` : pBands[idx].gain.toFixed(1)} dB`;
          freqLbl.textContent = `${Math.round(pBands[idx].freq)} Hz`;
          clearTimeout(_paraSaveTm);
          _paraSaveTm = setTimeout(() => { applyEqAndFxSettings(); }, 45);
        };
        const commitBand = () => { applyEqAndFxSettings(); savePR(); };
        gainInp.addEventListener('input', syncBand);
        freqSl.addEventListener('input', syncBand);
        gainInp.addEventListener('change', commitBand);
        freqSl.addEventListener('change', commitBand);
        syncRangePct(gainInp);
        syncRangePct(freqSl);
        paraCard.appendChild(el('div', { style: `padding:10px 0;${idx < pBands.length - 1 ? 'border-bottom:1px solid var(--line,rgba(128,128,128,0.16))' : ''}` }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px' }, [
            el('b', { style: 'font-size:13.5px', text: bName }),
            el('div', { style: 'display:flex;align-items:center;gap:8px' }, [freqLbl, dbBadge]),
          ]),
          el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, [
            el('div', { style: 'min-width:0' }, [
              el('small', { style: 'display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut,#a1a1aa);margin-bottom:2px', text: 'Gain (-12 to +12 dB)' }),
              gainInp,
            ]),
            el('div', { style: 'min-width:0' }, [
              el('small', { style: 'display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut,#a1a1aa);margin-bottom:2px', text: `Freq (${minF}–${maxF >= 1000 ? `${(maxF / 1000).toFixed(maxF % 1000 ? 1 : 0)}k` : maxF} Hz)` }),
              freqSl,
            ]),
          ]),
        ]));
      });
      nodes.push(paraCard);
    }

    // AutoEQ Headphone Profiles + Import/Export
    nodes.push(el('div', { className: 'eq-sec-lbl', style: 'margin-top:8px' }, [
      el('span', { text: 'AutoEQ Headphone Profiles' }),
      el('span', { style: 'color:var(--ac,#fa2d48)', text: PR.autoEqProfile || 'Off' }),
    ]));
    const autoEqGrid = el('div', { className: 'eq-preset-grid' }, Object.keys(AUTOEQ_PROFILES).map((k) => {
      const prof = AUTOEQ_PROFILES[k];
      const isSel = (PR.autoEqProfile || '') === k;
      const b = el('button', { type: 'button', className: `eq-preset-chip ${isSel ? 'on' : ''}`.trim(), text: prof.name });
      b.addEventListener('click', () => {
        haptic('light');
        PR.autoEqProfile = k;
        PR.autoEqBands10 = k ? [...prof.bands10] : null;
        if (k) PR.eqMode = 'graphic';
        applyEqAndFxSettings();
        savePR();
        openEqualizerModal(onBack);
        toast(k ? `AutoEQ: ${prof.name}` : 'AutoEQ disabled');
      });
      return b;
    }));
    nodes.push(autoEqGrid);

    const impBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'flex:1', text: 'Import AutoEQ' });
    impBtn.addEventListener('click', () => {
      const fInp = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', style: 'display:none' });
      fInp.addEventListener('change', async () => {
        const f = fInp.files && fInp.files[0];
        if (!f) return;
        const raw = await f.text();
        const parsed = parseAutoEqText(raw);
        if (!parsed) return toast('Unsupported AutoEQ file (use EqualizerAPO .txt or JSON)');
        PR.autoEqProfile = parsed.name || f.name;
        PR.autoEqBands10 = parsed.bands10;
        if (parsed.parametric && parsed.parametric.length) {
          PR.parametricBands = parsed.parametric;
        }
        applyEqAndFxSettings();
        savePR();
        openEqualizerModal(onBack);
        toast(`Imported AutoEQ: ${PR.autoEqProfile}`);
      });
      document.body.appendChild(fInp);
      fInp.click();
      setTimeout(() => fInp.remove(), 2500);
    });

    const expBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'flex:1', text: 'Export Curve' });
    expBtn.addEventListener('click', () => {
      const payload = JSON.stringify({
        name: PR.autoEqProfile || `Lucent ${(PR.eqPreset || 'custom').toUpperCase()}`,
        freqs: EQ_BAND_FREQS,
        bands10: getActiveEqBands(),
        parametricBands: getParametricBands(),
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lucent_autoeq_curve.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('Exported EQ / AutoEQ curve JSON');
    });
    nodes.push(el('div', { style: 'display:flex;gap:8px;margin-bottom:8px' }, [impBtn, expBtn]));

    const sysEqBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%;margin-bottom:8px', text: 'System Equalizer Panel' });
    sysEqBtn.addEventListener('click', () => {
      haptic('light');
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openSystemEqualizer === 'function') {
        Promise.resolve(pageWin.AndroidMedia.openSystemEqualizer())
          .then((ok) => { if (!ok) toast('No system equalizer app found'); })
          .catch(() => toast('No system equalizer app found'));
      } else {
        toast('System Equalizer is available on Android');
      }
    });
    nodes.push(sysEqBtn);

    const resetBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%', text: 'Reset to Flat' });
    resetBtn.addEventListener('click', () => {
      haptic('light');
      PR.eqPreset = 'flat';
      PR.autoEqProfile = '';
      PR.autoEqBands10 = null;
      PR.customEq = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      PR.parametricBands = getDefaultParametricBands();
      applyEqAndFxSettings();
      savePR();
      openEqualizerModal(onBack);
      toast('Equalizer reset');
    });
    nodes.push(resetBtn);

    if (PR.peekWeb && typeof openNormalModal === 'function') {
      openNormalModal('Equalizer', nodes);
    } else {
      openModal('Equalizer', nodes, null, { fullScreen: true });
    }
  }

  function getDesktopDspStatus() {
    const isDrm = Boolean(IS_DESKTOP_EXT && S.engine === 'spotify' && SP_MEDIA.audioEl && SP_MEDIA.audioEl.mediaKeys);
    const isLive = Boolean(audioCtx && (S.engine === 'local' || (SP_MEDIA.audioEl && !SP_MEDIA.audioEl.mediaKeys && wiredMediaMap.get(SP_MEDIA.audioEl))));
    return { isDrm, isLive };
  }

  function openAudioFxModal(onBack) {
    const curSpatial = ['8d', '3d', 'atmos'].includes(PR.spatialMode) ? PR.spatialMode : 'off';
    const dspSt = getDesktopDspStatus();
    const spatialLbl = el('div', { className: 'eq-sec-lbl', style: 'margin-top:2px' }, [
      el('span', { text: 'Spatial Mode' }),
    ]);
    const spatialOptions = [
      ['off', 'Stereo', 'Direct mix'],
      ['3d', '3D Audio', '3D soundstage'],
      ['8d', '8D Audio', 'Earphone orbit'],
      ['atmos', 'Dolby Atmos', 'Wide spatial'],
    ];
    const spatialGrid = el('div', { className: 'eq-spatial-grid', style: 'grid-template-columns:repeat(2, 1fr)' }, spatialOptions.map(([modeKey, title, sub]) => {
      const isOn = curSpatial === modeKey;
      const card = el('button', { type: 'button', className: `eq-spatial-card ${isOn ? 'on' : ''}`.trim() }, [
        el('b', { text: title }),
        el('small', { text: sub }),
      ]);
      card.addEventListener('click', () => {
        haptic('light');
        PR.spatialMode = modeKey;
        if (modeKey !== 'off') PR.monoAudio = false;
        if (modeKey === 'atmos' && (PR.eqPreset === 'flat' || !PR.eqPreset)) PR.eqPreset = 'atmos';
        applyEqAndFxSettings();
        savePR();
        openAudioFxModal(onBack);
        toast(modeKey === '8d' ? '8D Audio enabled' : (modeKey === '3d' ? '3D Audio enabled' : (modeKey === 'atmos' ? 'Dolby Atmos enabled' : 'Stereo restored')));
      });
      return card;
    }));

    const nodes = [buildEqModeSwitcherTabs('fx', onBack)];
    if (IS_DESKTOP_EXT && dspSt.isDrm) {
      nodes.push(el('div', {
        style: 'padding:10px 12px;margin-bottom:10px;border-radius:12px;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.28);font-size:12px;line-height:1.4;color:#f59e0b',
        text: 'Widevine DRM is active on this Spotify stream. Chrome isolates DRM audio from WebAudio 8D/Atmos/EQ filters; Playback Speed & Volume work live, and full DSP engages automatically on Local or non-DRM streams.',
      }));
    }
    nodes.push(spatialLbl, spatialGrid);

    if (curSpatial === '8d') {
      const speedSeg = el('div', { className: 'ch-seg', style: 'margin-bottom:12px' }, [
        ['slow', 'Slow'],
        ['normal', 'Normal'],
        ['fast', 'Fast'],
      ].map(([spdKey, lbl]) => {
        const b = el('button', { type: 'button', className: (PR.audio8dSpeed || 'normal') === spdKey ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          PR.audio8dSpeed = spdKey;
          applyEqAndFxSettings();
          savePR();
          openAudioFxModal(onBack);
        });
        return b;
      }));
      nodes.push(speedSeg);
    }

    const mkFxToggle = (title, sub, val, onClick) => {
      const r = el('button', { type: 'button', className: 'st-row', style: 'padding:13px 14px;min-height:54px' }, [
        el('div', null, [el('b', { text: title }), el('small', { text: sub })]),
        el('span', { className: `mp-tg ${val ? 'on' : ''}`.trim() }),
      ]);
      r.addEventListener('click', () => {
        haptic('light');
        onClick();
        applyEqAndFxSettings();
        savePR();
        openAudioFxModal(onBack);
      });
      return r;
    };

    const bassRow = mkFxToggle('Bass Boost', 'Low-frequency enhancement (+6.5dB)', Boolean(PR.bassBoost), () => {
      PR.bassBoost = !PR.bassBoost;
    });
    const monoRow = mkFxToggle('Mono Audio', 'Combine left & right channels', Boolean(PR.monoAudio), () => {
      PR.monoAudio = !PR.monoAudio;
      if (PR.monoAudio && PR.spatialMode !== 'off') PR.spatialMode = 'off';
    });
    nodes.push(el('div', { className: 'ch-grp' }, [bassRow, monoRow]));

    const crossLbl = el('b', { style: 'font-size:14.5px', text: `Crossfade · ${PR.crossfadeSec || 0}s` });
    const crossSlider = el('input', { type: 'range', className: 'ch-range', min: '0', max: '12', step: '1', value: String(PR.crossfadeSec || 0), style: 'margin-top:8px' });
    crossSlider.addEventListener('input', () => {
      PR.crossfadeSec = Number(crossSlider.value) || 0;
      syncRangePct(crossSlider);
      crossLbl.textContent = `Crossfade · ${PR.crossfadeSec}s`;
    });
    crossSlider.addEventListener('change', () => {
      applyEqAndFxSettings();
      savePR();
    });
    syncRangePct(crossSlider);

    const spValEl = el('span', { style: 'font-weight:700;font-size:13px', text: `${S.speed || 1}x` });
    const speedSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0 0' }, [0.75, 1, 1.25, 1.5, 2].map((spd) => {
      const sb = el('button', {
        type: 'button',
        className: Math.abs((S.speed || 1) - spd) < 0.05 ? 'on' : '',
        text: `${spd}x`,
      });
      sb.addEventListener('click', () => {
        setActivePlaybackSpeed(spd);
        spValEl.textContent = `${spd}x`;
        openAudioFxModal(onBack);
        toast(`Speed: ${spd}x`);
      });
      return sb;
    }));
    nodes.push(el('div', { className: 'ch-grp', style: 'padding:13px 14px' }, [
      crossLbl,
      crossSlider,
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:12px' }, [
        el('b', { style: 'font-size:14.5px', text: 'Playback Speed' }),
        spValEl,
      ]),
      speedSeg,
    ]));

    if (PR.peekWeb && typeof openNormalModal === 'function') {
      openNormalModal('Audio FX', nodes);
    } else {
      openModal('Audio FX', nodes, null, { fullScreen: true });
    }
  }

  let toastTimer = null;
  function toast(msg, opts = null) {
    const hasAction = Boolean(opts && typeof opts === 'object' && typeof opts.onAction === 'function' && opts.actionLabel);
    const hideToast = () => {
      document.getElementById('toast')?.classList.remove('s', 'has-action');
      document.getElementById('spn-toast')?.classList.remove('s', 'has-action');
    };
    const fillToast = (node) => {
      if (!node) return;
      clearEl(node);
      node.appendChild(el('span', { className: 'toast-msg', text: String(msg) }));
      if (hasAction) {
        const actBtn = el('button', { type: 'button', className: 'toast-act', text: String(opts.actionLabel) });
        actBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          clearTimeout(toastTimer);
          hideToast();
          try { Promise.resolve(opts.onAction()).catch(() => { }); } catch (_mpErr) { mpLogWarn("07_fx_stats_and_builders", _mpErr); }
        });
        node.appendChild(actBtn);
      }
      node.classList.toggle('has-action', hasAction);
      node.classList.add('s');
    };
    fillToast(document.getElementById('toast'));
    fillToast(document.getElementById('spn-toast'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, Number(opts?.durationMs) || (hasAction ? 5000 : 1700));
  }

  let idleTimer = null;
  function clearIdleTimer() {
    clearTimeout(idleTimer);
    idleTimer = null;
    const f = document.getElementById('full');
    if (f) f.classList.remove('fs');
  }

  function resetIdleTimer(fromUserTouch = false) {
    const f = document.getElementById('full');
    if (!f) return;
    // Once player controls are hidden in fullscreen lyrics/canva, ONLY a real user touch wakes them.
    if (f.classList.contains('fs') && !fromUserTouch) return;
    clearTimeout(idleTimer);
    idleTimer = null;
    if (fromUserTouch && f.classList.contains('fs')) {
      f.classList.remove('fs');
      setTimeout(() => centerLyrics(false), 380);
    }
    const modalOpen = Boolean(document.getElementById('ch-modal')?.classList.contains('open'));
    const canAutoFade = S.mode === 'lyr' || f.dataset.landCanva === '1';
    if (canAutoFade && f.classList.contains('open') && !f.classList.contains('menu-o') && !seeking && !volDragging && !modalOpen) {
      idleTimer = setTimeout(() => {
        const fullEl = document.getElementById('full');
        const foot = fullEl ? fullEl.querySelector('.foot') : null;
        const stillEligible = fullEl && fullEl.classList.contains('open') && (S.mode === 'lyr' || fullEl.dataset.landCanva === '1') && !fullEl.classList.contains('menu-o') && !seeking && !volDragging;
        if (!stillEligible) return;
        if (foot) fullEl.style.setProperty('--fh', (foot.offsetHeight || 220) + 'px');
        fullEl.classList.add('fs');
        setTimeout(() => centerLyrics(false), 380);
      }, 2500);
    }
  }

  /* ================== CHORDLY UI BUILDERS ================== */
  function makeCv(item, extraClass = '') {
    const label = item?.title || item?.name || 'C';
    const [c1, c2] = trackColors(item);
    const cover = item?.cover || '';
    const initial = (String(label).trim()[0] || '♪').toUpperCase();
    const div = el('div', {
      className: `cv ${cover ? 'has-art' : ''} ${extraClass}`.trim(),
      'data-l': cover ? '' : initial,
      style: `--a:${c1};--b:${c2}`,
    });
    if (cover) {
      const img = el('img', {
        className: 'cv-img',
        src: cover,
        alt: String(label),
        loading: extraClass.includes('eager-img') ? 'eager' : 'lazy',
        decoding: 'async',
      });
      img.addEventListener('error', () => {
        div.classList.remove('has-art');
        div.setAttribute('data-l', initial);
        img.remove();
      });
      div.appendChild(img);
    }
    return div;
  }

  function makeAvatarButton() {
    const btn = el('button', {
      type: 'button',
      className: 'av',
      'aria-label': AUTH.displayName ? `${AUTH.displayName} · Settings` : 'Settings',
    });
    if (AUTH.pfpUrl) {
      const img = el('img', { src: AUTH.pfpUrl, alt: AUTH.displayName || 'Profile' });
      img.addEventListener('error', () => img.remove());
      btn.appendChild(img);
    }
    btn.addEventListener('click', () => {
      haptic('light');
      openSettingsModal();
    });
    return btn;
  }

  function getLikedTrackIds() {
    const all = S.tracks.filter((t) => S.liked.has(t.id)).map((t) => t.id);
    for (const id of S.spLikedIds) {
      if (!all.includes(id) && getTrack(id)) all.push(id);
    }
    return all;
  }

  function getOpenedIds() {
    if (S.open === 'liked') return getLikedTrackIds();
    const pl = findPlaylist(S.open);
    return pl ? (pl.ids || []) : [];
  }

  function makeChordlyRow(t, opts = {}) {
    const cur = getCurrentTrack();
    const isOn = Boolean(cur && (cur.id === t.id || (cur.uri && t.uri && cur.uri === t.uri)));
    const dotsBtn = el('button', {
      type: 'button',
      className: 'row-dots',
      'data-track-menu': t.id,
      'aria-label': 'Track options',
    }, [svgIc(opts.verticalDots ? 'vDots' : 'dots')]);
    dotsBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    dotsBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    dotsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openTrackOptionsModal(t, dotsBtn);
    });

    const subChildren = [t.artist || 'Spotify'];

    const rowChildren = [
      makeCv(t),
      el('div', { className: 'row-meta' }, [
        el('b', { text: t.title || 'Unknown Title' }),
        el('small', null, subChildren),
      ]),
    ];
    if (opts.showDuration && t.dur > 0) {
      rowChildren.push(el('span', { className: 'row-dur', text: fmt(t.dur) }));
    }
    rowChildren.push(dotsBtn);

    const rowNode = el('div', {
      className: `row ${isOn ? 'on' : ''}`.trim(),
      role: 'button',
      tabindex: '0',
      'data-track-id': t.id,
    }, rowChildren);

    const onPlayRow = () => {
      if (rowNode.dataset.swipeTs && Date.now() - Number(rowNode.dataset.swipeTs) < 380) return;
      if (typeof opts.onClick === 'function') {
        opts.onClick();
        return;
      }
      if (opts.oneOff || !(opts.ctxIds && opts.ctxIds.length)) {
        playOneOffTrack(t);
        return;
      }
      const ctx = opts.ctxIds;
      const idx = ctx.indexOf(t.id);
      if (idx < 0) {
        // Track not in context list – play as one-off so we don't silently play ctx[0]
        playOneOffTrack(t);
        return;
      }
      playIds(ctx, idx, { contextUri: opts.contextUri || null });
    };

    rowNode.addEventListener('click', (e) => {
      if (e.target && e.target.closest('.row-dots, #tabs, #mini, .mini, .cbtn')) return;
      if (rowNode.dataset.holdTs && Date.now() - Number(rowNode.dataset.holdTs) < 420) return;
      onPlayRow();
    });
    if (typeof attachSongLongPressMenu === 'function') {
      attachSongLongPressMenu(rowNode, t, opts);
    }
    rowNode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPlayRow();
      }
    });

    if (!opts.swipeQueue) return rowNode;

    const [rowC1] = trackColors(t);
    const wrap = el('div', {
      className: 'row-wrap',
      'data-swipe-queue': '1',
      style: `--row-c1:${rowC1 || '#282b36'}`,
    }, [
      el('div', { className: 'row-swipe-bg', text: '+ Up Next' }),
      rowNode,
    ]);
    let _rowColorResolved = Boolean(t?.cover && typeof coverColorCache !== 'undefined' && coverColorCache.has(t.cover));
    const ensureRowCoverColor = () => {
      if (_rowColorResolved || !t?.cover || typeof sampleCoverDominantColors !== 'function') return;
      _rowColorResolved = true;
      sampleCoverDominantColors(t.cover, (col) => {
        if (col && col.c1) wrap.style.setProperty('--row-c1', col.c1);
      });
    };
    let startX = 0;
    let startY = 0;
    let swiping = false;
    let lastDx = 0;
    const resetSwipe = () => {
      const triggered = swiping && lastDx >= 62;
      if (swiping) rowNode.dataset.swipeTs = String(Date.now());
      startX = 0;
      startY = 0;
      swiping = false;
      lastDx = 0;
      wrap.classList.remove('swiping');
      rowNode.style.transform = '';
      if (triggered) {
        haptic('medium');
        addToUpNext(t);
      }
    };
    wrap.addEventListener('touchstart', (ev) => {
      if ((ev.target && ev.target.closest('.row-dots')) || !ev.touches || !ev.touches[0]) return;
      ensureRowCoverColor();
      startX = ev.touches[0].clientX;
      startY = ev.touches[0].clientY;
      swiping = false;
      lastDx = 0;
    }, { passive: true });
    wrap.addEventListener('touchmove', (ev) => {
      if (!ev.touches || !ev.touches[0] || (!startX && !startY)) return;
      const dx = ev.touches[0].clientX - startX;
      const dy = ev.touches[0].clientY - startY;
      if (!swiping) {
        if (dx > 14 && dx > Math.abs(dy) * 1.35) {
          swiping = true;
          wrap.classList.add('swiping');
        } else if (Math.abs(dy) > 14) {
          startX = 0;
          startY = 0;
          return;
        }
      }
      if (swiping) {
        if (ev.cancelable && typeof ev.preventDefault === 'function') ev.preventDefault();
        lastDx = Math.max(0, Math.min(104, dx));
        rowNode.style.transform = `translateX(${lastDx}px)`;
        const bgEl = wrap.querySelector('.row-swipe-bg');
        if (bgEl) bgEl.textContent = lastDx >= 62 ? 'Release to queue' : '+ Up Next';
      }
    }, { passive: false });
    wrap.addEventListener('touchend', resetSwipe, { passive: true });
    wrap.addEventListener('touchcancel', resetSwipe, { passive: true });
    return wrap;
  }

  /* ================== CHORDLY MOODS (EXACT VISUAL SVG SHAPES) ================== */
  const CHORDLY_MOODS = [
    ['Energy', '#1fbf3a', [['path', { d: 'M16 3L5 14h6l-3 7 11-12h-6z' }]]],
    ['Relax', '#2eaaf0', [['ellipse', { cx: '12', cy: '6', rx: '4', ry: '2.5' }], ['ellipse', { cx: '12', cy: '11', rx: '6.5', ry: '3' }], ['ellipse', { cx: '12', cy: '17', rx: '9', ry: '4' }]]],
    ['Feeling Blue', '#2536b8', [['ellipse', { cx: '12', cy: '4', rx: '9', ry: '2' }], ['ellipse', { cx: '13', cy: '9', rx: '7', ry: '2' }], ['ellipse', { cx: '11', cy: '14', rx: '6', ry: '2' }], ['ellipse', { cx: '13', cy: '19', rx: '5', ry: '2' }]]],
  ];

  function makeMoodTile([name, color, elems], wrapStyle = '') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    for (const elem of elems) svg.appendChild(buildSvgChild(elem));
    const btn = el('button', {
      type: 'button',
      className: 'md',
      'data-mood': name,
      style: `--a:${color}`,
    }, [svg]);
    btn.addEventListener('click', async () => {
      haptic('light');
      toast(`${name} mix`);
      const qTerm = name === 'Energy' ? 'upbeat workout energy' : name === 'Relax' ? 'chill acoustic relax' : 'sad ambient indie';
      if (S.tracks.length) {
        const ids = S.tracks.map((x) => x.id);
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        playIds(ids, 0);
        return;
      }
      const hits = await searchSpotifyTracks(qTerm);
      if (hits.length) {
        playIds(hits.map((h) => h.id), 0);
      } else {
        go('search');
      }
    });
    return el('div', wrapStyle ? { style: wrapStyle } : null, [btn, el('p', { text: name })]);
  }

  function openCatalogEntryByMode(item, isNorm = false) {
    if (!item) return;
    const rawUri = String(item.uri || '');
    const id = item.id || (rawUri ? rawUri.split(':').pop() : '');
    const title = item.title || item.name || 'Collection';
    const sub = item.subtitle || item.artist || item.owner || 'Spotify';
    const cover = item.cover || item.image || '';
    const isAlbum = rawUri.includes(':album:') || item.type === 'album' || item.type === 'single';
    const plMatch = !isAlbum && id ? findPlaylist(id) : null;
    if (plMatch) {
      S.openCatalogPage = null;
      S.openArtist = null;
      S.open = plMatch.id;
      go('lib');
      return;
    }
    const pageObj = {
      kind: isAlbum ? 'album' : 'playlist',
      id,
      uri: rawUri || (id ? `spotify:${isAlbum ? 'album' : 'playlist'}:${id}` : ''),
      name: title,
      artist: sub,
      image: cover,
      tracks: null,
      loading: true,
    };
    S.openCatalogPage = pageObj;
    S.openArtist = null;
    S.open = null;
    go('lib');
    const loader = isAlbum
      ? fetchAlbumTracks({ id: pageObj.id, uri: pageObj.uri, name: pageObj.name, image: pageObj.image })
      : fetchExternalPlaylistTracks({ id: pageObj.id, uri: pageObj.uri, name: pageObj.name, image: pageObj.image });
    Promise.resolve(loader).then((trs) => {
      if (S.openCatalogPage === pageObj) {
        pageObj.tracks = Array.isArray(trs) ? trs : [];
        pageObj.loading = false;
        renderLibViewOrCurrent();
      }
    }).catch(() => {
      if (S.openCatalogPage === pageObj) {
        pageObj.tracks = [];
        pageObj.loading = false;
        renderLibViewOrCurrent();
      }
    });
  }

  function makeShelfItemCard(item, opts = {}) {
    const isSq = opts.square !== false;
    const isArtist = Boolean(item.isArtist || item.kind === 'artist' || item.type === 'artist' || String(item.uri || '').includes(':artist:'));
    const trObj = item.track || null;
    const title = item.title || item.name || trObj?.title || 'Playlist';
    const sub = item.subtitle || item.artist || item.owner || trObj?.artist || 'Spotify';
    const cov = item.cover || item.image || trObj?.cover || '';
    const cvNode = makeCv({ title, cover: cov, artist: sub }, opts.eager ? 'eager-img' : '');

    const onSelect = () => {
      haptic('light');
      if (isArtist) {
        const cached = artistInfoCache.get(normalizeArtistKey(title) || title.toLowerCase());
        const realImg = (cached && !cached.imageIsFallback && cached.image) ? cached.image : '';
        openArtistPage(title, { uri: item.uri || '', name: title, image: realImg, imageIsFallback: !realImg });
        return;
      }
      if (trObj || item.source === 'local' || item.type === 'track' || item.kind === 'track' || String(item.uri || '').includes(':track:')) {
        if (trObj) {
          upsertTrack(trObj);
          playIds([trObj.id], 0, { oneOff: true });
          return;
        }
        const tid = item.id || String(item.uri || '').split(':').pop();
        if (getTrack(tid)) {
          playIds([tid], 0, { oneOff: true });
          return;
        }
      }
      const plMatch = (!String(item.uri || '').includes(':album:') && item.id) ? findPlaylist(item.id) : null;
      if (plMatch) {
        S.openCatalogPage = null;
        S.open = plMatch.id;
        go('lib');
        return;
      }
      if (item.uri || item.type === 'album' || item.type === 'single' || item.type === 'playlist' || item.kind === 'album' || item.kind === 'playlist') {
        openCatalogEntryByMode(item, false);
        return;
      }
      if (item.id) {
        startSpotifyPlayback({ id: item.id, title, artist: sub, cover: cov });
      }
    };

    if (!isSq) {
      const card = el('button', { type: 'button', className: 'pc' }, [
        cvNode,
        el('p', null, [
          el('small', { text: item.kicker || (item.type === 'track' || item.kind === 'track' ? 'Track' : item.kind === 'album' || item.type === 'album' ? 'Album' : 'Made for You') }),
          el('b', { text: title }),
          el('small', { text: sub }),
        ]),
      ]);
      card.addEventListener('click', onSelect);
      return card;
    }

    const sqBtn = el('button', { type: 'button', style: 'width:100%' }, [cvNode]);
    sqBtn.addEventListener('click', onSelect);
    return el('div', opts.grid ? { style: 'width:48%' } : null, [
      sqBtn,
      el('p', null, [title, el('small', { text: sub })]),
    ]);
  }

