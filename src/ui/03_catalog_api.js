  /* ================== SPOTIFY API INTEGRATION ================== */
  function pageFetch(url, options) {
    if (
      typeof pageWin.fetch === 'function' &&
      /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.spotify\.com\/(?:connect-state|track-playback)\/v1\//i.test(String(url || ''))
    ) {
      return pageWin.fetch(url, options || {});
    }
    if (nativeFetch) {
      try {
        const opts = typeof cloneInto === 'function' ? cloneInto(options || {}, pageWin) : options || {};
        return nativeFetch.call(pageWin, url, opts);
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    return window.fetch(url, options || {});
  }

  function stripHtmlTags(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw
      .replace(/<a\b[^>]*>(.*?)<\/a>/gi, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function upgradeSpotifyArtUrl(url, sizeCode = '1e02') {
    if (!url || typeof url !== 'string') return '';
    let u = url.trim();
    if (!u) return '';
    if (u.startsWith('spotify:image:')) {
      u = 'https://i.scdn.co/image/' + u.slice('spotify:image:'.length);
    }
    const target = sizeCode === 'b273' ? 'ab67616d0000b273' : 'ab67616d00001e02';
    if (target === 'ab67616d00001e02') {
      // Keep list/card covers at 300px instead of forcing 640px GPU textures everywhere.
      if (/ab67616d00004851/.test(u)) {
        u = u.replace(/ab67616d00004851/, target);
      }
    } else if (/ab67616d0000(?:4851|1e02)/.test(u)) {
      u = u.replace(/ab67616d0000(?:4851|1e02)/, target);
    }
    return u;
  }

  function toHdCoverUrl(url) {
    return upgradeSpotifyArtUrl(url, 'b273');
  }

  function pickBestImage(sources) {
    if (!sources) return '';
    if (typeof sources === 'string') return upgradeSpotifyArtUrl(sources);
    if (!Array.isArray(sources) || !sources.length) return '';
    let bestUrl = '';
    let bestScore = -1;
    for (let i = 0; i < sources.length; i++) {
      const item = sources[i];
      if (!item) continue;
      const rawUrl = typeof item === 'string' ? item : (item.url || item.src || '');
      if (!rawUrl) continue;
      const w = Number(item.width) || 0;
      const h = Number(item.height) || 0;
      let score = w && h ? w * h : (w || h || 0);
      // When Spotify omits dimensions on mosaic/album arrays, larger sources appear near index 0 or last;
      // check embedded size tokens or sizes string before falling back.
      if (!score && typeof item.sizes === 'string') {
        const m = item.sizes.match(/(\d+)x(\d+)/);
        if (m) score = Number(m[1]) * Number(m[2]);
      }
      if (!score) score = i + 1;
      if (score >= bestScore) {
        bestScore = score;
        bestUrl = rawUrl;
      }
    }
    return upgradeSpotifyArtUrl(bestUrl);
  }

  function getCacheLimitMb() {
    const n = Number(PR.cacheLimitMb);
    return isFinite(n) && n >= 50 ? Math.min(5120, Math.round(n)) : 500;
  }

  function formatSizeMbLabel(mb) {
    const val = Number(mb) || 0;
    if (val >= 1024) return `${(val / 1024).toFixed(1)} GB`;
    return `${Math.round(val * 10) / 10} MB`;
  }

  function getOfflineCacheStats() {
    const fallback = { trackCount: S.downloadedIds?.size || 0, totalMb: 0, limitMb: getCacheLimitMb() };
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getOfflineCacheStatsJson === 'function') {
        const parsed = JSON.parse(pageWin.AndroidMedia.getOfflineCacheStatsJson() || '{}');
        return {
          trackCount: Number(parsed.trackCount || 0),
          totalMb: Number(parsed.totalMb || 0),
          limitMb: Number(parsed.limitMb || getCacheLimitMb()),
        };
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return fallback;
  }

  function enforceCacheLimitMb(newLimitMb, quiet = false) {
    const cleanMb = Math.max(50, Math.min(5120, Math.round(Number(newLimitMb) || PR.cacheLimitMb || 500)));
    PR.cacheLimitMb = cleanMb;
    savePR();
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setOfflineCacheLimitMb === 'function') {
        pageWin.AndroidMedia.setOfflineCacheLimitMb(cleanMb);
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    const memCap = Math.max(40, Math.min(400, Math.round(cleanMb * 0.45)));
    if (S.spRecent.length > memCap) S.spRecent = S.spRecent.slice(0, memCap);
    const keepSet = new Set([...(S.queue || []), ...(S.upNext || []), ...S.spRecent, ...(S.spLikedIds || []).slice(0, memCap)]);
    if (getCurrentTrack()?.id) keepSet.add(getCurrentTrack().id);
    let keptSpotify = 0;
    const filtered = [];
    for (let i = S.tracks.length - 1; i >= 0; i--) {
      const tr = S.tracks[i];
      if (!tr) continue;
      if (tr.source === 'local' || keepSet.has(tr.id)) {
        filtered.unshift(tr);
      } else if (keptSpotify < memCap) {
        filtered.unshift(tr);
        keptSpotify++;
      } else {
        S.trackMap.delete(tr.id);
      }
    }
    S.tracks = filtered;
    saveSpotifyCache();
    if (!quiet) toast(`Cache limit set to ${formatSizeMbLabel(cleanMb)}`);
  }

  let cacheReqCounter = 1;
  pageWin.__mpOnCacheDone = function () { };

  function cacheTrackAudioQuiet() {
    return;
  }

  const SP_LAST_USER_KEY = 'mp_last_sp_user_v1';

  function spCacheKeyForUser(uname) {
    const clean = String(uname || '').trim().toLowerCase();
    return clean ? `${SP_CACHE_KEY}_u_${clean}` : SP_CACHE_KEY;
  }

  function resolveBootAccountUsername() {
    if (AUTH.username) return String(AUTH.username).trim().toLowerCase();
    try {
      const saved = getSavedAccountsList();
      const activeAcc = saved.find((a) => a && a.active && a.username);
      if (activeAcc && activeAcc.username) return String(activeAcc.username).trim().toLowerCase();
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    try {
      const last = pageWin.localStorage.getItem(SP_LAST_USER_KEY);
      if (last) return String(last).trim().toLowerCase();
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return '';
  }

  function clearAllSpotifyCaches() {
    try {
      pageWin.localStorage.removeItem(SP_CACHE_KEY);
      for (let i = pageWin.localStorage.length - 1; i >= 0; i--) {
        const k = pageWin.localStorage.key(i);
        if (k && (
          k === SP_CACHE_KEY ||
          k.startsWith(`${SP_CACHE_KEY}_u_`) ||
          k.startsWith('mp_lyr_offline_cache') ||
          k.startsWith('mp_lyr_rm_') ||
          k.startsWith('mp_lyr_tr_')
        )) {
          pageWin.localStorage.removeItem(k);
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    try {
      if (typeof artistInfoCache !== 'undefined' && artistInfoCache.clear) artistInfoCache.clear();
      if (typeof artHueCache !== 'undefined' && artHueCache.clear) artHueCache.clear();
      if (typeof coverColorCache !== 'undefined' && coverColorCache.clear) coverColorCache.clear();
      if (typeof lyrCache !== 'undefined' && lyrCache.clear) lyrCache.clear();
      if (typeof lyrOfflineMap !== 'undefined') lyrOfflineMap = {};
      if (typeof lyrGoogleRomMemCache !== 'undefined' && lyrGoogleRomMemCache.clear) lyrGoogleRomMemCache.clear();
      if (typeof lyrTransMemCache !== 'undefined' && lyrTransMemCache.clear) lyrTransMemCache.clear();
      if (pageWin.caches && typeof pageWin.caches.keys === 'function') {
        pageWin.caches.keys().then((keys) => keys.forEach((k) => pageWin.caches.delete(k).catch(() => { }))).catch(() => { });
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    try {
      S.spCacheHydratedTs = 0;
      S.spHomeShelves = [];
      spotifyLoadedOnce = false;
      (S.spPl || []).forEach((p) => {
        if (!p || !p.isSpotify) return;
        p.ids = [];
        p.count = 0;
        p.totalDur = 0;
        p.loaded = false;
        p._tracksLoaded = false;
        p._fetchAttempted = false;
        p._forceRefetch = true;
        p._fetchedTs = 0;
        p._sessionRefreshed = false;
      });
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  function saveSpotifyCache() {
    try {
      if (AUTH.isAnonymous === true) return;
      const limit = Math.max(400, Math.min(2500, Math.round(getCacheLimitMb() * 2)));
      const tracksById = {};
      const addCachedTrack = (id) => {
        if (Object.keys(tracksById).length >= limit) return;
        const t = getTrack(id);
        if (t && t.source === 'spotify') {
          tracksById[id] = {
            id: t.id,
            uri: t.uri,
            title: t.title,
            artist: t.artist,
            album: t.album || '',
            cover: t.cover || '',
            dur: t.dur || 0,
            artistUri: t.artistUri || '',
            albumUri: t.albumUri || '',
            source: 'spotify',
          };
        }
      };
      S.spRecent.slice(0, 60).forEach(addCachedTrack);
      S.spLikedIds.slice(0, 300).forEach(addCachedTrack);
      S.spPl.slice(0, 40).forEach((p) => (p.ids || []).slice(0, 150).forEach(addCachedTrack));

      const uname = AUTH.username || resolveBootAccountUsername() || '';
      const likedDur = S.spLikedIds.reduce((acc, id) => acc + (Number(getTrack(id)?.dur) || 0), 0) || Number(S.spLikedTotalDur) || 0;
      const payload = {
        profile: {
          username: AUTH.username || uname || null,
          displayName: AUTH.displayName || null,
          pfpUrl: AUTH.pfpUrl || null,
        },
        pl: S.spPl.slice(0, 60).map((p) => {
          const plIds = (p.ids || []).slice(0, 500);
          const computedDur = plIds.reduce((acc, id) => acc + (Number(getTrack(id)?.dur) || 0), 0);
          return {
            id: p.id,
            uri: p.uri,
            name: p.name,
            description: p.description || '',
            owner: p.owner,
            ownerId: p.ownerId || '',
            cover: p.cover,
            customCover: Boolean(p.customCover),
            count: p.count || plIds.length || 0,
            totalDur: computedDur || Number(p.totalDur) || 0,
            isPublic: p.isPublic !== false,
            editable: p.editable !== false,
            isSpotify: true,
            ids: plIds,
            loaded: Boolean(p.loaded),
            _fetchedTs: Number(p._fetchedTs || 0),
          };
        }),
        recentIds: S.spRecent.slice(0, 24),
        likedIds: S.spLikedIds.slice(0, Math.max(300, limit)),
        likedCount: S.spLikedCount,
        likedTotalDur: likedDur,
        homeShelves: S.spHomeShelves.slice(0, 8),
        tracks: Object.values(tracksById).slice(0, limit),
        ts: Date.now(),
      };
      const payloadTs = Date.now();
      payload.ts = payloadTs;
      const rawPayload = JSON.stringify(payload);
      if (uname) {
        pageWin.localStorage.setItem(spCacheKeyForUser(uname), rawPayload);
        pageWin.localStorage.setItem(SP_LAST_USER_KEY, uname.toLowerCase());
        pageWin.localStorage.setItem(SP_CACHE_KEY, JSON.stringify({ aliasForUser: uname.toLowerCase() }));
      } else {
        pageWin.localStorage.setItem(SP_CACHE_KEY, rawPayload);
      }
      try { document.cookie = `mp_sp_cache_ts=${payloadTs}; path=/; max-age=2592000; SameSite=Lax`; } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  function isArtistFollowed(name) {
    const key = String(name || '').split(',')[0].trim().toLowerCase();
    return Boolean(key && Array.isArray(PR.followedArtists) && PR.followedArtists.includes(key));
  }

  function toggleFollowArtist(name, artistUriOpt = '') {
    const clean = String(name || '').split(',')[0].trim();
    const key = clean.toLowerCase();
    if (!key) return false;
    if (!Array.isArray(PR.followedArtists)) PR.followedArtists = [];
    const idx = PR.followedArtists.indexOf(key);
    let nowFol = false;
    if (idx >= 0) PR.followedArtists.splice(idx, 1);
    else {
      PR.followedArtists.unshift(key);
      nowFol = true;
    }
    savePR();
    const resolvedUri =
      artistUriOpt ||
      S.tracks.find((t) => trackMatchesArtistName(t, clean) && t.artistUri)?.artistUri ||
      artistInfoCache.get(normalizeArtistKey(clean) || key)?.uri ||
      '';
    if (resolvedUri && resolvedUri.startsWith('spotify:artist:') && AUTH.isAnonymous !== true) {
      callSpotifyService('LibraryAPI', nowFol ? 'add' : 'remove', { uris: [resolvedUri] })
        .catch(() => pathfinderQuery(nowFol ? 'addToLibrary' : 'removeFromLibrary', GQL_OPS.addToLibrary, { uris: [resolvedUri] }))
        .catch(() => { });
    }
    toast(nowFol ? `Following ${clean}` : `Unfollowed ${clean}`);
    renderHomeAndLibIfVisible();
    return nowFol;
  }

  function getFollowedArtistsEntries() {
    const out = [];
    const seen = new Set();
    const followedKeys = Array.isArray(PR.followedArtists) ? PR.followedArtists : [];
    for (const key of followedKeys) {
      const k = String(key || '').trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      const cached = artistInfoCache.get(normalizeArtistKey(k) || k) || artistInfoCache.get(k) || null;
      const trackMatch = S.tracks.find((t) => trackMatchesArtistName(t, k));
      // ONLY use a verified real artist avatar — NEVER show song/album covers as artist PFPs!
      const realPfp = (cached && !cached.imageIsFallback && cached.image && !String(cached.image).includes('ab67616d'))
        ? cached.image
        : '';
      out.push({
        id: cached?.id || (cached?.uri ? String(cached.uri).split(':').pop() : ('art_' + hue(k))),
        uri: cached?.uri || trackMatch?.artistUri || '',
        name: cached?.name || (trackMatch?.artist ? String(trackMatch.artist).split(',')[0].trim() : k),
        image: realPfp,
        imageIsFallback: !realPfp,
        monthlyListeners: Number(cached?.monthlyListeners || 0),
        type: 'artist',
      });
    }
    return out;
  }

  function getArtistDirectory() {
    const byKey = new Map();
    const addArtist = (rawName, cover, trackId, artistUri, extraPlay = 0) => {
      const clean = String(rawName || '').trim();
      if (!clean || clean === 'Spotify' || clean === 'Local file' || clean === 'Device Audio') return;
      const key = clean.toLowerCase();
      let entry = byKey.get(key);
      if (!entry) {
        entry = {
          name: clean,
          cover: cover || '',
          artistUri: artistUri || '',
          trackIds: [],
          plays: (STATS.artistCounts?.[key]?.count || 0) + extraPlay,
          followed: isArtistFollowed(clean),
        };
        byKey.set(key, entry);
      }
      if (cover && !entry.cover) entry.cover = cover;
      if (artistUri && !entry.artistUri) entry.artistUri = artistUri;
      if (trackId && !entry.trackIds.includes(trackId)) entry.trackIds.push(trackId);
    };

    for (const tr of S.tracks) {
      const parts = String(tr.artist || '').split(',').map((s) => s.trim()).filter(Boolean);
      parts.forEach((p, idx) => addArtist(p, tr.cover || '', tr.id, idx === 0 ? (tr.artistUri || '') : ''));
    }
    for (const [k, info] of Object.entries(STATS.artistCounts || {})) {
      if (info && info.name) addArtist(info.name, info.cover || '', null, '', 0);
    }
    if (Array.isArray(PR.followedArtists)) {
      for (const fk of PR.followedArtists) {
        if (!byKey.has(fk)) {
          addArtist(fk.replace(/\b\w/g, (m) => m.toUpperCase()), '', null, '');
        }
      }
    }
    const list = Array.from(byKey.values());
    list.sort((a, b) => {
      if (a.followed !== b.followed) return a.followed ? -1 : 1;
      if (a.plays !== b.plays) return b.plays - a.plays;
      return b.trackIds.length - a.trackIds.length;
    });
    return list;
  }

  function hydrateSpotifyCache() {
    try {
      if (AUTH.isAnonymous === true) return false;
      const bootUname = resolveBootAccountUsername();
      let raw = bootUname ? pageWin.localStorage.getItem(spCacheKeyForUser(bootUname)) : null;
      if (!raw) {
        const mainRaw = pageWin.localStorage.getItem(SP_CACHE_KEY);
        if (mainRaw && mainRaw.includes('"aliasForUser"')) {
          try {
            const ptr = JSON.parse(mainRaw);
            if (ptr?.aliasForUser) raw = pageWin.localStorage.getItem(spCacheKeyForUser(ptr.aliasForUser));
          } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
        }
        if (!raw) raw = mainRaw;
      }
      if (!raw) return false;
      const cache = JSON.parse(raw);
      if (!cache || typeof cache !== 'object') return false;
      if (bootUname && cache.profile?.username && String(cache.profile.username).toLowerCase() !== bootUname) {
        return false;
      }
      if (cache.profile) {
        if (!AUTH.username && cache.profile.username) AUTH.username = cache.profile.username;
        if (!AUTH.displayName && cache.profile.displayName) AUTH.displayName = cache.profile.displayName;
        if (!AUTH.pfpUrl && cache.profile.pfpUrl) AUTH.pfpUrl = upgradeSpotifyArtUrl(cache.profile.pfpUrl);
      }
      if (Array.isArray(cache.tracks)) {
        for (const t of cache.tracks) {
          if (t && t.id) upsertTrack({ ...t, cover: upgradeSpotifyArtUrl(t.cover) });
        }
      }
      if (Array.isArray(cache.pl) && cache.pl.length) {
        S.spPl = cache.pl.map((p) => {
          const extras = Array.isArray(localMeta.plExtras?.[p.id]) ? localMeta.plExtras[p.id] : [];
          const baseIds = Array.isArray(p.ids) ? [...p.ids] : [];
          for (const exId of extras) if (!baseIds.includes(exId)) baseIds.push(exId);
          return {
            ...p,
            ownerId: p.ownerId || '',
            ids: baseIds,
            totalDur: Number(p.totalDur) || 0,
            cover: p.customCover && p.cover ? p.cover : upgradeSpotifyArtUrl(p.cover || ''),
            customCover: Boolean(p.customCover),
            _fetchedTs: Number(p._fetchedTs || cache.ts || 0),
          };
        });
      }
      S.spCacheHydratedTs = Number(cache.ts || 0);
      if (Array.isArray(cache.recentIds) && cache.recentIds.length) {
        S.spRecent = cache.recentIds.slice(0, 24);
      }
      if (Array.isArray(cache.likedIds) && cache.likedIds.length) {
        S.spLikedIds = cache.likedIds;
        S.spLikedLoaded = true;
        cache.likedIds.forEach((id) => S.liked.add(id));
        if (!S.spRecent.length) S.spRecent = cache.likedIds.slice(0, 12);
      }
      if (typeof cache.likedCount === 'number') S.spLikedCount = cache.likedCount;
      if (typeof cache.likedTotalDur === 'number') S.spLikedTotalDur = cache.likedTotalDur;
      if (Array.isArray(cache.homeShelves) && cache.homeShelves.length) {
        S.spHomeShelves = cache.homeShelves;
      }
      return Boolean(S.spPl.length || S.spLikedIds.length || S.spHomeShelves.length || AUTH.pfpUrl);
    } catch {
      return false;
    }
  }

  function readInitialSessionState() {
    try {
      const elNode = document.getElementById('initialState');
      if (!elNode || !elNode.textContent) return;
      const json = JSON.parse(atob(elNode.textContent.trim()));
      const session = json && json.session;
      if (!session) return;
      if (typeof session.isAnonymous === 'boolean') AUTH.isAnonymous = session.isAnonymous;
      if (session.product) AUTH.product = session.product;
      if (session.accessToken) AUTH.accessToken = session.accessToken;
      const prof = session.me?.profile;
      const uname =
        prof?.id ||
        session.me?.account?.username ||
        session.me?.username ||
        null;
      if (uname) AUTH.username = uname;
      if (prof?.name && !AUTH.displayName) AUTH.displayName = prof.name;
      const avatar = pickBestImage(prof?.avatar?.sources || prof?.images);
      if (avatar && !AUTH.pfpUrl) AUTH.pfpUrl = avatar;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  async function ensureToken() {
    readInitialSessionState();
    try {
      const tp = getSpotifyService('TokenProvider');
      if (tp && typeof tp.getToken === 'function') {
        const t = await tp.getToken();
        if (t?.accessToken) {
          AUTH.accessToken = t.accessToken;
          if (t.clientId) AUTH.clientId = t.clientId;
          if (typeof t.isAnonymous === 'boolean') AUTH.isAnonymous = t.isAnonymous;
          return t.accessToken;
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    if (AUTH.accessToken) return AUTH.accessToken;
    try {
      const r = await pageFetch('/get_access_token?reason=transport&productType=web_player');
      if (r.ok) {
        const d = await r.json();
        if (d && d.accessToken) {
          AUTH.accessToken = d.accessToken;
          if (d.clientId) AUTH.clientId = d.clientId;
          if (typeof d.isAnonymous === 'boolean') AUTH.isAnonymous = d.isAnonymous;
          return d.accessToken;
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return AUTH.accessToken;
  }

  async function resolveUsername() {
    readInitialSessionState();
    if (AUTH.username && AUTH.pfpUrl && AUTH.displayName) return AUTH.username;
    const tok = await ensureToken();
    if (!tok) return AUTH.username;
    try {
      const r = await pageFetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (r.ok) {
        const d = await r.json();
        if (d && d.id && !AUTH.username) AUTH.username = d.id;
        if (d && d.country) AUTH.country = d.country;
        if (d && d.display_name && !AUTH.displayName) AUTH.displayName = d.display_name;
        const pfp = pickBestImage(d?.images);
        if (pfp && !AUTH.pfpUrl) AUTH.pfpUrl = pfp;
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return AUTH.username;
  }

  async function fetchUserProfile() {
    try {
      const gql = await pathfinderQuery(
        'profileAttributes',
        '08ffb4730af3746e04a8301396f20875dbbce10c75243803091a9274eacc8ac0',
        {}
      );
      const prof = gql?.data?.me?.profile;
      if (prof) {
        if (prof.username) AUTH.username = prof.username;
        if (prof.name) AUTH.displayName = prof.name;
        const avatar = pickBestImage(prof.avatar?.sources);
        if (avatar) AUTH.pfpUrl = avatar;
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    if (!AUTH.username || !AUTH.pfpUrl) {
      await resolveUsername();
    }
    if (AUTH.username && !AUTH.pfpUrl) {
      try {
        const ug = await pathfinderQuery(
          'queryUser',
          '5b1399f199da0b45e368dac387ed4688e84a1c59111c835d0776e3a59d8a4395',
          { uri: `spotify:user:${AUTH.username}`, playlistLimit: 10, artistLimit: 1 }
        );
        const u = ug?.data?.user;
        if (u) {
          if (u.displayName && !AUTH.displayName) AUTH.displayName = u.displayName;
          const cov = pickBestImage(u.avatar?.sources || u.image?.sources);
          if (cov) AUTH.pfpUrl = cov;
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    syncSavedAccountProfile();
  }

  function syncSavedAccountProfile() {
    if (AUTH.isAnonymous !== false || !AUTH.username) return;
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.saveAccountProfile === 'function') {
        pageWin.AndroidMedia.saveAccountProfile(JSON.stringify({
          username: AUTH.username,
          displayName: AUTH.displayName || AUTH.username,
          pfpUrl: AUTH.pfpUrl || '',
        }));
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  function getSavedAccountsList() {
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getSavedAccountsJson === 'function') {
        const list = JSON.parse(pageWin.AndroidMedia.getSavedAccountsJson() || '[]');
        return Array.isArray(list) ? list : [];
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return [];
  }

  function clearSpotifySessionStorageKeepPrefs() {
    try { pageWin.localStorage.removeItem(SP_CACHE_KEY); } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    try { pageWin.sessionStorage.removeItem(GUEST_DISMISS_KEY); } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    try {
      const keep = new Set([PREFS_KEY, LOCAL_META_KEY, LYR_OVERRIDE_KEY, STATS_KEY, RESUME_STATE_KEY, 'mp_lyr_offline_cache_v1', 'mp_search_history_v1']);
      for (let i = pageWin.localStorage.length - 1; i >= 0; i--) {
        const k = pageWin.localStorage.key(i);
        if (k && !keep.has(k) && !k.startsWith(`${SP_CACHE_KEY}_u_`)) {
          pageWin.localStorage.removeItem(k);
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  function spHeaders(json = true) {
    const h = {
      Accept: 'application/json',
      'app-platform': 'WebPlayer',
      'spotify-app-version': AUTH.appVersion || '1.3.6.1874.g61b9bcdb1ef2',
    };
    if (AUTH.accessToken) h.Authorization = `Bearer ${AUTH.accessToken}`;
    if (AUTH.clientToken) h['client-token'] = AUTH.clientToken;
    if (json) h['Content-Type'] = 'application/json;charset=UTF-8';
    return h;
  }

  let mintClientTokenPromise = null;
  async function ensureClientToken() {
    if (AUTH.clientToken) return AUTH.clientToken;
    try {
      const tp = getSpotifyService('TokenProvider');
      if (tp && typeof tp.getToken === 'function') {
        const t = await tp.getToken();
        if (t?.accessToken) AUTH.accessToken = t.accessToken;
        if (t?.clientId) AUTH.clientId = t.clientId;
        if (typeof t?.isAnonymous === 'boolean') AUTH.isAnonymous = t.isAnonymous;
      }
      const plat = cachedMwebBridges.platform;
      if (plat?.version) AUTH.appVersion = plat.version;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    if (AUTH.clientToken) return AUTH.clientToken;
    if (!AUTH.clientId) return null;
    if (mintClientTokenPromise) return mintClientTokenPromise;
    mintClientTokenPromise = (async () => {
      try {
        let devUuid = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
        try {
          if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') devUuid = crypto.randomUUID();
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
        const r = await pageFetch('https://clienttoken.spotify.com/v1/clienttoken', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_data: {
              client_version: AUTH.appVersion || '1.3.6.1874.g61b9bcdb1ef2',
              client_id: AUTH.clientId,
              js_sdk_data: {
                device_brand: 'unknown',
                device_model: 'unknown',
                os: 'linux',
                os_version: 'unknown',
                device_id: devUuid,
                device_type: 'computer',
              },
            },
          }),
        });
        if (r.ok) {
          const d = await r.json();
          const tok = d?.granted_token?.token;
          if (tok) AUTH.clientToken = tok;
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      mintClientTokenPromise = null;
      return AUTH.clientToken;
    })();
    return mintClientTokenPromise;
  }

  function refreshGqlHashesFromPage() {
    try {
      const cfgEl = document.getElementById('appServerConfig');
      let buildVer = '';
      if (cfgEl?.textContent) {
        const cfg = JSON.parse(atob(cfgEl.textContent.trim()));
        buildVer = String(cfg?.buildVersion || '');
        if (cfg?.clientVersion) AUTH.appVersion = String(cfg.clientVersion);
      }
      if (buildVer && gqlOpsRefreshedForBuild === buildVer) return;
      gqlOpsRefreshedForBuild = buildVer || 'local';
      const cdnEl = document.getElementById('__CDN_FILE_URLS__');
      const urls = new Set();
      document.querySelectorAll('script[src*="web-player/"]').forEach((s) => { if (s.src) urls.add(s.src); });
      if (cdnEl?.textContent) {
        try {
          const map = JSON.parse(atob(cdnEl.textContent.trim()));
          Object.values(map).forEach((v) => {
            if (typeof v === 'string' && v.endsWith('.js') && v.includes('/web-player/')) urls.add(v);
          });
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }
      const opRe = /new [\w$]+(?:\.[\w$]+)?\("(\w+)","(?:query|mutation|subscription)","([0-9a-f]{64})"/g;
      const opReObj = /name:"(\w+)",operation:"(?:query|mutation|subscription)",sha256Hash:"([0-9a-f]{64})"/g;
      const ordered = Array.from(urls).sort((a, b) => {
        const sa = /canvas|npv|now|track/i.test(a) ? 0 : 1;
        const sb = /canvas|npv|now|track/i.test(b) ? 0 : 1;
        return sa - sb;
      });
      const picked = ordered.slice(0, 80);
      for (const u of picked) {
        pageFetch(u).then((r) => (r.ok ? r.text() : '')).then((txt) => {
          if (!txt) return;
          let m;
          opRe.lastIndex = 0;
          while ((m = opRe.exec(txt)) !== null) {
            if (m[1] && m[2]) GQL_OPS[m[1]] = m[2];
          }
          opReObj.lastIndex = 0;
          while ((m = opReObj.exec(txt)) !== null) {
            if (m[1] && m[2]) GQL_OPS[m[1]] = m[2];
          }
        }).catch(() => { });
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  async function pathfinderQuery(operationName, sha256Hash, variables, v2 = true) {
    const resolvedHash = GQL_OPS[operationName] || sha256Hash;
    const isMutation = /addTo|removeFrom|pinLibrary|unpinLibrary|removeRecent|followUsers|unfollowUsers/i.test(operationName);
    try {
      const bridges = getMwebBridges();
      if (bridges.graphql && typeof bridges.graphql === 'function') {
        const res = await bridges.graphql(
          { name: operationName, operation: isMutation ? 'mutation' : 'query', sha256Hash: resolvedHash, value: null },
          variables || {}
        );
        if (res && res.data) return res;
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    const token = await ensureToken();
    if (!token) return null;
    await ensureClientToken();
    const endpoint = `https://api-partner.spotify.com/pathfinder/${v2 ? 'v2' : 'v1'}/query`;
    try {
      const r = await pageFetch(endpoint, {
        method: 'POST',
        headers: spHeaders(true),
        body: JSON.stringify({
          operationName,
          variables,
          extensions: { persistedQuery: { version: 1, sha256Hash: resolvedHash } },
        }),
      });
      if (r.ok) return await r.json();
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return null;
  }

  let mpExtBridgeSeq = 1;
  const mpLlmPending = new Map();
  pageWin.__mpLlmResolve = function (reqId, payload) {
    const cb = mpLlmPending.get(reqId);
    if (cb) {
      mpLlmPending.delete(reqId);
      cb(payload || { ok: false, error: 'Empty response' });
    }
  };

  function normalizeTrackData(raw, fallbackCover = '') {
    if (!raw) return null;
    const d = raw.data || raw.track?.data || raw.item?.data || raw.itemV2?.data || raw;
    const rawUri =
      (d && d.uri) ||
      raw.uri ||
      raw.track?._uri ||
      raw.itemV2?._uri ||
      (d && d.id ? `spotify:track:${d.id}` : '');
    if (!d || !rawUri) return null;
    const uri = rawUri;
    if (!uri.includes(':track:') && d.__typename && d.__typename !== 'Track') return null;
    const id = uri.split(':').pop();
    const title = d.name || d.title || 'Unknown Track';
    const artistsArr = d.artists?.items
      ? d.artists.items.map((a) => a.profile?.name || a.name).filter(Boolean)
      : Array.isArray(d.artists)
        ? d.artists.map((a) => a.name).filter(Boolean)
        : [];
    const artist = artistsArr.join(', ') || d.artist || 'Spotify';
    const sources =
      d.albumOfTrack?.coverArt?.sources ||
      d.album?.images ||
      d.coverArt?.sources ||
      d.images?.items?.[0]?.sources ||
      [];
    const cover = pickBestImage(sources) || upgradeSpotifyArtUrl(fallbackCover) || '';
    const durMs =
      d.duration?.totalMilliseconds ||
      d.trackDuration?.totalMilliseconds ||
      d.duration_ms ||
      0;
    const playable = d.is_playable === false ? false : (d.playability?.playable === false ? false : true);
    const restrReason = d.restrictions?.reason || d.playability?.reason || '';
    return upsertTrack({
      id,
      uri,
      title,
      artist,
      album: d.albumOfTrack?.name || d.album?.name || '',
      cover,
      dur: durMs / 1000,
      playable,
      restrReason,
      explicit: Boolean(d.explicit || d.contentRating?.label === 'EXPLICIT'),
      previewUrl: d.preview_url || raw.preview_url || '',
      artistUri: d.artists?.items?.[0]?.uri || (d.artists?.[0]?.id ? `spotify:artist:${d.artists[0].id}` : ''),
      albumUri: d.albumOfTrack?.uri || d.album?.uri || (d.album?.id ? `spotify:album:${d.album.id}` : ''),
      verifiedArtistName: artistsArr[0] || '',
      verified: Boolean(artistsArr.length && title && title !== 'Unknown Track'),
      source: 'spotify',
    });
  }

  let spotifyLoadedOnce = false;
  let loadedWithClientToken = false;
  let spotifyLoadingInFlight = false;
  let spotifySyncAttempts = 0;

  async function enrichPlaylistTitlesAndCovers(list, maxCount = 10) {
    const missing = list.filter((p) => !p.name || p.name === 'Playlist' || !p.cover).slice(0, maxCount);
    if (!missing.length) return;
    await Promise.allSettled(missing.map(async (pl) => {
      try {
        const gql = await pathfinderQuery(
          'queryPlaylist',
          'c685ca91fb0019c87ff1225f84e1d85b26cd631fa6187f3f0900da182cb0953d',
          { uri: pl.uri || `spotify:playlist:${pl.id}`, limit: 50, offset: 0, includeItemV3: false }
        );
        const pv2 = gql?.data?.playlistV2;
        if (pv2) {
          if (pv2.name) pl.name = pv2.name;
          const cov = pickBestImage(pv2.images?.items?.[0]?.sources || []);
          if (cov && !pl.customCover) pl.cover = cov;
          const items = pv2.content?.items || [];
          if (items.length) {
            const ids = [];
            for (const it of items) {
              const tr = normalizeTrackData(it.itemV2?.data || it.itemV2 || it.item?.data);
              if (tr) ids.push(tr.id);
            }
            if (ids.length) {
              if (!pl.ids || pl.ids.length < ids.length) pl.ids = ids;
              pl.count = pv2.content?.totalCount || Math.max(pl.count || 0, pl.ids.length);
              pl.loaded = true;
            }
          }
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }));
  }

  async function fetchLibraryPlaylists(username) {
    const mapById = new Map();
    const upsertPl = (p) => {
      if (!p || !p.id) return;
      const prev = mapById.get(p.id) || findPlaylist(p.id);
      const keepCustomCover = Boolean(prev?.customCover && prev?.cover);
      mapById.set(p.id, {
        id: p.id,
        uri: p.uri || `spotify:playlist:${p.id}`,
        name: p.name || prev?.name || 'Playlist',
        description: p.description !== undefined ? p.description : (prev?.description || ''),
        owner: p.owner || prev?.owner || username || 'Spotify',
        ownerId: p.ownerId || prev?.ownerId || '',
        cover: keepCustomCover ? prev.cover : upgradeSpotifyArtUrl(p.cover || prev?.cover || ''),
        customCover: keepCustomCover,
        count: typeof p.count === 'number' && p.count > 0 ? p.count : (prev?.count || 0),
        totalDur: Number(p.totalDur || prev?.totalDur || 0),
        isPublic: p.isPublic !== undefined ? p.isPublic : (prev?.isPublic !== false && !PR.privatePlIds?.includes(p.id)),
        editable: prev?.editable !== false,
        isSpotify: true,
        ids: prev?.ids || [],
        loaded: prev?.loaded || false,
        _fetchedTs: Number(prev?._fetchedTs || 0),
      });
    };

    // Primary: Pathfinder libraryV3 returns accurate Spotify titles & covers
    try {
      const gql = await pathfinderQuery(
        'libraryV3',
        '390c78e5b951029bad359785e69b07b536a509c581cbcd0aded5e5067f187455',
        {
          filters: ['Playlists'],
          order: null,
          textFilter: null,
          features: ['LIKED_SONGS'],
          limit: 50,
          offset: 0,
          flatten: true,
          folderUri: null,
          includeFoldersWhenFlattening: true,
        }
      );
      const items = gql?.data?.me?.libraryV3?.items || [];
      for (const it of items) {
        const wrap = it.item || {};
        const d = wrap.data || {};
        if (d.__typename === 'PseudoPlaylist' || wrap.__typename === 'LibraryPseudoPlaylistResponseWrapper') {
          if (typeof d.count === 'number') S.spLikedCount = d.count;
          continue;
        }
        const uri = d.uri || wrap._uri || '';
        if (!uri.includes(':playlist:')) continue;
        const pid = uri.split(':').pop();
        const cover = pickBestImage(d.images?.items?.[0]?.sources || d.images?.items || []);
        const owner = d.ownerV2?.data?.name || d.ownerV2?.data?.username || username || 'Spotify';
        const ownerId = d.ownerV2?.data?.username || (d.ownerV2?.data?.uri ? String(d.ownerV2.data.uri).split(':').pop() : '');
        const plCount = Number(d.content?.totalCount || 0) || 0;
        if (d.name || cover) {
          upsertPl({
            id: pid,
            uri,
            name: d.name || '',
            owner,
            ownerId,
            cover,
            count: plCount,
          });
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

    // Secondary: Web Player RootlistAPI (same mechanism used by MyspotiPlaylists.mine)
    if (mapById.size === 0) {
      try {
        const rootContents = await callSpotifyService('RootlistAPI', 'getContents');
        const walkRoot = (items) => {
          for (const it of (items || [])) {
            if (!it) continue;
            if (it.type === 'folder') { walkRoot(it.items); continue; }
            const uri = it.uri || '';
            if (!uri.startsWith('spotify:playlist:')) continue;
            const pid = uri.split(':').pop();
            upsertPl({
              id: pid,
              uri,
              name: it.name || '',
              description: it.description || '',
              owner: it.owner?.displayName || it.owner?.name || username || 'Spotify',
              cover: pickBestImage(it.images),
              count: Number(it.totalLength || 0),
              editable: Boolean(it.isOwnedBySelf || it.canAdd),
            });
          }
        };
        if (rootContents?.items) walkRoot(rootContents.items);
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }

    // Tertiary: Web API /v1/me/playlists if libraryV3 missed playlists or lacks covers/counts
    const needEnrich =
      mapById.size === 0 ||
      Array.from(mapById.values()).some((p) => !p.name || p.name === 'Playlist' || !p.cover || !p.count);
    if (needEnrich) {
      try {
        const wr = await pageFetch('https://api.spotify.com/v1/me/playlists?limit=50', {
          headers: spHeaders(false),
        });
        if (wr.ok) {
          const wd = await wr.json();
          const wItems = wd?.items || [];
          for (const wp of wItems) {
            if (!wp || !wp.id) continue;
            upsertPl({
              id: wp.id,
              uri: wp.uri || `spotify:playlist:${wp.id}`,
              name: wp.name || '',
              owner: wp.owner?.display_name || wp.owner?.id || username || 'Spotify',
              ownerId: wp.owner?.id || '',
              cover: pickBestImage(wp.images),
              count: wp.tracks?.total || 0,
            });
          }
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }

    // Tertiary fallback: spclient rootlist if neither returned playlists
    const resolvedUser = username || AUTH.username;
    if (mapById.size === 0 && resolvedUser) {
      try {
        const res = await pageFetch(
          `https://spclient.wg.spotify.com/playlist/v2/user/${encodeURIComponent(resolvedUser)}/rootlist?decorate=revision,length,attributes,timestamp,owner,capabilities`,
          { headers: spHeaders(false) }
        );
        if (res.ok) {
          const data = await res.json();
          for (const it of (data?.contents?.items || [])) {
            const uri = it.uri || '';
            if (!uri.includes(':playlist:')) continue;
            const pid = uri.split(':').pop();
            let pic = it.attributes?.picture || '';
            if (pic && !pic.startsWith('http')) pic = `https://i.scdn.co/image/${pic}`;
            upsertPl({
              id: pid,
              uri,
              name: it.attributes?.name || it.name || '',
              owner: it.owner?.name || resolvedUser,
              cover: pic,
              count: it.length || 0,
            });
          }
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }

    if (mapById.size > 0) {
      const prevById = new Map((S.spPl || []).filter((x) => x && x.id).map((x) => [x.id, x]));
      const list = Array.from(mapById.values());
      for (const p of list) {
        const prev = prevById.get(p.id);
        if (prev) {
          if (Array.isArray(prev.ids) && prev.ids.length && (!(p.ids && p.ids.length) || prev.ids.length >= p.ids.length)) {
            p.ids = [...prev.ids];
          }
          if (prev.totalDur > 0 && !p.totalDur) p.totalDur = prev.totalDur;
          if (prev.loaded) p.loaded = true;
          if (prev._tracksLoaded) p._tracksLoaded = true;
          if (prev._fetchedTs) p._fetchedTs = prev._fetchedTs;
          if (prev.customCover && prev.cover) { p.cover = prev.cover; p.customCover = true; }
          if ((!p.count || p.count === 0) && prev.count > 0) p.count = prev.count;
        }
        const extras = Array.isArray(localMeta.plExtras?.[p.id]) ? localMeta.plExtras[p.id] : [];
        if (extras.length) {
          if (!Array.isArray(p.ids)) p.ids = [];
          for (const exId of extras) if (!p.ids.includes(exId)) p.ids.push(exId);
        }
        if (p.ids && p.ids.length && !p.totalDur) {
          const sumDur = p.ids.reduce((acc, id) => acc + (Number(getTrack(id)?.dur) || 0), 0);
          if (sumDur > 0) p.totalDur = sumDur;
        }
      }
      S.spPl = list;
      await enrichPlaylistTitlesAndCovers(list, list.length);
      saveSpotifyCache();
      renderHomeAndLibIfVisible();
      if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot(true);
    }
  }

  async function fetchLikedTracksData() {
    // Try Desktop fetchLibraryTracks -> Mobile getLikedSongs -> REST /v1/me/tracks
    const extractLiked = (items) => {
      const ids = [];
      for (const item of items) {
        const rawT = item.track?.data ? item.track : (item.track || item);
        const tr = normalizeTrackData(rawT);
        if (tr) {
          ids.push(tr.id);
          S.liked.add(tr.id);
        }
      }
      if (ids.length) {
        S.spLikedIds = ids;
        S.spLikedLoaded = true;
        if (typeof S.spLikedCount !== 'number' || S.spLikedCount < ids.length) S.spLikedCount = ids.length;
        const likedDur = ids.reduce((acc, id) => acc + (Number(getTrack(id)?.dur) || 0), 0);
        if (likedDur > 0) S.spLikedTotalDur = likedDur;
        if (!S.spRecent.length) S.spRecent = ids.slice(0, 12);
        renderHomeAndLibIfVisible();
        return true;
      }
      return false;
    };

    try {
      const gql = await pathfinderQuery(
        'fetchLibraryTracks',
        '087278b20b743578a6262c2b0b4bcd20d879c503cc359a2285baf083ef944240',
        { offset: 0, limit: 50 }
      );
      const libTracks = gql?.data?.me?.library?.tracks;
      if (typeof libTracks?.totalCount === 'number') S.spLikedCount = libTracks.totalCount;
      if (extractLiked(libTracks?.items || [])) return;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

    try {
      const gql = await pathfinderQuery(
        'getLikedSongs',
        'c2c53c28f71da143c0753c22dc84d98b315cb4275472ea5a597c29338ae20b23',
        { offset: 0 }
      );
      if (extractLiked(gql?.data?.me?.library?.tracks?.items || [])) return;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

    try {
      const r = await pageFetch('https://api.spotify.com/v1/me/tracks?limit=50', {
        headers: spHeaders(false),
      });
      if (r.ok) {
        const d = await r.json();
        if (typeof d?.total === 'number') S.spLikedCount = d.total;
        extractLiked(d?.items || []);
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  function readCookieVal(name) {
    try {
      const parts = String(document.cookie || '').split(';');
      for (const p of parts) {
        const idx = p.indexOf('=');
        if (idx > 0 && p.slice(0, idx).trim() === name) return decodeURIComponent(p.slice(idx + 1).trim());
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return '';
  }

  async function fetchFollowedArtistsData() {
    try {
      const gql = await pathfinderQuery(
        'libraryV3',
        GQL_OPS.libraryV3,
        {
          filters: ['Artists'],
          order: 'Recents',
          textFilter: '',
          features: ['LIKED_SONGS', 'YOUR_EPISODES_V2'],
          limit: 50,
          offset: 0,
          flatten: false,
          expandedFolders: [],
          folderUri: null,
          includeFoldersWhenFlattening: true,
        }
      );
      const items = gql?.data?.me?.libraryV3?.items || [];
      const syncedKeys = [];
      for (const it of items) {
        const d = it?.item?.data;
        const name = d?.profile?.name || '';
        const uri = d?.uri || it?.item?._uri || '';
        if (!name || isInvalidArtistName(name)) continue;
        const key = name.split(',')[0].trim().toLowerCase();
        if (key && !syncedKeys.includes(key)) syncedKeys.push(key);
        const cov = pickBestImage(d?.visuals?.avatarImage?.sources || []);
        const cacheK = normalizeArtistKey(name) || key;
        if (!artistInfoCache.has(cacheK)) {
          artistInfoCache.set(cacheK, {
            uri,
            id: uri.split(':').pop() || '',
            name,
            bio: '',
            monthlyListeners: Number(d?.stats?.monthlyListeners || 0),
            verified: true,
            followed: true,
            image: cov,
            topTracks: [],
            albums: [],
            relatedArtists: [],
          });
        }
      }
      if (syncedKeys.length) {
        const merged = [...syncedKeys];
        for (const existing of (PR.followedArtists || [])) {
          if (existing && !merged.includes(existing)) merged.push(existing);
        }
        PR.followedArtists = merged.slice(0, 200);
        savePR();
        renderHomeAndLibIfVisible();
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  async function fetchRecentlyPlayedData() {
    try {
      const ctxs = await callSpotifyService('RecentlyPlayedAPI', 'getContexts');
      if (Array.isArray(ctxs) && ctxs.length) {
        const trackIds = [];
        for (const c of ctxs.slice(0, 18)) {
          const u = c?.uri || '';
          if (u.startsWith('spotify:track:')) trackIds.push(u.split(':').pop());
        }
        if (trackIds.length) {
          await hydrateMissingTracksByIds(trackIds, AUTH.accessToken);
          for (const tid of trackIds) {
            if (!S.spRecent.includes(tid)) S.spRecent.push(tid);
          }
          S.spRecent = S.spRecent.slice(0, 24);
          renderHomeIfVisible();
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  async function syncUserTopStatsFromSpotify() {
    try {
      const input = { offset: 0, limit: 15, sortBy: 'AFFINITY', timeRange: 'SHORT_TERM' };
      const g = await pathfinderQuery('userTopContent', GQL_OPS.userTopContent, {
        includeTopArtists: true,
        topArtistsInput: input,
        includeTopTracks: true,
        topTracksInput: input,
      });
      const prof = g?.data?.me?.profile;
      const topTracks = (prof?.topTracks?.items || []).map((it) => normalizeTrackData(it?.data || it)).filter(Boolean);
      for (const tr of topTracks) {
        if (tr.id && !S.spRecent.includes(tr.id)) S.spRecent.push(tr.id);
      }
      if (S.spRecent.length > 24) S.spRecent = S.spRecent.slice(0, 24);
      const topArtists = (prof?.topArtists?.items || []).map((it) => it?.data).filter(Boolean);
      for (const a of topArtists) {
        const name = a?.profile?.name || '';
        const uri = a?.uri || '';
        if (!name || isInvalidArtistName(name)) continue;
        const cov = pickBestImage(a?.visuals?.avatarImage?.sources || []);
        const cacheK = normalizeArtistKey(name) || name.toLowerCase();
        if (!artistInfoCache.has(cacheK)) {
          artistInfoCache.set(cacheK, {
            uri,
            id: uri.split(':').pop() || '',
            name,
            bio: '',
            monthlyListeners: Number(a?.stats?.monthlyListeners || 0),
            verified: Boolean(a?.profile?.verified),
            image: cov,
            topTracks: [],
            albums: [],
            relatedArtists: [],
          });
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  async function fetchHomeShelvesData() {
    try {
      const tz = (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
      const hg = await pathfinderQuery(
        'home',
        GQL_OPS.home,
        {
          timeZone: tz,
          sp_t: readCookieVal('sp_t') || '',
          facet: '',
          sectionItemsLimit: 16,
          homeEndUserIntegration: 'INTEGRATION_WEB_PLAYER',
          includeEpisodeContentRatingsV2: true,
          includeHomeChapterVideoCards: false,
        }
      );
      const sections = hg?.data?.home?.sectionContainer?.sections?.items || [];
      const shelves = [];
      for (const sec of sections) {
        if (!sec?.data || sec.__typename?.includes('Ads') || sec.__typename?.includes('Promo') || sec.__typename?.includes('Spotlight')) {
          continue;
        }
        const title = sec.data?.title?.transformedLabel || sec.data?.title?.text || '';
        const secItems = (sec.sectionItems?.items || [])
          .map((si) => {
            const d = si.content?.data;
            if (!d || !d.uri) return null;
            const kind = d.__typename;
            if (kind === 'Track') {
              const tr = normalizeTrackData(d);
              return tr ? { kind: 'track', type: 'track', id: tr.id, uri: tr.uri, title: tr.title, name: tr.title, subtitle: tr.artist, cover: tr.cover, source: tr.source, track: tr } : null;
            }
            if (kind === 'Artist') {
              const name = d.profile?.name || '';
              if (!name) return null;
              return {
                kind: 'artist',
                type: 'artist',
                isArtist: true,
                id: d.uri.split(':').pop(),
                uri: d.uri,
                name,
                subtitle: 'Artist',
                cover: pickBestImage(d.visuals?.avatarImage?.sources || []),
              };
            }
            if (kind === 'Playlist' || kind === 'Album') {
              const images = d.images?.items?.[0]?.sources || d.coverArt?.sources || [];
              const name = stripHtmlTags(d.name || 'Playlist') || 'Playlist';
              const rawSub = d.description || d.artists?.items?.map((a) => a.profile?.name).join(', ') || d.ownerV2?.data?.name || kind;
              const sub = stripHtmlTags(rawSub) || kind;
              return {
                kind: kind.toLowerCase(),
                type: kind.toLowerCase(),
                isPl: kind === 'Playlist',
                id: d.uri.split(':').pop(),
                uri: d.uri,
                name,
                subtitle: sub,
                cover: pickBestImage(images),
              };
            }
            return null;
          })
          .filter(Boolean);
        if (title && secItems.length) {
          shelves.push({ title, items: secItems.slice(0, 16) });
        }
      }
      if (shelves.length) {
        S.spHomeShelves = shelves;
        renderHomeIfVisible();
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  async function loadSpotifyData(force = false) {
    if (spotifyLoadingInFlight) return;
    if (!S.spPl.length) hydrateSpotifyCache();
    const token = await ensureToken();
    if (!token || AUTH.isAnonymous === true) return;
    if (spotifyLoadedOnce && !force) return;
    const hydratedAge = S.spCacheHydratedTs ? (Date.now() - S.spCacheHydratedTs) : Infinity;
    if (!force && hydratedAge < 180000 && S.spPl.length && S.spLikedLoaded && S.spHomeShelves.length && AUTH.username) {
      spotifyLoadedOnce = true;
      await ensureClientToken();
      if (AUTH.clientToken) loadedWithClientToken = true;
      renderHomeAndLibIfVisible();
      if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot(true);
      // Option A: playlists load on demand when opened/played (no automatic background warm-all storm on boot)
      return;
    }

    spotifyLoadingInFlight = true;
    spotifySyncAttempts++;
    refreshGqlHashesFromPage();
    await ensureClientToken();
    const usedClientToken = Boolean(AUTH.clientToken);
    const waitWhileActive = async (delayMs) => {
      await new Promise((res) => setTimeout(res, delayMs));
      let guard = 0;
      while (guard++ < 10 && typeof document !== 'undefined' && document.visibilityState !== 'hidden') {
        const scrolling = typeof lastChordlyScrollTs === 'number' && (Date.now() - lastChordlyScrollTs < 300);
        const dockBusy = Boolean(pageWin.__mpDockAnimating);
        if (!scrolling && !dockBusy) break;
        await new Promise((res) => setTimeout(res, 220));
      }
    };
    try {
      // Option A Stage 2 (0.5–1.5s): Visible Home ONLY so cold boot feels instant
      await Promise.allSettled([
        fetchUserProfile(),
        fetchHomeShelvesData(),
        fetchRecentlyPlayedData(),
      ]);
      renderHomeAndLibIfVisible();

      // Option A Stage 3 (2–4s): Library metadata gently staggered while idle
      await waitWhileActive(900);
      await Promise.allSettled([
        fetchLibraryPlaylists(AUTH.username),
        fetchLikedTracksData(),
        fetchFollowedArtistsData(),
      ]);
      // Retry playlist rootlist once if username finished resolving late
      if (!S.spPl.length && AUTH.username) {
        await fetchLibraryPlaylists(AUTH.username);
      }
      renderHomeAndLibIfVisible();

      if (S.spPl.length || S.spLikedLoaded || S.spHomeShelves.length) {
        spotifyLoadedOnce = true;
        if (usedClientToken) loadedWithClientToken = true;
        saveSpotifyCache();
        if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot(true);
      }

      // Option A Stage 4 (5–8s): Top stats sync + single deduped stats repair when idle
      waitWhileActive(2600).then(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        syncUserTopStatsFromSpotify().catch(() => { });
        setTimeout(() => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          repairCorruptedStats().catch(() => { });
        }, 1200);
      }).catch(() => { });
    } finally {
      spotifyLoadingInFlight = false;
    }
  }

  let spRateLimitUntil = 0;
  function noteSpotifyRateLimit(resp) {
    let sec = 15;
    try {
      const ra = resp?.headers?.get?.('retry-after');
      if (ra) {
        const parsed = Number(ra);
        if (isFinite(parsed) && parsed > 0) sec = Math.min(35, Math.max(5, parsed));
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    spRateLimitUntil = Math.max(spRateLimitUntil, Date.now() + sec * 1000);
  }

  let warmPlaylistsInFlight = false;
  let warmPlaylistsStartedAt = 0;
  async function warmAllPlaylistsCache(force = false) {
    if (warmPlaylistsInFlight && Date.now() - warmPlaylistsStartedAt < 45000) {
      return { ok: false, busy: true, updated: 0, total: (S.spPl || []).length };
    }
    if (AUTH.isAnonymous === true) return { ok: false, anon: true, updated: 0, total: 0 };
    warmPlaylistsInFlight = true;
    warmPlaylistsStartedAt = Date.now();
    let anyUpdated = false;
    let updatedCount = 0;
    try {
      if (force) {
        const uname = await resolveUsername().catch(() => AUTH.username);
        if (uname) await fetchLibraryPlaylists(uname).catch(() => { });
      }
      if (!S.spPl.length) return { ok: false, updated: 0, total: 0 };
      const orderedPls = [...S.spPl].sort((a, b) => {
        const aMiss = (!(a?.ids && a.ids.length) || !a?.totalDur) ? 0 : 1;
        const bMiss = (!(b?.ids && b.ids.length) || !b?.totalDur) ? 0 : 1;
        return aMiss - bMiss;
      });
      for (const pl of orderedPls) {
        if (!pl || !pl.isSpotify) continue;
        if (force) {
          pl._fetchAttempted = false;
          pl._forceRefetch = true;
          pl._fetchedTs = 0;
        }
        const age = pl._fetchedTs ? (Date.now() - pl._fetchedTs) : Infinity;
        if (pl.ids && pl.ids.length && !pl.totalDur) {
          const sumDur = pl.ids.reduce((acc, id) => acc + (Number(getTrack(id)?.dur) || 0), 0);
          if (sumDur > 0) {
            pl.totalDur = sumDur;
            anyUpdated = true;
          }
        }
        const alreadyFresh = !force && pl.loaded && pl.ids && pl.ids.length && (pl.totalDur > 0 || pl.ids.length === 0) && age < 1800000;
        if (alreadyFresh) {
          pl._sessionRefreshed = true;
          continue;
        }
        try {
          const beforeLen = pl.ids ? pl.ids.length : 0;
          const beforeDur = Number(pl.totalDur || 0);
          await fetchSpotifyPlaylistTracks(pl, { silent: true });
          pl._sessionRefreshed = true;
          updatedCount++;
          if ((pl.ids ? pl.ids.length : 0) !== beforeLen || Number(pl.totalDur || 0) !== beforeDur) {
            anyUpdated = true;
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
        saveSpotifyCache();
        await new Promise((res) => setTimeout(res, force ? 90 : 240));
      }
      saveSpotifyCache();
      renderHomeAndLibIfVisible();
      if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot(true);
      return { ok: true, updated: updatedCount, total: S.spPl.length };
    } finally {
      warmPlaylistsInFlight = false;
      warmPlaylistsStartedAt = 0;
    }
  }
  onCredsReadyCb = () => {
    if (AUTH.isAnonymous === true) return;
    if (!spotifyLoadedOnce || !S.spPl.length || (!AUTH.pfpUrl && !S.spLikedLoaded) || (AUTH.clientToken && !loadedWithClientToken && !S.spHomeShelves.length)) {
      loadSpotifyData(!spotifyLoadedOnce || !S.spPl.length);
    }
  };

  async function hydrateMissingTracksByIds(trackIds, token, maxCap = 200) {
    if (Date.now() < spRateLimitUntil) return;
    const clean = [];
    const seen = new Set();
    for (const id of (trackIds || [])) {
      if (!id || id.startsWith('loc_') || id.startsWith('sp_') || seen.has(id) || getTrack(id)) continue;
      seen.add(id);
      clean.push(id);
    }
    if (!clean.length || !token) return;
    for (let i = 0; i < clean.length && i < maxCap; i += 50) {
      if (Date.now() < spRateLimitUntil) break;
      const batch = clean.slice(i, i + 50);
      try {
        const r = await pageFetch(
          `https://api.spotify.com/v1/tracks?ids=${encodeURIComponent(batch.join(','))}`,
          { headers: spHeaders(false) }
        );
        if (r.status === 429) {
          noteSpotifyRateLimit(r);
          break;
        }
        if (!r.ok) continue;
        const d = await r.json();
        for (const trRaw of (d?.tracks || [])) {
          if (trRaw && trRaw.id) normalizeTrackData(trRaw);
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
  }

  function getPlaylistMissingCount(pl) {
    if (!pl || !pl.isSpotify) return 0;
    const ids = pl.ids || [];
    const expected = Math.max(pl.count || 0, ids.length);
    if (!ids.length) return expected || 1;
    let resolved = 0;
    for (const id of ids) {
      if (getTrack(id)) resolved++;
    }
    if (!pl._tracksLoaded && !pl._fetchAttempted) return Math.max(1, expected - resolved);
    return Math.max(0, expected - resolved);
  }

  function ensurePlaylistFullTracksLoaded(pl, onDone) {
    if (!pl || !pl.isSpotify || pl._tracksLoading) return false;
    if (pl._tracksLoaded && getPlaylistMissingCount(pl) === 0) return false;
    if (pl._fetchAttempted && !pl._forceRefetch) return false;
    pl._tracksLoading = true;
    pl._forceRefetch = false;
    fetchSpotifyPlaylistTracks(pl)
      .catch(() => { })
      .finally(() => {
        pl._tracksLoading = false;
        pl._fetchAttempted = true;
        if (typeof onDone === 'function') onDone();
      });
    return true;
  }

  async function fetchSpotifyPlaylistTracks(pl, opts = {}) {
    if (!pl || !pl.isSpotify) return [];
    const token = await ensureToken();
    if (!token) return pl.ids || [];

    const collectedIds = [];
    const seenIds = new Set();
    let totalCount = Number(pl.count || 0);

    const applyPlaylistV2Meta = (pv2) => {
      if (!pv2) return 0;
      if (pv2.name) pl.name = stripHtmlTags(pv2.name) || pv2.name;
      if (typeof pv2.description === 'string') pl.description = stripHtmlTags(pv2.description);
      if (pv2.ownerV2?.data?.name) pl.owner = pv2.ownerV2.data.name;
      const sharpCover = pickBestImage(pv2.images?.items?.[0]?.sources || []);
      if (sharpCover && !pl.customCover) pl.cover = sharpCover;
      const tc = Number(pv2.content?.totalCount || 0);
      if (tc > totalCount) totalCount = tc;
      if (!pl._uidByTrackId) pl._uidByTrackId = {};
      const items = pv2.content?.items || [];
      let added = 0;
      for (const it of items) {
        const tr = normalizeTrackData(it.itemV2?.data || it.itemV2 || it.item?.data);
        if (tr) {
          if (it.uid && !pl._uidByTrackId[tr.id]) pl._uidByTrackId[tr.id] = it.uid;
          if (!seenIds.has(tr.id)) {
            seenIds.add(tr.id);
            collectedIds.push(tr.id);
            added++;
          }
        }
      }
      return items.length || added;
    };

    // 1. Paginate Pathfinder fetchPlaylist / queryPlaylist (100 items per page, up to 2000 tracks)
    let gqlFailedOnPage0 = false;
    for (let offset = 0; offset < 2000; offset += 100) {
      let pageItems = 0;
      try {
        const gql = await pathfinderQuery(
          'fetchPlaylist',
          '21ea11a6ac75a5f3e01fd365d29c18e0a4a8b7dc09f89bbb5d73910190c6acaf',
          {
            uri: pl.uri || `spotify:playlist:${pl.id}`,
            offset,
            limit: 100,
            enableWatchFeedEntrypoint: false,
            includeEpisodeContentRatingsV2: true,
          }
        );
        if (gql?.data?.playlistV2) {
          pageItems = applyPlaylistV2Meta(gql.data.playlistV2);
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

      if (!pageItems) {
        try {
          const gql2 = await pathfinderQuery(
            'queryPlaylist',
            'c685ca91fb0019c87ff1225f84e1d85b26cd631fa6187f3f0900da182cb0953d',
            { uri: pl.uri || `spotify:playlist:${pl.id}`, limit: 100, offset, includeItemV3: false }
          );
          if (gql2?.data?.playlistV2) {
            pageItems = applyPlaylistV2Meta(gql2.data.playlistV2);
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }

      if (!pageItems) {
        if (offset === 0) gqlFailedOnPage0 = true;
        break;
      }
      if (offset === 0 && collectedIds.length) {
        pl.ids = [...collectedIds];
        pl.count = Math.max(totalCount, collectedIds.length);
      }
      if (totalCount > 0 && collectedIds.length >= totalCount) break;
      if (pageItems < 100) break;
    }

    // 2. REST API /v1/playlists/{id}/tracks pagination (handles full >100 playlists reliably or finishes missing pages)
    if (Date.now() >= spRateLimitUntil && (gqlFailedOnPage0 || !collectedIds.length || (totalCount > 0 && collectedIds.length < totalCount))) {
      let restOffset = collectedIds.length;
      for (let page = 0; page < 20; page++) {
        try {
          const r = await pageFetch(
            `https://api.spotify.com/v1/playlists/${encodeURIComponent(pl.id)}/tracks?limit=100&offset=${restOffset}`,
            { headers: spHeaders(false) }
          );
          if (r.status === 429) {
            noteSpotifyRateLimit(r);
            break;
          }
          if (!r.ok) break;
          const d = await r.json();
          const items = d?.items || [];
          if (Number(d?.total || 0) > totalCount) totalCount = Number(d.total);
          for (const it of items) {
            const rawTr = it?.track || it;
            const tr = rawTr ? normalizeTrackData(rawTr) : null;
            if (tr && !seenIds.has(tr.id)) {
              seenIds.add(tr.id);
              collectedIds.push(tr.id);
            }
          }
          if (!d?.next || !items.length || (totalCount > 0 && collectedIds.length >= totalCount)) break;
          restOffset += items.length;
        } catch {
          break;
        }
      }
    }

    // 3. Fallback: spclient playlist endpoint + REST batch /v1/tracks metadata hydration
    if (!collectedIds.length) {
      try {
        const r = await pageFetch(
          `https://spclient.wg.spotify.com/playlist/v2/playlist/${encodeURIComponent(pl.id)}?decorate=revision,length,attributes,owner`,
          { headers: spHeaders(false) }
        );
        if (r.ok) {
          const d = await r.json();
          if (d?.attributes?.name && (!pl.name || pl.name === 'Playlist')) pl.name = d.attributes.name;
          if (Number(d?.length || 0) > totalCount) totalCount = Number(d.length);
          const rawItems = d?.contents?.items || [];
          for (const it of rawItems) {
            const uri = it.uri || '';
            if (!uri.includes(':track:')) continue;
            const id = uri.split(':').pop();
            if (id && !seenIds.has(id)) {
              seenIds.add(id);
              collectedIds.push(id);
              if (!getTrack(id)) {
                upsertTrack({
                  id,
                  uri,
                  title: it.attributes?.name || `Track ${id.slice(0, 6)}`,
                  artist: 'Spotify',
                  cover: '',
                  dur: 0,
                  source: 'spotify',
                });
              }
            }
          }
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }

    // 4. Hydrate any existing cached IDs whose track metadata wasn't in S.trackMap (e.g., cacheLimit truncation)
    const hidCap = opts.silent ? 100 : 400;
    if (!collectedIds.length && Array.isArray(pl.ids) && pl.ids.length) {
      await hydrateMissingTracksByIds(pl.ids, token, hidCap);
    } else if (collectedIds.length) {
      pl.ids = collectedIds;
      pl.count = Math.max(totalCount, collectedIds.length);
      await hydrateMissingTracksByIds(pl.ids, token, hidCap);
    }

    if ((pl.ids || []).length || totalCount === 0) {
      pl.loaded = true;
      pl._tracksLoaded = true;
      pl._sessionRefreshed = true;
      pl._fetchedTs = Date.now();
    }
    const sumDur = (pl.ids || []).reduce((acc, id) => acc + (Number(getTrack(id)?.dur) || 0), 0);
    if (sumDur > 0 || (pl.ids || []).length === 0) pl.totalDur = sumDur;
    saveSpotifyCache();
    if (!opts.silent) {
      renderHomeAndLibIfVisible();
      if (S.open === pl.id) renderLibViewOrCurrent();
    } else if (S.open === pl.id) {
      renderLibViewOrCurrent();
    }
    if (PR.peekWeb && SPN.view === 'playlist' && SPN.openPlId === pl.id && typeof renderNormalShellPlaylist === 'function') {
      renderNormalShellPlaylist();
    }
    return pl.ids || [];
  }

  async function createSpotifyPlaylist(name) {
    const token = await ensureToken();
    const username = await resolveUsername();
    if (!token || AUTH.isAnonymous === true) return null;
    try {
      // Primary: React RootlistAPI.createPlaylist (same mechanism as MyspotiPlaylists.create)
      const rootRes = await callSpotifyService('RootlistAPI', 'createPlaylist', name, { before: 'start' });
      const rootUri = (typeof rootRes === 'string' ? rootRes : rootRes?.uri) || '';
      if (rootUri && rootUri.startsWith('spotify:playlist:')) {
        const id = rootUri.split(':').pop();
        return { id, uri: rootUri, name, owner: username || 'You', cover: '', count: 0, editable: true, isSpotify: true, ids: [], loaded: true };
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    try {
      const r = await pageFetch('https://spclient.wg.spotify.com/playlist/v2/playlist', {
        method: 'POST',
        headers: spHeaders(true),
        body: JSON.stringify({
          ops: [{
            kind: 'UPDATE_LIST_ATTRIBUTES',
            updateListAttributes: {
              newAttributes: { values: { name, formatAttributes: [], pictureSize: [] }, noValue: [] },
            },
          }],
          info: { source: { client: 'WEBPLAYER' } },
        }),
      });
      if (!r.ok) return null;
      const created = await r.json();
      const uri = created && created.uri;
      if (!uri) return null;
      if (username) {
        await pageFetch(`https://spclient.wg.spotify.com/playlist/v2/user/${encodeURIComponent(username)}/rootlist/changes`, {
          method: 'POST',
          headers: spHeaders(true),
          body: JSON.stringify({
            deltas: [{
              ops: [{ kind: 'ADD', add: { fromIndex: 0, items: [{ uri, attributes: { formatAttributes: [] } }] } }],
              info: { source: { client: 'WEBPLAYER' } },
            }],
          }),
        }).catch(() => { });
      }
      const id = uri.split(':').pop();
      return { id, uri, name, owner: username || 'You', cover: '', count: 0, editable: true, isSpotify: true, ids: [], loaded: true };
    } catch {
      return null;
    }
  }

  async function mutateSpotifyPlaylistTracks(playlistId, kind, trackUris, extra = {}) {
    const token = await ensureToken();
    if (!token || AUTH.isAnonymous === true) return false;
    if (kind !== 'MOV' && !(trackUris && trackUris.length)) return false;
    const plUri = `spotify:playlist:${playlistId}`;
    const plObj = findPlaylist(playlistId);
    try {
      if (kind === 'ADD') {
        const g = await pathfinderQuery('addToPlaylist', GQL_OPS.addToPlaylist, {
          playlistItemUris: trackUris,
          playlistUri: plUri,
          newPosition: { moveType: 'BOTTOM_OF_PLAYLIST', fromUid: null },
        });
        if (g && g.data) return true;
      } else if (kind === 'REM') {
        const map = plObj?._uidByTrackId || {};
        const uids = [];
        for (const u of trackUris) {
          const tid = String(u).split(':').pop();
          if (map[tid]) uids.push(map[tid]);
        }
        if (uids.length) {
          const g = await pathfinderQuery('removeFromPlaylist', GQL_OPS.removeFromPlaylist, {
            playlistUri: plUri,
            uids,
          });
          if (g && g.data) return true;
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    let op;
    if (kind === 'ADD') {
      op = { kind: 'ADD', add: { fromIndex: 0, items: trackUris.map((u) => ({ uri: u, attributes: { formatAttributes: [] } })) } };
    } else if (kind === 'MOV') {
      op = {
        kind: 'MOV',
        mov: {
          fromIndex: Math.max(0, Number(extra.fromIndex) || 0),
          length: Math.max(1, Number(extra.length) || 1),
          toIndex: Math.max(0, Number(extra.toIndex) || 0),
        },
      };
    } else {
      op = { kind: 'REM', rem: { itemsAsKey: true, items: trackUris.map((u) => ({ uri: u })) } };
    }
    try {
      const r = await pageFetch(
        `https://spclient.wg.spotify.com/playlist/v2/playlist/${encodeURIComponent(playlistId)}/changes`,
        {
          method: 'POST',
          headers: spHeaders(true),
          body: JSON.stringify({
            deltas: [{ ops: [op], info: { source: { client: 'WEBPLAYER' } } }],
            wantResultingRevisions: false,
            wantSyncResult: false,
            nonces: [],
          }),
        }
      );
      return r.ok;
    } catch {
      return false;
    }
  }

  function fmtPlaylistDuration(totalSec) {
    const s = Math.max(0, Math.round(totalSec || 0));
    if (!s) return '0m';
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${Math.max(1, mins)}m`;
  }

  function computePlaylistStats(ids, countOverride) {
    const tracks = (ids || []).map((id) => getTrack(id)).filter(Boolean);
    const count = Math.max(tracks.length, countOverride || 0);
    let knownDur = 0;
    let knownCount = 0;
    for (const tr of tracks) {
      if (tr.dur > 0) {
        knownDur += tr.dur;
        knownCount++;
      }
    }
    const avg = knownCount > 0 ? knownDur / knownCount : 210;
    const totalSec = knownDur + Math.max(0, count - knownCount) * avg;
    return {
      count,
      totalSec,
      durationText: fmtPlaylistDuration(totalSec),
    };
  }

  function makePlaylistCollageEl(pl, tracks, cls = 'ch-pl-cover') {
    const box = el('div', { className: cls });
    // Always preserve uploaded / official playlist cover art instead of flashing or switching to 4 track covers
    if (pl && pl.cover) {
      const fallbackImg = (tracks || []).find((t) => t?.cover)?.cover || '';
      const img = el('img', { src: pl.cover, alt: pl.name || 'Playlist' });
      img.addEventListener('error', () => {
        img.remove();
        if (fallbackImg && !pl.customCover) {
          box.appendChild(el('img', { src: fallbackImg, alt: pl.name || 'Playlist' }));
        } else {
          box.appendChild(makeCv({ title: pl.name || 'Playlist', artist: pl.owner || '' }, 'ch-pl-fallback'));
        }
      });
      box.appendChild(img);
      return box;
    }
    const uniqueCovers = [];
    for (const tr of (tracks || [])) {
      if (tr?.cover && !uniqueCovers.includes(tr.cover)) uniqueCovers.push(tr.cover);
      if (uniqueCovers.length >= 4) break;
    }
    if (uniqueCovers.length >= 4) {
      const grid = el('div', { className: 'ch-pl-grid' });
      uniqueCovers.slice(0, 4).forEach((src) => {
        grid.appendChild(el('img', { src, alt: '' }));
      });
      box.appendChild(grid);
      return box;
    }
    if (uniqueCovers[0]) {
      box.appendChild(el('img', { src: uniqueCovers[0], alt: pl?.name || 'Playlist' }));
      return box;
    }
    box.appendChild(makeCv({ title: pl?.name || 'Playlist', artist: pl?.owner || '' }, 'ch-pl-fallback'));
    return box;
  }

  async function updateSpotifyPlaylistDetails(pl, { name, description, isPublic, customImageDataUrl } = {}) {
    if (!pl) return false;
    if (typeof name === 'string' && name.trim()) pl.name = name.trim();
    if (typeof description === 'string') pl.description = description.trim();
    if (typeof isPublic === 'boolean') {
      pl.isPublic = isPublic;
      PR.privatePlIds = (PR.privatePlIds || []).filter((x) => x !== pl.id);
      if (!isPublic) PR.privatePlIds.push(pl.id);
      savePR();
    }
    if (customImageDataUrl) {
      pl.cover = customImageDataUrl;
      pl.customCover = true;
    }
    if (pl.isSpotify) {
      const token = await ensureToken();
      if (token && AUTH.isAnonymous !== true) {
        try {
          const plUri = pl.uri || `spotify:playlist:${pl.id}`;
          const detailsPatch = {};
          if (typeof name === 'string' && name.trim()) detailsPatch.name = name.trim();
          if (typeof description === 'string') detailsPatch.description = description.trim();
          if (Object.keys(detailsPatch).length) {
            await callSpotifyService('PlaylistAPI', 'updateDetails', plUri, detailsPatch).catch(() => null);
          }
          if (typeof isPublic === 'boolean') {
            await callSpotifyService('PlaylistPermissionsAPI', 'setBasePermission', plUri, isPublic ? 'VIEWER' : 'BLOCKED').catch(() => null);
          }
          if (customImageDataUrl && customImageDataUrl.startsWith('data:image/')) {
            try {
              const b64 = customImageDataUrl.split(',')[1] || '';
              if (b64) {
                const bin = atob(b64);
                const bytes = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                const plApi = getSpotifyService('PlaylistAPI');
                if (plApi && typeof plApi.uploadImage === 'function') {
                  const imgTok = await plApi.uploadImage(new Blob([bytes], { type: 'image/jpeg' }));
                  if (imgTok) await plApi.updateDetails(plUri, { imageUploadToken: imgTok });
                } else {
                  await pageFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(pl.id)}/images`, {
                    method: 'PUT',
                    headers: { ...spHeaders(false), 'Content-Type': 'image/jpeg' },
                    body: b64,
                  }).catch(() => { });
                }
              }
            } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
          }
          const body = {};
          if (typeof name === 'string' && name.trim()) body.name = name.trim();
          if (typeof description === 'string') body.description = description.trim();
          if (typeof isPublic === 'boolean') body.public = isPublic;
          if (Object.keys(body).length) {
            await pageFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(pl.id)}`, {
              method: 'PUT',
              headers: spHeaders(true),
              body: JSON.stringify(body),
            }).catch(() => { });
          }
          if (body.name || typeof body.description === 'string') {
            const attrVals = {};
            if (body.name) attrVals.name = body.name;
            if (typeof body.description === 'string') attrVals.description = body.description;
            await pageFetch(`https://spclient.wg.spotify.com/playlist/v2/playlist/${encodeURIComponent(pl.id)}/changes`, {
              method: 'POST',
              headers: spHeaders(true),
              body: JSON.stringify({
                deltas: [{
                  ops: [{
                    kind: 'UPDATE_LIST_ATTRIBUTES',
                    updateListAttributes: { newAttributes: { values: attrVals, noValue: [] } },
                  }],
                  info: { source: { client: 'WEBPLAYER' } },
                }],
              }),
            }).catch(() => { });
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }
      saveSpotifyCache();
    } else {
      saveLocalMeta();
    }
    return true;
  }

  function normalizeArtistKey(name) {
    return String(name || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function artistNamesMatch(a, b) {
    const ka = normalizeArtistKey(a);
    const kb = normalizeArtistKey(b);
    return Boolean(ka && kb && ka === kb);
  }

  function trackMatchesArtistName(track, artistName) {
    const targetKey = normalizeArtistKey(artistName);
    if (!targetKey || !track) return false;
    const parts = String(track.artist || '').split(',').map((s) => normalizeArtistKey(s)).filter(Boolean);
    return parts.includes(targetKey);
  }

  const artistInfoCache = new Map();
  async function fetchArtistDetails(track) {
    if (!track) return null;
    const primaryArtist = String(track.artist || '').split(',')[0].trim();
    if (isInvalidArtistName(primaryArtist)) return null;
    const cacheKey = normalizeArtistKey(primaryArtist) || primaryArtist.toLowerCase();
    if (!cacheKey) return null;
    const cached = artistInfoCache.get(cacheKey);
    if (
      cached &&
      !cached.unverified &&
      !cached.imageIsFallback &&
      Array.isArray(cached.singles) &&
      (cached.topTracks?.length || cached.albums?.length || cached.singles?.length)
    ) {
      return cached;
    }

    let artistUri = '';
    if (track.artistUri && (!track.title || artistNamesMatch(track.verifiedArtistName || primaryArtist, primaryArtist))) {
      const lead = String(track.leadArtist || track.artist || '').split(',')[0].trim();
      if (!lead || artistNamesMatch(lead, primaryArtist)) {
        artistUri = track.artistUri;
      }
    }
    const token = await ensureToken();
    const marketCc = (AUTH.country || 'US').toUpperCase();

    try {
      // 1. Resolve exact artistUri from Spotify Track API (matching artist name strictly)
      if (!artistUri && token && track.id && /^[A-Za-z0-9]{22}$/.test(track.id)) {
        const tr = await pageFetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(track.id)}`, {
          headers: spHeaders(false),
        });
        if (tr.ok) {
          const td = await tr.json();
          if (td?.preview_url && !track.previewUrl) track.previewUrl = td.preview_url;
          const matchedArtist = (td?.artists || []).find((a) => artistNamesMatch(a?.name, primaryArtist));
          if (matchedArtist?.id) artistUri = `spotify:artist:${matchedArtist.id}`;
        }
      }

      // 2. Exact-match search for artist by name (reject fuzzy non-matching hits)
      let searchMatchedImg = '';
      let searchMatchedFollowers = 0;
      let searchMatchedGenres = [];
      if (!artistUri && token) {
        const sr = await pageFetch(
          `https://api.spotify.com/v1/search?q=${encodeURIComponent(primaryArtist)}&type=artist&limit=8&market=${encodeURIComponent(marketCc)}`,
          { headers: spHeaders(false) }
        );
        if (sr.ok) {
          const sd = await sr.json();
          const aMatch = (sd?.artists?.items || []).find((a) => artistNamesMatch(a?.name, primaryArtist));
          if (aMatch?.id) {
            artistUri = `spotify:artist:${aMatch.id}`;
            searchMatchedImg = pickBestImage(aMatch.images);
            searchMatchedFollowers = Number(aMatch.followers?.total || 0);
            searchMatchedGenres = Array.isArray(aMatch.genres) ? aMatch.genres : [];
          }
        }
      }

      const validateAndBuildInfo = (resolvedName, uri, id, bio, monthlyListeners, image, extra = {}) => {
        if (!artistNamesMatch(resolvedName, primaryArtist)) return null;
        const realImg = String(image || searchMatchedImg || '').trim();
        return {
          uri,
          id,
          name: resolvedName || primaryArtist,
          bio: String(bio || '').trim(),
          monthlyListeners: Number(monthlyListeners || 0),
          verified: extra.verified !== false,
          image: realImg,
          imageIsFallback: !realImg,
          topTracks: Array.isArray(extra.topTracks) ? extra.topTracks : [],
          albums: Array.isArray(extra.albums) ? extra.albums : [],
          singles: Array.isArray(extra.singles) ? extra.singles : [],
          relatedArtists: Array.isArray(extra.relatedArtists) ? extra.relatedArtists : [],
        };
      };

      if (artistUri) {
        const aid = artistUri.split(':').pop();
        let gqlInfo = null;
        try {
          const gql = await pathfinderQuery(
            'queryArtistOverview',
            GQL_OPS.queryArtistOverview,
            { uri: artistUri, locale: '', preReleaseV2: false }
          ).catch(() => null);
          const au = gql?.data?.artistUnion;
          if (au && au.profile) {
            const avatarImg = pickBestImage(au.visuals?.avatarImage?.sources)
              || pickBestImage(au.headerImage?.data?.sources)
              || pickBestImage(au.headerImage?.data?.image?.sources)
              || pickBestImage(au.visuals?.headerImage?.sources)
              || pickBestImage(au.visuals?.gallery?.items?.[0]?.sources)
              || '';
            const cleanBio = (au.profile.biography?.text || '').replace(/<[^>]+>/g, '').trim();
            const gTopTracks = (au.discography?.topTracks?.items || [])
              .map((it) => normalizeTrackData(it?.track || it, avatarImg))
              .filter(Boolean);
            const mapGqlRelease = (al, fallbackType = 'album') => al?.name ? ({
              id: (al.uri || '').split(':').pop() || ('alb_' + hue(al.name)),
              uri: al.uri || '',
              name: al.name,
              artist: au.profile.name || primaryArtist,
              image: pickBestImage(al.coverArt?.sources),
              releaseDate: al.date?.isoString || (al.date?.year ? String(al.date.year) : ''),
              totalTracks: Number(al.tracksV2?.totalCount || al.tracks?.totalCount || 0),
              releaseType: String(al.type || fallbackType || 'album').toLowerCase(),
            }) : null;
            const dedupeReleases = (arr) => arr
              .filter(Boolean)
              .filter((a, i, list) => list.findIndex((x) => (x.uri && a.uri && x.uri === a.uri) || x.name.toLowerCase() === a.name.toLowerCase()) === i);
            const rawPopularReleases = (au.discography?.popularReleasesAlbums?.items || [])
              .flatMap((grp) => grp?.releases?.items || [grp])
              .map((al) => mapGqlRelease(al, String(al?.type || '').toLowerCase()))
              .filter(Boolean);
            const rawAlbumItems = (au.discography?.albums?.items || [])
              .flatMap((grp) => grp?.releases?.items || [grp])
              .map((al) => mapGqlRelease(al, 'album'))
              .filter(Boolean);
            const rawSingleItems = (au.discography?.singles?.items || [])
              .flatMap((grp) => grp?.releases?.items || [grp])
              .map((al) => mapGqlRelease(al, 'single'))
              .filter(Boolean);
            const gAlbums = dedupeReleases([
              ...rawAlbumItems,
              ...rawPopularReleases.filter((r) => !/single|ep/.test(r.releaseType) && (r.totalTracks === 0 || r.totalTracks > 6)),
            ]).slice(0, 14);
            const gSingles = dedupeReleases([
              ...rawSingleItems,
              ...rawPopularReleases.filter((r) => /single|ep/.test(r.releaseType) || (r.totalTracks > 0 && r.totalTracks <= 6)),
            ]).slice(0, 14);
            const gRelated = (au.relatedContent?.relatedArtists?.items || [])
              .map((ra) => ra?.profile?.name ? ({
                id: (ra.uri || '').split(':').pop() || ('art_' + hue(ra.profile.name)),
                uri: ra.uri || '',
                name: ra.profile.name,
                image: pickBestImage(ra.visuals?.avatarImage?.sources),
                followers: Number(ra.stats?.followers || 0),
              }) : null)
              .filter(Boolean)
              .slice(0, 10);
            const isVerifiedArt = Boolean(
              au.onPlatformReputationTrait?.verification?.isVerified ??
              (au.profile.verified !== false)
            );
            gqlInfo = validateAndBuildInfo(
              au.profile.name,
              artistUri,
              aid,
              cleanBio,
              au.stats?.monthlyListeners || searchMatchedFollowers,
              avatarImg,
              { verified: isVerifiedArt, topTracks: gTopTracks, albums: gAlbums, singles: gSingles, relatedArtists: gRelated }
            );
            if (gqlInfo && artistUri && AUTH.isAnonymous !== true) {
              try {
                const libCheck = await callSpotifyService('LibraryAPI', 'contains', artistUri);
                const followedOnServer = Array.isArray(libCheck) ? Boolean(libCheck[0]) : false;
                gqlInfo.followed = followedOnServer;
                if (followedOnServer) {
                  const fk = String(gqlInfo.name || '').split(',')[0].trim().toLowerCase();
                  if (fk && !PR.followedArtists.includes(fk)) {
                    PR.followedArtists.unshift(fk);
                    savePR();
                  }
                }
              } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
            }
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

        if (token && aid && (!gqlInfo || !gqlInfo.image || !gqlInfo.topTracks.length || !gqlInfo.albums.length || !gqlInfo.singles?.length)) {
          const [arRes, topRes, albRes, relRes] = await Promise.allSettled([
            (!gqlInfo || !gqlInfo.image) ? pageFetch(`https://api.spotify.com/v1/artists/${encodeURIComponent(aid)}`, { headers: spHeaders(false) }).then((r) => (r.ok ? r.json() : null)) : null,
            (!gqlInfo || !gqlInfo.topTracks.length) ? pageFetch(`https://api.spotify.com/v1/artists/${encodeURIComponent(aid)}/top-tracks?market=${encodeURIComponent(marketCc)}`, { headers: spHeaders(false) }).then((r) => (r.ok ? r.json() : null)) : null,
            (!gqlInfo || !gqlInfo.albums.length || !gqlInfo.singles?.length) ? pageFetch(`https://api.spotify.com/v1/artists/${encodeURIComponent(aid)}/albums?include_groups=album,single&limit=28&market=${encodeURIComponent(marketCc)}`, { headers: spHeaders(false) }).then((r) => (r.ok ? r.json() : null)) : null,
            (!gqlInfo || !gqlInfo.relatedArtists.length) ? pageFetch(`https://api.spotify.com/v1/artists/${encodeURIComponent(aid)}/related-artists`, { headers: spHeaders(false) }).then((r) => (r.ok ? r.json() : null)) : null,
          ]);
          const ad = arRes.status === 'fulfilled' ? arRes.value : null;
          if (!gqlInfo && ad && artistNamesMatch(ad.name, primaryArtist)) {
            const gBio = (ad.genres || []).length ? `${ad.name || primaryArtist} · ${ad.genres.slice(0, 3).join(', ')}` : (searchMatchedGenres.length ? `${primaryArtist} · ${searchMatchedGenres.slice(0, 3).join(', ')}` : '');
            gqlInfo = validateAndBuildInfo(ad.name, artistUri, aid, gBio, ad.followers?.total || searchMatchedFollowers, pickBestImage(ad.images));
          } else if (gqlInfo && !gqlInfo.image && ad?.images) {
            const restImg = pickBestImage(ad.images);
            if (restImg) {
              gqlInfo.image = restImg;
              gqlInfo.imageIsFallback = false;
            }
          }
          if (gqlInfo) {
            const topTracks = (topRes.status === 'fulfilled' && Array.isArray(topRes.value?.tracks))
              ? topRes.value.tracks.map((t) => normalizeTrackData(t)).filter(Boolean)
              : gqlInfo.topTracks;
            if (albRes.status === 'fulfilled' && Array.isArray(albRes.value?.items)) {
              const mapped = albRes.value.items.map((al) => ({
                id: al.id,
                uri: al.uri || `spotify:album:${al.id}`,
                name: al.name,
                artist: gqlInfo.name,
                image: pickBestImage(al.images),
                releaseDate: al.release_date || '',
                totalTracks: Number(al.total_tracks || 0),
                releaseType: String(al.album_type || al.album_group || 'album').toLowerCase(),
              }));
              const dedup = (arr) => arr.filter((a, i, list) => list.findIndex((x) => x.id === a.id || x.name.toLowerCase() === a.name.toLowerCase()) === i);
              if (!gqlInfo.albums.length) {
                gqlInfo.albums = dedup(mapped.filter((x) => x.releaseType !== 'single')).slice(0, 14);
              }
              if (!gqlInfo.singles?.length) {
                gqlInfo.singles = dedup(mapped.filter((x) => x.releaseType === 'single')).slice(0, 14);
              }
            }
            const relatedArtists = (relRes.status === 'fulfilled' && Array.isArray(relRes.value?.artists))
              ? relRes.value.artists.slice(0, 10).map((ra) => ({
                  id: ra.id,
                  uri: ra.uri || `spotify:artist:${ra.id}`,
                  name: ra.name,
                  image: pickBestImage(ra.images),
                  followers: Number(ra.followers?.total || 0),
                }))
              : gqlInfo.relatedArtists;
            gqlInfo.topTracks = topTracks;
            gqlInfo.relatedArtists = relatedArtists;
          }
        }
        if (gqlInfo && (!gqlInfo.albums.length || !gqlInfo.singles?.length || !gqlInfo.topTracks.length)) {
          try {
            const cat = await searchSpotifyCatalog(gqlInfo.name || primaryArtist);
            const matchedAlbs = Array.isArray(cat.albums)
              ? cat.albums.filter((al) =>
                  artistNamesMatch(al.artist, primaryArtist) ||
                  String(al.name || '').toLowerCase().includes(primaryArtist.toLowerCase())
                )
              : [];
            if (!gqlInfo.albums.length && matchedAlbs.length) {
              gqlInfo.albums = matchedAlbs.filter((al) => String(al.albumType || al.releaseType || '').toLowerCase() !== 'single' && (Number(al.totalTracks || 0) === 0 || Number(al.totalTracks || 0) > 6)).slice(0, 14);
            }
            if (!gqlInfo.singles?.length && matchedAlbs.length) {
              gqlInfo.singles = matchedAlbs.filter((al) => String(al.albumType || al.releaseType || '').toLowerCase() === 'single' || (Number(al.totalTracks || 0) > 0 && Number(al.totalTracks || 0) <= 6)).slice(0, 14);
            }
            if (!gqlInfo.topTracks.length && Array.isArray(cat.tracks)) {
              gqlInfo.topTracks = cat.tracks.filter((tr) => trackMatchesArtistName(tr, primaryArtist)).slice(0, 15);
            }
            if (!gqlInfo.relatedArtists.length && Array.isArray(cat.artists)) {
              gqlInfo.relatedArtists = cat.artists.filter((a) => !artistNamesMatch(a.name, primaryArtist)).slice(0, 10);
            }
            if (!gqlInfo.image) {
              const artMatch = (cat.artists || []).find((a) => artistNamesMatch(a.name, primaryArtist) && a.image);
              if (artMatch?.image) {
                gqlInfo.image = artMatch.image;
                gqlInfo.imageIsFallback = false;
              }
            }
          } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
        }
        if (gqlInfo && !gqlInfo.image && aid) {
          try {
            const oe = await pageFetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/artist/${aid}`)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            if (oe?.thumbnail_url) {
              gqlInfo.image = oe.thumbnail_url;
              gqlInfo.imageIsFallback = false;
            }
          } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
        }
        if (gqlInfo) {
          track.artistUri = artistUri;
          artistInfoCache.set(cacheKey, gqlInfo);
          return gqlInfo;
        }
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

    // Second-chance catalog lookup if artist URI couldn't be resolved via REST
    try {
      const catFallback = await searchSpotifyCatalog(primaryArtist);
      const artHit = (catFallback.artists || []).find((a) => artistNamesMatch(a.name, primaryArtist));
      const artTracks = (catFallback.tracks || []).filter((tr) => trackMatchesArtistName(tr, primaryArtist));
      const artAlbums = (catFallback.albums || []).filter((al) =>
        artistNamesMatch(al.artist, primaryArtist) ||
        String(al.name || '').toLowerCase().includes(primaryArtist.toLowerCase())
      );
      if (artHit || artTracks.length || artAlbums.length) {
        let fallbackImg = artHit?.image || '';
        const fallbackAid = artHit?.id && /^[A-Za-z0-9]{22}$/.test(artHit.id) ? artHit.id : '';
        if (!fallbackImg && fallbackAid) {
          try {
            const oe = await pageFetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/artist/${fallbackAid}`)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            if (oe?.thumbnail_url) fallbackImg = oe.thumbnail_url;
          } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
        }
        const info = {
          uri: artHit?.uri || '',
          id: artHit?.id || ('art_' + hue(primaryArtist)),
          name: artHit?.name || primaryArtist,
          bio: `${artHit?.name || primaryArtist} · Verified Spotify Artist`,
          monthlyListeners: Number(artHit?.followers || 0),
          verified: true,
          image: fallbackImg || '',
          imageIsFallback: !fallbackImg,
          topTracks: artTracks.slice(0, 15),
          albums: artAlbums.filter((al) => String(al.albumType || al.releaseType || '').toLowerCase() !== 'single' && (Number(al.totalTracks || 0) === 0 || Number(al.totalTracks || 0) > 6)).slice(0, 14),
          singles: artAlbums.filter((al) => String(al.albumType || al.releaseType || '').toLowerCase() === 'single' || (Number(al.totalTracks || 0) > 0 && Number(al.totalTracks || 0) <= 6)).slice(0, 14),
          relatedArtists: (catFallback.artists || []).filter((a) => !artistNamesMatch(a.name, primaryArtist)).slice(0, 10),
        };
        artistInfoCache.set(cacheKey, info);
        return info;
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }

    const fallback = {
      uri: '',
      id: '',
      name: primaryArtist,
      bio: '',
      monthlyListeners: 0,
      verified: false,
      image: '',
      imageIsFallback: true,
      topTracks: [],
      albums: [],
      singles: [],
      relatedArtists: [],
      unverified: true,
    };
    try {
      const mCc = (AUTH.country || 'us').toLowerCase();
      const [albItRes, songItRes] = await Promise.all([
        pageFetch(`https://itunes.apple.com/search?term=${encodeURIComponent(primaryArtist)}&entity=album&limit=12&country=${mCc}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        pageFetch(`https://itunes.apple.com/search?term=${encodeURIComponent(primaryArtist)}&entity=song&limit=15&country=${mCc}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      const itAlbs = (albItRes?.results || [])
        .filter((a) => a.collectionName && artistNamesMatch(a.artistName, primaryArtist))
        .map((a) => ({
          id: 'it_alb_' + (a.collectionId || hue(a.collectionName)),
          uri: '',
          name: a.collectionName,
          artist: a.artistName || primaryArtist,
          image: String(a.artworkUrl100 || '').replace('100x100bb', '600x600bb'),
          releaseDate: String(a.releaseDate || '').slice(0, 10),
          totalTracks: Number(a.trackCount || 0),
        }));
      const itSongs = (songItRes?.results || [])
        .filter((s) => s.trackName && artistNamesMatch(s.artistName, primaryArtist))
        .map((s) => {
          const id = 'it_tr_' + (s.trackId || hue(`${s.trackName}|${s.artistName}`));
          const cov = String(s.artworkUrl100 || '').replace('100x100bb', '600x600bb');
          const trObj = {
            id,
            title: s.trackName,
            artist: s.artistName || primaryArtist,
            album: s.collectionName || 'Single',
            cover: cov,
            duration: Math.max(30, Math.round((s.trackTimeMillis || 180000) / 1000)),
            src: s.previewUrl || '',
            previewUrl: s.previewUrl || '',
            source: 'itunes',
            verified: true,
          };
          registerTrack(trObj);
          return trObj;
        });
      if (itAlbs.length || itSongs.length) {
        const itInfo = {
          uri: '',
          id: 'it_art_' + hue(primaryArtist),
          name: primaryArtist,
          bio: `${primaryArtist} · Discography`,
          monthlyListeners: 0,
          verified: true,
          image: '',
          imageIsFallback: true,
          topTracks: itSongs,
          albums: itAlbs.filter((a) => Number(a.totalTracks || 0) > 6).slice(0, 14),
          singles: itAlbs.filter((a) => Number(a.totalTracks || 0) > 0 && Number(a.totalTracks || 0) <= 6).slice(0, 14),
          relatedArtists: [],
        };
        artistInfoCache.set(cacheKey, itInfo);
        return itInfo;
      }
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    artistInfoCache.set(cacheKey, fallback);
    return fallback;
  }

  async function deleteSpotifyPlaylistFromRootlist(playlistUri) {
    if (!playlistUri) return false;
    try {
      await callSpotifyService('RootlistAPI', 'remove', [{ uri: playlistUri }]);
      return true;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    const token = await ensureToken();
    const username = await resolveUsername();
    if (!token || !username) return false;
    try {
      const r = await pageFetch(
        `https://spclient.wg.spotify.com/playlist/v2/user/${encodeURIComponent(username)}/rootlist/changes`,
        {
          method: 'POST',
          headers: spHeaders(true),
          body: JSON.stringify({
            deltas: [{
              ops: [{ kind: 'REM', rem: { itemsAsKey: true, items: [{ uri: playlistUri }] } }],
              info: { source: { client: 'WEBPLAYER' } },
            }],
          }),
        }
      );
      return r.ok;
    } catch {
      return false;
    }
  }
  async function setSpotifyTrackLiked(trackUri, shouldLike) {
    if (!trackUri || AUTH.isAnonymous === true) return false;
    try {
      await callSpotifyService('LibraryAPI', shouldLike ? 'add' : 'remove', { uris: [trackUri] });
      return true;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    const token = await ensureToken();
    if (!token) return false;
    try {
      const res = await pathfinderQuery(
        shouldLike ? 'addToLibrary' : 'removeFromLibrary',
        GQL_OPS.addToLibrary,
        { uris: [trackUri] }
      );
      if (res) return true;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    return false;
  }

  const SEARCH_HISTORY_KEY = 'mp_search_history_v1';

  function getSearchHistory() {
    try {
      const raw = pageWin.localStorage.getItem(SEARCH_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()) : [];
    } catch {
      return [];
    }
  }

  function saveSearchHistory(list) {
    try {
      pageWin.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify((list || []).slice(0, 12)));
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
  }

  function addSearchHistory(queryText) {
    const q = String(queryText || '').trim();
    if (q.length < 2) return;
    const prev = getSearchHistory().filter((s) => s.toLowerCase() !== q.toLowerCase());
    prev.unshift(q);
    saveSearchHistory(prev.slice(0, 12));
  }

  function removeSearchHistory(queryText) {
    const low = String(queryText || '').trim().toLowerCase();
    saveSearchHistory(getSearchHistory().filter((s) => s.toLowerCase() !== low));
  }

  function clearSearchHistory() {
    saveSearchHistory([]);
  }

  async function searchSpotifyTracks(queryText) {
    const q = queryText.trim();
    if (!q) return [];
    const results = [];
    const seenIds = new Set();
    const pushTrack = (tr) => {
      if (!tr || !tr.id || seenIds.has(tr.id)) return;
      seenIds.add(tr.id);
      results.push(tr);
    };

    const token = await ensureToken();
    if (token && AUTH.isAnonymous !== true) {
      try {
        const gql = await pathfinderQuery(
          'searchTracks',
          GQL_OPS.searchTracks,
          {
            searchTerm: q,
            offset: 0,
            limit: 20,
            numberOfTopResults: 20,
            includeAudiobooks: true,
            includeAuthors: true,
            includePreReleases: false,
            includeAlbumPreReleases: false,
            includeEpisodeContentRatingsV2: true,
          }
        );
        const items = gql?.data?.searchV2?.tracksV2?.items || [];
        if (items.length) {
          for (const it of items) pushTrack(normalizeTrackData(it.item?.data || it));
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      if (!results.length) {
        try {
          const r = await pageFetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=15`, {
            headers: spHeaders(false),
          });
          if (r.ok) {
            const d = await r.json();
            for (const it of (d?.tracks?.items || [])) pushTrack(normalizeTrackData(it));
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }
    }
    return results;
  }

  async function searchSpotifyCatalog(queryText) {
    const q = String(queryText || '').trim();
    const out = { tracks: [], artists: [], albums: [], playlists: [], users: [] };
    if (!q) return out;
    const token = await ensureToken();
    const canSpotify = Boolean(token && AUTH.isAnonymous !== true);

    const extractArtistNode = (raw) => {
      const a = raw?.data || raw?.item?.data || raw;
      const uri = a?.uri || '';
      const id = uri.split(':').pop() || a?.id || '';
      const name = a?.profile?.name || a?.name || '';
      if (!name) return null;
      return {
        id: id || ('art_' + hue(name)),
        uri: uri || (id ? `spotify:artist:${id}` : ''),
        name,
        image: pickBestImage(a?.visuals?.avatarImage?.sources || a?.images),
        followers: Number(a?.stats?.followers || a?.followers?.total || 0),
        genres: Array.isArray(a?.genres) ? a.genres.slice(0, 3) : [],
      };
    };

    const extractAlbumNode = (raw) => {
      const al = raw?.data || raw?.item?.data || raw;
      const uri = al?.uri || '';
      const id = uri.split(':').pop() || al?.id || '';
      const name = al?.name || '';
      if (!name) return null;
      const artList = al?.artists?.items || al?.artists || [];
      const artName = Array.isArray(artList)
        ? artList.map((x) => x?.profile?.name || x?.name).filter(Boolean).join(', ')
        : '';
      const yr = al?.date?.year ? String(al.date.year) : (al?.release_date || '');
      return {
        id: id || ('alb_' + hue(name)),
        uri: uri || (id ? `spotify:album:${id}` : ''),
        name,
        artist: artName || 'Artist',
        image: pickBestImage(al?.coverArt?.sources || al?.images),
        releaseDate: yr,
        totalTracks: Number(al?.totalTracks || al?.total_tracks || 0),
      };
    };

    const extractPlaylistNode = (raw) => {
      const p = raw?.data || raw?.item?.data || raw;
      const uri = p?.uri || '';
      const id = uri.split(':').pop() || p?.id || '';
      const name = p?.name || '';
      if (!name) return null;
      const owner = p?.ownerV2?.data?.name || p?.ownerV2?.data?.username || p?.owner?.display_name || 'Spotify';
      const ownerUri = p?.ownerV2?.data?.uri || '';
      const ownerId = p?.ownerV2?.data?.username || p?.owner?.id || (ownerUri ? ownerUri.split(':').pop() : '');
      const imgSources = p?.images?.items?.[0]?.sources || p?.images?.sources || p?.images;
      return {
        id: id || ('pl_' + hue(name)),
        uri: uri || (id ? `spotify:playlist:${id}` : ''),
        name,
        owner,
        ownerId,
        image: pickBestImage(imgSources),
        count: Number(p?.tracks?.total || 0),
      };
    };

    const extractUserNode = (raw) => {
      const u = raw?.data || raw?.item?.data || raw;
      const uri = u?.uri || '';
      const id = u?.username || (uri.includes(':user:') ? uri.split(':').pop() : '') || u?.id || '';
      const name = u?.displayName || u?.profile?.name || u?.name || id;
      if (!id && !name) return null;
      return {
        id,
        uri: uri || (id ? `spotify:user:${id}` : ''),
        name,
        displayName: name,
        image: pickBestImage(u?.avatar?.sources || u?.image?.sources || u?.images || []),
        type: 'user',
      };
    };

    if (canSpotify) {
      if (!out.tracks.length && !out.artists.length) {
        try {
          const desktopVars = {
            searchTerm: q,
            offset: 0,
            limit: 12,
            numberOfTopResults: 5,
            includeAudiobooks: false,
            includeArtistHasConcertsField: false,
            includePreReleases: true,
            includeLocalConcertsField: false,
            includeEpisodeContentRatingsV2: false,
            includeAuthors: false,
            includeAlbumPreReleases: false,
          };
          const gql = await pathfinderQuery(
            'searchDesktop',
            'eef7cc54888d91bdd6802623477873caa3948ae173a0c34fd86827b267e94c03',
            desktopVars
          );
          const sv2 = gql?.data?.searchV2;
          if (sv2) {
            out.tracks = (sv2.tracksV2?.items || []).map((it) => normalizeTrackData(it?.item?.data || it)).filter(Boolean);
            out.artists = (sv2.artists?.items || []).map(extractArtistNode).filter(Boolean);
            out.albums = (sv2.albumsV2?.items || []).map(extractAlbumNode).filter(Boolean);
            out.playlists = (sv2.playlists?.items || []).map(extractPlaylistNode).filter(Boolean);
            out.users = (sv2.users?.items || []).map(extractUserNode).filter(Boolean);
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }

      if (!out.tracks.length || !out.artists.length || !out.albums.length || !out.playlists.length) {
        const baseVars = { searchTerm: q, offset: 0, limit: 12, numberOfTopResults: 5, includePreReleases: false, includeAlbumPreReleases: false };
        await Promise.allSettled([
          !out.tracks.length ? searchSpotifyTracks(q).then((r) => { out.tracks = r || []; }) : null,
          !out.artists.length ? pathfinderQuery('searchArtists', '7bf95d754fdbe32c8b161fbbe54d1ae50974900df4dce4c8f1afcbcad153224d', baseVars).then((g) => {
            out.artists = (g?.data?.searchV2?.artists?.items || []).map(extractArtistNode).filter(Boolean);
          }) : null,
          !out.albums.length ? pathfinderQuery('searchAlbums', '202cb3305e31e5a0767ba7925f28bd728cf8f8b0217e6da43909056071cd70e9', baseVars).then((g) => {
            out.albums = (g?.data?.searchV2?.albumsV2?.items || []).map(extractAlbumNode).filter(Boolean);
          }) : null,
          !out.playlists.length ? pathfinderQuery('searchPlaylists', 'd520014e748f9ea44f7707d8df1819867ac1205e8b7f3e28f22fe5fc858921b1', baseVars).then((g) => {
            out.playlists = (g?.data?.searchV2?.playlists?.items || []).map(extractPlaylistNode).filter(Boolean);
          }) : null,
        ]);
      }
    }

    // Fallback synthesis from resolved tracks & library playlists if any GraphQL sub-field came back empty
    if (!out.artists.length && out.tracks.length) {
      const seenA = new Set();
      for (const tr of out.tracks) {
        const nm = String(tr.artist || '').split(',')[0].trim();
        if (!nm || isInvalidArtistName(nm) || seenA.has(nm.toLowerCase())) continue;
        seenA.add(nm.toLowerCase());
        out.artists.push({ id: tr.artistUri?.split(':').pop() || ('art_' + hue(nm)), uri: tr.artistUri || '', name: nm, image: tr.cover || '', followers: 0, genres: [] });
      }
    }
    if (!out.albums.length && out.tracks.length) {
      const seenAl = new Set();
      for (const tr of out.tracks) {
        const alName = String(tr.album || '').trim();
        if (!alName || seenAl.has(alName.toLowerCase())) continue;
        seenAl.add(alName.toLowerCase());
        out.albums.push({ id: 'alb_' + hue(alName), uri: '', name: alName, artist: tr.artist || 'Artist', image: tr.cover || '', releaseDate: '', totalTracks: 0 });
      }
    }
    if (!out.playlists.length) {
      const ql = q.toLowerCase();
      for (const p of (S.spPl || [])) {
        if ((p.name || '').toLowerCase().includes(ql)) {
          out.playlists.push({ id: p.id, uri: p.uri, name: p.name, owner: p.owner || 'You', image: p.cover || '', count: p.count || (p.ids?.length || 0) });
        }
      }
    }
    return out;
  }

  async function fetchAlbumTracks(album) {
    if (!album) return [];
    const token = await ensureToken();
    if (!token) return [];
    const albumUri = album.uri || (album.id && !album.id.startsWith('alb_') ? `spotify:album:${album.id}` : '');
    if (albumUri) {
      try {
        const gql = await pathfinderQuery(
          'getAlbum',
          GQL_OPS.getAlbum,
          { uri: albumUri, locale: '', offset: 0, limit: 50 }
        );
        const rawItems = gql?.data?.albumUnion?.tracksV2?.items || [];
        if (rawItems.length) {
          const alName = gql?.data?.albumUnion?.name || album.name;
          const alImg = pickBestImage(gql?.data?.albumUnion?.coverArt?.sources) || album.image;
          const tracks = [];
          for (const it of rawItems) {
            const trObj = it?.track || it;
            if (!trObj) continue;
            const merged = normalizeTrackData({
              ...trObj,
              albumOfTrack: trObj.albumOfTrack || { name: alName, coverArt: { sources: alImg ? [{ url: alImg }] : [] } },
            });
            if (merged) tracks.push(merged);
          }
          if (tracks.length) return tracks;
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    if (album.id && !album.id.startsWith('alb_')) {
      try {
        const r = await pageFetch(`https://api.spotify.com/v1/albums/${encodeURIComponent(album.id)}/tracks?limit=50`, {
          headers: spHeaders(false),
        });
        if (r.ok) {
          const d = await r.json();
          const tracks = [];
          for (const it of (d?.items || [])) {
            if (!it || !it.id) continue;
            const merged = normalizeTrackData({
              ...it,
              album: { name: album.name, images: album.image ? [{ url: album.image }] : [] },
            });
            if (merged) tracks.push(merged);
          }
          if (tracks.length) return tracks;
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    return S.tracks.filter((t) => t.album && album.name && t.album.toLowerCase() === album.name.toLowerCase());
  }

  const extPlaylistCache = new Map();
  async function fetchExternalPlaylistTracks(plItem) {
    if (!plItem) return [];
    const cacheKey = plItem.uri || plItem.id || '';
    const cached = cacheKey ? extPlaylistCache.get(cacheKey) : null;
    if (cached && cached.tracks?.length && (Date.now() - cached.ts) < 180000) {
      plItem._meta = cached.meta;
      return cached.tracks;
    }
    const token = await ensureToken();
    if (!token) return [];
    const plUri = plItem.uri || (plItem.id ? `spotify:playlist:${plItem.id}` : '');
    if (plUri) {
      try {
        const gql = await pathfinderQuery(
          'fetchPlaylist',
          '21ea11a6ac75a5f3e01fd365d29c18e0a4a8b7dc09f89bbb5d73910190c6acaf',
          { uri: plUri, offset: 0, limit: 100, enableWatchFeedEntrypoint: false }
        );
        const pv2 = gql?.data?.playlistV2;
        if (pv2) {
          const ownerUri = pv2.ownerV2?.data?.uri || '';
          plItem._meta = {
            title: pv2.name || plItem.title || plItem.name || 'Playlist',
            description: pv2.description || '',
            owner: pv2.ownerV2?.data?.name || pv2.ownerV2?.data?.username || plItem.owner || plItem.subtitle || 'Spotify',
            ownerId: pv2.ownerV2?.data?.username || (ownerUri ? ownerUri.split(':').pop() : ''),
            cover: pickBestImage(pv2.images?.items?.[0]?.sources || []) || plItem.cover || plItem.image || '',
            totalCount: Number(pv2.content?.totalCount || 0),
          };
        }
        const items = pv2?.content?.items || [];
        if (items.length) {
          const tracks = items
            .map((x) => normalizeTrackData(x?.itemV2?.data || x?.item?.data || x))
            .filter(Boolean);
          if (tracks.length) {
            if (cacheKey) extPlaylistCache.set(cacheKey, { ts: Date.now(), tracks, meta: plItem._meta || null });
            return tracks;
          }
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    if (plItem.id) {
      try {
        const r = await pageFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(plItem.id)}`, {
          headers: spHeaders(false),
        });
        if (r.ok) {
          const d = await r.json();
          plItem._meta = {
            title: d.name || plItem.title || plItem.name || 'Playlist',
            description: d.description || '',
            owner: d.owner?.display_name || d.owner?.id || plItem.owner || 'Spotify',
            ownerId: d.owner?.id || '',
            cover: pickBestImage(d.images) || plItem.cover || plItem.image || '',
            totalCount: Number(d.tracks?.total || 0),
          };
          const tracks = (d?.tracks?.items || [])
            .map((x) => normalizeTrackData(x?.track || x))
            .filter(Boolean);
          if (tracks.length) {
            if (cacheKey) extPlaylistCache.set(cacheKey, { ts: Date.now(), tracks, meta: plItem._meta || null });
            return tracks;
          }
        }
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    const localMatch = findPlaylist(plItem.id);
    return localMatch ? (localMatch.ids || []).map((id) => getTrack(id)).filter(Boolean) : [];
  }

  async function togglePlaylistInLibrary(plItem) {
    if (!plItem) return false;
    const pid = plItem.id || (plItem.uri ? String(plItem.uri).split(':').pop() : '');
    const uri = plItem.uri || (pid ? `spotify:playlist:${pid}` : '');
    if (!pid || !uri) return false;
    const existing = findPlaylist(pid);
    if (existing) {
      await deleteSpotifyPlaylistFromRootlist(uri).catch(() => false);
      try {
        await pageFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(pid)}/followers`, {
          method: 'DELETE',
          headers: spHeaders(false),
        });
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      S.spPl = S.spPl.filter((p) => p.id !== pid);
      saveSpotifyCache();
      renderHomeAndLibIfVisible();
      toast('Removed from Your Library');
      return false;
    }
    let added = false;
    try {
      await callSpotifyService('RootlistAPI', 'add', [{ uri }], { before: 'start' });
      added = true;
    } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    if (!added) {
      try {
        const r = await pageFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(pid)}/followers`, {
          method: 'PUT',
          headers: spHeaders(true),
          body: JSON.stringify({ public: false }),
        });
        if (r.ok || r.status === 200 || r.status === 204) added = true;
      } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
    }
    const tracks = await fetchExternalPlaylistTracks(plItem).catch(() => []);
    const meta = plItem._meta || {};
    const newPl = {
      id: pid,
      uri,
      name: meta.title || plItem.title || plItem.name || 'Playlist',
      description: meta.description || '',
      owner: meta.owner || plItem.owner || plItem.subtitle || 'Spotify',
      ownerId: meta.ownerId || plItem.ownerId || '',
      cover: meta.cover || plItem.cover || plItem.image || '',
      customCover: false,
      count: Math.max(meta.totalCount || 0, tracks.length),
      totalDur: tracks.reduce((acc, t) => acc + (Number(t.dur) || 0), 0),
      isPublic: true,
      editable: false,
      isSpotify: true,
      ids: tracks.map((t) => t.id),
      loaded: tracks.length > 0,
      _fetchedTs: Date.now(),
    };
    S.spPl.unshift(newPl);
    saveSpotifyCache();
    renderHomeAndLibIfVisible();
    toast(added ? 'Saved to Your Library' : 'Added to Library');
    return true;
  }

  const SPOTIFY_ACCOUNT_OVERVIEW_URL = 'https://www.spotify.com/in-en/account/overview/?utm_source=spotify&utm_medium=menu&utm_campaign=your_account';
  function openAccountOverviewPage() {
    if (pageWin.__MP_RUST_HOST__) {
      pageWin.location.href = SPOTIFY_ACCOUNT_OVERVIEW_URL;
      return;
    }
    try {
      const w = pageWin.open(SPOTIFY_ACCOUNT_OVERVIEW_URL, '_blank', 'noopener,noreferrer');
      if (!w) pageWin.location.href = SPOTIFY_ACCOUNT_OVERVIEW_URL;
    } catch {
      pageWin.location.href = SPOTIFY_ACCOUNT_OVERVIEW_URL;
    }
  }

  const userProfileCache = new Map();
  async function fetchSpotifyUserProfile(userIdOrUri, opts = {}) {
    let rawId = String(userIdOrUri || '').trim();
    if (rawId.includes(':')) rawId = rawId.split(':').pop() || '';
    const isSelf = !rawId || (AUTH.username && rawId.toLowerCase() === String(AUTH.username).toLowerCase());
    const uid = isSelf ? (AUTH.username || rawId) : rawId;
    const cacheKey = (uid || 'self').toLowerCase();
    const cached = !opts.force ? userProfileCache.get(cacheKey) : null;
    if (cached && (Date.now() - cached.ts) < 120000 && (cached.data?.followersCount > 0 || cached.data?.followersList?.length)) return cached.data;

    if (isSelf && !AUTH.username) await resolveUsername();
    const resolvedId = uid || AUTH.username || '';
    const spBase = (SP_MEDIA.spclientOrigin && SP_MEDIA.spclientOrigin.startsWith('https://'))
      ? SP_MEDIA.spclientOrigin
      : 'https://gae2-spclient.spotify.com';
    const fetchSpProfileJson = async (pathAndQuery) => {
      const candidates = [
        `${spBase}${pathAndQuery}`,
        `https://spclient.wg.spotify.com${pathAndQuery}`,
      ];
      for (const url of candidates) {
        try {
          const hdrs = spHeaders(false);
          if (typeof pageWin.__mpExtFetchJson === 'function') {
            const proxied = await pageWin.__mpExtFetchJson(url, hdrs);
            if (proxied) return proxied;
          }
          const r = await pageFetch(url, { headers: hdrs });
          if (r && r.ok) return await r.json();
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }
      return null;
    };
    const recentArtists = [];
    const seenRecentArt = new Set();
    for (const tid of (S.spRecent || []).slice(0, 24)) {
      const tr = getTrack(tid);
      if (!tr || !tr.artist) continue;
      const aName = String(tr.artist).split(',')[0].trim();
      const k = aName.toLowerCase();
      if (!aName || isInvalidArtistName(aName) || seenRecentArt.has(k)) continue;
      seenRecentArt.add(k);
      const cachedArt = artistInfoCache.get(normalizeArtistKey(aName) || k);
      recentArtists.push({
        name: aName,
        uri: tr.artistUri || cachedArt?.uri || '',
        image: cachedArt?.image || tr.cover || '',
        type: 'artist',
      });
      if (recentArtists.length >= 12) break;
    }

    const result = {
      id: resolvedId,
      uri: resolvedId ? `spotify:user:${resolvedId}` : '',
      displayName: isSelf ? (AUTH.displayName || resolvedId || 'You') : resolvedId,
      image: isSelf ? (AUTH.pfpUrl || '') : '',
      followersCount: 0,
      followingCount: 0,
      totalPublicPlaylists: 0,
      playlists: [],
      topArtists: isSelf ? getSavedTopArtists().slice(0, 12) : [],
      topTracks: [],
      recentArtists: isSelf ? recentArtists : [],
      followersList: [],
      followingList: [],
      isSelf,
    };

    const normalizeProfilePerson = (p) => {
      if (!p) return null;
      const pUri = p.uri || '';
      const pId = p.id || (pUri ? pUri.split(':').pop() : '');
      const pName = p.name || p.displayName || p.display_name || pId;
      if (!pName && !pId) return null;
      const isArtist = pUri.includes(':artist:') || p.type === 'artist';
      return {
        id: pId,
        uri: pUri || (pId ? (isArtist ? `spotify:artist:${pId}` : `spotify:user:${pId}`) : ''),
        displayName: pName,
        name: pName,
        image: upgradeSpotifyArtUrl(p.image_url || pickBestImage(p.images || p.avatar?.sources || [])),
        followersCount: Number(p.followers_count || 0),
        type: isArtist ? 'artist' : 'user',
      };
    };

    if (resolvedId) {
      // 1. Spotify desktop spclient user-profile-view API (returns exact follower/following counts, lists, public playlists)
      const tasks = [
        fetchSpProfileJson(`/user-profile-view/v3/profile/${encodeURIComponent(resolvedId)}?playlist_limit=24&artist_limit=12&market=from_token`).then((d) => {
          if (!d) return;
          if (d.name) result.displayName = d.name;
          if (d.image_url) result.image = upgradeSpotifyArtUrl(d.image_url);
          if (typeof d.followers_count === 'number') result.followersCount = d.followers_count;
          if (typeof d.following_count === 'number') result.followingCount = d.following_count;
          if (typeof d.total_public_playlists_count === 'number') result.totalPublicPlaylists = d.total_public_playlists_count;
          if (Array.isArray(d.public_playlists) && d.public_playlists.length) {
            const seenP = new Set(result.playlists.map((x) => x.id));
            for (const wp of d.public_playlists) {
              const pUri = wp.uri || '';
              const pId = wp.id || (pUri.includes(':playlist:') ? pUri.split(':').pop() : '');
              if (!pId || seenP.has(pId)) continue;
              seenP.add(pId);
              result.playlists.push({
                id: pId,
                uri: pUri || `spotify:playlist:${pId}`,
                title: wp.name || 'Playlist',
                owner: wp.owner_name || result.displayName,
                ownerId: resolvedId,
                cover: upgradeSpotifyArtUrl(wp.image_url || ''),
                count: Number(wp.followers_count || 0),
                type: 'playlist',
              });
            }
          }
          if (Array.isArray(d.recently_played_artists) && d.recently_played_artists.length) {
            const list = d.recently_played_artists.map((a) => normalizeProfilePerson({ ...a, type: 'artist' })).filter(Boolean);
            if (list.length) result.recentArtists = list;
          }
        }).catch(() => { }),

        fetchSpProfileJson(`/user-profile-view/v3/profile/${encodeURIComponent(resolvedId)}/followers?market=from_token`).then((d) => {
          if (!d) return;
          const arr = Array.isArray(d?.profiles) ? d.profiles : (Array.isArray(d) ? d : []);
          result.followersList = arr.map(normalizeProfilePerson).filter(Boolean);
          if (!result.followersCount && result.followersList.length) result.followersCount = result.followersList.length;
        }).catch(() => { }),

        fetchSpProfileJson(`/user-profile-view/v3/profile/${encodeURIComponent(resolvedId)}/following?market=from_token`).then((d) => {
          if (!d) return;
          const arr = Array.isArray(d?.profiles) ? d.profiles : (Array.isArray(d) ? d : []);
          result.followingList = arr.map(normalizeProfilePerson).filter(Boolean);
          if (!result.followingCount && result.followingList.length) result.followingCount = result.followingList.length;
        }).catch(() => { }),

        pathfinderQuery(
          'queryUser',
          '5b1399f199da0b45e368dac387ed4688e84a1c59111c835d0776e3a59d8a4395',
          { uri: `spotify:user:${resolvedId}`, playlistLimit: 24, artistLimit: 12 }
        ).then((ug) => {
          const u = ug?.data?.user;
          if (!u) return;
          if (u.displayName && !result.displayName) result.displayName = u.displayName;
          const av = pickBestImage(u.avatar?.sources || u.image?.sources);
          if (av && !result.image) result.image = av;
          if (typeof u.followersCount === 'number' && !result.followersCount) result.followersCount = u.followersCount;
          if (typeof u.followingCount === 'number' && !result.followingCount) result.followingCount = u.followingCount;
          if (!result.playlists.length) {
            for (const it of (u.publicPlaylists?.items || u.playlists?.items || [])) {
              const pd = it?.data || it;
              const pUri = pd?.uri || '';
              const pId = pd?.id || (pUri.includes(':playlist:') ? pUri.split(':').pop() : '');
              if (!pId) continue;
              result.playlists.push({
                id: pId,
                uri: pUri || `spotify:playlist:${pId}`,
                title: pd.name || 'Playlist',
                owner: result.displayName,
                ownerId: resolvedId,
                cover: pickBestImage(pd.images?.items?.[0]?.sources || pd.images?.items || pd.images || []),
                count: Number(pd.totalCount || pd.content?.totalCount || 0),
                type: 'playlist',
              });
            }
          }
          if (!result.followingList.length) {
            for (const ar of (u.followingArtists?.items || u.artists?.items || [])) {
              const ad = ar?.data || ar;
              if (ad?.name) {
                result.followingList.push({
                  id: (ad.uri || '').split(':').pop() || '',
                  uri: ad.uri || '',
                  displayName: ad.name,
                  name: ad.name,
                  image: pickBestImage(ad.visuals?.avatarImage?.sources || ad.images || []),
                  type: 'artist',
                });
              }
            }
          }
        }).catch(() => { }),

        pageFetch(`https://api.spotify.com/v1/users/${encodeURIComponent(resolvedId)}`, { headers: spHeaders(false) })
          .then(async (r) => {
            if (!r.ok) return;
            const ud = await r.json();
            if (ud.display_name && result.displayName === resolvedId) result.displayName = ud.display_name;
            const img = pickBestImage(ud.images);
            if (img && !result.image) result.image = img;
            if (typeof ud.followers?.total === 'number' && !result.followersCount) result.followersCount = ud.followers.total;
          }).catch(() => { }),
      ];

      if (isSelf) {
        tasks.push(
          pageFetch('https://api.spotify.com/v1/me/top/artists?time_range=short_term&limit=12', { headers: spHeaders(false) })
            .then(async (r) => {
              if (!r.ok) return;
              const d = await r.json();
              const list = (d?.items || []).map((a) => ({
                id: a.id || '',
                uri: a.uri || (a.id ? `spotify:artist:${a.id}` : ''),
                name: a.name || '',
                image: pickBestImage(a.images),
                type: 'artist',
              })).filter((a) => a.name);
              if (list.length) result.topArtists = list;
            }).catch(() => { }),
          pageFetch('https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=6', { headers: spHeaders(false) })
            .then(async (r) => {
              if (!r.ok) return;
              const d = await r.json();
              const tracks = (d?.items || []).map((t) => normalizeTrackData(t)).filter(Boolean);
              if (tracks.length) result.topTracks = tracks;
            }).catch(() => { })
        );
      }

      await Promise.allSettled(tasks);

      if (!result.playlists.length) {
        try {
          const pr = await pageFetch(`https://api.spotify.com/v1/users/${encodeURIComponent(resolvedId)}/playlists?limit=50`, { headers: spHeaders(false) });
          if (pr.ok) {
            const pd = await pr.json();
            for (const wp of (pd?.items || [])) {
              if (!wp?.id) continue;
              result.playlists.push({
                id: wp.id,
                uri: wp.uri || `spotify:playlist:${wp.id}`,
                title: wp.name || 'Playlist',
                owner: wp.owner?.display_name || result.displayName,
                ownerId: wp.owner?.id || resolvedId,
                cover: pickBestImage(wp.images),
                count: wp.tracks?.total || 0,
                type: 'playlist',
              });
            }
          }
        } catch (_mpErr) { mpLogWarn("03_spotify_api", _mpErr); }
      }
    }

    if (isSelf) {
      const publicOwned = getAllPlaylists().filter((p) => isPlaylistInProfile(p.id) && p.isPublic !== false);
      const seen = new Set(result.playlists.map((p) => p.id));
      for (const p of publicOwned) {
        if (!seen.has(p.id)) {
          result.playlists.push({
            id: p.id,
            uri: p.uri,
            title: p.name || 'Playlist',
            owner: p.owner || result.displayName,
            ownerId: resolvedId,
            cover: p.cover || ((p.ids || []).map((id) => getTrack(id)?.cover).find(Boolean) || ''),
            count: p.count || (p.ids ? p.ids.length : 0),
            type: 'playlist',
          });
        }
      }
      if (!result.topTracks.length) {
        result.topTracks = getSavedTopTracks().slice(0, 6).map((x) => x.track || getTrack(x.id)).filter(Boolean);
      }
      const followedArts = getFollowedArtistsEntries();
      if (!result.followingList.length && followedArts.length) {
        result.followingList = followedArts.map((a) => ({
          id: a.id,
          uri: a.uri,
          displayName: a.name,
          name: a.name,
          image: a.image,
          type: 'artist',
        }));
      }
      if (!result.followingCount) {
        result.followingCount = result.followingList.length || followedArts.length;
      }
    }
    if (!result.totalPublicPlaylists) result.totalPublicPlaylists = result.playlists.length;
    userProfileCache.set(cacheKey, { ts: Date.now(), data: result });
    return result;
  }

