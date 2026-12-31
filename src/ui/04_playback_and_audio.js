  /* ================== SPOTIFY PLAYBACK BRIDGE ================== */
  let cachedMwebBridges = {
    store: null,
    mwebStore: null,
    history: null,
    playerApi: null,
    platform: null,
    graphql: null,
    registryByName: Object.create(null),
    registryRef: null,
    subscribedStore: null,
    subscribedPlayer: null,
    lastScanTs: 0,
  };
  let storeSyncTimer = null;
  let spRestPremiumBlocked = false;

  function getSpotifyService(name) {
    try {
      const bridges = getMwebBridges();
      const keySym = bridges.registryByName && bridges.registryByName[name];
      const reg = bridges.registryRef;
      if (keySym && reg && typeof reg.resolve === 'function') {
        return reg.resolve(keySym);
      }
      if (name === 'PlayerAPI' && bridges.playerApi) return bridges.playerApi;
      if (name === 'History' && bridges.history) return bridges.history;
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    return null;
  }

  async function callSpotifyService(name, method, ...args) {
    const svc = getSpotifyService(name);
    if (!svc || typeof svc[method] !== 'function') {
      throw new Error(`Spotify service unavailable: ${name}.${method}`);
    }
    return await svc[method](...args);
  }

  function isMwebPlaybackStore(st) {
    try {
      if (!st || typeof st.dispatch !== 'function' || typeof st.getState !== 'function') return false;
      const s = st.getState();
      return Boolean(s && s.playback && typeof s.playback === 'object' && 'current' in s.playback);
    } catch {
      return false;
    }
  }

  function isDesktopPlayerApi(obj) {
    try {
      return Boolean(
        obj &&
        typeof obj === 'object' &&
        typeof obj.play === 'function' &&
        (typeof obj.pause === 'function' || typeof obj.resume === 'function' || typeof obj.skipToNext === 'function')
      );
    } catch {
      return false;
    }
  }

  function resetMwebBridgeRefs() {
    cachedMwebBridges.store = null;
    cachedMwebBridges.mwebStore = null;
    cachedMwebBridges.history = null;
    cachedMwebBridges.playerApi = null;
    cachedMwebBridges.adManagers = null;
    cachedMwebBridges.lastScanTs = 0;
  }

  function invalidatePlaybackBridges() {
    resetMwebBridgeRefs();
  }

  function scheduleStorePoll() {
    if (storeSyncTimer) return;
    storeSyncTimer = setTimeout(() => {
      storeSyncTimer = null;
      try { pollSpotifyRuntime(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }, 40);
  }

  function ensureMwebStoreSubscription(store) {
    if (!store || typeof store.subscribe !== 'function' || cachedMwebBridges.subscribedStore === store) return;
    cachedMwebBridges.subscribedStore = store;
    try {
      let lastKey = '';
      let lastPaused = null;
      store.subscribe(() => {
        try {
          const pc = store.getState()?.playback?.current;
          const tr = pc?.track_window?.current_track;
          const k = tr ? `${tr.uri || ''}|${tr.name || ''}` : '';
          const p = typeof pc?.paused === 'boolean' ? pc.paused : null;
          if (k !== lastKey || p !== lastPaused) {
            lastKey = k;
            lastPaused = p;
            scheduleStorePoll();
          }
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      });
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
  }

  function ensureDesktopPlayerSubscription(playerApi) {
    if (!playerApi || cachedMwebBridges.subscribedPlayer === playerApi) return;
    cachedMwebBridges.subscribedPlayer = playerApi;
    try {
      const pp = playerApi?._harmony?._streamer?._playerPromise;
      if (pp && typeof pp.then === 'function') {
        pp.then((sp) => {
          if (sp) SP_MEDIA.streamerPlayer = sp;
        }).catch(() => { });
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    try {
      const localDevId = playerApi?._harmony?._controller?._playerClient?._localDeviceId ||
        playerApi?._harmony?._lastDeviceList?.find?.((x) => x && (x.is_active || x.local))?.id || '';
      if (localDevId) AUTH.deviceId = localDevId;
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    try {
      const evs = typeof playerApi.getEvents === 'function' ? playerApi.getEvents() : playerApi._events;
      if (evs && typeof evs.addListener === 'function') {
        evs.addListener('update', (ev) => {
          try {
            const d = ev?.data || ev;
            const item = d?.item || d?.track;
            if (item && item.uri) {
              if (PR.adBlock !== false && isSpotifyAdData({ uri: item.uri, title: item.name, track: item })) {
                SP_MEDIA.adActive = true;
                if (!SP_MEDIA.adActiveSince) SP_MEDIA.adActiveSince = Date.now();
                muteSpotifyMediaForAd(true);
                handleSpotifyAudioAds(true, item.uri);
                schedulePlaybackSync();
                return;
              }
              SP_MEDIA.adActive = false;
              SP_MEDIA.adActiveSince = 0;
              muteSpotifyMediaForAd(false);
              const artists = Array.isArray(item.artists) ? item.artists : [];
              SP_MEDIA.lastConnectState = {
                ...(SP_MEDIA.lastConnectState || {}),
                is_paused: typeof d.isPaused === 'boolean' ? d.isPaused : undefined,
                is_buffering: Boolean(d.isBuffering),
                duration: Number(d.duration || item.duration?.milliseconds || 0),
                position_as_of_timestamp: typeof d.positionAsOfTimestamp === 'number' ? d.positionAsOfTimestamp : Number(d.position || 0),
                timestamp: Number(d.timestamp || Date.now()),
                playback_speed: typeof d.playbackSpeed === 'number' ? d.playbackSpeed : 1,
                context: (d.context?.uri || d.contextUri) ? { uri: d.context?.uri || d.contextUri } : SP_MEDIA.lastConnectState?.context,
                track: {
                  uri: item.uri,
                  metadata: {
                    title: item.name || '',
                    artist_name: artists.map((a) => a?.name || '').filter(Boolean).join(', '),
                    image_xlarge_url: item.images?.[0]?.url || '',
                  },
                },
              };
              SP_MEDIA.lastConnectTs = Date.now();
              if (typeof d.positionAsOfTimestamp === 'number') SP_MEDIA.lastConnectPosMs = d.positionAsOfTimestamp;
              if (typeof d.isPaused === 'boolean') SP_MEDIA.playbackState = d.isPaused ? 'paused' : 'playing';
              if (d.duration > 0) SP_MEDIA.duration = d.duration / 1000;
              scheduleStorePoll();
            }
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        });
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
  }

  // Never set hidden HTMLMediaElement volume to 0 or muted=true — Chromium pauses hidden tracks at 0!
  const MP_SILENT_VOL = 0.001;
  let _spIdleParked = false;
  function parkSpotifyIdleRoute(out) {
    try {
      if (_spIdleParked || !out || !out.history || typeof out.history.replace !== 'function') return;
      if (typeof PR !== 'undefined' && PR.peekWeb) return; // Keep real route while user browses Spotify Normal UI
      const pathNow = String(pageWin.location?.pathname || '/');
      if (pathNow === '/preferences' || /\/login|\/authorize|\/account/i.test(pathNow)) return;
      _spIdleParked = true;
      // Delay briefly so initial player/token/device setup completes cleanly before shrinking Spotify's hidden DOM (~6,300 -> ~260 nodes)
      setTimeout(() => {
        try {
          if (typeof PR !== 'undefined' && PR.peekWeb) return;
          if (pageWin.location?.pathname !== '/preferences') {
            out.history.replace('/preferences');
          }
        } catch (_e) { mpLogWarn("04_playback_and_audio", _e); }
      }, 2800);
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
  }

  function getMwebBridges() {
    const out = cachedMwebBridges;
    if ((out.mwebStore || out.playerApi) && out.history) {
      if (out.mwebStore && out.subscribedStore !== out.mwebStore) ensureMwebStoreSubscription(out.mwebStore);
      if (out.history && out.playerApi) parkSpotifyIdleRoute(out);
      if (out.playerApi && out.subscribedPlayer !== out.playerApi) ensureDesktopPlayerSubscription(out.playerApi);
      return out;
    }
    const now = Date.now();
    if (now - (out.lastScanTs || 0) < 1200) return out;
    out.lastScanTs = now;
    try {
      const roots = [
        document.getElementById('main'),
        document.querySelector('[data-testid="root"]'),
        document.body?.firstElementChild,
      ].filter(Boolean);
      const queue = [];
      const visited = new Set();
      for (const node of roots) {
        const fiberKey = Object.keys(node).find((k) => k.startsWith('__reactContainer$') || k.startsWith('__reactFiber$'));
        if (fiberKey && node[fiberKey]) queue.push(node[fiberKey]);
      }
      const inspectObj = (obj) => {
        if (!obj || typeof obj !== 'object') return;
        const candStore =
          (typeof obj.dispatch === 'function' && typeof obj.getState === 'function' ? obj : null) ||
          (obj.store && typeof obj.store.dispatch === 'function' && typeof obj.store.getState === 'function' ? obj.store : null);
        if (candStore) {
          if (!out.store) out.store = candStore;
          if (!out.mwebStore && isMwebPlaybackStore(candStore)) out.mwebStore = candStore;
        }
        if (typeof obj.getRegistry === 'function') {
          try {
            if (!out.platform) out.platform = obj;
            if (!out.graphql && typeof obj.getGraphQLLoader === 'function') {
              out.graphql = obj.getGraphQLLoader();
            }
            if (obj.version) AUTH.appVersion = String(obj.version);
            const reg = obj.getRegistry();
            if (reg) out.registryRef = reg;
            const mapKeys = reg && typeof reg._map?.keys === 'function' ? reg._map.keys() : null;
            if (mapKeys) {
              for (const k of mapKeys) {
                if (k && k.description) out.registryByName[k.description] = k;
              }
            }
            const mapEntries = reg && typeof reg._map?.entries === 'function'
              ? reg._map.entries()
              : (reg && typeof reg.entries === 'function' ? reg.entries() : null);
            if (mapEntries) {
              for (const [k, v] of mapEntries) {
                const name = String(k?.description || k || '');
                const inst = v?.instance || v;
                if (!out.playerApi && (name === 'PlayerAPI' || isDesktopPlayerApi(inst)) && isDesktopPlayerApi(inst)) {
                  out.playerApi = inst;
                } else if (!out.history && name === 'History' && inst && typeof inst.push === 'function') {
                  out.history = inst;
                } else if (!out.adManagers && (name === 'AdManagers' || (inst && typeof inst === 'object' && (inst.audio?.disable || inst.inStreamApi?.disable || inst.billboard?.disable))) && inst) {
                  out.adManagers = inst;
                  if (PR.adBlock !== false && !inst.__mpAdsDisabled) {
                    inst.__mpAdsDisabled = true;
                    try { inst.audio?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.inStreamApi?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.leaderboard?.disableLeaderboard?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.billboard?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.vto?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.sponsoredPlaylist?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.sponsoredSession?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    try { inst.hpto?.disable?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                  }
                }
              }
            }
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
          try {
            const trTok = obj.getTransport?.()?._lastToken?.accessToken;
            if (trTok && typeof trTok === 'string' && !AUTH.accessToken) {
              AUTH.accessToken = trTok;
              AUTH.isAnonymous = false;
            }
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        const candPlatform =
          (typeof obj.getPlayerAPI === 'function' ? obj : null) ||
          (typeof obj.platform?.getPlayerAPI === 'function' ? obj.platform : null) ||
          (typeof pageWin.Platform?.getPlayerAPI === 'function' ? pageWin.Platform : null);
        const candPlayerApi =
          (candPlatform && typeof candPlatform.getPlayerAPI === 'function' ? candPlatform.getPlayerAPI() : null) ||
          (isDesktopPlayerApi(obj) ? obj : null) ||
          (isDesktopPlayerApi(obj.playerAPI) ? obj.playerAPI : null) ||
          (isDesktopPlayerApi(obj.player) ? obj.player : null);
        if (isDesktopPlayerApi(candPlayerApi) && !out.playerApi) {
          out.playerApi = candPlayerApi;
        }
        const candHist =
          (candPlatform && typeof candPlatform.getHistory === 'function' ? candPlatform.getHistory() : null) ||
          (typeof obj.push === 'function' && (typeof obj.replace === 'function' || typeof obj.createHref === 'function' || 'location' in obj) ? obj : null) ||
          (obj.history && typeof obj.history.push === 'function' ? obj.history : null) ||
          (obj.navigator && typeof obj.navigator.push === 'function' ? obj.navigator : null);
        if (candHist && !out.history) out.history = candHist;
      };

      let steps = 0;
      while (queue.length && steps++ < 2500) {
        const f = queue.shift();
        if (!f || visited.has(f)) continue;
        visited.add(f);
        const props = f.memoizedProps || f.pendingProps;
        inspectObj(props);
        inspectObj(props?.value);
        inspectObj(f.stateNode);
        inspectObj(f.type?._context?._currentValue);
        let ctxNode = f.dependencies?.firstContext;
        let ctxGuard = 0;
        while (ctxNode && ctxGuard++ < 12) {
          inspectObj(ctxNode.context?._currentValue);
          ctxNode = ctxNode.next;
        }

        if ((out.mwebStore || out.playerApi) && out.history) break;
        if (f.child) queue.push(f.child);
        if (f.sibling) queue.push(f.sibling);
      }
      if (out.mwebStore) ensureMwebStoreSubscription(out.mwebStore);
      if (out.playerApi) ensureDesktopPlayerSubscription(out.playerApi);
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    return out;
  }

  function getHarmonyState() {
    try {
      const bridges = getMwebBridges();
      const st = bridges.playerApi?.getState?.() || bridges.playerApi?._state || null;
      return st && typeof st === 'object' ? st : null;
    } catch {
      return null;
    }
  }

  function getMwebPlaybackCurrent() {
    try {
      const bridges = getMwebBridges();
      return bridges.mwebStore?.getState?.()?.playback?.current || null;
    } catch {
      return null;
    }
  }

  function getLiveSpotifyTrackInfo() {
    const hSt = getHarmonyState();
    const hUri = canonicalSpotifyTrackUri(hSt?.item?.uri);
    if (hUri) {
      return {
        uri: hUri,
        contextUri: hSt?.context?.uri || '',
        paused: typeof hSt?.isPaused === 'boolean' ? hSt.isPaused : undefined,
        buffering: Boolean(hSt?.isBuffering),
        title: hSt?.item?.name || '',
      };
    }
    const pc = getMwebPlaybackCurrent();
    const pcTrack = pc?.track_window?.current_track;
    const pcUri = canonicalSpotifyTrackUri(pcTrack?.uri);
    if (pcUri) {
      return {
        uri: pcUri,
        contextUri: pc?.context?.uri || '',
        paused: typeof pc?.paused === 'boolean' ? pc.paused : undefined,
        buffering: false,
        title: pcTrack?.name || '',
      };
    }
    const ps = SP_MEDIA.lastConnectState;
    const psFresh = Boolean(ps?.track?.uri && Date.now() - (SP_MEDIA.lastConnectTs || 0) < 12000);
    if (psFresh) {
      return {
        uri: canonicalSpotifyTrackUri(ps.track.uri),
        contextUri: ps?.context?.uri || '',
        paused: typeof ps?.is_paused === 'boolean' ? ps.is_paused : undefined,
        buffering: Boolean(ps?.is_buffering),
        title: ps?.track?.metadata?.title || '',
      };
    }
    const domHref =
      document.querySelector('[data-testid="now-playing-widget-v2"] a[href*="/track/"], [data-testid="now-playing-widget"] a[href*="/track/"], [data-testid="context-item-info-title"] a[href*="/track/"]')?.getAttribute('href') ||
      '';
    const domUri = canonicalSpotifyTrackUri(domHref);
    return {
      uri: domUri,
      contextUri: '',
      paused: undefined,
      buffering: false,
      title: SP_MEDIA.liveMeta?.title || '',
    };
  }

  function canonicalSpotifyTrackUri(value) {
    if (!value) return '';
    const s = String(value).trim();
    if (/^spotify:track:[a-zA-Z0-9]{22}$/.test(s)) return s;
    const m = s.match(/(?:spotify:track:|\/track\/|track[:/])([a-zA-Z0-9]{22})/);
    if (m) return `spotify:track:${m[1]}`;
    if (/^[a-zA-Z0-9]{22}$/.test(s)) return `spotify:track:${s}`;
    return '';
  }

  function findQueueIndexForId(id, preferredQi) {
    if (!id || !Array.isArray(S.queue) || !S.queue.length) return -1;
    const pref = typeof preferredQi === 'number' ? preferredQi : (S.qi || 0);
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < S.queue.length; i++) {
      if (S.queue[i] === id) {
        const dist = Math.abs(i - pref);
        if (dist < bestDist) {
          best = i;
          bestDist = dist;
        }
      }
    }
    return best;
  }

  function lyricsTrackKey(t) {
    if (!t) return '';
    const uri = canonicalSpotifyTrackUri(t.uri || t.id);
    if (uri) return uri;
    return `${t.title || ''}|${t.artist || ''}`;
  }

  function dispatchSpotifyStoreAction(action) {
    if (!action) return false;
    try {
      const st = getMwebBridges().mwebStore;
      if (st && typeof st.dispatch === 'function') {
        st.dispatch(action);
        return true;
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    return false;
  }

  function navigateSpotifySPA(pathname) {
    try {
      if (pageWin.location.pathname === pathname) return;
      const bridges = getMwebBridges();
      if (bridges.history && typeof bridges.history.push === 'function') {
        bridges.history.push(pathname);
        return;
      }
      pageWin.history.pushState({}, '', pathname);
      pageWin.dispatchEvent(new pageWin.PopStateEvent('popstate'));
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
  }

  const DWP_SKIP_FWD = ['[data-testid="control-button-skip-forward"]', '[data-testid="npv-skip-forward-button"]'];
  const DWP_SKIP_BACK = ['[data-testid="control-button-skip-back"]', '[data-testid="npv-skip-previous-button"]'];
  const DWP_PLAYPAUSE = [
    '[data-testid="now-playing-bar"] [data-testid="control-button-playpause"]',
    '[data-testid="control-button-playpause"]',
    '[data-testid="npv-play-button"]',
    '[data-testid="floating-now-playing-bar"] [data-test-id="play-pause-button"]',
    '[data-test-id="play-pause-button"]',
    '[data-testid="floating-now-playing-bar"] [data-testid="play-button"]',
  ];

  function spClickSelector(selectors) {
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      if (node) {
        try {
          node.removeAttribute('disabled');
          node.setAttribute('aria-disabled', 'false');
          node.click();
          return true;
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
    }
    return false;
  }

  let hookedStreamerPromiseRef = null;
  function getSpotifyAudioEl() {
    try {
      const pp = cachedMwebBridges.playerApi?._harmony?._streamer?._playerPromise;
      if (pp && pp !== hookedStreamerPromiseRef && typeof pp.then === 'function') {
        hookedStreamerPromiseRef = pp;
        pp.then((sp) => {
          if (sp) {
            SP_MEDIA.streamerPlayer = sp;
            if (sp._player && !isCanvasVideoEl(sp._player)) SP_MEDIA.audioEl = sp._player;
          }
        }).catch(() => { });
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    const spEl = SP_MEDIA.streamerPlayer && SP_MEDIA.streamerPlayer._player;
    if (spEl && (!spEl.dataset || spEl.dataset.mpLocal !== '1') && !isCanvasVideoEl(spEl)) {
      SP_MEDIA.audioEl = spEl;
      return spEl;
    }
    if (SP_MEDIA.mediaEls && SP_MEDIA.mediaEls.size) {
      let best = null;
      for (const m of SP_MEDIA.mediaEls) {
        if (!m || (m.dataset && m.dataset.mpLocal === '1') || isCanvasVideoEl(m)) continue;
        if (!m.paused && isFinite(m.duration) && m.duration > 20) return (SP_MEDIA.audioEl = m);
        if (isFinite(m.duration) && m.duration > 20) best = m;
      }
      if (best) return (SP_MEDIA.audioEl = best);
    }
    const cur = SP_MEDIA.audioEl;
    if (cur && (!cur.dataset || cur.dataset.mpLocal !== '1') && !isCanvasVideoEl(cur)) {
      return cur;
    }
    const found = findSpotifyAudioEl();
    if (found) SP_MEDIA.audioEl = found;
    return found;
  }

  function sendConnectPlaybackCommand(endpoint, extra) {
    if (!AUTH.accessToken) return false;
    let devId = AUTH.deviceId || '';
    if (!devId) {
      try {
        const bridges = getMwebBridges();
        const st = (bridges.mwebStore || bridges.store)?.getState?.();
        devId = st?.playback?.device?.id || '';
      } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    if (!devId) return false;
    const cmdOrigin = SP_MEDIA.spclientOrigin || 'https://gae2-spclient.spotify.com';
    const command = { endpoint, ...(extra || {}) };
    pageFetch(
      `${cmdOrigin}/connect-state/v1/player/command/from/${encodeURIComponent(devId)}/to/${encodeURIComponent(devId)}`,
      {
        method: 'POST',
        headers: {
          ...spHeaders(true),
          'app-platform': 'WebPlayer',
        },
        body: JSON.stringify({ command }),
      }
    ).catch(() => { });
    return true;
  }

  function pauseSpotifyEngine() {
    SP_MEDIA.explicitPauseTs = Date.now();
    SP_MEDIA.intendedPlayTs = 0;
    const bridges = getMwebBridges();
    if (bridges.playerApi && typeof bridges.playerApi.pause === 'function') {
      try { Promise.resolve(bridges.playerApi.pause()).catch(() => { }); return; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    if (SP_MEDIA.handlers.pause) {
      try { SP_MEDIA.handlers.pause({ action: 'pause' }); return; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    const audio = getSpotifyAudioEl();
    if (audio && !audio.paused) {
      try { audio.pause(); return; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    if (sendConnectPlaybackCommand('pause')) return;
    const label = getSpotifyPlayButtonState();
    if (label === 'playing') {
      spClickSelector(DWP_PLAYPAUSE);
    }
  }

  function findSpotifyAudioEl() {
    const spEl = SP_MEDIA.streamerPlayer?._player;
    if (spEl && (!spEl.dataset || spEl.dataset.mpLocal !== '1') && !isCanvasVideoEl(spEl)) {
      return spEl;
    }
    if (SP_MEDIA.mediaEls && SP_MEDIA.mediaEls.size) {
      for (const mEl of SP_MEDIA.mediaEls) {
        if (mEl && (!mEl.dataset || mEl.dataset.mpLocal !== '1') && !isCanvasVideoEl(mEl) && !mEl.ended) {
          return mEl;
        }
      }
    }
    const audios = document.querySelectorAll('audio');
    for (const a of audios) {
      if (!a.dataset || a.dataset.mpLocal !== '1') return a;
    }
    const videos = document.querySelectorAll('video');
    for (const v of videos) {
      if ((!v.dataset || v.dataset.mpLocal !== '1') && !isCanvasVideoEl(v)) return v;
    }
    return null;
  }

  function getSpotifyPlayButtonState() {
    for (const sel of DWP_PLAYPAUSE) {
      const btn = document.querySelector(sel);
      if (!btn) continue;
      const label = (btn.getAttribute('aria-label') || btn.getAttribute('title') || '').toLowerCase();
      if (label.includes('pause')) return 'playing';
      if (label.includes('play')) return 'paused';
      if (btn.querySelector('[data-testid*="pause"]')) return 'playing';
    }
    if (SP_MEDIA.playbackState === 'playing') return 'playing';
    if (SP_MEDIA.playbackState === 'paused') return 'paused';
    const sa = SP_MEDIA.audioEl || findSpotifyAudioEl();
    if (sa) return sa.paused ? 'paused' : 'playing';
    return 'unknown';
  }

  // Learned from Ufoex/Spotiboost: every WebView reload registers a new Connect device while the previous
  // session lingers marked active — causing play() to drive a dead session. Pull playback to this local WebView!
  let _connectPullDone = false;
  let _connectPullInFlight = false;
  let _connectPullTimer = null;
  // Proven live fix for Spotify Web Player MSE RequestAbortedError wedge (readyState=0, networkState=2, paused=true):
  // abort stale _abortController, clear rejected _initBufferPromise, bypass bad cache, pause 250ms, then replay cleanly.
  let _unwedgeInFlight = false;
  let _lastUnwedgeUri = '';
  let _lastUnwedgeTs = 0;
  async function unwedgeSpotifyMseTrack(targetUri, pApiOverride = null) {
    const uri = targetUri || getLiveSpotifyTrackInfo().uri || '';
    if (!uri || _unwedgeInFlight) return false;
    const now = Date.now();
    if (_lastUnwedgeUri === uri && now - _lastUnwedgeTs < 4500) return false;
    _unwedgeInFlight = true;
    _lastUnwedgeUri = uri;
    _lastUnwedgeTs = now;
    try {
      const pApi = pApiOverride || getMwebBridges().playerApi;
      if (!pApi) return false;
      const streamer = pApi._harmony?._streamer;
      let rp = SP_MEDIA.streamerPlayer;
      if (!rp && streamer?._playerPromise && typeof streamer._playerPromise.then === 'function') {
        try { rp = await streamer._playerPromise; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (rp) {
        SP_MEDIA.streamerPlayer = rp;
        try { rp._abortController?.abort?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        try {
          if (rp._currentContent) {
            rp._currentContent._disableCache = true;
            rp._currentContent._initBufferPromise = null;
          }
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      try { if (typeof pApi.pause === 'function') await Promise.resolve(pApi.pause()).catch(() => { }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      await new Promise((r) => setTimeout(r, 250));
      if (typeof pApi.play === 'function') {
        await Promise.resolve(pApi.play({ uri }, {}, {})).catch(() => { });
      }
      SP_MEDIA.trackSwitchTs = Date.now();
      setTimeout(pollSpotifyRuntime, 250);
      setTimeout(pollSpotifyRuntime, 900);
      return true;
    } catch {
      return false;
    } finally {
      _unwedgeInFlight = false;
    }
  }

  let _lastForcePullTs = 0;
  async function ensureLocalConnectSessionActive(force = false) {
    if (_connectPullInFlight && !force) return false;
    if (_connectPullDone && !force) return true;
    if (force && Date.now() - _lastForcePullTs < 10000) return false;
    if (force) _lastForcePullTs = Date.now();
    _connectPullInFlight = true;
    try {
      const devs = await callSpotifyService('ConnectDevicesAPI', 'getDevices').catch(() => null);
      if (!Array.isArray(devs) || !devs.length) {
        return false;
      }
      const me = devs.find((d) => d && d.isLocal);
      const act = devs.find((d) => d && d.isActive);
      if (me && me.id) AUTH.deviceId = me.id;
      if (me && (!act || !act.isLocal || force)) {
        try { await callSpotifyService('ConnectTransferAPI', 'pullToLocalDevice', {}); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        AUTH.deviceId = me.id;
        _connectPullDone = true;
        return true;
      }
      if (me) {
        _connectPullDone = true;
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      _connectPullInFlight = false;
    }
  }

  function startLocalConnectPullWatch() {
    if (_connectPullTimer || _connectPullDone) return;
    let tries = 0;
    _connectPullTimer = setInterval(async () => {
      if (_connectPullDone || ++tries > 24) {
        clearInterval(_connectPullTimer);
        _connectPullTimer = null;
        return;
      }
      const ok = await ensureLocalConnectSessionActive(false);
      if (ok) {
        clearInterval(_connectPullTimer);
        _connectPullTimer = null;
      }
    }, 1000);
  }

  async function discoverDeviceId() {
    try {
      const cDevs = await callSpotifyService('ConnectDevicesAPI', 'getDevices');
      if (Array.isArray(cDevs) && cDevs.length) {
        const localDev = cDevs.find((d) => d && d.isLocal);
        const activeDev = cDevs.find((d) => d && d.isActive);
        if (localDev && localDev.id) {
          AUTH.deviceId = localDev.id;
          if (activeDev && !activeDev.isLocal && activeDev.name === localDev.name) {
            await ensureLocalConnectSessionActive(false);
          }
          return AUTH.deviceId;
        }
        if (activeDev && activeDev.id) {
          AUTH.deviceId = activeDev.id;
          return AUTH.deviceId;
        }
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    if (AUTH.deviceId) return AUTH.deviceId;
    const tok = await ensureToken();
    if (!tok || AUTH.isAnonymous === true) return null;
    try {
      const r = await pageFetch('https://api.spotify.com/v1/me/player/devices', {
        headers: spHeaders(false),
      });
      if (r.ok) {
        const d = await r.json();
        const devs = d?.devices || [];
        const picked =
          devs.find((x) => x.is_active && /web\s*player|chrome|spotify/i.test(x.name || '')) ||
          devs.find((x) => /web\s*player/i.test(x.name || '')) ||
          devs.find((x) => x.is_active) ||
          devs[0];
        if (picked && picked.id) AUTH.deviceId = picked.id;
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    return AUTH.deviceId;
  }

  async function addToUpNext(t, opts = {}) {
    if (!t || !t.id) return false;
    upsertTrack(t);
    S._clearedQueueTrackUri = '';
    const front = Boolean(opts && opts.front);
    if (!S.queue.length && !getCurrentTrack()) {
      S.queue = [t.id];
      S.origQueue = [t.id];
      S.qi = 0;
    } else if (front) {
      S.upNext = [t.id, ...(S.upNext || []).filter((x) => x !== t.id)];
    } else {
      if (!(S.upNext || []).includes(t.id)) S.upNext.push(t.id);
    }
    if (typeof savePlaybackResumeState === 'function') savePlaybackResumeState(true);
    if (typeof precacheUpcomingQueue === 'function') setTimeout(() => precacheUpcomingQueue(3), 120);
    if (t.uri && AUTH.isAnonymous !== true) {
      let queuedViaBridge = false;
      try {
        const pApi = getMwebBridges().playerApi;
        const liveSt = pApi?.getState?.();
        const spNextUri = liveSt?.nextTracks?.[0]?.uri || liveSt?.next_tracks?.[0]?.uri || '';
        if (front && spNextUri && spNextUri === t.uri) {
          queuedViaBridge = true;
        } else if (front && pApi && typeof pApi.insertIntoQueue === 'function') {
          await pApi.insertIntoQueue([{ uri: t.uri }]);
          queuedViaBridge = true;
        }
      } catch (_mpErr) { mpLogWarn('04_queue_sync_check', _mpErr); }
      if (!queuedViaBridge) {
        try {
          await callSpotifyService('PlayerAPI', 'addToQueue', [{ uri: t.uri }]);
          queuedViaBridge = true;
        } catch {
          try {
            await callSpotifyService('PlayerAPI', 'addToQueue', { uri: t.uri });
            queuedViaBridge = true;
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
      }
      if (!queuedViaBridge && !spRestPremiumBlocked) {
        try {
          const tok = await ensureToken();
          const devId = AUTH.deviceId || (await discoverDeviceId());
          if (tok) {
            const qs = `uri=${encodeURIComponent(t.uri)}${devId ? `&device_id=${encodeURIComponent(devId)}` : ''}`;
            await pageFetch(`https://api.spotify.com/v1/me/player/queue?${qs}`, {
              method: 'POST',
              headers: spHeaders(false),
            });
          }
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
    }
    refreshQueueViewsIfOpen();
    toast(front ? `Playing “${t.title}” next` : `Added “${t.title}” to Up Next`);
    return true;
  }

  let activePlayRequestToken = 0;
  async function startSpotifyPlayback(trackOrContext) {
    if (!trackOrContext) return;

    const uri = trackOrContext.uri || `spotify:track:${trackOrContext.id}`;
    // Validate: must be a recognisable Spotify URI before we do anything
    if (!uri || (
      !uri.includes(':playlist:') &&
      !uri.includes(':album:') &&
      !uri.includes(':artist:') &&
      !uri.includes(':collection') &&
      !/^spotify:track:[a-zA-Z0-9]{22}$/.test(uri)
    )) {
      console.error('[Chordly] Invalid track URI – aborting playback:', uri, trackOrContext);
      return toast('Could not play – invalid track link');
    }

    if (!A.paused) {
      try { A.pause(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    S.engine = 'spotify';

    const trackId = uri.split(':').pop();
    const isPlaylist = uri.includes(':playlist:');
    const isCollection = uri.includes(':collection');
    const wantExactTrack = !isPlaylist && !isCollection && /^spotify:track:[a-zA-Z0-9]{22}$/.test(uri);
    const contextUri =
      isPlaylist || isCollection
        ? uri
        : trackOrContext.contextUri || null;
    if (contextUri) S.activeContextUri = contextUri;
    else if (!isPlaylist && !isCollection && trackOrContext.clearContext) S.activeContextUri = null;

    let bridges = getMwebBridges();
    if (!bridges.playerApi && !bridges.mwebStore) {
      for (let wi = 0; wi < 6; wi++) {
        await new Promise((r) => setTimeout(r, 200));
        if (typeof invalidatePlaybackBridges === 'function') invalidatePlaybackBridges();
        bridges = getMwebBridges();
        if (bridges.playerApi || bridges.mwebStore) break;
      }
    }
    let storeState = null;
    try { storeState = (bridges.mwebStore || bridges.store)?.getState?.() || null; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    const storeAnon = storeState?.session?.isAnonymous;
    if (AUTH.isAnonymous === true && storeAnon !== false) {
      toast('Sign in to Spotify to stream full tracks');
      openLoginSheet();
      return;
    }

    if (typeof invalidatePlaybackBridges === 'function' && cachedMwebBridges.playerApi) {
      try {
        if (typeof cachedMwebBridges.playerApi.getState !== 'function') {
          invalidatePlaybackBridges();
        }
      } catch { invalidatePlaybackBridges(); }
    }
    try {
      const stCheck = bridges.playerApi?.getState?.();
      if (stCheck?.item && !isSpotifyAdData({ uri: stCheck.item.uri, title: stCheck.item.name, track: stCheck.item })) {
        SP_MEDIA.adActive = false;
        SP_MEDIA.adActiveSince = 0;
        muteSpotifyMediaForAd(false);
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    if (typeof resumeAudioContextSafe === 'function') resumeAudioContextSafe();

    const reqId = ++activePlayRequestToken;
    const nowReqTs = Date.now();
    SP_MEDIA.intendedPlayTs = nowReqTs;
    SP_MEDIA.explicitPauseTs = 0;
    SP_MEDIA.trackSwitchTs = nowReqTs;
    SP_MEDIA.userSeekTs = 0;
    SP_MEDIA.trackZeroUri = uri;
    SP_MEDIA.trackZeroSinceTs = 0;
    SP_MEDIA.stallRecoveryCount = 0;
    SP_MEDIA.lastStallRecoveryTs = 0;
    SP_MEDIA.adEscapedUntilTs = 0;
    SP_MEDIA.dspBridgeActiveUntil = 0;
    SP_MEDIA.position = 0;
    if (typeof scheduleJamSync === 'function') scheduleJamSync(false);
    SP_MEDIA.lastReportedTrackKey = uri || '';
    SP_MEDIA.lastReportedPos = 0;
    if (wantExactTrack && typeof resetLyricsForTrackSwitch === 'function') {
      resetLyricsForTrackSwitch({
        id: trackOrContext.id || trackId,
        uri,
        title: trackOrContext.title || '',
        artist: trackOrContext.artist || '',
      });
    }
    const liveTrackUri = () => getLiveSpotifyTrackInfo().uri;
    const prevLiveUri = liveTrackUri();
    S.pendingSpPlay = {
      id: trackOrContext.id || trackId,
      uri,
      prevUri: prevLiveUri,
      title: trackOrContext.title || '',
      artist: trackOrContext.artist || '',
      oneOff: Boolean(trackOrContext.oneOff),
      retried: Boolean(trackOrContext._retried),
      ts: nowReqTs,
      exactTrack: wantExactTrack,
    };
    highlightPlayingRowOnly();

    const isTargetPlayingNow = () => {
      const info = getLiveSpotifyTrackInfo();
      const pc = getMwebPlaybackCurrent();
      const saLive = getSpotifyAudioEl();
      const mediaAdvancing = Boolean(saLive && !saLive.paused && isFinite(saLive.currentTime) && saLive.currentTime > 0.25 && saLive.readyState >= 2);
      const notPaused = info.paused === false || mediaAdvancing;
      if (!notPaused && !mediaAdvancing) return false;
      if (wantExactTrack) {
        return Boolean(info.uri && info.uri === uri && (mediaAdvancing || !info.buffering));
      }
      if ((isPlaylist || isCollection) && (contextUri || uri)) {
        const ctx = info.contextUri || pc?.context?.uri;
        return Boolean(info.uri && ctx && (ctx === contextUri || ctx === uri) && (mediaAdvancing || !info.buffering));
      }
      if (trackOrContext.preferContextPlay && contextUri) {
        return Boolean(info.uri && (info.contextUri || pc?.context?.uri) === contextUri && (mediaAdvancing || !info.buffering));
      }
      return false;
    };

    const dispatchReduxPlay = (targetUri, options) => {
      if (!bridges.mwebStore || typeof bridges.mwebStore.dispatch !== 'function') return false;
      try {
        bridges.mwebStore.dispatch({
          type: 'PLAY_URI',
          uri: targetUri,
          deviceId: null,
          options: {
            shuffle: false,
            playOrigin: { referrerIdentifier: isPlaylist ? 'playlist' : 'chordly' },
            ...(options || {}),
          },
          deviceType: 'smartphone',
        });
        return true;
      } catch {
        return false;
      }
    };

    const wantShuffle = (S.shuffleMode || 'off') !== 'off';
    const sessProd = storeState?.session?.product || storeState?.session?.productState?.product || storeState?.session?.user?.product || null;
    if (sessProd && !AUTH.product) AUTH.product = sessProd;
    const isFreeTier = Boolean(sessProd && sessProd !== 'premium');
    const preferContext = Boolean(trackOrContext.preferContextPlay && contextUri && !wantExactTrack);
    const isOneOff = Boolean(trackOrContext.oneOff || (wantExactTrack && (!contextUri || trackOrContext.clearContext)));
    const spShuffleFlag = ((isPlaylist || isCollection) && !wantExactTrack) ? wantShuffle : false;

    const dispatchPrimaryPlay = () => {
      if ((isPlaylist || isCollection || preferContext) && !wantExactTrack) {
        const ctxTarget = (isPlaylist || isCollection) ? uri : contextUri;
        const ok = dispatchReduxPlay(ctxTarget, {
          shuffle: spShuffleFlag,
          playOrigin: { referrerIdentifier: isPlaylist || preferContext ? 'playlist' : 'collection' },
        });
        if (ok && bridges.mwebStore && typeof bridges.mwebStore.dispatch === 'function') {
          try { bridges.mwebStore.dispatch({ type: 'SET_SHUFFLE', shuffle: spShuffleFlag }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        return ok;
      }
      if (wantExactTrack && contextUri && !trackOrContext.clearContext && !isOneOff && !isFreeTier) {
        return dispatchReduxPlay(contextUri, {
          trackURI: uri,
          skipToUri: uri,
          offset: { uri },
          shuffle: false,
          playOrigin: { referrerIdentifier: 'playlist' },
        });
      }
      if (wantExactTrack) {
        return dispatchReduxPlay(uri, {
          shuffle: false,
          playOrigin: { referrerIdentifier: 'track' },
        });
      }
      return false;
    };

    // Stage 0 (0ms, synchronous inside tap): fire Harmony PlayerClient / mweb Redux / Connect BEFORE any UI work
    const devId =
      bridges.playerApi?._harmony?._controller?._playerClient?._localDeviceId ||
      bridges.playerApi?._harmony?._lastDeviceList?.find?.((x) => x && (x.is_active || x.local))?.id ||
      AUTH.deviceId ||
      storeState?.playback?.device?.id ||
      '';
    if (devId && !AUTH.deviceId) AUTH.deviceId = devId;
    const cmdOrigin = SP_MEDIA.spclientOrigin || 'https://gae2-spclient.spotify.com';
    let fastHarmonySent = false;
    let fastConnectSent = false;

    const useContextSkipTo = false;
    const allowContextSkipToFallback = Boolean(
      wantExactTrack &&
      contextUri &&
      contextUri !== uri &&
      !trackOrContext.clearContext &&
      !isOneOff &&
      !isFreeTier
    );
    const resolvedPlayCtxUri =
      (isPlaylist || isCollection || preferContext) && !wantExactTrack
        ? ((isPlaylist || isCollection) ? uri : contextUri)
        : uri;
    const playViaPlayerApi = (api, forceSkipToCtx = false) => {
      if (forceSkipToCtx && allowContextSkipToFallback) {
        return Promise.resolve(api.play({ uri: contextUri }, {}, { skipTo: { uri } })).catch(() => Promise.resolve(api.play({ uri }, {}, {})));
      }
      return Promise.resolve(api.play({ uri: resolvedPlayCtxUri }, {}, {}));
    };

    const sendConnectPlayFast = (overrideDevId = '') => {
      const targetDev = overrideDevId || AUTH.deviceId || devId;
      if (!targetDev || !AUTH.accessToken) return false;
      const body = {
        command: {
          context: {
            uri: resolvedPlayCtxUri,
            url: `context://${resolvedPlayCtxUri}`,
            metadata: {},
          },
          play_origin: {
            feature_identifier: isPlaylist || isCollection || preferContext ? 'playlist' : 'track',
            feature_version: 'web-player',
            referrer_identifier: 'deeplink',
          },
          options: {
            ...(isFreeTier || !sessProd ? { license: 'tft' } : {}),
            skip_to: useContextSkipTo ? { track_uri: uri } : {},
            player_options_override:
              (isPlaylist || isCollection || preferContext) && !wantExactTrack && spShuffleFlag
                ? { shuffling_context: true }
                : {},
          },
          endpoint: 'play',
        },
      };
      pageFetch(
        `${cmdOrigin}/connect-state/v1/player/command/from/${encodeURIComponent(targetDev)}/to/${encodeURIComponent(targetDev)}`,
        {
          method: 'POST',
          headers: {
            ...spHeaders(true),
            'app-platform': 'WebPlayer',
          },
          body: JSON.stringify(body),
        }
      ).then(() => {
        if (reqId === activePlayRequestToken) {
          setTimeout(pollSpotifyRuntime, 90);
          setTimeout(pollSpotifyRuntime, 260);
          setTimeout(pollSpotifyRuntime, 550);
        }
      }).catch(() => { });
      return true;
    };

    const dispatchDesktopHarmonyPlay = () => {
      try {
        const pApi = bridges.playerApi;
        const h = pApi?._harmony;
        if (!pApi && !h) return false;
        const pc = h?._controller?._playerClient;
        const localDev =
          pc?._localDeviceId ||
          h?._lastDeviceList?.find?.((x) => x && (x.is_active || x.local))?.id ||
          devId ||
          null;
        if (localDev) AUTH.deviceId = localDev;
        try {
          if (typeof h?.activateElement === 'function') Promise.resolve(h.activateElement()).catch(() => { });
          else if (h?._autoActivateElement && typeof h._activateElement === 'function') h._activateElement();
          if (SP_MEDIA.streamerPlayer) {
            if (typeof SP_MEDIA.streamerPlayer.activateElement === 'function') Promise.resolve(SP_MEDIA.streamerPlayer.activateElement()).catch(() => { });
            else if (typeof SP_MEDIA.streamerPlayer._activateElement === 'function') Promise.resolve(SP_MEDIA.streamerPlayer._activateElement()).catch(() => { });
          }
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        const hCurSt = typeof pApi?.getState === 'function' ? pApi.getState() : null;
        if (wantExactTrack && hCurSt?.item?.uri === uri && hCurSt?.isPaused === true && typeof pApi?.resume === 'function') {
          try {
            Promise.resolve(pApi.resume()).then(() => {
              if (reqId === activePlayRequestToken) {
                setTimeout(pollSpotifyRuntime, 80);
                setTimeout(pollSpotifyRuntime, 260);
              }
            }).catch(() => { });
            return true;
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        if (hCurSt?.item?.uri && String(hCurSt.item.uri).startsWith('spotify:ad:') && hCurSt.isPaused === true && hCurSt?.restrictions?.canResume !== false && typeof pApi?.resume === 'function') {
          try { Promise.resolve(pApi.resume()).catch(() => { }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        const devActive = Boolean(h?._localPlayerEnabled && h?._lastDeviceList?.some?.((d) => d && (d.is_active || d.is_controllable)));
        if (!devActive) {
          ensureLocalConnectSessionActive(false).catch(() => { });
        }
        const license = (typeof pc?.getDeviceLicense === 'function' ? pc.getDeviceLicense() : '') || (isFreeTier || !sessProd ? 'tft' : '');
        const onPlayDispatched = () => {
          if (reqId === activePlayRequestToken) {
            setTimeout(pollSpotifyRuntime, 80);
            setTimeout(pollSpotifyRuntime, 250);
            setTimeout(pollSpotifyRuntime, 600);
          }
        };
        let _recoveredOnce = false;
        const onPlayError = (err) => {
          if (reqId !== activePlayRequestToken || isTargetPlayingNow() || SP_MEDIA.adActive || _recoveredOnce) return;
          _recoveredOnce = true;
          const errMsg = String(err?.message || err || '');
          const isNoDev = /no such device|404|not found|inactive/i.test(errMsg);
          const isSkipDisallowed = /not allowed|harmonyerror/i.test(errMsg);
          if (isSkipDisallowed) {
            SP_MEDIA.skipNextDisallowedUntil = Date.now() + 25000;
            // Direct track URI play without touching Connect session (avoids AAudio teardown/lag)
            if (typeof pApi?.play === 'function') {
              Promise.resolve(pApi.play({ uri }, {}, {})).then(onPlayDispatched).catch(() => { });
            }
            return;
          }
          if (!isNoDev) {
            // Do NOT force-pull Connect device on non-device errors — prevents onAudioFocusChange(-1) & audio glitches
            if (AUTH.deviceId) sendConnectPlayFast(AUTH.deviceId);
            return;
          }
          _connectPullDone = false;
          AUTH.deviceId = null;
          ensureLocalConnectSessionActive(true)
            .then(() => discoverDeviceId())
            .then(async (freshId) => {
              if (reqId !== activePlayRequestToken || isTargetPlayingNow()) return;
              const useId = freshId || AUTH.deviceId || '';
              if (useId) AUTH.deviceId = useId;
              try {
                if (typeof h?.activateElement === 'function') await Promise.resolve(h.activateElement()).catch(() => { });
              } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
              if (typeof pApi?.play === 'function') {
                try {
                  await playViaPlayerApi(pApi);
                  onPlayDispatched();
                  return;
                } catch (_e2) { /* fall through to Connect REST */ }
              }
              if (useId) sendConnectPlayFast(useId);
            })
            .catch(() => {
              if (reqId === activePlayRequestToken && !isTargetPlayingNow() && AUTH.deviceId) sendConnectPlayFast(AUTH.deviceId);
            });
        };
        if (!useContextSkipTo && devActive && pc && typeof pc.play === 'function') {
          const payload = {
            context: {
              uri: resolvedPlayCtxUri,
              url: `context://${resolvedPlayCtxUri}`,
              metadata: {},
            },
            play_origin: {
              feature_identifier: isPlaylist || isCollection || preferContext ? 'playlist' : 'track',
              feature_version: pApi._defaultFeatureVersion || 'web-player',
            },
            options: {
              ...(license ? { license } : {}),
              skip_to: {},
              ...(spShuffleFlag ? { player_options_override: { shuffling_context: true } } : {}),
            },
            logging_params: {
              command_initiated_time: Date.now(),
            },
          };
          pc.play(payload, localDev).then(onPlayDispatched).catch(() => {
            if (typeof pApi.play === 'function') {
              playViaPlayerApi(pApi).then(onPlayDispatched).catch(onPlayError);
            } else {
              onPlayError();
            }
          });
          return true;
        }
        if (typeof pApi?.play === 'function') {
          playViaPlayerApi(pApi)
            .then(onPlayDispatched)
            .catch(onPlayError);
          return true;
        }
        if (typeof h?.playURI === 'function') {
          Promise.resolve(h.playURI(useContextSkipTo ? uri : resolvedPlayCtxUri, null, {}))
            .then(onPlayDispatched)
            .catch(onPlayError);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    };

    const isDesktopHarmony = Boolean(bridges.playerApi?._harmony || typeof bridges.playerApi?.play === 'function');
    // If Spotify's active MSE streamer content is already wedged (rs=0, ns=2), clear the stale aborted promise BEFORE playing
    try {
      const rpPre = SP_MEDIA.streamerPlayer;
      if (rpPre && rpPre._player && rpPre._player.readyState === 0 && rpPre._player.networkState === 2) {
        try { rpPre._abortController?.abort?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        if (rpPre._currentContent) {
          rpPre._currentContent._disableCache = true;
          rpPre._currentContent._initBufferPromise = null;
        }
      }
    } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    const dispatchedRedux = isDesktopHarmony ? false : dispatchPrimaryPlay();
    if (!dispatchedRedux) {
      fastHarmonySent = dispatchDesktopHarmonyPlay();
      if (!fastHarmonySent) fastConnectSent = sendConnectPlayFast();
    } else {
      setTimeout(pollSpotifyRuntime, 160);
      setTimeout(pollSpotifyRuntime, 420);
    }
    // Fast auto-unwedge guard: if target track stays stuck at rs=0/ns=2 after 2.8s, run proven abort+pause+play recovery once
    if (wantExactTrack && isDesktopHarmony) {
      setTimeout(() => {
        if (reqId !== activePlayRequestToken) return;
        const rpChk = SP_MEDIA.streamerPlayer;
        const stChk = bridges.playerApi?.getState?.();
        if (
          stChk?.item?.uri === uri &&
          !stChk.isPaused &&
          rpChk?._player &&
          rpChk._player.readyState === 0 &&
          rpChk._player.networkState === 2 &&
          (rpChk._player.currentTime || 0) <= 0.15
        ) {
          unwedgeSpotifyMseTrack(uri, bridges.playerApi);
        }
      }, 2800);
    }

    if (wantExactTrack && trackOrContext.title && !String(trackOrContext.title).startsWith('Loading')) {
      SP_MEDIA.lastReportedTrackKey = uri || trackOrContext.title;
      SP_MEDIA.lastReportedPos = 0;
      S.spActiveTrack = {
        id: trackOrContext.id || trackId,
        uri,
        title: trackOrContext.title,
        artist: trackOrContext.artist || 'Spotify',
        cover: trackOrContext.cover || '',
        dur: Number(trackOrContext.dur || 0),
        pos: 0,
        paused: false,
        source: 'spotify',
      };
      fadeInTrackKey = '';
      autoCrossfadePending = false;
      Promise.resolve().then(() => {
        if (reqId === activePlayRequestToken) {
          updateUI();
          refreshQueueViewsIfOpen();
        }
      });
    }

    const startDomFallback = () => {
      if (reqId !== activePlayRequestToken) return;
      if (isTargetPlayingNow()) {
        S.pendingSpPlay = null;
        return;
      }

      const targetPath = isPlaylist
        ? `/playlist/${trackId}`
        : isCollection
          ? '/collection/tracks'
          : uri.includes(':album:')
            ? `/album/${trackId}`
            : uri.includes(':artist:')
              ? `/artist/${trackId}`
              : `/track/${trackId}`;

      const prevMainH1 = (document.querySelector('[data-testid="track-page"] h1, [data-testid="entityTitle"] h1, [data-testid="track-view"] h1')?.textContent || '').trim();
      const prevLocPath = String(pageWin.location?.pathname || '');
      navigateSpotifySPA(targetPath);

      let attempts = 0;
      let switchedStandalone = false;
      let rowClickedAtAttempt = -1;
      const tryClickPlay = () => {
        if (reqId !== activePlayRequestToken) return;
        if (isTargetPlayingNow()) {
          S.pendingSpPlay = null;
          return;
        }
        attempts++;
        const mainRoot = document.getElementById('main') || document.querySelector('[data-testid="root"]') || document.body;
        if (!mainRoot) return;

        const isCtxPlay = Boolean((isPlaylist || isCollection || preferContext) && !wantExactTrack);
        if (!isCtxPlay && !switchedStandalone) {
          const linkEl = mainRoot.querySelector(`a[href*="/track/${trackId}"]`);
          const rowNode =
            (linkEl && linkEl.closest('[data-testid="tracklist-row"], [data-testid="track-row"]')) ||
            mainRoot.querySelector(`[data-testid="track-row"][id*="${uri}"]`) ||
            mainRoot.querySelector(`[id*="${uri}"]`);
          if (rowNode) {
            const isRowDisabled =
              rowNode.hasAttribute('disabled') ||
              rowNode.getAttribute('aria-disabled') === 'true' ||
              Boolean(rowNode.querySelector('[disabled], [aria-disabled="true"]'));
            if (isRowDisabled && targetPath !== `/track/${trackId}`) {
              switchedStandalone = true;
              navigateSpotifySPA(`/track/${trackId}`);
              setTimeout(tryClickPlay, 220);
              return;
            }
            if (rowClickedAtAttempt < 0) {
              rowClickedAtAttempt = attempts;
              try { rowNode.scrollIntoView({ block: 'center' }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
              const rowPlayBtn = rowNode.querySelector('[data-testid="play-button"], button[aria-label*="Play" i]');
              if (rowPlayBtn) {
                try { rowPlayBtn.click(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
              } else {
                try {
                  rowNode.click();
                  if (typeof pageWin.MouseEvent === 'function') {
                    rowNode.dispatchEvent(new pageWin.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
                  }
                } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
              }
              setTimeout(pollSpotifyRuntime, 200);
              setTimeout(pollSpotifyRuntime, 520);
              setTimeout(tryClickPlay, 550);
              return;
            }
            if (targetPath !== `/track/${trackId}`) {
              switchedStandalone = true;
              navigateSpotifySPA(`/track/${trackId}`);
              setTimeout(tryClickPlay, 220);
              return;
            }
          }
          if (targetPath !== `/track/${trackId}` && attempts >= 3) {
            switchedStandalone = true;
            navigateSpotifySPA(`/track/${trackId}`);
            setTimeout(tryClickPlay, 220);
            return;
          }
        }

        const scopedSelectors = isCtxPlay
          ? [
              '[data-testid="playlist-page"] [data-testid="action-bar-row"] [data-testid="play-button"]',
              '[data-testid="album-page"] [data-testid="action-bar-row"] [data-testid="play-button"]',
              '[data-testid="action-bar-row"] [data-testid="play-button"]',
              '[data-testid="entity-play-button"] button',
              '[data-testid="entity-play-button"]',
            ]
          : [
              '[data-testid="track-page"] [data-testid="action-bar-row"] [data-testid="play-button"]',
              '[data-testid="track-view"] [data-testid="entity-play-button"] button',
              '[data-testid="track-view"] [data-testid="play-button"]',
              '[data-testid="track-page"] [data-testid="entity-play-button"] button',
              '[data-testid="track-page"] [data-testid="play-button"]',
              '[data-testid="action-bar-row"] [data-testid="play-button"]',
              '[data-testid="entity-play-button"] button',
            ];
        let playBtn = null;
        for (const sel of scopedSelectors) {
          for (const cand of mainRoot.querySelectorAll(sel)) {
            if (cand && !cand.closest('[data-testid="left-sidebar"], [class*="legacy-list-row"], [data-testid="now-playing-bar"], [data-testid="floating-now-playing-bar"], [data-testid="tracklist-row"], [data-testid="card"], [role="listitem"]') && !/liked songs/i.test(cand.getAttribute('aria-label') || '')) {
              playBtn = cand;
              break;
            }
          }
          if (playBtn) break;
        }
        const curPath = String(pageWin.location?.pathname || '');
        const curH1 = (mainRoot.querySelector('[data-testid="track-page"] h1, [data-testid="entityTitle"] h1, [data-testid="track-view"] h1')?.textContent || '').trim();
        const hasTrackDom = wantExactTrack && trackId
          ? (curPath.includes(trackId) && Boolean(mainRoot.querySelector('[data-testid="track-page"], [data-testid="track-view"]')))
          : Boolean(mainRoot.querySelector(`[data-testid="track-view"], [data-testid="track-page"], a[href*="/track/${trackId}"]`));
        const wantedTitlePrefix = String(trackOrContext.title || '').trim().toLowerCase().slice(0, 12);
        const titleMatches = Boolean(wantedTitlePrefix && wantedTitlePrefix !== 'loading trac' && curH1.toLowerCase().includes(wantedTitlePrefix));
        const pageTransitioned = (!wantExactTrack || !trackId || curPath.includes(trackId)) && (prevLocPath === targetPath || titleMatches || (curH1 && curH1 !== prevMainH1) || hasTrackDom || attempts >= 16);
        if (attempts === 3 && !pageTransitioned && !bridges.history) {
          bridges.lastScanTs = 0;
          const refreshed = getMwebBridges();
          if (refreshed.history && typeof refreshed.history.push === 'function') {
            try { refreshed.history.push(targetPath); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
          }
        }
        const trackPageReady = !isCtxPlay && curPath.includes(`/track/${trackId}`) && pageTransitioned;
        if (playBtn && (isCtxPlay || trackPageReady)) {
          const lbl = (playBtn.getAttribute('aria-label') || playBtn.getAttribute('title') || '').toLowerCase();
          if (lbl.includes('pause')) {
            if (!isPlaylist && !isCollection) {
              setTimeout(pollSpotifyRuntime, 140);
              return;
            }
          } else {
            try {
              playBtn.removeAttribute('disabled');
              playBtn.setAttribute('aria-disabled', 'false');
              playBtn.click();
            } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
          }
          setTimeout(pollSpotifyRuntime, 180);
          setTimeout(pollSpotifyRuntime, 520);
          return;
        }
        if (attempts < 32) {
          setTimeout(tryClickPlay, 140);
        } else {
          S.pendingSpPlay = null;
        }
      };
      setTimeout(tryClickPlay, 60);
    };

    const tryRestPlay = async () => {
      const restProduct = AUTH.product || storeState?.session?.product || storeState?.session?.productState?.product || storeState?.session?.user?.product;
      if (spRestPremiumBlocked || (restProduct && restProduct !== 'premium')) return false;
      const token = await ensureToken();
      const devId = await discoverDeviceId();
      if (reqId !== activePlayRequestToken || !token || !devId) return false;
      const sendPlayBody = async (body) => {
        const res = await pageFetch(
          `https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(devId)}`,
          {
            method: 'PUT',
            headers: spHeaders(true),
            body: JSON.stringify(body),
          }
        );
        if (res.status === 403) {
          spRestPremiumBlocked = true;
          return 'blocked';
        }
        if (res.ok || res.status === 204 || res.status === 202) return 'ok';
        return 'fail';
      };
      try {
        const body = wantExactTrack
          ? { uris: [uri] }
          : isPlaylist || isCollection
            ? { context_uri: uri }
            : contextUri && !isOneOff
              ? { context_uri: contextUri, offset: { uri } }
              : { uris: [uri] };
        const sendIfActive = async (body) => {
          if (reqId !== activePlayRequestToken) return 'stale';
          return sendPlayBody(body);
        };
        let status = await sendIfActive(body);
        if (status === 'fail' && body.context_uri && wantExactTrack) {
          status = await sendIfActive({ uris: [uri] });
        } else if (status === 'fail' && wantExactTrack === false && contextUri && !isPlaylist && !isCollection && !isOneOff) {
          status = await sendIfActive({ uris: [uri] });
        }
        if (status === 'ok') {
          setTimeout(pollSpotifyRuntime, 180);
          setTimeout(pollSpotifyRuntime, 550);
          return true;
        }
      } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      return false;
    };

    const spotifySwitchedToOtherTrack = () => {
      const cur = liveTrackUri();
      return Boolean(wantExactTrack && cur && cur !== uri && cur !== prevLiveUri && !isCurrentPaused());
    };

    const forceDirectUriFallback = async () => {
      if (!wantExactTrack || reqId !== activePlayRequestToken || !S.pendingSpPlay || S.pendingSpPlay.retriedDirect) return false;
      S.pendingSpPlay.retriedDirect = true;
      S.pendingSpPlay.ts = Date.now();
      const freshB = getMwebBridges();
      if (freshB.mwebStore && typeof freshB.mwebStore.dispatch === 'function') {
        try {
          freshB.mwebStore.dispatch({ type: 'PLAY_URI', uri, deviceId: null, options: { shuffle: false, playOrigin: { referrerIdentifier: 'track' } } });
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (freshB.playerApi && typeof freshB.playerApi.play === 'function') {
        try { await Promise.resolve(freshB.playerApi.play({ uri }, {}, {})); return true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (devId && AUTH.accessToken) {
        pageFetch(`${cmdOrigin}/connect-state/v1/player/command/from/${encodeURIComponent(devId)}/to/${encodeURIComponent(devId)}`, {
          method: 'POST',
          headers: { ...spHeaders(true), 'app-platform': 'WebPlayer' },
          body: JSON.stringify({
            command: {
              context: { uri, url: `context://${uri}`, metadata: {} },
              play_origin: { feature_identifier: 'track', feature_version: 'web-player', referrer_identifier: 'deeplink' },
              options: { ...(isFreeTier || !sessProd ? { license: 'tft' } : {}), skip_to: {} },
              endpoint: 'play',
            },
          }),
        }).catch(() => { });
        return true;
      }
      return false;
    };

    if (dispatchedRedux || fastHarmonySent || fastConnectSent) {
      const isTargetBuffering = (allowZeroStallFallback = false) => {
        const curU = liveTrackUri();
        const stM = (bridges.mwebStore || bridges.store)?.getState?.();
        const pcCur = stM?.playback?.current;
        const hSt = bridges.playerApi?.getState?.();
        if (hSt && hSt.isPaused === true) return false;
        if (pcCur && pcCur.paused === true) return false;
        const saLive = getSpotifyAudioEl();
        if (allowZeroStallFallback && saLive && saLive.readyState === 0 && (!saLive.currentTime || saLive.currentTime <= 0.1)) {
          return false;
        }
        if (stM?.playback?.isBuffering && (!wantExactTrack || curU === uri || !curU)) return true;
        return Boolean(hSt?.isBuffering && (!wantExactTrack || curU === uri || !curU));
      };
      // Stage 1 verification (2.4s): Harmony takes ~0.9-2.2s for manifest + Widevine license + MSE init.
      // Never re-call pApi.play() mid-load on an in-flight target track (aborts MSE _currentFillOperation).
      setTimeout(async () => {
        if (reqId !== activePlayRequestToken) return;
        const curLiveU = liveTrackUri();
        const hCur = bridges.playerApi?.getState?.();
        if (curLiveU && curLiveU.startsWith('spotify:ad:')) {
          if (hCur?.isPaused === true && hCur?.restrictions?.canResume !== false && typeof bridges.playerApi?.resume === 'function') {
            try { await Promise.resolve(bridges.playerApi.resume()); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
          }
          setTimeout(() => {
            if (reqId === activePlayRequestToken && !isTargetPlayingNow()) startDomFallback();
          }, 1400);
          return;
        }
        if (SP_MEDIA.adActive) return;
        if (wantExactTrack && curLiveU === uri && (hCur?.isPaused === false || hCur?.isBuffering === true)) return;
        if (isTargetPlayingNow() || isTargetBuffering(false)) return;
        if (spotifySwitchedToOtherTrack()) {
          if (reqId !== activePlayRequestToken) return;
          await forceDirectUriFallback();
          if (reqId !== activePlayRequestToken) return;
          setTimeout(async () => {
            if (reqId !== activePlayRequestToken || isTargetPlayingNow() || SP_MEDIA.adActive) return;
            const cU = liveTrackUri();
            const hN = getHarmonyState();
            if (wantExactTrack && cU === uri && (hN?.isPaused === false || hN?.isBuffering === true)) return;
            await tryRestPlay();
          }, 1400);
          return;
        }
        if (typeof resetMwebBridgeRefs === 'function') resetMwebBridgeRefs();
        const freshB = getMwebBridges();
        if (freshB.playerApi?._harmony && typeof freshB.playerApi._harmony._activateElement === 'function') {
          try { freshB.playerApi._harmony._activateElement(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        if (SP_MEDIA.streamerPlayer && typeof SP_MEDIA.streamerPlayer.activateElement === 'function') {
          try { Promise.resolve(SP_MEDIA.streamerPlayer.activateElement()).catch(() => { }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        const fSt = freshB.playerApi?.getState?.();
        if (wantExactTrack && fSt?.item?.uri === uri && fSt?.isPaused === true && typeof freshB.playerApi?.resume === 'function') {
          try { await Promise.resolve(freshB.playerApi.resume()); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        } else if (dispatchedRedux) {
          dispatchPrimaryPlay();
        } else if (fastHarmonySent && freshB.playerApi && typeof freshB.playerApi.play === 'function') {
          try {
            await Promise.resolve(freshB.playerApi.play({ uri: resolvedPlayCtxUri }, {}, {})).catch(async () => {
              if (allowContextSkipToFallback) return playViaPlayerApi(freshB.playerApi, true);
              return sendConnectPlayFast();
            });
          } catch {
            dispatchDesktopHarmonyPlay();
          }
        } else if (fastHarmonySent) dispatchDesktopHarmonyPlay();
        else sendConnectPlayFast();
        setTimeout(async () => {
          if (reqId !== activePlayRequestToken || SP_MEDIA.adActive) return;
          const curU2 = liveTrackUri();
          const hCur2 = getHarmonyState();
          if (wantExactTrack && curU2 === uri && (hCur2?.isPaused === false || hCur2?.isBuffering === true)) return;
          if (isTargetPlayingNow() || isTargetBuffering(true)) return;
          if (spotifySwitchedToOtherTrack()) {
            await forceDirectUriFallback();
            return;
          }
          if (allowContextSkipToFallback && freshB.playerApi && typeof freshB.playerApi.play === 'function') {
            try { await playViaPlayerApi(freshB.playerApi, true); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
            await new Promise((r) => setTimeout(r, 1200));
            const hAfterCtx = getHarmonyState();
            if (reqId !== activePlayRequestToken || (hAfterCtx?.item?.uri === uri && !hAfterCtx?.isPaused) || isTargetPlayingNow() || isTargetBuffering(true)) return;
          }
          const okRest = await tryRestPlay();
          if (!okRest && reqId === activePlayRequestToken && !isTargetPlayingNow() && !isTargetBuffering(true) && !spotifySwitchedToOtherTrack() && !SP_MEDIA.adActive) {
            startDomFallback();
          }
        }, 2000);
      }, 2400);
      return;
    }

    const okRest = await tryRestPlay();
    if (!okRest && reqId === activePlayRequestToken) {
      startDomFallback();
    }
  }

  /* ================== LOCAL + HYBRID AUDIO ENGINE ================== */
  const A =
    typeof Audio === 'function'
      ? new Audio()
      : {
          dataset: {},
          volume: 1,
          playbackRate: 1,
          paused: true,
          currentTime: 0,
          duration: 0,
          play: () => Promise.resolve(),
          pause() {},
          removeAttribute() {},
        };
  A.dataset.mpLocal = '1';
  try { A.crossOrigin = 'anonymous'; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }

  let CTX = [];
  let seeking = false;
  let sleepT = null;
  let sleepEndOfTrack = false;
  let sleepEndOfQueue = false;
  let abLoop = { a: null, b: null, lastJumpTs: 0 };

  function checkAbLoopTick(pos) {
    if (abLoop.a === null || abLoop.b === null) return;
    const nowLoopTs = Date.now();
    if (pos >= abLoop.b - 0.15 && nowLoopTs - (abLoop.lastJumpTs || 0) > 1100) {
      abLoop.lastJumpTs = nowLoopTs;
      doSeek(abLoop.a);
    }
  }

  function getSleepTimerLabel() {
    if (sleepEndOfTrack) return 'End of song';
    if (sleepEndOfQueue) return 'End of queue';
    if (S.sleep > 0) return `${S.sleep} min`;
    return 'Off';
  }

  function cycleSleepTimer() {
    const steps = [0, 5, 15, 30, 60, 'eot', 'eoq'];
    const curKey = sleepEndOfTrack ? 'eot' : (sleepEndOfQueue ? 'eoq' : (S.sleep || 0));
    const nextKey = steps[(steps.indexOf(curKey) + 1) % steps.length];
    setSleepTimer(nextKey);
  }

  function setSleepTimer(val) {
    clearTimeout(sleepT);
    sleepEndOfTrack = false;
    sleepEndOfQueue = false;
    if (val === 'eot') {
      sleepEndOfTrack = true;
      S.sleep = 0;
      toast('Sleep timer: End of current song');
      return;
    }
    if (val === 'eoq') {
      sleepEndOfQueue = true;
      S.sleep = 0;
      toast('Sleep timer: End of queue');
      return;
    }
    const mins = Math.max(0, Number(val) || 0);
    S.sleep = mins;
    if (mins > 0) {
      sleepT = setTimeout(() => {
        togglePlayPause('pause');
        S.sleep = 0;
        toast('Sleep timer ended');
      }, mins * 60000);
      toast(`Sleep timer: ${mins} min`);
    } else {
      toast('Sleep timer off');
    }
  }

  function openSleepTimerDropdown(onPicked) {
    const curVal = sleepEndOfTrack ? 'eot' : (sleepEndOfQueue ? 'eoq' : String(S.sleep || 0));
    const opts = [
      ['0', 'Off'],
      ['eot', 'End of current song'],
      ['eoq', 'End of queue'],
      ['5', '5 minutes'],
      ['15', '15 minutes'],
      ['30', '30 minutes'],
      ['45', '45 minutes'],
      ['60', '60 minutes'],
      ['90', '90 minutes'],
    ];
    if (typeof pageWin.__mpOpenCustomDropdown === 'function') {
      pageWin.__mpOpenCustomDropdown('Sleep Timer', opts, curVal, (nextVal) => {
        setSleepTimer(nextVal === '0' ? 0 : (nextVal === 'eot' || nextVal === 'eoq' ? nextVal : Number(nextVal)));
        if (typeof onPicked === 'function') onPicked(nextVal);
      });
    } else {
      cycleSleepTimer();
      if (typeof onPicked === 'function') onPicked();
    }
  }

  function attachHorizontalSwipeSkip(targetEl, onSwiped, filterFn = null) {
    if (!targetEl) return;
    let sx = 0;
    let sy = 0;
    let lx = 0;
    let ly = 0;
    let startTs = 0;
    let trackingPtr = false;
    const resetPt = () => { sx = 0; sy = 0; lx = 0; ly = 0; startTs = 0; trackingPtr = false; };
    const handleEnd = (ex, ey) => {
      if (PR.swipeToNext === false || !sx) { resetPt(); return; }
      const dx = ex - sx;
      const dy = ey - sy;
      const dt = Date.now() - startTs;
      resetPt();
      if (dt < 1100 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        if (onSwiped) onSwiped();
        haptic('light');
        step(dx < 0 ? 1 : -1);
      }
    };
    targetEl.addEventListener('touchstart', (e) => {
      if (PR.swipeToNext === false) return resetPt();
      if (typeof filterFn === 'function' && !filterFn(e)) return resetPt();
      const pt = e.touches?.[0];
      if (!pt || (e.touches && e.touches.length > 1)) return resetPt();
      sx = lx = pt.clientX;
      sy = ly = pt.clientY;
      startTs = Date.now();
    }, { passive: true });
    targetEl.addEventListener('touchmove', (e) => {
      if (!sx) return;
      const pt = e.touches?.[0];
      if (pt) { lx = pt.clientX; ly = pt.clientY; }
    }, { passive: true });
    targetEl.addEventListener('touchend', (e) => {
      const pt = e.changedTouches?.[0];
      handleEnd(pt ? pt.clientX : lx, pt ? pt.clientY : ly);
    }, { passive: true });
    targetEl.addEventListener('touchcancel', () => {
      if (sx && lx && Math.abs(lx - sx) > 48 && Math.abs(lx - sx) > Math.abs(ly - sy) * 1.25) {
        handleEnd(lx, ly);
      } else {
        resetPt();
      }
    }, { passive: true });
    targetEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || PR.swipeToNext === false) return;
      if (typeof filterFn === 'function' && !filterFn(e)) return;
      trackingPtr = true;
      sx = lx = e.clientX;
      sy = ly = e.clientY;
      startTs = Date.now();
    });
    targetEl.addEventListener('pointerup', (e) => {
      if (!trackingPtr) return;
      handleEnd(e.clientX, e.clientY);
    });
    targetEl.addEventListener('pointercancel', resetPt);
  }
  let lastVol = 1;
  let volDragging = false;
  const artHueCache = new Map();
  const coverColorCache = new Map();
  const coverColorPending = new Map();
  const pendingHueCallbacks = new Map();

  function _rgbToHslTuple(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const mx = Math.max(rn, gn, bn), mn = Math.min(rn, gn, bn);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      else if (mx === gn) h = ((bn - rn) / d + 2) / 6;
      else h = ((rn - gn) / d + 4) / 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }

  function _extractColorsFromImg(imgEl) {
    try {
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(imgEl, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let vr = 0, vg = 0, vb = 0, vw = 0;
      let ar = 0, ag = 0, ab = 0, aw = 0;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 180) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (lum > 18 && lum < 240) {
          ar += r; ag += g; ab += b; aw += 1;
        }
        if (sat > 24 && lum > 24 && lum < 228) {
          const w = (sat / 255) * (1 - Math.abs(lum - 118) / 145) + 0.15;
          vr += r * w; vg += g * w; vb += b * w; vw += w;
        }
      }
      let r1, g1, b1;
      if (vw > 0.6) {
        r1 = Math.round(vr / vw); g1 = Math.round(vg / vw); b1 = Math.round(vb / vw);
      } else if (aw > 0) {
        r1 = Math.round(ar / aw); g1 = Math.round(ag / aw); b1 = Math.round(ab / aw);
      } else {
        return { c1: '#282b36', c2: '#161822', h: 226 };
      }
      const [h, s, l] = _rgbToHslTuple(r1, g1, b1);
      const satClamped = s < 14 ? s : Math.max(36, Math.min(72, s));
      const litClamped = Math.max(28, Math.min(48, l));
      const c1 = `hsl(${h},${satClamped}%,${litClamped}%)`;
      const c2 = `hsl(${(h + 24) % 360},${Math.max(12, Math.round(satClamped * 0.72))}%,${Math.max(14, litClamped - 18)}%)`;
      return { c1, c2, h };
    } catch {
      return null;
    }
  }

  function sampleCoverDominantColors(coverUrl, cb) {
    if (!coverUrl || typeof coverUrl !== 'string' || !/^https?:\/\//i.test(coverUrl)) {
      if (cb) cb(null);
      return null;
    }
    if (coverColorCache.has(coverUrl)) {
      const hit = coverColorCache.get(coverUrl);
      if (cb) cb(hit);
      return hit;
    }
    const list = coverColorPending.get(coverUrl) || [];
    if (cb) list.push(cb);
    if (coverColorPending.has(coverUrl)) {
      coverColorPending.set(coverUrl, list);
      return null;
    }
    coverColorPending.set(coverUrl, list);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      const finish = (res) => {
        const cbs = coverColorPending.get(coverUrl) || [];
        coverColorPending.delete(coverUrl);
        if (res) {
          if (coverColorCache.size > 240) {
            const firstK = coverColorCache.keys().next().value;
            if (firstK) coverColorCache.delete(firstK);
          }
          coverColorCache.set(coverUrl, res);
          artHueCache.set(coverUrl, res.h);
        }
        for (const fn of cbs) {
          try { fn(res); } catch (_e) { mpLogWarn("04_playback_and_audio", _e); }
        }
      };
      img.onload = () => finish(_extractColorsFromImg(img));
      img.onerror = () => finish(null);
      img.src = coverUrl;
    } catch {
      coverColorPending.delete(coverUrl);
      if (cb) cb(null);
    }
    return null;
  }

  pageWin.__mpOnArtHue = function (callbackId, extractedHue) {
    const cb = pendingHueCallbacks.get(callbackId);
    if (cb) {
      pendingHueCallbacks.delete(callbackId);
      cb(Number(extractedHue) || 12);
    }
  };

  function resolveCoverHue(coverUrl, title) {
    if (!coverUrl) {
      if (typeof applyChordlyPalette === 'function') applyChordlyPalette('#282b36', '#161822');
      return;
    }
    if (coverColorCache.has(coverUrl)) {
      const hit = coverColorCache.get(coverUrl);
      if (typeof applyChordlyPalette === 'function') applyChordlyPalette(hit.c1, hit.c2);
      return;
    }
    if (artHueCache.has(coverUrl)) {
      applyHue(artHueCache.get(coverUrl));
      return;
    }
    sampleCoverDominantColors(coverUrl, (res) => {
      if (res && typeof applyChordlyPalette === 'function') {
        applyChordlyPalette(res.c1, res.c2);
      } else if (typeof applyChordlyPalette === 'function') {
        applyChordlyPalette('#282b36', '#161822');
      }
    });
  }

  function applyHue(hVal) {
    if (typeof applyChordlyPalette === 'function') {
      const h1 = ((Number(hVal) || 0) % 360 + 360) % 360;
      const h2 = (h1 + 145) % 360;
      applyChordlyPalette(`hsl(${h1},78%,58%)`, `hsl(${h2},72%,48%)`);
    }
  }

  function shuffleArrayCopy(arr) {
    const out = [...(arr || [])];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function buildQueueForShuffleMode(baseIds, currentId, mode) {
    const clean = [...new Set((baseIds || []).filter(Boolean))];
    if (!clean.length) return { queue: [], qi: 0 };
    if (mode !== 'shuffle' && mode !== 'smart') {
      const idx = currentId && clean.includes(currentId) ? clean.indexOf(currentId) : 0;
      return { queue: clean, qi: idx };
    }
    const hasCurrent = Boolean(currentId && clean.includes(currentId));
    const curIdx = hasCurrent ? clean.indexOf(currentId) : -1;
    const rest = curIdx >= 0 ? [...clean.slice(0, curIdx), ...clean.slice(curIdx + 1)] : [...clean];
    const shuffledRest = shuffleArrayCopy(rest);
    if (mode === 'smart' && S.tracks.length > clean.length) {
      const inSet = new Set(clean);
      const extras = shuffleArrayCopy(
        S.tracks.filter((t) => t && t.id && !inSet.has(t.id) && t.source === 'spotify').map((t) => t.id)
      ).slice(0, 6);
      for (let eIdx = 0; eIdx < extras.length; eIdx++) {
        const insertAt = Math.min(shuffledRest.length, (eIdx + 1) * 4 + eIdx);
        shuffledRest.splice(insertAt, 0, extras[eIdx]);
      }
    }
    const nextQueue = hasCurrent ? [currentId, ...shuffledRest] : (currentId ? [currentId, ...shuffledRest] : shuffledRest);
    return { queue: nextQueue, qi: 0 };
  }

  function playResolvedTrackById(targetId, playbackOpts = {}) {
    SP_MEDIA.trackSwitchTs = Date.now();
    SP_MEDIA._trackCanvasKey = '';
    const target = getTrack(targetId) || (targetId && !targetId.startsWith('loc_') ? {
      id: targetId,
      uri: `spotify:track:${targetId}`,
      title: 'Track',
      artist: 'Spotify',
      cover: '',
      source: 'spotify',
    } : null);
    if (!target) return false;
    if (playbackOpts.oneOff || !S.queue.length || S.queue[S.qi] !== target.id) {
      const idx = playbackOpts.oneOff ? -1 : S.queue.indexOf(target.id);
      if (idx >= 0) {
        S.qi = idx;
      } else {
        S.origQueue = [target.id];
        S.queue = [target.id];
        S.qi = 0;
        S.activeContextUri = null;
      }
    }
    recordRecentTrack(target.id);
    if (target.source === 'local') {
      pauseSpotifyEngine();
      S.engine = 'local';
      S.localActiveTrack = target;
      loadLocalTrack(target, { isCrossfade: Boolean(playbackOpts.isCrossfade) });
    } else if ((playbackOpts.forceOffline || PR.offlineMode || (pageWin.navigator && pageWin.navigator.onLine === false)) && S.downloadedIds.has(target.id)) {
      pauseSpotifyEngine();
      const httpUrl = pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getOfflineAudioHttpUrl === 'function'
        ? pageWin.AndroidMedia.getOfflineAudioHttpUrl(target.id)
        : '';
      const offUri = httpUrl || (
        pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getOfflineAudioUri === 'function'
          ? pageWin.AndroidMedia.getOfflineAudioUri(target.id)
          : (target.offlineSrc || '')
      );
      if (offUri) {
        target.src = offUri;
        S.engine = 'local';
        S.localActiveTrack = target;
        loadLocalTrack(target);
      } else {
        toast('Audio file still downloading or unavailable offline');
      }
    } else {
      S.localActiveTrack = null;
      if (!canonicalSpotifyTrackUri(target.uri) && target.title && target.title !== 'Track') {
        searchSpotifyTracks(`${target.title} ${target.artist && target.artist !== 'Spotify' ? target.artist : ''}`)
          .then((found) => {
            const match = (found || []).find((f) => f && canonicalSpotifyTrackUri(f.uri));
            if (match) {
              target.uri = match.uri;
              if (match.cover && !target.cover) target.cover = match.cover;
              startSpotifyPlayback({
                ...target,
                uri: match.uri,
                contextUri: null,
                clearContext: true,
                oneOff: true,
              });
            } else {
              toast(`Could not resolve Spotify stream for “${target.title}”`);
            }
          })
          .catch(() => { toast(`Could not play “${target.title}”`); });
      } else {
        startSpotifyPlayback({
          ...target,
          contextUri: playbackOpts.contextUri || null,
          preferContextPlay: Boolean(playbackOpts.preferContextPlay),
          clearContext: playbackOpts.clearContext !== undefined ? playbackOpts.clearContext : !playbackOpts.contextUri,
          oneOff: Boolean(playbackOpts.oneOff),
        });
      }
    }
    savePlaybackResumeState(true);
    updateUI();
    return true;
  }

  function refreshQueueViewsIfOpen() {
    const full = document.getElementById('full');
    const qPane = document.getElementById('q');
    if (qPane && full && full.classList.contains('open') && S.mode === 'q') {
      renderQueuePane();
    }
    if (SPN.queueOpen && typeof renderNormalQueue === 'function') {
      renderNormalQueue();
    }
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onQueueChanged === 'function') {
      try { pageWin.__mpDesktopUi.onQueueChanged(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
  }

  let _rapidPlayTimer = null;
  let _rapidPlaySeq = 0;

  function playIds(ids, index, options = {}) {
    if (!ids || !ids.length) return toast('Nothing to play');
    S._clearedQueueTrackUri = '';
    const cleanIdx = Math.max(0, Math.min(index, ids.length - 1));
    const chosenId = ids[cleanIdx];
    const prevCur = getCurrentTrack();
    if (prevCur?.id && prevCur.id !== chosenId) {
      pushPlayedHistory(prevCur.id);
    }
    if (options.oneOff) {
      S.origQueue = [chosenId];
      S.queue = [chosenId];
      S.qi = 0;
      S.activeContextUri = null;
    } else if (options.preserveOrder) {
      S.queue = [...ids];
      if (!S.origQueue || !S.origQueue.length) S.origQueue = [...ids];
      S.qi = cleanIdx;
    } else {
      S.origQueue = [...ids];
      const built = buildQueueForShuffleMode(ids, chosenId, S.shuffleMode || 'off');
      S.queue = built.queue;
      S.qi = built.qi;
    }
    if (S.rep === 1 && (S.queue.length > 1 || (S.upNext || []).length > 0)) {
      try {
        const pApi = getMwebBridges().playerApi;
        if (pApi && typeof pApi.setRepeat === 'function') Promise.resolve(pApi.setRepeat(0)).catch(() => { });
      } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    S.hist = [];
    const targetId = S.queue[S.qi] || chosenId;
    // Cancel any in-flight rapid tap request immediately so only the LATEST tapped track executes
    const mySeq = ++_rapidPlaySeq;
    activePlayRequestToken = (typeof activePlayRequestToken === 'number' ? activePlayRequestToken : 0) + 1;
    clearTimeout(_rapidPlayTimer);
    const runTarget = () => {
      if (mySeq !== _rapidPlaySeq) return;
      playResolvedTrackById(targetId, {
        contextUri: options.oneOff ? null : (options.contextUri || null),
        preferContextPlay: Boolean(!options.oneOff && options.preferContextPlay),
        clearContext: options.oneOff ? true : (options.clearContext !== undefined ? options.clearContext : !options.contextUri),
        oneOff: Boolean(options.oneOff),
      });
    };
    const isRapidTap = (Date.now() - (S._lastPlayIdsTs || 0)) < 320;
    S._lastPlayIdsTs = Date.now();
    if (isRapidTap) {
      // Coalesce burst taps cleanly so Spotify MSE isn't aborted by back-to-back play() calls
      _rapidPlayTimer = setTimeout(runTarget, 140);
    } else {
      runTarget();
    }
    refreshQueueViewsIfOpen();
    if (typeof precacheUpcomingQueue === 'function') setTimeout(() => { if (mySeq === _rapidPlaySeq) precacheUpcomingQueue(3); }, 420);
  }

  function playOneOffTrack(t) {
    if (!t || !t.id) return toast('Nothing to play');
    upsertTrack(t);
    playIds([t.id], 0, { oneOff: true });
  }

  let _localCfTimer = 0;
  let _localFadeOutEl = null;
  function stopLocalFadeOutGhost() {
    if (_localCfTimer) { clearInterval(_localCfTimer); _localCfTimer = 0; }
    if (_localFadeOutEl) {
      try { _localFadeOutEl.pause(); _localFadeOutEl.src = ''; _localFadeOutEl.load?.(); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      _localFadeOutEl = null;
    }
  }
  function loadLocalTrack(t, opts = {}) {
    if (!t || !t.src) return;
    const cfSec = Number(PR.crossfadeSec || 0);
    const amOn = Boolean(PR.autoMix);
    const overlapSec = opts.isCrossfade ? Math.min(6, Math.max(amOn ? 3.5 : 0, cfSec)) : 0;
    if (overlapSec > 0 && A && !A.paused && A.currentSrc && isFinite(A.currentTime) && A.currentTime > 1) {
      try {
        stopLocalFadeOutGhost();
        const ghost = document.createElement('audio');
        ghost.src = A.currentSrc;
        ghost.currentTime = A.currentTime;
        const baseVol = Math.max(0, Math.min(1, Number(PR.vol ?? 1)));
        ghost.volume = baseVol;
        ghost.play().catch(() => { });
        _localFadeOutEl = ghost;
        const t0 = Date.now();
        const durMs = Math.max(400, overlapSec * 1000);
        _localCfTimer = setInterval(() => {
          const p = Math.min(1, (Date.now() - t0) / durMs);
          if (!_localFadeOutEl || p >= 1) {
            stopLocalFadeOutGhost();
            return;
          }
          try {
            _localFadeOutEl.volume = Math.max(0, baseVol * Math.cos(p * Math.PI * 0.5));
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }, 50);
      } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    } else if (!opts.isCrossfade) {
      stopLocalFadeOutGhost();
    }
    lastLocalStatTime = 0;
    S.localActiveTrack = t;
    const preEntry = (typeof queuePreloadPool !== 'undefined' && queuePreloadPool.get) ? queuePreloadPool.get(t.id) : null;
    const playBlobUrl = (srcUrl) => {
      A.src = srcUrl;
      A.playbackRate = S.speed;
      A.play().catch(() => { });
    };
    if (preEntry && preEntry.el && preEntry.el.src) {
      A.preload = 'auto';
      playBlobUrl(preEntry.el.src);
    } else if (t.src) {
      playBlobUrl(t.src);
    } else if (t.source === 'local' && typeof idbGetTrackBlob === 'function') {
      // Lazy-load local audio blob from IndexedDB on first play (zero cold-boot RAM spike)
      idbGetTrackBlob(t.id).then((blob) => {
        if (!blob || S.localActiveTrack?.id !== t.id) return;
        const url = URL.createObjectURL(blob);
        t.src = url;
        playBlobUrl(url);
      }).catch(() => toast('Could not load local audio file'));
    }
    recordPlayStat(t, 0);
    ensureLyricsForCurrent();
    if (typeof precacheUpcomingQueue === 'function') setTimeout(() => precacheUpcomingQueue(3), 400);
  }

  let stepReqToken = 0;
  let lastPrevTapTs = 0;
  let lastStepTapTs = 0;

  function triggerNativeSpotifyStep(dir) {
    let triggered = false;
    SP_MEDIA.trackSwitchTs = Date.now();
    SP_MEDIA.userSeekTs = 0;
    SP_MEDIA.position = 0;
    SP_MEDIA.lastReportedPos = 0;
    if (typeof resetLyricsForTrackSwitch === 'function') {
      resetLyricsForTrackSwitch(null);
    }
    const bridges = getMwebBridges();
    const pc = getMwebPlaybackCurrent();
    const runSkipFallbacks = (isNext) => {
      if (isNext) {
        if (bridges.mwebStore && typeof bridges.mwebStore.dispatch === 'function' && !pc?.disallows?.skipping_next) {
          try { bridges.mwebStore.dispatch({ type: 'NEXT_TRACK' }); return true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        if (SP_MEDIA.handlers.nexttrack) {
          try { SP_MEDIA.handlers.nexttrack({ action: 'nexttrack' }); return true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        if (spClickSelector(DWP_SKIP_FWD)) return true;
        if (!spRestPremiumBlocked && AUTH.accessToken && AUTH.deviceId) {
          pageFetch(`https://api.spotify.com/v1/me/player/next?device_id=${encodeURIComponent(AUTH.deviceId)}`, {
            method: 'POST',
            headers: spHeaders(false),
          }).then((r) => { if (r.status === 403) spRestPremiumBlocked = true; }).catch(() => { });
          return true;
        }
        return false;
      }
      if (bridges.mwebStore && typeof bridges.mwebStore.dispatch === 'function' && !pc?.disallows?.skipping_prev) {
        try { bridges.mwebStore.dispatch({ type: 'PREV_TRACK' }); return true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (SP_MEDIA.handlers.previoustrack) {
        try { SP_MEDIA.handlers.previoustrack({ action: 'previoustrack' }); return true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (spClickSelector(DWP_SKIP_BACK)) return true;
      if (!spRestPremiumBlocked && AUTH.accessToken && AUTH.deviceId) {
        pageFetch(`https://api.spotify.com/v1/me/player/previous?device_id=${encodeURIComponent(AUTH.deviceId)}`, {
          method: 'POST',
          headers: spHeaders(false),
        }).then((r) => { if (r.status === 403) spRestPremiumBlocked = true; }).catch(() => { });
        return true;
      }
      return false;
    };

    if (dir > 0) {
      const liveSt = bridges.playerApi?.getState?.();
      const skipDisallowed = Boolean(
        pc?.disallows?.skipping_next ||
        liveSt?.disallows?.skipping_next ||
        (Array.isArray(liveSt?.restrictions?.disallowSkippingNextReasons) && liveSt.restrictions.disallowSkippingNextReasons.length > 0) ||
        (SP_MEDIA.skipNextDisallowedUntil && Date.now() < SP_MEDIA.skipNextDisallowedUntil)
      );
      if (bridges.playerApi && typeof bridges.playerApi.skipToNext === 'function' && !skipDisallowed) {
        try {
          Promise.resolve(bridges.playerApi.skipToNext()).catch((err) => {
            if (/not allowed/i.test(String(err?.message || err))) {
              SP_MEDIA.skipNextDisallowedUntil = Date.now() + 25000;
              return;
            }
            runSkipFallbacks(true);
          });
          triggered = true;
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (!triggered) triggered = runSkipFallbacks(true);
      setTimeout(pollSpotifyRuntime, 220);
      setTimeout(pollSpotifyRuntime, 580);
      return triggered;
    }
    if (bridges.playerApi && typeof bridges.playerApi.skipToPrevious === 'function' && !pc?.disallows?.skipping_prev) {
      try {
        Promise.resolve(bridges.playerApi.skipToPrevious()).catch(() => { runSkipFallbacks(false); });
        triggered = true;
      } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    if (!triggered) triggered = runSkipFallbacks(false);
    setTimeout(pollSpotifyRuntime, 220);
    setTimeout(pollSpotifyRuntime, 580);
    return triggered;
  }

  function logSwitchTiming(pathName, targetId, startMs, extra = '') {
    try {
      const nowMs = (typeof performance !== 'undefined' && typeof performance.now === 'function')
        ? performance.now()
        : Date.now();
      const elapsed = Math.max(0, Math.round((nowMs - startMs) * 10) / 10);
      if (typeof SP_MEDIA !== 'undefined' && SP_MEDIA) {
        if (!Array.isArray(SP_MEDIA.switchTimings)) SP_MEDIA.switchTimings = [];
        SP_MEDIA.switchTimings.push({ path: pathName, targetId: String(targetId || ''), ms: elapsed, detail: extra, at: Date.now() });
        if (SP_MEDIA.switchTimings.length > 40) SP_MEDIA.switchTimings.shift();
      }
      if (typeof console !== 'undefined' && typeof console.debug === 'function') {
        console.debug(`[Lucent:switch] path=${pathName} id=${targetId} ms=${elapsed}${extra ? ' ' + extra : ''}`);
      }
    } catch (_mpErr) { mpLogWarn('04_playback_and_audio', _mpErr); }
  }

  function trySpotifyFastSkipToNext(candTr, auto, switchT0, fallbackFn) {
    if (S.engine !== 'spotify' || !candTr || candTr.source === 'local') return false;
    if (SP_MEDIA.skipNextDisallowedUntil && Date.now() < SP_MEDIA.skipNextDisallowedUntil) return false;
    try {
      const pApi = getMwebBridges().playerApi;
      const liveSt = pApi?.getState?.();
      const spNextUri = liveSt?.nextTracks?.[0]?.uri || liveSt?.next_tracks?.[0]?.uri || '';
      const candUri = candTr.uri || `spotify:track:${candTr.id}`;
      const skipBlocked = Boolean(
        liveSt?.disallows?.skipping_next ||
        (Array.isArray(liveSt?.restrictions?.disallowSkippingNextReasons) && liveSt.restrictions.disallowSkippingNextReasons.length > 0)
      );
      if (pApi && typeof pApi.skipToNext === 'function' && spNextUri && spNextUri === candUri && !skipBlocked) {
        if (typeof resetLyricsForTrackSwitch === 'function') resetLyricsForTrackSwitch(candTr);
        recordRecentTrack(candTr.id);
        logSwitchTiming('skipToNext_dispatch', candTr.id, switchT0, auto ? 'auto' : 'manual');
        Promise.resolve(pApi.skipToNext())
          .then(() => {
            logSwitchTiming('skipToNext_resolved', candTr.id, switchT0, auto ? 'auto' : 'manual');
          })
          .catch((err) => {
            if (/not allowed/i.test(String(err?.message || err))) {
              SP_MEDIA.skipNextDisallowedUntil = Date.now() + 25000;
            }
            mpLogWarn('04_switch_skip_fallback', err);
            logSwitchTiming('skipToNext_fallback_to_loadById', candTr.id, switchT0, auto ? 'auto' : 'manual');
            fallbackFn();
          });
        refreshQueueViewsIfOpen();
        if (typeof precacheUpcomingQueue === 'function') setTimeout(() => precacheUpcomingQueue(3), 400);
        return true;
      }
    } catch (_mpErr) { mpLogWarn('04_playback_and_audio', _mpErr); }
    return false;
  }

  function step(dir, auto = false) {
    const nowStep = Date.now();
    const switchT0 = (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : nowStep;
    if (!auto && nowStep - lastStepTapTs < 180) return;
    if (!auto) lastStepTapTs = nowStep;
    ++stepReqToken;
    if (typeof resumeAudioContextSafe === 'function') resumeAudioContextSafe();
    const curTrack = getCurrentTrack();
    const hasAppQueue = (S.queue && S.queue.length > 0) || (S.upNext && S.upNext.length > 0);

    if (auto && typeof sleepEndOfTrack !== 'undefined' && sleepEndOfTrack) {
      sleepEndOfTrack = false;
      togglePlayPause('pause');
      toast('Sleep timer: Stopped at end of song');
      updateUI();
      return;
    }

    if (auto && typeof sleepEndOfQueue !== 'undefined' && sleepEndOfQueue && dir > 0) {
      const noUpNext = !S.upNext || S.upNext.length === 0;
      const atQueueEnd = !S.queue || S.queue.length === 0 || S.qi >= S.queue.length - 1;
      if (noUpNext && atQueueEnd) {
        sleepEndOfQueue = false;
        togglePlayPause('pause');
        toast('Sleep timer: Stopped at end of queue');
        updateUI();
        return;
      }
    }

    if (auto && S.rep === 2) {
      doSeek(0);
      if (S.engine === 'local') A.play().catch(() => { });
      else if (S.engine === 'spotify' && isCurrentPaused()) togglePlayPause('play');
      return;
    }

    if (dir > 0) {
      // First check if user queued tracks in Up Next — play them before context queue
      while (S.upNext.length > 0) {
        if (curTrack?.id) pushPlayedHistory(curTrack.id);
        const nextId = S.upNext.shift();
        const nextTr = getTrack(nextId);
        if (!nextId || (!nextTr && String(nextId).startsWith('loc_'))) continue;
        savePlaybackResumeState(true);
        const upNextFallback = () => {
          playResolvedTrackById(nextId, {
            contextUri: S.activeContextUri || null,
            clearContext: !S.activeContextUri,
            oneOff: !S.activeContextUri,
          });
          logSwitchTiming('loadById_upNext', nextId, switchT0, auto ? 'auto' : 'manual');
        };
        if (nextTr && trySpotifyFastSkipToNext(nextTr, auto, switchT0, upNextFallback)) {
          return;
        }
        const played = playResolvedTrackById(nextId, {
          contextUri: S.activeContextUri || null,
          clearContext: !S.activeContextUri,
          oneOff: !S.activeContextUri,
        });
        logSwitchTiming('loadById_upNext', nextId, switchT0, auto ? 'auto' : 'manual');
        if (played) {
          refreshQueueViewsIfOpen();
          if (typeof precacheUpcomingQueue === 'function') setTimeout(() => precacheUpcomingQueue(3), 250);
          return;
        }
      }

      const n = S.queue.length;
      if (n > 1) {
        if (curTrack?.id) pushPlayedHistory(curTrack.id);
        let hops = 0;
        let targetIdx = (S.qi >= 0 && S.qi < n) ? S.qi : (curTrack?.id ? S.queue.indexOf(curTrack.id) : 0);
        if (targetIdx < 0) targetIdx = 0;
        while (hops < n) {
          hops++;
          targetIdx++;
          if (targetIdx >= n) {
            if (S.rep === 1 || !auto) {
              targetIdx = 0;
            } else {
              if (S.engine === 'local') {
                A.pause();
                A.currentTime = 0;
              }
              return;
            }
          }
          const candId = S.queue[targetIdx];
          if (!candId || (curTrack?.id && candId === curTrack.id && hops < n)) continue;
          if (!getTrack(candId) && String(candId).startsWith('loc_')) continue;
          S.qi = targetIdx;
          const candTr = getTrack(candId);
          // Fast zero-teardown path: use skipToNext() for both manual and automatic changes whenever Spotify's nextTrack matches candId.
          const loadFallback = () => {
            playResolvedTrackById(candId, {
              contextUri: S.activeContextUri || null,
              clearContext: !S.activeContextUri,
              isCrossfade: Boolean(auto && (PR.autoMix || Number(PR.crossfadeSec || 0) > 0)),
            });
            logSwitchTiming('loadById', candId, switchT0, auto ? 'auto' : 'manual');
          };
          if (trySpotifyFastSkipToNext(candTr, auto, switchT0, loadFallback)) {
            return;
          }
          if (playResolvedTrackById(candId, { contextUri: S.activeContextUri || null, clearContext: !S.activeContextUri, isCrossfade: Boolean(auto && (PR.autoMix || Number(PR.crossfadeSec || 0) > 0)) })) {
            logSwitchTiming('loadById', candId, switchT0, auto ? 'auto' : 'manual');
            refreshQueueViewsIfOpen();
            return;
          }
        }
        return;
      }

      if (n <= 1) {
        const liveNextList = Array.isArray(S.spLiveNextIds) ? S.spLiveNextIds.filter((x) => x && x !== curTrack?.id) : [];
        if (S.engine === 'spotify' && !auto && triggerNativeSpotifyStep(1)) return;
        let fallbackPool = liveNextList;
        if (!fallbackPool.length) {
          const openPl = S.activeContextUri ? getAllPlaylists().find((p) => p.uri === S.activeContextUri) : null;
          const srcIds = openPl?.ids?.length
            ? openPl.ids
            : (S.spLikedIds.length ? S.spLikedIds : S.tracks.map((t) => t.id));
          fallbackPool = (srcIds || []).filter((x) => x && x !== curTrack?.id && getTrack(x));
        }
        if (fallbackPool.length) {
          if (curTrack?.id) pushPlayedHistory(curTrack.id);
          const nextId = fallbackPool[0];
          S.queue = curTrack?.id ? [curTrack.id, ...fallbackPool.slice(0, 30)] : fallbackPool.slice(0, 30);
          S.qi = curTrack?.id ? 1 : 0;
          if ((S.shuffleMode || 'off') === 'off') S.origQueue = [...S.queue];
          if (playResolvedTrackById(nextId, { contextUri: S.activeContextUri || null, clearContext: !S.activeContextUri })) {
            refreshQueueViewsIfOpen();
            return;
          }
        }
        if (n === 1) {
          if (S.rep === 1 || !auto) doSeek(0);
          else if (S.engine === 'local') { A.pause(); A.currentTime = 0; }
        }
        return;
      }
      return;
    }

    // Backward navigation (dir < 0): seek to 0:00 if > 4s (unless rapid double-tap), else step chronological history or queue
    const nowTap = Date.now();
    const rapidPrev = nowTap - lastPrevTapTs < 2600;
    lastPrevTapTs = nowTap;
    if (getCurrentPosition() > 4 && !rapidPrev) {
      doSeek(0);
      return;
    }

    const hist = S.playedHistory || [];
    while (hist.length > 0) {
      const prevId = hist.pop();
      if (prevId && prevId !== curTrack?.id && getTrack(prevId)) {
        const qIdx = findQueueIndexForId(prevId, Math.max(0, (S.qi || 0) - 1));
        if (qIdx >= 0) S.qi = qIdx;
        playResolvedTrackById(prevId, {
          contextUri: S.activeContextUri || null,
          clearContext: !S.activeContextUri,
          oneOff: !S.activeContextUri,
        });
        refreshQueueViewsIfOpen();
        return;
      }
    }

    const n = S.queue.length;
    if (n > 1) {
      const targetIdx = S.qi > 0 ? S.qi - 1 : (S.rep === 1 ? n - 1 : 0);
      if (targetIdx === S.qi && S.qi === 0) {
        doSeek(0);
        return;
      }
      S.qi = targetIdx;
      playResolvedTrackById(S.queue[S.qi], { contextUri: S.activeContextUri || null, clearContext: !S.activeContextUri });
      refreshQueueViewsIfOpen();
      return;
    }

    if ((!hasAppQueue || n <= 1) && S.engine === 'spotify' && triggerNativeSpotifyStep(-1)) return;
    doSeek(0);
  }

  function isCurrentPaused() {
    if (S.engine === 'spotify') {
      const pc = getMwebPlaybackCurrent();
      if (pc && typeof pc.paused === 'boolean') return pc.paused;
      const hSt = getHarmonyState();
      if (hSt && typeof hSt.isPaused === 'boolean') return hSt.isPaused;
      const ps = SP_MEDIA.lastConnectState;
      if (ps && typeof ps.is_paused === 'boolean' && Date.now() - (SP_MEDIA.lastConnectTs || 0) < 8000) {
        return ps.is_paused;
      }
      const btnState = getSpotifyPlayButtonState();
      if (btnState === 'playing') return false;
      if (btnState === 'paused') return true;
      const sa = getSpotifyAudioEl();
      if (sa) return sa.paused;
      return S.spActiveTrack ? Boolean(S.spActiveTrack.paused) : true;
    }
    return A.paused;
  }

  let lastDomDurReadTs = 0;
  let lastDomPosReadTs = 0;
  let lastDomPosVal = -1;
  function getCurrentDuration() {
    if (S.engine === 'spotify') {
      const pc = getMwebPlaybackCurrent();
      if (pc && pc.duration > 0) return pc.duration / 1000;
      const hSt = getHarmonyState();
      const hDurMs = Number(hSt?.duration || hSt?.item?.duration?.milliseconds || 0);
      if (hDurMs > 0) return hDurMs / 1000;
      if (SP_MEDIA.duration > 0) return SP_MEDIA.duration;
      const sa = getSpotifyAudioEl();
      if (sa && isUsableSpotifyAudioEl(sa) && isFinite(sa.duration) && sa.duration > 0) return sa.duration;
      if (S.spActiveTrack?.dur > 0) return S.spActiveTrack.dur;
      const nowD = Date.now();
      if (nowD - lastDomDurReadTs >= 1000) {
        lastDomDurReadTs = nowD;
        const durEl = document.querySelector('[data-testid="playback-duration"], [data-testid="npv-progress-bar-time-labels"] > :last-child');
        if (durEl) {
          const parsed = toSec(durEl.textContent);
          if (parsed > 0) return parsed;
        }
      }
      return 0;
    }
    return isFinite(A.duration) ? A.duration : 0;
  }

  function getCurrentPosition() {
    if (S.engine === 'spotify') {
      const hSt = getHarmonyState();
      const hUri = canonicalSpotifyTrackUri(hSt?.item?.uri);
      const pendingUri = S.pendingSpPlay ? canonicalSpotifyTrackUri(S.pendingSpPlay.uri) : '';
      const sa = getSpotifyAudioEl();
      const trackDur = getCurrentDuration();
      const saReadyPlaying = Boolean(sa && isUsableSpotifyAudioEl(sa, trackDur) && isFinite(sa.currentTime) && sa.currentTime > 0.25);
      if (pendingUri && hUri && hUri !== pendingUri && !saReadyPlaying && Date.now() - (S.pendingSpPlay.ts || 0) < 4500) {
        return 0;
      }
      const trackKey = S.spActiveTrack?.uri || S.spActiveTrack?.title || hUri || '';
      let rawPos = -1;
      if (sa && isUsableSpotifyAudioEl(sa, trackDur) && isFinite(sa.currentTime) && sa.currentTime > 0) {
        rawPos = sa.currentTime;
      } else {
        const nowP = Date.now();
        if (nowP - lastDomPosReadTs >= 850) {
          lastDomPosReadTs = nowP;
          const posEl = document.querySelector('[data-testid="playback-position"], [data-testid="npv-progress-bar-time-labels"] > :first-child');
          lastDomPosVal = posEl ? toSec(posEl.textContent) : -1;
        }
        const parsedDom = lastDomPosVal;
        const pc = getMwebPlaybackCurrent();
        const hCtrl = cachedMwebBridges.playerApi?._harmony?._controller;
        const ctrlProgSec = hCtrl && typeof hCtrl._progressPosition === 'number' && hCtrl._progressPosition > 0
          ? hCtrl._progressPosition / 1000
          : -1;

        if (hSt) {
          const isBuf = Boolean(hSt.isBuffering);
          const posAsOf = typeof hSt.positionAsOfTimestamp === 'number' ? hSt.positionAsOfTimestamp : -1;
          const withinSwitchWindow = Boolean(SP_MEDIA.trackSwitchTs && (Date.now() - SP_MEDIA.trackSwitchTs) < 4200);
          if (!hSt.isPaused && isBuf && !(posAsOf > 0) && (withinSwitchWindow || !(rawPos > 0.25))) {
            rawPos = 0;
          } else if (posAsOf > 0) {
            const ageSec = hSt.isPaused ? 0 : Math.max(0, (Date.now() - (hSt.timestamp || Date.now())) / 1000);
            rawPos = (posAsOf / 1000) + ageSec * (Number(hSt.playbackSpeed) || 1);
          } else if (!isBuf && parsedDom > 0) {
            if (!hSt.isPaused && ctrlProgSec > 0 && Math.abs(ctrlProgSec - parsedDom) < 1.6) {
              rawPos = Math.max(parsedDom, ctrlProgSec);
            } else {
              rawPos = parsedDom;
            }
          } else if (!isBuf && ctrlProgSec > 0) {
            rawPos = ctrlProgSec;
          } else {
            rawPos = 0;
          }
        } else if (parsedDom > 0) {
          rawPos = parsedDom;
        } else if (pc && typeof pc.position === 'number' && pc.position > 0) {
          rawPos = pc.position / 1000;
        } else {
          const ps = SP_MEDIA.lastConnectState;
          const psAgeMs = Date.now() - (SP_MEDIA.lastConnectTs || 0);
          if (ps && psAgeMs < 15000 && !ps.is_buffering && typeof ps.position_as_of_timestamp === 'number' && ps.position_as_of_timestamp > 0) {
            const baseSec = ps.position_as_of_timestamp / 1000;
            const speed = typeof ps.playback_speed === 'number' && ps.playback_speed > 0 ? ps.playback_speed : 1;
            rawPos = ps.is_paused ? baseSec : baseSec + (psAgeMs / 1000) * speed;
          } else {
            rawPos = SP_MEDIA.position || S.spActiveTrack?.pos || 0;
          }
        }
      }

      const isRecentSeek = SP_MEDIA.userSeekTs && (Date.now() - SP_MEDIA.userSeekTs < 1200) && typeof SP_MEDIA.userSeekTarget === 'number' && SP_MEDIA.userSeekTarget >= 0;
      const elapsedSinceSeek = isRecentSeek ? Math.max(0, (Date.now() - SP_MEDIA.userSeekTs) / 1000) * (S.speed || 1) : 0;
      if (isRecentSeek && (rawPos < 0 || Math.abs(rawPos - SP_MEDIA.userSeekTarget) > 1.8)) {
        rawPos = SP_MEDIA.userSeekTarget + elapsedSinceSeek;
      }

      if (trackDur > 0 && rawPos > trackDur) rawPos = trackDur;
      if (rawPos < 0 || !isFinite(rawPos)) rawPos = 0;
      const elapsedSwitchMs = SP_MEDIA.trackSwitchTs ? (Date.now() - SP_MEDIA.trackSwitchTs) : 999999;
      const inFreshSwitch = elapsedSwitchMs >= 0 && elapsedSwitchMs < 4200 && (!SP_MEDIA.userSeekTs || SP_MEDIA.userSeekTs < SP_MEDIA.trackSwitchTs);
      if (inFreshSwitch && rawPos > (elapsedSwitchMs / 1000) + 1.15) {
        rawPos = 0;
      }
      const allowBackwardsAfterSeek = SP_MEDIA.userSeekTs && (Date.now() - SP_MEDIA.userSeekTs < 3500);
      if (trackKey && SP_MEDIA.lastReportedTrackKey === trackKey) {
        if (!allowBackwardsAfterSeek && rawPos < SP_MEDIA.lastReportedPos && SP_MEDIA.lastReportedPos - rawPos <= 2.2) {
          rawPos = SP_MEDIA.lastReportedPos;
        }
      } else if (trackKey) {
        SP_MEDIA.lastReportedTrackKey = trackKey;
        SP_MEDIA.lastReportedPos = 0;
      }
      if (rawPos > 0) SP_MEDIA.lastReportedPos = rawPos;
      return rawPos;
    }
    return isFinite(A.currentTime) ? A.currentTime : 0;
  }

  function doSeek(sec) {
    if (SP_MEDIA.adActive) return;
    const dur = getCurrentDuration();
    const clampedSec = dur > 0 ? Math.max(0, Math.min(dur - 0.15, sec)) : Math.max(0, sec);
    SP_MEDIA.userSeekTs = Date.now();
    SP_MEDIA.trackSwitchTs = 0;
    if (typeof resumeAudioContextSafe === 'function') resumeAudioContextSafe();

    if (S.engine === 'spotify') {
      const targetSec = clampedSec;
      const targetMs = Math.round(targetSec * 1000);
      const bridges = getMwebBridges();
      let harmonySeekSent = false;
      if (bridges.playerApi && typeof bridges.playerApi.seekTo === 'function') {
        try {
          Promise.resolve(bridges.playerApi.seekTo(targetMs)).catch(() => null);
          harmonySeekSent = true;
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (!harmonySeekSent && bridges.playerApi?._harmony?._streamer?._listPlayer?.seek) {
        try {
          Promise.resolve(bridges.playerApi._harmony._streamer._listPlayer.seek(targetMs)).catch(() => { });
          harmonySeekSent = true;
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (!harmonySeekSent) {
        if (bridges.mwebStore && typeof bridges.mwebStore.dispatch === 'function') {
          try { bridges.mwebStore.dispatch({ type: 'SEEK', position: targetMs }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        if (SP_MEDIA.handlers.seekto) {
          try { SP_MEDIA.handlers.seekto({ action: 'seekto', seekTime: targetSec }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        const range = document.querySelector('[data-testid="playback-progressbar"] input[type="range"], [data-testid="npv-progress-bar-wrapper"] input[type="range"]');
        if (range) {
          try {
            const rangeMax = Number(range.max || 0);
            const rangeVal = rangeMax > 5000 ? targetMs : targetSec;
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
            setter.call(range, rangeVal);
            range.dispatchEvent(new Event('input', { bubbles: true }));
            range.dispatchEvent(new Event('change', { bubbles: true }));
          } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        const sa = getSpotifyAudioEl();
        if (sa && isFinite(sa.duration) && sa.duration > 1) {
          try { sa.currentTime = Math.min(sa.duration - 0.1, targetSec); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
        }
        if (!spRestPremiumBlocked && AUTH.accessToken && AUTH.deviceId) {
          pageFetch(
            `https://api.spotify.com/v1/me/player/seek?position_ms=${targetMs}&device_id=${encodeURIComponent(AUTH.deviceId)}`,
            { method: 'PUT', headers: spHeaders(false) }
          ).then((r) => { if (r.status === 403) spRestPremiumBlocked = true; }).catch(() => { });
        }
      }
      SP_MEDIA.userSeekTs = Date.now();
      SP_MEDIA.userSeekTarget = targetSec;
      SP_MEDIA.position = targetSec;
      SP_MEDIA.lastReportedPos = targetSec;
      SP_MEDIA.lastReportedTrackKey = S.spActiveTrack?.uri || S.spActiveTrack?.title || SP_MEDIA.lastReportedTrackKey || '';
      if (S.spActiveTrack) S.spActiveTrack.pos = targetSec;
      lastNativeReportSig = '';
      lastObservedRawPos = targetSec;
      lastInterpolatedPos = targetSec;
      lastInterpolatedWallMs = Date.now();
      activeLyricIdx = -1;
      updateSeekDisplay();
      syncLyricsHighlight(true, targetSec);
      if (typeof scheduleJamSync === 'function') scheduleJamSync(true);
      setTimeout(pollSpotifyRuntime, 220);
      setTimeout(() => { activeLyricIdx = -1; syncLyricsHighlight(true); }, 650);
      setTimeout(notifyNativeMediaState, 240);
      return;
    }
    if (isFinite(A.duration) && A.duration > 0) {
      A.currentTime = Math.max(0, Math.min(clampedSec, A.duration));
      lastObservedRawPos = A.currentTime;
      lastInterpolatedPos = A.currentTime;
      lastInterpolatedWallMs = Date.now();
      activeLyricIdx = -1;
      updateSeekDisplay();
      syncLyricsHighlight(true, A.currentTime);
      if (typeof scheduleJamSync === 'function') scheduleJamSync(true);
    }
  }

  function togglePlayPause(explicit) {
    haptic('light');
    if (typeof resumeAudioContextSafe === 'function') resumeAudioContextSafe();
    if (S.engine === 'spotify') {
      if (S.spActiveTrack && S.spActiveTrack.isRestored) {
        if (explicit === 'pause') return;
        const resumeAt = S.restoredPos || S.spActiveTrack.pos || 0;
        const restored = { ...S.spActiveTrack, contextUri: S.activeContextUri || null };
        S.spActiveTrack.isRestored = false;
        startSpotifyPlayback(restored);
        if (resumeAt > 3) setTimeout(() => doSeek(resumeAt), 950);
        return;
      }
      const pausedNow = isCurrentPaused();
      if (explicit === 'play' && !pausedNow) return;
      if (explicit === 'pause' && pausedNow) return;
      const targetPlay = explicit ? explicit === 'play' : pausedNow;
      if (targetPlay) {
        SP_MEDIA.intendedPlayTs = Date.now();
        SP_MEDIA.explicitPauseTs = 0;
        SP_MEDIA.stallRecoveryCount = 0;
      } else {
        SP_MEDIA.explicitPauseTs = Date.now();
        SP_MEDIA.intendedPlayTs = 0;
      }
      if (S.spActiveTrack) S.spActiveTrack.paused = !targetPlay;
      SP_MEDIA.playbackState = targetPlay ? 'playing' : 'paused';
      updatePlayStateOnly();
      if (typeof scheduleJamSync === 'function') scheduleJamSync(true);
      const bridges = getMwebBridges();
      if (targetPlay && S.spActiveTrack?.uri && /^spotify:track:/.test(S.spActiveTrack.uri)) {
        const stPlay = bridges.playerApi?.getState?.();
        const saPlay = getSpotifyAudioEl();
        const noLoadedStream = !stPlay?.item?.uri || (stPlay?.isBuffering && getCurrentPosition() <= 0.1 && saPlay && saPlay.readyState === 0 && !saPlay.currentTime);
        if (noLoadedStream) {
          startSpotifyPlayback({ ...S.spActiveTrack, contextUri: S.activeContextUri || null });
          return;
        }
      }
      if (bridges.playerApi) {
        try {
          if (targetPlay) {
            SP_MEDIA.explicitPauseTs = 0;
            SP_MEDIA.intendedPlayTs = Date.now();
            try {
              const h = bridges.playerApi._harmony;
              if (typeof h?.activateElement === 'function') Promise.resolve(h.activateElement()).catch(() => { });
              else if (typeof h?._activateElement === 'function') h._activateElement();
              if (SP_MEDIA.streamerPlayer && typeof SP_MEDIA.streamerPlayer.activateElement === 'function') {
                Promise.resolve(SP_MEDIA.streamerPlayer.activateElement()).catch(() => { });
              }
            } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
            if (typeof bridges.playerApi.resume === 'function') {
              Promise.resolve(bridges.playerApi.resume()).then(() => {
                setTimeout(() => {
                  const hNow = getHarmonyState();
                  if (SP_MEDIA.intendedPlayTs > SP_MEDIA.explicitPauseTs && hNow?.isPaused === true) {
                    const saNow = getSpotifyAudioEl();
                    if (saNow && saNow.paused) {
                      try { saNow.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
                    }
                    spClickSelector(DWP_PLAYPAUSE);
                  }
                }, 420);
              }).catch(() => {
                spClickSelector(DWP_PLAYPAUSE);
              });
              setTimeout(pollSpotifyRuntime, 150);
              return;
            }
          }
          if (!targetPlay) {
            SP_MEDIA.explicitPauseTs = Date.now();
            if (typeof bridges.playerApi.pause === 'function') {
              Promise.resolve(bridges.playerApi.pause()).catch(() => {
                spClickSelector(DWP_PLAYPAUSE);
              });
              setTimeout(pollSpotifyRuntime, 150);
              return;
            }
          }
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (bridges.mwebStore && !bridges.playerApi?._harmony && typeof bridges.mwebStore.dispatch === 'function') {
        try {
          bridges.mwebStore.dispatch({ type: 'TOGGLE_PLAY', label: 'chordly' });
          setTimeout(pollSpotifyRuntime, 150);
          return;
        } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      let triggered = false;
      if (targetPlay && SP_MEDIA.handlers.play) {
        try { SP_MEDIA.handlers.play({ action: 'play' }); triggered = true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      } else if (!targetPlay && SP_MEDIA.handlers.pause) {
        try { SP_MEDIA.handlers.pause({ action: 'pause' }); triggered = true; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      if (!triggered) {
        spClickSelector(DWP_PLAYPAUSE);
      }
      sendConnectPlaybackCommand(targetPlay ? 'resume' : 'pause');
      const sa = getSpotifyAudioEl();
      if (sa) {
        try { targetPlay ? (sa.paused && sa.play().catch(() => { })) : (!sa.paused && sa.pause()); } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
      }
      setTimeout(pollSpotifyRuntime, 150);
      return;
    }

    const t = getCurrentTrack();
    if (!t) {
      if (S.tracks.length) {
        playIds(S.tracks.map((x) => x.id), 0);
      } else {
        const fInput = document.getElementById('mp-file');
        if (fInput) fInput.click();
      }
      return;
    }
    if (explicit === 'play') A.play().catch(() => { });
    else if (explicit === 'pause') A.pause();
    else A.paused ? A.play().catch(() => { }) : A.pause();
    updatePlayStateOnly();
    if (typeof scheduleJamSync === 'function') scheduleJamSync(true);
  }

  function setActivePlaybackSpeed(spd) {
    S.speed = spd;
    PR.playbackSpeed = spd;
    savePR();
    A.playbackRate = spd;
    const sa = getSpotifyAudioEl();
    if (sa) {
      try { sa.playbackRate = spd; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
  }

  function setVolumePct(pct) {
    const v = Math.max(0, Math.min(1, pct / 100));
    PR.vol = v;
    savePR();
    applyEqAndFxSettings();
    const aWired = Boolean(masterGainNode && wiredMediaMap.get(A));
    A.volume = aWired ? 1 : v;
    const sa = getSpotifyAudioEl();
    const saWired = Boolean(sa && masterGainNode && wiredMediaMap.get(sa));
    if (sa) {
      try { sa.volume = saWired ? 1 : v; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    if (masterGainNode) {
      try { masterGainNode.gain.value = v; } catch (_mpErr) { mpLogWarn("04_playback_and_audio", _mpErr); }
    }
    if (SP_MEDIA.streamerPlayer) {
      setSpotifyStreamerVolume(SP_MEDIA.streamerPlayer, saWired ? 1 : v);
    }
  }

