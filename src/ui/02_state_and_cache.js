  /* ================== PERSISTENCE (PREFS, OVERRIDES, INDEXEDDB LOCAL MUSIC) ================== */
  const PREFS_KEY = 'mp_player_prefs_v2';
  const LOCAL_META_KEY = 'mp_local_meta_v2';
  const LYR_OVERRIDE_KEY = 'mp_lyr_prov_pick_v2';
  const SP_CACHE_KEY = 'mp_sp_cache_v3';
  const RESUME_STATE_KEY = 'mp_resume_state_v1';
  const GUEST_DISMISS_KEY = 'mp_guest_mode_v2';

  let PR = {
    th: 'dark',
    ac: '#fa2d48',
    col: true,
    rm: false,
    lyrProv: 'auto', // 'auto' | 'spotify' | 'lrclib' | 'kugou' | 'netease' | 'lyrics.ovh'
    lyrOff: 0,
    lyrSize: 'md',   // 'sm' | 'md' | 'lg'
    lyrAutoScroll: true,
    lyrRomanize: true,
    lyrTranslate: false,
    vol: 1.0,
    peekWeb: false,
    brandName: 'spotify',  // 'spotify'
    brandLogo: 'spotify',  // 'spotify'
    cacheLimitMb: 500,    // cache size limit in MB (100..5120 MB)
    shuffleMode: 'off',   // 'off' | 'shuffle' | 'smart'
    eqPreset: 'flat',     // 'flat' | 'bass' | 'vocal' | 'treble' | 'electronic' | 'rock' | 'atmos' | 'custom'
    customEq: [0, 0, 0, 0, 0],
    spatialMode: 'off',   // 'off' | '8d' | 'atmos'
    audio8dSpeed: 'normal', // 'slow' | 'normal' | 'fast'
    monoAudio: false,
    crossfadeSec: 0,
    autoplay: true,
    dataSaver: false,
    explicit: true,
    showLyricsPreview: true,
    lyrDisplayMode: 'word', // 'line' | 'word' | 'char'
    lyrWordAnim: true,
    lyrShine: true,
    landscapeCanvaLyrics: true,
    landscapeCanvaSide: 'left', // 'left' | 'right'
    privateSession: false,
    amoled: false,
    shakeSkip: false,
    showRadioTab: false,
    coverFlowSource: 'recent', // 'recent' | 'playlists' | 'liked'
    homeSections: ['coverflow', 'toppicks', 'recents', 'artists', 'albums'],
    hiddenHomeSections: [],
    uiCardRadius: 18,
    uiGlassBlur: 'normal', // legacy fallback
    lgType: 'frosted', // 'frosted' | 'regular' | 'dark'
    lgBlur: 24, // 0..50 px
    lgRefract: 55, // 0..120
    playerBg: 'blur',
    refreshRateHz: 0, // 0 = follow phone adaptive refresh rate (60/90/120/144Hz+)
    settingsOpenSec: { acct: false, theme: true, audio: false, lyr: false, storage: false },
    extNative: false,
    desktopUi: 'tidewater', // 'tidewater' | 'normal' (desktop extension modes)
    desktopCanvasVideo: true,
    animMode: 'all', // 'all' | 'minimum' | 'none'
    lang: 'en', // 'en' | 'hi' | 'es' | 'fr' | 'de' | 'ja' | 'pt' | 'ar'
    externalPlOpenMode: 'page', // 'page' | 'modal'
    adBlock: true,
    gapless: true,
    autoMix: false,
    autoMixMode: 'beat_blend', // 'beat_blend' | 'cut_beat' | 'smooth_fade'
    autoMixTempoSync: true,
    pitchSemitones: 0,
    wifiQuality: 'lossless', // 'lossless' | 'very_high' | 'high' | 'normal'
    cellularQuality: 'high',
    losslessEnabled: true,
    eqMode: 'graphic', // 'graphic' | 'parametric'
    parametricBands: [
      { freq: 80, q: 1.1, gain: 0, type: 'lowshelf' },
      { freq: 320, q: 1.4, gain: 0, type: 'peaking' },
      { freq: 1200, q: 1.2, gain: 0, type: 'peaking' },
      { freq: 4500, q: 1.2, gain: 0, type: 'peaking' },
      { freq: 10500, q: 0.9, gain: 0, type: 'highshelf' },
    ],
    autoEqProfile: '',
    normalizeVolume: true,
    offlineMode: false,
    listeningActivity: true,
    playbackSpeed: 1,
    repeatMode: 0,
    followedArtists: [],
    excludedPlIds: [],
    excludedTrackIds: [],
    privatePlIds: [],
    pinnedPlIds: [],
    profileHiddenPlIds: [],
    plFolders: [],
    plFolderMap: {},
    collabPlIds: [],
    swipeToNext: true,
    mobileCanvaEnabled: true,
    audioOnlyStreamVideoPodcasts: false,
    audioOnlyDownloadVideoPodcasts: false,
    downloadOverCellular: false,
    offlineAccess: true,
    includeSmartShuffle: false,
    volumeLevel: 'Normal',
    volumeControlPodcasts: true,
    keepSpotifyOpenCar: false,
    allowExplicit: true,
    showUnplayableSongs: true,
    personalizedRecommendations: true,
    pictureInPicture: false,
    recentlyPlayedArtists: true,
    followersAndFollowing: true,
    publicPlaylists: true,
    publishPlaylistsProfile: true,
    notifPush: true,
    notifEmail: false,
    localDevicesOnly: false,
    spotifyConnectBg: true,
    deviceBroadcastStatus: true,
    tailoredAds: true,
    autoAdjustQuality: true,
    storageLocation: 'Internal storage',
    statsfmEnabled: false,
    statsfmUsername: '',
    statsfmLastSyncTs: 0,
    statsfmSummary: null,
    autoCheckUpdates: true,
    lyrOffsetSec: 0.5,
    lyrTransLang: 'en',
    lyrGlowStrength: 55,
    dismissedSpnWip: false,
    _savedTs: 0,
  };
  const IS_DESKTOP_EXT = Boolean(pageWin.__MP_DESKTOP_EXT__);
  try {
    const lsObj = JSON.parse(pageWin.localStorage.getItem(PREFS_KEY) || '{}') || {};
    let natObj = {};
    if (!IS_DESKTOP_EXT && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getPrefsJson === 'function') {
      try {
        const rawNat = pageWin.AndroidMedia.getPrefsJson();
        if (rawNat && rawNat.startsWith('{')) natObj = JSON.parse(rawNat) || {};
      } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    }
    const lsTs = Number(lsObj._savedTs || 0);
    const natTs = Number(natObj._savedTs || 0);
    if (natTs > lsTs && Object.keys(natObj).length) {
      Object.assign(PR, lsObj, natObj);
      try { pageWin.localStorage.setItem(PREFS_KEY, JSON.stringify(PR)); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    } else {
      Object.assign(PR, natObj, lsObj);
    }
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  if (!PR._blurBgMigratedV1) {
    PR.playerBg = 'blur';
    PR._blurBgMigratedV1 = true;
    try { pageWin.localStorage.setItem(PREFS_KEY, JSON.stringify(PR)); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  }
  if (IS_DESKTOP_EXT) {
    if (PR.desktopUi !== 'normal' && PR.desktopUi !== 'tidewater') {
      PR.desktopUi = PR.extNative ? 'normal' : 'tidewater';
    }
    PR.extNative = PR.desktopUi === 'normal';
    PR.peekWeb = false;
    PR.shakeSkip = false;
  }
  PR.brandName = 'spotify';
  PR.brandLogo = 'spotify';
  delete PR.regionMode;
  delete PR.regionUnlock;
  delete PR.customProxy;
  if (!Number(PR.cacheLimitMb) || Number(PR.cacheLimitMb) < 50) PR.cacheLimitMb = 500;
  PR.cacheLimitMb = Math.max(50, Math.min(5120, Math.round(Number(PR.cacheLimitMb) || 500)));
  if (PR.settingsOpenSec && typeof PR.settingsOpenSec === 'object') {
    delete PR.settingsOpenSec.ai;
    delete PR.settingsOpenSec.region;
  }

  const BRAND_INFO = {
    appName: 'spotify',
    logoId: 'spotify',
    lucentLogoUrl: '',
    spotifyLogoUrl: '',
  };
  try {
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getAppBrandingJson === 'function') {
      const b = JSON.parse(pageWin.AndroidMedia.getAppBrandingJson() || '{}');
      if (b.spotifyLogoUrl) BRAND_INFO.spotifyLogoUrl = b.spotifyLogoUrl;
    }
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }

  function getBrandNameText() {
    return 'Spotify';
  }
  function getBrandLogoKind() {
    return 'spotify';
  }
  function makeBrandLogoNode(size = 24) {
    if (BRAND_INFO.spotifyLogoUrl) {
      return el('img', {
        src: BRAND_INFO.spotifyLogoUrl,
        alt: 'Spotify',
        style: `width:${size}px;height:${size}px;border-radius:${Math.max(5, Math.round(size * 0.25))}px;object-fit:cover;display:block;flex:none`,
      });
    }
    return makeInlineBrandLogoSvg('spotify', size);
  }

  function applyAppBranding() {
    PR.brandName = 'spotify';
    PR.brandLogo = 'spotify';
    BRAND_INFO.appName = 'spotify';
    BRAND_INFO.logoId = 'spotify';
    savePR();
    try {
      const curTitle = String(document?.title || '').trim();
      if (document && (!curTitle || /^(lucent|spotify)$/i.test(curTitle))) {
        document.title = 'Spotify';
      }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setAppBranding === 'function') {
        pageWin.AndroidMedia.setAppBranding('spotify', 'spotify');
      }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    try {
      if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onPrefsChanged === 'function') {
        pageWin.__mpDesktopUi.onPrefsChanged();
      }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    updateUI();
  }

  let lyrOverrides = {};
  try {
    lyrOverrides = JSON.parse(pageWin.localStorage.getItem(LYR_OVERRIDE_KEY) || '{}');
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }

  let localMeta = { pl: [], liked: [], downloaded: [], plExtras: {}, trackEdits: {} };
  try {
    const parsed = JSON.parse(pageWin.localStorage.getItem(LOCAL_META_KEY) || '{}');
    if (Array.isArray(parsed.pl)) localMeta.pl = parsed.pl;
    if (Array.isArray(parsed.liked)) localMeta.liked = parsed.liked;
    if (Array.isArray(parsed.downloaded)) localMeta.downloaded = parsed.downloaded;
    if (parsed.plExtras && typeof parsed.plExtras === 'object') localMeta.plExtras = parsed.plExtras;
    if (parsed.trackEdits && typeof parsed.trackEdits === 'object') localMeta.trackEdits = parsed.trackEdits;
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }

  function savePR() {
    try {
      PR._savedTs = Date.now();
      const json = JSON.stringify(PR);
      pageWin.localStorage.setItem(PREFS_KEY, json);
      if (!IS_DESKTOP_EXT && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.savePrefsJson === 'function') {
        try { pageWin.AndroidMedia.savePrefsJson(json); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
      }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  }
  function saveLyrOverrides() {
    try { pageWin.localStorage.setItem(LYR_OVERRIDE_KEY, JSON.stringify(lyrOverrides)); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  }
  function saveLocalMeta() {
    try {
      const extras = {};
      for (const p of (S.spPl || [])) {
        const localIds = (p.ids || []).filter((id) => getTrack(id)?.source === 'local');
        if (localIds.length) extras[p.id] = localIds;
      }
      localMeta.pl = S.localPl;
      localMeta.plExtras = extras;
      localMeta.liked = Array.from(S.liked);
      localMeta.downloaded = Array.from(S.downloadedIds || []);
      pageWin.localStorage.setItem(LOCAL_META_KEY, JSON.stringify(localMeta));
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  }

  /* IndexedDB for Persistent Device Audio Files */
  const IDB_NAME = 'SpotifyMusicPlayerLocalDB';
  const IDB_STORE = 'tracks';
  let idbPromise = null;

  function openIdb() {
    if (idbPromise) return idbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function idbPutTrack(record) {
    const db = await openIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function idbDeleteTrack(id) {
    const db = await openIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function idbClearAll() {
    const db = await openIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function idbLoadAllTracks() {
    const db = await openIdb();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  // Lightweight metadata-only cursor load (skips keeping audio blobs in RAM during startup)
  async function idbLoadAllTrackMeta() {
    const db = await openIdb();
    if (!db) return [];
    return new Promise((resolve) => {
      const out = [];
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).openCursor();
        req.onsuccess = (ev) => {
          const cursor = ev.target && ev.target.result;
          if (!cursor) { resolve(out); return; }
          const v = cursor.value;
          if (v && v.id) {
            out.push({ id: v.id, title: v.title || 'Local Track', artist: v.artist || 'Local file', hasBlob: Boolean(v.blob) });
          }
          cursor.continue();
        };
        req.onerror = () => resolve(out);
      } catch {
        resolve(out);
      }
    });
  }

  async function idbGetTrackBlob(id) {
    if (!id) return null;
    const db = await openIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = () => resolve(req.result?.blob || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  /* ================== APPLICATION STATE ================== */
  const S = {
    view: 'home',
    tracks: [],          // All known tracks (local + Spotify liked/playlist/recent/search)
    trackMap: new Map(), // id -> track
    localPl: localMeta.pl || [], // [{ id, name, ids: [], isLocal: true }]
    spPl: [],            // [{ id, uri, name, owner, cover, count, editable, isSpotify: true, ids: [] }]
    spRecent: [],        // track IDs
    spHomeShelves: [],   // [{ title, items: [{ id, uri, name, subtitle, cover, type }] }]
    liked: new Set(localMeta.liked || []),
    downloadedIds: new Set(localMeta.downloaded || []),
    spLikedIds: [],
    spLikedLoaded: false,
    spLikedCount: null,
    queue: [],           // track IDs for current playback queue
    origQueue: [],       // unshuffled track IDs to restore on No Shuffle
    upNext: [],          // user-queued track IDs played next in order
    qi: -1,
    shuffle: (PR.shuffleMode || 'off') !== 'off',
    shuffleMode: PR.shuffleMode || 'off', // 'off' | 'shuffle' | 'smart'
    rep: Math.max(0, Math.min(2, Number(PR.repeatMode || 0) || 0)),
    speed: Math.max(0.5, Math.min(2, Number(PR.playbackSpeed || 1) || 1)),
    sleep: 0,
    hist: [],
    playedHistory: [],
    f: 'pl',             // 'pl' | 'so'
    open: null,          // null | 'liked' | playlist id string
    openArtist: null,    // null | artist name/object string for Chordly Artist view
    plSort: 'default',   // 'default' | 'title' | 'artist' | 'dur'
    plFilter: '',
    plReordering: false,
    grid: false,
    az: false,
    q: '',
    searchType: 'all',   // 'all' | 'tracks' | 'artists' | 'albums' | 'playlists'
    searchResults: [],
    searchCatalog: { tracks: [], artists: [], albums: [], playlists: [] },
    searching: false,

    // Playback engine tracking
    engine: 'local',     // 'local' | 'spotify'
    spActiveTrack: null, // live Spotify track { id, uri, title, artist, cover, dur, pos, paused, shuffle, rep, liked }
    spLiveNextIds: [],
    localActiveTrack: null,
    restoredPos: 0,
    activeContextUri: null,
    pendingSpPlay: null, // target track/context waiting to confirm playback
    spSyncTimer: null,
    guestDismissed: false,
    loginGateShown: false,
  };

  const STATS_KEY = 'mp_listen_stats_v1';
  let STATS = {
    totalPlays: 0,
    totalSeconds: 0,
    dailySeconds: {},  // 'YYYY-MM-DD' -> seconds
    dailyPlays: {},    // 'YYYY-MM-DD' -> play count
    dailyTracks: {},   // 'YYYY-MM-DD' -> { tid: seconds }
    dayStreak: 0,
    lastStatDay: '',
    trackCounts: {},   // id -> { id, title, artist, cover, count, seconds, lastDay }
    artistCounts: {},  // lowerName -> { name, count, cover, seconds, lastDay }
    recentHistory: [], // track IDs newest first
  };
  try {
    let rawSt = '';
    try { rawSt = pageWin.localStorage.getItem(STATS_KEY) || ''; } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    if (!rawSt && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.loadStatsJson === 'function') {
      rawSt = pageWin.AndroidMedia.loadStatsJson() || '';
    }
    if (rawSt) {
      const parsedSt = JSON.parse(rawSt);
      if (parsedSt && typeof parsedSt === 'object') Object.assign(STATS, parsedSt);
      if (!STATS.dailySeconds || typeof STATS.dailySeconds !== 'object') STATS.dailySeconds = {};
      if (!STATS.dailyPlays || typeof STATS.dailyPlays !== 'object') STATS.dailyPlays = {};
      if (!STATS.dailyTracks || typeof STATS.dailyTracks !== 'object') STATS.dailyTracks = {};
      if (!STATS.trackCounts || typeof STATS.trackCounts !== 'object') STATS.trackCounts = {};
      if (!STATS.artistCounts || typeof STATS.artistCounts !== 'object') STATS.artistCounts = {};
      if (!Array.isArray(STATS.recentHistory)) STATS.recentHistory = [];
    }
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }

  let lastStatSaveWallMs = 0;
  function saveStats(force = false) {
    if (PR.privateSession) return;
    const now = Date.now();
    if (!force && now - lastStatSaveWallMs < 3500) return;
    lastStatSaveWallMs = now;
    try {
      const jsonStr = JSON.stringify(STATS);
      try { pageWin.localStorage.setItem(STATS_KEY, jsonStr); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.saveStatsJson === 'function') {
        pageWin.AndroidMedia.saveStatsJson(jsonStr);
      }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  }

  function todayIsoKey() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  function prevIsoKey(todayKey) {
    const d = new Date(todayKey + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  function isInvalidArtistName(name) {
    const low = String(name || '').trim().toLowerCase();
    return !low || low === 'spotify' || low === 'artist' || low === 'various artists' || low === 'unknown artist' || low === 'music player' || low === 'loading track…' || low === 'loading...';
  }

  function rebuildArtistCountsFromTracks() {
    const nextArtists = {};
    const entries = Object.values(STATS.trackCounts || {});
    for (const tr of entries) {
      if (!tr || !tr.title) continue;
      if (isAdTrackRecord({ title: tr.title, artist: tr.artist, uri: tr.uri || tr.id })) {
        delete STATS.trackCounts[tr.id];
        continue;
      }
      const primary = String(tr.artist || '').split(',')[0].trim();
      if (isInvalidArtistName(primary)) continue;
      const aKey = primary.replace(/\s+/g, ' ').toLowerCase();
      const prevA = nextArtists[aKey] || { name: primary, count: 0, seconds: 0, cover: '', lastDay: '' };
      prevA.count += Math.max(0, Number(tr.count || 0));
      prevA.seconds += Math.max(0, Number(tr.seconds || 0));
      if (tr.cover && !prevA.cover) prevA.cover = tr.cover;
      if (tr.lastDay && (!prevA.lastDay || tr.lastDay > prevA.lastDay)) prevA.lastDay = tr.lastDay;
      nextArtists[aKey] = prevA;
    }
    STATS.artistCounts = nextArtists;
  }

  const verifiedTrackIdSet = new Set();
  const verifyingTrackInFlight = new Map();
  let batchTracksApiDisabled = false;
  let singleTrackApiDisabled = false;

  async function fetchWithTimeoutSafe(url, opts = {}, ms = 3500) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ac ? setTimeout(() => { try { ac.abort(); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); } }, ms) : null;
    try {
      return await pageFetch(url, ac ? { ...opts, signal: ac.signal } : opts);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function resolveTrackMetaReliable(cleanId, token) {
    if (!/^[A-Za-z0-9]{22}$/.test(cleanId)) return null;
    if (token && AUTH.isAnonymous !== true && !singleTrackApiDisabled) {
      try {
        const r = await fetchWithTimeoutSafe(`https://api.spotify.com/v1/tracks/${encodeURIComponent(cleanId)}`, {
          headers: spHeaders(false),
        }, 3500);
        if (r.ok) {
          const d = await r.json();
          if (d && d.name) return d;
        } else if (r.status === 403 || r.status === 404) {
          singleTrackApiDisabled = true;
        }
      } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    }
    try {
      const oeRes = await fetchWithTimeoutSafe(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${cleanId}`)}`, {}, 3500);
      if (oeRes.ok) {
        const oe = await oeRes.json();
        if (oe && oe.title) {
          let artistArr = [];
          let albumName = '';
          let durMs = 0;
          const existingStats = STATS.trackCounts?.[cleanId];
          const existingTrack = getTrack(cleanId);
          const sameKnownTitle = Boolean(
            (existingStats && existingStats.title === oe.title && !isInvalidArtistName(existingStats.artist)) ||
            (existingTrack && existingTrack.title === oe.title && !isInvalidArtistName(existingTrack.artist))
          );
          if (!sameKnownTitle && token && AUTH.isAnonymous !== true) {
            try {
              const sr = await fetchWithTimeoutSafe(`https://api.spotify.com/v1/search?q=${encodeURIComponent(oe.title)}&type=track&limit=6`, {
                headers: spHeaders(false),
              }, 3500);
              if (sr.ok) {
                const sj = await sr.json();
                const hit = (sj?.tracks?.items || []).find((x) => x?.id === cleanId);
                if (hit) {
                  artistArr = hit.artists || [];
                  albumName = hit.album?.name || '';
                  durMs = hit.duration_ms || 0;
                }
              }
            } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
          }
          return {
            id: cleanId,
            name: oe.title,
            artists: artistArr,
            album: {
              name: albumName,
              images: oe.thumbnail_url ? [{ url: upgradeSpotifyArtUrl(oe.thumbnail_url), width: 640, height: 640 }] : [],
            },
            duration_ms: durMs,
            explicit: false,
            preview_url: '',
            _partialFromOembed: artistArr.length === 0,
          };
        }
      }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    return null;
  }

  function applyHealedTrackRecord(d) {
    if (!d || !d.id || !d.name) return null;
    const cleanId = d.id;
    verifiedTrackIdSet.add(cleanId);
    const artistStr = Array.isArray(d.artists) ? d.artists.map((a) => a?.name).filter(Boolean).join(', ') : '';
    const cover = pickBestImage(d.album?.images);
    const primaryUri = d.artists?.[0]?.id ? `spotify:artist:${d.artists[0].id}` : '';
    const existingTr = getTrack(cleanId);
    const titleChanged = Boolean(existingTr && existingTr.title && existingTr.title !== d.name);
    const healed = upsertTrack({
      id: cleanId,
      uri: `spotify:track:${cleanId}`,
      title: d.name,
      artist: artistStr || (!titleChanged && existingTr && !isInvalidArtistName(existingTr.artist) ? existingTr.artist : 'Spotify'),
      album: d.album?.name || existingTr?.album || '',
      cover: cover || existingTr?.cover || '',
      dur: Math.round((d.duration_ms || 0) / 1000) || existingTr?.dur || 0,
      explicit: Boolean(d.explicit),
      artistUri: primaryUri || existingTr?.artistUri || '',
      verifiedArtistName: d.artists?.[0]?.name || (!titleChanged ? existingTr?.verifiedArtistName || '' : ''),
      previewUrl: d.preview_url || existingTr?.previewUrl || '',
      verified: !d._partialFromOembed,
      source: 'spotify',
    });
    let touched = false;
    if (STATS.trackCounts && STATS.trackCounts[cleanId]) {
      if (STATS.trackCounts[cleanId].title !== d.name) {
        STATS.trackCounts[cleanId].title = d.name;
        touched = true;
      }
      if (artistStr && !isInvalidArtistName(artistStr) && STATS.trackCounts[cleanId].artist !== artistStr) {
        STATS.trackCounts[cleanId].artist = artistStr;
        touched = true;
      }
      if (cover && STATS.trackCounts[cleanId].cover !== cover) {
        STATS.trackCounts[cleanId].cover = cover;
        touched = true;
      }
      if (STATS.trackCounts[cleanId].uri !== `spotify:track:${cleanId}`) {
        STATS.trackCounts[cleanId].uri = `spotify:track:${cleanId}`;
        touched = true;
      }
      if (!STATS.trackCounts[cleanId]._healedV2) {
        STATS.trackCounts[cleanId]._healedV2 = true;
        touched = true;
      }
    }
    if (S.spActiveTrack && S.spActiveTrack.id === cleanId) {
      S.spActiveTrack.title = d.name;
      if (artistStr && !isInvalidArtistName(artistStr)) S.spActiveTrack.artist = artistStr;
      if (cover) S.spActiveTrack.cover = cover;
      if (primaryUri) S.spActiveTrack.artistUri = primaryUri;
      if (!d._partialFromOembed) S.spActiveTrack.verified = true;
      updateUI();
    }
    return { healed, touched };
  }

  async function verifyAndHealTrackById(trackId) {
    const cleanId = String(trackId || '').trim();
    if (!/^[A-Za-z0-9]{22}$/.test(cleanId) || verifiedTrackIdSet.has(cleanId)) return null;
    if (verifyingTrackInFlight.has(cleanId)) return verifyingTrackInFlight.get(cleanId);
    const p = (async () => {
      try {
        const token = await ensureToken();
        const d = await resolveTrackMetaReliable(cleanId, token);
        const applied = applyHealedTrackRecord(d);
        if (applied?.touched) {
          rebuildArtistCountsFromTracks();
          saveStats(true);
        }
        return applied?.healed || null;
      } catch {
        return null;
      } finally {
        verifyingTrackInFlight.delete(cleanId);
      }
    })();
    verifyingTrackInFlight.set(cleanId, p);
    return p;
  }

  let statsRepairPromise = null;
  async function repairCorruptedStats(force = false) {
    if (statsRepairPromise) {
      await statsRepairPromise;
      if (!force) return STATS;
    }
    statsRepairPromise = (async () => {
      try {
        scrubAdsFromHistory();
        rebuildArtistCountsFromTracks();
        saveStats(true);
        const token = await ensureToken();

        const statsCandidateIds = new Set();
        for (const [k, v] of Object.entries(STATS.trackCounts || {})) {
          const cleanId = (/^[A-Za-z0-9]{22}$/.test(k) ? k : (String(v?.uri || '').match(/spotify:track:([A-Za-z0-9]{22})/)?.[1] || ''));
          if (!cleanId) continue;
          const needsHeal = !v?._healedV2 || isInvalidArtistName(v?.artist) || (force && !verifiedTrackIdSet.has(cleanId));
          if (needsHeal) statsCandidateIds.add(cleanId);
        }
        const trackCandidateIds = new Set(statsCandidateIds);
        if (!batchTracksApiDisabled) {
          for (const tr of S.tracks) {
            if (tr?.source === 'spotify' && /^[A-Za-z0-9]{22}$/.test(tr.id) && (!tr.verified || isInvalidArtistName(tr.artist))) {
              trackCandidateIds.add(tr.id);
            }
          }
        }
        const ids = Array.from(trackCandidateIds);
        let updatedAny = false;
        const resolvedSet = new Set();
        if (token && AUTH.isAnonymous !== true && !batchTracksApiDisabled && ids.length) {
          for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            try {
              const r = await fetchWithTimeoutSafe(`https://api.spotify.com/v1/tracks?ids=${encodeURIComponent(chunk.join(','))}`, {
                headers: spHeaders(false),
              }, 4000);
              if (!r.ok) {
                if (r.status === 403 || r.status === 404 || r.status === 400) {
                  batchTracksApiDisabled = true;
                  break;
                }
                continue;
              }
              const j = await r.json();
              for (const d of (j?.tracks || [])) {
                if (!d || !d.id || !d.name) continue;
                resolvedSet.add(d.id);
                const applied = applyHealedTrackRecord(d);
                if (applied?.touched) updatedAny = true;
              }
            } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
          }
        }
        // Fast parallel fallback for any remaining STATS tracks needing repair
        const remainingIds = Array.from(statsCandidateIds).filter((id) => !resolvedSet.has(id));
        for (let i = 0; i < remainingIds.length; i += 10) {
          const batch = remainingIds.slice(i, i + 10);
          await Promise.all(batch.map(async (id) => {
            const d = await resolveTrackMetaReliable(id, token);
            const applied = applyHealedTrackRecord(d);
            if (applied?.touched) updatedAny = true;
          }));
        }
        rebuildArtistCountsFromTracks();
        if (updatedAny) {
          saveSpotifyCache();
        }
        saveStats(true);
        return STATS;
      } finally {
        statsRepairPromise = null;
      }
    })();
    return statsRepairPromise;
  }

  let lastRecordedStatSig = '';
  let statCandidateSig = '';
  let statCandidateSec = 0;
  function recordPlayStat(track, secDelta = 0) {
    if (!track || !track.title || PR.privateSession) return;
    const tLow = String(track.title).trim().toLowerCase();
    if (!tLow || tLow === 'loading track…' || tLow === 'not playing' || tLow === 'advertisement' || tLow === 'spotify') return;
    const canUri = canonicalSpotifyTrackUri(track.uri);
    const tid = (track.id && !String(track.id).startsWith('sp_')) ? String(track.id) : (canUri ? canUri.split(':').pop() : ('sp_' + hue(tLow)));
    const sig = canUri || tid || tLow;
    const primaryArt = String(track.artist || '').split(',')[0].trim();
    const hasRealArtist = !isInvalidArtistName(primaryArt);

    if (secDelta > 0) {
      const addSec = Math.min(8, Number(secDelta) || 0);
      if (addSec <= 0) return;
      STATS.totalSeconds = Number(STATS.totalSeconds || 0) + addSec;
      const dayKey = todayIsoKey();
      if (!STATS.dailySeconds) STATS.dailySeconds = {};
      if (!STATS.dailyPlays) STATS.dailyPlays = {};
      if (!STATS.dailyTracks) STATS.dailyTracks = {};
      STATS.dailySeconds[dayKey] = Number(STATS.dailySeconds[dayKey] || 0) + addSec;
      if (!STATS.dailyTracks[dayKey]) STATS.dailyTracks[dayKey] = {};
      STATS.dailyTracks[dayKey][tid] = Number(STATS.dailyTracks[dayKey][tid] || 0) + addSec;
      const dayKeys = Object.keys(STATS.dailyTracks);
      if (dayKeys.length > 400) {
        dayKeys.sort().slice(0, dayKeys.length - 375).forEach((oldK) => { delete STATS.dailyTracks[oldK]; });
      }
      if (STATS.lastStatDay !== dayKey) {
        if (STATS.lastStatDay === prevIsoKey(dayKey)) {
          STATS.dayStreak = (STATS.dayStreak || 0) + 1;
        } else {
          STATS.dayStreak = 1;
        }
        STATS.lastStatDay = dayKey;
      } else if (!STATS.dayStreak) {
        STATS.dayStreak = 1;
      }

      if (STATS.trackCounts[tid]) {
        STATS.trackCounts[tid].seconds = Number(STATS.trackCounts[tid].seconds || 0) + addSec;
        STATS.trackCounts[tid].lastDay = dayKey;
        if (track.title && STATS.trackCounts[tid].title !== track.title && (track.verified || STATS.trackCounts[tid].title === 'Loading track…')) {
          STATS.trackCounts[tid].title = track.title;
        }
        if (hasRealArtist && (isInvalidArtistName(STATS.trackCounts[tid].artist) || track.verified)) {
          STATS.trackCounts[tid].artist = track.artist;
        }
        if (track.cover && !STATS.trackCounts[tid].cover) STATS.trackCounts[tid].cover = track.cover;
      }
      if (hasRealArtist) {
        const aKey = primaryArt.toLowerCase();
        const exA = STATS.artistCounts[aKey];
        if (exA) {
          exA.seconds = Number(exA.seconds || 0) + addSec;
          exA.lastDay = dayKey;
          if (track.cover && !exA.cover) exA.cover = track.cover;
        }
      }

      // Commit track + artist play count once genuinely listened to for >= 1.5s
      if (statCandidateSig !== sig) {
        statCandidateSig = sig;
        statCandidateSec = addSec;
      } else {
        statCandidateSec += addSec;
      }
      if (statCandidateSec >= 1.5 && lastRecordedStatSig !== sig) {
        lastRecordedStatSig = sig;
        STATS.totalPlays = (STATS.totalPlays || 0) + 1;
        STATS.dailyPlays[dayKey] = Number(STATS.dailyPlays[dayKey] || 0) + 1;
        const prevT = STATS.trackCounts[tid] || { id: tid, uri: canUri || track.uri || '', title: track.title, artist: hasRealArtist ? track.artist : 'Spotify', cover: track.cover || '', count: 0, seconds: 0, lastDay: dayKey };
        prevT.count += 1;
        prevT.lastDay = dayKey;
        if (canUri || track.uri) prevT.uri = canUri || track.uri;
        if (track.title) prevT.title = track.title;
        if (hasRealArtist && (isInvalidArtistName(prevT.artist) || track.verified)) prevT.artist = track.artist;
        if (track.cover) prevT.cover = track.cover;
        prevT.lastTs = Date.now();
        STATS.trackCounts[tid] = prevT;

        if (hasRealArtist) {
          const aKey = primaryArt.toLowerCase();
          const prevA = STATS.artistCounts[aKey] || { name: primaryArt, count: 0, seconds: 0, cover: track.cover || '', lastDay: dayKey };
          prevA.count += 1;
          prevA.lastDay = dayKey;
          if (track.cover) prevA.cover = track.cover;
          STATS.artistCounts[aKey] = prevA;
        } else if (tid && /^[A-Za-z0-9]{22}$/.test(tid)) {
          verifyAndHealTrackById(tid);
        }

        STATS.recentHistory = [tid, ...(STATS.recentHistory || []).filter((x) => x !== tid)].slice(0, 80);
        saveStats(true);
        return;
      }
      saveStats(false);
      return;
    }

    if (statCandidateSig !== sig) {
      statCandidateSig = sig;
      statCandidateSec = 0;
    }
  }

  // Cross-device Stats Sync (stats.fm)
  async function nativeHttpGetJson(url) {
    if (!IS_DESKTOP_EXT && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.nativeHttpGet === 'function') {
      try {
        const resRaw = await pageWin.AndroidMedia.nativeHttpGet(url);
        const res = typeof resRaw === 'string' ? JSON.parse(resRaw || '{}') : (resRaw || {});
        if (res && res.ok && res.body) return JSON.parse(res.body);
        return null;
      } catch {
        return null;
      }
    }
    try {
      const r = await fetch(url);
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }

  async function syncStatsFromStatsFm(userOpt = '') {
    const rawUser = String(userOpt || PR.statsfmUsername || '').trim();
    if (!rawUser) return { ok: false, error: 'Enter your stats.fm username or custom URL ID' };
    try {
      const profR = await nativeHttpGetJson(`https://api.stats.fm/api/v1/users/${encodeURIComponent(rawUser)}`);
      const prof = profR?.item || profR || null;
      const canonicalId = String(prof?.customId || prof?.id || rawUser);
      const base = `https://api.stats.fm/api/v1/users/${encodeURIComponent(canonicalId)}`;
      const nowMs = Date.now();
      const weekStartDate = new Date();
      weekStartDate.setHours(0, 0, 0, 0);
      weekStartDate.setDate(weekStartDate.getDate() - 6);
      const weekStartMs = weekStartDate.getTime();
      const [statLifeR, statWeek7R, statTodayR, topA7R, topT7R, topAR, topTR, topALifeR, topTLifeR, streams7R, recentR] = await Promise.all([
        nativeHttpGetJson(`${base}/streams/stats?range=lifetime`).catch(() => null),
        nativeHttpGetJson(`${base}/streams/stats?after=${weekStartMs}&before=${nowMs}`).catch(() => null),
        nativeHttpGetJson(`${base}/streams/stats?range=today`).catch(() => null),
        nativeHttpGetJson(`${base}/top/artists?after=${weekStartMs}&before=${nowMs}&limit=25`).catch(() => null),
        nativeHttpGetJson(`${base}/top/tracks?after=${weekStartMs}&before=${nowMs}&limit=25`).catch(() => null),
        nativeHttpGetJson(`${base}/top/artists?range=weeks&limit=25`).catch(() => null),
        nativeHttpGetJson(`${base}/top/tracks?range=weeks&limit=25`).catch(() => null),
        nativeHttpGetJson(`${base}/top/artists?range=lifetime&limit=25`).catch(() => null),
        nativeHttpGetJson(`${base}/top/tracks?range=lifetime&limit=25`).catch(() => null),
        nativeHttpGetJson(`${base}/streams?after=${weekStartMs}&before=${nowMs}&limit=200`).catch(() => null),
        nativeHttpGetJson(`${base}/streams/recent?limit=25`).catch(() => null),
      ]);
      const unwrapObj = (r) => {
        const it = r?.items ?? r?.item ?? r;
        return Array.isArray(it) ? (it[0] || {}) : (it || {});
      };
      const stLife = unwrapObj(statLifeR);
      const stWeek7 = unwrapObj(statWeek7R);
      const stToday = unwrapObj(statTodayR);

      const lifeCount = Number(stLife?.count ?? stLife?.streams ?? 0);
      const lifeMs = Number(stLife?.durationMs ?? stLife?.playedMs ?? 0);
      const weekCount = Number(stWeek7?.count ?? stWeek7?.streams ?? 0);
      const weekMs = Number(stWeek7?.durationMs ?? stWeek7?.playedMs ?? 0);
      const weekUniqueTracks = Number(stWeek7?.cardinality?.tracks ?? 0);
      const weekUniqueArtists = Number(stWeek7?.cardinality?.artists ?? 0);
      const weekUniqueAlbums = Number(stWeek7?.cardinality?.albums ?? 0);
      const dayCount = Number(stToday?.count ?? stToday?.streams ?? 0);
      const dayMs = Number(stToday?.durationMs ?? stToday?.playedMs ?? 0);

      // Compute exact 7-day daily hours/plays + peak hour directly from stats.fm streams
      const weekDaySecs = {};
      const weekDayPlays = {};
      const weekHourMs = new Array(24).fill(0);
      const streamsList = Array.isArray(streams7R?.items) ? streams7R.items : [];
      for (const sm of streamsList) {
        if (!sm || !sm.endTime) continue;
        const dtObj = new Date(sm.endTime);
        if (!isFinite(dtObj.getTime())) continue;
        const dk = `${dtObj.getFullYear()}-${String(dtObj.getMonth() + 1).padStart(2, '0')}-${String(dtObj.getDate()).padStart(2, '0')}`;
        const msVal = Number(sm.playedMs || 0);
        weekDaySecs[dk] = (weekDaySecs[dk] || 0) + msVal / 1000;
        weekDayPlays[dk] = (weekDayPlays[dk] || 0) + 1;
        weekHourMs[dtObj.getHours()] += msVal;
      }
      let peakHour = -1;
      let peakHourMsVal = 0;
      for (let h = 0; h < 24; h++) {
        if (weekHourMs[h] > peakHourMsVal) { peakHourMsVal = weekHourMs[h]; peakHour = h; }
      }

      const sortByAccuracy = (arr) => {
        const hasStreams = arr.some((x) => x.streams > 0);
        if (hasStreams) return arr.sort((a, b) => (b.streams - a.streams) || (b.playedMs - a.playedMs));
        const hasMs = arr.some((x) => x.playedMs > 0);
        if (hasMs) return arr.sort((a, b) => b.playedMs - a.playedMs);
        return arr;
      };

      const mapArtists = (resp) => sortByAccuracy((resp?.items || []).map((x, idx) => {
        const a = x?.artist || x || {};
        const streams = Number(x?.streams ?? x?.count ?? 0);
        const playedMs = Number(x?.playedMs ?? 0);
        return {
          name: a?.name || '',
          image: a?.image || '',
          cover: a?.image || '',
          position: Number(x?.position ?? (idx + 1)),
          streams,
          count: streams,
          playedMs,
          seconds: Math.round(playedMs / 1000),
        };
      }).filter((x) => x.name));

      const mapTracks = (resp) => sortByAccuracy((resp?.items || []).map((x, idx) => {
        const tr = x?.track || x || {};
        const artNames = (tr?.artists || []).map((a) => a?.name).filter(Boolean).join(', ');
        const streams = Number(x?.streams ?? x?.count ?? 0);
        const playedMs = Number(x?.playedMs ?? 0);
        const spId = Array.isArray(tr?.externalIds?.spotify) ? String(tr.externalIds.spotify[0] || '') : '';
        return {
          id: spId || ('sfm_' + hue(`${String(tr?.name || '').toLowerCase()}|${artNames.toLowerCase()}`)),
          spId,
          title: tr?.name || '',
          artist: artNames,
          cover: tr?.albums?.[0]?.image || tr?.image || '',
          position: Number(x?.position ?? (idx + 1)),
          streams,
          count: streams,
          playedMs,
          seconds: Math.round(playedMs / 1000),
        };
      }).filter((x) => x.title));

      const artists7 = mapArtists(topA7R);
      const tracks7 = mapTracks(topT7R);
      const artists = artists7.length ? artists7 : mapArtists(topAR);
      const tracks = tracks7.length ? tracks7 : mapTracks(topTR);
      const lifeArtists = mapArtists(topALifeR);
      const lifeTracks = mapTracks(topTLifeR);
      const recents = (recentR?.items || []).map((x) => ({
        title: x?.track?.name || '',
        artist: (x?.track?.artists || []).map((a) => a?.name).filter(Boolean).join(', '),
        cover: x?.track?.albums?.[0]?.image || '',
        endTime: x?.endTime || '',
      })).filter((x) => x.title);

      if (!prof && !lifeCount && !weekCount && !artists.length && !tracks.length && !lifeArtists.length && !recents.length) {
        return { ok: false, error: 'Profile private or stats.fm user not found (make sure stats.fm Privacy is public)' };
      }

      const hasLifetime = lifeCount > 0 || lifeMs > 0;
      const mins = Math.round((hasLifetime ? lifeMs : weekMs) / 60000);
      const weekMins = Math.round(weekMs / 60000);
      const dayMins = Math.round(dayMs / 60000);

      PR.statsfmEnabled = true;
      PR.statsfmUsername = canonicalId;
      PR.statsfmLastSyncTs = Date.now();
      PR.statsfmSummary = {
        displayName: prof?.displayName || canonicalId,
        hasLifetime,
        count: hasLifetime ? lifeCount : weekCount,
        mins,
        weekCount,
        weekMins,
        weekUniqueTracks,
        weekUniqueArtists,
        weekUniqueAlbums,
        weekDaySecs,
        weekDayPlays,
        peakHour,
        dayCount,
        dayMins,
        hasExactWeekStreams: artists7.some((a) => a.streams > 0) || tracks7.some((t) => t.streams > 0),
        topArtists: artists,
        topTracks: tracks,
        weekTopArtists: artists,
        weekTopTracks: tracks,
        lifeTopArtists: lifeArtists.length ? lifeArtists : artists,
        lifeTopTracks: lifeTracks.length ? lifeTracks : tracks,
        recents: recents.slice(0, 12),
      };
      savePR();
      saveStats(true);
      if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot(true);
      return { ok: true, count: PR.statsfmSummary.count, mins, weekMins, dayMins, displayName: PR.statsfmSummary.displayName };
    } catch (e) {
      return { ok: false, error: e?.message || 'stats.fm sync failed' };
    }
  }

  function exportStatsForStatsFm() {
    const rows = [];
    const nowIso = new Date().toISOString();
    for (const tr of Object.values(STATS.trackCounts || {})) {
      if (!tr || !tr.title) continue;
      rows.push({
        ts: nowIso,
        ms_played: Math.max(30000, Math.round((tr.seconds || 180) * 1000)),
        master_metadata_track_name: tr.title,
        master_metadata_album_artist_name: tr.artist || 'Unknown Artist',
        master_metadata_album_album_name: tr.album || '',
        spotify_track_uri: tr.uri || (tr.id && /^[A-Za-z0-9]{22}$/.test(tr.id) ? `spotify:track:${tr.id}` : null),
        reason_end: 'trackdone',
        platform: 'Lucent Mobile',
      });
    }
    const json = JSON.stringify(rows, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Streaming_History_Audio_Lucent_${todayIsoKey()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); } }, 1500);
    toast(`Exported ${rows.length} tracks for stats.fm import`);
  }

  function openStatsfmConnectModal(onUpdated = null) {
    const userInp = el('input', { className: 'ch-fld', type: 'text', placeholder: 'stats.fm Username or Custom ID (e.g. nitin)', value: PR.statsfmUsername || '' });
    const infoTxt = PR.statsfmSummary
      ? `Active: ${PR.statsfmSummary.displayName} · ${(PR.statsfmSummary.count || 0).toLocaleString()} streams · ${(PR.statsfmSummary.mins || 0).toLocaleString()} min (Weekly: ${PR.statsfmSummary.weekMins || 0}m)`
      : 'Connect your public stats.fm profile to sync streams automatically, or export JSON.';
    const infoEl = el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin:4px 0 10px', text: infoTxt });

    const syncBtn = el('button', { type: 'button', className: 'ch-btn', style: 'flex:1', text: 'Connect & Sync' });
    syncBtn.addEventListener('click', async () => {
      syncBtn.disabled = true;
      syncBtn.textContent = 'Syncing…';
      const r = await syncStatsFromStatsFm(userInp.value);
      syncBtn.disabled = false;
      syncBtn.textContent = 'Connect & Sync';
      if (r.ok) {
        infoEl.textContent = `Active: ${r.displayName} · ${r.count.toLocaleString()} streams · ${r.mins.toLocaleString()} min (Weekly: ${r.weekMins || 0}m)`;
        if (typeof onUpdated === 'function') onUpdated();
        toast(`stats.fm synced (${r.mins} min) ✓`);
      } else {
        infoEl.textContent = r.error;
        toast(r.error);
      }
    });

    const expBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'flex:1', text: 'Export JSON' });
    expBtn.addEventListener('click', () => exportStatsForStatsFm());

    const rmStatsBtn = el('button', { type: 'button', className: 'ch-btn danger', style: 'width:100%;margin-top:8px', text: 'Remove stats.fm Account' });
    rmStatsBtn.addEventListener('click', () => {
      PR.statsfmEnabled = false;
      PR.statsfmUsername = '';
      PR.statsfmLastSyncTs = 0;
      PR.statsfmSummary = null;
      savePR();
      if (typeof pushWidgetDataSnapshot === 'function') pushWidgetDataSnapshot();
      if (typeof onUpdated === 'function') onUpdated();
      toast('stats.fm account removed');
      if (PR.peekWeb && typeof closeNormalModal === 'function') closeNormalModal();
      else closeModal();
    });

    const nodes = [
      infoEl,
      el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:6px', text: 'Note: Uses your public stats.fm profile for cross-device listening stats and Weekly Recap.' }),
      el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'stats.fm Username / User ID' }),
      userInp,
      el('div', { style: 'display:flex;gap:8px;margin-top:10px' }, [syncBtn, expBtn]),
      ...(PR.statsfmUsername || PR.statsfmEnabled ? [rmStatsBtn] : []),
    ];
    if (PR.peekWeb && typeof openNormalModal === 'function') openNormalModal('stats.fm Sync', nodes);
    else openModal('stats.fm Sync', nodes);
  }

  try {
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getDownloadedTrackIds === 'function') {
      const nativeDl = JSON.parse(pageWin.AndroidMedia.getDownloadedTrackIds() || '[]');
      if (Array.isArray(nativeDl)) nativeDl.forEach((id) => S.downloadedIds.add(id));
    }
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }

  let lastResumeSaveTs = 0;
  function savePlaybackResumeState(force = false) {
    const now = Date.now();
    if (!force && now - lastResumeSaveTs < 2400) return;
    lastResumeSaveTs = now;
    try {
      const cur = getCurrentTrack();
      if (!cur || !cur.title) return;
      const existingFull = getTrack(cur.id);
      const bestArtist = (cur.artist && cur.artist !== 'Spotify')
        ? cur.artist
        : (existingFull?.artist && existingFull.artist !== 'Spotify' ? existingFull.artist : (cur.artist || 'Spotify'));
      const bestCover = cur.cover || existingFull?.cover || '';
      const payload = {
        engine: S.engine,
        activeContextUri: S.activeContextUri || null,
        queue: (S.queue || []).slice(0, 120),
        upNext: (S.upNext || []).slice(0, 40),
        qi: S.qi,
        shuffleMode: S.shuffleMode || 'off',
        rep: Number(S.rep || 0),
        pos: Math.max(0, Number(getCurrentPosition()) || 0),
        dur: Math.max(0, Number(getCurrentDuration()) || Number(cur.dur) || 0),
        track: {
          id: cur.id,
          uri: cur.uri || existingFull?.uri || '',
          title: cur.title,
          artist: bestArtist,
          album: cur.album || existingFull?.album || '',
          cover: bestCover,
          dur: cur.dur || getCurrentDuration() || 0,
          source: cur.source || S.engine,
          previewUrl: cur.previewUrl || existingFull?.previewUrl || '',
        },
        ts: now,
      };
      const jsonStr = JSON.stringify(payload);
      try { pageWin.localStorage.setItem(RESUME_STATE_KEY, jsonStr); } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
      try {
        if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.saveResumeStateJson === 'function') {
          pageWin.AndroidMedia.saveResumeStateJson(jsonStr);
        }
      } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
    } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
  }

  function restorePlaybackResumeState() {
    try {
      let raw = '';
      try { raw = pageWin.localStorage.getItem(RESUME_STATE_KEY) || ''; } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
      if (!raw && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.loadResumeStateJson === 'function') {
        raw = pageWin.AndroidMedia.loadResumeStateJson() || '';
      }
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || !saved.track || !saved.track.id) return false;
      if (saved.ts && Date.now() - saved.ts > 14 * 24 * 3600 * 1000) return false;

      const existingTr = getTrack(saved.track.id);
      const t = upsertTrack({
        ...existingTr,
        ...saved.track,
        artist: (saved.track.artist && saved.track.artist !== 'Spotify')
          ? saved.track.artist
          : (existingTr?.artist || saved.track.artist || 'Spotify'),
        cover: upgradeSpotifyArtUrl(saved.track.cover || existingTr?.cover || ''),
      });
      if (Array.isArray(saved.queue) && saved.queue.length) {
        S.queue = saved.queue;
        S.qi = typeof saved.qi === 'number' && saved.qi >= 0 && saved.qi < S.queue.length ? saved.qi : Math.max(0, S.queue.indexOf(t.id));
      } else {
        S.queue = [t.id];
        S.qi = 0;
      }
      if (Array.isArray(saved.upNext)) S.upNext = saved.upNext.slice(0, 40);
      if (saved.shuffleMode && ['off', 'shuffle', 'smart'].includes(saved.shuffleMode)) S.shuffleMode = saved.shuffleMode;
      if (typeof saved.rep === 'number') S.rep = saved.rep;
      if (saved.activeContextUri) S.activeContextUri = saved.activeContextUri;
      S.restoredPos = Math.max(0, Number(saved.pos) || 0);

      if (saved.engine === 'spotify' || t.source === 'spotify') {
        S.engine = 'spotify';
        S.spActiveTrack = {
          id: t.id,
          uri: t.uri || '',
          title: t.title,
          artist: t.artist || 'Spotify',
          cover: t.cover || '',
          dur: saved.dur || t.dur || 0,
          pos: S.restoredPos,
          paused: true,
          source: 'spotify',
          isRestored: true,
        };
        SP_MEDIA.position = S.restoredPos;
        if (saved.dur > 0) SP_MEDIA.duration = saved.dur;
      } else {
        S.engine = 'local';
        if (t.src) {
          A.src = t.src;
          A.addEventListener('loadedmetadata', () => {
            if (S.restoredPos > 0 && isFinite(A.duration) && S.restoredPos < A.duration) {
              try { A.currentTime = S.restoredPos; } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }
            }
          }, { once: true });
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  try {
    S.guestDismissed = pageWin.sessionStorage.getItem(GUEST_DISMISS_KEY) === '1';
  } catch (_mpErr) { mpLogWarn("02_state_and_cache", _mpErr); }

  function isAdTrackRecord(t) {
    if (!t || typeof t !== 'object') return false;
    return isSpotifyAdData({ uri: t.uri || t.id, title: t.title || t.name, track: t });
  }

  function scrubAdsFromHistory() {
    if (Array.isArray(S.spRecent) && S.spRecent.length) {
      S.spRecent = S.spRecent.filter((id) => {
        if (!id || String(id).includes(':ad:') || String(id).includes('interruption')) return false;
        const tr = S.trackMap.get(id);
        return !(tr && isAdTrackRecord(tr));
      });
    }
    if (Array.isArray(S.tracks) && S.tracks.length) {
      S.tracks = S.tracks.filter((tr) => !isAdTrackRecord(tr));
    }
    for (const [k, v] of S.trackMap.entries()) {
      if (isAdTrackRecord(v) || String(k).includes(':ad:')) S.trackMap.delete(k);
    }
  }

  function upsertTrack(t) {
    if (!t || !t.id) return t;
    if (isAdTrackRecord(t)) return null;
    const prev = S.trackMap.get(t.id);
    const merged = prev ? { ...prev, ...t } : t;
    if (prev && prev.lyrics && !t.lyrics) merged.lyrics = prev.lyrics;
    if (!prev) S.tracks.push(merged);
    else {
      const idx = S.tracks.findIndex((x) => x.id === t.id);
      if (idx >= 0) S.tracks[idx] = merged;
    }
    S.trackMap.set(t.id, merged);
    return merged;
  }

  function getTrack(id) {
    return S.trackMap.get(id) || null;
  }

  function recordRecentTrack(id) {
    if (!id || id.startsWith('sp_')) return;
    if (String(id).includes(':ad:') || String(id).includes('interruption')) return;
    const tr = S.trackMap.get(id);
    if (tr && isAdTrackRecord(tr)) return;
    S.spRecent = [id, ...(S.spRecent || []).filter((x) => x !== id)].slice(0, 20);
    scrubAdsFromHistory();
  }

  function pushPlayedHistory(id) {
    if (!id) return;
    const hist = S.playedHistory || (S.playedHistory = []);
    if (hist[hist.length - 1] !== id) {
      hist.push(id);
      if (hist.length > 40) hist.splice(0, hist.length - 40);
    }
  }

  function getLocalTracks() {
    return (S.tracks || []).filter((t) => t && t.source === 'local');
  }

  function getLocalSongsPlaylist() {
    const locs = getLocalTracks();
    return {
      id: 'local_songs',
      name: 'Local Songs',
      owner: 'This Device',
      description: 'Audio files stored on your device. Open any song to add it to other playlists.',
      cover: locs[0]?.cover || '',
      ids: locs.map((t) => t.id),
      isLocal: true,
      isVirtualLocal: true,
      count: locs.length,
    };
  }

  function getAllPlaylists() {
    const merged = [...S.spPl];
    for (const lp of S.localPl) {
      if (!merged.some((p) => p.id === lp.id)) merged.push(lp);
    }
    return merged;
  }

  function findPlaylist(plId) {
    if (plId === 'local_songs') return getLocalSongsPlaylist();
    return getAllPlaylists().find((p) => p.id === plId) || null;
  }

  async function addTrackToTargetPlaylist(pl, track) {
    if (!pl || !track) return false;
    if (pl.id === 'local_songs') {
      toast('Imported device songs appear automatically in Local Songs');
      return false;
    }
    if (!pl.ids) pl.ids = [];
    const canonicalId = normalizeTrackIdForCompare(track) || track.id;
    if (track.source !== 'local' && pl.isSpotify && (track.uri || canonicalId)) {
      if (!pl.ids.includes(canonicalId)) pl.ids.push(canonicalId);
      await mutateSpotifyPlaylistTracks(pl.id, 'ADD', [track.uri || `spotify:track:${canonicalId}`]);
    } else {
      const addId = track.id || canonicalId;
      if (!pl.ids.includes(addId)) pl.ids.push(addId);
      if (!localMeta.plExtras || typeof localMeta.plExtras !== 'object') localMeta.plExtras = {};
      if (pl.isSpotify) {
        const list = Array.isArray(localMeta.plExtras[pl.id]) ? localMeta.plExtras[pl.id] : [];
        if (!list.includes(addId)) list.push(addId);
        localMeta.plExtras[pl.id] = list;
      }
      saveLocalMeta();
    }
    return true;
  }

  function getCurrentTrack() {
    if (S.engine === 'spotify') {
      return S.spActiveTrack && S.spActiveTrack.title ? S.spActiveTrack : null;
    }
    if (S.localActiveTrack && S.queue[S.qi] === S.localActiveTrack.id) {
      return S.localActiveTrack;
    }
    return (S.qi >= 0 ? getTrack(S.queue[S.qi]) : null) || S.localActiveTrack || null;
  }

