  /* ================== FREE MULTI-PROVIDER LYRICS ENGINE ================== */
  const LYR_OFFLINE_KEY = 'mp_lyr_offline_cache_v1';
  const lyrCache = new Map(); // trackKey -> { text, provider, label, synced, candidates }
  let lyrOfflineMap = {};
  let _lyrOfflineLoaded = false;
  function ensureOfflineLyricsLoaded() {
    if (_lyrOfflineLoaded) return;
    _lyrOfflineLoaded = true;
    try {
      const rawOff = pageWin.localStorage.getItem(LYR_OFFLINE_KEY);
      const parsedOff = rawOff ? JSON.parse(rawOff) : {};
      if (parsedOff && typeof parsedOff === 'object') {
        lyrOfflineMap = parsedOff;
        for (const [k, v] of Object.entries(lyrOfflineMap)) {
          if (v && typeof v.text === 'string' && v.text.trim() && !lyrCache.has(k)) {
            lyrCache.set(k, v);
          }
        }
      }
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
  }
  function isInstrumentalLyricText(s) {
    const clean = String(s || '').trim();
    if (!clean) return false;
    return /^[♪♫🎶🎵\s·•.…\-–—]+$/.test(clean);
  }
  function makeLyricDotsEl(compact = false) {
    return el('span', { className: `mp-lyr-dots${compact ? ' compact' : ''}`, 'aria-label': 'Instrumental break' }, [
      el('i'), el('i'), el('i'), el('i'),
    ]);
  }

  function saveOfflineLyricsEntry(keys, entry) {
    if (!entry || !entry.text || !entry.text.trim()) return;
    ensureOfflineLyricsLoaded();
    try {
      const rec = {
        text: entry.text,
        label: entry.label || entry.provider || 'Offline Cache',
        provider: entry.provider || '',
        synced: Boolean(entry.synced),
        ts: Date.now(),
      };
      for (const k of (keys || [])) {
        if (k) lyrOfflineMap[k] = rec;
      }
      const entries = Object.entries(lyrOfflineMap);
      if (entries.length > 150) {
        entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
        lyrOfflineMap = Object.fromEntries(entries.slice(0, 150));
      }
      pageWin.localStorage.setItem(LYR_OFFLINE_KEY, JSON.stringify(lyrOfflineMap));
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
  }

  function romanizeLyricLine(input) {
    const s = String(input || '');
    if (!s) return s;
    if (/^[\u0000-\u024F\s\d\p{P}]*$/u.test(s)) return s;

    // Devanagari (Hindi / Marathi / Sanskrit)
    if (/[\u0900-\u097F]/.test(s)) {
      const vowelsInd = {
        'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
        'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'अं': 'an', 'अः': 'ah', 'ऑ': 'o', 'ऍ': 'e',
      };
      const cons = {
        'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
        'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
        'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
        'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
        'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
        'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
        'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y',
        'ळ': 'l',
      };
      const matras = {
        '\u093E': 'aa', '\u093F': 'i', '\u0940': 'ee', '\u0941': 'u', '\u0942': 'oo',
        '\u0943': 'ri', '\u0947': 'e', '\u0948': 'ai', '\u094B': 'o', '\u094C': 'au',
        '\u0949': 'o', '\u0945': 'e',
      };
      let out = '';
      const chars = Array.from(s);
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const nx = chars[i + 1] || '';
        const pair = ch + nx;
        if (cons[pair]) {
          const nnx = chars[i + 2] || '';
          if (nnx === '\u094D') { out += cons[pair]; i += 2; continue; }
          if (matras[nnx]) { out += cons[pair] + matras[nnx]; i += 2; continue; }
          out += cons[pair] + (/\s|$|[.,!?;:\u0964]/.test(nnx) ? '' : 'a');
          i += 1;
          continue;
        }
        if (vowelsInd[ch]) { out += vowelsInd[ch]; continue; }
        if (cons[ch]) {
          if (nx === '\u094D') { out += cons[ch]; i += 1; continue; }
          if (matras[nx]) { out += cons[ch] + matras[nx]; i += 1; continue; }
          out += cons[ch] + (!nx || /[\s.,!?;:\u0964]/.test(nx) ? '' : 'a');
          continue;
        }
        if (ch === '\u0902' || ch === '\u0901') { out += 'n'; continue; }
        if (ch === '\u0903') { out += 'h'; continue; }
        if (ch === '\u0964') { out += '.'; continue; }
        if (ch === '\u093C') continue;
        out += ch;
      }
      return out;
    }

    // Gurmukhi (Punjabi)
    if (/[\u0A00-\u0A7F]/.test(s)) {
      const gV = { 'ਅ': 'a', 'ਆ': 'aa', 'ਇ': 'i', 'ਈ': 'ee', 'ਉ': 'u', 'ਊ': 'oo', 'ਏ': 'e', 'ਐ': 'ai', 'ਓ': 'o', 'ਔ': 'au' };
      const gC = {
        'ਕ': 'k', 'ਖ': 'kh', 'ਗ': 'g', 'ਘ': 'gh', 'ਙ': 'ng',
        'ਚ': 'ch', 'ਛ': 'chh', 'ਜ': 'j', 'ਝ': 'jh', 'ਞ': 'ny',
        'ਟ': 't', 'ਠ': 'th', 'ਡ': 'd', 'ਢ': 'dh', 'ਣ': 'n',
        'ਤ': 't', 'ਥ': 'th', 'ਦ': 'd', 'ਧ': 'dh', 'ਨ': 'n',
        'ਪ': 'p', 'ਫ': 'ph', 'ਬ': 'b', 'ਭ': 'bh', 'ਮ': 'm',
        'ਯ': 'y', 'ਰ': 'r', 'ਲ': 'l', 'ਵ': 'v', 'ੜ': 'r', 'ਸ': 's', 'ਹ': 'h',
        'ਸ਼': 'sh', 'ਖ਼': 'kh', 'ਗ਼': 'gh', 'ਜ਼': 'z', 'ਫ਼': 'f', 'ਲ਼': 'l',
      };
      const gM = { '\u0A3E': 'aa', '\u0A3F': 'i', '\u0A40': 'ee', '\u0A41': 'u', '\u0A42': 'oo', '\u0A47': 'e', '\u0A48': 'ai', '\u0A4B': 'o', '\u0A4C': 'au' };
      let out = '';
      const chars = Array.from(s);
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const nx = chars[i + 1] || '';
        if (gV[ch]) { out += gV[ch]; continue; }
        if (gC[ch]) {
          if (nx === '\u0A4D') { out += gC[ch]; i += 1; continue; }
          if (gM[nx]) { out += gC[ch] + gM[nx]; i += 1; continue; }
          out += gC[ch] + (!nx || /[\s.,!?;:]/.test(nx) ? '' : 'a');
          continue;
        }
        if (ch === '\u0A02' || ch === '\u0A70') { out += 'n'; continue; }
        if (ch === '\u0A71' && gC[nx]) { out += gC[nx]; continue; }
        out += ch;
      }
      return out;
    }

    // Japanese Hiragana / Katakana
    if (/[\u3040-\u30FF]/.test(s)) {
      const hiraNorm = s.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
      const kana = {
        'きゃ': 'kya', 'きゅ': 'kyu', 'きょ': 'kyo', 'しゃ': 'sha', 'しゅ': 'shu', 'しょ': 'sho',
        'ちゃ': 'cha', 'ちゅ': 'chu', 'ちょ': 'cho', 'にゃ': 'nya', 'にゅ': 'nyu', 'にょ': 'nyo',
        'ひゃ': 'hya', 'ひゅ': 'hyu', 'ひょ': 'hyo', 'みゃ': 'mya', 'みゅ': 'myu', 'みょ': 'myo',
        'りゃ': 'rya', 'りゅ': 'ryu', 'りょ': 'ryo', 'ぎゃ': 'gya', 'ぎゅ': 'gyu', 'ぎょ': 'gyo',
        'じゃ': 'ja', 'じゅ': 'ju', 'じょ': 'jo', 'びゃ': 'bya', 'びゅ': 'byu', 'びょ': 'byo',
        'ぴゃ': 'pya', 'ぴゅ': 'pyu', 'ぴょ': 'pyo',
        'あ': 'a', 'い': 'i', 'う': 'u', 'え': 'e', 'お': 'o',
        'か': 'ka', 'き': 'ki', 'く': 'ku', 'け': 'ke', 'こ': 'ko',
        'さ': 'sa', 'し': 'shi', 'す': 'su', 'せ': 'se', 'そ': 'so',
        'た': 'ta', 'ち': 'chi', 'つ': 'tsu', 'て': 'te', 'と': 'to',
        'な': 'na', 'に': 'ni', 'ぬ': 'nu', 'ね': 'ne', 'の': 'no',
        'は': 'ha', 'ひ': 'hi', 'ふ': 'fu', 'へ': 'he', 'ほ': 'ho',
        'ま': 'ma', 'み': 'mi', 'む': 'mu', 'め': 'me', 'も': 'mo',
        'や': 'ya', 'ゆ': 'yu', 'よ': 'yo',
        'ら': 'ra', 'り': 'ri', 'る': 'ru', 'れ': 're', 'ろ': 'ro',
        'わ': 'wa', 'を': 'o', 'ん': 'n',
        'が': 'ga', 'ぎ': 'gi', 'ぐ': 'gu', 'げ': 'ge', 'ご': 'go',
        'ざ': 'za', 'じ': 'ji', 'ず': 'zu', 'ぜ': 'ze', 'ぞ': 'zo',
        'だ': 'da', 'ぢ': 'ji', 'づ': 'zu', 'で': 'de', 'ど': 'do',
        'ば': 'ba', 'び': 'bi', 'ぶ': 'bu', 'べ': 'be', 'ぼ': 'bo',
        'ぱ': 'pa', 'ぴ': 'pi', 'ぷ': 'pu', 'ぺ': 'pe', 'ぽ': 'po',
        'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o',
      };
      let res = '';
      for (let i = 0; i < hiraNorm.length; i++) {
        const two = hiraNorm.slice(i, i + 2);
        const ch = hiraNorm[i];
        if (ch === 'っ') {
          const nextRo = kana[hiraNorm.slice(i + 1, i + 3)] || kana[hiraNorm[i + 1]] || '';
          if (nextRo) res += nextRo[0];
          continue;
        }
        if (ch === 'ー') {
          if (res.length) res += res[res.length - 1];
          continue;
        }
        if (kana[two]) { res += kana[two]; i += 1; continue; }
        if (kana[ch]) { res += kana[ch]; continue; }
        res += ch;
      }
      return res;
    }

    // Cyrillic
    if (/[\u0400-\u04FF]/.test(s)) {
      const cy = {
        'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z',
        'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r',
        'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch',
        'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
      };
      return Array.from(s).map((c) => cy[c.toLowerCase()] ?? c).join('');
    }
    return s;
  }

  // ================== BITCHORD GOOGLE TRANSLATION & PHONETIC ROMANIZATION ENGINE ==================
  function stripEmojiChars(str) {
    return String(str || '')
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  const LYR_TRANS_STORE_KEY = 'mp_lyr_tr_v5';
  const LYR_ROM_STORE_KEY = 'mp_lyr_rm_v5';
  const lyrTransMemCache = new Map();
  const lyrGoogleRomMemCache = new Map();
  const lyrTransInFlight = new Map();
  const lyrRomInFlight = new Map();

  function loadBoundLyrCache(storeKey) {
    try {
      const raw = pageWin.localStorage.getItem(storeKey);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }
  function writeBoundLyrCache(storeKey, key, value) {
    try {
      const map = loadBoundLyrCache(storeKey);
      map[key] = { ...value, ts: Date.now() };
      const entries = Object.entries(map);
      if (entries.length > 60) {
        entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
        pageWin.localStorage.setItem(storeKey, JSON.stringify(Object.fromEntries(entries.slice(0, 60))));
      } else {
        pageWin.localStorage.setItem(storeKey, JSON.stringify(map));
      }
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
  }
  let _googleTransCooldownUntil = 0;
  let _googleTransFailStreak = 0;
  async function postFormToGoogleApi(url, params) {
    if (Date.now() < _googleTransCooldownUntil) return null;
    try {
      if (!IS_DESKTOP_EXT && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.nativeHttpPostForm === 'function') {
        const resRaw = await pageWin.AndroidMedia.nativeHttpPostForm(url, JSON.stringify(params));
        const res = typeof resRaw === 'string' ? JSON.parse(resRaw || '{}') : (resRaw || {});
        if (res && res.ok && res.body) { _googleTransFailStreak = 0; return res.body; }
        if (res && Number(res.status) === 429) {
          _googleTransCooldownUntil = Date.now() + 600000;
          return null;
        }
      }
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    try {
      const body = new URLSearchParams(params);
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: body.toString(),
      });
      if (r.ok) { _googleTransFailStreak = 0; return await r.text(); }
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    _googleTransFailStreak++;
    _googleTransCooldownUntil = Date.now() + Math.min(300000, 15000 * _googleTransFailStreak);
    return null;
  }
  function splitBatchMarked(body) {
    return String(body || '').split(/\uE000[^\uE000\uE001]*[\uE000\uE001]/).map((x) => x.trim());
  }
  function buildBatchPayload(texts) {
    return texts.map((txt, idx) => (idx > 0 ? `\n\uE000${String(idx).padStart(4, '0')}\uE001\n${txt}` : txt)).join('');
  }
  function hasNonLatinLettersStr(str) {
    return /[^\u0000-\u024F\d\s\p{P}\p{S}]/u.test(String(str || ''));
  }
  function predominantlyLatinArr(arr) {
    let latin = 0, other = 0;
    for (const ln of arr) {
      for (const ch of String(ln || '')) {
        if (/\p{L}/u.test(ch)) {
          if (/[\u0041-\u024F]/u.test(ch)) latin++;
          else other++;
        }
      }
    }
    return latin > 0 && latin >= other * 4;
  }
  function countUnchangedChars(srcArr, outArr) {
    let sum = 0;
    for (let i = 0; i < srcArr.length; i++) {
      const a = String(srcArr[i] || '').trim().toLowerCase();
      const b = String(outArr[i] || '').trim().toLowerCase();
      if (a && a === b) sum += a.length;
    }
    return sum;
  }
  const LYR_TRANS_LANGS = [
    ['en', 'English'],
    ['hi', 'Hindi'],
    ['es', 'Spanish'],
    ['fr', 'French'],
    ['de', 'German'],
    ['ja', 'Japanese'],
    ['ko', 'Korean'],
    ['pt', 'Portuguese'],
    ['ar', 'Arabic'],
    ['it', 'Italian'],
    ['ru', 'Russian'],
    ['id', 'Indonesian'],
    ['tr', 'Turkish'],
    ['pa', 'Punjabi'],
  ];
  function getLyrTransLang() {
    const code = String(PR.lyrTransLang || 'en').trim().toLowerCase();
    return code || 'en';
  }
  function getLyrTransLangName(code = getLyrTransLang()) {
    const found = LYR_TRANS_LANGS.find(([k]) => k === code);
    return found ? found[1] : code.toUpperCase();
  }
  function getCachedLyricSubLines(trackKey, lines) {
    if (!trackKey || !Array.isArray(lines) || !lines.length) return null;
    if (PR.lyrTranslate) {
      const tl = getLyrTransLang();
      const tKeyLang = `${trackKey}|${tl}`;
      const hit = lyrTransMemCache.get(tKeyLang) || loadBoundLyrCache(LYR_TRANS_STORE_KEY)[tKeyLang];
      if (hit && Array.isArray(hit.lines) && hit.lines.length === lines.length && hit.lines.some((x) => x && x.trim())) {
        if (!lyrTransMemCache.has(tKeyLang)) lyrTransMemCache.set(tKeyLang, hit);
        const lName = getLyrTransLangName(tl);
        return { mode: 'translate', lines: hit.lines, status: hit.sameLang ? `Already in ${lName}` : `Translated to ${lName}` };
      }
    }
    if (PR.lyrRomanize) {
      const hitR = lyrGoogleRomMemCache.get(trackKey) || loadBoundLyrCache(LYR_ROM_STORE_KEY)[trackKey];
      if (hitR && Array.isArray(hitR.lines) && hitR.lines.length === lines.length) {
        if (!lyrGoogleRomMemCache.has(trackKey)) lyrGoogleRomMemCache.set(trackKey, hitR);
        return { mode: 'romanize', lines: hitR.lines, status: '' };
      }
    }
    return null;
  }
  function hasTranslatableLettersStr(s) {
    try { return /\p{L}/u.test(String(s || '')); } catch { return /[A-Za-z0-9\u00C0-\u024F\u0600-\u06FF\u0900-\u0D7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(String(s || '')); }
  }
  async function ensureGoogleRomanizationForLyrics(trackKey, lines) {
    if (!trackKey || !Array.isArray(lines) || !lines.length) return;
    if (lyrGoogleRomMemCache.has(trackKey)) return;
    const disk = loadBoundLyrCache(LYR_ROM_STORE_KEY)[trackKey];
    if (disk && Array.isArray(disk.lines) && disk.lines.length === lines.length) {
      lyrGoogleRomMemCache.set(trackKey, disk);
      return;
    }
    if (lyrRomInFlight.has(trackKey)) return lyrRomInFlight.get(trackKey);
    const texts = lines.map((l) => String(l.s || '').trim());
    if (!texts.some(hasNonLatinLettersStr)) return;
    const fetchRomChunk = async (idxArr) => {
      const chunkTexts = idxArr.map((i) => texts[i]);
      const bodyStr = await postFormToGoogleApi('https://translate.googleapis.com/translate_a/single', {
        client: 'dict-chrome-ex', sl: 'auto', tl: 'en', dt: 'rm', q: buildBatchPayload(chunkTexts),
      });
      if (bodyStr) {
        try {
          const root = JSON.parse(bodyStr);
          const segs = Array.isArray(root?.[0]) ? root[0] : [];
          const joined = segs.map((s) => (s && s[3]) ? String(s[3]) : '').join('');
          const parts = splitBatchMarked(joined);
          if (parts.length === chunkTexts.length) return parts;
        } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
        if (idxArr.length > 1) {
          const mid = Math.ceil(idxArr.length / 2);
          const [a, b] = await Promise.all([fetchRomChunk(idxArr.slice(0, mid)), fetchRomChunk(idxArr.slice(mid))]);
          return [...a, ...b];
        }
      }
      return chunkTexts.map((t) => romanizeLyricLine(t));
    };
    const job = (async () => {
      try {
        const out = new Array(texts.length).fill('');
        const nonEmptyIdx = [];
        texts.forEach((tx, idx) => { if (tx && hasTranslatableLettersStr(tx)) nonEmptyIdx.push(idx); });
        let cursor = 0;
        while (cursor < nonEmptyIdx.length) {
          const chunkIdx = [];
          let chunkChars = 0;
          while (cursor < nonEmptyIdx.length) {
            const idx = nonEmptyIdx[cursor];
            const addLen = texts[idx].length + 8;
            if (chunkIdx.length && chunkChars + addLen > 2400) break;
            chunkIdx.push(idx);
            chunkChars += addLen;
            cursor++;
          }
          const parts = await fetchRomChunk(chunkIdx);
          chunkIdx.forEach((origI, j) => { out[origI] = stripEmojiChars(parts[j] || romanizeLyricLine(texts[origI])); });
        }
        const entry = { lines: out, sourceLang: 'auto' };
        lyrGoogleRomMemCache.set(trackKey, entry);
        writeBoundLyrCache(LYR_ROM_STORE_KEY, trackKey, entry);
        if (currentLyricsKey === trackKey && PR.lyrRomanize) {
          renderLyricsStage(getCurrentTrack());
        }
      } finally {
        lyrRomInFlight.delete(trackKey);
      }
    })();
    lyrRomInFlight.set(trackKey, job);
    return job;
  }
  async function fetchMyMemoryLineTranslation(text, tl) {
    try {
      const q = String(text || '').trim();
      if (!q) return '';
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=autodetect|${encodeURIComponent(tl)}`;
      const r = await fetch(url);
      if (!r.ok) return '';
      const j = await r.json();
      const tr = String(j?.responseData?.translatedText || '').trim();
      if (tr && !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(tr)) return tr;
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    return '';
  }

  async function ensureGoogleTranslationForLyrics(trackKey, lines, forceRetry = false) {
    if (!trackKey || !Array.isArray(lines) || !lines.length) return;
    const tl = getLyrTransLang();
    const storeKey = `${trackKey}|${tl}`;
    if (forceRetry) {
      _googleTransCooldownUntil = 0;
      _googleTransFailStreak = 0;
      lyrTransMemCache.delete(storeKey);
    }
    const existingMem = lyrTransMemCache.get(storeKey);
    if (existingMem && Array.isArray(existingMem.lines) && existingMem.lines.some((x) => x && x.trim())) return;
    const disk = loadBoundLyrCache(LYR_TRANS_STORE_KEY)[storeKey];
    if (!forceRetry && disk && Array.isArray(disk.lines) && disk.lines.length === lines.length && disk.lines.some((x) => x && x.trim())) {
      lyrTransMemCache.set(storeKey, disk);
      return;
    }
    if (lyrTransInFlight.has(storeKey)) return lyrTransInFlight.get(storeKey);
    const texts = lines.map((l) => String(l.s || '').trim());
    const job = (async () => {
      try {
        const out = new Array(texts.length).fill('');
        const nonEmptyIdx = [];
        texts.forEach((tx, idx) => { if (tx && hasTranslatableLettersStr(tx) && !isInstrumentalLyricText(tx)) nonEmptyIdx.push(idx); });
        let detectedSrc = 'auto';
        const translateChunk = async (chunkIdx) => {
          const chunkTexts = chunkIdx.map((i) => texts[i]);
          const payload = chunkTexts.join('\n');
          let bodyStr = await postFormToGoogleApi('https://translate.googleapis.com/translate_a/single', {
            client: 'gtx', sl: 'auto', tl, dt: 't', q: payload,
          });
          if (!bodyStr) {
            bodyStr = await postFormToGoogleApi('https://translate.googleapis.com/translate_a/single', {
              client: 'dict-chrome-ex', sl: 'auto', tl, dt: 't', q: payload,
            });
          }
          let parts = null;
          let srcLang = '';
          if (bodyStr) {
            try {
              const root = JSON.parse(bodyStr);
              const segs = Array.isArray(root?.[0]) ? root[0] : [];
              const joined = segs.map((s) => (s && s[0]) ? String(s[0]) : '').join('');
              srcLang = String(root?.[2] || '').toLowerCase();
              const parsed = joined.split(/\r?\n/).map((x) => x.trim());
              if (parsed.length === chunkTexts.length) parts = parsed;
            } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
          }
          if (!parts && chunkIdx.length > 1) {
            const mid = Math.ceil(chunkIdx.length / 2);
            await translateChunk(chunkIdx.slice(0, mid));
            await translateChunk(chunkIdx.slice(mid));
            return;
          }
          if (!parts || !parts.some((x) => x && x.trim())) {
            const fbOut = new Array(chunkTexts.length).fill('');
            for (let b = 0; b < chunkTexts.length; b += 4) {
              const slice = chunkTexts.slice(b, b + 4);
              const resSlice = await Promise.all(slice.map((lineTxt) => fetchMyMemoryLineTranslation(lineTxt, tl)));
              resSlice.forEach((val, j) => { fbOut[b + j] = val; });
            }
            if (fbOut.some((x) => x && x.trim())) parts = fbOut;
          }
          if (srcLang) detectedSrc = srcLang;
          if (parts) {
            chunkIdx.forEach((origI, j) => { out[origI] = stripEmojiChars(parts[j] || ''); });
          }
        };
        let cursor = 0;
        while (cursor < nonEmptyIdx.length) {
          const chunkIdx = [];
          let chunkChars = 0;
          while (cursor < nonEmptyIdx.length) {
            const idx = nonEmptyIdx[cursor];
            const addLen = texts[idx].length + 2;
            if (chunkIdx.length && (chunkIdx.length >= 16 || chunkChars + addLen > 1200)) break;
            chunkIdx.push(idx);
            chunkChars += addLen;
            cursor++;
          }
          await translateChunk(chunkIdx);
        }
        const hasAny = out.some((x) => x && x.trim());
        const sameLang = Boolean(detectedSrc && detectedSrc.startsWith(tl));
        if (hasAny) {
          const entry = { lines: out, sourceLang: detectedSrc, sameLang, lang: tl };
          lyrTransMemCache.set(storeKey, entry);
          writeBoundLyrCache(LYR_TRANS_STORE_KEY, storeKey, entry);
        }
        if (currentLyricsKey === trackKey && PR.lyrTranslate) {
          renderLyricsStage(getCurrentTrack());
        }
      } finally {
        lyrTransInFlight.delete(storeKey);
      }
    })();
    lyrTransInFlight.set(storeKey, job);
    return job;
  }

  const pendingLyrCbs = new Map();
  let currentLyricsKey = '';
  let lyricsRequestToken = 0;
  let LY = [];
  let activeLyricIdx = -1;

  pageWin.__bcOnLyricsResult = function (callbackId, rawJson) {
    const cb = pendingLyrCbs.get(callbackId);
    if (!cb) return;
    pendingLyrCbs.delete(callbackId);
    try {
      cb(rawJson ? JSON.parse(rawJson) : null);
    } catch {
      cb(null);
    }
  };

  function isSyncedText(raw) {
    return /\[\d{1,2}:\d{2}(?:\.\d+)?\]/.test(raw || '');
  }

  let lyricRafId = 0;
  let lastInterpolatedPos = 0;
  let lastInterpolatedWallMs = 0;
  let lastObservedRawPos = -1;

  function parseLrcTime(minStr, secStr) {
    return parseInt(minStr, 10) * 60 + parseFloat(secStr);
  }

  function buildLineWords(lineText, lineStart, lineEnd, explicitTags) {
    const rawWords = lineText.split(/\s+/).filter(Boolean);
    if (!rawWords.length) return [];
    if (explicitTags && explicitTags.length >= 2 && lineStart !== null) {
      return explicitTags.map((wt, idx) => {
        const nextWt = idx + 1 < explicitTags.length ? explicitTags[idx + 1].t : (lineEnd || wt.t + 0.6);
        return {
          w: wt.w,
          t0: wt.t,
          t1: Math.max(wt.t + 0.14, nextWt),
        };
      });
    }
    if (lineStart === null) {
      return rawWords.map((w) => ({ w, t0: null, t1: null }));
    }
    const span = Math.max(0.8, Math.min(7.5, ((lineEnd != null ? lineEnd : lineStart + 3.6) - lineStart) * 0.92));
    const weights = rawWords.map((w) => Math.max(2, w.length) + 1.5);
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let cursor = lineStart + 0.04;
    return rawWords.map((w, idx) => {
      const durW = (weights[idx] / totalWeight) * span;
      const item = { w, t0: cursor, t1: cursor + Math.max(0.14, durW) };
      cursor += durW;
      return item;
    });
  }

  function getActiveLyricOffset(t) {
    const tr = t || getCurrentTrack();
    if (tr) {
      const k = `off:${lyricsTrackKey(tr) || `${tr.title}|${tr.artist || ''}`}`;
      if (typeof lyrOverrides[k] === 'number' && isFinite(lyrOverrides[k])) return lyrOverrides[k];
    }
    return Number(S.off ?? PR.lyrOff ?? 0) || 0;
  }

  function setActiveLyricOffset(t, nextVal) {
    const clean = Math.max(-5, Math.min(5, Math.round((Number(nextVal) || 0) * 10) / 10));
    const tr = t || getCurrentTrack();
    if (tr) {
      const k = `off:${lyricsTrackKey(tr) || `${tr.title}|${tr.artist || ''}`}`;
      lyrOverrides[k] = clean;
      saveLyrOverrides();
    }
    S.off = clean;
    PR.lyrOff = clean;
    savePR();
    syncLyricsHighlight(true);
    return clean;
  }

  function getLyricsSpotifyTrackId(t) {
    const tr = t || getCurrentTrack();
    if (!tr) return '';
    const can = canonicalSpotifyTrackUri(tr.uri || tr.id || '');
    const id = can ? can.split(':').pop() : String(tr.id || '');
    return /^[a-zA-Z0-9]{22}$/.test(id) ? id : '';
  }

  function getPlainLyricsText() {
    if (Array.isArray(LY) && LY.length) {
      return LY.map((l) => l.s).filter((s) => s && !/^null$/i.test(s) && s !== '♪').join('\n');
    }
    return '';
  }

  function isGarbageLyricLine(txt) {
    const s = String(txt || '').trim();
    if (!s) return true;
    const low = s.toLowerCase();
    if (low === 'null' || low === 'undefined' || low === '(null)' || low === '[null]') return true;
    return /^(?:\[by:|作[词曲]\s*[:：]|编曲\s*[:：]|混音\s*[:：]|母带\s*[:：]|制作人?\s*[:：]|录音\s*[:：]|和声\s*[:：]|监制\s*[:：]|统筹\s*[:：]|出品\s*[:：]|翻译\s*[:：])/i.test(s);
  }

  function parseLyrics(raw) {
    const cleanLines = String(raw || '')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => !isGarbageLyricLine(s));
    const parsedTimed = [];
    for (const l of cleanLines) {
      const m = /^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\]\s*(.*)/.exec(l);
      if (!m) continue;
      const t = parseLrcTime(m[1], m[2]);
      let body = (m[3] || '').trim();
      const explicitWords = [];
      const tagRe = /<(\d{1,2}):(\d{2}(?:\.\d+)?)>([^<]*)/g;
      let tm;
      while ((tm = tagRe.exec(body)) !== null) {
        const wt = parseLrcTime(tm[1], tm[2]);
        const seg = tm[3].trim();
        if (seg && !isGarbageLyricLine(seg)) {
          for (const subW of seg.split(/\s+/).filter(Boolean)) {
            explicitWords.push({ t: wt, w: subW });
          }
        }
      }
      body = body.replace(/<\d{1,2}:\d{2}(?:\.\d+)?>/g, '').replace(/\s+/g, ' ').trim();
      if (isGarbageLyricLine(body)) {
        if (m[3] && m[3].trim()) continue;
        parsedTimed.push({ t, s: '♪', explicitWords });
        continue;
      }
      parsedTimed.push({ t, s: body, explicitWords });
    }

    if (parsedTimed.length >= 2) {
      parsedTimed.sort((a, b) => a.t - b.t);
      const withBreaks = [];
      for (let i = 0; i < parsedTimed.length; i++) {
        const curLine = parsedTimed[i];
        withBreaks.push(curLine);
        const nxtLine = parsedTimed[i + 1];
        // Insert an instrumental pause marker so long musical breaks don't freeze/drift lyrics.
        if (nxtLine && (nxtLine.t - curLine.t) >= 6.5 && curLine.s !== '♪') {
          const breakT = Math.round((curLine.t + Math.min(4.8, (nxtLine.t - curLine.t) * 0.45)) * 100) / 100;
          if (breakT < nxtLine.t - 1.2) {
            withBreaks.push({ t: breakT, s: '• • • •', explicitWords: [] });
          }
        }
      }
      return withBreaks.map((line, idx) => {
        const nextT = idx + 1 < withBreaks.length ? withBreaks[idx + 1].t : line.t + 4.2;
        return {
          t: line.t,
          endT: Math.max(line.t + 0.5, Math.min(nextT, line.t + 6.0)),
          s: line.s,
          words: buildLineWords(line.s, line.t, nextT, line.explicitWords),
        };
      });
    }

    const plainLines = cleanLines.filter((s) => !isGarbageLyricLine(s));
    return plainLines.map((s) => ({
      t: null,
      endT: null,
      s,
      words: buildLineWords(s, null, null, null),
    }));
  }

  async function querySpotifyColorLyrics(trackId, title, artist) {
    if (!trackId || !/^[a-zA-Z0-9]{22}$/.test(trackId)) return null;
    if (AUTH.isAnonymous === true && !AUTH.accessToken) return null;
    const tok = AUTH.accessToken || (await ensureToken());
    if (!tok) return null;
    await ensureClientToken();
    try {
      const res = await pageFetch(
        `https://spclient.wg.spotify.com/color-lyrics/v2/track/${encodeURIComponent(trackId)}?format=json&market=from_token`,
        {
          headers: {
            ...spHeaders(false),
            'app-platform': 'WebPlayer',
          },
        }
      );
      if (!res || !res.ok) return null;
      const data = await res.json();
      const lyr = data?.lyrics;
      const lines = Array.isArray(lyr?.lines) ? lyr.lines : [];
      if (!lines.length) return null;
      const isSynced = lyr.syncType === 'LINE_SYNCED' || lyr.syncType === 'SYLLABLE_SYNCED';
      const formatted = [];
      for (const ln of lines) {
        const words = String(ln?.words ?? '').trim();
        if (isGarbageLyricLine(words)) continue;
        if (isSynced && ln.startTimeMs !== undefined && ln.startTimeMs !== null) {
          const ms = Math.max(0, Number(ln.startTimeMs) || 0);
          const mins = Math.floor(ms / 60000);
          const secs = ((ms % 60000) / 1000).toFixed(2).padStart(5, '0');
          formatted.push(`[${String(mins).padStart(2, '0')}:${secs}] ${words}`);
        } else {
          formatted.push(words);
        }
      }
      const text = formatted.join('\n').trim();
      if (!text) return null;
      const firstClean = formatted[0].replace(/^\[[^\]]+\]\s*/, '').trim();
      return {
        provider: 'spotify',
        label: 'Spotify',
        title: title || 'Spotify Track',
        artist: artist || '',
        synced: isSynced && isSyncedText(text),
        preview: firstClean,
        text,
      };
    } catch {
      return null;
    }
  }

  async function queryLyricsProvider(provider, title, artist, opts = {}) {
    if (!title) return { ok: false, candidates: [] };
    const prov = provider || 'auto';
    const curTr = getCurrentTrack();
    const explicitId = opts.trackId || (curTr && curTr.title === title ? getLyricsSpotifyTrackId(curTr) : '');

    const wantSpotify = prov === 'auto' || prov === 'all' || prov === 'spotify';
    const spPromise = wantSpotify && explicitId
      ? querySpotifyColorLyrics(explicitId, title, artist || '')
      : Promise.resolve(null);

    if (prov === 'spotify') {
      const spCand = await spPromise;
      const candidates = spCand ? [spCand] : [];
      return {
        ok: candidates.length > 0,
        provider: 'spotify',
        label: spCand?.label || '',
        text: spCand?.text || '',
        candidates,
      };
    }

    const fetchNative = async () => {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.fetchLyricsFromProvider === 'function') {
        return new Promise((resolve) => {
          const cid = 'lyr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          pendingLyrCbs.set(cid, (res) => resolve(res || { ok: false, candidates: [] }));
          try {
            pageWin.AndroidMedia.fetchLyricsFromProvider(prov, title, artist || '', cid);
          } catch {
            pendingLyrCbs.delete(cid);
            resolve({ ok: false, candidates: [] });
          }
          setTimeout(() => {
            if (pendingLyrCbs.has(cid)) {
              pendingLyrCbs.delete(cid);
              resolve({ ok: false, candidates: [] });
            }
          }, prov === 'all' ? 4500 : 3200);
        });
      }

      const candidates = [];
      const want = (p) => prov === 'auto' || prov === 'all' || prov === p;
      const jobs = [];
      if (want('lyricsplus')) {
        jobs.push((async () => {
          for (const host of ['https://lyricsplus.binimum.org', 'https://lyricsplus.prjktla.workers.dev']) {
            try {
              const u = `${host}/v2/lyrics/get?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist || '')}&source=apple,lyricsplus,musixmatch,spotify`;
              const r = await window.fetch(u);
              if (!r.ok) continue;
              const d = await r.json();
              if (Array.isArray(d?.lyrics) && d.lyrics.length) {
                const lines = d.lyrics.map((ln) => {
                  const ms = Number(ln.startTime ?? ln.time ?? -1);
                  const txt = String(ln.text || '').trim();
                  if (!txt) return '';
                  if (ms >= 0) {
                    const m = Math.floor(ms / 60000);
                    const s = Math.floor((ms % 60000) / 1000);
                    const cs = Math.floor((ms % 1000) / 10);
                    return `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}]${txt}`;
                  }
                  return txt;
                }).filter(Boolean).join('\n');
                if (lines) {
                  candidates.push({ provider: 'lyricsplus', label: 'LyricsPlus', title, artist: artist || '', synced: true, preview: lines.split('\n')[0].replace(/^\[[^\]]+\]\s*/, ''), text: lines });
                  return;
                }
              }
            } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
          }
        })());
      }
      if (want('betterlyrics') || want('binilyrics')) {
        jobs.push((async () => {
          try {
            const pParam = prov === 'binilyrics' ? '&provider=binilyrics' : '';
            const u = `https://unison.betterlyrics.org/lyrics?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist || '')}${pParam}`;
            const r = await window.fetch(u);
            if (r.ok) {
              const d = await r.json();
              const raw = String(d?.data?.lyrics || d?.lyrics || '').trim();
              if (raw) {
                const plain = raw.includes('<p') ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : raw;
                candidates.push({ provider: prov === 'binilyrics' ? 'binilyrics' : 'betterlyrics', label: prov === 'binilyrics' ? 'lrc.red (BiniLyrics)' : 'BetterLyrics', title, artist: artist || '', synced: /\[\d{1,2}:\d{2}/.test(plain), preview: plain.split('\n')[0], text: plain });
              }
            }
          } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
        })());
      }
      if (want('lrclib')) {
        jobs.push((async () => {
          try {
            const u = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist || '')}&track_name=${encodeURIComponent(title)}`;
            const r = await window.fetch(u);
            if (r.ok) {
              const d = await r.json();
              const sTxt = d.syncedLyrics && d.syncedLyrics !== 'null' ? String(d.syncedLyrics).trim() : '';
              const pTxt = d.plainLyrics && d.plainLyrics !== 'null' ? String(d.plainLyrics).trim() : '';
              const txt = sTxt || pTxt;
              if (txt) {
                candidates.push({
                  provider: 'lrclib',
                  label: 'LRCLIB',
                  title: d.trackName || title,
                  artist: d.artistName || artist,
                  synced: Boolean(sTxt),
                  preview: txt.split('\n')[0].replace(/^\[[^\]]+\]\s*/, ''),
                  text: txt,
                });
                if (sTxt && prov !== 'all') return;
              }
            }
          } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
          try {
            const u = `https://lrclib.net/api/search?q=${encodeURIComponent((title + ' ' + (artist || '')).trim())}`;
            const r = await window.fetch(u);
            if (r.ok) {
              const arr = await r.json();
              if (Array.isArray(arr)) {
                for (const d of arr.slice(0, 3)) {
                  const sTxt = d.syncedLyrics && d.syncedLyrics !== 'null' ? String(d.syncedLyrics).trim() : '';
                  const pTxt = d.plainLyrics && d.plainLyrics !== 'null' ? String(d.plainLyrics).trim() : '';
                  const txt = sTxt || pTxt;
                  if (txt && !candidates.some((c) => c.text === txt)) {
                    candidates.push({
                      provider: 'lrclib',
                      label: 'LRCLIB',
                      title: d.trackName || title,
                      artist: d.artistName || artist,
                      synced: Boolean(sTxt),
                      preview: txt.split('\n')[0].replace(/^\[[^\]]+\]\s*/, ''),
                      text: txt,
                    });
                  }
                }
              }
            }
          } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
        })());
      }
      if (want('lyrics.ovh') && artist) {
        jobs.push((async () => {
          try {
            const u = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
            const r = await window.fetch(u);
            if (r.ok) {
              const d = await r.json();
              const txt = d.lyrics && d.lyrics !== 'null' ? String(d.lyrics).trim() : '';
              if (txt) {
                candidates.push({
                  provider: 'lyrics.ovh',
                  label: 'Lyrics.ovh',
                  title,
                  artist,
                  synced: false,
                  preview: txt.split('\n')[0],
                  text: txt,
                });
              }
            }
          } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
        })());
      }
      await Promise.allSettled(jobs);
      candidates.sort((a, b) => (b.synced ? 1 : 0) - (a.synced ? 1 : 0));
      return { ok: candidates.length > 0, candidates };
    };

    const [spCand, nativeRes] = await Promise.all([spPromise, fetchNative()]);
    const rawNative = Array.isArray(nativeRes?.candidates) ? nativeRes.candidates : [];
    const candidates = [];
    if (spCand && spCand.synced) candidates.push(spCand);
    for (const c of rawNative) {
      if (c && c.text && !isGarbageLyricLine(c.text) && !candidates.some((x) => x.text === c.text)) {
        candidates.push(c);
      }
    }
    if (spCand && !spCand.synced && !candidates.some((x) => x.text === spCand.text)) {
      const insertAt = candidates.findIndex((c) => !c.synced);
      if (insertAt < 0) candidates.push(spCand);
      else candidates.splice(insertAt, 0, spCand);
    }
    const best = candidates[0] || null;
    return {
      ok: Boolean(best),
      provider: best?.provider || prov,
      label: best?.label || '',
      text: best?.text || '',
      candidates,
    };
  }

  /* ================== CHORDLY LYRICS RENDERING & WORD SYNC ================== */
  function trackColors(t) {
    const cov = t?.cover || '';
    if (cov && typeof coverColorCache !== 'undefined' && coverColorCache.has(cov)) {
      const hit = coverColorCache.get(cov);
      if (hit && hit.c1 && hit.c2) return [hit.c1, hit.c2];
    }
    if (cov && typeof artHueCache !== 'undefined' && artHueCache.has(cov)) {
      const h = artHueCache.get(cov);
      return [`hsl(${h},48%,36%)`, `hsl(${(h + 24) % 360},36%,18%)`];
    }
    return ['#282b36', '#161822'];
  }

  function setDataAttr(node, name, val) {
    if (!node) return;
    if (node.dataset) node.dataset[name] = String(val);
    if (typeof node.setAttribute === 'function') node.setAttribute(`data-${name}`, String(val));
  }

  function applyChordlyPalette(c1, c2) {
    const app = document.getElementById('app');
    if (app) {
      app.style.setProperty('--c1', c1);
      app.style.setProperty('--c2', c2);
    }
    const nLyr = document.getElementById('sp-norm-lyrics');
    if (nLyr) {
      nLyr.style.setProperty('--c1', c1);
      nLyr.style.setProperty('--c2', c2);
    }
  }

  function buildLyricsOptionsBar(t, opts = {}) {
    const isNorm = Boolean(PR.peekWeb);
    const chipCls = 'mp-lyr-pill';
    const curOff = getActiveLyricOffset(t);
    const curSize = PR.lyrSize || 'md';
    const sizeNext = curSize === 'sm' ? 'md' : curSize === 'md' ? 'lg' : 'sm';
    const sizeLabel = curSize === 'sm' ? 'Text: S' : curSize === 'lg' ? 'Text: L' : 'Text: M';
    const autoOn = PR.lyrAutoScroll !== false;

    const decBtn = el('button', { type: 'button', className: chipCls, text: '-0.5s' });
    decBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const n = setActiveLyricOffset(t, getActiveLyricOffset(t) - 0.5);
      offBtn.textContent = `Sync ${n > 0 ? '+' : ''}${n.toFixed(1).replace(/\.0$/, '')}s`;
    });

    const offBtn = el('button', {
      type: 'button',
      className: `${chipCls}${curOff !== 0 ? ' on' : ''}`,
      text: curOff === 0 ? 'Sync 0s' : `Sync ${curOff > 0 ? '+' : ''}${curOff.toFixed(1).replace(/\.0$/, '')}s`,
    });
    offBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setActiveLyricOffset(t, 0);
      offBtn.textContent = 'Sync 0s';
      offBtn.classList.remove('on');
      toast('Lyrics sync reset to 0s');
    });

    const incBtn = el('button', { type: 'button', className: chipCls, text: '+0.5s' });
    incBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const n = setActiveLyricOffset(t, getActiveLyricOffset(t) + 0.5);
      offBtn.textContent = `Sync ${n > 0 ? '+' : ''}${n.toFixed(1).replace(/\.0$/, '')}s`;
      offBtn.classList.toggle('on', n !== 0);
    });

    const sizeBtn = el('button', { type: 'button', className: chipCls, text: sizeLabel });
    sizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      PR.lyrSize = sizeNext;
      savePR();
      renderLyricsStage();
      toast(`Lyrics text size: ${PR.lyrSize.toUpperCase()}`);
    });

    const scrollBtn = el('button', {
      type: 'button',
      className: `${chipCls}${autoOn ? ' on' : ''}`,
      text: autoOn ? 'Auto-scroll: On' : 'Auto-scroll: Off',
    });
    scrollBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      PR.lyrAutoScroll = !(PR.lyrAutoScroll !== false);
      savePR();
      renderLyricsStage();
      toast(`Auto-scroll ${PR.lyrAutoScroll !== false ? 'enabled' : 'paused'}`);
    });

    const copyBtn = el('button', { type: 'button', className: chipCls, text: 'Copy' });
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const plain = getPlainLyricsText();
      if (!plain) return toast('No lyrics to copy');
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(`${t?.title || ''}${t?.artist ? ` - ${t.artist}` : ''}\n\n${plain}`);
          toast('Lyrics copied');
          return;
        }
      } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
      toast('Copy unavailable on this device');
    });

    const srcBtn = el('button', { type: 'button', className: chipCls, text: opts.sourceText || 'Change Source / Search' });
    srcBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openLyricsChooserSheet();
    });

    const romOn = Boolean(PR.lyrRomanize);
    const romBtn = el('button', {
      type: 'button',
      className: `${chipCls}${romOn ? ' on' : ''}`,
      text: romOn ? 'Romanize: On' : 'Romanize',
    });
    romBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      PR.lyrRomanize = !PR.lyrRomanize;
      if (PR.lyrRomanize) PR.lyrTranslate = false;
      savePR();
      renderLyricsStage(t);
      if (PR.lyrRomanize && currentLyricsKey && LY.length) ensureGoogleRomanizationForLyrics(currentLyricsKey, LY);
      // Keep romanization toggle quiet (no "Romanized pronunciation" text)
    });

    const trOn = Boolean(PR.lyrTranslate);
    const trBtn = el('button', {
      type: 'button',
      className: `${chipCls}${trOn ? ' on' : ''}`,
      text: trOn ? 'Translate: On' : 'Translate',
    });
    trBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      PR.lyrTranslate = !PR.lyrTranslate;
      if (PR.lyrTranslate) PR.lyrRomanize = false;
      savePR();
      renderLyricsStage(t);
      if (PR.lyrTranslate && currentLyricsKey && LY.length) ensureGoogleTranslationForLyrics(currentLyricsKey, LY, true);
      toast(PR.lyrTranslate ? `Translating to ${getLyrTransLangName()}…` : 'Translation off');
    });

    const barItems = [srcBtn, romBtn, trBtn, decBtn, offBtn, incBtn, sizeBtn, scrollBtn, copyBtn];
    if (typeof getCanvasVideoInfoForCurrent === 'function') {
      const cvInfo = getCanvasVideoInfoForCurrent({ ignoreToggle: true });
      const hasVid = Boolean(cvInfo && cvInfo.hasVideo);
      const hasVisual = hasVid;
      const prefKey = IS_DESKTOP_EXT ? 'desktopCanvasVideo' : 'mobileCanvaEnabled';
      const vidOn = Boolean(hasVisual && PR[prefKey] !== false);
      const mvBtn = el('button', {
        type: 'button',
        className: `${chipCls} mp-lyr-mv-pill${vidOn ? ' on' : ''}`,
        disabled: !hasVisual,
        style: hasVisual ? '' : 'opacity:0.38;cursor:not-allowed;pointer-events:none',
        title: hasVisual ? 'Toggle Music Video / Canva' : 'No Music Video or Canva available for this song',
        text: hasVisual ? (vidOn ? 'Canva / Video: On' : 'Canva / Video: Off') : 'Canva / Video: Unavailable',
      });
      mvBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!hasVisual) return;
        PR[prefKey] = !(PR[prefKey] !== false);
        if (!IS_DESKTOP_EXT && PR[prefKey] !== false) {
          PR.landscapeCanvaLyrics = true;
        }
        savePR();
        const nextOn = PR[prefKey] !== false;
        mvBtn.classList.toggle('on', nextOn);
        mvBtn.textContent = nextOn ? 'Canva / Video: On' : 'Canva / Video: Off';
        if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi?.onUpdateUI) pageWin.__mpDesktopUi.onUpdateUI();
        else updateUI();
        toast(nextOn ? 'Music Video / Canva On' : 'Music Video / Canva Off');
      });
      barItems.push(mvBtn);
    }

    return el('div', {
      className: 'mp-lyr-bar',
      'data-norm': isNorm ? '1' : '0',
    }, barItems);
  }

  function renderLyricsTarget(container, opts = {}) {
    if (!container) return;
    clearEl(container);
    container._lyrRows = null;
    container._lastActiveIdx = -1;
    container.dataset.lyrSize = PR.lyrSize || 'md';
    container.dataset.lyrMode = PR.lyrDisplayMode || 'word';
    container.dataset.lyrAnim = PR.lyrWordAnim !== false ? '1' : '0';
    container.dataset.lyrShine = PR.lyrShine !== false ? '1' : '0';
    const t = (opts && opts.track && opts.track.title) ? opts.track : getCurrentTrack();
    if (!t) return;
    const key = `${t.title}|${t.artist || ''}`;
    const fullKey = lyricsTrackKey(t) || key;
    const picked = lyrOverrides[key];
    const cached = lyrCache.get(fullKey) || lyrCache.get(key);
    const activeRaw = picked?.text || cached?.text || '';
    const staleLyricLines = Boolean(currentLyricsKey && currentLyricsKey !== key && currentLyricsKey !== fullKey);

    if (!activeRaw.trim() || !LY.length || staleLyricLines) {
      const btn = el('button', {
        type: 'button',
        className: opts.emptyBtnClass || 'ch-btn',
        text: 'Search & Choose Lyrics',
      });
      btn.addEventListener('click', () => openLyricsChooserSheet());
      container.appendChild(
        el('div', { className: opts.emptyClass || 'ch-lyr-empty' }, [
          el('p', { style: 'margin-bottom:14px;opacity:.72', text: 'No lyrics found for this song yet.' }),
          btn,
        ])
      );
      return;
    }

    const lineClass = opts.lineClass || 'ln';
    const doRom = Boolean(PR.lyrRomanize);
    const doTrans = Boolean(PR.lyrTranslate);
    const lyrMode = PR.lyrDisplayMode || 'word';
    const cacheKey = fullKey || key;
    if (doTrans && cacheKey && LY.length) ensureGoogleTranslationForLyrics(cacheKey, LY);
    else if (doRom && cacheKey && LY.length) ensureGoogleRomanizationForLyrics(cacheKey, LY);
    const subPack = (doTrans || doRom) ? getCachedLyricSubLines(cacheKey, LY) : null;
    try {
      const tb = document.getElementById('mp-lyr-trans-btn');
      const st = document.getElementById('mp-lyr-status-lbl');
      if (tb) tb.classList.toggle('on', doTrans);
      if (st) {
        const msg = doTrans ? (subPack?.status || `Translating to ${getLyrTransLangName()}…`) : '';
        st.textContent = stripEmojiChars(msg);
        st.classList.toggle('show', Boolean(msg));
      }
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    const frag = document.createDocumentFragment();
    LY.forEach((line, lIdx) => {
      const words = line.words && line.words.length ? line.words : [{ w: line.s, t0: line.t, t1: line.endT }];
      const rawOgStr = words.map((wObj) => wObj.w).join(' ');
      const plainOgStr = stripEmojiChars(rawOgStr) || rawOgStr;
      let subStr = subPack?.lines?.[lIdx] || '';
      if (!subStr && doRom && !doTrans && hasNonLatinLettersStr(plainOgStr)) {
        subStr = romanizeLyricLine(plainOgStr);
      }
      const cleanedSub = stripEmojiChars(subStr);
      const romMain = (doRom && !doTrans && cleanedSub) ? cleanedSub : '';
      const displayOgStr = romMain || plainOgStr;
      const cleanSub = (!romMain && cleanedSub && cleanedSub.toLowerCase() !== plainOgStr.trim().toLowerCase()) ? cleanedSub : '';
      const isBreakLine = isInstrumentalLyricText(displayOgStr);
      const ogEl = isBreakLine
        ? el('div', { className: 'ln-og ln-og-dots' }, [makeLyricDotsEl()])
        : el('div', { className: 'ln-og', text: displayOgStr });
      const children = [ogEl];
      if (cleanSub) children.push(el('div', { className: 'ln-sub', text: cleanSub }));
      const btn = el('button', {
        type: 'button',
        className: `${lineClass}${line.t === null ? ' plain' : ''}`,
        'data-li': String(lIdx),
      }, children);
      btn._ogEl = ogEl;
      btn._isBreakLine = isBreakLine;
      btn._plainText = displayOgStr;
      btn._isRomanizedMain = Boolean(romMain);
      btn._subText = cleanSub;
      btn._lineData = line;
      btn.addEventListener('click', () => {
        if (line.t !== null) {
          haptic('light');
          doSeek(Math.max(0, line.t - getActiveLyricOffset(t)));
          // Never wake idle controls automatically when lyrics sub-status resolves
        }
      });
      frag.appendChild(btn);
    });
    container._lyrConfigKey = `${lyrMode}|${doRom ? 1 : 0}|${doTrans ? 1 : 0}`;
    container.appendChild(frag);
    container._lyrRows = Array.from(container.querySelectorAll('.ln'));
    container._lastActiveIdx = -1;

    const provLabel = picked?.label || cached?.label || 'Spotify / LRCLIB';
    if (!opts.compact) {
      container.appendChild(buildLyricsOptionsBar(t, { sourceText: `Source: ${provLabel} · Change` }));
    } else {
      const crBtn = el('button', {
        type: 'button',
        className: opts.crClass || 'cr',
        text: `Lyrics via ${provLabel} · Change`,
      });
      crBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openLyricsChooserSheet();
      });
      container.appendChild(crBtn);
    }
  }

  function renderNormalNpLyricsPreview(prevEl, centerIdx = activeLyricIdx, fallbackMsg = '') {
    if (!prevEl) return;
    const len = Array.isArray(LY) ? LY.length : 0;
    if (!len) {
      const msg = fallbackMsg || (getCurrentTrack() ? 'Tap to view synced lyrics' : '');
      if (prevEl.dataset.stateKey === `empty:${msg}`) return;
      prevEl.dataset.stateKey = `empty:${msg}`;
      clearEl(prevEl);
      if (msg) prevEl.appendChild(el('div', { className: 'spn-lyr-line empty', text: msg }));
      return;
    }
    const cur = centerIdx >= 0 && centerIdx < len ? centerIdx : 0;
    const count = Math.min(5, len);
    const start = Math.max(0, Math.min(cur, len - count));
    const end = Math.min(len, start + count);
    const stateKey = `${len}|${start}|${cur}|${LY[start]?.s || ''}|${LY[cur]?.s || ''}`;
    if (prevEl.dataset.stateKey === stateKey && prevEl.childElementCount === (end - start)) return;
    prevEl.dataset.stateKey = stateKey;
    clearEl(prevEl);
    for (let i = start; i < end; i++) {
      const cls = i === cur ? 'spn-lyr-line cur' : (i < cur ? 'spn-lyr-line' : 'spn-lyr-line next');
      prevEl.appendChild(el('div', { className: cls, text: LY[i]?.s || '' }));
    }
  }

  function clearLyricsContainersForLoading(statusMsg = 'Searching online lyrics…') {
    const boxes = [
      ['lyr', 'ch-lyr-empty', true],
      ['sp-norm-lyrics-list', 'spn-lyr-empty', false],
      ['spn-npv-lyr-list', 'spn-lyr-empty', false],
      ['spn-lbody', 'spn-empty', true],
    ];
    for (const [id, cls, wrapP] of boxes) {
      const node = document.getElementById(id);
      if (!node) continue;
      clearEl(node);
      try { node.scrollTop = 0; } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
      if (wrapP) {
        node.appendChild(el('div', { className: cls }, [el('p', { style: 'opacity:.72', text: statusMsg })]));
      } else {
        node.appendChild(el('div', { className: cls, text: statusMsg }));
      }
    }
    const clBtn = document.getElementById('cl');
    if (clBtn) clBtn.textContent = statusMsg;
    const npPrev = document.getElementById('spn-np-lyr-prev');
    if (npPrev) renderNormalNpLyricsPreview(npPrev, -1, statusMsg);
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onLyricsLoading === 'function') {
      try { pageWin.__mpDesktopUi.onLyricsLoading(statusMsg); } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    }
  }

  function resetLyricsForTrackSwitch(targetTrack) {
    const reqTok = ++lyricsRequestToken;
    activeLyricIdx = -1;
    lastObservedRawPos = -1;
    lastInterpolatedPos = 0;
    lastInterpolatedWallMs = Date.now();
    const tr = targetTrack && targetTrack.title ? targetTrack : null;
    if (tr) {
      const titleArtistKey = `${tr.title}|${tr.artist || ''}`;
      const fullKey = lyricsTrackKey(tr) || titleArtistKey;
      if (SPN.lyricsOpen) {
        const lyrTitle = document.getElementById('spn-lyr-title');
        const lyrArtist = document.getElementById('spn-lyr-artist');
        if (lyrTitle) lyrTitle.textContent = tr.title || 'Lyrics';
        if (lyrArtist) lyrArtist.textContent = tr.artist || 'Spotify';
      }
      const cached = lyrOverrides[titleArtistKey] || lyrCache.get(fullKey) || lyrCache.get(titleArtistKey);
      const inlineLyricsText = (!cached || !cached.text) && typeof tr.lyrics === 'string' && tr.lyrics.trim() ? tr.lyrics : '';
      const activeText = cached?.text || inlineLyricsText;
      if (activeText) {
        if (inlineLyricsText) {
          const hasTs = /\[\d+:\d+/.test(inlineLyricsText);
          const inlineCand = { text: inlineLyricsText, label: 'Embedded', synced: hasTs };
          const inlineEntry = { ...inlineCand, candidates: [inlineCand] };
          lyrCache.set(fullKey, inlineEntry);
          lyrCache.set(titleArtistKey, inlineEntry);
        }
        currentLyricsKey = fullKey;
        LY = parseLyrics(activeText);
        if (SPN.lyricsOpen || IS_DESKTOP_EXT || document.getElementById('full')?.classList.contains('open')) {
          renderLyricsStage(tr);
        }
        return;
      }
      currentLyricsKey = fullKey;
      LY = [];
      clearLyricsContainersForLoading('Searching online lyrics…');
      ensureLyricsForCurrent(false, tr, reqTok);
      return;
    }
    currentLyricsKey = '';
    LY = [];
    clearLyricsContainersForLoading('Searching online lyrics…');
  }

  function renderLyricsStage(explicitTrack = null) {
    activeLyricIdx = -1;
    const t = (explicitTrack && explicitTrack.title) ? explicitTrack : getCurrentTrack();
    const key = t ? `${t.title}|${t.artist || ''}` : '';
    const fullKey = t ? (lyricsTrackKey(t) || key) : '';
    const picked = key ? lyrOverrides[key] : null;
    const cached = fullKey ? (lyrCache.get(fullKey) || lyrCache.get(key)) : null;
    const activeRaw = picked?.text || cached?.text || '';
    LY = activeRaw.trim() ? parseLyrics(activeRaw) : [];

    const lyrBox = document.getElementById('lyr');
    renderLyricsTarget(lyrBox, {
      track: t,
      lineClass: 'ln',
      crClass: 'cr',
      emptyClass: 'ch-lyr-empty',
      emptyBtnClass: 'ch-btn',
    });
    if (lyrBox) try { lyrBox.scrollTop = 0; } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }

    ensureOfflineLyricsLoaded();
    const clBtn = document.getElementById('cl');
    if (clBtn) {
      clBtn.textContent = LY.length ? (isInstrumentalLyricText(LY[0].s) ? '• • •' : LY[0].s) : (t ? 'Tap to load lyrics' : '');
    }
    const npPrev = document.getElementById('spn-np-lyr-prev');
    if (npPrev) {
      renderNormalNpLyricsPreview(npPrev, activeLyricIdx, t ? 'Tap to view synced lyrics' : '');
    }

    const normList = document.getElementById('sp-norm-lyrics-list');
    if (normList) {
      renderLyricsTarget(normList, {
        track: t,
        lineClass: 'spn-ln ln',
        crClass: 'spn-cr',
        emptyClass: 'spn-lyr-empty',
        emptyBtnClass: 'spn-green-btn',
      });
    }

    const npvMiniList = document.getElementById('spn-npv-lyr-list');
    if (npvMiniList) {
      renderLyricsTarget(npvMiniList, {
        track: t,
        lineClass: 'spn-ln ln',
        crClass: 'spn-cr',
        emptyClass: 'spn-lyr-empty',
        emptyBtnClass: 'spn-pill-btn',
        compact: true,
      });
    }

    const spnLbody = document.getElementById('spn-lbody');
    if (spnLbody) {
      renderLyricsTarget(spnLbody, {
        track: t,
        lineClass: 'spn-ll ln',
        crClass: 'spn-cr',
        emptyClass: 'spn-empty',
        emptyBtnClass: 'spn-green-btn',
      });
      try { spnLbody.scrollTop = 0; } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    }

    syncLyricsHighlight(true);
    ensureLyricWordLoop();
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onLyricsReady === 'function') {
      try { pageWin.__mpDesktopUi.onLyricsReady(t, LY); } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    }
  }

  async function ensureLyricsForCurrent(force = false, explicitTrack = null, existingTok = 0) {
    ensureOfflineLyricsLoaded();
    const t = explicitTrack && explicitTrack.title ? explicitTrack : getCurrentTrack();
    if (!t || !t.title) return;
    const titleArtistKey = `${t.title}|${t.artist || ''}`;
    const key = lyricsTrackKey(t) || titleArtistKey;
    const reqTok = existingTok || ++lyricsRequestToken;
    if (currentLyricsKey === key && !force && !existingTok && (lyrOverrides[titleArtistKey] || lyrCache.has(key) || lyrCache.has(titleArtistKey))) {
      renderLyricsStage(t);
      return;
    }
    currentLyricsKey = key;
    activeLyricIdx = -1;

    if (!force && lyrOverrides[titleArtistKey]) {
      renderLyricsStage(t);
      return;
    }
    const cachedHit = !force && (lyrCache.get(key) || lyrCache.get(titleArtistKey));
    if (cachedHit) {
      renderLyricsStage(t);
      return;
    }
    if (!force && t.lyrics && typeof t.lyrics === 'string' && t.lyrics.trim()) {
      const hasTs = /\[\d+:\d+/.test(t.lyrics);
      const inlineCand = { text: t.lyrics, label: 'Embedded', synced: hasTs };
      const inlineEntry = { ...inlineCand, candidates: [inlineCand] };
      lyrCache.set(key, inlineEntry);
      lyrCache.set(titleArtistKey, inlineEntry);
      renderLyricsStage(t);
      return;
    }

    LY = [];
    clearLyricsContainersForLoading('Searching online lyrics…');

    const spId = getLyricsSpotifyTrackId(t);
    const res = await queryLyricsProvider(PR.lyrProv || 'auto', t.title, t.artist || '', { trackId: spId });
    if (reqTok !== lyricsRequestToken) return;
    const best = res?.candidates?.[0] || null;
    if (best) {
      const cacheEntry = { ...best, candidates: res.candidates || [] };
      lyrCache.set(key, cacheEntry);
      lyrCache.set(titleArtistKey, cacheEntry);
      saveOfflineLyricsEntry([key, titleArtistKey], cacheEntry);
    } else if (!lyrCache.has(key)) {
      lyrCache.set(key, { text: '', label: 'Not found', synced: false, candidates: [] });
    }

    const nowCur = explicitTrack && S.pendingSpPlay && canonicalSpotifyTrackUri(S.pendingSpPlay.uri) === canonicalSpotifyTrackUri(t.uri)
      ? t
      : getCurrentTrack();
    const nowKey = nowCur ? (lyricsTrackKey(nowCur) || `${nowCur.title}|${nowCur.artist || ''}`) : '';
    if (nowCur && (nowKey === key || `${nowCur.title}|${nowCur.artist || ''}` === titleArtistKey)) {
      if (best) lyrCache.set(`${nowCur.title}|${nowCur.artist || ''}`, { ...best, candidates: res.candidates || [] });
      renderLyricsStage(nowCur);
    }

    // Quietly prefetch next track in queue so Forward switches show lyrics instantly
    const nextTrackId = S.upNext[0] || (S.queue.length > 1 ? S.queue[(S.qi + 1) % S.queue.length] : null);
    const nextTr = nextTrackId ? getTrack(nextTrackId) : null;
    if (nextTr && nextTr.title) {
      const nextTaKey = `${nextTr.title}|${nextTr.artist || ''}`;
      const nextKey = lyricsTrackKey(nextTr) || nextTaKey;
      if (nextKey !== key && !lyrOverrides[nextTaKey] && !lyrCache.has(nextKey)) {
        queryLyricsProvider(PR.lyrProv || 'auto', nextTr.title, nextTr.artist || '', { trackId: getLyricsSpotifyTrackId(nextTr) }).then((nRes) => {
          const nb = nRes?.candidates?.[0] || null;
          if (nb && !lyrCache.has(nextKey)) {
            const nextEntry = { ...nb, candidates: nRes.candidates || [] };
            lyrCache.set(nextKey, nextEntry);
            lyrCache.set(nextTaKey, nextEntry);
            saveOfflineLyricsEntry([nextKey, nextTaKey], nextEntry);
          }
        }).catch(() => { });
      }
    }
  }

  function getSmoothLyricPos() {
    const lyrOffset = Number(PR.lyrOffsetSec || 0) || 0;
    // Prefer exact hardware audio clock on Spotify's off-DOM streamer element for millisecond lyric sync
    const rpEl = (S.engine === 'spotify' && typeof SP_MEDIA !== 'undefined') ? SP_MEDIA.streamerPlayer?._player : null;
    const hwPos = (rpEl && rpEl.readyState >= 2 && !rpEl.paused && isFinite(rpEl.currentTime) && rpEl.currentTime > 0)
      ? rpEl.currentTime
      : -1;
    const rawPos = hwPos >= 0 ? hwPos : getCurrentPosition();
    const paused = isCurrentPaused();
    const now = Date.now();
    if (S.engine === 'local' || paused || seeking || hwPos >= 0) {
      lastObservedRawPos = rawPos;
      lastInterpolatedPos = rawPos;
      lastInterpolatedWallMs = now;
      return Math.max(0, rawPos + lyrOffset);
    }
    const elapsedSec = lastInterpolatedWallMs > 0
      ? Math.max(0, Math.min(3.5, (now - lastInterpolatedWallMs) / 1000)) * (S.speed || 1)
      : 0;
    const dur = getCurrentDuration();
    const est = lastInterpolatedWallMs > 0 ? (lastInterpolatedPos + elapsedSec) : rawPos;
    const boundedEst = dur > 0 ? Math.min(dur, est) : est;

    if (Math.abs(rawPos - lastObservedRawPos) > 0.03) {
      lastObservedRawPos = rawPos;
      // Snap promptly on any real drift > 0.22s so lyrics never stay behind or ahead of the song
      if (rawPos >= boundedEst - 0.02 || (boundedEst - rawPos) > 0.22) {
        lastInterpolatedPos = rawPos;
        lastInterpolatedWallMs = now;
        return Math.max(0, rawPos + lyrOffset);
      }
      lastInterpolatedPos = boundedEst;
      lastInterpolatedWallMs = now;
    }
    if (!lastInterpolatedWallMs) {
      lastObservedRawPos = rawPos;
      lastInterpolatedPos = rawPos;
      lastInterpolatedWallMs = now;
    }
    return Math.max(0, boundedEst + lyrOffset);
  }

  function hydrateActiveLyricRow(rowEl, line, lyrMode, doRom) {
    if (!rowEl || !line || rowEl._isBreakLine) return [];
    const targetEl = rowEl._ogEl || rowEl.querySelector?.('.ln-og') || rowEl;
    const useRomMain = Boolean(doRom && !PR.lyrTranslate && rowEl._isRomanizedMain && rowEl._plainText);
    const spanModeKey = `${lyrMode}|${useRomMain ? 1 : 0}`;
    if (rowEl._hydratedKey === spanModeKey && rowEl._wordSpans) return rowEl._wordSpans;
    clearEl(targetEl);
    const words = line.words && line.words.length ? line.words : [{ w: line.s, t0: line.t, t1: line.endT }];
    if (lyrMode === 'char') {
      const fullLineStr = rowEl._plainText || words.map((wObj) => wObj.w).join(' ');
      let graphemes;
      try {
        if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
          const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
          graphemes = Array.from(seg.segment(fullLineStr), (s) => s.segment);
        } else {
          graphemes = Array.from(fullLineStr);
        }
      } catch {
        graphemes = Array.from(fullLineStr);
      }
      let charIdx = 0;
      for (const ch of graphemes) {
        if (/^\s+$/.test(ch)) targetEl.appendChild(document.createTextNode(ch));
        else targetEl.appendChild(el('span', { className: 'mp-ch', 'data-ci': String(charIdx++), text: ch }));
      }
    } else if (lyrMode === 'line') {
      const sp = el('span', { 'data-wi': '0', text: rowEl._plainText || line.s || '' });
      targetEl.appendChild(sp);
    } else {
      const wordTokens = useRomMain
        ? stripEmojiChars(rowEl._plainText).split(/\s+/).filter(Boolean).map((w) => ({ w }))
        : (words.length === 1
          ? stripEmojiChars(words[0].w).split(/\s+/).filter(Boolean).map((w) => ({ w }))
          : words.map((wObj) => ({ ...wObj, w: stripEmojiChars(wObj.w) || wObj.w })).filter((wObj) => wObj.w));
      wordTokens.forEach((wObj, wIdx) => {
        targetEl.appendChild(el('span', { 'data-wi': String(wIdx), text: wObj.w }));
        if (wIdx < wordTokens.length - 1) targetEl.appendChild(document.createTextNode(' '));
      });
    }
    rowEl._hydratedKey = spanModeKey;
    rowEl._wordSpans = Array.from(targetEl.querySelectorAll('span'));
    return rowEl._wordSpans;
  }

  function collapseInactiveLyricRow(rowEl) {
    if (!rowEl || rowEl._isBreakLine) return;
    rowEl._lastCharCount = -1;
    rowEl._lastWordMask = '';
    if (!rowEl._hydratedKey) return;
    const targetEl = rowEl._ogEl || rowEl.querySelector?.('.ln-og') || rowEl;
    if (typeof rowEl._plainText === 'string') {
      clearEl(targetEl);
      targetEl.textContent = rowEl._plainText;
    }
    rowEl._hydratedKey = '';
    rowEl._wordSpans = null;
  }

  function applyLyricHighlightToBox(box, idx, effPos, forceScroll, allowSmooth = true) {
    if (!box || !LY.length) return;
    if (!box._lyrRows || box._lyrRows.length !== LY.length) {
      box._lyrRows = Array.from(box.querySelectorAll('.ln'));
      box._lastActiveIdx = -1;
    }
    const rows = box._lyrRows;
    if (!rows.length) return;
    const prevBoxIdx = typeof box._lastActiveIdx === 'number' ? box._lastActiveIdx : -1;
    const idxChanged = idx !== prevBoxIdx || forceScroll;

    if (idx !== prevBoxIdx || prevBoxIdx < 0) {
      if (prevBoxIdx >= 0 && rows[prevBoxIdx] && prevBoxIdx !== idx) {
        collapseInactiveLyricRow(rows[prevBoxIdx]);
      }
      if (prevBoxIdx < 0 || Math.abs(idx - prevBoxIdx) > 1) {
        for (let i = 0; i < rows.length; i++) {
          if (i !== idx && rows[i]._hydratedKey) collapseInactiveLyricRow(rows[i]);
          rows[i].classList.toggle('cur', i === idx);
          rows[i].classList.toggle('past', idx >= 0 && i < idx);
        }
      } else {
        if (rows[prevBoxIdx]) {
          rows[prevBoxIdx].classList.remove('cur');
          rows[prevBoxIdx].classList.toggle('past', idx > prevBoxIdx);
        }
        if (idx >= 0 && rows[idx]) {
          rows[idx].classList.remove('past');
          rows[idx].classList.add('cur');
        }
      }
      box._lastActiveIdx = idx;
    }

    if ((forceScroll || PR.lyrAutoScroll !== false) && idxChanged && idx >= 0 && rows[idx] && typeof box.scrollTo === 'function') {
      const e = rows[idx];
      try {
        box.scrollTo({
          top: Math.max(0, (e.offsetTop || 0) - (box.clientHeight || 360) * 0.3),
          behavior: (forceScroll || !allowSmooth) ? 'auto' : 'smooth',
        });
      } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    }

    if (idx >= 0 && rows[idx]) {
      const line = LY[idx];
      const lyrMode = PR.lyrDisplayMode || 'word';
      const doRom = Boolean(PR.lyrRomanize);
      const words = line?.words || [];
      const spans = hydrateActiveLyricRow(rows[idx], line, lyrMode, doRom);
      const nextLineT = (LY[idx + 1] && LY[idx + 1].t !== null) ? LY[idx + 1].t : ((line?.t || 0) + 3.8);
      if (lyrMode === 'line' || !spans.length || line?.t === null) {
        if (idxChanged) spans.forEach((sp) => { if (!sp.classList.contains('on')) sp.classList.add('on'); });
      } else {
        const estDur = Math.max(2.2, Math.min(6.5, (line?.s?.length || 24) * 0.11));
        const cappedNextT = (LY[idx + 1] && LY[idx + 1].t !== null) ? Math.min(nextLineT, (line.t || 0) + Math.max(estDur, 4.2)) : ((line?.t || 0) + estDur);
        const autoEndT = line?.endT && line.endT > (line?.t || 0) ? line.endT : Math.max((line?.t || 0) + 0.8, cappedNextT);
        const started = line && line.t !== null ? effPos >= line.t - 0.05 : true;
        const autoFrac = line && line.t !== null
          ? Math.max(0, Math.min(1, (effPos - line.t) / Math.max(0.4, autoEndT - line.t)))
          : 1;
        if (lyrMode === 'char') {
          let litCount = !started ? 0 : Math.max(1, Math.ceil(autoFrac * spans.length));
          const prevLit = typeof rows[idx]._lastCharCount === 'number' ? rows[idx]._lastCharCount : -1;
          if (!forceScroll && !seeking && prevLit > 0 && litCount < prevLit) {
            litCount = prevLit;
          }
          if (litCount !== prevLit || idxChanged) {
            rows[idx]._lastCharCount = litCount;
            const chStart = idxChanged || prevLit < 0 ? 0 : Math.min(prevLit, litCount);
            const chEnd = idxChanged || prevLit < 0 ? spans.length : Math.max(prevLit, litCount);
            for (let cIdx = chStart; cIdx < chEnd; cIdx++) {
              const shouldOn = cIdx < litCount;
              if (spans[cIdx].classList.contains('on') !== shouldOn) {
                spans[cIdx].classList.toggle('on', shouldOn);
              }
            }
          }
        } else if (words.length > 1 && words.length === spans.length && words[0].t0 !== null) {
          let litWords = 0;
          for (let wIdx = 0; wIdx < spans.length; wIdx++) {
            const wObj = words[wIdx];
            if (wObj && wObj.t0 !== null && effPos >= wObj.t0 - 0.03) litWords = wIdx + 1;
          }
          const prevLocked = typeof rows[idx]._lastCharCount === 'number' ? rows[idx]._lastCharCount : -1;
          if (!forceScroll && !seeking && prevLocked > 0 && litWords < prevLocked) {
            litWords = prevLocked;
          }
          if (litWords !== prevLocked || idxChanged) {
            rows[idx]._lastCharCount = litWords;
            for (let wIdx = 0; wIdx < spans.length; wIdx++) {
              const shouldOn = wIdx < litWords;
              if (spans[wIdx].classList.contains('on') !== shouldOn) {
                spans[wIdx].classList.toggle('on', shouldOn);
              }
            }
          }
        } else {
          let litWords = !started ? 0 : Math.max(1, Math.ceil(autoFrac * spans.length));
          const prevWords = typeof rows[idx]._lastCharCount === 'number' ? rows[idx]._lastCharCount : -1;
          if (!forceScroll && !seeking && prevWords > 0 && litWords < prevWords) {
            litWords = prevWords;
          }
          if (litWords !== prevWords || idxChanged) {
            rows[idx]._lastCharCount = litWords;
            for (let wIdx = 0; wIdx < spans.length; wIdx++) {
              const shouldOn = wIdx < litWords;
              if (spans[wIdx].classList.contains('on') !== shouldOn) {
                spans[wIdx].classList.toggle('on', shouldOn);
              }
            }
          }
        }
      }
    }
  }

  function centerLyrics(smooth = true) {
    const lyrBox = document.getElementById('lyr');
    if (!lyrBox || activeLyricIdx < 0) return;
    const rows = lyrBox.querySelectorAll('.ln');
    const e = rows[activeLyricIdx];
    if (e && typeof lyrBox.scrollTo === 'function') {
      try {
        lyrBox.scrollTo({
          top: Math.max(0, (e.offsetTop || 0) - (lyrBox.clientHeight || 360) * 0.3),
          behavior: smooth ? 'smooth' : 'auto',
        });
      } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    }
  }

  function syncLyricsHighlight(force = false, overridePosSec = null) {
    if (!LY.length) return;
    if (seeking && overridePosSec === null && !force) return;
    // getSmoothLyricPos() ALREADY includes PR.lyrOffsetSec — never double-add offset!
    const effPos = overridePosSec !== null
      ? Math.max(0, overridePosSec + getActiveLyricOffset(getCurrentTrack()))
      : getSmoothLyricPos();
    let idx = -1;
    for (let i = 0; i < LY.length; i++) {
      if (LY[i].t !== null && LY[i].t <= effPos) idx = i;
    }
    if (idx < 0 && LY.some((l) => l.t !== null)) idx = 0;
    // Prevent boundary jitter from rebuilding spans (flicker) during tiny clock corrections
    if (!force && !seeking && overridePosSec === null && activeLyricIdx >= 0 && idx >= 0 && idx < activeLyricIdx && activeLyricIdx < LY.length) {
      const curT = LY[activeLyricIdx]?.t;
      if (typeof curT === 'number' && (curT - effPos) < 0.22) idx = activeLyricIdx;
    }

    const allowSmooth = overridePosSec === null && !seeking;
    const lyrBox = document.getElementById('lyr');
    const full = document.getElementById('full');
    const shouldScrollChordly = Boolean(full && full.classList.contains('open') && S.mode === 'lyr');
    if (lyrBox) {
      applyLyricHighlightToBox(lyrBox, idx, effPos, force || (shouldScrollChordly && idx !== activeLyricIdx && PR.lyrAutoScroll !== false), allowSmooth);
    }

    const normList = document.getElementById('sp-norm-lyrics-list');
    const normPanel = document.getElementById('sp-norm-lyrics');
    if (normList && normPanel && normPanel.classList.contains('open')) {
      applyLyricHighlightToBox(normList, idx, effPos, force || idx !== activeLyricIdx, allowSmooth);
    }

    const npvMiniList = document.getElementById('spn-npv-lyr-list');
    if (npvMiniList) {
      applyLyricHighlightToBox(npvMiniList, idx, effPos, force || idx !== activeLyricIdx, allowSmooth);
    }

    const spnLyrBody = document.getElementById('spn-lbody');
    const spnLyricsView = document.getElementById('spn-lyrics');
    if (spnLyrBody && spnLyricsView && spnLyricsView.classList.contains('on')) {
      applyLyricHighlightToBox(spnLyrBody, idx, effPos, force || idx !== activeLyricIdx, allowSmooth);
    }

    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onSyncLyrics === 'function') {
      try { pageWin.__mpDesktopUi.onSyncLyrics(idx, effPos, force, allowSmooth, LY); } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
    }

    if (idx !== activeLyricIdx || force) {
      activeLyricIdx = idx;
      const clBtn = document.getElementById('cl');
      let curLine = idx >= 0 && LY[idx] ? (stripEmojiChars(LY[idx].s) || LY[idx].s) : '';
      if (curLine && PR.lyrRomanize && !PR.lyrTranslate) {
        const subPack = getCachedLyricSubLines(currentLyricsKey, LY);
        const romLine = stripEmojiChars((subPack?.mode === 'romanize' ? subPack.lines?.[idx] : '') || (hasNonLatinLettersStr(curLine) ? romanizeLyricLine(curLine) : ''));
        if (romLine) curLine = romLine;
      }
      if (clBtn && curLine) clBtn.textContent = curLine;
      const spnPrev = document.getElementById('spn-np-lyr-prev');
      if (spnPrev && LY.length) {
        renderNormalNpLyricsPreview(spnPrev, idx);
      }
      if (allowSmooth && typeof pushWidgetLyricFast === 'function') {
        pushWidgetLyricFast(idx, effPos, true);
      } else if (allowSmooth && typeof pushWidgetDataSnapshot === 'function') {
        pushWidgetDataSnapshot();
      }
    } else if (allowSmooth && idx >= 0 && typeof pushWidgetLyricFast === 'function') {
      pushWidgetLyricFast(idx, effPos, false);
    }
  }

  const MP_PERF = {
    displayHz: 60,
    maxHz: 60,
    measuredHz: 60,
    supportedRates: [60],
    preferredHz: 0,
    lastRafTs: 0,
    avgDeltaMs: 16.67,
    samples: 0,
    uiRafId: 0,
  };

  function applyPerfCssMetrics() {
    const hz = Math.max(30, Math.min(240, Number(MP_PERF.displayHz || MP_PERF.measuredHz || 60)));
    const frameMs = +(1000 / hz).toFixed(2);
    // Keep motion crisp and zero-lag across 60Hz, 90Hz, 120Hz, 144Hz+ displays without altering animation feel
    const motionScale = hz >= 115 ? 0.78 : (hz >= 85 ? 0.88 : 1.0);
    const rootEl = document.documentElement;
    if (rootEl) {
      rootEl.style.setProperty('--mp-hz', String(Math.round(hz)));
      rootEl.style.setProperty('--mp-frame-ms', `${frameMs}ms`);
      rootEl.style.setProperty('--mp-motion-scale', String(motionScale));
    }
    const mpRoot = document.getElementById('mp-root');
    if (mpRoot) {
      mpRoot.style.setProperty('--mp-hz', String(Math.round(hz)));
      mpRoot.style.setProperty('--mp-frame-ms', `${frameMs}ms`);
      mpRoot.style.setProperty('--mp-motion-scale', String(motionScale));
      setDataAttr(mpRoot, 'hz', String(Math.round(hz)));
    }
  }

  pageWin.__mpOnDisplayRefreshRate = function (activeHz, maxHz, supportedArr, preferredHz) {
    const aHz = Number(activeHz);
    if (isFinite(aHz) && aHz >= 30) MP_PERF.displayHz = aHz;
    const mHz = Number(maxHz);
    if (isFinite(mHz) && mHz >= 30) MP_PERF.maxHz = Math.max(mHz, MP_PERF.displayHz);
    if (Array.isArray(supportedArr) && supportedArr.length) {
      MP_PERF.supportedRates = supportedArr.map((x) => Math.round(Number(x))).filter((x) => isFinite(x) && x >= 30);
    }
    if (preferredHz !== undefined) MP_PERF.preferredHz = Number(preferredHz) || 0;
    applyPerfCssMetrics();
  };

  pageWin.__mpGetPerfState = function () {
    return { ...MP_PERF };
  };

  function syncNativeDisplayRefreshInfo() {
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getSupportedRefreshRatesJson === 'function') {
        const info = JSON.parse(pageWin.AndroidMedia.getSupportedRefreshRatesJson() || '{}');
        if (info.current) {
          pageWin.__mpOnDisplayRefreshRate(info.current, info.max || info.current, info.supported, info.preferred);
        }
      } else if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getDisplayRefreshRate === 'function') {
        const hz = Number(pageWin.AndroidMedia.getDisplayRefreshRate() || 60);
        if (isFinite(hz) && hz >= 30) {
          MP_PERF.displayHz = hz;
          applyPerfCssMetrics();
        }
      }
    } catch (_mpErr) { mpLogWarn("05_lyrics_engine", _mpErr); }
  }

  function stopLyricWordLoop() {
    if (lyricRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(lyricRafId);
    }
    lyricRafId = 0;
  }

  function ensureLyricWordLoop() {
    ensureUiFrameLoop();
  }

  function stopUiFrameLoop() {
    if (lyricRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(lyricRafId);
    }
    lyricRafId = 0;
    MP_PERF.uiRafId = 0;
    MP_PERF.lastRafTs = 0;
  }

  let _canvaSampleCanvas = null;
  let _canvaSampleCtx = null;
  let _lastCanvaSampleTs = 0;
  let _lastCanvaSampleTrackKey = '';
  function sampleActiveCanvaColor(nowMs) {
    if (nowMs - _lastCanvaSampleTs < 1500) return;
    _lastCanvaSampleTs = nowMs;
    const full = document.getElementById('full');
    if (!full || !full.classList.contains('open')) return;
    if (full.dataset.portCanva !== '1' && full.dataset.landCanva !== '1') return;
    const curT = getCurrentTrack();
    const curKey = String(curT?.id || curT?.uri || '');
    if (curKey && curKey === _lastCanvaSampleTrackKey) return;
    const vid = full.querySelector('#art .mp-port-canva-vid.ready') || full.querySelector('#mp-land-canva video');
    if (!vid || vid.readyState < 2 || !vid.videoWidth) return;
    try {
      if (!_canvaSampleCanvas) {
        _canvaSampleCanvas = document.createElement('canvas');
        _canvaSampleCanvas.width = 6;
        _canvaSampleCanvas.height = 6;
        _canvaSampleCtx = _canvaSampleCanvas.getContext('2d', { willReadFrequently: true });
      }
      if (!_canvaSampleCtx) return;
      _canvaSampleCtx.drawImage(vid, 0, 0, 6, 6);
      const data = _canvaSampleCtx.getImageData(0, 0, 6, 6).data;
      let sumCos = 0, sumSin = 0, wTotal = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        if (max < 0.08 || max > 0.96 || d < 0.05) continue;
        const sat = d / max;
        let hDeg = 0;
        if (max === r) hDeg = ((g - b) / d) % 6;
        else if (max === g) hDeg = (b - r) / d + 2;
        else hDeg = (r - g) / d + 4;
        const rad = (hDeg * 60 * Math.PI) / 180;
        const w = sat * (0.4 + max * 0.6);
        sumCos += Math.cos(rad) * w;
        sumSin += Math.sin(rad) * w;
        wTotal += w;
      }
      _lastCanvaSampleTrackKey = curKey;
      if (wTotal > 0.05) {
        const avgHue = Math.round(((Math.atan2(sumSin, sumCos) * 180) / Math.PI + 360) % 360);
        if (typeof applyChordlyPalette === 'function') {
          applyChordlyPalette(`hsl(${avgHue},72%,44%)`, `hsl(${(avgHue + 22) % 360},64%,24%)`);
        }
      }
    } catch {
      _lastCanvaSampleTrackKey = curKey;
    }
  }

  function ensureUiFrameLoop() {
    if (typeof requestAnimationFrame !== 'function') return;
    if (lyricRafId) return;
    const isHidden = typeof pageWin.__mpNativeHidden === 'function' ? pageWin.__mpNativeHidden() : Boolean(document.hidden);
    if (isHidden) return;
    const isLyrOpen = () => {
      const f = document.getElementById('full');
      if (f && f.classList.contains('open') && (S.mode === 'lyr' || S.mode === 'art')) return true;
      const n = document.getElementById('sp-norm-lyrics');
      const spnL = document.getElementById('spn-lyrics');
      const mini = document.getElementById('spn-npv-lyr-list');
      return Boolean((n && n.classList.contains('open')) || (spnL && spnL.classList.contains('on')) || mini);
    };
    const isActiveAudio = () => !isCurrentPaused();
    if (!isActiveAudio() && !seeking && MP_PERF.samples >= 12) return;

    const tick = (nowTs) => {
      lyricRafId = 0;
      MP_PERF.uiRafId = 0;
      const hiddenNow = typeof pageWin.__mpNativeHidden === 'function' ? pageWin.__mpNativeHidden() : Boolean(document.hidden);
      if (hiddenNow) {
        MP_PERF.lastRafTs = 0;
        return;
      }
      if (MP_PERF.lastRafTs > 0) {
        const dt = nowTs - MP_PERF.lastRafTs;
        if (dt >= 2 && dt <= 60) {
          MP_PERF.avgDeltaMs = MP_PERF.samples < 4 ? dt : (MP_PERF.avgDeltaMs * 0.85 + dt * 0.15);
          MP_PERF.samples++;
          const estHz = Math.round(1000 / MP_PERF.avgDeltaMs);
          if (estHz >= 45 && estHz <= 245) {
            MP_PERF.measuredHz = estHz;
            // If native bridge is absent (browser) or adaptive VSync exceeds stale reading, track measured live Hz
            if (!pageWin.AndroidMedia && Math.abs(MP_PERF.displayHz - estHz) >= 4) {
              MP_PERF.displayHz = estHz;
              applyPerfCssMetrics();
            }
          }
        }
      }
      MP_PERF.lastRafTs = nowTs;

      const playingNow = isActiveAudio();
      const lyrOpenNow = Boolean(LY.length && isLyrOpen());
      const fullOpenNow = Boolean(document.getElementById('full')?.classList.contains('open'));
      if (!seeking && playingNow) {
        const stepMs = lyrOpenNow ? 66 : 320;
        if (!MP_PERF._lastFrameWorkTs || nowTs - MP_PERF._lastFrameWorkTs >= stepMs) {
          MP_PERF._lastFrameWorkTs = nowTs;
          if (!IS_DESKTOP_EXT || PR.desktopUi === 'normal') {
            updateSeekDisplay();
            checkAbLoopTick(getCurrentPosition());
          }
          if (lyrOpenNow || (IS_DESKTOP_EXT && (!MP_PERF._lastDeskLyrTs || nowTs - MP_PERF._lastDeskLyrTs >= 110))) {
            MP_PERF._lastDeskLyrTs = nowTs;
            syncLyricsHighlight();
          }
        }
        if (fullOpenNow && nowTs - _lastCanvaSampleTs >= 2400) {
          sampleActiveCanvaColor(nowTs);
        }
      }
      // Avoid spinning 120Hz rAF just to throttle back to ~15 FPS — use timer-scheduled ticks when lyrics are open
      if (seeking || MP_PERF.samples < 8) {
        lyricRafId = requestAnimationFrame(tick);
        MP_PERF.uiRafId = lyricRafId;
      } else if (lyrOpenNow) {
        MP_PERF.lastRafTs = 0;
        if (!MP_PERF._idleTickTimer) {
          MP_PERF._idleTickTimer = setTimeout(() => {
            MP_PERF._idleTickTimer = 0;
            ensureUiFrameLoop();
          }, 72);
        }
      } else if (playingNow) {
        MP_PERF.lastRafTs = 0;
        if (!MP_PERF._idleTickTimer) {
          MP_PERF._idleTickTimer = setTimeout(() => {
            MP_PERF._idleTickTimer = 0;
            ensureUiFrameLoop();
          }, 360);
        }
      } else {
        MP_PERF.lastRafTs = 0;
      }
    };
    lyricRafId = requestAnimationFrame(tick);
    MP_PERF.uiRafId = lyricRafId;
  }

