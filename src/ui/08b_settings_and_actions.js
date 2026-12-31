  let settingsRouteStack = [];
  const SETTINGS_ROUTE_TITLES = {
    root: 'settings',
    appearance: 'appearance',
    lock_screen: 'lockScreen',
    home_layout: 'homeNav',
    audio: 'audio',
    audio_quality: 'quality',
    audio_eq: 'equalizer',
    audio_playback: 'playbackMix',
    lyrics: 'lyricsStats',
    performance: 'performance',
    local_music: 'localMusic',
    storage: 'storage',
    backup: 'backupRestore',
    misc: 'miscellaneous',
    account: 'account',
    display_lang: 'languageUpdates',
  };
  const routeTitle = (k) => t(SETTINGS_ROUTE_TITLES[k] || k, k);

  function buildSettingsAccordionUI(targetContainer, opts = {}) {
    const isNorm = Boolean(opts.isNorm);
    const rerender = typeof opts.onRerender === 'function' ? opts.onRerender : () => {};
    const route = settingsRouteStack.length ? settingsRouteStack[settingsRouteStack.length - 1] : 'root';

    const pushRoute = (nextRoute) => {
      haptic('light');
      settingsRouteStack.push(nextRoute);
      rerender();
    };

    const mkToggleRow = (title, sub, val, onToggle) => {
      const btn = el('button', { type: 'button', className: 'st-row' }, [
        el('div', null, [el('b', { text: title }), ...(sub ? [el('small', { text: sub })] : [])]),
        el('span', { className: `mp-tg ${val ? 'on' : ''}`.trim() }),
      ]);
      btn.addEventListener('click', () => {
        haptic('light');
        onToggle();
        savePR();
        applyPreferences();
        rerender();
      });
      return btn;
    };

    const mkActionRow = (title, sub, handler, danger = false) => {
      const btn = el('button', { type: 'button', className: 'st-row', style: danger ? 'color:#ff6b81' : '' }, [
        el('div', null, [el('b', { text: title }), ...(sub ? [el('small', { text: sub })] : [])]),
        el('span', { style: 'color:var(--mut,#b3b3b3);font-size:18px;font-weight:700', text: '›' }),
      ]);
      btn.addEventListener('click', () => {
        haptic('light');
        handler(btn);
      });
      return btn;
    };

    const mkMorphTwoSeg = (valA, lblA, valB, lblB, curVal, onPick) => {
      const activeIdx = curVal === valB ? 1 : 0;
      const thumb = el('span', { className: 'mp-morph2-thumb' });
      const bA = el('button', { type: 'button', className: activeIdx === 0 ? 'on' : '', text: lblA });
      const bB = el('button', { type: 'button', className: activeIdx === 1 ? 'on' : '', text: lblB });
      const wrap = el('div', { className: 'mp-morph2', 'data-idx': String(activeIdx) }, [thumb, bA, bB]);
      const pick = (idx, val) => {
        haptic('light');
        wrap.dataset.idx = String(idx);
        bA.classList.toggle('on', idx === 0);
        bB.classList.toggle('on', idx === 1);
        onPick(val);
      };
      bA.addEventListener('click', () => pick(0, valA));
      bB.addEventListener('click', () => pick(1, valB));
      return wrap;
    };

    const mkGroup = (children) => el('div', { className: 'st-card-grp' }, children);

    const isSignedIn = AUTH.isAnonymous === false;
    const hasSavedVault = getSavedAccountsList().length > 0;
    const curAc = String(PR.ac || '#fa2d48').toLowerCase();
    const themeLabel = PR.th === 'light' ? 'Light' : (PR.th === 'auto' ? 'Auto' : 'Dark');
    const wifiQ = PR.wifiQuality || 'lossless';
    const cellQ = PR.cellularQuality || 'high';
    const pitchSemi = Number(PR.pitchSemitones || 0);
    const lyrProvLabel = String(PR.lyrProv || 'auto').toUpperCase();

    const ddRow = (label, sub, options, curVal, onPick) => {
      if (typeof mkCustomSelectRow === 'function') {
        return mkCustomSelectRow(label, sub, options, curVal, onPick);
      }
      return mkActionRow(label, sub, () => {});
    };

    if (route === 'root') {
      const quickSwitchBtn = el('button', {
        type: 'button',
        className: 'mp-dd-trigger',
        style: 'flex:none;max-width:none',
        text: isSignedIn || hasSavedVault ? 'Switch' : 'Sign in',
      });
      quickSwitchBtn.addEventListener('click', () => {
        haptic('light');
        if (isSignedIn || hasSavedVault) openAccountSwitcherModal();
        else startSpotifyLoginFlow();
      });

      targetContainer.appendChild(mkGroup([
        el('div', { style: 'display:flex;align-items:center;gap:12px;padding:12px 2px' }, [
          el('div', { className: 'av', style: 'width:46px;height:46px;flex:none' }, AUTH.pfpUrl ? [el('img', { src: AUTH.pfpUrl, alt: 'Avatar' })] : []),
          el('div', { style: 'min-width:0;flex:1' }, [
            el('b', { style: 'display:block;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: AUTH.displayName || (isSignedIn ? 'Spotify Account' : 'Guest') }),
            el('small', { style: 'color:var(--mut,#b3b3b3)', text: isSignedIn ? (AUTH.username || 'Connected') : 'Not signed in' }),
          ]),
          quickSwitchBtn,
        ]),
      ]));

      const curLangObj = APP_LANGS.find((lg) => lg.code === getAppLang()) || APP_LANGS[0];
      const coverLbl = (typeof normalizeCoverLayout === 'function' ? normalizeCoverLayout(PR.coverArtLayout) : (PR.coverArtLayout || 'blend'));
      const lockLbl = (typeof normalizeCoverLayout === 'function' ? normalizeCoverLayout(PR.lockCoverStyle) : (PR.lockCoverStyle || 'blend'));
      const localCount = S.tracks.filter((x) => x.source === 'local').length;
      const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());

      targetContainer.appendChild(mkGroup([
        mkActionRow('Weekly Recap', (typeof getWeeklyRecapSummaryLabel === 'function' ? getWeeklyRecapSummaryLabel() : 'Your week in sound'), () => {
          if (typeof openWeeklyRecapModal === 'function') openWeeklyRecapModal();
        }),
      ]));

      targetContainer.appendChild(mkGroup([
        mkActionRow(t('appearance', 'Appearance'), `${themeLabel} · ${cap(PR.lgType || 'frosted')} · ${cap(coverLbl)}`, () => pushRoute('appearance')),
        mkActionRow(t('lockScreen', 'Lock Screen'), `${cap(lockLbl)} · Canva ${PR.lockCanvaEnabled !== false ? t('on', 'on') : t('off', 'off')}`, () => pushRoute('lock_screen')),
        mkActionRow(t('homeNav', 'Home & Navigation'), `Cover Flow · Radio ${PR.showRadioTab ? t('on', 'on') : t('off', 'off')}`, () => pushRoute('home_layout')),
        ...(!IS_DESKTOP_EXT ? [mkActionRow(t('widgets', 'Home Screen Widgets'), t('widgetsSub', 'Customize home screen widgets'), () => openWidgetCustomizerModal())] : []),
      ]));

      targetContainer.appendChild(mkGroup([
        mkActionRow(t('audio', 'Audio'), `Wi-Fi ${wifiQ} · EQ ${PR.eqMode || 'graphic'}`, () => pushRoute('audio')),
        mkActionRow(t('lyricsStats', 'Lyrics & Stats'), `${lyrProvLabel} · ${Math.round((STATS.totalSeconds || 0) / 60)} min`, () => pushRoute('lyrics')),
        mkActionRow(t('performance', 'Performance'), `${cap(PR.perfMode || 'auto')}${PR.reduceBlur ? ' · Blur off' : ''}`, () => pushRoute('performance')),
      ]));

      targetContainer.appendChild(mkGroup([
        mkActionRow(t('localMusic', 'Local Music'), localCount === 1 ? '1 track' : `${localCount} tracks`, () => pushRoute('local_music')),
        mkActionRow(t('storage', 'Storage'), `${formatSizeMbLabel(getCacheLimitMb())} · ${S.spPl.length} playlists`, () => pushRoute('storage')),
        mkActionRow(t('backupRestore', 'Backup & Restore'), t('backupSub', 'Local storage & Google Drive'), () => pushRoute('backup')),
        mkActionRow(t('miscellaneous', 'Miscellaneous'), t('miscSub', 'Haptics, Bluetooth, diagnostics'), () => pushRoute('misc')),
        mkActionRow(t('account', 'Account'), isSignedIn ? (AUTH.displayName || t('manageAccount', 'Manage account')) : t('signIn', 'Sign in'), () => pushRoute('account')),
      ]));

      targetContainer.appendChild(mkGroup([
        mkActionRow(t('languageUpdates', 'Language & Updates'), `${curLangObj.label}`, () => pushRoute('display_lang')),
      ]));
      return;
    }

    if (route === 'appearance') {
      const swatches = [
        ['#fa2d48', 'Crimson Red'],
        ['#1db954', 'Spotify Green'],
        ['#8b5cf6', 'Violet'],
        ['#3b82f6', 'Ocean Blue'],
        ['#f97316', 'Sunset Orange'],
        ['#ec4899', 'Rose Pink'],
        ['#eab308', 'Amber Gold'],
        ['#06b6d4', 'Cyan Teal'],
      ];
      const swatchRow = el('div', { className: 'st-swatches' }, swatches.map(([hex, label]) => {
        const b = el('button', {
          type: 'button',
          className: `st-swatch ${curAc === hex.toLowerCase() ? 'on' : ''}`.trim(),
          style: `background:${hex}`,
          'aria-label': label,
          title: label,
        });
        b.addEventListener('click', () => {
          haptic('light');
          PR.ac = hex;
          applyPreferences();
          rerender();
          toast(`Theme color: ${label}`);
        });
        return b;
      }));
      const customColorInp = el('input', {
        type: 'color',
        value: /^#[0-9a-f]{6}$/i.test(curAc) ? curAc : '#fa2d48',
        'aria-label': 'Custom theme color',
        style: 'position:absolute;inset:-8px;width:48px;height:48px;border:0;opacity:0;cursor:pointer;padding:0',
      });
      customColorInp.addEventListener('change', () => {
        PR.ac = customColorInp.value || '#fa2d48';
        applyPreferences();
        rerender();
        toast('Custom theme color applied');
      });
      const customColorWrap = el('label', {
        title: 'Custom color',
        style: 'position:relative;display:inline-block;width:32px;height:32px;border-radius:50%;overflow:hidden;cursor:pointer;flex:none;border:2px solid rgba(255,255,255,0.42);background:conic-gradient(#ff3b30,#ff9500,#ffcc00,#34c759,#007aff,#af52de,#ff2d55,#ff3b30)',
      }, [customColorInp]);
      swatchRow.appendChild(customColorWrap);

      const themeModeSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0' }, ['auto', 'light', 'dark'].map((v) => {
        const b = el('button', { type: 'button', className: PR.th === v ? 'on' : '', text: v[0].toUpperCase() + v.slice(1) });
        b.addEventListener('click', () => {
          PR.th = v;
          applyPreferences();
          rerender();
          toast(`Theme: ${v}`);
        });
        return b;
      }));

      const radiusSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0' }, [
        [12, 'Sharp 12px'],
        [18, 'Rounded 18px'],
        [24, 'Pill 24px'],
      ].map(([rVal, lbl]) => {
        const b = el('button', { type: 'button', className: Number(PR.uiCardRadius || 18) === rVal ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.uiCardRadius = rVal;
          applyPreferences();
          rerender();
        });
        return b;
      }));

      const curLgType = ['frosted', 'regular', 'dark'].includes(PR.lgType) ? PR.lgType : 'frosted';
      const glassSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0' }, [
        ['frosted', 'Frosted Glass'],
        ['regular', 'Regular Glass'],
        ['dark', 'Dark Glass'],
      ].map(([gVal, lbl]) => {
        const b = el('button', { type: 'button', className: curLgType === gVal ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.lgType = gVal;
          savePR();
          applyPreferences();
          rerender();
        });
        return b;
      }));

      const blurLbl = el('span', { style: 'font-size:12px;font-weight:700;color:var(--fg,#fff)', text: `${Math.round(PR.lgBlur ?? 24)} px` });
      const blurSlider = el('input', { type: 'range', className: 'ch-range', min: '0', max: '50', step: '1', value: String(Math.round(PR.lgBlur ?? 24)) });
      const refLbl = el('span', { style: 'font-size:12px;font-weight:700;color:var(--fg,#fff)', text: `${Math.round(PR.lgRefract ?? 55)}` });
      const refSlider = el('input', { type: 'range', className: 'ch-range', min: '0', max: '120', step: '1', value: String(Math.round(PR.lgRefract ?? 55)) });

      const lgPrevStage = el('div', { style: 'position:relative;margin-top:12px;border-radius:20px;overflow:hidden;height:96px;border:1px solid rgba(255,255,255,0.16);background:linear-gradient(135deg,#0ea5e9 0%,#8b5cf6 36%,#ec4899 70%,#f59e0b 100%)' });
      const lgPrevCv = el('canvas', { width: '540', height: '140', style: 'width:100%;height:100%;display:block' });
      const lgPrevPill = el('div', {
        className: 'liquid-glass',
        style: 'position:absolute;left:18px;right:18px;top:50%;transform:translateY(-50%);padding:12px 16px;border-radius:999px;text-align:center;font-size:13.5px;font-weight:700;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.45);contain:layout paint',
        text: `${curLgType === 'regular' ? 'Regular Chromatic Refraction' : (curLgType === 'dark' ? 'Dark Smoked Liquid Glass' : 'Frosted Liquid Glass')}`,
      });
      lgPrevStage.appendChild(lgPrevCv);
      lgPrevStage.appendChild(lgPrevPill);
      try {
        const ctx = lgPrevCv.getContext('2d');
        if (ctx) {
          const W = lgPrevCv.width, H = lgPrevCv.height;
          const g = ctx.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, '#0ea5e9');
          g.addColorStop(0.36, '#8b5cf6');
          g.addColorStop(0.7, '#ec4899');
          g.addColorStop(1, '#f59e0b');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
          for (const [cx, cy, cr, col] of [[90, 42, 34, '#fef08a'], [190, 96, 40, '#34d399'], [310, 48, 44, '#38bdf8'], [430, 88, 38, '#f472b6'], [500, 34, 28, '#ffffff']]) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(cx, cy, cr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          for (let rx = 24; rx < W; rx += 56) ctx.fillRect(rx, 0, 12, H);
        }
      } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }

      blurSlider.addEventListener('input', () => {
        PR.lgBlur = Number(blurSlider.value) || 0;
        blurLbl.textContent = `${Math.round(PR.lgBlur)} px`;
        syncRangePct(blurSlider);
        scheduleApplyGlassLive(lgPrevPill);
      });
      blurSlider.addEventListener('change', () => commitGlassLivePrefs());

      refSlider.addEventListener('input', () => {
        PR.lgRefract = Number(refSlider.value) || 0;
        refLbl.textContent = `${Math.round(PR.lgRefract)}`;
        syncRangePct(refSlider);
        scheduleApplyGlassLive(lgPrevPill);
      });
      refSlider.addEventListener('change', () => commitGlassLivePrefs());
      syncRangePct(blurSlider);
      syncRangePct(refSlider);

      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:6px', text: 'App Brightness Mode' }),
        themeModeSeg,
        mkToggleRow('AMOLED Pure Black', 'True #000 background for OLED screens', Boolean(PR.amoled), () => { PR.amoled = !PR.amoled; }),
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'Accent Theme Color' }),
        swatchRow,
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'Card & Cover Corner Radius' }),
        radiusSeg,
      ]));

      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:6px', text: 'Liquid Glass' }),
        glassSeg,
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:8px' }, [
          el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Glass Blur' }),
          blurLbl,
        ]),
        blurSlider,
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:8px' }, [
          el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Refraction' }),
          refLbl,
        ]),
        refSlider,
        lgPrevStage,
      ]));

      const appCoverNorm = (typeof normalizeCoverLayout === 'function') ? normalizeCoverLayout(PR.coverArtLayout) : (PR.coverArtLayout || 'blend');
      const playerStyleSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0 4px' }, [
        ['blend', 'Blended'],
        ['normal', 'Normal'],
      ].map(([v, lbl]) => {
        const b = el('button', { type: 'button', className: appCoverNorm === v ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.coverArtLayout = v;
          savePR();
          if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs();
          rerender();
        });
        return b;
      }));

      const animSegApp = el('div', { className: 'ch-seg', style: 'margin:8px 0 4px' }, [
        ['all', 'All'],
        ['minimum', 'Minimal'],
        ['none', 'Off'],
      ].map(([v, lbl]) => {
        const curA = PR.animMode === 'none' || PR.animMode === 'minimum' ? PR.animMode : 'all';
        const b = el('button', { type: 'button', className: curA === v ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.animMode = v;
          PR.rm = v === 'none';
          savePR();
          applyPreferences();
          rerender();
        });
        return b;
      }));

      const fontOpts = (typeof getFontOptionsList === 'function') ? getFontOptionsList() : [
        ['system', 'System'], ['sans', 'Clean Sans'], ['serif', 'Editorial Serif'], ['rounded', 'Rounded'], ['mono', 'Monospace'], ['display', 'Display'],
      ];
      const fontSizePct = Math.round((Number(PR.uiFontScale) || 1) * 100);
      const fontSizeLbl = el('span', { style: 'font-size:12px;font-weight:700;color:var(--fg,#fff)', text: `${fontSizePct}%` });
      const fontSizeSlider = el('input', { type: 'range', className: 'ch-range', min: '85', max: '125', step: '5', value: String(fontSizePct) });
      fontSizeSlider.addEventListener('input', () => {
        const pct = Number(fontSizeSlider.value) || 100;
        PR.uiFontScale = pct / 100;
        fontSizeLbl.textContent = `${pct}%`;
        syncRangePct(fontSizeSlider);
        const r = document.getElementById('mp-root');
        if (r) r.style.setProperty('--ui-font-scale', String(PR.uiFontScale));
      });
      fontSizeSlider.addEventListener('change', () => { savePR(); if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); });
      syncRangePct(fontSizeSlider);

      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:6px', text: t('appPlayerStyle', 'App Player Style') }),
        playerStyleSeg,
        ddRow(t('appFont', 'App Font'), t('appFontSub', 'Typeface for menus and player'), fontOpts, PR.uiFont || 'system', (v) => {
          PR.uiFont = v;
          savePR();
          if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs();
        }),
        mkActionRow(t('importFont', 'Import Custom Font'), PR.customFontName ? `Active: ${PR.customFontName}` : 'Choose .ttf, .otf, or .woff2 file', () => {
          if (typeof importCustomFontFile === 'function') importCustomFontFile(rerender);
        }),
        ...(PR.customFontName ? [mkActionRow(t('removeFont', 'Remove Custom Font'), PR.customFontName, () => {
          if (typeof removeCustomFontFile === 'function') removeCustomFontFile(rerender);
        }, true)] : []),
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:10px' }, [
          el('small', { style: 'color:var(--mut,#b3b3b3)', text: t('fontSize', 'Font Size') }),
          fontSizeLbl,
        ]),
        fontSizeSlider,
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: t('animMode', 'Animations') }),
        animSegApp,
        mkToggleRow(t('hideLyrPrev', 'Hide Lyrics Preview'), 'Hide inline lyric line under the track title', PR.showLyricsPreview === false, () => { PR.showLyricsPreview = PR.showLyricsPreview === false; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); }),
        mkToggleRow(t('blurUnfocused', 'Blur Unfocused Lyrics'), 'Softly blur inactive lyric lines', Boolean(PR.lyrInactiveBlur), () => { PR.lyrInactiveBlur = !PR.lyrInactiveBlur; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); }),
        ddRow('Lyrics Alignment', 'Text alignment in lyrics view', [['left', 'Left'], ['center', 'Center']], PR.lyrAlign || 'left', (v) => {
          PR.lyrAlign = v;
          savePR();
          if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs();
        }),
        ddRow('Lyrics Weight', 'Thickness of lyric text', [['500', 'Medium'], ['600', 'Semi-Bold'], ['700', 'Bold'], ['800', 'Extra Bold']], String(PR.lyrFontWeight || 700), (v) => {
          PR.lyrFontWeight = Number(v) || 700;
          savePR();
          if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs();
        }),
      ]));
      return;
    }

    if (route === 'lock_screen') {
      if (typeof ensureExtraPrefsDefaults === 'function') ensureExtraPrefsDefaults();
      const overlaySubEl = el('small', { text: 'Checking permission…' });
      const restrictedNoticeWrap = el('div', {
        style: 'margin:8px 12px 10px;padding:12px 13px;border-radius:12px;border:1px solid rgba(250,45,72,0.34);background:rgba(250,45,72,0.08);display:none',
      });
      const showNoticeState = (ok) => {
        clearEl(restrictedNoticeWrap);
        if (ok) {
          restrictedNoticeWrap.style.display = 'block';
          restrictedNoticeWrap.style.borderColor = 'rgba(74,222,128,0.28)';
          restrictedNoticeWrap.style.background = 'rgba(74,222,128,0.07)';
          const resetBtn = el('button', {
            type: 'button',
            style: 'background:none;border:none;padding:0;margin-left:6px;color:inherit;text-decoration:underline;font-size:12px;font-weight:700;cursor:pointer',
            text: 'App Info',
          });
          resetBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            haptic('light');
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openAppInfoSettings === 'function') {
              pageWin.AndroidMedia.openAppInfoSettings();
            }
          });
          restrictedNoticeWrap.appendChild(el('div', { style: 'font-size:12px;line-height:1.4;color:var(--mut,#b3b3b3)' }, [
            'Allowed. If Android ever disables this after an update, unlock Allow restricted settings in ',
            resetBtn,
            ' (3 dots top-right).',
          ]));
        } else {
          restrictedNoticeWrap.style.display = 'block';
          restrictedNoticeWrap.style.borderColor = 'rgba(250,45,72,0.38)';
          restrictedNoticeWrap.style.background = 'rgba(250,45,72,0.09)';
          const btnOverlayNow = el('button', {
            type: 'button',
            className: 'mp-dd-trigger',
            style: 'flex:1;justify-content:center;max-width:none',
            text: '1. Overlay Switch',
          });
          btnOverlayNow.addEventListener('click', (e) => {
            e.stopPropagation();
            haptic('light');
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openOverlayPermissionSettings === 'function') {
              pageWin.AndroidMedia.openOverlayPermissionSettings();
            }
          });
          const btnAppInfoNow = el('button', {
            type: 'button',
            className: 'mp-dd-trigger',
            style: 'flex:1;justify-content:center;max-width:none',
            text: '2. App Info',
          });
          btnAppInfoNow.addEventListener('click', (e) => {
            e.stopPropagation();
            haptic('light');
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openAppInfoSettings === 'function') {
              pageWin.AndroidMedia.openAppInfoSettings();
            }
          });
          restrictedNoticeWrap.appendChild(el('div', { style: 'font-size:12.5px;font-weight:700;margin-bottom:4px;color:var(--fg,#fff)' }, ['How to enable Restricted setting (Android 13+)']));
          restrictedNoticeWrap.appendChild(el('div', { style: 'font-size:12px;line-height:1.45;color:var(--mut,#b3b3b3);margin-bottom:9px' }, [
            'Android blocks this toggle for apps installed outside the Play Store. Tap 1 and try switching it on once so Android shows "Restricted setting". Then tap 2 (App Info), tap the 3 dots top-right, choose Allow restricted settings, and return to switch it on.',
          ]));
          restrictedNoticeWrap.appendChild(el('div', { style: 'display:flex;gap:8px' }, [btnOverlayNow, btnAppInfoNow]));
        }
      };

      const refreshOverlayStatus = () => {
        if (!pageWin.AndroidMedia || typeof pageWin.AndroidMedia.canDrawOverlays !== 'function') {
          overlaySubEl.textContent = 'Available on Android';
          restrictedNoticeWrap.style.display = 'none';
          return;
        }
        Promise.resolve(pageWin.AndroidMedia.canDrawOverlays())
          .then((ok) => {
            overlaySubEl.textContent = ok ? 'Allowed' : 'Tap to allow';
            overlaySubEl.style.color = ok ? '#4ade80' : 'var(--ac,#fa2d48)';
            showNoticeState(Boolean(ok));
          })
          .catch(() => {
            overlaySubEl.textContent = 'Tap to manage';
            showNoticeState(false);
          });
      };
      refreshOverlayStatus();

      const overlayRow = el('button', { type: 'button', className: 'st-row' }, [
        el('div', { style: 'min-width:0;flex:1' }, [
          el('b', { text: 'Display over other apps' }),
          overlaySubEl,
        ]),
        el('span', { style: 'color:var(--mut,#b3b3b3);font-size:18px;font-weight:700', text: '›' }),
      ]);
      const openOverlayGuideModal = () => {
        const launchOverlay = () => {
          haptic('light');
          if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openOverlayPermissionSettings === 'function') {
            pageWin.AndroidMedia.openOverlayPermissionSettings();
          }
        };
        const launchAppInfo = () => {
          haptic('light');
          if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openAppInfoSettings === 'function') {
            pageWin.AndroidMedia.openAppInfoSettings();
          }
        };
        const stepRow = (title, desc, onClick) => {
          const btn = el('button', { type: 'button', className: 'st-row', style: 'width:100%;text-align:left' }, [
            el('div', { style: 'min-width:0;flex:1' }, [
              el('b', { text: title }),
              el('small', { text: desc }),
            ]),
            el('span', { style: 'color:var(--mut,#b3b3b3);font-size:18px;font-weight:700', text: '›' }),
          ]);
          btn.addEventListener('click', onClick);
          return btn;
        };
        const closeGuideModal = () => {
          window.removeEventListener('focus', onFocusCheck);
          if (isNorm && typeof closeNormalModal === 'function') closeNormalModal();
          else closeModal();
        };
        const doneBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%;margin-top:12px', text: 'Done' });
        doneBtn.addEventListener('click', () => {
          refreshOverlayStatus();
          closeGuideModal();
        });
        const onFocusCheck = () => {
          if (!pageWin.AndroidMedia || typeof pageWin.AndroidMedia.canDrawOverlays !== 'function') return;
          setTimeout(() => {
            Promise.resolve(pageWin.AndroidMedia.canDrawOverlays()).then((ok) => {
              refreshOverlayStatus();
              if (ok) {
                closeGuideModal();
                toast('Display over other apps allowed');
              }
            }).catch(() => {});
          }, 420);
        };
        window.addEventListener('focus', onFocusCheck);
        const guideNodes = [
          el('p', { style: 'margin:0 0 12px;font-size:13px;line-height:1.45;color:var(--mut,#b3b3b3)', text: 'Android 13+ blocks this toggle once for apps installed outside Play Store. Unlock Restricted settings in two taps:' }),
          stepRow('1. Open Display over other apps', 'Tap the switch once so Android shows "Restricted setting".', launchOverlay),
          stepRow('2. Open App Info', 'Tap the 3 dots (top-right) and choose Allow restricted settings.', launchAppInfo),
          el('div', { style: 'padding:10px 4px 2px;font-size:12.5px;line-height:1.4;color:var(--mut,#b3b3b3)', text: '3. Return to Step 1 and switch Display over other apps on.' }),
          doneBtn,
        ];
        if (isNorm && typeof openNormalModal === 'function') openNormalModal('Allow Display over other apps', guideNodes);
        else openModal('Allow Display over other apps', guideNodes);
      };

      overlayRow.addEventListener('click', () => {
        haptic('light');
        if (!pageWin.AndroidMedia || typeof pageWin.AndroidMedia.openOverlayPermissionSettings !== 'function') {
          toast('Overlay permission is Android only');
          return;
        }
        Promise.resolve(pageWin.AndroidMedia.canDrawOverlays ? pageWin.AndroidMedia.canDrawOverlays() : false)
          .then((ok) => {
            if (ok) {
              pageWin.AndroidMedia.openOverlayPermissionSettings();
              const onFocus = () => {
                window.removeEventListener('focus', onFocus);
                setTimeout(refreshOverlayStatus, 450);
              };
              window.addEventListener('focus', onFocus);
            } else {
              openOverlayGuideModal();
            }
          })
          .catch(() => openOverlayGuideModal());
      });

      const lockStyleNorm = (typeof normalizeCoverLayout === 'function') ? normalizeCoverLayout(PR.lockCoverStyle) : (PR.lockCoverStyle || 'blend');
      const lockStyleSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0 4px' }, [
        ['blend', 'Blended'],
        ['normal', 'Normal'],
      ].map(([v, lbl]) => {
        const b = el('button', { type: 'button', className: lockStyleNorm === v ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.lockCoverStyle = v;
          savePR();
          rerender();
        });
        return b;
      }));

      targetContainer.appendChild(mkGroup([
        mkActionRow('Open Lock Screen', 'Preview right now', () => {
          if (typeof openLockScreenMode === 'function') openLockScreenMode();
        }),
        ...(!IS_DESKTOP_EXT ? [overlayRow, restrictedNoticeWrap] : []),
        ...(!IS_DESKTOP_EXT ? [mkToggleRow(
          'Show when phone locks',
          'Opens when screen turns off while playing',
          Boolean(PR.lockAutoShow),
          () => {
            PR.lockAutoShow = !PR.lockAutoShow;
            if (PR.lockAutoShow) PR.lockShowWhenLocked = true;
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setAutoShowOnLockScreen === 'function') {
              pageWin.AndroidMedia.setAutoShowOnLockScreen(Boolean(PR.lockAutoShow));
            }
          }
        )] : []),
        ...(!IS_DESKTOP_EXT ? [mkToggleRow(
          'Stay pinned over lock screen',
          'Stays open until you tap × or swipe down',
          Boolean(PR.lockShowWhenLocked),
          () => { PR.lockShowWhenLocked = !PR.lockShowWhenLocked; }
        )] : []),
      ]));

      const lockLyrStyleSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0 4px' }, [
        ['kinetic', 'Stacked Words'],
        ['classic', 'Classic Scroll'],
      ].map(([v, lbl]) => {
        const curL = PR.lockLyricsStyle === 'classic' ? 'classic' : 'kinetic';
        const b = el('button', { type: 'button', className: curL === v ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.lockLyricsStyle = v;
          savePR();
          rerender();
        });
        return b;
      }));

      const lockKwPct = Math.round((Number(PR.lockKineticScale) || 1) * 100);
      const lockKwLbl = el('span', { style: 'font-size:12px;font-weight:700;color:var(--fg,#fff)', text: `${lockKwPct}%` });
      const lockKwSlider = el('input', { type: 'range', className: 'ch-range', min: '65', max: '145', step: '5', value: String(lockKwPct) });
      lockKwSlider.addEventListener('input', () => {
        const pct = Number(lockKwSlider.value) || 100;
        PR.lockKineticScale = pct / 100;
        lockKwLbl.textContent = `${pct}%`;
        syncRangePct(lockKwSlider);
        const lk = document.getElementById('mp-lock-screen');
        if (lk) lk.style.setProperty('--lock-kw-scale', String(PR.lockKineticScale));
      });
      lockKwSlider.addEventListener('change', () => savePR());
      syncRangePct(lockKwSlider);
      const lockFontOpts = (typeof getFontOptionsList === 'function') ? getFontOptionsList() : [
        ['system', 'System'], ['sans', 'Clean Sans'], ['serif', 'Editorial Serif'], ['rounded', 'Rounded'], ['mono', 'Monospace'], ['display', 'Display'],
      ];
      const lockClockOpts = [
        ['outline', 'Editorial Outline'],
        ['solid', 'Bold Solid'],
        ['glass', 'Liquid Glass'],
        ['minimal', 'Light Minimal'],
        ['neon', 'Glow Serif'],
        ['editorial', 'Italic Serif'],
        ['chrome', 'Liquid Chrome'],
        ['pill', 'Frosted Pill'],
        ['stacked', 'Ultra Bold'],
        ['retro', 'Mono Matrix'],
      ];
      const curClkStyle = PR.lockClockStyle || 'outline';
      const curClkPct = Math.round(Math.max(65, Math.min(140, (Number(PR.lockClockScale) || 1) * 100)));
      const nowPrev = new Date();
      const prevTrack = (typeof getCurrentTrack === 'function') ? getCurrentTrack() : null;
      const prevCover = (prevTrack && (prevTrack.cover || prevTrack.art)) ? upgradeSpotifyArtUrl(prevTrack.cover || prevTrack.art) : '';
      const clkPrevNum = el('div', {
        className: 'mp-clk-prev-num',
        'data-clock-style': curClkStyle,
        style: `position:relative;z-index:2;font-variant-numeric:tabular-nums;line-height:0.96;font-size:${Math.round(52 * curClkPct / 100)}px;transition:font-size .12s ease`,
        text: typeof formatLockClock === 'function' ? formatLockClock(nowPrev) : '12:45',
      });
      if (typeof getFontStackForKey === 'function') {
        clkPrevNum.style.setProperty('--lock-font', getFontStackForKey(PR.lockFont || 'system'));
      }
      const clkPrevCard = el('div', {
        style: `position:relative;border-radius:18px;overflow:hidden;min-height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:16px 12px;margin:8px 0 12px;border:1px solid rgba(255,255,255,.16);background:#0c0e14;`,
      }, [
        el('div', {
          style: `position:absolute;inset:-14%;background-size:cover;background-position:center;filter:blur(22px) saturate(1.25) brightness(.44);${prevCover ? `background-image:url("${prevCover.replace(/"/g, '\\"')}")` : 'background:linear-gradient(135deg,#2a3448,#141720)'};`,
        }),
        el('div', { style: 'position:relative;z-index:2;font-size:12px;font-weight:700;color:rgba(255,255,255,.92);font-family:Georgia,serif;text-shadow:0 2px 8px rgba(0,0,0,.5)', text: typeof formatLockDateLong === 'function' ? formatLockDateLong(nowPrev) : 'Mon, 28 Dec' }),
        clkPrevNum,
        el('div', { style: 'position:relative;z-index:2;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.6);margin-top:4px', text: 'LIVE PREVIEW' }),
      ]);
      const updateClkPreview = () => {
        if (typeof ensureLockScreenStyles === 'function') ensureLockScreenStyles();
        const st = PR.lockClockStyle || 'outline';
        const pct = Math.max(65, Math.min(140, Math.round((Number(PR.lockClockScale) || 1) * 100)));
        clkPrevNum.dataset.clockStyle = st;
        clkPrevNum.style.fontSize = `${Math.round(52 * pct / 100)}px`;
        clkPrevNum.textContent = typeof formatLockClock === 'function' ? formatLockClock(new Date()) : '12:45';
        if (typeof getFontStackForKey === 'function') {
          clkPrevNum.style.setProperty('--lock-font', getFontStackForKey(PR.lockFont || 'system'));
        }
        const lk = document.getElementById('mp-lock-screen');
        if (lk) {
          lk.dataset.clockStyle = st;
          lk.style.setProperty('--lock-clock-scale', String(pct / 100));
        }
      };
      if (typeof ensureLockScreenStyles === 'function') ensureLockScreenStyles();
      const lockClkLbl = el('span', { style: 'font-size:12px;font-weight:700;color:var(--fg,#fff)', text: `${curClkPct}%` });
      const lockClkSlider = el('input', { type: 'range', className: 'ch-range', min: '65', max: '140', step: '5', value: String(curClkPct) });
      lockClkSlider.addEventListener('input', () => {
        const pct = Number(lockClkSlider.value) || 100;
        PR.lockClockScale = pct / 100;
        lockClkLbl.textContent = `${pct}%`;
        syncRangePct(lockClkSlider);
        updateClkPreview();
      });
      lockClkSlider.addEventListener('change', () => savePR());
      syncRangePct(lockClkSlider);

      const clkChipStrip = el('div', {
        style: 'display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0 8px;-webkit-overflow-scrolling:touch',
      });
      const syncClkChips = () => {
        const cur = PR.lockClockStyle || 'outline';
        Array.from(clkChipStrip.children).forEach((ch) => {
          const on = ch.dataset.clkKey === cur;
          ch.style.background = on ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.09)';
          ch.style.color = on ? '#111318' : '#fff';
          ch.style.borderColor = on ? '#fff' : 'rgba(255,255,255,0.18)';
        });
      };
      lockClockOpts.forEach(([k, lbl]) => {
        const ch = el('button', {
          type: 'button',
          'data-clk-key': k,
          style: 'flex:none;height:32px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.09);color:#fff;font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;transition:background .14s ease,color .14s ease',
          text: lbl,
        });
        ch.addEventListener('click', () => {
          haptic('light');
          PR.lockClockStyle = k;
          savePR();
          updateClkPreview();
          syncClkChips();
        });
        clkChipStrip.appendChild(ch);
      });
      syncClkChips();

      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:6px', text: 'Lock Screen Cover Style' }),
        lockStyleSeg,
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'Clock Preview' }),
        clkPrevCard,
        clkChipStrip,
        ddRow('Clock Style', 'Applies to Lock Screen clock', lockClockOpts, curClkStyle, (v) => {
          PR.lockClockStyle = v;
          savePR();
          updateClkPreview();
          syncClkChips();
        }),
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:8px' }, [
          el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Clock Size' }),
          lockClkLbl,
        ]),
        lockClkSlider,
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'Lock Screen Lyrics Style' }),
        lockLyrStyleSeg,
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:10px' }, [
          el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Stacked Lyrics Size' }),
          lockKwLbl,
        ]),
        lockKwSlider,
        ddRow('Clock & Player Font', 'Separate from app font', lockFontOpts, PR.lockFont || 'system', (v) => {
          PR.lockFont = v;
          savePR();
          updateClkPreview();
        }),
        mkToggleRow('Canva / Video', 'Loop video backdrop when track has one', PR.lockCanvaEnabled !== false, () => { PR.lockCanvaEnabled = PR.lockCanvaEnabled === false; }),
        mkToggleRow('Auto-hide Shuffle & Repeat', 'Hide Shuffle & Repeat pills after a few idle seconds', PR.lockAutoHideSR !== false, () => { PR.lockAutoHideSR = PR.lockAutoHideSR === false; }),
        mkToggleRow('Always-On Display', 'Keep screen awake on Lock Screen even when paused', Boolean(PR.lockAod), () => { PR.lockAod = !PR.lockAod; }),
        mkToggleRow('24-Hour Clock', 'Use 24h time format', Boolean(PR.lockClock24h), () => { PR.lockClock24h = !PR.lockClock24h; updateClkPreview(); }),
        mkToggleRow('Keep screen on', 'Prevent sleep while Lock Screen is open', PR.lockKeepScreenOn !== false, () => { PR.lockKeepScreenOn = PR.lockKeepScreenOn === false; }),
      ]));
      return;
    }

    if (route === 'home_layout') {
      const cfSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0 6px' }, [
        ['recent', 'Recent Plays'],
        ['playlists', 'Playlists'],
        ['liked', 'Liked Songs'],
      ].map(([val, lbl]) => {
        const curCf = PR.coverFlowSource || 'recent';
        const b = el('button', { type: 'button', className: curCf === val ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.coverFlowSource = val;
          savePR();
          rerender();
          toast(`Home 3D Cover Flow: ${lbl}`);
        });
        return b;
      }));

      const extOpenMorph = mkMorphTwoSeg('page', 'Full Page View', 'modal', 'Quick Popup', PR.externalPlOpenMode === 'modal' ? 'modal' : 'page', (val) => {
        PR.externalPlOpenMode = val;
        applyPreferences();
        setTimeout(rerender, 220);
      });

      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:6px', text: 'Home 3D Cover Flow Source' }),
        cfSeg,
        mkToggleRow('Show Radio Tab in Dock', 'Toggle Radio tab in Liquid Glass bottom bar', Boolean(PR.showRadioTab), () => { PR.showRadioTab = !PR.showRadioTab; }),
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'External Playlists Menu' }),
        extOpenMorph,
      ]));

      const secNames = {
        coverflow: '3D Cover Flow',
        toppicks: 'Top Picks for You',
        recents: 'Recents',
        artists: 'Popular Artists',
        albums: 'Albums & Singles',
      };
      const defaultOrder = ['coverflow', 'toppicks', 'recents', 'artists', 'albums'];
      const curOrder = Array.isArray(PR.homeSections) && PR.homeSections.length
        ? [...new Set([...PR.homeSections, ...defaultOrder])]
        : [...defaultOrder];
      const hiddenSet = new Set(Array.isArray(PR.hiddenHomeSections) ? PR.hiddenHomeSections : []);

      const layoutRows = [
        el('div', { className: 'st-row', style: 'min-height:46px' }, [
          el('div', null, [
            el('b', { text: 'Customize Home Layout' }),
            el('small', { text: 'Move sections (↑ / ↓) or hide sections you do not want on Home' }),
          ]),
        ]),
      ];
      curOrder.forEach((secKey, idx) => {
        const isShown = !hiddenSet.has(secKey);
        const upBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'padding:5px 9px;font-size:12px', text: '↑', disabled: idx === 0 });
        const dnBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'padding:5px 9px;font-size:12px', text: '↓', disabled: idx === curOrder.length - 1 });
        upBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (idx <= 0) return;
          const next = [...curOrder];
          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
          PR.homeSections = next;
          savePR();
          rerender();
        });
        dnBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (idx >= curOrder.length - 1) return;
          const next = [...curOrder];
          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
          PR.homeSections = next;
          savePR();
          rerender();
        });
        const visBtn = el('span', { className: `mp-tg ${isShown ? 'on' : ''}`.trim(), style: 'cursor:pointer' });
        visBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isShown) hiddenSet.add(secKey);
          else hiddenSet.delete(secKey);
          PR.hiddenHomeSections = Array.from(hiddenSet);
          savePR();
          rerender();
        });
        layoutRows.push(el('div', { className: 'st-row', style: 'min-height:52px;gap:8px' }, [
          el('div', null, [el('b', { style: `opacity:${isShown ? '1' : '0.45'}`, text: secNames[secKey] || secKey })]),
          el('div', { style: 'display:flex;align-items:center;gap:6px;flex:none' }, [upBtn, dnBtn, visBtn]),
        ]));
      });
      targetContainer.appendChild(mkGroup(layoutRows));
      targetContainer.appendChild(mkGroup([
        mkToggleRow('Swipe to Skip', 'Swipe cover horizontally to change track', PR.swipeToNext !== false, () => { PR.swipeToNext = PR.swipeToNext === false; }),
        mkToggleRow('Swipe to Queue', 'Swipe rows to add to Up Next', PR.swipeToQueue !== false, () => { PR.swipeToQueue = PR.swipeToQueue === false; }),
        mkToggleRow('Hide Explore Tab', 'Keep bottom dock minimal', Boolean(PR.hideExploreTab), () => { PR.hideExploreTab = !PR.hideExploreTab; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); }),
        mkToggleRow('Hide Mini-Player Art', 'Text-only mini-player', Boolean(PR.hideMiniArt), () => { PR.hideMiniArt = !PR.hideMiniArt; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); }),
        mkToggleRow('Compact Dock', 'Slightly smaller bottom bar', Boolean(PR.dockCompact), () => { PR.dockCompact = !PR.dockCompact; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); }),
      ]));
      if (!IS_DESKTOP_EXT) {
        targetContainer.appendChild(mkGroup([
          mkActionRow('Home Screen Widgets', 'Configure widgets', () => openWidgetCustomizerModal()),
        ]));
      }
      return;
    }

    if (route === 'performance') {
      const perfKey = PR.perfMode || 'auto';
      const perfMeta = {
        auto: {
          title: 'Auto (Recommended)',
          desc: 'Adapts blur, refraction, and animations based on device RAM and battery (<20% switches to essential animations only).',
        },
        full: {
          title: 'Full FX',
          desc: 'Enables full Liquid Glass blur, optical refraction lensing, vibrant ambient glows, and all spring animations.',
        },
        balanced: {
          title: 'Balanced',
          desc: 'Caps dock glass blur at 12 px and softens ambient glow to 55% while keeping smooth animations and refraction sheen.',
        },
        saver: {
          title: 'Low-End (Saver)',
          desc: 'Turns off live backdrop blur and refraction distortion, dims ambient glow to 22%, and switches glass bars to tinted solid surfaces for faster FPS and lower battery use. Your Regular / Frosted / Dark preset still stays distinct.',
        },
      };
      const curPerfInfo = perfMeta[perfKey] || perfMeta.auto;
      const perfSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0 4px;flex-wrap:wrap' }, [
        ['auto', 'Auto'],
        ['full', 'Full FX'],
        ['balanced', 'Balanced'],
        ['saver', 'Low-End'],
      ].map(([v, lbl]) => {
        const b = el('button', { type: 'button', className: perfKey === v ? 'on' : '', text: lbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.perfMode = v;
          savePR();
          if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs();
          rerender();
        });
        return b;
      }));

      const blurNote = PR.reduceBlur
        ? ' Disable Blur Effects is ON, so live backdrop blur and refraction distortion are currently paused regardless of mode.'
        : '';
      const perfNoteBox = el('div', {
        style: 'margin:8px 0 10px;padding:10px 12px;border-radius:12px;background:rgba(128,128,128,0.12);border:1px solid rgba(128,128,128,0.2);font-size:12px;line-height:1.45;color:var(--mut,#b3b3b3)',
      }, [
        el('b', { style: 'display:block;color:var(--fg,#fff);margin-bottom:3px;font-size:12.5px', text: `What changes in ${curPerfInfo.title}:` }),
        el('span', { text: `${curPerfInfo.desc}${blurNote}` }),
      ]);

      const items = [
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:6px', text: 'Device Performance Mode' }),
        perfSeg,
        perfNoteBox,
        mkToggleRow('Disable Blur Effects', 'Turns off live blur & refraction distortion for a major FPS boost on low-RAM phones', Boolean(PR.reduceBlur), () => { PR.reduceBlur = !PR.reduceBlur; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); rerender(); }),
      ];

      if (!IS_DESKTOP_EXT) {
        syncNativeDisplayRefreshInfo();
        const rateChoices = [0, ...Array.from(new Set((MP_PERF.supportedRates && MP_PERF.supportedRates.length ? MP_PERF.supportedRates : [60, 90, 120]).concat([60])))].sort((a, b) => a - b);
        const activePrefHz = Number(PR.refreshRateHz || 0);
        items.push(ddRow(
          'Refresh Rate',
          `Live: ${Math.round(MP_PERF.displayHz || 60)} Hz`,
          rateChoices.map((hz) => [String(hz), hz === 0 ? 'Adaptive' : `${hz} Hz`]),
          String(activePrefHz <= 0 ? 0 : activePrefHz),
          (val) => {
            PR.refreshRateHz = Number(val) || 0;
            savePR();
            applyPreferences();
            ensureUiFrameLoop();
          }
        ));
      }
      targetContainer.appendChild(mkGroup(items));
      return;
    }

    if (route === 'local_music') {
      const localTracks = S.tracks.filter((x) => x.source === 'local');
      targetContainer.appendChild(mkGroup([
        mkActionRow('Import Audio Files', 'FLAC, ALAC, M4A, MP3, WAV', () => ACT.add()),
        mkActionRow('Scan Local Folder', 'Add an entire music folder from device storage', () => ACT.addFolder()),
        el('div', { className: 'st-row' }, [
          el('div', null, [
            el('b', { text: 'Library Status' }),
            el('small', { text: `${localTracks.length === 1 ? '1 local track' : `${localTracks.length} local tracks`} available · Supports bit-transparent playback & AutoMix` }),
          ]),
        ]),
      ]));
      return;
    }

    if (route === 'storage') {
      targetContainer.appendChild(mkGroup([
        el('div', { style: 'padding:10px 2px 4px' }, [buildCacheLimitControl(() => { })]),
        mkActionRow('Refresh Playlist Cache', `${S.spPl.length} playlists indexed`, async () => {
          toast('Refreshing playlist cache…');
          try {
            const res = await warmAllPlaylistsCache(true);
            if (res && res.total > 0) toast(`Refreshed ${res.updated}/${res.total} playlists`);
            else toast('Playlist cache refreshed');
            rerender();
          } catch (_err) {
            toast('Could not refresh playlist cache');
          }
        }),
        mkActionRow('Clear Local Cache', 'Remove cached audio files & metadata', async () => {
          try { await idbClearAll(); } catch (_mpErr) { mpLogWarn("08b_settings_and_actions", _mpErr); }
          clearAllSpotifyCaches();
          try {
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.clearOfflineAudioCache === 'function') {
              pageWin.AndroidMedia.clearOfflineAudioCache();
            }
          } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          S.downloadedIds.clear();
          PR.downloadedIds = [];
          savePR();
          const curTrack = getCurrentTrack();
          S.tracks = curTrack ? [curTrack] : [];
          S.trackMap.clear();
          S.tracks.forEach((x) => S.trackMap.set(x.id, x));
          renderAllViews();
          rerender();
          toast('Local cache cleared ✓');
        }, true),
      ]));
      return;
    }

    if (route === 'backup') {
      targetContainer.appendChild(mkGroup([
        mkActionRow('Save Settings to Google Drive', 'Choose Google Drive or any folder in Android Files', () => {
          if (typeof exportBackupViaCloudOrSaf === 'function') exportBackupViaCloudOrSaf();
        }),
        mkActionRow('Restore Settings from Google Drive', 'Pick a saved backup JSON from Drive or Files', () => {
          if (typeof importBackupViaCloudOrSaf === 'function') importBackupViaCloudOrSaf();
        }),
      ]));
      targetContainer.appendChild(mkGroup([
        mkActionRow('Export Settings Locally', 'Download JSON (tokens & API keys excluded)', () => {
          if (typeof exportSafeSettingsBackup === 'function') exportSafeSettingsBackup();
        }),
        mkActionRow('Import Settings Locally', 'Load a local backup JSON file', () => {
          if (typeof importSafeSettingsBackup === 'function') importSafeSettingsBackup();
        }),
        mkActionRow('Export Library (JSON)', 'Playlists & Liked Songs', () => exportLibraryBackup('json')),
        mkActionRow('Export Playlist (M3U)', 'Portable playlist format', () => exportLibraryBackup('m3u')),
      ]));
      return;
    }

    if (route === 'misc') {
      const uiSwitchNode = IS_DESKTOP_EXT
        ? el('div', { style: 'padding:10px 2px 6px' }, [
            el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:8px', text: 'Desktop Interface' }),
            mkMorphTwoSeg('tidewater', 'Tidewater UI', 'normal', 'Spotify Normal', PR.desktopUi === 'normal' ? 'normal' : 'tidewater', (modeVal) => {
              PR.desktopUi = modeVal;
              PR.extNative = modeVal === 'normal';
              PR.peekWeb = false;
              applyPreferences();
              pageWin.__mpDesktopUi?.syncMode?.();
              setTimeout(rerender, 220);
            }),
          ])
        : el('div', { style: 'padding:10px 2px 6px' }, [
            el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:8px', text: 'App Interface' }),
            mkMorphTwoSeg('lucent', 'Lucent UI', 'normal', 'Spotify Normal', isNorm ? 'normal' : 'lucent', (modeVal) => {
              if (modeVal === 'lucent') {
                closeNormalSpotifyOverlays();
                PR.peekWeb = false;
                applyPreferences();
                go('home');
              } else {
                PR.peekWeb = true;
                applyPreferences();
              }
              setTimeout(rerender, 220);
            }),
          ]);

      targetContainer.appendChild(mkGroup([
        uiSwitchNode,
        mkToggleRow('Keep Screen On', 'Prevent screen sleep inside app', Boolean(PR.keepScreenOn), () => { PR.keepScreenOn = !PR.keepScreenOn; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); }),
        ...(!IS_DESKTOP_EXT ? [mkToggleRow('Bluetooth Autoplay', 'Resume when Bluetooth connects', Boolean(PR.btAutoplay), () => { PR.btAutoplay = !PR.btAutoplay; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); })] : []),
        mkToggleRow('Haptics', 'Vibration feedback on taps', PR.haptics !== false, () => { PR.haptics = PR.haptics === false; }),
        ddRow('Sleep Timer Fade', 'Smooth fade before pause', [['0', 'Off'], ['10', '10s'], ['15', '15s'], ['30', '30s'], ['60', '60s']], String(PR.sleepFadeSec || 0), (v) => {
          PR.sleepFadeSec = Number(v) || 0;
          savePR();
        }),
        ...(!IS_DESKTOP_EXT ? [mkToggleRow('Shake to Skip', 'Shake device for next track', Boolean(PR.shakeSkip), () => { PR.shakeSkip = !PR.shakeSkip; })] : []),
      ]));

      targetContainer.appendChild(mkGroup([
        mkActionRow('Reconnect Audio Engine', 'Fix stuck or silent playback', () => reconnectAudioEngine()),
        mkActionRow('Stats for Nerds', 'Refresh rate, lyrics & audio pipeline', () => { if (typeof openStatsForNerdsModal === 'function') openStatsForNerdsModal(); }),
      ]));
      return;
    }

    if (route === 'display_lang') {
      const curLang = getAppLang();
      targetContainer.appendChild(mkGroup([
        ddRow(
          t('language'),
          'App display language',
          APP_LANGS.map((lg) => [lg.code, lg.label]),
          curLang,
          (nextCode, nextLbl) => {
            PR.lang = nextCode || 'en';
            savePR();
            applyPreferences();
            renderAllViews();
            rerender();
            toast(`${t('language')}: ${nextLbl}`);
          }
        ),
      ]));

      let curVerStr = '1.0.0';
      try {
        if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getAppVersionInfoJson === 'function') {
          const vi = JSON.parse(pageWin.AndroidMedia.getAppVersionInfoJson() || '{}');
          if (vi.versionName) curVerStr = String(vi.versionName);
        }
      } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      targetContainer.appendChild(mkGroup([
        mkActionRow('About Lucent', `v${curVerStr} · Liquid Glass Web Player`, () => {
          if (typeof openChangelogModal === 'function') openChangelogModal();
        }),
        mkToggleRow(t('autoUpdates'), 'Check GitHub Releases automatically', PR.autoCheckUpdates !== false, () => { PR.autoCheckUpdates = !(PR.autoCheckUpdates !== false); }),
        mkActionRow(t('checkUpdates'), `Current: v${curVerStr} · lostagainZ/Lucent-music`, async (btn) => {
          if (typeof withButtonProgress === 'function') {
            await withButtonProgress(btn, () => checkForAppUpdate(true), { loadingText: 'Checking…', doneText: 'Checked' });
          } else {
            await checkForAppUpdate(true);
          }
        }),
        mkActionRow('Changelog & Update Log', `What changed in v${curVerStr} and earlier releases`, () => {
          if (typeof openChangelogModal === 'function') openChangelogModal();
          else if (typeof spnShow === 'function') spnShow('whatsnew', 'settings');
        }),
      ]));
      return;
    }

    if (route === 'audio') {
      targetContainer.appendChild(mkGroup([
        mkActionRow('Quality', `Wi-Fi: ${wifiQ.toUpperCase()} · Mobile Data: ${cellQ.toUpperCase()}`, () => pushRoute('audio_quality')),
        mkActionRow('Equalizer & AutoEQ', `${(PR.eqMode || 'graphic') === 'parametric' ? 'Parametric EQ' : '10-Band Graphic'} · ${PR.autoEqProfile || (PR.eqPreset || 'flat').toUpperCase()}`, () => pushRoute('audio_eq')),
        mkActionRow('Playback, AutoMix & Pitch', `Gapless ${PR.gapless !== false ? 'On' : 'Off'} · AutoMix ${PR.autoMix ? 'On' : 'Off'} · Pitch ${pitchSemi >= 0 ? '+' + pitchSemi : pitchSemi}st`, () => pushRoute('audio_playback')),
        mkToggleRow('Ad Blocker', 'Mute & auto-skip audio/banner ads', PR.adBlock !== false, () => { PR.adBlock = !(PR.adBlock !== false); }),
        mkActionRow('Import Local Audio Files', 'Add FLAC / ALAC / M4A / MP3 / WAV songs', () => ACT.add()),
        mkActionRow('Import Local Audio Folder', 'Scan an entire folder of songs on device', () => ACT.addFolder()),
      ]));
      return;
    }

    if (route === 'audio_quality') {
      const qualChoices = [
        ['lossless', 'Lossless FLAC / ALAC'],
        ['very_high', 'Very High (320k)'],
        ['high', 'High (160k)'],
        ['normal', 'Normal / Data Saver'],
      ];
      const mkQualSeg = (key, title) => {
        const cur = PR[key] || (key === 'wifiQuality' ? 'lossless' : 'high');
        return el('div', { style: 'padding:10px 2px' }, [
          el('b', { style: 'display:block;font-size:15px;margin-bottom:4px', text: title }),
          el('div', { className: 'ch-seg', style: 'flex-wrap:wrap;margin:6px 0' }, qualChoices.map(([v, lbl]) => {
            const b = el('button', { type: 'button', className: cur === v ? 'on' : '', style: 'min-width:calc(50% - 4px)', text: lbl });
            b.addEventListener('click', () => {
              haptic('light');
              PR[key] = v;
              applyPreferences();
              rerender();
              toast(`${title}: ${lbl}`);
            });
            return b;
          })),
        ]);
      };
      const activeNet = getActiveNetworkType();
      targetContainer.appendChild(mkGroup([
        el('div', { className: 'st-row' }, [
          el('div', null, [
            el('b', { text: `Active Connection: ${activeNet === 'wifi' ? 'Wi-Fi' : (activeNet === 'cellular' ? 'Mobile Data' : 'Online')}` }),
            el('small', { text: 'Local FLAC/ALAC plays bit-transparently; Spotify web streams adapt up to account & DRM tier.' }),
          ]),
        ]),
        mkQualSeg('wifiQuality', 'Wi-Fi Streaming Quality'),
        mkQualSeg('cellularQuality', 'Mobile Data Streaming Quality'),
        mkToggleRow('Allow Lossless FLAC / ALAC Playback', 'Prioritize local FLAC/ALAC & highest Spotify CDN tier', PR.losslessEnabled !== false, () => { PR.losslessEnabled = !(PR.losslessEnabled !== false); }),
        mkToggleRow('Data Saver', 'Force low bitrate & disable canvas video preload', Boolean(PR.dataSaver), () => { PR.dataSaver = !PR.dataSaver; }),
      ]));
      return;
    }

    if (route === 'audio_eq') {
      const eqMorph = mkMorphTwoSeg('graphic', '10-Band Graphic', 'parametric', 'Parametric EQ', (PR.eqMode || 'graphic') === 'parametric' ? 'parametric' : 'graphic', (val) => {
        PR.eqMode = val;
        applyEqAndFxSettings();
        savePR();
        setTimeout(rerender, 220);
      });
      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'Equalizer Engine Mode' }),
        eqMorph,
        mkActionRow('Open Interactive EQ & AutoEQ Editor', '10-band curve, Parametric bands & Headphone AutoEQ import/export', () => openEqualizerModal(rerender)),
        mkActionRow('Open System Equalizer', 'Launch Android built-in audio effects panel', () => {
          if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.openSystemEqualizer === 'function') {
            pageWin.AndroidMedia.openSystemEqualizer();
          } else {
            toast('System Equalizer is available on Android');
          }
        }),
        mkActionRow('Audio FX (8D & Dolby Atmos)', `${PR.spatialMode === '8d' ? '8D Audio' : (PR.spatialMode === 'atmos' ? 'Dolby Atmos' : 'Stereo')}${PR.bassBoost ? ' · Bass+' : ''}`, () => openAudioFxModal(rerender)),
      ]));
      return;
    }

    if (route === 'audio_playback') {
      const pitchRow = el('div', { style: 'padding:12px 4px;border-bottom:1px solid rgba(255,255,255,.08)' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px' }, [
          el('b', { style: 'font-size:15px', text: 'Pitch Control' }),
          el('small', { style: 'color:var(--ac,#fa2d48);font-weight:700', text: `${pitchSemi >= 0 ? '+' + pitchSemi : pitchSemi} semitones` }),
        ]),
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:8px', text: 'Shift musical key independently of tempo (unlocked / local audio)' }),
      ]);
      const pInp = el('input', { type: 'range', className: 'ch-range', min: '-6', max: '6', step: '1', value: String(pitchSemi) });
      pInp.addEventListener('input', () => {
        PR.pitchSemitones = Number(pInp.value) || 0;
        syncRangePct(pInp);
        const badge = pitchRow.querySelector('small');
        if (badge) badge.textContent = `${PR.pitchSemitones >= 0 ? '+' + PR.pitchSemitones : PR.pitchSemitones} semitones`;
      });
      pInp.addEventListener('change', () => {
        applyPlaybackTempoAndPitch();
        savePR();
      });
      syncRangePct(pInp);
      pitchRow.appendChild(pInp);

      const autoMixModeSeg = el('div', { className: 'ch-seg', style: 'margin:6px 0 8px' }, [
        ['beat_blend', 'Beat Blend'],
        ['cut_beat', 'Cut on the Beat'],
        ['smooth_fade', 'Smooth Fade'],
      ].map(([mVal, mLbl]) => {
        const curM = PR.autoMixMode || 'beat_blend';
        const b = el('button', { type: 'button', className: curM === mVal ? 'on' : '', text: mLbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.autoMix = true;
          PR.autoMixMode = mVal;
          savePR();
          if (typeof precacheUpcomingQueue === 'function') precacheUpcomingQueue(2);
          rerender();
          toast(`AutoMix: ${mLbl}`);
        });
        return b;
      }));

      targetContainer.appendChild(mkGroup([
        mkToggleRow('Gapless Playback', 'Pre-buffer & stitch tracks without silence', PR.gapless !== false, () => { PR.gapless = !(PR.gapless !== false); }),
        mkToggleRow('AutoMix (Local Files Only)', 'True overlapping blend for local audio (Spotify uses single-stream fade)', Boolean(PR.autoMix), () => { PR.autoMix = !PR.autoMix; if (PR.autoMix && typeof precacheUpcomingQueue === 'function') precacheUpcomingQueue(2); }),
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin:8px 0 2px', text: 'AutoMix Transition Style (Local Files Only)' }),
        autoMixModeSeg,
        mkToggleRow('AutoMix Tempo Stretching (Local Files Only)', 'Match transition speed using preservesPitch on local audio', PR.autoMixTempoSync !== false, () => { PR.autoMixTempoSync = !(PR.autoMixTempoSync !== false); }),
        pitchRow,
        mkToggleRow('Normalize Volume', 'Consistent loudness across tracks', PR.normalizeVolume !== false, () => { PR.normalizeVolume = !(PR.normalizeVolume !== false); }),
        mkToggleRow('Autoplay', 'Keep playing similar songs', PR.autoplay !== false, () => { PR.autoplay = !(PR.autoplay !== false); }),
        ...(!IS_DESKTOP_EXT ? [mkToggleRow('Shake Phone to Shuffle', 'Shake device to jump to next track', Boolean(PR.shakeSkip), () => { PR.shakeSkip = !PR.shakeSkip; })] : []),
        mkToggleRow('Allow Explicit Content', 'Show explicit tracks', PR.explicit !== false, () => { PR.explicit = !(PR.explicit !== false); }),
      ]));
      return;
    }

    if (route === 'lyrics') {
      const provSeg = el('div', { className: 'ch-seg', style: 'flex-wrap:wrap;margin:8px 0' }, [
        ['auto', 'Auto'],
        ['spotify', 'Spotify'],
        ['lrclib', 'LRCLIB'],
        ['betterlyrics', 'BetterLyrics'],
        ['lyricsplus', 'LyricsPlus'],
        ['binilyrics', 'lrc.red'],
        ['lyrics.ovh', 'OVH'],
        ['netease', 'NetEase'],
        ['kugou', 'Kugou'],
      ].map(([val, lbl]) => {
        const b = el('button', {
          type: 'button',
          className: (PR.lyrProv || 'auto') === val ? 'on' : '',
          style: 'min-width:calc(33% - 4px)',
          text: lbl,
        });
        b.addEventListener('click', () => {
          PR.lyrProv = val;
          savePR();
          const t = getCurrentTrack();
          if (t) {
            lyrCache.delete(`${t.title}|${t.artist || ''}`);
            lyrCache.delete(lyricsTrackKey(t));
          }
          ensureLyricsForCurrent(true);
          rerender();
          toast(`Lyrics source: ${lbl}`);
        });
        return b;
      }));
      const lyrModeSeg = el('div', { className: 'ch-seg', style: 'margin:8px 0' }, [
        ['line', 'Line by Line'],
        ['word', 'Word by Word'],
        ['char', 'Single Alphabet'],
      ].map(([mVal, mLbl]) => {
        const curM = PR.lyrDisplayMode || 'word';
        const b = el('button', { type: 'button', className: curM === mVal ? 'on' : '', text: mLbl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.lyrDisplayMode = mVal;
          savePR();
          renderLyricsStage(getCurrentTrack());
          rerender();
          toast(`Lyrics display: ${mLbl}`);
        });
        return b;
      }));

      const canvaSideMorph = mkMorphTwoSeg('left', 'Canva Left', 'right', 'Canva Right', PR.landscapeCanvaSide === 'right' ? 'right' : 'left', (val) => {
        PR.landscapeCanvaSide = val;
        savePR();
        updateUI();
        setTimeout(rerender, 220);
      });

      targetContainer.appendChild(mkGroup([
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:8px', text: 'Lyrics Display Mode' }),
        lyrModeSeg,
        mkToggleRow('Words with Animation', 'Bounce & animate active words/letters', PR.lyrWordAnim !== false, () => { PR.lyrWordAnim = !(PR.lyrWordAnim !== false); renderLyricsStage(getCurrentTrack()); }),
        mkToggleRow('Blur Unfocused Lyrics', 'Keep only the current playing line sharp', Boolean(PR.lyrInactiveBlur), () => { PR.lyrInactiveBlur = !PR.lyrInactiveBlur; if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); renderLyricsStage(getCurrentTrack()); }),
        mkToggleRow('Lyrics Shine Glow', 'Luminous glow highlight on active lyrics', PR.lyrShine !== false, () => { PR.lyrShine = !(PR.lyrShine !== false); savePR(); if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); renderLyricsStage(getCurrentTrack()); }),
        (() => {
          const curGlow = typeof PR.lyrGlowStrength === 'number' ? PR.lyrGlowStrength : 55;
          const glowLbl = el('small', { style: 'color:var(--ac,#fa2d48);font-weight:700', text: `${curGlow}%` });
          const glowSample = el('div', {
            style: `font-size:20px;font-weight:900;color:#fff;letter-spacing:-0.02em;text-align:center;transition:text-shadow .12s ease;text-shadow:0 0 ${Math.round(28 * curGlow / 100)}px rgba(255,255,255,${(0.92 * curGlow / 100).toFixed(2)}),0 0 ${Math.round(52 * curGlow / 100)}px rgba(255,255,255,${(0.55 * curGlow / 100).toFixed(2)})`,
            text: 'Aaoge Tum Kabhi',
          });
          const glowPrev = el('div', {
            style: 'margin:8px 0 6px;padding:18px 12px;border-radius:14px;background:radial-gradient(circle at 50% 45%, rgba(65,70,92,0.55), rgba(10,11,16,0.96));border:1px solid rgba(255,255,255,0.12)',
          }, [glowSample]);
          const glowInp = el('input', { type: 'range', className: 'ch-range', min: '0', max: '100', step: '1', value: String(curGlow) });
          glowInp.addEventListener('input', () => {
            const v = Math.max(0, Math.min(100, Number(glowInp.value) || 0));
            PR.lyrGlowStrength = v;
            syncRangePct(glowInp);
            glowLbl.textContent = `${v}%`;
            const m = v / 100;
            glowSample.style.textShadow = `0 0 ${Math.round(28 * m)}px rgba(255,255,255,${(0.92 * m).toFixed(2)}), 0 0 ${Math.round(52 * m)}px rgba(255,255,255,${(0.55 * m).toFixed(2)})`;
            const spnEl = document.getElementById('spn-shell');
            const mpR = document.getElementById('mp-root');
            const lk = document.getElementById('mp-lock-screen');
            if (mpR) mpR.style.setProperty('--lyr-glow-mult', String(m));
            if (spnEl) spnEl.style.setProperty('--lyr-glow-mult', String(m));
            if (lk) lk.style.setProperty('--lyr-glow-mult', String(m));
          });
          glowInp.addEventListener('change', () => { savePR(); });
          return el('div', { style: 'padding:6px 2px 10px' }, [
            el('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, [
              el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Lyrics Glow Meter' }),
              glowLbl,
            ]),
            glowPrev,
            glowInp,
          ]);
        })(),
        (() => {
          const langOpts = (typeof LYR_TRANS_LANGS !== 'undefined' ? LYR_TRANS_LANGS : [['en', 'English'], ['hi', 'Hindi'], ['es', 'Spanish'], ['fr', 'French']]);
          const curTl = String(PR.lyrTransLang || 'en');
          return ddRow('Translate Language', 'Target language when Translate is enabled', langOpts, curTl, (v) => {
            PR.lyrTransLang = v || 'en';
            savePR();
            if (PR.lyrTranslate && currentLyricsKey && LY.length && typeof ensureGoogleTranslationForLyrics === 'function') {
              ensureGoogleTranslationForLyrics(currentLyricsKey, LY, true);
            }
            renderLyricsStage(getCurrentTrack());
            const nm = (langOpts.find(([k]) => k === PR.lyrTransLang) || [])[1] || PR.lyrTransLang;
            toast(`Translation language: ${nm}`);
          });
        })(),
        mkToggleRow('Canva & Music Video', 'Enable looping Canva / music video visuals', PR.mobileCanvaEnabled !== false, () => { PR.mobileCanvaEnabled = !(PR.mobileCanvaEnabled !== false); updateUI(); }),
        mkToggleRow('Landscape Canva + Lyrics Split', 'Show Canva/Music Video on one side & lyrics on the other in Landscape mode only', PR.landscapeCanvaLyrics !== false, () => { PR.landscapeCanvaLyrics = !(PR.landscapeCanvaLyrics !== false); updateUI(); }),
        mkToggleRow('Swipe Left/Right to Skip Track', 'Swipe cover or mini-player horizontally for Next / Previous song', PR.swipeToNext !== false, () => { PR.swipeToNext = !(PR.swipeToNext !== false); }),
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:8px', text: 'Landscape Canva Video Side' }),
        canvaSideMorph,
        el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-top:10px', text: 'Lyrics Providers (lrc.red / BiniLyrics, BetterLyrics, LyricsPlus & more)' }),
        provSeg,
        mkToggleRow('Show Lyrics Preview', 'Show live lyric snippet on player', PR.showLyricsPreview !== false, () => { PR.showLyricsPreview = !(PR.showLyricsPreview !== false); }),
        mkToggleRow('Phonetic Romanize Lyrics', 'Convert non-Latin lyrics to readable English script', Boolean(PR.lyrRomanize), () => { PR.lyrRomanize = !PR.lyrRomanize; if (PR.lyrRomanize) PR.lyrTranslate = false; savePR(); renderLyricsStage(getCurrentTrack()); if (PR.lyrRomanize && currentLyricsKey && LY.length) ensureGoogleRomanizationForLyrics(currentLyricsKey, LY); }),
        mkToggleRow('Private Session', 'Pause on-device play history logging', Boolean(PR.privateSession), () => { PR.privateSession = !PR.privateSession; }),
        (() => {
          const curOff = Number(PR.lyrOffsetSec || 0);
          const offLbl = el('small', { style: 'color:var(--ac,#fa2d48);font-weight:700', text: `${curOff >= 0 ? '+' : ''}${curOff.toFixed(1)}s` });
          const offInp = el('input', { type: 'range', className: 'ch-range', min: '-3', max: '3', step: '0.1', value: String(curOff) });
          offInp.addEventListener('input', () => {
            const v = Math.round((Number(offInp.value) || 0) * 10) / 10;
            PR.lyrOffsetSec = v;
            syncRangePct(offInp);
            offLbl.textContent = `${v >= 0 ? '+' : ''}${v.toFixed(1)}s`;
          });
          offInp.addEventListener('change', () => savePR());
          syncRangePct(offInp);
          return el('div', { style: 'padding:10px 4px' }, [
            el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px' }, [
              el('b', { style: 'font-size:15px', text: t('lyricsOffset') }),
              offLbl,
            ]),
            el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:6px', text: 'Nudge lyrics earlier (-) or later (+) to match any song perfectly' }),
            offInp,
          ]);
        })(),
        mkActionRow('Repair Listening Stats Metadata', 'Verify track titles & artist names via Spotify catalog', async (btn) => {
          await withButtonProgress(btn, async () => {
            await repairCorruptedStats(true);
            rerender();
          }, { loadingText: 'Repairing…', doneText: 'Verified' });
          toast('Listening stats verified ✓');
        }),
        mkActionRow('Listening Stats (Weekly, Yearly & Image)', `${Math.round((STATS.totalSeconds || 0) / 60)} min listened · Weekly & Yearly charts`, () => {
          if (isNorm) spnShow('stats', 'settings'); else openListeningStatsModal();
        }),
        mkActionRow('stats.fm Integration', PR.statsfmUsername ? `Linked to @${PR.statsfmUsername}` : 'Sync streams & export JSON for stats.fm', () => openStatsfmConnectModal(rerender)),
      ]));
      return;
    }

    const uiSwitchNode = IS_DESKTOP_EXT
      ? el('div', { style: 'padding:10px 2px 6px' }, [
          el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:8px', text: 'Desktop Interface Layout' }),
          mkMorphTwoSeg('tidewater', 'Tidewater UI', 'normal', 'Spotify Normal UI', PR.desktopUi === 'normal' ? 'normal' : 'tidewater', (modeVal) => {
            PR.desktopUi = modeVal;
            PR.extNative = modeVal === 'normal';
            PR.peekWeb = false;
            applyPreferences();
            pageWin.__mpDesktopUi?.syncMode?.();
            setTimeout(rerender, 220);
          }),
        ])
      : el('div', { style: 'padding:10px 2px 6px' }, [
          el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin-bottom:8px', text: 'Player Interface Layout' }),
          mkMorphTwoSeg('lucent', 'Lucent UI', 'normal', 'Spotify Normal UI', isNorm ? 'normal' : 'lucent', (modeVal) => {
            if (modeVal === 'lucent') {
              closeNormalSpotifyOverlays();
              PR.peekWeb = false;
              applyPreferences();
              go('home');
              toast('Switched to Lucent UI');
            } else {
              PR.peekWeb = true;
              applyPreferences();
              toast('Switched to Normal Spotify UI (Work in Progress)');
            }
            setTimeout(rerender, 220);
          }),
        ]);

    targetContainer.appendChild(mkGroup([
      uiSwitchNode,
      mkActionRow('Spotify Account Overview ↗', 'Manage plan, security & privacy on spotify.com', () => openAccountOverviewPage()),
      ...(isSignedIn || hasSavedVault ? [mkActionRow('Switch Account', 'Switch between saved accounts or add another', () => openAccountSwitcherModal())] : []),
      mkActionRow(
        isSignedIn ? 'Sign out of Spotify' : 'Sign in with Spotify',
        AUTH.displayName || (isSignedIn ? 'Active Spotify account' : 'Tap to sign in'),
        () => { if (isSignedIn) ACT.sp_logout(); else startSpotifyLoginFlow(); },
        isSignedIn
      ),
    ]));

    targetContainer.appendChild(mkGroup([
      mkActionRow('Storage & Cache', `${S.spPl.length} playlists cached · Limit ${formatSizeMbLabel(getCacheLimitMb())}`, () => pushRoute('storage')),
      mkActionRow('Backup & Restore', 'Local storage & Google Drive', () => pushRoute('backup')),
    ]));
  }

  let _lastWidgetPushTs = 0;
  let _lastFastLyricPushTs = 0;
  function pushWidgetLyricFast(idx, effPos, lineChanged = false) {
    if (IS_DESKTOP_EXT || !pageWin.AndroidMedia) return;
    const now = Date.now();
    if (!lineChanged && now - _lastFastLyricPushTs < 480) return;
    _lastFastLyricPushTs = now;
    try {
      const safeIdx = idx >= 0 && idx < LY.length ? idx : 0;
      const curLineObj = LY[safeIdx] || null;
      const nextLineObj = LY[safeIdx + 1] || null;
      if (!curLineObj || !curLineObj.s) return;
      let wordRatio = 1;
      if (curLineObj.t !== null) {
        const nextT = nextLineObj && nextLineObj.t !== null ? nextLineObj.t : (curLineObj.t + 3.6);
        const dur = Math.max(0.6, nextT - curLineObj.t);
        wordRatio = Math.max(0.12, Math.min(1, ((effPos ?? getSmoothLyricPos()) - curLineObj.t) / dur));
      }
      if (typeof pageWin.AndroidMedia.updateWidgetLyricState === 'function') {
        pageWin.AndroidMedia.updateWidgetLyricState(curLineObj.s, nextLineObj?.s || '', Number(wordRatio.toFixed(2)));
      } else if (lineChanged && typeof pageWin.AndroidMedia.updateWidgetLyric === 'function') {
        pageWin.AndroidMedia.updateWidgetLyric(curLineObj.s);
      }
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
  }

  function pushWidgetDataSnapshot(force = false) {
    if (IS_DESKTOP_EXT || !pageWin.AndroidMedia || typeof pageWin.AndroidMedia.updateWidgetDataJson !== 'function') return;
    const now = Date.now();
    if (!force && now - _lastWidgetPushTs < 4500) return;
    _lastWidgetPushTs = now;
    try {
      const todayKey = todayIsoKey();
      const wk = computePeriodStatsData('week');
      const dSec = Number((STATS.dailySeconds && STATS.dailySeconds[todayKey]) || 0);
      const dPlays = Number((STATS.dailyPlays && STATS.dailyPlays[todayKey]) || 0);
      const sfm = PR.statsfmEnabled && PR.statsfmSummary ? PR.statsfmSummary : null;
      const dailyMin = sfm ? Number(sfm.dayMins || 0) : Math.round(dSec / 60);
      const dailyPlays = sfm ? Number(sfm.dayCount || 0) : dPlays;
      const weeklyMin = sfm ? Number(sfm.weekMins || 0) : Math.round((wk.periodSec || 0) / 60);
      const weeklyPlays = sfm ? Number(sfm.weekCount || 0) : (wk.periodPlays || 0);

      const histCoverById = new Map();
      if (Array.isArray(STATS.recentHistory)) {
        for (const hr of STATS.recentHistory) {
          if (hr && typeof hr === 'object' && hr.id && hr.cover && !histCoverById.has(hr.id)) {
            histCoverById.set(hr.id, hr.cover);
          }
        }
      }
      const recentRaw = (S.recent && S.recent.length ? S.recent : (S.spRecent || [])).slice(0, 6);
      const recentTracks = recentRaw.map((id) => {
        const tr = getTrack(id);
        const hItem = Array.isArray(STATS.recentHistory) ? STATS.recentHistory.find((h) => h && h.id === id) : null;
        if (!tr && !hItem) return null;
        const cov = tr?.cover || hItem?.cover || histCoverById.get(id) || '';
        return {
          id: tr?.id || id,
          title: tr?.title || hItem?.title || 'Unknown',
          artist: tr?.artist || hItem?.artist || 'Spotify',
          cover: cov ? upgradeSpotifyArtUrl(cov) : '',
        };
      }).filter(Boolean).slice(0, 5);
      if (!recentTracks.length && Array.isArray(STATS.recentHistory)) {
        STATS.recentHistory.slice(0, 5).forEach((h) => {
          if (h && h.title) {
            recentTracks.push({
              id: h.id || '',
              title: h.title,
              artist: h.artist || 'Spotify',
              cover: h.cover ? upgradeSpotifyArtUrl(h.cover) : '',
            });
          }
        });
      }
      const histRaw = Array.isArray(STATS.recentHistory) ? STATS.recentHistory : [];
      const historyTracks = histRaw.slice(0, 6).map((h, hIdx) => {
        const isObj = h && typeof h === 'object';
        const tid = isObj ? String(h.id || h.trackId || '') : String(h || '');
        const hTitle = isObj ? String(h.title || '') : '';
        const hArtist = isObj ? String(h.artist || '') : '';
        const tr = (tid ? (getTrack(tid) || STATS.trackCounts?.[tid]) : null)
          || (hTitle ? (S.tracks || []).find((x) => x && String(x.title || '').toLowerCase() === hTitle.toLowerCase() && (!hArtist || String(x.artist || '').toLowerCase().includes(hArtist.split(',')[0].trim().toLowerCase()))) : null)
          || null;
        const tsVal = Number(isObj ? (h.ts || h.lastTs) : (STATS.trackCounts?.[tid]?.lastTs || 0));
        let timeAgo = hIdx === 0 ? 'Just now' : `${hIdx * 4}m ago`;
        if (tsVal > 1000000) {
          const diffMin = Math.max(0, Math.round((now - tsVal) / 60000));
          timeAgo = diffMin < 1 ? 'Just now' : (diffMin < 60 ? `${diffMin}m ago` : `${Math.round(diffMin / 60)}h ago`);
        }
        const rawCov = (isObj && h.cover) || tr?.cover || (tid && STATS.trackCounts?.[tid]?.cover) || '';
        return {
          id: tid || tr?.id || '',
          title: hTitle || tr?.title || 'Unknown Track',
          artist: hArtist || tr?.artist || 'Spotify',
          cover: rawCov ? upgradeSpotifyArtUrl(rawCov) : '',
          timeAgo,
        };
      }).filter((x) => x.title && x.title !== 'Unknown Track');
      const playlists = getAllPlaylists().slice(0, 40).map((pl) => {
        const firstCov = pl.cover || (pl.ids || []).map((tid) => getTrack(tid)?.cover).find(Boolean) || '';
        const durSec = Number(pl.totalDur || 0) || (pl.ids || []).reduce((acc, tid) => acc + (Number(getTrack(tid)?.dur) || 0), 0);
        return {
          id: pl.id,
          name: pl.name || 'Playlist',
          count: Number(pl.count || (pl.ids && pl.ids.length) || 0),
          totalDur: durSec,
          cover: firstCov ? upgradeSpotifyArtUrl(firstCov) : '',
          preview: (pl.ids || []).slice(0, 3).map((tid) => getTrack(tid)?.title).filter(Boolean).join(' · ') || `${Number(pl.count || (pl.ids && pl.ids.length) || 0)} tracks`,
        };
      });

      const curIdx = activeLyricIdx >= 0 && activeLyricIdx < LY.length ? activeLyricIdx : 0;
      const curLineObj = LY[curIdx] || null;
      const nextLineObj = LY[curIdx + 1] || null;
      let wordRatio = 1;
      if (curLineObj && curLineObj.t !== null) {
        const effPos = getSmoothLyricPos();
        const nextT = nextLineObj && nextLineObj.t !== null ? nextLineObj.t : (curLineObj.t + 3.6);
        const dur = Math.max(0.6, nextT - curLineObj.t);
        wordRatio = Math.max(0.1, Math.min(1, (effPos - curLineObj.t) / dur));
      }

      const payload = {
        liquidType: PR.lgType || 'frosted',
        liquidBlur: Math.round(PR.lgBlur ?? 24),
        liquidRefract: Math.round(PR.lgRefract ?? 55),
        statsSource: PR.statsfmEnabled && PR.statsfmUsername ? 'stats.fm' : 'local',
        dailyMin,
        dailyPlays,
        weeklyMin,
        weeklyPlays,
        weeklyTopArtist: wk.topArtists?.[0]?.name || sfm?.topArtists?.[0]?.name || 'Listening in Lucent',
        weeklyTopTrack: wk.topTracks?.[0]?.title || sfm?.topTracks?.[0]?.title || '',
        weeklyDays: (wk.buckets || []).map((b) => ({ label: b.label, min: Math.round((b.sec || 0) / 60) })),
        recentTracks,
        historyTracks: historyTracks.length ? historyTracks : recentTracks.map((x) => ({ ...x, timeAgo: 'Recent' })),
        playlists,
        lyricActive: curLineObj?.s || '',
        lyricNext: nextLineObj?.s || '',
        lyricWordRatio: Number(wordRatio.toFixed(2)),
      };
      pageWin.AndroidMedia.updateWidgetDataJson(JSON.stringify(payload));
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
  }

  function openWidgetQuotePicker(curCfg, onPicked) {
    const allCandTracks = [];
    const seenIds = new Set();
    const cur = getCurrentTrack();
    if (cur && cur.id) { seenIds.add(cur.id); allCandTracks.push(cur); }
    for (const id of (S.recent || [])) {
      const tr = getTrack(id);
      if (tr && !seenIds.has(tr.id)) { seenIds.add(tr.id); allCandTracks.push(tr); }
      if (allCandTracks.length >= 20) break;
    }
    for (const tr of (S.tracks || []).slice(0, 20)) {
      if (tr && !seenIds.has(tr.id)) { seenIds.add(tr.id); allCandTracks.push(tr); }
    }

    const searchInp = el('input', { type: 'text', className: 'ch-fld', placeholder: 'Search song for cover & lyrics…' });
    const listWrap = el('div', { className: 'ch-grp', style: 'max-height:190px;overflow-y:auto;margin-top:8px' });
    const quoteBox = el('textarea', { className: 'ch-fld', rows: '3', placeholder: 'Type your own quote OR tap lyric lines below…', value: curCfg.quoteText || '' });
    const pickedCoverImg = el('img', {
      src: curCfg.quoteCover || (cur?.cover ? upgradeSpotifyArtUrl(cur.cover) : ''),
      alt: '',
      style: 'width:38px;height:38px;border-radius:8px;object-fit:cover;background:rgba(255,255,255,0.12);flex:none',
    });
    const pickedTextCol = el('div', { style: 'min-width:0;flex:1' }, [
      el('b', { style: 'display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: curCfg.quoteSong || cur?.title || 'Pick any song below' }),
      el('small', { style: 'display:block;color:var(--mut,#b3b3b3);font-size:12px', text: curCfg.quoteArtist || cur?.artist || 'Tap song to attach cover & artist' }),
    ]);
    const pickedPreviewRow = el('div', { style: 'display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.06);margin:8px 0' }, [
      pickedCoverImg,
      pickedTextCol,
    ]);
    const lyrChipsWrap = el('div', { style: 'display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto;margin:8px 0' });

    let chosenSong = curCfg.quoteSong || cur?.title || '';
    let chosenArtist = curCfg.quoteArtist || cur?.artist || '';
    let chosenCover = curCfg.quoteCover || (cur?.cover ? upgradeSpotifyArtUrl(cur.cover) : '');
    const syncPickedBadge = (msgOverride = '') => {
      if (chosenCover) pickedCoverImg.src = chosenCover;
      pickedTextCol.firstChild.textContent = chosenSong || 'Pick any song below';
      pickedTextCol.lastChild.textContent = msgOverride || chosenArtist || 'Type quote above or tap lines';
    };
    const loadSongLyrics = async (tr) => {
      chosenSong = tr.title || '';
      chosenArtist = tr.artist || '';
      chosenCover = tr.cover ? upgradeSpotifyArtUrl(tr.cover) : '';
      syncPickedBadge('Loading lyrics…');
      clearEl(lyrChipsWrap);
      const tKey = `${tr.title}|${tr.artist || ''}`;
      const fKey = lyricsTrackKey(tr) || tKey;
      let raw = (lyrCache.get(fKey) || lyrCache.get(tKey) || lyrOverrides[tKey])?.text || '';
      if (!raw) {
        const res = await queryLyricsProvider(PR.lyrProv || 'auto', tr.title, tr.artist || '', { trackId: getLyricsSpotifyTrackId(tr) });
        raw = res?.candidates?.[0]?.text || '';
      }
      const parsed = parseLyrics(raw).filter((x) => x.s && x.s.trim());
      if (!parsed.length) {
        syncPickedBadge(`${chosenArtist || 'Spotify'} · No synced lines; type quote above`);
        return;
      }
      syncPickedBadge(`${chosenArtist || 'Spotify'} · Tap lines or type custom quote`);
      const selectedLines = new Set();
      parsed.slice(0, 45).forEach((ln, i) => {
        const row = el('button', { type: 'button', className: 'ch-btn sec', style: 'text-align:left;padding:8px 12px;font-size:13px;border-radius:10px', text: ln.s });
        row.addEventListener('click', () => {
          if (selectedLines.has(i)) selectedLines.delete(i);
          else {
            if (selectedLines.size >= 4) selectedLines.clear();
            selectedLines.add(i);
          }
          row.classList.toggle('on', selectedLines.has(i));
          const ordered = Array.from(selectedLines).sort((a, b) => a - b).map((idx) => parsed[idx].s);
          quoteBox.value = ordered.join(' ');
        });
        lyrChipsWrap.appendChild(row);
      });
    };

    const renderTrackList = (arr) => {
      clearEl(listWrap);
      arr.slice(0, 15).forEach((tr) => {
        listWrap.appendChild(makeModalLi(tr.title, tr.artist || 'Spotify', () => loadSongLyrics(tr)));
      });
    };
    renderTrackList(allCandTracks);
    let qTimer = 0;
    searchInp.addEventListener('input', () => {
      clearTimeout(qTimer);
      const q = (searchInp.value || '').trim();
      if (!q) return renderTrackList(allCandTracks);
      qTimer = setTimeout(async () => {
        const hits = await searchSpotifyTracks(q);
        renderTrackList(hits && hits.length ? hits : allCandTracks.filter((x) => (x.title || '').toLowerCase().includes(q.toLowerCase())));
      }, 260);
    });

    const saveQuoteBtn = el('button', { type: 'button', className: 'ch-btn', style: 'width:100%;margin-top:8px', text: 'Use This Music Quote' });
    saveQuoteBtn.addEventListener('click', () => {
      onPicked({
        quoteText: (quoteBox.value || '').trim(),
        quoteSong: chosenSong,
        quoteArtist: chosenArtist,
        quoteCover: chosenCover,
      });
    });

    const modalNodes = [pickedPreviewRow, quoteBox, searchInp, listWrap, lyrChipsWrap, saveQuoteBtn];
    if (PR.peekWeb && typeof openNormalModal === 'function') openNormalModal('Pick Music Quote', modalNodes);
    else openModal('Pick Music Quote', modalNodes);
  }

  function openWidgetCustomizerModal() {
    pushWidgetDataSnapshot(true);
    let cfg = {
      style: 'now_playing',
      theme: 'follow_app',
      opacity: 92,
      showLike: true,
      showLyrics: true,
      vinylArtCenter: true,
      statsPeriod: 'weekly',
      quoteText: '',
      quoteSong: '',
      quoteArtist: '',
      quoteCover: '',
      playlistId: '',
      playlistName: '',
    };
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.getWidgetConfigJson === 'function') {
        const parsed = JSON.parse(pageWin.AndroidMedia.getWidgetConfigJson() || '{}');
        if (parsed && typeof parsed === 'object') cfg = { ...cfg, ...parsed };
      }
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    const persistCfg = (rerenderSelf = false) => {
      try {
        if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.saveWidgetConfigJson === 'function') {
          pageWin.AndroidMedia.saveWidgetConfigJson(JSON.stringify(cfg));
        }
      } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      if (rerenderSelf) openWidgetCustomizerModal();
    };
    const isNorm = Boolean(PR.peekWeb);

    const widgetTypes = [
      ['now_playing', 'Now Playing'],
      ['lyrics_preview', 'Lyrics Preview'],
      ['stats', 'Stats (Daily / Weekly)'],
      ['music_quote', 'Music Quote'],
      ['recent_played', 'Recently Played'],
      ['playlist', 'Playlist'],
      ['listen_history', 'Listen History'],
    ];

    const curTrack = getCurrentTrack();
    const wkData = computePeriodStatsData('week');
    const previewCard = el('div', {
      className: 'liquid-glass',
      style: 'padding:16px;border-radius:22px;margin-bottom:14px;min-height:94px;display:flex;flex-direction:column;justify-content:center;gap:4px',
    });
    const renderPreview = () => {
      clearEl(previewCard);
      const tLbl = widgetTypes.find((x) => x[0] === cfg.style)?.[1] || 'Now Playing';
      previewCard.appendChild(el('small', { style: 'font-size:10.5px;font-weight:800;letter-spacing:.08em;opacity:.72', text: `PREVIEW · ${tLbl.toUpperCase()}` }));
      if (cfg.style === 'playlist') {
        previewCard.classList.remove('liquid-glass');
        previewCard.style.background = 'transparent';
        previewCard.style.backdropFilter = 'none';
        previewCard.style.webkitBackdropFilter = 'none';
        previewCard.style.boxShadow = 'none';
        previewCard.style.border = 'none';
        const prevPls = getAllPlaylists();
        const plIdx = Math.max(0, prevPls.findIndex((x) => x.id === cfg.playlistId));
        const curP = prevPls[plIdx] || prevPls[0];
        const lP = prevPls.length > 1 ? prevPls[(plIdx - 1 + prevPls.length) % prevPls.length] : null;
        const rP = prevPls.length > 1 ? prevPls[(plIdx + 1) % prevPls.length] : null;
        const deck = el('div', { style: 'display:flex;align-items:center;justify-content:center;gap:0;position:relative;height:84px;margin-bottom:6px' });
        if (lP?.cover) deck.appendChild(el('img', { src: upgradeSpotifyArtUrl(lP.cover), style: 'width:56px;height:56px;border-radius:10px;object-fit:cover;transform:perspective(220px) rotateY(22deg) scale(.9);opacity:.72;margin-right:-14px' }));
        deck.appendChild(curP?.cover ? el('img', { src: upgradeSpotifyArtUrl(curP.cover), style: 'width:76px;height:76px;border-radius:14px;object-fit:cover;z-index:2;box-shadow:0 10px 24px rgba(0,0,0,.55)' }) : makeCv({ title: curP?.name || 'P' }, ''));
        if (rP?.cover) deck.appendChild(el('img', { src: upgradeSpotifyArtUrl(rP.cover), style: 'width:56px;height:56px;border-radius:10px;object-fit:cover;transform:perspective(220px) rotateY(-22deg) scale(.9);opacity:.72;margin-left:-14px' }));
        previewCard.appendChild(deck);
        previewCard.appendChild(el('b', { style: 'font-size:15px;text-align:center', text: curP?.name || cfg.playlistName || 'Liked Songs' }));
        previewCard.appendChild(el('small', { style: 'opacity:.78;text-align:center', text: 'Floating 3D Cover Flow · Tap any cover to open playlist' }));
      } else {
        if (!previewCard.classList.contains('liquid-glass')) {
          previewCard.classList.add('liquid-glass');
          previewCard.style.background = '';
          previewCard.style.backdropFilter = '';
          previewCard.style.webkitBackdropFilter = '';
          previewCard.style.boxShadow = '';
          previewCard.style.border = '';
        }
        if (cfg.style === 'stats') {
          const mins = cfg.statsPeriod === 'daily'
            ? Math.round(Number((STATS.dailySeconds && STATS.dailySeconds[todayIsoKey()]) || 0) / 60)
            : Math.round((wkData.periodSec || 0) / 60);
          previewCard.appendChild(el('b', { style: 'font-size:20px', text: `${mins} min · ${cfg.statsPeriod === 'daily' ? 'Today' : 'Last 7 days'}` }));
          previewCard.appendChild(el('small', { style: 'opacity:.78', text: `Source: ${PR.statsfmEnabled ? `stats.fm (@${PR.statsfmUsername})` : 'Local stats'}` }));
        } else if (cfg.style === 'music_quote') {
          previewCard.appendChild(el('b', { style: 'font-size:15px;line-height:1.3', text: `“${cfg.quoteText || LY[activeLyricIdx]?.s || 'Tap below to choose lyric quote…'}”` }));
          previewCard.appendChild(el('small', { style: 'opacity:.75', text: `${cfg.quoteSong || curTrack?.title || 'Select any song'}` }));
        } else if (cfg.style === 'lyrics_preview') {
          previewCard.appendChild(el('b', { style: 'font-size:16px;color:#fff;text-shadow:0 0 12px rgba(255,255,255,0.75)', text: LY[activeLyricIdx]?.s || 'Synced glowing white lyrics preview' }));
          previewCard.appendChild(el('small', { style: 'opacity:.72', text: LY[activeLyricIdx + 1]?.s || (curTrack ? `${curTrack.title} · ${curTrack.artist}` : '') }));
        } else if (cfg.style === 'recent_played' || cfg.style === 'listen_history') {
          const items = (S.recent || []).slice(0, 2).map((id) => getTrack(id)?.title).filter(Boolean);
          previewCard.appendChild(el('b', { style: 'font-size:15px', text: items.length ? items.join('  ·  ') : 'Recent tracks appear here' }));
          previewCard.appendChild(el('small', { style: 'opacity:.72', text: cfg.style === 'listen_history' ? 'Live stream timeline' : 'Recently played shortcuts' }));
        } else {
          previewCard.appendChild(el('b', { style: 'font-size:16px', text: curTrack ? curTrack.title : 'Not playing' }));
          previewCard.appendChild(el('small', { style: 'opacity:.75', text: curTrack ? curTrack.artist : 'Play a song to sync cover & controls' }));
        }
      }
    };
    renderPreview();

    const typeGrid = el('div', { className: 'eq-preset-grid', style: 'margin-bottom:12px' }, widgetTypes.map(([k, lbl]) => {
      const b = el('button', { type: 'button', className: `eq-preset-chip ${cfg.style === k ? 'on' : ''}`.trim(), text: lbl });
      b.addEventListener('click', () => {
        haptic('light');
        cfg.style = k;
        persistCfg(true);
      });
      return b;
    }));

    const extraContextualNodes = [];
    if (cfg.style === 'stats') {
      extraContextualNodes.push(
        el('div', { className: 'ch-seg', style: 'margin-bottom:12px' }, [
          ['daily', 'Daily Stats'],
          ['weekly', 'Weekly Stats'],
        ].map(([pVal, pLbl]) => {
          const b = el('button', { type: 'button', className: cfg.statsPeriod === pVal ? 'on' : '', text: pLbl });
          b.addEventListener('click', () => {
            cfg.statsPeriod = pVal;
            persistCfg(true);
          });
          return b;
        }))
      );
    } else if (cfg.style === 'music_quote') {
      const pickQBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%;margin-bottom:12px', text: cfg.quoteSong ? `Edit Quote & Song (${cfg.quoteSong})` : 'Write Quote / Pick Song Cover' });
      pickQBtn.addEventListener('click', () => {
        openWidgetQuotePicker(cfg, ({ quoteText, quoteSong, quoteArtist, quoteCover }) => {
          cfg.quoteText = quoteText;
          cfg.quoteSong = quoteSong;
          cfg.quoteArtist = quoteArtist;
          cfg.quoteCover = quoteCover || '';
          persistCfg(true);
        });
      });
      extraContextualNodes.push(pickQBtn);
    } else if (cfg.style === 'playlist') {
      const pls = getAllPlaylists().slice(0, 10);
      const plRow = el('div', { className: 'eq-preset-grid', style: 'margin-bottom:12px' }, pls.map((pl) => {
        const isOn = cfg.playlistId === pl.id || (!cfg.playlistId && pls[0]?.id === pl.id);
        const b = el('button', { type: 'button', className: `eq-preset-chip ${isOn ? 'on' : ''}`.trim(), text: pl.name });
        b.addEventListener('click', () => {
          cfg.playlistId = pl.id;
          cfg.playlistName = pl.name;
          persistCfg(true);
        });
        return b;
      }));
      extraContextualNodes.push(plRow);
    }

    const themeSeg = el('div', { className: 'eq-preset-grid', style: 'margin-bottom:12px' }, [
      ['follow_app', 'App Glass'],
      ['frosted', 'Frosted'],
      ['regular', 'Regular'],
      ['liquid_dark', 'Dark'],
      ['dynamic_art', 'Album Color'],
    ].map(([tk, lbl]) => {
      const b = el('button', { type: 'button', className: `eq-preset-chip ${cfg.theme === tk ? 'on' : ''}`.trim(), text: lbl });
      b.addEventListener('click', () => {
        haptic('light');
        cfg.theme = tk;
        persistCfg(true);
      });
      return b;
    }));

    const pinBtn = el('button', { type: 'button', className: 'ch-btn', style: 'width:100%', text: `+ Add ${widgetTypes.find((x) => x[0] === cfg.style)?.[1] || 'Widget'} to Home Screen` });
    pinBtn.addEventListener('click', () => {
      haptic('light');
      persistCfg(false);
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.pinWidgetStyle === 'function') {
        Promise.resolve(pageWin.AndroidMedia.pinWidgetStyle(cfg.style))
          .then((ok) => toast(ok ? 'Tap Add on your Home Screen popup' : 'Long-press Home Screen -> Widgets -> Lucent'))
          .catch(() => toast('Long-press Home Screen -> Widgets -> Lucent'));
      } else {
        toast('Widget placement requires Android device');
      }
    });

    const bodyNodes = [
      previewCard,
      el('div', { className: 'eq-sec-lbl' }, [el('span', { text: 'Widget Type' })]),
      typeGrid,
      ...extraContextualNodes,
      el('div', { className: 'eq-sec-lbl' }, [el('span', { text: 'Glass Style' })]),
      themeSeg,
      pinBtn,
    ];
    if (isNorm && typeof openNormalModal === 'function') openNormalModal('Home Screen Widgets', bodyNodes);
    else openModal('Home Screen Widgets', bodyNodes);
  }

  let preSettingsTab = 'home';
  function renderChordlySettingsPage(view) {
    if (!view) return;
    const page = el('div', { className: 'st-page' });
    const curRoute = settingsRouteStack.length ? settingsRouteStack[settingsRouteStack.length - 1] : 'root';
    const curTitle = typeof routeTitle === 'function' ? routeTitle(curRoute) : (SETTINGS_ROUTE_TITLES[curRoute] || t('settings'));
    const backBtn = el('button', { type: 'button', className: 'st-back', 'aria-label': 'Back' }, [svgIc('back')]);
    backBtn.addEventListener('click', () => {
      haptic('light');
      if (settingsRouteStack.length) {
        settingsRouteStack.pop();
        renderView('settings');
      } else {
        go(preSettingsTab && preSettingsTab !== 'settings' ? preSettingsTab : 'home');
      }
    });
    page.appendChild(el('div', { className: 'st-hdr' }, [
      backBtn,
      el('h1', { style: 'font-size:26px;font-weight:800;margin:0', text: curTitle }),
    ]));
    if (settingsRouteStack.length) {
      const bc = el('div', { className: 'st-bc' });
      const rootLink = el('button', { type: 'button', text: 'Settings' });
      rootLink.addEventListener('click', () => { settingsRouteStack = []; renderView('settings'); });
      bc.appendChild(rootLink);
      settingsRouteStack.forEach((seg, idx) => {
        bc.appendChild(el('span', { text: '›' }));
        if (idx < settingsRouteStack.length - 1) {
          const midBtn = el('button', { type: 'button', text: typeof routeTitle === 'function' ? routeTitle(seg) : (SETTINGS_ROUTE_TITLES[seg] || seg) });
          midBtn.addEventListener('click', () => {
            settingsRouteStack = settingsRouteStack.slice(0, idx + 1);
            renderView('settings');
          });
          bc.appendChild(midBtn);
        } else {
          bc.appendChild(el('span', { text: typeof routeTitle === 'function' ? routeTitle(seg) : (SETTINGS_ROUTE_TITLES[seg] || seg) }));
        }
      });
      page.appendChild(bc);
    }
    buildSettingsAccordionUI(page, {
      isNorm: false,
      onRerender: () => {
        if (S.view === 'settings') renderView('settings');
      },
    });
    view.appendChild(page);
  }
  function openSettingsModal() {
    if (IS_DESKTOP_EXT) {
      const renderDesktopSettings = () => {
        const box = el('div');
        buildSettingsAccordionUI(box, { isNorm: false, onRerender: renderDesktopSettings });
        openModal('Settings', [box], null, { fullScreen: true });
      };
      renderDesktopSettings();
      return;
    }
    closeModal();
    closeFull();
    if (S.view && S.view !== 'settings') preSettingsTab = S.view;
    go('settings');
  }

  function openCreateMenuModal() {
    const mkCard = (icName, title, sub, onClick) => {
      const btn = el('button', { type: 'button', className: 'mp-create-opt' }, [
        el('span', { className: 'mp-create-ic' }, [svgIc(icName)]),
        el('span', { style: 'min-width:0;flex:1' }, [el('b', { text: title }), el('small', { text: sub })]),
      ]);
      btn.addEventListener('click', () => { haptic('light'); onClick(); });
      return btn;
    };
    openModal('Create', [
      el('div', { style: 'display:flex;flex-direction:column;gap:10px' }, [
        mkCard('plist', 'New Playlist', 'Build a playlist with Spotify or local songs', () => openCreatePlaylistModal()),
        mkCard('spDownload', 'Import Local Audio', 'Add MP3, M4A, WAV, or FLAC files', () => { closeModal(); ACT.add(); }),
        mkCard('search', 'Search Songs', 'Explore the full catalog', () => { closeModal(); go('search'); setTimeout(() => document.getElementById('si')?.focus(), 200); }),
      ]),
    ], null, { centerFloating: true, liquidGlass: true });
  }

  function openCreatePlaylistModal(onCreated) {
    const pls = getAllPlaylists();
    const inp = el('input', {
      type: 'text',
      className: 'in',
      id: 'ch-pl-name',
      placeholder: `My playlist #${pls.length + 1}`,
      style: 'border-radius:16px;padding:13px 15px;background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.18);margin-bottom:14px',
    });
    const btn = el('button', {
      type: 'button',
      className: 'ch-btn',
      style: 'width:100%;border-radius:999px;padding:12px 16px;font-weight:700',
      text: 'Create Playlist',
    });
    let submitted = false;
    const submitNewPl = async () => {
      if (submitted) return;
      submitted = true;
      const name = (inp.value || '').trim() || `My playlist #${getAllPlaylists().length + 1}`;
      closeModal();
      toast('Creating playlist…');
      const spCreated = await createSpotifyPlaylist(name);
      if (spCreated) S.spPl.unshift(spCreated);
      else {
        S.localPl.unshift({ id: 'loc_' + Date.now(), name, ids: [], isLocal: true });
        saveLocalMeta();
      }
      renderAllViews();
      toast(`Created "${name}"`);
      if (typeof onCreated === 'function') onCreated(spCreated || S.localPl[0]);
    };
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        submitNewPl();
      }
    });
    btn.addEventListener('click', submitNewPl);
    openModal('New Playlist', [
      el('p', { style: 'font-size:13.5px;opacity:0.72;margin:0 0 12px', text: 'Give your playlist a name.' }),
      inp,
      btn,
    ], () => setTimeout(() => inp.focus(), 180), { centerFloating: true, liquidGlass: true });
  }

  function normalizeTrackIdForCompare(tOrId) {
    if (!tOrId) return '';
    const raw = typeof tOrId === 'string' ? tOrId : (tOrId.id || tOrId.uri || '');
    const s = String(raw).trim();
    if (!s) return '';
    const m = /spotify:track:([a-zA-Z0-9]{22})/i.exec(s);
    return m ? m[1] : s;
  }

  function isTrackInPlaylist(pl, tr) {
    if (!pl || !tr) return false;
    const targetId = normalizeTrackIdForCompare(tr);
    if (!targetId) return false;
    return (pl.ids || []).some((x) => normalizeTrackIdForCompare(x) === targetId);
  }

  async function ensurePlaylistIdsLoadedForDupCheck(pl) {
    if (!pl || !pl.isSpotify || pl._tracksLoaded || typeof getPlaylistMissingCount !== 'function' || getPlaylistMissingCount(pl) <= 0) {
      return;
    }
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = setTimeout(done, 1500);
      const started = ensurePlaylistFullTracksLoaded(pl, () => {
        clearTimeout(timer);
        done();
      });
      if (!started) {
        clearTimeout(timer);
        done();
      }
    });
  }

  function showDuplicatePlaylistPopup(targetName, tr) {
    const titleTxt = tr?.title ? `"${tr.title}"` : 'This song';
    const bodyMsg = `${titleTxt} is already in ${targetName || 'this playlist'}.`;
    if (PR.peekWeb) {
      const okBtn = el('button', { type: 'button', className: 'spn-go', style: 'margin-top:12px', text: 'Got it' });
      okBtn.addEventListener('click', () => closeNormalModal());
      openNormalModal('Already in Playlist', [
        el('p', { style: 'color:#e5e5e7;font-size:15px;line-height:1.45', text: bodyMsg }),
        okBtn,
      ]);
    } else {
      const okBtn = el('button', { type: 'button', className: 'ch-btn', style: 'width:100%;margin-top:12px', text: 'Got it' });
      okBtn.addEventListener('click', () => closeModal());
      openModal('Already in Playlist', [
        el('p', { style: 'color:var(--mut);font-size:15px;line-height:1.45', text: bodyMsg }),
        okBtn,
      ]);
    }
  }

  function openPickPlaylistForTrack(t) {
    if (!t) return;
    pendingPickTrack = t;
    const pls = getAllPlaylists();
    const rows = pls.map((p) => {
      const dupNow = isTrackInPlaylist(p, t);
      const countTxt = `${p.ids?.length || p.count || 0} songs${dupNow ? ' · In playlist' : ''}`;
      return makeModalLi(p.name, countTxt, async () => {
        if (!p.ids) p.ids = [];
        if (isTrackInPlaylist(p, t)) {
          closeModal();
          showDuplicatePlaylistPopup(p.name, t);
          return;
        }
        await ensurePlaylistIdsLoadedForDupCheck(p);
        if (isTrackInPlaylist(p, t)) {
          closeModal();
          showDuplicatePlaylistPopup(p.name, t);
          return;
        }
        await addTrackToTargetPlaylist(p, t);
        closeModal();
        renderLibIfVisible();
        toast(`Added to ${p.name}`);
      });
    });
    rows.push(makeModalLi('+ Create new playlist', '', () => openCreatePlaylistModal(async (newPl) => {
      if (newPl) {
        await addTrackToTargetPlaylist(newPl, t);
      }
    })));
    openModal('Add to Playlist', [el('div', { className: 'ch-grp' }, rows)]);
  }

  function openTrackOptionsModal(t, anchorEl = null) {
    if (!t) return;
    haptic('light');
    const isLiked = S.liked.has(t.id);
    const inOpenPl = S.view === 'lib' && S.open !== null;
    const openPl = inOpenPl && S.open !== 'liked' ? findPlaylist(S.open) : null;
    const popItems = [
      { label: 'Play now', icon: 'spPlay', onClick: () => playOneOffTrack(t) },
      { label: 'Play next', icon: 'playNext', onClick: () => { addToUpNext(t, { front: true }); renderQueuePane(); } },
      { label: 'Add to Up Next', icon: 'aqueue', onClick: () => { addToUpNext(t); renderQueuePane(); } },
      { label: 'Add to playlist', icon: 'plus', onClick: () => openPickPlaylistForTrack(t) },
      { sep: true },
      ...(t.source === 'local' ? [
        { label: 'Edit song details', sub: 'Title, artist & cover art', icon: 'edit', onClick: () => openLocalSongEditSheet(t) },
      ] : []),
      ...(t.source !== 'local' && t.artist && !isInvalidArtistName(t.artist) ? [
        {
          label: 'Go to artist',
          sub: t.artist.split(',')[0].trim(),
          icon: 'spArtist',
          onClick: () => openArtistPage(t.artist.split(',')[0].trim(), { uri: t.artistUri || '', name: t.artist.split(',')[0].trim() }),
        },
      ] : []),
      ...(t.albumUri ? [
        {
          label: 'Go to album',
          sub: t.album || 'Album',
          icon: 'spAlbum',
          onClick: () => openCatalogAlbumModal({
            id: String(t.albumUri).split(':').pop() || '',
            uri: t.albumUri,
            name: t.album || 'Album',
            artist: t.artist || '',
            image: t.cover || '',
          }, false),
        },
      ] : []),
      { label: 'Song info & audio pipeline', icon: 'spInfoAlt', onClick: () => openSongInfoModal(t) },
      { label: isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs', icon: isLiked ? 'spHeartActive' : 'star', onClick: () => ACT.toggle_like_id({ id: t.id }) },
      { label: 'Share', icon: 'share', onClick: () => ACT.share_track_id({ id: t.id }) },
      { sep: true },
      inOpenPl
        ? {
            label: S.open === 'liked' ? 'Remove from Liked Songs' : `Remove from ${openPl?.name || 'playlist'}`,
            danger: true,
            onClick: async () => { await ACT.rm_from_open({ id: t.id }); },
          }
        : {
            label: 'Remove from library',
            danger: true,
            onClick: async () => { await removeTrackCompletely(t); },
          },
    ];
    if (anchorEl && typeof openAnchoredPopMenu === 'function') {
      openAnchoredPopMenu(anchorEl, t.title || 'Song Options', popItems);
      return;
    }
    const rows = popItems.filter((it) => !it.sep).map((it) => makeModalLi(it.label, it.sub || '', () => { closeModal(); it.onClick(); }, Boolean(it.danger)));
    openModal(t.title, [el('div', { className: 'ch-grp' }, rows)]);
  }

  function openAddSongsToPlaylistModal() {
    const isLiked = S.open === 'liked';
    const pl = isLiked ? null : findPlaylist(S.open);
    if (!isLiked && !pl) return;
    const searchInput = el('input', { type: 'text', className: 'in', placeholder: 'Search songs to add…' });
    const grp = el('div', { className: 'ch-grp' });
    const fill = (items) => {
      clearEl(grp);
      if (!items.length) {
        grp.appendChild(el('div', { className: 'ch-li', text: 'No matching songs.' }));
        return;
      }
      const existing = new Set((isLiked ? getLikedTrackIds() : (pl.ids || [])).map(normalizeTrackIdForCompare));
      for (const tr of items.slice(0, 25)) {
        const normTrId = normalizeTrackIdForCompare(tr);
        const added = Boolean(normTrId && existing.has(normTrId));
        grp.appendChild(makeModalLi(tr.title, added ? 'Added' : '+ Add', async () => {
          if (added || (!isLiked && isTrackInPlaylist(pl, tr))) {
            showDuplicatePlaylistPopup(isLiked ? 'Liked Songs' : pl.name, tr);
            return;
          }
          if (isLiked) {
            S.liked.add(tr.id);
            if (tr.uri) setSpotifyTrackLiked(tr.uri, true);
            saveLocalMeta();
          } else {
            await addTrackToTargetPlaylist(pl, tr);
          }
          toast(`Added to ${isLiked ? 'Liked Songs' : pl.name}`);
          renderLibIfVisible();
          fill(items);
        }));
      }
    };
    let deb = null;
    searchInput.addEventListener('input', () => {
      const qVal = searchInput.value.trim();
      const loc = S.tracks.filter((x) => !qVal || `${x.title} ${x.artist}`.toLowerCase().includes(qVal.toLowerCase()));
      fill(loc);
      clearTimeout(deb);
      if (qVal.length >= 2) {
        deb = setTimeout(async () => {
          const hits = await searchSpotifyTracks(qVal);
          const merged = [...loc];
          for (const h of hits) if (!merged.some((m) => m.id === h.id)) merged.push(h);
          fill(merged);
        }, 220);
      }
    });
    const uploadLocBtn = el('button', {
      type: 'button',
      className: 'ch-btn sec',
      style: 'width:100%;margin-bottom:10px',
      text: '+ Upload Local Audio Files',
    });
    uploadLocBtn.addEventListener('click', () => {
      closeModal();
      uploadLocalSongsToPlaylist(isLiked ? 'liked' : pl.id);
    });
    fill(S.tracks);
    openModal(`Add to ${isLiked ? 'Liked Songs' : pl.name}`, [uploadLocBtn, searchInput, grp], () => setTimeout(() => searchInput.focus(), 180));
  }

  function openSongInfoModal(t) {
    openModal('Song Info', [
      el('div', { className: 'ch-grp', style: 'background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12)' }, [
        makeModalLi('Title', t.title || 'Unknown', () => {}),
        makeModalLi('Artist', t.artist || 'Artist', () => {}),
        ...(t.album ? [makeModalLi('Album', t.album, () => {})] : []),
        makeModalLi('Source', t.source === 'local' ? 'Local Audio' : 'Streaming', () => {}),
        makeModalLi('Duration', fmt(getCurrentDuration()), () => {}),
      ]),
      buildLiveAudioPipelineCard(t),
    ], null, { centerFloating: true, liquidGlass: true });
  }

  async function openLyricsChooserSheet() {
    const t = getCurrentTrack();
    if (!t || !t.title) return toast('Play a song first');
    const taKey = `${t.title}|${t.artist || ''}`;
    const fullKey = lyricsTrackKey(t) || taKey;
    const spId = getLyricsSpotifyTrackId(t);
    const isNorm = Boolean(PR.peekWeb);

    const searchWrap = el('div', { style: 'display:flex;flex-direction:column;gap:8px;margin-bottom:10px' });
    const titleInput = el('input', {
      type: 'text',
      className: isNorm ? 'spn-fld' : 'ch-inp',
      style: 'margin:0;padding:10px 12px;border-radius:10px;width:100%;box-sizing:border-box;background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.14);font-size:14px',
      value: t.title || '',
      placeholder: 'Song title',
    });
    const artistInput = el('input', {
      type: 'text',
      className: isNorm ? 'spn-fld' : 'ch-inp',
      style: 'margin:0;padding:10px 12px;border-radius:10px;width:100%;box-sizing:border-box;background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.14);font-size:14px',
      value: t.artist && t.artist !== 'Spotify' ? t.artist : '',
      placeholder: 'Artist name (optional)',
    });
    const searchBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-go' : 'ch-btn',
      style: 'width:100%;padding:10px 14px;font-size:14px',
      text: 'Search All Lyrics Sources',
    });
    searchWrap.appendChild(titleInput);
    searchWrap.appendChild(artistInput);
    searchWrap.appendChild(searchBtn);

    const optsBar = buildLyricsOptionsBar(t, { sourceText: `Source: ${PR.lyrProv || 'auto'}` });
    const resetOverrideBtn = el('button', {
      type: 'button',
      className: 'mp-lyr-pill',
      text: 'Reset Match',
    });
    resetOverrideBtn.addEventListener('click', () => {
      delete lyrOverrides[taKey];
      saveLyrOverrides();
      lyrCache.delete(fullKey);
      lyrCache.delete(taKey);
      if (isNorm) closeNormalModal();
      else closeModal();
      ensureLyricsForCurrent(true);
      toast('Reset to automatic lyrics match');
    });
    optsBar.appendChild(resetOverrideBtn);

    let activeFilter = 'all';
    let lastCandidates = [];
    const filterBar = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 10px' });
    const listBox = el('div', { className: 'ch-grp' }, [el('div', { className: 'ch-li', text: 'Searching Spotify, LRCLIB, Lyrics.ovh, NetEase, Kugou…' })]);

    const applyPicker = (cand) => {
      const pickedObj = {
        provider: cand.provider,
        label: cand.label || cand.provider,
        synced: Boolean(cand.synced),
        text: cand.text,
      };
      lyrOverrides[taKey] = pickedObj;
      saveLyrOverrides();
      lyrCache.set(fullKey, { ...cand, label: pickedObj.label });
      lyrCache.set(taKey, { ...cand, label: pickedObj.label });
      saveOfflineLyricsEntry([fullKey, taKey], pickedObj);
      renderLyricsStage();
      if (isNorm) closeNormalModal();
      else closeModal();
      toast(`Applied ${pickedObj.label} lyrics`);
    };

    const renderFilterChips = () => {
      clearEl(filterBar);
      const defs = [
        ['all', 'All'],
        ['spotify', 'Spotify'],
        ['lrclib', 'LRCLIB'],
        ['lyrics.ovh', 'OVH'],
        ['netease', 'NetEase'],
        ['kugou', 'Kugou'],
      ];
      for (const [id, lbl] of defs) {
        const chip = el('button', {
          type: 'button',
          className: `mp-lyr-pill${activeFilter === id ? ' on' : ''}`,
          text: lbl,
        });
        chip.addEventListener('click', () => {
          activeFilter = id;
          renderFilterChips();
          renderCandidateRows();
        });
        filterBar.appendChild(chip);
      }
    };

    const renderCandidateRows = () => {
      clearEl(listBox);
      const visible = activeFilter === 'all'
        ? lastCandidates
        : lastCandidates.filter((c) => c.provider === activeFilter);
      if (!visible.length) {
        listBox.appendChild(el('div', { className: 'ch-li', text: 'No matches found for this filter. Try editing title/artist above.' }));
        return;
      }
      for (const c of visible) {
        const subText = [
          c.artist || '',
          c.synced ? 'Synced' : 'Plain',
          c.preview ? `"${String(c.preview).slice(0, 48)}"` : '',
        ].filter(Boolean).join(' · ');
        const btn = el('button', {
          type: 'button',
          className: isNorm ? 'spn-sr' : 'ch-li',
          style: 'width:100%;text-align:left;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px',
        }, [
          el('div', { style: 'min-width:0;flex:1' }, [
            el('div', {
              style: 'font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis',
              text: `${c.label || c.provider} · ${c.title || t.title}`,
            }),
            el('div', {
              style: 'font-size:12px;color:var(--mut,#b3b3b3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px',
              text: subText,
            }),
          ]),
          el('span', {
            style: `font-size:11px;font-weight:700;padding:3px 8px;border-radius:99px;flex-shrink:0;${c.synced ? 'background:rgba(30,215,96,.18);color:#1ed760' : 'background:rgba(255,255,255,.1);color:#ccc'}`,
            text: c.synced ? 'SYNCED' : 'PLAIN',
          }),
        ]);
        btn.addEventListener('click', () => applyPicker(c));
        listBox.appendChild(btn);
      }
    };

    const runSearch = async () => {
      const qTitle = titleInput.value.trim() || t.title;
      const qArtist = artistInput.value.trim();
      clearEl(listBox);
      listBox.appendChild(el('div', { className: 'ch-li', text: `Searching for "${qTitle}"…` }));
      const res = await queryLyricsProvider('all', qTitle, qArtist, { trackId: qTitle === t.title ? spId : '' });
      lastCandidates = Array.isArray(res?.candidates) ? res.candidates : [];
      renderCandidateRows();
    };

    searchBtn.addEventListener('click', runSearch);
    renderFilterChips();

    const modalChildren = [searchWrap, optsBar, filterBar, listBox];
    if (isNorm) {
      openNormalModal(`Lyrics · ${t.title}`, modalChildren);
    } else {
      openModal(`Lyrics · ${t.title}`, modalChildren, null, { centerFloating: true, liquidGlass: true });
    }

    const res = await queryLyricsProvider('all', t.title, t.artist || '', { trackId: spId });
    lastCandidates = Array.isArray(res?.candidates) ? res.candidates : [];
    renderCandidateRows();
  }

  /* ================== GLOBAL ACTION DISPATCHER (COMPATIBLE WITH AUDIO & BRIDGES) ================== */
  const ACT = {
    nav: (d) => go(d.t),
    add: () => {
      const fInput = document.getElementById('mp-file');
      if (fInput) fInput.click();
    },
    addFolder: () => {
      const fallback = () => {
        const dInput = document.getElementById('mp-folder');
        if (dInput) dInput.click();
      };
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.pickLocalAudioFolder === 'function') {
        try {
          Promise.resolve(pageWin.AndroidMedia.pickLocalAudioFolder())
            .then((ok) => {
              if (ok) toast('Select your music folder…');
              else fallback();
            })
            .catch(fallback);
          return;
        } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      }
      fallback();
    },
    delpl: async () => {
      const pl = findPlaylist(S.open);
      if (!pl) return;
      haptic('medium');
      if (pl.isSpotify) {
        await deleteSpotifyPlaylistFromRootlist(pl.uri);
        S.spPl = S.spPl.filter((p) => p.id !== pl.id);
      } else {
        S.localPl = S.localPl.filter((p) => p.id !== pl.id);
        saveLocalMeta();
      }
      S.open = null;
      renderAllViews();
      toast('Playlist deleted');
    },
    rm_from_open: async (d) => {
      const trackId = d.id;
      const normRemoveId = normalizeTrackIdForCompare(trackId);
      const t = getTrack(trackId);
      haptic('medium');
      if (S.open === 'liked') {
        const prevIdx = S.spLikedIds.findIndex((x) => normalizeTrackIdForCompare(x) === normRemoveId);
        S.liked.delete(trackId);
        S.spLikedIds = S.spLikedIds.filter((x) => normalizeTrackIdForCompare(x) !== normRemoveId);
        saveLocalMeta();
        if (t && t.uri) setSpotifyTrackLiked(t.uri, false);
        renderLibIfVisible();
        if (PR.peekWeb && SPN.view === 'playlist') renderNormalShellPlaylist();
        updateUI();
        toast('Removed from Liked Songs', {
          actionLabel: 'Undo',
          onAction: async () => {
            S.liked.add(trackId);
            if (trackId && !S.spLikedIds.some((x) => normalizeTrackIdForCompare(x) === normRemoveId)) {
              const at = prevIdx >= 0 ? Math.min(prevIdx, S.spLikedIds.length) : 0;
              S.spLikedIds.splice(at, 0, trackId);
            }
            saveLocalMeta();
            if (t && t.uri) await setSpotifyTrackLiked(t.uri, true);
            renderLibIfVisible();
            if (PR.peekWeb && SPN.view === 'playlist') renderNormalShellPlaylist();
            updateUI();
            toast('Restored to Liked Songs');
          },
        });
        return;
      }
      const pl = findPlaylist(S.open);
      if (!pl) return;
      const origIdx = (pl.ids || []).findIndex((x) => normalizeTrackIdForCompare(x) === normRemoveId);
      pl.ids = (pl.ids || []).filter((x) => normalizeTrackIdForCompare(x) !== normRemoveId);
      if (pl.isSpotify && (t?.uri || normRemoveId)) {
        await mutateSpotifyPlaylistTracks(pl.id, 'REM', [t?.uri || `spotify:track:${normRemoveId}`]);
      } else {
        saveLocalMeta();
      }
      renderLibIfVisible();
      if (PR.peekWeb && SPN.view === 'playlist') renderNormalShellPlaylist();
      updateUI();
      toast(`Removed from ${pl.name}`, {
        actionLabel: 'Undo',
        onAction: async () => {
          if (!pl.ids) pl.ids = [];
          if (!isTrackInPlaylist(pl, t || trackId)) {
            const insertAt = origIdx >= 0 ? Math.min(origIdx, pl.ids.length) : pl.ids.length;
            pl.ids.splice(insertAt, 0, trackId);
          }
          if (pl.isSpotify && (t?.uri || normRemoveId)) {
            await mutateSpotifyPlaylistTracks(pl.id, 'ADD', [t?.uri || `spotify:track:${normRemoveId}`]);
          } else {
            saveLocalMeta();
          }
          renderLibIfVisible();
          if (PR.peekWeb && SPN.view === 'playlist') renderNormalShellPlaylist();
          updateUI();
          toast(`Restored to ${pl.name}`);
        },
      });
    },
    play: (d) => {
      const id = d && d.id;
      if (!id) {
        togglePlayPause();
        return;
      }
      const list = S.tracks.length > 1 ? S.tracks.map((x) => x.id) : [id];
      const idx = Math.max(0, list.indexOf(id));
      playIds(list, idx);
    },
    toggle_like_id: (d) => {
      const t = getTrack(d.id) || getCurrentTrack();
      if (!t) return;
      haptic('light');
      const nowLiked = !S.liked.has(t.id);
      if (nowLiked) {
        S.liked.add(t.id);
        if (t.source === 'spotify' && !S.spLikedIds.includes(t.id)) S.spLikedIds.unshift(t.id);
      } else {
        S.liked.delete(t.id);
        S.spLikedIds = S.spLikedIds.filter((x) => x !== t.id);
      }
      saveLocalMeta();
      if (t.uri) setSpotifyTrackLiked(t.uri, nowLiked);
      updateUI();
      renderLibIfVisible();
      toast(nowLiked ? 'Added to Favorites' : 'Removed from Favorites');
    },
    like: () => {
      const t = getCurrentTrack();
      if (!t) return;
      ACT.toggle_like_id({ id: t.id });
    },
    share_track_id: async (d) => {
      const t = getTrack(d.id) || getCurrentTrack();
      if (!t) return;
      const shareUrl = t.uri ? `https://open.spotify.com/track/${t.uri.split(':').pop()}` : '';
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
        pageWin.AndroidMedia.shareSong(t.title, t.artist || '', shareUrl);
        return;
      }
      const txt = shareUrl ? `${t.title} – ${t.artist}\n${shareUrl}` : `${t.title} – ${t.artist}`;
      try {
        if (navigator.share) await navigator.share({ title: t.title, text: txt, url: shareUrl || undefined });
        else if (navigator.clipboard) { await navigator.clipboard.writeText(txt); toast('Copied to clipboard'); }
      } catch { toast('Sharing unavailable'); }
    },
    shuf: (d) => {
      if (d && d.mode) {
        setShuffleMode(d.mode);
        updateUI();
        toast(SHUFFLE_LABELS[S.shuffleMode] || 'No Shuffle');
      } else {
        cycleShuffleMode();
      }
    },
    rep: () => {
      haptic('light');
      S.rep = (S.rep + 1) % 3;
      PR.repeatMode = S.rep;
      savePR();
      if (S.engine === 'spotify') {
        try {
          const pApi = getMwebBridges().playerApi;
          const useNativeCtxRep = Boolean(S.rep === 1 && (S.queue || []).length <= 1 && !(S.upNext || []).length);
          const nativeRepNum = S.rep === 2 ? 2 : (useNativeCtxRep ? 1 : 0);
          if (pApi && typeof pApi.setRepeat === 'function') Promise.resolve(pApi.setRepeat(nativeRepNum)).catch(() => { });
          dispatchSpotifyStoreAction({ type: 'SET_REPEAT', repeat: nativeRepNum });
          if (!spRestPremiumBlocked && AUTH.accessToken && AUTH.deviceId) {
            const repState = ['off', 'context', 'track'][nativeRepNum] || 'off';
            pageFetch(`https://api.spotify.com/v1/me/player/repeat?state=${repState}&device_id=${encodeURIComponent(AUTH.deviceId)}`, {
              method: 'PUT',
              headers: spHeaders(false),
            }).then((r) => { if (r.status === 403) spRestPremiumBlocked = true; }).catch(() => { });
          }
        } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      }
      savePlaybackResumeState(true);
      refreshQueueViewsIfOpen();
      updateUI();
      toast(['Repeat off', 'Repeat all', 'Repeat one'][S.rep]);
    },
    sp_logout: () => {
      haptic('medium');
      AUTH.accessToken = null;
      AUTH.clientToken = null;
      AUTH.isAnonymous = true;
      AUTH.username = '';
      AUTH.displayName = '';
      AUTH.pfpUrl = '';
      S.spPl = [];
      S.spRecent = [];
      S.spHomeShelves = [];
      S.spLikedIds = [];
      S.spActiveTrack = null;
      S.tracks = S.tracks.filter((x) => x.source === 'local');
      S.trackMap.clear();
      S.tracks.forEach((x) => S.trackMap.set(x.id, x));
      S.queue = [];
      S.upNext = [];
      S.qi = -1;
      S.open = null;
      clearSpotifySessionStorageKeepPrefs();
      S.guestDismissed = false;
      closeModal();
      closeNormalModal();
      closeNormalSpotifyOverlays();
      renderAllViews();
      updateUI();
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.signOut === 'function') {
        pageWin.AndroidMedia.signOut();
      } else {
        toast('Signed out');
      }
    },
  };

  async function removeTrackCompletely(t) {
    if (!t) return;
    S.tracks = S.tracks.filter((x) => x.id !== t.id);
    S.trackMap.delete(t.id);
    S.queue = S.queue.filter((x) => x !== t.id);
    S.upNext = S.upNext.filter((x) => x !== t.id);
    S.liked.delete(t.id);
    S.spLikedIds = S.spLikedIds.filter((x) => x !== t.id);
    for (const pl of [...S.spPl, ...S.localPl]) {
      pl.ids = (pl.ids || []).filter((x) => x !== t.id);
    }
    if (t.source === 'local') await idbDeleteTrack(t.id);
    else if (t.uri) setSpotifyTrackLiked(t.uri, false);
    saveLocalMeta();
    renderAllViews();
    updateUI();
    toast(`Removed “${t.title}”`);
  }

