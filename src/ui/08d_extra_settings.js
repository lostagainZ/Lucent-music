  /* ================== EXTRA CUSTOMIZATION, DROPDOWN, VINYL, BACKUP & STATS FOR NERDS ================== */
  const SENSITIVE_PREF_KEY_RE = /(token|cookie|secret|password|auth|session|bearer|lastfm|statsfm|apikey|api_key|sp_dc|credential)/i;

  function sanitizePrefsForBackup(rawPrefs) {
    const out = {};
    if (!rawPrefs || typeof rawPrefs !== 'object') return out;
    Object.keys(rawPrefs).forEach((k) => {
      if (SENSITIVE_PREF_KEY_RE.test(k)) return;
      const v = rawPrefs[k];
      if (typeof v === 'function' || typeof v === 'undefined') return;
      out[k] = v;
    });
    return out;
  }

  function normalizeCoverLayout(val) {
    const s = String(val || 'blend').toLowerCase();
    if (s === 'rounded' || s === 'normal') return 'normal';
    return 'blend';
  }

  function getFontStackForKey(key) {
    switch (String(key || 'system')) {
      case 'custom': return '"LucentCustom",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      case 'sans': return '"Inter","Segoe UI",Roboto,Helvetica,Arial,sans-serif';
      case 'serif': return 'Georgia,"Times New Roman","Noto Serif",serif';
      case 'rounded': return '"SF Pro Rounded","Nunito","Quicksand","Segoe UI",system-ui,sans-serif';
      case 'mono': return 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
      case 'display': return '"Impact","Oswald","Arial Narrow","SF Pro Display",sans-serif';
      default: return '-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif';
    }
  }

  function getFontOptionsList() {
    const list = [
      ['system', 'System'],
      ['sans', 'Clean Sans'],
      ['serif', 'Editorial Serif'],
      ['rounded', 'Rounded'],
      ['mono', 'Monospace'],
      ['display', 'Display'],
    ];
    if (PR.customFontName) {
      list.unshift(['custom', `${PR.customFontName} (Custom)`]);
    }
    return list;
  }

  const CUSTOM_FONT_DB_KEY = 'lucent_custom_font_v1';
  function openFontIdb() {
    return new Promise((res, rej) => {
      try {
        const req = indexedDB.open('lucent_fonts_db', 1);
        req.onupgradeneeded = () => { req.result.createObjectStore('fonts'); };
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      } catch (e) { rej(e); }
    });
  }
  async function saveCustomFontData(dataUrl) {
    const db = await openFontIdb();
    return new Promise((res, rej) => {
      const tx = db.transaction('fonts', 'readwrite');
      tx.objectStore('fonts').put(dataUrl, CUSTOM_FONT_DB_KEY);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function loadCustomFontData() {
    try {
      const db = await openFontIdb();
      return await new Promise((res) => {
        const tx = db.transaction('fonts', 'readonly');
        const g = tx.objectStore('fonts').get(CUSTOM_FONT_DB_KEY);
        g.onsuccess = () => res(g.result || '');
        g.onerror = () => res('');
      });
    } catch { return ''; }
  }
  async function deleteCustomFontData() {
    try {
      const db = await openFontIdb();
      return await new Promise((res) => {
        const tx = db.transaction('fonts', 'readwrite');
        tx.objectStore('fonts').delete(CUSTOM_FONT_DB_KEY);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      });
    } catch { return false; }
  }
  function injectCustomFontFace(dataUrl) {
    let st = document.getElementById('mp-custom-font-face');
    if (!dataUrl) { if (st) st.remove(); return; }
    if (!st) {
      st = document.createElement('style');
      st.id = 'mp-custom-font-face';
      (document.head || document.documentElement).appendChild(st);
    }
    st.textContent = `@font-face { font-family: "LucentCustom"; src: url("${dataUrl}"); font-display: swap; }`;
  }
  async function ensureCustomFontLoaded() {
    const dataUrl = await loadCustomFontData();
    if (dataUrl) injectCustomFontFace(dataUrl);
  }
  function importCustomFontFile(onDone) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2';
    inp.style.display = 'none';
    inp.addEventListener('change', () => {
      const file = inp.files && inp.files[0];
      inp.remove();
      if (!file) return;
      if (file.size > 12 * 1024 * 1024) {
        toast('Font file must be under 12 MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = String(reader.result || '');
          await saveCustomFontData(dataUrl);
          const cleanName = String(file.name || 'Custom').replace(/\.(ttf|otf|woff2?)$/i, '').slice(0, 24);
          PR.customFontName = cleanName;
          PR.uiFont = 'custom';
          PR.lockFont = 'custom';
          savePR();
          injectCustomFontFace(dataUrl);
          applyExtraCustomPrefs();
          toast(`Loaded font: ${cleanName}`);
          if (typeof onDone === 'function') onDone();
        } catch (err) {
          mpLogWarn('custom_font_import', err);
          toast('Could not load font file');
        }
      };
      reader.readAsDataURL(file);
    });
    document.body.appendChild(inp);
    inp.click();
  }
  async function removeCustomFontFile(onDone) {
    await deleteCustomFontData();
    injectCustomFontFace('');
    PR.customFontName = '';
    if (PR.uiFont === 'custom') PR.uiFont = 'system';
    if (PR.lockFont === 'custom') PR.lockFont = 'system';
    savePR();
    applyExtraCustomPrefs();
    toast('Custom font removed');
    if (typeof onDone === 'function') onDone();
  }

  function makeDdSvg(name, size = 16) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.4');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', name === 'check' ? 'M5 12.5l4.2 4.2L19 7' : 'M6 9l6 6 6-6');
    svg.appendChild(p);
    return svg;
  }

  function openCustomDropdownSheet(title, options, curVal, onPick) {
    const old = document.getElementById('mp-dd-backdrop');
    if (old) old.remove();
    const isLight = (PR.th === 'light') || (PR.th === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);

    const close = () => {
      const node = document.getElementById('mp-dd-backdrop');
      if (node) node.remove();
    };

    const closeBtn = el('button', { type: 'button', className: 'mp-dd-close', 'aria-label': 'Close', text: '×' });
    closeBtn.addEventListener('click', close);

    const list = el('div', { className: 'mp-dd-list' });
    options.forEach(([val, lbl]) => {
      const active = String(val) === String(curVal);
      const item = el('button', {
        type: 'button',
        className: `mp-dd-item${active ? ' on' : ''}`,
      }, [
        el('span', { text: String(lbl) }),
        ...(active ? [makeDdSvg('check', 16)] : []),
      ]);
      item.addEventListener('click', () => {
        haptic('light');
        close();
        if (typeof onPick === 'function') onPick(val, lbl);
      });
      list.appendChild(item);
    });

    const sheet = el('div', { className: 'mp-dd-sheet', role: 'listbox', 'aria-label': title }, [
      el('div', { className: 'mp-dd-head' }, [el('span', { text: title }), closeBtn]),
      list,
    ]);
    sheet.addEventListener('click', (e) => e.stopPropagation());

    const backdrop = el('div', { id: 'mp-dd-backdrop', className: 'mp-dd-backdrop', 'data-light': isLight ? '1' : '0' }, [sheet]);
    backdrop.addEventListener('click', close);
    document.body.appendChild(backdrop);
  }
  pageWin.__mpOpenCustomDropdown = openCustomDropdownSheet;

  function mkCustomSelectRow(label, sub, options, curVal, onPick) {
    const matched = options.find(([v]) => String(v) === String(curVal));
    const curLabel = matched ? String(matched[1]) : String(options[0]?.[1] || curVal || 'Select');
    const lblSpan = el('span', { text: curLabel });
    const trigger = el('button', { type: 'button', className: 'mp-dd-trigger', 'aria-haspopup': 'listbox' }, [
      lblSpan,
      makeDdSvg('chev', 14),
    ]);
    trigger.addEventListener('click', () => {
      haptic('light');
      openCustomDropdownSheet(label, options, curVal, (nextVal, nextLbl) => {
        lblSpan.textContent = String(nextLbl);
        curVal = nextVal;
        if (typeof onPick === 'function') onPick(nextVal, nextLbl);
      });
    });
    return el('div', { className: 'st-row', style: 'display:flex;align-items:center;justify-content:space-between;gap:12px' }, [
      el('div', { style: 'min-width:0;flex:1' }, [
        el('b', { text: label }),
        ...(sub ? [el('small', { text: sub })] : []),
      ]),
      trigger,
    ]);
  }
  pageWin.__mpMkCustomSelectRow = mkCustomSelectRow;

  function ensureExtraPrefsDefaults() {
    const defaults = {
      lockShowWhenLocked: false,
      lockAutoShow: false,
      lockCanvaEnabled: true,
      lockAutoHideSR: true,
      lockCoverStyle: 'blend',
      lockLyricsStyle: 'kinetic',
      lockAod: false,
      lockKineticScale: 1,
      lockFont: 'system',
      lockClock24h: false,
      lockKeepScreenOn: true,
      keepScreenOn: false,
      btAutoplay: false,
      haptics: true,
      sleepFadeSec: 15,
      lyrInactiveBlur: false,
      lyrWordSyncPriority: true,
      lyrAlign: 'left',
      lyrFontWeight: 700,
      uiFont: 'system',
      uiFontScale: 1,
      customFontName: '',
      coverArtLayout: 'blend',
      perfMode: 'auto',
      reduceBlur: false,
      batterySaverThreshold: 20,
      swipeToQueue: true,
      hideExploreTab: false,
      hideMiniArt: false,
      dockCompact: false,
      speedDialIds: [],
    };
    Object.keys(defaults).forEach((k) => {
      if (PR[k] === undefined) PR[k] = defaults[k];
    });
    PR.coverArtLayout = normalizeCoverLayout(PR.coverArtLayout);
    PR.lockCoverStyle = normalizeCoverLayout(PR.lockCoverStyle);
  }

  function ensureExtraPrefsStyles() {
    if (document.getElementById('mp-extra-prefs-style')) return;
    const css = `
#mp-root[data-ui-font] *{font-family:var(--ui-font,inherit)}
#mp-root .st-row b{font-size:calc(14.5px * var(--ui-font-scale,1))}
#mp-root .st-row small{font-size:calc(12.2px * var(--ui-font-scale,1))}
#mp-root .ch-row b,#mp-root h2#ft{font-size:calc(15px * var(--ui-font-scale,1))}
#mp-root .full[data-m="art"] .tx h2{font-size:calc(22px * var(--ui-font-scale,1))}
#mp-root .full[data-m="art"] .tx p{font-size:calc(16px * var(--ui-font-scale,1))}
#mp-root[data-lyr-blur="1"] #lyr .ln:not(.cur){filter:blur(2px);opacity:.44;transition:filter .22s ease,opacity .22s ease}
#mp-root[data-lyr-blur="1"] #lyr .ln.cur{filter:none !important;opacity:1 !important}
#mp-root[data-lyr-blur="0"] #lyr .ln{filter:none !important}
#mp-root[data-lyr-align="center"] #lyr .ln{text-align:center;transform-origin:center center}
#mp-root[data-art-layout="normal"] .full[data-m="art"] #art{position:relative !important;top:auto !important;left:auto !important;right:auto !important;width:min(82vw,324px) !important;height:min(82vw,324px) !important;aspect-ratio:1/1 !important;max-height:46vh !important;margin:16px auto 12px !important;border-radius:22px !important;box-shadow:0 22px 54px rgba(0,0,0,.52) !important;-webkit-mask-image:none !important;mask-image:none !important;overflow:hidden !important;flex:none !important}
#mp-root[data-art-layout="normal"] .full[data-m="art"] > .hd{flex:1 !important;justify-content:center !important;margin-top:0 !important}
#mp-root[data-perf-mode="balanced"] .liquid-glass, #mp-root[data-perf-mode="balanced"] .dock-player{backdrop-filter:blur(min(var(--lg-blur-px,14px),12px)) saturate(var(--lg-sat,1.38)) brightness(var(--lg-bright,1.03)) !important;-webkit-backdrop-filter:blur(min(var(--lg-blur-px,14px),12px)) saturate(var(--lg-sat,1.38)) brightness(var(--lg-bright,1.03)) !important}
#mp-root[data-perf-mode="balanced"] .glow{opacity:.55 !important}
#mp-root[data-perf-mode="saver"] *, #mp-root[data-perf-mode="saver"] *::before, #mp-root[data-perf-mode="saver"] *::after,
#mp-root[data-reduce-blur="1"] *, #mp-root[data-reduce-blur="1"] *::before, #mp-root[data-reduce-blur="1"] *::after{backdrop-filter:none !important;-webkit-backdrop-filter:none !important}
#mp-root[data-perf-mode="saver"] .liquid-glass, #mp-root[data-reduce-blur="1"] .liquid-glass,
#mp-root[data-perf-mode="saver"] .dock-player, #mp-root[data-reduce-blur="1"] .dock-player{background:rgba(30,33,44,.82) !important;border-color:rgba(255,255,255,.18) !important}
#mp-root[data-lg-type="regular"][data-perf-mode="saver"] .liquid-glass, #mp-root[data-lg-type="regular"][data-reduce-blur="1"] .liquid-glass,
#mp-root[data-lg-type="regular"][data-perf-mode="saver"] .dock-player, #mp-root[data-lg-type="regular"][data-reduce-blur="1"] .dock-player{background:rgba(255,255,255,.16) !important;border-color:rgba(255,255,255,.28) !important}
#mp-root[data-lg-type="frosted"][data-perf-mode="saver"] .liquid-glass, #mp-root[data-lg-type="frosted"][data-reduce-blur="1"] .liquid-glass,
#mp-root[data-lg-type="frosted"][data-perf-mode="saver"] .dock-player, #mp-root[data-lg-type="frosted"][data-reduce-blur="1"] .dock-player{background:rgba(46,50,64,.88) !important;border-color:rgba(255,255,255,.22) !important}
#mp-root[data-lg-type="dark"][data-perf-mode="saver"] .liquid-glass, #mp-root[data-lg-type="dark"][data-reduce-blur="1"] .liquid-glass,
#mp-root[data-lg-type="dark"][data-perf-mode="saver"] .dock-player, #mp-root[data-lg-type="dark"][data-reduce-blur="1"] .dock-player{background:rgba(11,13,19,.92) !important;border-color:rgba(255,255,255,.12) !important}
#mp-root[data-theme="light"][data-lg-type="regular"][data-perf-mode="saver"] .liquid-glass, #mp-root[data-theme="light"][data-lg-type="regular"][data-reduce-blur="1"] .liquid-glass,
#mp-root[data-theme="light"][data-lg-type="regular"][data-perf-mode="saver"] .dock-player, #mp-root[data-theme="light"][data-lg-type="regular"][data-reduce-blur="1"] .dock-player{background:rgba(255,255,255,.78) !important;border-color:rgba(15,23,42,.12) !important}
#mp-root[data-theme="light"][data-lg-type="frosted"][data-perf-mode="saver"] .liquid-glass, #mp-root[data-theme="light"][data-lg-type="frosted"][data-reduce-blur="1"] .liquid-glass,
#mp-root[data-theme="light"][data-lg-type="frosted"][data-perf-mode="saver"] .dock-player, #mp-root[data-theme="light"][data-lg-type="frosted"][data-reduce-blur="1"] .dock-player{background:rgba(241,244,250,.92) !important;border-color:rgba(15,23,42,.12) !important}
#mp-root[data-theme="light"][data-lg-type="dark"][data-perf-mode="saver"] .liquid-glass, #mp-root[data-theme="light"][data-lg-type="dark"][data-reduce-blur="1"] .liquid-glass,
#mp-root[data-theme="light"][data-lg-type="dark"][data-perf-mode="saver"] .dock-player, #mp-root[data-theme="light"][data-lg-type="dark"][data-reduce-blur="1"] .dock-player{background:rgba(18,20,28,.92) !important;border-color:rgba(255,255,255,.16) !important;color:#f8fafc !important}
#mp-root[data-perf-mode="saver"] .glow{opacity:.22 !important}
#mp-root[data-hide-mini-art="1"] #mini .m-art, #mp-root[data-hide-mini-art="1"] #mini img{display:none !important}
#mp-root[data-hide-lyr-prev="1"] .full[data-m="art"] #cl,#mp-root[data-hide-lyr-prev="1"] .full[data-m="art"] .cl{display:none !important;opacity:0 !important;visibility:hidden !important}
#mp-root[data-dock-compact="1"] #tabs.dock-nav-pill{padding:0 !important}
#mp-root[data-dock-compact="1"] #tabs .nav-tab{font-size:9.5px !important;gap:1px !important}
#mp-root[data-dock-compact="1"] #tabs .nav-tab svg{width:19px !important;height:19px !important}
#mp-root[data-dock-compact="1"] #mini.dock-player{height:42px !important}
#mp-root[data-hide-explore="1"] #tabs [data-t="explore"],#mp-root[data-hide-explore="1"] .nav-tab[data-t="explore"]{display:none !important}
#mp-root .ln-og{font-weight:var(--lyr-fw,700)}
`;
    const st = document.createElement('style');
    st.id = 'mp-extra-prefs-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function applyExtraCustomPrefs() {
    ensureExtraPrefsDefaults();
    ensureExtraPrefsStyles();
    const root = document.getElementById('mp-root');
    const layout = normalizeCoverLayout(PR.coverArtLayout);
    if (root) {
      root.dataset.uiFont = String(PR.uiFont || 'system');
      root.style.setProperty('--ui-font', getFontStackForKey(PR.uiFont));
      root.style.setProperty('--ui-font-scale', String(Math.max(0.85, Math.min(1.25, Number(PR.uiFontScale) || 1))));
      const glowMult = Math.max(0, Math.min(1, (typeof PR.lyrGlowStrength === 'number' ? PR.lyrGlowStrength : 55) / 100));
      root.style.setProperty('--lyr-glow-mult', String(glowMult));
      const spnEl = document.getElementById('spn-shell');
      if (spnEl) spnEl.style.setProperty('--lyr-glow-mult', String(glowMult));
      const lkEl = document.getElementById('mp-lock-screen');
      if (lkEl) lkEl.style.setProperty('--lyr-glow-mult', String(glowMult));
      root.dataset.lyrBlur = PR.lyrInactiveBlur ? '1' : '0';
      root.dataset.lyrAlign = String(PR.lyrAlign || 'left');
      root.dataset.artLayout = layout;
      root.dataset.perfMode = String(PR.perfMode || 'auto');
      root.dataset.reduceBlur = PR.reduceBlur ? '1' : '0';
      root.dataset.hideMiniArt = PR.hideMiniArt ? '1' : '0';
      root.dataset.hideLyrPrev = PR.showLyricsPreview === false ? '1' : '0';
      root.dataset.dockCompact = PR.dockCompact ? '1' : '0';
      root.dataset.hideExplore = PR.hideExploreTab ? '1' : '0';
      root.style.setProperty('--lyr-fw', String(Number(PR.lyrFontWeight) || 700));
    }
    if (PR.customFontName && !document.getElementById('mp-custom-font-face')) {
      ensureCustomFontLoaded();
    }
    if (typeof syncDockTabsLayout === 'function') {
      try { syncDockTabsLayout(); } catch (_) {}
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setKeepScreenOn === 'function') {
      const keep = (typeof isLockScreenOpen === 'function' && isLockScreenOpen())
        ? (PR.lockKeepScreenOn !== false)
        : Boolean(PR.keepScreenOn);
      pageWin.AndroidMedia.setKeepScreenOn(keep);
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setBluetoothAutoplayEnabled === 'function') {
      pageWin.AndroidMedia.setBluetoothAutoplayEnabled(Boolean(PR.btAutoplay));
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setAutoShowOnLockScreen === 'function') {
      pageWin.AndroidMedia.setAutoShowOnLockScreen(Boolean(PR.lockAutoShow));
    }
  }

  function buildSafeBackupJsonString() {
    const payload = {
      schema: 'lucent-settings-backup-v1',
      exportedAt: new Date().toISOString(),
      prefs: sanitizePrefsForBackup(PR),
    };
    return JSON.stringify(payload, null, 2);
  }

  function applyImportedBackupJson(rawText) {
    try {
      const parsed = JSON.parse(String(rawText || '{}'));
      const srcPrefs = (parsed && parsed.prefs && typeof parsed.prefs === 'object') ? parsed.prefs : parsed;
      const clean = sanitizePrefsForBackup(srcPrefs);
      if (!Object.keys(clean).length) {
        toast('Backup file contained no settings');
        return;
      }
      Object.assign(PR, clean);
      savePR();
      applyPreferences();
      applyExtraCustomPrefs();
      toast(`Imported ${Object.keys(clean).length} settings`);
    } catch (err) {
      mpLogWarn('backup_import', err);
      toast('Invalid settings backup JSON');
    }
  }

  function exportSafeSettingsBackup() {
    const json = buildSafeBackupJsonString();
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lucent-settings-${new Date().toISOString().slice(0, 10)}.json`;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 250);
      toast('Saved settings backup locally');
    } catch (err) {
      mpLogWarn('backup_export', err);
      toast('Could not export settings backup');
    }
  }

  function importSafeSettingsBackup() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'application/json,.json';
    inp.style.display = 'none';
    inp.addEventListener('change', () => {
      const file = inp.files && inp.files[0];
      inp.remove();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => applyImportedBackupJson(reader.result);
      reader.readAsText(file);
    });
    document.body.appendChild(inp);
    inp.click();
  }

  function exportBackupViaCloudOrSaf() {
    const json = buildSafeBackupJsonString();
    const fname = `lucent-settings-${new Date().toISOString().slice(0, 10)}.json`;
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.saveBackupWithPicker === 'function') {
      pageWin.AndroidMedia.saveBackupWithPicker(json, fname);
      toast('Pick Google Drive or a folder to save backup');
      return;
    }
    exportSafeSettingsBackup();
  }

  function importBackupViaCloudOrSaf() {
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openBackupWithPicker === 'function') {
      pageWin.AndroidMedia.openBackupWithPicker();
      toast('Pick your backup from Google Drive or Files');
      return;
    }
    importSafeSettingsBackup();
  }

  pageWin.__mpOnSafBackupSaved = (ok) => {
    toast(ok ? 'Backup saved successfully' : 'Could not save backup');
  };
  pageWin.__mpOnSafBackupImported = (text) => {
    if (!text) return;
    applyImportedBackupJson(text);
  };

  function openStatsForNerdsModal() {
    const t = getCurrentTrack();
    const pipe = (typeof getAudioPipelineReport === 'function') ? getAudioPipelineReport(t) : null;
    const spEl = (typeof getSpotifyAudioEl === 'function') ? getSpotifyAudioEl() : null;
    const hz = (typeof MP_PERF !== 'undefined' && MP_PERF.measuredHz) ? `${MP_PERF.measuredHz} Hz` : 'Measuring…';
    const lyrLines = (typeof LY !== 'undefined' && LY)
      ? (Array.isArray(LY) ? LY.length : (Array.isArray(LY.lines) ? LY.lines.length : 0))
      : 0;
    const rows = [
      ['Track', (t && t.title) ? `${t.title} — ${t.artist || ''}` : 'None'],
      ['Track ID', (t && t.id) || '—'],
      ['Engine', String(S.engine || 'spotify')],
      ['Display Refresh', hz],
      ['Lyrics Loaded', `${lyrLines} lines (${(typeof LY !== 'undefined' && LY && LY.provider) || 'none'})`],
      ['Media ReadyState', spEl ? `rs=${spEl.readyState}, ns=${spEl.networkState}` : 'Local / N/A'],
      ['Pipeline Source', (pipe && pipe.source) || '—'],
      ['EQ / Spatial', `${PR.eqPreset || 'flat'} · ${PR.spatialMode || 'off'}`],
      ['User Agent', String(navigator.userAgent || '').slice(0, 96)],
    ];
    const body = rows.map(([k, v]) => el('div', {
      style: 'display:flex;justify-content:space-between;gap:12px;padding:7px 2px;border-bottom:1px solid rgba(255,255,255,.08);font-size:12.5px',
    }, [
      el('span', { style: 'color:var(--mut,#a1a1aa);flex:none', text: k }),
      el('span', { style: 'color:#fff;text-align:right;word-break:break-word;font-variant-numeric:tabular-nums', text: String(v) }),
    ]));
    openModal('Stats for Nerds', body);
  }

  function openLucentCustomizationModal() {
    ensureExtraPrefsDefaults();
    closeModal();
    closeFull();
    if (typeof settingsRouteStack !== 'undefined') {
      settingsRouteStack = ['lock_screen'];
    }
    if (typeof go === 'function') {
      go('settings');
      if (S.view === 'settings' && typeof renderView === 'function') renderView('settings');
    }
  }
