  /* ================== SPOTIFY ANDROID 9.0.44.478 ENCORE NORMAL UI (#spn-shell) ================== */
  const SPN = {
    view: 'home',
    homeChip: 'All',
    libChip: 'All',
    libSort: 'Recents',
    libGrid: false,
    libFilter: '',
    searchQ: '',
    searchType: 'all',
    searchHits: [],
    searchCatalog: { tracks: [], artists: [], albums: [], playlists: [] },
    liveSearchOpen: false,
    openPlId: null,
    openArtistName: '',
    plSort: 'default',
    plFilter: '',
    plReordering: false,
    drawerOpen: false,
    sheetOpen: false,
    npOpen: false,
    lyricsOpen: false,
    queueOpen: false,
    whatsNewFilter: 'all',
    savedAnimTrackId: '',
    canvasMode: true,
    settingsSubKey: 'root',
    settingsSearch: '',
  };

  function openNormalScannerSheet() {
    const t = getCurrentTrack() || S.tracks[0];
    const bars = [14, 24, 34, 20, 42, 28, 16, 38, 46, 30, 18, 40, 26, 34, 16, 28, 38, 22, 14];
    const waveSvg = document.createElementNS(SVG_NS, 'svg');
    waveSvg.setAttribute('width', '200');
    waveSvg.setAttribute('height', '48');
    waveSvg.setAttribute('viewBox', '0 0 220 52');
    bars.forEach((h, i) => {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(24 + i * 9));
      r.setAttribute('y', String(26 - h / 2));
      r.setAttribute('width', '5');
      r.setAttribute('height', String(h));
      r.setAttribute('rx', '2.5');
      r.setAttribute('fill', '#1ed760');
      waveSvg.appendChild(r);
    });
    const codeInp = el('input', { type: 'text', className: 'spn-fld', placeholder: 'Paste Spotify track/playlist URI or song name…' });
    const goScan = el('button', { type: 'button', className: 'btn-primary-green', style: 'width:100%', text: 'Scan & Play Match' });
    goScan.addEventListener('click', () => {
      const v = (codeInp.value || '').trim();
      closeNormalModal();
      if (v) {
        if (v.startsWith('spotify:track:')) startSpotifyPlayback({ uri: v });
        else openNormalLiveSearch(v);
      } else if (t) {
        playOneOffTrack(t);
        toast(`Played Spotify Code: ${t.title}`);
      }
    });
    openNormalModal('Scan a Spotify Code', [
      el('div', { style: 'text-align:center' }, [
        el('div', { style: 'font-size:12.5px;color:#b3b3b3;margin-bottom:14px', text: 'Scan a Spotify Wave Code or paste any track/playlist link.' }),
        el('div', { style: 'height:142px;border-radius:14px;background:#0a0a0a;border:2px dashed rgba(30,215,96,0.55);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;margin-bottom:14px' }, [
          waveSvg,
          el('span', { style: 'font-size:11px;color:#b3b3b3', text: t ? `Code: ${t.title} · ${t.artist || 'Spotify'}` : 'Spotify Code Ready' }),
        ]),
        codeInp,
        goScan,
      ]),
    ]);
  }

  function openNormalCreditsSheet(tr) {
    if (!tr) return;
    openNormalModal('Song Info', [
      el('div', { className: 'ch-grp' }, [
        makeModalLi('Title', tr.title || 'Unknown', () => {}),
        makeModalLi('Artist', tr.artist || 'Artist', () => {}),
        ...(tr.album ? [makeModalLi('Album', tr.album, () => {})] : []),
        makeModalLi('Source', tr.source === 'local' ? 'Local Audio' : 'Streaming', () => {}),
      ]),
      buildLiveAudioPipelineCard(tr),
    ]);
  }

  function openNormalShareSheet(tr) {
    if (!tr) return;
    const shareUrl = tr.uri ? `https://open.spotify.com/track/${tr.uri.split(':').pop()}` : '';
    const targets = [
      ['spCopyAlt', 'Copy link'],
      ['spWhatsApp', 'WhatsApp'],
      ['spInstagram', 'Instagram'],
      ['spTiktok', 'Stories'],
      ['spTwitterX', 'X'],
      ['spFacebook', 'More'],
    ];
    const [c1] = trackColors(tr);
    const card = el('div', { style: `display:flex;flex-direction:column;align-items:center;padding:16px;border-radius:12px;background:linear-gradient(155deg,${c1 || '#2b476b'},#181818);margin-bottom:14px` }, [
      makeSpnCover(tr.title, tr.cover, tr.id),
      el('div', { style: 'font-size:16px;font-weight:800;text-align:center;margin-top:10px', text: tr.title }),
      el('div', { style: 'font-size:12px;color:rgba(255,255,255,.78);margin-top:2px', text: `Song · ${tr.artist || 'Spotify'}` }),
    ]);
    card.querySelector('.spn-c').style.width = '88px';
    card.querySelector('.spn-c').style.height = '88px';
    card.querySelector('.spn-c').style.borderRadius = '6px';

    const row = el('div', { className: 'share-targets-row' }, targets.map(([icName, lbl]) => {
      const item = el('button', { type: 'button', className: 'share-target' }, [
        el('div', { className: 'share-target-icon' }, [svgIc(icName)]),
        el('span', { className: 'share-target-label', text: lbl }),
      ]);
      item.addEventListener('click', () => {
        closeNormalModal();
        if (lbl === 'Copy link') {
          try { navigator.clipboard?.writeText(shareUrl || `${tr.title} - ${tr.artist}`); } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
          toast('Link copied to clipboard');
        } else if (lbl === 'Instagram' || lbl === 'Stories') {
          shareLyricQuoteCard(tr);
        } else {
          ACT.share_track_id({ id: tr.id });
        }
      });
      return item;
    }));
    openNormalModal('Share', [card, row]);
  }

  function openNormalDevicesAndFxSheet() {
    const spBadge = PR.spatialMode === '8d' ? '8D Orbit' : (PR.spatialMode === 'atmos' ? 'Dolby Atmos' : 'Standard');
    const eqLbl = (PR.eqPreset || 'flat').toUpperCase();
    const eqBtn = el('button', { type: 'button', className: 'st-row' }, [
      el('div', null, [el('b', { text: 'Equalizer (Curve Graph)' }), el('small', { text: `Current preset: ${eqLbl}` })]),
      el('span', { style: 'color:#1ed760;font-weight:700', text: 'Open ›' }),
    ]);
    eqBtn.addEventListener('click', () => openEqualizerModal());
    const fxBtn = el('button', { type: 'button', className: 'st-row' }, [
      el('div', null, [el('b', { text: 'Audio FX (8D & Dolby Atmos)' }), el('small', { text: `Active spatial: ${spBadge}${PR.bassBoost ? ' · Bass+' : ''}` })]),
      el('span', { style: 'color:#1ed760;font-weight:700', text: 'Open ›' }),
    ]);
    fxBtn.addEventListener('click', () => openAudioFxModal());
    const restartBtn = el('button', { type: 'button', className: 'st-row' }, [
      el('div', null, [el('b', { text: 'Restart Playback Engine' }), el('small', { text: 'Reset audio decoder & sync if stalled' })]),
      el('span', { style: 'color:#1ed760;font-weight:700', text: 'Restart' }),
    ]);
    restartBtn.addEventListener('click', () => {
      closeNormalModal();
      restartPlaybackEngine();
    });
    const connectSlot = el('div', { className: 'ch-grp', style: 'margin-bottom:12px' });
    openNormalModal('Connect to a device & Audio', [
      el('div', { style: 'display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:rgba(30,215,96,0.14);border:1px solid rgba(30,215,96,0.45);margin-bottom:12px' }, [
        svgIc('spDevices'),
        el('div', null, [
          el('div', { style: 'font-size:14.5px;font-weight:800;color:#1ed760', text: 'This Phone' }),
          el('div', { style: 'font-size:12px;color:#b3b3b3', text: `${spBadge} · EQ ${eqLbl}` }),
        ]),
      ]),
      connectSlot,
      el('div', { className: 'ch-grp' }, [eqBtn, fxBtn, restartBtn]),
    ]);
    callSpotifyService('ConnectDevicesAPI', 'getDevices').then((devs) => {
      if (!connectSlot.isConnected || !Array.isArray(devs) || !devs.length) return;
      clearEl(connectSlot);
      for (const dev of devs) {
        if (!dev?.id) continue;
        const row = el('button', { type: 'button', className: 'st-row' }, [
          el('div', null, [el('b', { text: dev.name || dev.type || 'Device' }), el('small', { text: dev.isActive ? 'Active Connect Device' : `${dev.type || 'Speaker'} · Tap to transfer` })]),
          el('span', { style: `font-weight:700;color:${dev.isActive ? '#1ed760' : '#b3b3b3'}`, text: dev.isActive ? 'Active' : 'Connect' }),
        ]);
        row.addEventListener('click', async () => {
          try {
            if (dev.isLocal) await callSpotifyService('ConnectTransferAPI', 'pullToLocalDevice', {});
            else await callSpotifyService('ConnectTransferAPI', 'transferPlayback', dev.id, { playOnTransfer: true });
            toast(`Switched playback to ${dev.name || 'device'}`);
            closeNormalModal();
          } catch {
            toast('Could not transfer device');
          }
        });
        connectSlot.appendChild(row);
      }
    }).catch(() => { });
  }

  let normalFixesInstalled = false;
  let spnSearchDebounce = null;
  let lastNpvArtistKey = '';

  function spnGrad(seed) {
    const h = hue(String(seed || 'spotify'));
    return `linear-gradient(135deg,hsl(${h} 60% 42%),hsl(${(h + 52) % 360} 55% 22%))`;
  }

  function makeSpnCover(title, cover, seed, cls = '') {
    const box = el('div', { className: `spn-c ${cls}`.trim(), style: `--g:${spnGrad(seed || title)}` });
    if (cover) {
      const img = el('img', { src: cover, alt: title || '' });
      img.addEventListener('error', () => {
        img.remove();
        box.textContent = (String(title || '♪').trim()[0] || '♪').toUpperCase();
      });
      box.appendChild(img);
    } else if (title) {
      box.textContent = (String(title).trim()[0] || '♪').toUpperCase();
    }
    return box;
  }

  function spnSaveBtn(trackId, onAfter) {
    const saved = Boolean(trackId && S.liked.has(trackId));
    const animating = SPN.savedAnimTrackId === trackId;
    const btn = el('button', {
      type: 'button',
      className: `save-morph-btn ${saved ? 'saved' : ''} ${animating ? 'animating' : ''}`.trim(),
      'aria-label': saved ? 'Remove from Liked Songs' : 'Save to Liked Songs',
    }, [svgIc(saved ? 'spCheckAltFill' : 'spPlusAlt')]);
    if (animating) {
      setTimeout(() => {
        if (SPN.savedAnimTrackId === trackId) SPN.savedAnimTrackId = '';
      }, 420);
    }
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!trackId) return;
      SPN.savedAnimTrackId = trackId;
      ACT.toggle_like_id({ id: trackId });
      if (typeof onAfter === 'function') onAfter();
    });
    return btn;
  }

  function makeNormalTrackRow(tr, ctxIds, ctxUri = null, rankNum = null, showPlays = false) {
    const cur = getCurrentTrack();
    const isCur = Boolean(cur && cur.id === tr.id);
    const eqNode = el('span', { className: `play-eq ${isCur ? 'show' : ''} ${isCur && isCurrentPaused() ? 'paused' : ''}`.trim() }, [el('s'), el('s'), el('s')]);
    const dotsBtn = el('button', { type: 'button', className: 'icon-btn subdued', style: 'width:32px;height:32px', 'aria-label': `Options for ${tr.title}` }, [svgIc('spMoreAndroid')]);
    dotsBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    dotsBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    dotsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openNormalTrackSheet(tr);
    });
    const subParts = [];
    if (tr.explicit) {
      const exp = svgIc('spExplicit');
      exp.style.width = '13px';
      exp.style.height = '13px';
      exp.style.flexShrink = '0';
      subParts.push(exp);
    }
    const artistTxt = tr.artist || 'Spotify';
    subParts.push(artistTxt);

    const kids = [];
    if (rankNum !== null) {
      kids.push(el('div', { className: 'popular-rank', style: isCur ? 'color:var(--green);font-weight:700' : '' }, [String(rankNum)]));
    }
    kids.push(makeSpnCover(tr.title, tr.cover, tr.id));
    kids.push(el('div', { className: 'spn-tmeta' }, [
      el('div', { style: 'display:flex;align-items:center;gap:6px;min-width:0' }, [eqNode, el('b', { text: tr.title, style: 'flex:1;min-width:0' })]),
      el('span', { className: 'spn-sub', style: 'display:flex;align-items:center;gap:5px' }, subParts),
    ]));
    kids.push(spnSaveBtn(tr.id));
    kids.push(dotsBtn);

    const row = el('div', {
      className: `spn-track ${isCur ? 'cur' : ''}`.trim(),
      role: 'button',
      tabindex: '0',
      'data-track-id': tr.id,
    }, kids);
    row.addEventListener('click', () => {
      if (row.dataset.holdTs && Date.now() - Number(row.dataset.holdTs) < 420) return;
      haptic('light');
      if (ctxUri === '__oneoff__' || !(Array.isArray(ctxIds) && ctxIds.length)) {
        playOneOffTrack(tr);
      } else {
        const idx = ctxIds.indexOf(tr.id);
        if (idx < 0) playOneOffTrack(tr);
        else playIds(ctxIds, idx, { contextUri: ctxUri });
      }
      updateUI();
    });
    if (typeof attachSongLongPressMenu === 'function') {
      attachSongLongPressMenu(row, tr, { ctxIds, contextUri: ctxUri });
    }
    return row;
  }

  function ensureNormalShell() {
    let shell = document.getElementById('spn-shell');
    if (shell) return shell;
    if (!document.body) return null;

    const views = [
      el('section', { className: 'spn-view on', id: 'spn-home' }),
      el('section', { className: 'spn-view', id: 'spn-search' }),
      el('section', { className: 'spn-view', id: 'spn-library' }),
      el('div', { className: 'live-search-overlay', id: 'spn-live-search' }),
      el('section', { className: 'push-screen', id: 'spn-playlist' }),
      el('section', { className: 'push-screen', id: 'spn-artist' }),
      el('section', { className: 'push-screen', id: 'spn-stats' }),
      el('section', { className: 'push-screen', id: 'spn-edit' }),
      el('section', { className: 'push-screen', id: 'spn-settings' }),
      el('section', { className: 'push-screen', id: 'spn-profile' }),
      el('section', { className: 'push-screen', id: 'spn-whatsnew' }),
      el('section', { className: 'push-screen', id: 'spn-recents' }),
    ];
    views.slice(0, 3).forEach((vw) => {
      attachElasticPull(vw, () => {
        if (typeof loadSpotifyData === 'function') loadSpotifyData(true);
        toast('Refreshing Spotify…');
      });
    });
    const mainViewport = el('div', { className: 'main-viewport' }, views);

    const scrim = el('div', { className: 'spn-scrim', id: 'spn-scrim' });
    scrim.addEventListener('click', () => {
      closeNormalDrawer();
      toggleNormalCreateSheet(false);
    });
    const drawer = el('aside', { className: 'account-drawer', id: 'spn-drawer' });

    const mini = el('div', { className: 'mini-player', id: 'spn-mini' });
    mini.addEventListener('pointerdown', (e) => e.stopPropagation());
    mini.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    const miniWrap = el('div', { className: 'mini-player-wrap' }, [mini]);

    const navTabs = [
      ['home', 'Home', 'spHome', 'spHomeActive'],
      ['search', 'Search', 'spSearch', 'spSearchActive'],
      ['library', 'Your Library', 'spLibrary', 'spLibraryActive'],
      ['create', 'Create', 'spPlus', 'spPlus'],
    ].map(([v, label, icNorm, icAct]) => {
      const b = el('button', {
        type: 'button',
        className: `nav-item ${v === 'home' ? 'active' : ''}`.trim(),
        'data-v': v,
        'aria-label': label,
      }, [svgIc(v === 'home' ? icAct : icNorm), el('span', { text: label })]);
      b._icNorm = icNorm;
      b._icAct = icAct;
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        haptic('light');
        if (v === 'create') {
          toggleNormalCreateSheet(!SPN.sheetOpen);
          return;
        }
        toggleNormalCreateSheet(false);
        SPN.liveSearchOpen = false;
        document.getElementById('spn-live-search')?.classList.remove('on');
        spnShow(v);
      });
      return b;
    });
    const nav = el('nav', { className: 'bottom-nav', id: 'spn-nav', 'aria-label': 'Primary Navigation' }, navTabs);
    const navWrap = el('div', { className: 'bottom-nav-wrap' }, [nav]);
    navWrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    navWrap.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

    const np = el('div', { className: 'spn-np', id: 'spn-np' });
    const lyr = el('div', { className: 'spn-np spn-lyrics', id: 'spn-lyrics' });
    const qOverlay = el('div', { className: 'spn-np', id: 'spn-queue' });

    const sheet = el('div', { className: 'bottom-sheet', id: 'spn-sheet' });
    sheet.appendChild(el('div', { className: 'sheet-handle' }));
    const sheetRows = [
      ['spPlaylist', 'Playlist', 'Build a playlist with songs or local files', '', () => { toggleNormalCreateSheet(false); openNormalCreatePlaylistModal(); }],
      ['spAddToPlaylist', 'Import Local Audio', 'Add MP3, M4A, WAV, or FLAC to Local Songs', '', () => { toggleNormalCreateSheet(false); ACT.add(); }],
    ];
    for (const [icName, t, sub, betaTxt, fn] of sheetRows) {
      const titleRow = el('div', { className: 'create-title-row' }, [
        t,
        ...(betaTxt ? [el('span', { className: 'beta-pill', text: betaTxt })] : []),
      ]);
      const btn = el('button', { type: 'button', className: 'create-item' }, [
        el('div', { className: 'create-icon-circle' }, [svgIc(icName)]),
        el('div', null, [
          titleRow,
          el('div', { className: 'create-desc', text: sub }),
        ]),
      ]);
      btn.addEventListener('click', fn);
      sheet.appendChild(btn);
    }

    const modal = el('div', { className: 'spn-modal-back', id: 'spn-modal' });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeNormalModal();
    });

    const app = el('div', { id: 'spn-app' }, [
      mainViewport,
      el('div', { className: 'bottom-gradient-overlay' }),
      miniWrap,
      navWrap,
      scrim,
      drawer,
      np,
      lyr,
      qOverlay,
      sheet,
      modal,
      el('div', { className: 'spn-toast', id: 'spn-toast' }),
    ]);

    app.addEventListener('click', (e) => {
      if (SPN.sheetOpen && !e.target.closest('#spn-sheet') && !e.target.closest('[data-v="create"]')) {
        toggleNormalCreateSheet(false);
      }
    });

    shell = el('div', { id: 'spn-shell', 'data-amoled': PR.amoled ? '1' : '0' }, [app]);
    document.body.appendChild(shell);
    const resolvedTheme = PR.th === 'auto' ? (mqDark.matches ? 'dark' : 'light') : PR.th;
    const accent = PR.ac || '#fa2d48';
    setDataAttr(shell, 'theme', resolvedTheme);
    setDataAttr(shell, 'amoled', PR.amoled ? '1' : '0');
    shell.style.setProperty('--ac', accent);
    shell.style.setProperty('--green', accent);
    shell.style.setProperty('--bright-accent', accent);
    const attachSwipeDown = (panel, onClose) => {
      let sy = 0;
      panel.addEventListener('touchstart', (e) => {
        sy = (panel.scrollTop <= 2 && e.touches?.[0]) ? e.touches[0].clientY : 0;
      }, { passive: true });
      panel.addEventListener('touchend', (e) => {
        if (sy && e.changedTouches?.[0] && e.changedTouches[0].clientY - sy > 75) onClose();
        sy = 0;
      }, { passive: true });
    };
    attachSwipeDown(np, closeNormalNP);
    attachSwipeDown(lyr, () => { SPN.lyricsOpen = false; lyr.classList.remove('on'); });
    attachHorizontalSwipeSkip(mini);
    return shell;
  }

  function ensureNormalRoot() { return ensureNormalShell(); }

  function toggleNormalCreateSheet(open) {
    ensureNormalShell();
    SPN.sheetOpen = Boolean(open);
    const sheetEl = document.getElementById('spn-sheet');
    sheetEl?.classList.toggle('on', SPN.sheetOpen);
    document.getElementById('spn-scrim')?.classList.toggle('on', SPN.sheetOpen || SPN.drawerOpen);
  }

  function openNormalDrawer() {
    ensureNormalShell();
    renderNormalDrawer();
    SPN.drawerOpen = true;
    document.getElementById('spn-drawer')?.classList.add('on');
    document.getElementById('spn-scrim')?.classList.add('on');
  }

  function closeNormalDrawer() {
    SPN.drawerOpen = false;
    document.getElementById('spn-drawer')?.classList.remove('on');
    if (!SPN.sheetOpen) document.getElementById('spn-scrim')?.classList.remove('on');
  }

  function closeNormalModal() {
    stopSongInfoPipelineTimer();
    const m = document.getElementById('spn-modal');
    if (m) m.classList.remove('on');
  }

  function closeNormalSpotifyOverlays() {
    spnInitialRendered = false;
    lastNormalMiniSig = '';
    lastNormalNpSig = '';
    SPN.drawerOpen = false;
    SPN.sheetOpen = false;
    SPN.npOpen = false;
    SPN.lyricsOpen = false;
    SPN.queueOpen = false;
    SPN.liveSearchOpen = false;
    ['spn-drawer', 'spn-scrim', 'spn-sheet', 'spn-modal', 'spn-np', 'spn-lyrics', 'spn-queue', 'spn-live-search'].forEach((id) => {
      document.getElementById(id)?.classList.remove('on');
    });
  }

  function openNormalModal(title, bodyNodes) {
    ensureNormalShell();
    const wrap = document.getElementById('spn-modal');
    if (!wrap) return;
    clearEl(wrap);
    const closeBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Close' }, [svgIc('spX')]);
    closeBtn.addEventListener('click', closeNormalModal);
    const card = el('div', { className: 'spn-modal-card' }, [
      el('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:14px' }, [
        el('b', { style: 'font-size:18px', text: title }),
        closeBtn,
      ]),
      ...bodyNodes,
    ]);
    wrap.appendChild(card);
    wrap.classList.add('on');
  }

  const SPN_PUSH_VIEWS = new Set(['playlist', 'artist', 'stats', 'edit', 'settings', 'ai', 'profile', 'whatsnew', 'recents']);

  function spnShow(v, navKey) {
    ensureNormalShell();
    const prevV = SPN.view;
    SPN.view = v || 'home';
    if (SPN.view === 'settings' && prevV !== 'settings') {
      SPN.settingsSubKey = 'root';
      SPN.settingsSearch = '';
    }
    const isPush = SPN_PUSH_VIEWS.has(SPN.view);
    const baseTab = isPush ? (navKey || (SPN.view === 'playlist' || SPN.view === 'edit' ? 'library' : (SPN.view === 'artist' ? 'search' : 'home'))) : SPN.view;

    document.querySelectorAll('#spn-shell .spn-view').forEach((node) => {
      node.classList.toggle('on', node.id === `spn-${baseTab}`);
    });
    document.querySelectorAll('#spn-shell .push-screen').forEach((node) => {
      node.classList.toggle('on', node.id === `spn-${SPN.view}`);
    });
    document.querySelectorAll('#spn-nav button').forEach((b) => {
      const act = b.dataset.v === (navKey || baseTab);
      b.classList.toggle('active', act);
      if (b._icNorm && b._icAct) {
        const ic = svgIc(act ? b._icAct : b._icNorm);
        const old = b.querySelector('svg');
        if (old) b.replaceChild(ic, old);
      }
      if (act) syncGlidingTab(document.getElementById('spn-nav'), b);
    });
    const viewEl = document.getElementById(`spn-${SPN.view}`);
    if (viewEl) viewEl.scrollTop = 0;

    if (SPN.view === 'home') renderNormalHome();
    else if (SPN.view === 'search') renderNormalSearch();
    else if (SPN.view === 'library') renderNormalLibrary();
    else if (SPN.view === 'playlist') renderNormalShellPlaylist();
    else if (SPN.view === 'artist') renderNormalArtist();
    else if (SPN.view === 'stats') renderNormalStats();
    else if (SPN.view === 'settings') renderNormalSettings();
    else if (SPN.view === 'profile') renderNormalProfile();
    else if (SPN.view === 'whatsnew') renderNormalWhatsNew();
    else if (SPN.view === 'recents') renderNormalRecents();
  }

  function openNormalArtistView(name, infoOpt = null) {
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
    SPN.openArtistName = name;
    SPN.liveSearchOpen = false;
    document.getElementById('spn-live-search')?.classList.remove('on');
    spnShow('artist', 'search');
  }

  function renderNormalArtist() {
    const box = document.getElementById('spn-artist');
    if (!box) return;
    clearEl(box);
    if (!SPN.openArtistName) {
      spnShow('home');
      return;
    }
    box.appendChild(buildArtistPageNode(SPN.openArtistName, {
      spn: true,
      onBack: () => {
        SPN.openArtistName = '';
        spnShow('home');
      },
    }));
  }

  function renderNormalStats() {
    const box = document.getElementById('spn-stats');
    if (!box) return;
    clearEl(box);
    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => spnShow('home'));
    box.appendChild(el('div', { className: 'push-sticky-topbar' }, [
      backBtn,
      el('span', { style: 'font-size:17px;font-weight:700', text: 'Listening stats' }),
    ]));
    const body = el('div', { style: 'padding:10px 16px 24px' }, buildStatsNodes());
    box.appendChild(body);
  }

  function renderNormalProfile() {
    const box = document.getElementById('spn-profile');
    if (!box) return;
    clearEl(box);
    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => spnShow('home'));
    const gearBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Settings' }, [svgIc('spGears')]);
    gearBtn.addEventListener('click', () => spnShow('settings', 'home'));
    const dName = AUTH.displayName || AUTH.username || 'Listener';
    const userPls = getAllPlaylists();
    const followed = Array.isArray(PR.followedArtists) ? PR.followedArtists : [];

    box.appendChild(el('div', { className: 'detail-hero', style: '--detail-color:#5b4275' }, [
      el('div', { className: 'detail-back-row' }, [backBtn, gearBtn]),
      el('div', { style: 'display:flex;align-items:center;gap:16px;margin-bottom:10px' }, [
        el('div', { className: 'avatar-btn', style: 'width:76px;height:76px;font-size:30px;margin:0' }, [
          AUTH.pfpUrl ? el('img', { src: AUTH.pfpUrl, alt: dName }) : dName[0].toUpperCase(),
        ]),
        el('div', null, [
          el('h1', { style: 'font-size:24px;font-weight:800', text: dName }),
          el('div', { style: 'font-size:12.5px;color:var(--text-subdued);margin-top:4px', text: `${userPls.length} playlists · ${followed.length} following` }),
        ]),
      ]),
    ]));

    if (userPls.length) {
      box.appendChild(el('div', { className: 'section-header', style: 'padding-top:10px' }, [el('h2', { className: 'section-title', style: 'font-size:18px', text: 'Playlists' })]));
      const list = el('div', { style: 'padding:0 16px 18px;display:flex;flex-direction:column;gap:10px' });
      for (const p of userPls.slice(0, 8)) {
        const row = el('button', { type: 'button', className: 'spn-lib' }, [
          makeSpnCover(p.name, p.cover, p.id),
          el('div', null, [el('b', { text: p.name }), el('span', { text: `${p.ids?.length || p.count || 0} songs` })]),
        ]);
        row.addEventListener('click', () => openNormalLibraryOverlay(p.id));
        list.appendChild(row);
      }
      box.appendChild(list);
    }

    if (followed.length) {
      box.appendChild(el('div', { className: 'section-header' }, [el('h2', { className: 'section-title', style: 'font-size:18px', text: 'Following' })]));
      const row = el('div', { className: 'carousel-row' });
      for (const fName of followed.slice(0, 12)) {
        const cap = fName.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const cachedArt = artistInfoCache.get(normalizeArtistKey(cap) || cap.toLowerCase());
        const trHit = S.tracks.find((x) => trackMatchesArtistName(x, cap));
        const initImg = (cachedArt && !cachedArt.unverified && cachedArt.image) || trHit?.cover || '';
        const artWrap = el('div', { className: 'media-card-art-wrap circle' }, [
          initImg ? el('img', { className: 'media-card-art', src: initImg, alt: cap, referrerpolicy: 'no-referrer' }) : el('div', { style: 'display:grid;place-items:center;height:100%;font-weight:800;font-size:28px', text: cap[0] }),
        ]);
        const card = el('button', { type: 'button', className: 'media-card artist' }, [
          artWrap,
          el('div', { className: 'media-card-title', text: cap }),
        ]);
        card.addEventListener('click', () => openNormalArtistView(cap));
        row.appendChild(card);
        if ((!cachedArt || !cachedArt.image) && typeof fetchArtistDetails === 'function') {
          fetchArtistDetails({ title: cap, artist: cap, artistUri: cachedArt?.uri || trHit?.artistUri || '', cover: initImg }).then((info) => {
            if (info?.image && artWrap.parentNode) {
              clearEl(artWrap);
              artWrap.appendChild(el('img', { className: 'media-card-art', src: info.image, alt: cap, referrerpolicy: 'no-referrer' }));
            }
          }).catch(() => { });
        }
      }
      box.appendChild(row);
    }
  }

  function renderNormalWhatsNew() {
    const box = document.getElementById('spn-whatsnew');
    if (!box) return;
    clearEl(box);
    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => spnShow('home'));
    box.appendChild(el('div', { className: 'push-sticky-topbar' }, [
      backBtn,
      el('span', { style: 'font-size:18px;font-weight:700', text: "What's New" }),
    ]));
    box.appendChild(el('p', {
      style: 'padding:6px 16px 14px;font-size:13px;color:var(--text-subdued)',
      text: 'Lucent release history, audio engine updates, Liquid Glass customization, and widget upgrades.',
    }));

    const releases = [
      {
        version: 'Version 1.2.2',
        tag: 'Latest Release',
        date: 'December 2026',
        summary: 'Major speed boost (/preferences idle route), real cover-art colors, 4-dot break waves, Lyrics Glow Meter, multi-language translation fallback, pinned playlists (max 4), Yearly heatmap, Lock Screen polish, and new GitHub auto-update repo.',
        items: [
          'Much Faster Startup & First-Song Load: Parks Spotify’s hidden WebView DOM on /preferences (~96% fewer hidden nodes at boot), lazy-loads the offline lyrics cache, caps initial Home shelves, renders Home from cache first, gently warms the first 4 playlists, and keeps hidden media at volume 0.001 instead of 0/muted.',
          'Background & Close Glitch Fixed: Removed forced webView.onResume() inside MainActivity onPause/onStop so Chromium’s GPU compositor stops fighting Android’s launcher while background audio stays alive.',
          'Lyrics Sync, Glow & Flicker Fix: Fixed double-added lyrics offset (default 0.5 s), added 0.22 s line-switch hysteresis, removed inline .mp-ch opacity transition thrash, fixed glow override so active lines/words glow cleanly in both Lucent & Normal UI, added Lyrics Glow Meter (0–100%) slider with live preview, and turned Romanize Lyrics ON by default.',
          'Animated 4-Dot Breaks & Multi-Language Translation: Replaced ♪ / 🎶 breaks with a 4-dot pulsing wave, guarded against karaoke overwrite, added custom Liquid Glass Translate Language dropdown (14 languages), and wired fast parallel MyMemory fallback whenever Google returns HTTP 429.',
          'Real Cover-Art Colors & Pure Blurred Canva Lyrics: Replaced random title-hash colors with a CORS 16×16 canvas cover color extractor (swipe-to-action matches each song’s own cover art) and hid .glow behind Canva Mode Lyrics so the blurred video shows pure true colors.',
          'Pin Up to 4 Playlists & Full-Screen Pages: Instant Library pinning (max 4) with a single-color flat thumbtack icon synced to your accent color, sleeker rounded back chevron, dead-center 42×42 scrolled search circle, smoother 3D Cover Flow, and albums/playlists always opening full-screen.',
          'Weekly Recap, Yearly Heatmap & Widgets: Weekly Recap locks strictly to Sunday 8:00 PM snapshots, Yearly/All-Time Stats adds a GitHub-style Listening Activity heatmap, and Listening History widgets now fetch album covers asynchronously off the main thread.',
          'Normal UI & New Update Repo: Moved the Lucent UI switcher to Settings only, added a dismissible Work in Progress banner, made Canva full-screen with gradient fade, restored the lyrics preview card, renamed spotify-named asset/source files, and switched auto-updates to lostagainZ/Lucent-music.',
        ],
      },
      {
        version: 'Version 1.2.1',
        tag: 'Previous Release',
        date: 'December 2026',
        summary: 'Public release polish: mobile Liquid Glass refraction, Saver contrast fixes, Performance Mode note, Quick Lucent UI button, signed R8 APK, and full Last.fm cleanup.',
        items: [
          'Mobile Liquid Glass Refraction: Fixed refraction SVG mounting and enabled optical edge lensing on phones & tablets with a crisp 3 px minimum blur floor in Regular glass mode.',
          'Performance Mode Note & Distinct Saver Glass: Added a live "What changes" explanation under Auto / Full FX / Balanced / Low-End, fixed white-on-white contrast in Light + Dark Glass Saver, and kept Regular, Frosted, and Dark presets visually distinct.',
          'Quick Lucent UI Switcher: Added a one-tap Lucent UI pill directly on the Spotify Normal UI Home header so switching back never requires opening Settings.',
          'UI & Layout Fixes: Full-bleed edge-to-edge Artist hero (zero 20 px offset), opaque smoked Song Options sheet, clean Full Lyrics chip bar, Share Lyrics selected-count auto-scroll, Light status bar & search icon contrast, and "1 track" pluralization.',
          'Lock Screen & Parametric EQ: Scaled Lock Screen clock cleanly in landscape, seeded initial timeline position immediately, removed idle Lock Screen <video> nodes on close, and added labeled GAIN / FREQ sliders with per-band frequency clamps.',
          'Release Readiness: Removed all leftover Last.fm UI/scrobbling code, unified versions to v1.2.1, deduplicated MediaMetadata updates, and enabled signed R8-minified Android release builds.',
        ],
      },
      {
        version: 'Version 1.2.0',
        tag: 'Recap & Lock Screen',
        date: 'December 2026',
        summary: 'Weekly Recap with lightweight 10-second previews, Lock Screen clock customization, Restricted settings guide, and full dual-UI synced Settings.',
        items: [
          'Weekly Recap Story: Animated 8-slide weekly recap powered by exact 7-day stats.fm or Local Stats data with GPU-smooth visuals and zero flicker.',
          'Smart 10-Second Previews: Fetches trimmed 10-second .m4a song clips over HTTP Range (about 330 KB each instead of 1 MB) with lazy slide preloading and weekly caching for instant 0 MB reopens.',
          'Recap Poster & Sharing: 5 color themes (Rose, Amber, Ice, Emerald, Violet), working swatch and button layering, native Save PNG to Pictures/Lucent, native Android Share sheet, and in-overlay toast feedback.',
          'Lock Screen Clock & Wake: 5 clock styles, adjustable clock size slider, live preview applied to both Normal Lock Screen and Stacked Words lyrics, plus instant launch splash.',
          'Restricted Settings Notice: Clear inline Android 13+ instructions and a 2-step App Info guide inside Lock Screen Settings for turning on Display over other apps.',
          'Canva & Playback Reliability: Auto-start Canva on song switch, single-blur lyrics background blend, and guards against Spotify skip-restriction and gain errors.',
          'Full Settings Sync: Every Lucent setting (Appearance, Lock Screen, Home & Navigation, Audio & EQ, Lyrics & Stats, Performance, Local Music, Storage, Backup & Restore, Miscellaneous, Language & Updates) is now available and live-synced in both UIs.',
        ],
      },
      {
        version: 'Version 1.1.4',
        tag: 'Glass & Audio',
        date: 'December 2026',
        summary: 'Optical Liquid Glass engine, smooth audio pipeline, adaptive Home Screen widgets, and modernized controls.',
        items: [
          'Liquid Glass 2.0: Frosted, Regular Chromatic Refraction, and Dark Smoked glass modes with global Blur and Refraction sliders.',
          'Audio Stability Fix: Switched native DSP to frequency-resolution buffering and offloaded widget rendering to eliminate playback stutter.',
          'Restart Engine Refresh: Reloads the audio pipeline and web runtime cleanly inside the app without closing it.',
          'Portrait Canva Blend: Seamless blurred color blend behind player controls matching normal player style with zero video flicker.',
          'Adaptive Home Screen Widgets: All 7 widgets dynamically adapt typography, layouts, and corner rounding across resize handles, with live lyrics updates.',
          'Upgraded Controls: Smooth custom range sliders, modern dark and light text inputs, and restored interactive 10-band curve Equalizer.',
        ],
      },
      {
        version: 'Version 1.1.3',
        tag: 'Canva & Lyrics',
        date: 'December 2026',
        summary: 'Portrait & Landscape Canva mode, multi-provider lyrics sync, and Stats integration.',
        items: [
          'Multi-Provider Lyrics: Support for Spotify, LRCLIB, LyricsPlus, BetterLyrics, and Binilyrics with Romanization and offset sync.',
          'Word-by-Word White Shine: Word-timed and letter-timed lyric glow with crisp white illumination.',
          'Landscape Canva Split Mode: Side-by-side Canva video and blurred scrolling lyrics for landscape screens.',
          'stats.fm Sync: Direct native HTTP integration for cross-device listening stats and daily/weekly widget tracking.',
        ],
      },
      {
        version: 'Version 1.1.2',
        tag: 'Audio Engine & Equalizer',
        date: 'December 2026',
        summary: 'High-resolution local playback, parametric EQ, AutoMix, and spatial sound.',
        items: [
          'Lossless & Local Playback: Folder scanner and tag metadata editing (custom cover art, title, and artist via long press).',
          'Equalizer & AutoEQ: 10-band graphic spline, 5-band parametric EQ, Harman/Sony/AirPods/HD600 profiles, and JSON/TXT import-export.',
          'Spatial Audio FX: 3D Audio, 8D orbital panning, Dolby Atmos widener, Bass Boost, and Android System Equalizer panel link.',
          'Playback Suite: Gapless transitions, AutoMix tempo matching, independent Pitch Control (-6 to +6 semitones), and per-network quality limits.',
        ],
      },
      {
        version: 'Version 1.1.1',
        tag: 'Home & Library',
        date: 'December 2026',
        summary: '3D Cover Flow carousel, faster startup caching, and gesture upgrades.',
        items: [
          'Home 3D Cover Flow: Interactive carousel at the top of Home for Recent Plays, Playlists, or Liked Songs.',
          'Playlist Caching & Offline: Pre-caches playlist metadata at sign-in for instant startup and song count calculations.',
          'Artist Hero & Queue Drag: Zoomed artist headers with smooth bottom fade and drag-to-reorder queues with edge auto-scroll.',
        ],
      },
      {
        version: 'Version 1.1.0',
        tag: 'Dual Interface Core',
        date: 'December 2026',
        summary: 'Unified Spotify Encore UI and Lucent Glass shell inside a single lightweight Android runtime.',
        items: [
          'Dual Mode Switcher: Switch anytime between Normal Spotify UI and Lucent Glass UI while keeping all playlists and preferences synced.',
          'Account Vault: Save multiple Spotify accounts for one-tap switching without clearing local library settings.',
          'Native Media Controls: Lock-screen artwork, star favorite button, Quick Settings tile, and shake-to-skip gesture.',
        ],
      },
    ];

    const list = el('div', { style: 'padding:0 16px 28px;display:flex;flex-direction:column;gap:12px' });
    for (const rel of releases) {
      const card = el('div', {
        style: 'background:var(--surface, #1f1f1f);border-radius:12px;padding:16px;border:1px solid var(--opacity-white-10, rgba(255,255,255,0.08))',
      }, [
        el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px' }, [
          el('span', { style: 'font-size:16px;font-weight:800;color:var(--text-base, #fff)', text: rel.version }),
          el('span', {
            style: 'font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--green, #1ed760);color:#000',
            text: rel.tag,
          }),
        ]),
        el('div', { style: 'font-size:12px;color:var(--text-subdued, #b3b3b3);margin-bottom:8px', text: rel.date }),
        el('p', { style: 'font-size:13.5px;line-height:1.42;color:var(--text-base, #fff);font-weight:600;margin-bottom:10px', text: rel.summary }),
        el('ul', { style: 'margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.42;color:var(--text-subdued, #b3b3b3)' }, rel.items.map((pt) => el('li', { text: pt }))),
      ]);
      list.appendChild(card);
    }
    box.appendChild(list);
  }

  function renderNormalRecents() {
    const box = document.getElementById('spn-recents');
    if (!box) return;
    clearEl(box);
    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => spnShow('home'));
    box.appendChild(el('div', { className: 'push-sticky-topbar' }, [
      backBtn,
      el('span', { style: 'font-size:18px;font-weight:700', text: 'Recents' }),
    ]));
    const recIds = [...new Set([...(STATS.recentHistory || []), ...(S.spRecent || [])])];
    const recTracks = recIds.map((id) => getTrack(id)).filter(Boolean);
    const list = el('div', { style: 'padding:8px 16px 24px' });
    if (recTracks.length) {
      const ctxIds = recTracks.map((x) => x.id);
      for (const tr of recTracks) list.appendChild(makeNormalTrackRow(tr, ctxIds, null));
    } else {
      list.appendChild(el('div', { className: 'spn-empty' }, [el('b', { text: 'No recent plays' }), el('p', { text: 'Songs you listen to will appear here.' })]));
    }
    box.appendChild(list);
  }

  let lastNormalQueueSig = '';

  function getNormalQueueContextTitle() {
    const uri = S.activeContextUri || '';
    if (uri.includes(':collection')) return 'Liked Songs';
    if (uri) {
      const hit = (typeof getAllPlaylists === 'function' ? getAllPlaylists() : []).find((p) => p.uri === uri || p.id === uri);
      if (hit?.name) return hit.name;
    }
    if (SPN.openPlId) {
      const hitPl = (typeof getAllPlaylists === 'function' ? getAllPlaylists() : []).find((p) => p.id === SPN.openPlId || p.uri === SPN.openPlId);
      if (hitPl?.name) return hitPl.name;
    }
    const cur = getCurrentTrack();
    if (cur?.album && !isInvalidArtistName(cur.album)) return cur.album;
    return 'Queue';
  }

  function ensureNormalQueueSelectionSet() {
    if (!(SPN.queueSelected instanceof Set)) SPN.queueSelected = new Set();
    return SPN.queueSelected;
  }

  function pruneStaleNormalQueueSelections(upItems, ctxItems) {
    const sel = ensureNormalQueueSelectionSet();
    if (!sel.size) return;
    const valid = new Set();
    upItems.forEach((item) => valid.add(`up:${item.upIdx}:${item.id}`));
    ctxItems.forEach((item) => valid.add(`ctx:${item.qIdx}:${item.id}`));
    for (const key of [...sel]) {
      if (!valid.has(key)) sel.delete(key);
    }
  }

  function renderNormalQueueBottom() {
    const bottom = document.getElementById('spn-queue-bottom');
    if (!bottom) return;
    clearEl(bottom);
    const sel = ensureNormalQueueSelectionSet();
    if (sel.size > 0) {
      bottom.classList.add('selecting');
      const cancelBtn = el('button', { type: 'button', className: 'spnq-cancel-btn', text: 'Cancel' });
      cancelBtn.addEventListener('click', () => {
        sel.clear();
        renderNormalQueue({ force: true });
      });
      const removeBtn = el('button', {
        type: 'button',
        className: 'spnq-remove-btn',
        id: 'spnq-remove-btn',
        text: sel.size > 1 ? `REMOVE (${sel.size})` : 'REMOVE',
      });
      removeBtn.addEventListener('click', () => removeSelectedFromNormalQueue());
      bottom.appendChild(cancelBtn);
      bottom.appendChild(removeBtn);
      return;
    }
    bottom.classList.remove('selecting');
    const paused = isCurrentPaused();
    const shufMode = S.shuffleMode || 'off';
    const shufActive = shufMode !== 'off';
    const shufBtn = el('button', {
      type: 'button',
      className: `spnq-ctl-btn ${shufActive ? '' : 'dim'}`.trim(),
      'aria-label': SHUFFLE_LABELS[shufMode] || 'Shuffle',
      style: shufMode === 'smart' ? 'color:#4aa3ff' : (shufMode === 'shuffle' ? 'color:var(--green,#1ed760)' : ''),
    }, [svgIc(shufMode === 'smart' ? 'spShuffleSmart' : 'spShuffle')]);
    shufBtn.addEventListener('click', () => {
      cycleShuffleMode();
      renderNormalQueue({ force: true });
    });

    const prevBtn = el('button', { type: 'button', className: 'spnq-ctl-btn', 'aria-label': 'Previous' }, [svgIc('spSkipBack')]);
    prevBtn.addEventListener('click', () => {
      step(-1);
      setTimeout(() => { if (SPN.queueOpen) renderNormalQueue({ force: true }); }, 40);
    });

    const playBtn = el('button', {
      type: 'button',
      className: 'spnq-play-btn spn-lp',
      id: 'spnq-play-btn',
      'aria-label': paused ? 'Play' : 'Pause',
    }, [svgIc(paused ? 'spPlay' : 'spPause')]);
    playBtn.addEventListener('click', () => {
      ACT.play();
      if (SPN.queueOpen) renderNormalQueue({ force: true });
    });

    const nextBtn = el('button', { type: 'button', className: 'spnq-ctl-btn', 'aria-label': 'Next' }, [svgIc('spSkipForward')]);
    nextBtn.addEventListener('click', () => {
      step(1);
      setTimeout(() => { if (SPN.queueOpen) renderNormalQueue({ force: true }); }, 40);
    });

    const repMode = S.rep || 0;
    const repBtn = el('button', {
      type: 'button',
      className: `spnq-ctl-btn ${repMode > 0 ? '' : 'dim'}`.trim(),
      'aria-label': 'Repeat',
      style: repMode > 0 ? 'color:var(--green,#1ed760)' : '',
    }, [svgIc(repMode === 2 ? 'spRepeatOnce' : 'spRepeat')]);
    repBtn.addEventListener('click', () => {
      ACT.rep();
      renderNormalQueueBottom();
    });

    bottom.appendChild(shufBtn);
    bottom.appendChild(prevBtn);
    bottom.appendChild(playBtn);
    bottom.appendChild(nextBtn);
    bottom.appendChild(repBtn);
  }

  function removeSelectedFromNormalQueue() {
    const sel = ensureNormalQueueSelectionSet();
    if (!sel.size) return;
    const upIdxToDel = [];
    const ctxIdxToDel = [];
    for (const token of sel) {
      const firstColon = token.indexOf(':');
      const secondColon = token.indexOf(':', firstColon + 1);
      if (firstColon < 0 || secondColon < 0) continue;
      const kind = token.slice(0, firstColon);
      const idx = Number(token.slice(firstColon + 1, secondColon));
      const trackId = token.slice(secondColon + 1);
      if (!Number.isInteger(idx) || idx < 0) continue;
      if (kind === 'up' && S.upNext[idx] === trackId) upIdxToDel.push(idx);
      else if (kind === 'ctx' && idx > (S.qi || 0) && S.queue[idx] === trackId) ctxIdxToDel.push(idx);
    }
    let removed = 0;
    upIdxToDel.sort((a, b) => b - a).forEach((idx) => {
      if (idx >= 0 && idx < S.upNext.length) {
        S.upNext.splice(idx, 1);
        removed++;
      }
    });
    ctxIdxToDel.sort((a, b) => b - a).forEach((idx) => {
      if (idx > (S.qi || 0) && idx < S.queue.length) {
        const [removedId] = S.queue.splice(idx, 1);
        removed++;
        if (removedId && Array.isArray(S.origQueue)) {
          const origIdx = S.origQueue.lastIndexOf(removedId);
          if (origIdx >= 0 && !S.queue.includes(removedId)) S.origQueue.splice(origIdx, 1);
        }
      }
    });
    sel.clear();
    savePlaybackResumeState(true);
    lastNormalQueueSig = '';
    renderNormalQueue({ force: true });
    const qPane = document.getElementById('q');
    if (qPane && document.getElementById('full')?.classList.contains('open') && S.mode === 'q') {
      renderQueuePane();
    }
    if (SPN.npOpen) renderNormalNP();
    if (removed > 0) toast(`Removed ${removed} song${removed > 1 ? 's' : ''} from queue`);
  }

  function attachSpnqDragHandlers(listEl, gripEl, rowEl, fromIndex, onMove) {
    gripEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rows = [...listEl.querySelectorAll('.spnq-row')];
      if (rows.length < 2) return;
      const rowH = Math.max(52, rows[0].getBoundingClientRect().height || 58);
      const startY = e.clientY;
      let targetIdx = fromIndex;
      rowEl.classList.add('dragging');
      try { gripEl.setPointerCapture(e.pointerId); } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }

      const onMovePtr = (ev) => {
        const dy = ev.clientY - startY;
        rowEl.style.transform = `translate3d(0, ${dy}px, 0)`;
        const nextIdx = Math.max(0, Math.min(rows.length - 1, fromIndex + Math.round(dy / rowH)));
        targetIdx = nextIdx;
        rows.forEach((r, idx) => {
          if (r === rowEl) return;
          if (fromIndex < nextIdx && idx > fromIndex && idx <= nextIdx) {
            r.style.transform = `translate3d(0, ${-rowH}px, 0)`;
          } else if (fromIndex > nextIdx && idx < fromIndex && idx >= nextIdx) {
            r.style.transform = `translate3d(0, ${rowH}px, 0)`;
          } else {
            r.style.transform = '';
          }
        });
      };

      const cleanup = (ev) => {
        try { gripEl.releasePointerCapture(ev.pointerId); } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
        window.removeEventListener('pointermove', onMovePtr);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
        rows.forEach((r) => { r.style.transform = ''; });
        rowEl.classList.remove('dragging');
      };

      const finishDrag = (ev) => {
        cleanup(ev);
        if (targetIdx !== fromIndex) onMove(fromIndex, targetIdx);
      };

      window.addEventListener('pointermove', onMovePtr);
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
    });
  }

  function buildSpnqItemRow(track, token, listEl, itemIdx, onTapRow, onReorderItem) {
    const sel = ensureNormalQueueSelectionSet();
    const isChecked = sel.has(token);
    const rowEl = el('div', { className: 'spnq-row', 'data-q-token': token });

    const circleEl = el('span', { className: 'spnq-circle' }, isChecked ? [svgIcSize('check', 14)] : []);
    const chkBtn = el('button', {
      type: 'button',
      className: `spnq-chk ${isChecked ? 'on' : ''}`.trim(),
      'aria-label': isChecked ? 'Deselect song' : 'Select song to remove',
    }, [circleEl]);
    chkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (sel.has(token)) {
        sel.delete(token);
        chkBtn.classList.remove('on');
        clearEl(circleEl);
      } else {
        sel.add(token);
        chkBtn.classList.add('on');
        clearEl(circleEl);
        circleEl.appendChild(svgIcSize('check', 14));
      }
      renderNormalQueueBottom();
    });

    const metaBtn = el('button', { type: 'button', className: 'spnq-meta' }, [
      el('div', { className: 'spnq-title', text: track?.title || 'Unknown track' }),
      el('div', { className: 'spnq-sub', text: track?.artist || 'Spotify' }),
    ]);
    metaBtn.addEventListener('click', onTapRow);

    const gripEl = el('span', { className: 'spnq-grip', role: 'button', 'aria-label': 'Drag to reorder' }, [svgIcSize('grip', 20)]);
    attachSpnqDragHandlers(listEl, gripEl, rowEl, itemIdx, onReorderItem);

    rowEl.appendChild(chkBtn);
    rowEl.appendChild(metaBtn);
    rowEl.appendChild(gripEl);
    return rowEl;
  }

  function renderNormalQueue(opts = {}) {
    ensureNormalShell();
    const box = document.getElementById('spn-queue');
    const qBody = document.getElementById('spn-queue-body');
    const titleEl = document.getElementById('spn-queue-title');
    if (!box || !qBody) return;

    const cur = getCurrentTrack();
    const curQi = Math.max(0, Number(S.qi || 0));
    const upItems = (S.upNext || [])
      .map((id, upIdx) => ({ id, upIdx, tr: getTrack(id) }))
      .filter((x) => Boolean(x.tr));
    const ctxItems = (S.queue || [])
      .slice(curQi + 1)
      .map((id, off) => ({ id, qIdx: curQi + 1 + off, tr: getTrack(id) }))
      .filter((x) => Boolean(x.tr));
    const ctxTitle = getNormalQueueContextTitle();
    if (titleEl) titleEl.textContent = ctxTitle;

    pruneStaleNormalQueueSelections(upItems, ctxItems);
    const paused = isCurrentPaused();
    const sig = `${cur?.id || ''}|${curQi}|${ctxTitle}|${upItems.map((x) => `${x.upIdx}:${x.id}`).join(',')}|${ctxItems.map((x) => `${x.qIdx}:${x.id}`).join(',')}`;
    if (!opts.force && sig === lastNormalQueueSig && qBody.childElementCount > 0) {
      const nowEq = qBody.querySelector('.spnq-now .play-eq');
      if (nowEq) nowEq.classList.toggle('paused', paused);
      renderNormalQueueBottom();
      return;
    }
    lastNormalQueueSig = sig;
    const prevScroll = qBody.scrollTop;
    clearEl(qBody);

    if (cur) {
      qBody.appendChild(el('div', { className: 'spnq-sec-head' }, [
        el('div', { className: 'spnq-sec-title', text: 'Now playing' }),
      ]));
      const nowMeta = el('button', { type: 'button', className: 'spnq-now-meta' }, [
        el('div', { className: 'spnq-now-trow' }, [
          el('span', { className: `play-eq show ${paused ? 'paused' : ''}`.trim() }, [el('s'), el('s'), el('s')]),
          el('span', { className: 'spnq-now-title', text: cur.title || 'Unknown track' }),
        ]),
        el('span', { className: 'spnq-sub', text: cur.artist || 'Spotify' }),
      ]);
      nowMeta.addEventListener('click', () => {
        ACT.play();
        renderNormalQueue({ force: true });
      });
      const moreBtn = el('button', { type: 'button', className: 'spnq-now-more', 'aria-label': 'Track options' }, [svgIcSize('spMoreAndroid', 20)]);
      moreBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      moreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openNormalTrackSheet(cur);
      });
      qBody.appendChild(el('div', { className: 'spnq-now' }, [
        makeSpnCover(cur.title, cur.cover, cur.id),
        nowMeta,
        moreBtn,
      ]));
    }

    if (cur && (upItems.length > 0 || ctxItems.length > 0)) {
      qBody.appendChild(el('div', { className: 'spnq-sec-divider', 'aria-hidden': 'true' }));
    }

    if (upItems.length > 0) {
      const clrTopUp = el('button', { type: 'button', className: 'spnq-clear-top', text: 'Clear all' });
      clrTopUp.addEventListener('click', () => {
        ensureNormalQueueSelectionSet().clear();
        clearUpcomingQueue();
        if (SPN.npOpen) renderNormalNP();
      });
      qBody.appendChild(el('div', { className: 'spnq-sec-head' }, [
        el('div', { className: 'spnq-sec-title', text: 'Next in queue' }),
        clrTopUp,
      ]));
      const upList = el('div', { className: 'spnq-list', id: 'spnq-upnext-list' });
      upItems.forEach((item, pos) => {
        const token = `up:${item.upIdx}:${item.id}`;
        const row = buildSpnqItemRow(item.tr, token, upList, pos, () => {
          const sel = ensureNormalQueueSelectionSet();
          sel.clear();
          S.upNext = upItems.slice(pos + 1).map((x) => x.id);
          playResolvedTrackById(item.id, {
            contextUri: S.activeContextUri || null,
            clearContext: !S.activeContextUri,
            oneOff: !S.activeContextUri,
          });
          renderNormalQueue({ force: true });
        }, (fromIdx, toIdx) => {
          const next = upItems.map((x) => x.id);
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          S.upNext = next;
          ensureNormalQueueSelectionSet().clear();
          savePlaybackResumeState(true);
          renderNormalQueue({ force: true });
        });
        upList.appendChild(row);
      });
      qBody.appendChild(upList);
    }

    if (ctxItems.length > 0) {
      const fromTitle = ctxTitle && ctxTitle !== 'Queue' ? ctxTitle : 'Playlist';
      const headKids = [el('div', { className: 'spnq-sec-title', text: `Next from: ${fromTitle}` })];
      if (!upItems.length) {
        const clrTopCtx = el('button', { type: 'button', className: 'spnq-clear-top', text: 'Clear all' });
        clrTopCtx.addEventListener('click', () => {
          ensureNormalQueueSelectionSet().clear();
          clearUpcomingQueue();
          if (SPN.npOpen) renderNormalNP();
        });
        headKids.push(clrTopCtx);
      }
      qBody.appendChild(el('div', { className: 'spnq-sec-head' }, headKids));
      const ctxList = el('div', { className: 'spnq-list', id: 'spnq-context-list' });
      ctxItems.forEach((item, ctxPos) => {
        const token = `ctx:${item.qIdx}:${item.id}`;
        const row = buildSpnqItemRow(item.tr, token, ctxList, ctxPos, () => {
          ensureNormalQueueSelectionSet().clear();
          S.upNext = [];
          playIds(S.queue, item.qIdx, { contextUri: S.activeContextUri || null, preserveOrder: true });
          renderNormalQueue({ force: true });
        }, (fromIdx, toIdx) => {
          const reordered = ctxItems.map((x) => x.id);
          const [moved] = reordered.splice(fromIdx, 1);
          reordered.splice(toIdx, 0, moved);
          S.queue = [...S.queue.slice(0, curQi + 1), ...reordered];
          if ((S.shuffleMode || 'off') === 'off') S.origQueue = [...S.queue];
          ensureNormalQueueSelectionSet().clear();
          savePlaybackResumeState(true);
          renderNormalQueue({ force: true });
        });
        ctxList.appendChild(row);
      });
      qBody.appendChild(ctxList);
    }

    if (!cur && !upItems.length && !ctxItems.length) {
      qBody.appendChild(el('div', { className: 'spn-empty' }, [
        el('b', { text: 'Nothing queued yet' }),
        el('p', { text: 'Play a song or add tracks to your queue.' }),
      ]));
    } else if (cur && !upItems.length && !ctxItems.length) {
      qBody.appendChild(el('div', { style: 'padding:26px 0;text-align:center;color:var(--text-subdued);font-size:13px', text: 'No upcoming songs in queue' }));
    } else {
      const clearFoot = el('button', { type: 'button', className: 'spnq-clear-foot', text: 'Clear up next' });
      clearFoot.addEventListener('click', () => {
        ensureNormalQueueSelectionSet().clear();
        clearUpcomingQueue();
        if (SPN.npOpen) renderNormalNP();
      });
      qBody.appendChild(clearFoot);
    }

    if (prevScroll > 0) {
      try { qBody.scrollTop = prevScroll; } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
    }
    renderNormalQueueBottom();
  }

  function openNormalQueue() {
    ensureNormalShell();
    const box = document.getElementById('spn-queue');
    if (!box) return;
    ensureNormalQueueSelectionSet().clear();
    let qBody = document.getElementById('spn-queue-body');
    let qBottom = document.getElementById('spn-queue-bottom');
    if (!qBody || !qBottom || qBody.parentNode !== box) {
      clearEl(box);
      const closeBtn = el('button', { type: 'button', className: 'spnq-close-btn', 'aria-label': 'Close Queue' }, [svgIcSize('spX', 22)]);
      closeBtn.addEventListener('click', () => {
        SPN.queueOpen = false;
        ensureNormalQueueSelectionSet().clear();
        box.classList.remove('on');
      });
      const titleEl = el('div', { className: 'spnq-title', id: 'spn-queue-title', text: getNormalQueueContextTitle() });
      box.appendChild(el('div', { className: 'spnq-topbar' }, [
        closeBtn,
        titleEl,
        el('span', { style: 'width:40px;flex:none' }),
      ]));
      qBody = el('div', { className: 'spnq-body', id: 'spn-queue-body' });
      qBottom = el('div', { className: 'spnq-bottom', id: 'spn-queue-bottom' });
      box.appendChild(qBody);
      box.appendChild(qBottom);
    }
    SPN.queueOpen = true;
    lastNormalQueueSig = '';
    renderNormalQueue({ force: true });
    box.classList.add('on');
  }

  function openNormalTrackSheet(tr) {
    if (!tr) return;
    const isLiked = S.liked.has(tr.id);
    const hdr = el('div', { style: 'display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.1);margin-bottom:8px' }, [
      makeSpnCover(tr.title, tr.cover, tr.id),
      el('div', { style: 'min-width:0;flex:1' }, [
        el('div', { style: 'font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: tr.title }),
        el('div', { style: 'font-size:12.5px;color:var(--text-subdued)', text: tr.artist || 'Spotify' }),
      ]),
    ]);
    const btns = [hdr];
    const addAction = (icName, lbl, fn, danger = false) => {
      const b = el('button', { type: 'button', className: 'drawer-item', style: danger ? 'color:#ff6b81' : '' }, [
        svgIc(icName),
        el('span', { text: lbl }),
      ]);
      b.addEventListener('click', fn);
      btns.push(b);
    };
    addAction('spPlay', 'Play now', () => { closeNormalModal(); playOneOffTrack(tr); });
    addAction('spAddToQueue', 'Play next', () => { closeNormalModal(); addToUpNext(tr, { front: true }); });
    addAction(isLiked ? 'spCheckAltFill' : 'spPlusAlt', isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs', () => {
      closeNormalModal();
      SPN.savedAnimTrackId = tr.id;
      ACT.toggle_like_id({ id: tr.id });
    });
    addAction('spAddToPlaylist', 'Add to playlist', () => {
      closeNormalModal();
      const pls = getAllPlaylists();
      const rows = pls.map((p) => {
        const inPl = isTrackInPlaylist(p, tr);
        return el('button', { type: 'button', className: 'spn-lib' }, [
          makeSpnCover(p.name, p.cover, p.id),
          el('div', null, [
            el('b', { text: p.name }),
            el('span', { text: `${p.ids?.length || p.count || 0} songs${inPl ? ' · Already in playlist' : ''}` }),
          ]),
        ]);
      });
      rows.forEach((btn, i) => btn.addEventListener('click', async () => {
        const p = pls[i];
        if (!p.ids) p.ids = [];
        if (isTrackInPlaylist(p, tr)) {
          closeNormalModal();
          showDuplicatePlaylistPopup(p.name, tr);
          return;
        }
        await ensurePlaylistIdsLoadedForDupCheck(p);
        if (isTrackInPlaylist(p, tr)) {
          closeNormalModal();
          showDuplicatePlaylistPopup(p.name, tr);
          return;
        }
        await addTrackToTargetPlaylist(p, tr);
        closeNormalModal();
        if (SPN.view === 'playlist' && SPN.openPlId === p.id) renderNormalShellPlaylist();
        toast(`Added to ${p.name}`);
      }));
      openNormalModal(`Add "${tr.title}" to…`, rows.length ? rows : [el('p', { style: 'color:var(--sub)', text: 'Create a playlist first.' })]);
    });
    addAction('spQueue', 'Add to queue', () => { closeNormalModal(); addToUpNext(tr); });
    addAction('spRadio', 'Go to song radio', () => {
      closeNormalModal();
      openNormalLiveSearch(`${tr.artist || ''} ${tr.title} mix`.trim());
    });
    if (tr.source !== 'local' && tr.artist && !isInvalidArtistName(tr.artist)) {
      const leadArtist = tr.artist.split(',')[0].trim();
      addAction('spArtist', `Go to artist (${leadArtist})`, () => {
        closeNormalModal();
        openNormalArtistView(leadArtist, { uri: tr.artistUri || '', name: leadArtist });
      });
    }
    if (tr.album) {
      addAction('spAlbum', `Go to album (${tr.album})`, () => {
        closeNormalModal();
        openNormalLiveSearch(tr.album);
      });
    }
    addAction('spSongCredits', 'Song info & audio pipeline', () => { closeNormalModal(); openNormalCreditsSheet(tr); });
    const cvProbeSheet = typeof getCanvasVideoInfoForCurrent === 'function' ? getCanvasVideoInfoForCurrent({ ignoreToggle: true }) : { hasVideo: false };
    const hasSheetCanva = Boolean(cvProbeSheet && cvProbeSheet.hasVideo);
    addAction('mobileCanva', hasSheetCanva ? `Canva / Music Video (${PR.mobileCanvaEnabled !== false ? 'On' : 'Off'})` : 'Canva / Music Video (Unavailable)', () => {
      if (!hasSheetCanva) return toast('No Canva / Music Video for this song');
      PR.mobileCanvaEnabled = !(PR.mobileCanvaEnabled !== false);
      SPN.canvasMode = PR.mobileCanvaEnabled;
      savePR();
      closeNormalModal();
      renderNormalNP();
      toast(PR.mobileCanvaEnabled ? 'Canva / Music Video enabled' : 'Canva / Music Video off');
    });
    addAction('lyricsOpt', 'Lyrics options & sync', () => { closeNormalModal(); openLyricsChooserSheet(); });
    addAction('clock', `Playback speed (${S.speed || 1}x)`, () => {
      const spds = [0.75, 1, 1.25, 1.5, 2];
      const nextSpd = spds[(spds.indexOf(S.speed || 1) + 1) % spds.length];
      setActivePlaybackSpeed(nextSpd);
      closeNormalModal();
      toast(`Playback speed: ${nextSpd}x`);
    });
    addAction('spMoonOff', (S.sleep || sleepEndOfTrack || (typeof sleepEndOfQueue !== 'undefined' && sleepEndOfQueue)) ? `Sleep timer (${typeof getSleepTimerLabel === 'function' ? getSleepTimerLabel() : 'Active'})` : 'Sleep timer', () => {
      closeNormalModal();
      if (typeof openSleepTimerDropdown === 'function') openSleepTimerDropdown();
      else cycleSleepTimer();
    });
    addAction('spShareAndroid', 'Share', () => { closeNormalModal(); openNormalShareSheet(tr); });
    if (SPN.view === 'playlist' && SPN.openPlId) {
      addAction('trash', SPN.openPlId === 'liked' ? 'Remove from Liked Songs' : 'Remove from this playlist', async () => {
        closeNormalModal();
        S.open = SPN.openPlId;
        await ACT.rm_from_open({ id: tr.id });
        renderNormalShellPlaylist();
      }, true);
    }
    openNormalModal(tr.title, btns);
  }

  function renderNormalHome() {
    const box = document.getElementById('spn-home');
    if (!box) return;
    clearEl(box);

    const curT = getCurrentTrack();
    const [ambC1] = trackColors(curT || { title: 'Spotify' });
    const ambBg = el('div', { className: 'home-ambient-bg' });
    const shell = document.getElementById('spn-shell');
    if (shell) shell.style.setProperty('--dynamic-header-color', ambC1 || '#1f4e5f');
    box.appendChild(ambBg);

    const avBtn = el('button', { type: 'button', className: 'avatar-btn', 'aria-label': 'Open profile menu' }, [
      AUTH.pfpUrl ? el('img', { src: AUTH.pfpUrl, alt: 'Profile' }) : ((AUTH.displayName || AUTH.username || 'N')[0] || 'N').toUpperCase(),
    ]);
    avBtn.addEventListener('click', openNormalDrawer);

    const chipRow = el('div', { className: 'chips-scroll' }, ['All', 'Music', 'Podcasts'].map((c) => {
      const btn = el('button', { type: 'button', className: `filter-chip ${SPN.homeChip === c ? 'active' : ''}`.trim(), text: c });
      btn.addEventListener('click', () => {
        SPN.homeChip = c;
        renderNormalHome();
      });
      return btn;
    }));

    // Keep "Switch to Lucent UI" inside Settings only — no floating quick button on Home header
    const hdrEl = el('header', { className: 'home-header' }, [avBtn, chipRow]);
    box.onscroll = () => hdrEl.classList.toggle('scrolled', box.scrollTop > 20);
    box.appendChild(hdrEl);
    if (!PR.dismissedSpnWip) {
      const wipClose = el('button', {
        type: 'button',
        'aria-label': 'Dismiss notice',
        style: 'background:transparent;border:none;color:#ffe082;font-size:18px;line-height:1;padding:2px 4px;cursor:pointer;flex:none',
        text: '×',
      });
      const wipBanner = el('div', {
        style: 'margin:0 16px 12px;padding:10px 12px 10px 14px;border-radius:12px;background:rgba(255,193,7,0.14);border:1px solid rgba(255,193,7,0.34);color:#ffe082;font-size:12.5px;font-weight:600;line-height:1.35;display:flex;align-items:center;gap:10px',
      }, [
        el('span', { style: 'flex:1;min-width:0', text: 'Work in Progress — Spotify Normal UI is still being refined. Switch back to Lucent UI anytime in Settings.' }),
        wipClose,
      ]);
      wipClose.addEventListener('click', () => {
        PR.dismissedSpnWip = true;
        savePR();
        wipBanner.remove();
      });
      box.appendChild(wipBanner);
    }

    // 2x4 Shortcuts Grid (Pinned Liked Songs + Top 7 Synced Playlists with 3-bar active equalizer)
    const pls = getAllPlaylists();
    const quickItems = [{ id: 'liked', name: 'Liked Songs', isLiked: true, uri: AUTH.username ? `spotify:user:${AUTH.username}:collection` : 'spotify:collection' }, ...pls.slice(0, 7)];
    const grid2 = el('div', { className: 'shortcuts-grid' });
    for (const item of quickItems) {
      const isPlayingThis = Boolean(S.activeContextUri && item.uri && S.activeContextUri === item.uri);
      const artNode = item.isLiked
        ? el('div', { className: 'shortcut-art', style: 'background:linear-gradient(135deg,#450af5,#c4efd9);color:#fff' }, [svgIc('spHeartActive')])
        : el('div', { className: 'shortcut-art spn-c', style: `--g:${spnGrad(item.name)}` }, item.cover ? [el('img', { src: item.cover, alt: item.name, style: 'width:100%;height:100%;object-fit:cover' })] : [item.name[0]?.toUpperCase() || '♪']);
      const card = el('button', { type: 'button', className: 'shortcut-card', 'data-open-pl': item.id }, [
        artNode,
        el('div', { className: 'shortcut-title', text: item.name }),
        el('div', { className: 'shortcut-accessory' }, [
          el('span', { className: `play-eq ${isPlayingThis ? 'show' : ''} ${isPlayingThis && isCurrentPaused() ? 'paused' : ''}`.trim() }, [el('s'), el('s'), el('s')]),
        ]),
      ]);
      card.addEventListener('click', () => openNormalLibraryOverlay(item.id));
      grid2.appendChild(card);
    }
    box.appendChild(grid2);

    const recentIds = S.spRecent.length ? S.spRecent : S.tracks.slice(0, 12).map((t) => t.id);
    const recTracks = recentIds.map((id) => getTrack(id)).filter(Boolean);
    const homeTracks = recTracks.length ? recTracks : S.tracks.slice(0, 12);

    // Picked for you Spotlight Card (Music & All filters)
    if (SPN.homeChip !== 'Podcasts' && (homeTracks.length || pls.length)) {
      const spotPl = pls[0] || null;
      const spotTr = (spotPl?.ids?.[0] ? getTrack(spotPl.ids[0]) : null) || homeTracks[0] || null;
      const spotTitle = spotPl?.name || spotTr?.album || spotTr?.title || 'Daily Mix';
      const spotSub = spotPl ? `Playlist · ${spotPl.owner || 'Spotify'}` : `Track · ${spotTr?.artist || 'Spotify'}`;
      const spotCov = spotPl?.cover || spotTr?.cover || '';
      const spotUri = spotPl?.uri || spotTr?.uri || '';
      const isSpotPlaying = Boolean(spotUri && (S.activeContextUri === spotUri || curT?.id === spotTr?.id) && !isCurrentPaused());
      const spotPlayBtn = el('button', { type: 'button', className: 'ep-play-pill', 'aria-label': isSpotPlaying ? 'Pause' : 'Play' }, [svgIcSize(isSpotPlaying ? 'spPause' : 'spPlay', 16)]);
      spotPlayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isSpotPlaying) togglePlayPause('pause');
        else if (spotPl && spotPl.ids?.length) playIds(spotPl.ids, 0, { contextUri: spotPl.uri || null });
        else if (spotTr) playOneOffTrack(spotTr);
        else if (spotPl) openNormalLibraryOverlay(spotPl.id);
      });
      const pickedCard = el('div', { className: 'picked-card', role: 'button', tabindex: '0' }, [
        el('div', { className: 'picked-art' }, [makeSpnCover(spotTitle, spotCov, spotPl?.id || spotTr?.id)]),
        el('div', { className: 'picked-meta' }, [
          el('div', null, [
            el('div', { style: 'font-size:11px;color:var(--text-subdued);margin-bottom:3px', text: spotSub }),
            el('div', { style: 'font-size:16px;font-weight:700;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: spotTitle }),
            el('div', { style: 'font-size:12px;color:var(--text-subdued)', text: spotTr?.artist ? `Because you listen to ${spotTr.artist.split(',')[0]}` : 'Picked from your library' }),
          ]),
          el('div', { className: 'picked-actions' }, [
            spotTr ? spnSaveBtn(spotTr.id) : el('span'),
            spotPlayBtn,
          ]),
        ]),
      ]);
      pickedCard.addEventListener('click', () => {
        if (spotPl) openNormalLibraryOverlay(spotPl.id);
        else if (spotTr) playOneOffTrack(spotTr);
      });
      box.appendChild(el('div', { className: 'section-header', style: 'padding-bottom:8px;position:relative;z-index:2' }, [el('h2', { className: 'section-title', style: 'font-size:19px', text: 'Picked for you' })]));
      box.appendChild(pickedCard);
    }

    if (SPN.homeChip === 'Podcasts') {
      const epPlayBtn = el('button', { type: 'button', className: 'ep-play-pill', 'aria-label': 'Play episode' }, [svgIcSize('spPlay', 16)]);
      epPlayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (homeTracks[0]) playOneOffTrack(homeTracks[0]);
      });
      box.appendChild(el('div', { className: 'episode-feature-card' }, [
        el('div', { className: 'ep-top' }, [
          el('div', { className: 'ep-art', style: 'background:linear-gradient(135deg,#006450,#1ed760);display:grid;place-items:center;color:#fff' }, [svgIc('spBookmark')]),
          el('div', null, [
            el('div', { className: 'ep-meta-tag', text: 'YOUR EPISODES · PODCASTS & SHOWS' }),
            el('div', { className: 'ep-title', text: 'Saved Episodes & Shows' }),
            el('div', { className: 'ep-show', text: AUTH.displayName || 'Spotify Podcasts' }),
          ]),
        ]),
        el('div', { className: 'ep-desc', text: 'Listen to your saved podcast episodes, tech talks, and audio stories synced with your Spotify account.' }),
        el('div', { className: 'ep-actions' }, [
          el('span', { style: 'font-size:12px;color:var(--text-subdued);font-weight:700', text: `${pls.filter((p) => /pod|show|talk/i.test(p.name || '')).length} shows` }),
          epPlayBtn,
        ]),
      ]));
    }

    const mkCarouselSection = (title, items, opts = {}) => {
      if (!items || !items.length) return;
      const head = el('div', { className: 'section-header' }, [
        el('div', null, [
          ...(opts.subtitle ? [el('span', { className: 'section-subtitle', text: opts.subtitle })] : []),
          el('h2', { className: 'section-title', text: title }),
        ]),
      ]);
      const row = el('div', { className: 'carousel-row', style: 'margin-bottom:24px' });
      for (const it of items.slice(0, 12)) {
        const cardTitle = it.title || it.name || 'Mix';
        const isArt = Boolean(opts.artist || it.isArtist);
        const card = el('button', { type: 'button', className: `media-card ${isArt ? 'artist' : ''} ${opts.compact ? 'compact' : ''}`.trim() }, [
          el('div', { className: `media-card-art-wrap ${isArt ? 'circle' : ''}`.trim() }, [makeSpnCover(cardTitle, it.cover || '', it.id || cardTitle)]),
          el('div', { className: 'media-card-title', text: cardTitle }),
          ...(opts.compact ? [] : [el('div', { className: 'media-card-sub', text: isArt ? 'Artist' : (it.subtitle || it.sub || it.artist || 'Spotify') })]),
        ]);
        card.querySelector('.spn-c').style.width = '100%';
        card.querySelector('.spn-c').style.height = '100%';
        card.addEventListener('click', () => {
          if (isArt) openNormalArtistView(cardTitle, { uri: it.uri || '', name: cardTitle, image: it.cover || '' });
          else if (it.isPl || (it.uri && it.uri.includes(':playlist:'))) openNormalLibraryOverlay(it.id);
          else if (it.id && getTrack(it.id)) playOneOffTrack(getTrack(it.id));
          else if (it.uri) playOneOffTrack({ id: it.id || ('sp_' + hue(cardTitle)), uri: it.uri, title: cardTitle, cover: it.cover || '', artist: it.artist || 'Spotify' });
          else openNormalLiveSearch(cardTitle);
        });
        row.appendChild(card);
      }
      box.appendChild(el('div', { className: 'section-block' }, [head, row]));
    };

    if (SPN.homeChip !== 'Podcasts') {
      mkCarouselSection('Jump back in', homeTracks);

      const userFirst = (AUTH.displayName || 'You').split(' ')[0];
      const madeForItems = [
        ...S.spHomeShelves.flatMap((sh) => sh.items || []),
        ...pls.slice(0, 6).map((p) => ({ id: p.id, name: p.name, subtitle: `${p.ids?.length || p.count || 0} songs · Playlist`, cover: p.cover, isPl: true, uri: p.uri })),
      ];
      mkCarouselSection(`Made For ${userFirst}`, madeForItems, { subtitle: 'Pick up where you left off' });

      const topArtMap = new Map();
      for (const tr of S.tracks) {
        const aName = String(tr.artist || '').split(',')[0].trim();
        if (isInvalidArtistName(aName)) continue;
        const k = aName.toLowerCase();
        if (!topArtMap.has(k)) topArtMap.set(k, { id: 'art_' + hue(aName), name: aName, uri: tr.artistUri || '', cover: tr.cover || '', isArtist: true });
        if (topArtMap.size >= 10) break;
      }
      if (topArtMap.size) {
        const radioItems = Array.from(topArtMap.values()).slice(0, 6).map((a) => ({
          id: 'rad_' + hue(a.name),
          title: `${a.name} Radio`,
          subtitle: `With ${a.name} & similar artists`,
          cover: a.cover,
        }));
        mkCarouselSection('Popular radio', radioItems);
        mkCarouselSection('Your favorite artists', Array.from(topArtMap.values()), { artist: true });
      }
    }

    const recentCompact = [
      ...pls.slice(0, 4).map((p) => ({ id: p.id, name: p.name, cover: p.cover, isPl: true, uri: p.uri })),
      ...homeTracks.slice(0, 6),
    ];
    mkCarouselSection('Recently played', recentCompact, { compact: true });
  }

  function renderNormalLiveSearchOverlay() {
    const overlay = document.getElementById('spn-live-search');
    if (!overlay) return;
    clearEl(overlay);

    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => {
      SPN.liveSearchOpen = false;
      overlay.classList.remove('on');
    });
    const inp = el('input', {
      type: 'text',
      className: 'modern-search-input',
      id: 'spn-search-inp',
      placeholder: 'What do you want to listen to?',
      value: SPN.searchQ || '',
      autocomplete: 'off',
    });
    const clrBtn = el('button', {
      type: 'button',
      className: 'icon-btn',
      style: `width:28px;height:28px;display:${SPN.searchQ ? 'inline-flex' : 'none'}`,
      'aria-label': 'Clear search',
    }, [svgIc('spX')]);

    overlay.appendChild(el('div', { className: 'modern-search-bar' }, [
      backBtn,
      el('div', { className: 'modern-search-input-box' }, [inp, clrBtn]),
    ]));
    const resultsArea = el('div', { className: 'live-search-results', id: 'spn-search-results' });
    overlay.appendChild(resultsArea);

    let spnSearching = false;
    const drawResults = () => {
      clearEl(resultsArea);
      clrBtn.style.display = SPN.searchQ ? 'inline-flex' : 'none';
      const q = (SPN.searchQ || '').trim();
      if (!q) {
        renderSearchHistorySection(resultsArea, {
          isNorm: true,
          onPickQuery: (picked) => {
            SPN.searchQ = picked;
            inp.value = picked;
            addSearchHistory(picked);
            runLiveSearch(picked);
          },
          onChanged: drawResults,
        });
        if (!getSearchHistory().length) {
          resultsArea.appendChild(el('div', { className: 'spn-empty' }, [
            el('b', { text: 'Play what you love' }),
            el('p', { text: 'Search for artists, songs, podcasts, and more.' }),
          ]));
        }
        return;
      }

      renderSearchFilterBar(resultsArea, SPN.searchType || 'all', (t) => {
        SPN.searchType = t;
        drawResults();
      }, true);
      renderRichSearchSections(resultsArea, {
        q,
        activeType: SPN.searchType || 'all',
        catalog: SPN.searchCatalog,
        localTracks: S.tracks,
        searching: spnSearching,
        isNorm: true,
      });
    };

    const runLiveSearch = (qStr) => {
      clearTimeout(spnSearchDebounce);
      const qTrim = qStr.trim();
      if (qTrim.length >= 2) {
        spnSearching = true;
        drawResults();
        spnSearchDebounce = setTimeout(async () => {
          const cat = await searchSpotifyCatalog(qTrim);
          spnSearching = false;
          SPN.searchCatalog = cat;
          SPN.searchHits = cat.tracks || [];
          drawResults();
        }, 200);
      } else {
        spnSearching = false;
        SPN.searchHits = [];
        SPN.searchCatalog = { tracks: [], artists: [], albums: [], playlists: [] };
        drawResults();
      }
    };

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && inp.value.trim().length >= 2) {
        addSearchHistory(inp.value.trim());
        runLiveSearch(inp.value);
      }
    });
    clrBtn.addEventListener('click', () => {
      SPN.searchQ = '';
      SPN.searchHits = [];
      SPN.searchCatalog = { tracks: [], artists: [], albums: [], playlists: [] };
      inp.value = '';
      drawResults();
      inp.focus();
    });
    inp.addEventListener('input', () => {
      SPN.searchQ = inp.value || '';
      runLiveSearch(SPN.searchQ);
    });
    drawResults();
  }

  function openNormalLiveSearch(prefill = '') {
    ensureNormalShell();
    if (prefill) SPN.searchQ = prefill;
    SPN.liveSearchOpen = true;
    renderNormalLiveSearchOverlay();
    const overlay = document.getElementById('spn-live-search');
    if (overlay) overlay.classList.add('on');
    setTimeout(() => document.getElementById('spn-search-inp')?.focus(), 90);
    if (prefill && prefill.trim().length >= 2) {
      addSearchHistory(prefill.trim());
      searchSpotifyCatalog(prefill.trim()).then((cat) => {
        SPN.searchCatalog = cat;
        SPN.searchHits = cat.tracks || [];
        renderNormalLiveSearchOverlay();
      });
    }
  }

  function renderNormalSearch() {
    const box = document.getElementById('spn-search');
    if (!box) return;
    clearEl(box);

    const avBtn = el('button', { type: 'button', className: 'avatar-btn', 'aria-label': 'Open profile menu' }, [
      AUTH.pfpUrl ? el('img', { src: AUTH.pfpUrl, alt: 'Profile' }) : ((AUTH.displayName || AUTH.username || 'N')[0] || 'N').toUpperCase(),
    ]);
    avBtn.addEventListener('click', openNormalDrawer);

    const camBtn = el('button', { type: 'button', className: 'icon-btn', id: 'spn-open-scanner', 'aria-label': 'Scan Spotify Code' }, [svgIc('spCamera')]);
    camBtn.addEventListener('click', () => openNormalScannerSheet());

    box.appendChild(el('div', { className: 'search-top-header' }, [
      el('div', { className: 'search-top-left' }, [avBtn, el('h1', { className: 'page-title-xl', text: 'Search' })]),
      camBtn,
    ]));

    const triggerBtn = el('button', { type: 'button', className: 'search-pill-trigger', id: 'spn-open-live-search' }, [
      svgIc('spSearch'),
      el('span', { text: 'What do you want to listen to?' }),
    ]);
    triggerBtn.addEventListener('click', () => openNormalLiveSearch());
    box.appendChild(el('div', { className: 'search-pill-wrap' }, [triggerBtn]));

    box.appendChild(el('div', { className: 'section-header', style: 'padding-top:4px' }, [
      el('h2', { className: 'section-title', style: 'font-size:16px', text: 'Explore your genres' }),
    ]));
    const exploreClips = [
      ['#pakindie', 'Pakistani Indie', '#0f766e', '#090d16'],
      ['#synthwave', 'Synthwave', '#701a75', '#1e3a8a'],
      ['#latenight', 'Late Night', '#6b21a8', '#be185d'],
    ];
    const clipsGrid = el('div', { className: 'explore-clips-grid' }, exploreClips.map(([tag, queryStr, c1, c2]) => {
      const card = el('button', {
        type: 'button',
        className: 'clip-card',
        style: `background:linear-gradient(155deg,${c1},${c2})`,
      }, [
        el('div', { style: 'position:relative;z-index:2;margin-bottom:auto;display:flex;justify-content:flex-end' }, [
          el('span', { style: 'background:rgba(0,0,0,0.45);padding:3px 7px;border-radius:999px;font-size:10px;font-weight:700', text: 'Preview' }),
        ]),
        el('div', { className: 'clip-card-tag', text: tag }),
      ]);
      card.addEventListener('click', () => openNormalLiveSearch(queryStr));
      return card;
    }));
    box.appendChild(clipsGrid);

    box.appendChild(el('div', { className: 'section-header', style: 'padding-top:2px' }, [
      el('h2', { className: 'section-title', style: 'font-size:16px', text: 'Browse all' }),
    ]));

    const genres = [
      ['Music', '#dc148c'],
      ['Podcasts', '#006450'],
      ['Made For You', '#1e3264'],
      ['Pakistani & Sufi', '#0d9488'],
      ['New Releases', '#e8115b'],
      ['Pop', '#148a08'],
      ['Hindi Hits', '#e1118c'],
      ['Punjabi', '#b02897'],
      ['Hip-Hop', '#bc5900'],
      ['Indie', '#e91429'],
      ['Chill', '#477d95'],
      ['Workout', '#777777'],
    ];
    const grid = el('div', { className: 'browse-grid' });
    for (const [gName, gColor] of genres) {
      const card = el('button', { type: 'button', className: 'genre-card', style: `background:${gColor}` }, [
        el('div', { className: 'genre-card-title', text: gName }),
        el('div', { className: 'genre-card-art' }),
      ]);
      card.addEventListener('click', () => openNormalLiveSearch(gName));
      grid.appendChild(card);
    }
    box.appendChild(grid);
  }

  let showSpnLibSearch = false;
  function renderNormalLibrary() {
    const box = document.getElementById('spn-library');
    if (!box) return;
    clearEl(box);

    const avBtn = el('button', { type: 'button', className: 'avatar-btn', 'aria-label': 'Open profile menu' }, [
      AUTH.pfpUrl ? el('img', { src: AUTH.pfpUrl, alt: 'Profile' }) : ((AUTH.displayName || AUTH.username || 'N')[0] || 'N').toUpperCase(),
    ]);
    avBtn.addEventListener('click', openNormalDrawer);

    const findBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Search Your Library' }, [svgIc('spSearch')]);
    findBtn.addEventListener('click', () => {
      showSpnLibSearch = !showSpnLibSearch;
      if (!showSpnLibSearch) SPN.libFilter = '';
      renderNormalLibrary();
    });
    const createBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Create playlist' }, [svgIc('spPlus')]);
    createBtn.addEventListener('click', () => toggleNormalCreateSheet(true));

    const libChipsList = ['Playlists', 'Podcasts', 'Albums', 'Artists'];
    const chipItems = [];
    if (SPN.libChip && SPN.libChip !== 'All') {
      const clrChip = el('button', { type: 'button', className: 'chip-close-btn', 'aria-label': 'Clear filter' }, [svgIcSize('spX', 16)]);
      clrChip.addEventListener('click', () => { SPN.libChip = 'All'; renderNormalLibrary(); });
      chipItems.push(clrChip);
    }
    for (const c of libChipsList) {
      const ch = el('button', { type: 'button', className: `filter-chip ${SPN.libChip === c ? 'active' : ''}`.trim(), text: c });
      ch.addEventListener('click', () => {
        SPN.libChip = SPN.libChip === c ? 'All' : c;
        renderNormalLibrary();
      });
      chipItems.push(ch);
    }
    const chipRow = el('div', { className: 'chips-scroll', style: 'padding:0 16px' }, chipItems);

    const searchInputBox = el('div', { className: 'modern-search-input-box' });
    const fInp = el('input', { type: 'text', className: 'modern-search-input', placeholder: 'Search Your Library', value: SPN.libFilter || '' });
    fInp.addEventListener('input', () => { SPN.libFilter = fInp.value || ''; renderNormalLibrary(); });
    const closeLibBtn = el('button', { type: 'button', className: 'icon-btn', style: 'width:26px;height:26px', 'aria-label': 'Close library search' }, [svgIcSize('spX', 16)]);
    closeLibBtn.addEventListener('click', () => { showSpnLibSearch = false; SPN.libFilter = ''; renderNormalLibrary(); });
    searchInputBox.appendChild(svgIcSize('spSearch', 16));
    searchInputBox.appendChild(fInp);
    searchInputBox.appendChild(closeLibBtn);

    const stickyHdr = el('div', { className: 'library-sticky-header' }, [
      el('div', { className: 'library-top-row' }, [
        el('div', { className: 'library-top-left' }, [avBtn, el('h1', { className: 'page-title-xl', text: 'Your Library' })]),
        el('div', { className: 'library-top-actions' }, [findBtn, createBtn]),
      ]),
      el('div', { className: `lib-inline-search ${showSpnLibSearch ? 'open' : ''}`.trim() }, [searchInputBox]),
      chipRow,
    ]);
    box.appendChild(stickyHdr);
    if (showSpnLibSearch && document.activeElement !== fInp) setTimeout(() => fInp.focus(), 40);

    const sortBtn = el('button', { type: 'button', className: 'sort-trigger' }, [
      svgIcSize('spSortBy', 16),
      el('span', { text: SPN.libSort || 'Recents' }),
    ]);
    sortBtn.addEventListener('click', () => {
      const opts = ['Recents', 'Recently Added', 'Alphabetical', 'Creator'];
      openNormalModal('Sort by', opts.map((o) => {
        const b = el('button', {
          type: 'button',
          className: 'drawer-item',
          style: `justify-content:space-between;color:${SPN.libSort === o ? 'var(--green)' : 'inherit'};font-weight:${SPN.libSort === o ? '700' : '400'}`,
        }, [el('span', { text: o }), ...(SPN.libSort === o ? [svgIc('spCheckAltFill')] : [])]);
        b.addEventListener('click', () => { SPN.libSort = o; closeNormalModal(); renderNormalLibrary(); });
        return b;
      }));
    });
    const viewBtn = el('button', { type: 'button', className: 'icon-btn subdued', 'aria-label': 'Toggle view mode' }, [svgIcSize(SPN.libGrid ? 'spListView' : 'spGridView', 18)]);
    viewBtn.addEventListener('click', () => { SPN.libGrid = !SPN.libGrid; renderNormalLibrary(); });
    box.appendChild(el('div', { className: 'library-sort-row' }, [sortBtn, viewBtn]));

    const listEl = el('div', { className: `library-list ${SPN.libGrid ? 'grid-mode' : ''}`.trim() });
    const fLow = (SPN.libFilter || '').trim().toLowerCase();

    if (SPN.libChip === 'All' || SPN.libChip === 'Playlists') {
      const likedMatch = !fLow || 'liked songs'.includes(fLow);
      if (likedMatch) {
        const pinIc = svgIc('spPinActive');
        pinIc.style.width = '13px';
        pinIc.style.height = '13px';
        pinIc.style.color = 'var(--green)';
        const likedRow = el('button', { type: 'button', className: 'spn-lib', 'data-open-pl': 'liked' }, [
          el('div', { className: 'spn-c', style: 'background:linear-gradient(135deg,#450af5,#c4efd9);color:#fff' }, [svgIc('spHeartActive')]),
          el('div', null, [
            el('b', { text: 'Liked Songs' }),
            el('span', null, [pinIc, `Playlist · ${S.spLikedCount || getLikedTrackIds().length} songs`]),
          ]),
        ]);
        likedRow.addEventListener('click', () => openNormalLibraryOverlay('liked'));
        listEl.appendChild(likedRow);
      }

      const locPl = getLocalSongsPlaylist();
      if (!fLow || 'local songs'.includes(fLow)) {
        const locRow = el('button', { type: 'button', className: 'spn-lib', 'data-open-pl': 'local_songs' }, [
          el('div', { className: 'spn-c', style: 'background:linear-gradient(135deg,#0f4c3a,#1ed760);color:#fff' }, [svgIc('spMusic')]),
          el('div', null, [
            el('b', { text: 'Local Songs' }),
            el('span', { text: `Device Playlist · ${locPl.ids.length} song${locPl.ids.length === 1 ? '' : 's'}` }),
          ]),
        ]);
        locRow.addEventListener('click', () => openNormalLibraryOverlay('local_songs'));
        listEl.appendChild(locRow);
      }

      if ((SPN.libChip === 'All' || SPN.libChip === 'Podcasts') && (!fLow || 'your episodes'.includes(fLow))) {
        const epRow = el('button', { type: 'button', className: 'spn-lib' }, [
          el('div', { className: 'spn-c', style: 'background:#006450;color:#1ed760' }, [svgIc('spBookmark')]),
          el('div', null, [
            el('b', { text: 'Your Episodes' }),
            el('span', { text: 'Saved & downloaded episodes' }),
          ]),
        ]);
        epRow.addEventListener('click', () => openNormalLiveSearch('podcast'));
        listEl.appendChild(epRow);
      }

      let pls = [...getAllPlaylists()];
      if (fLow) pls = pls.filter((p) => (p.name || '').toLowerCase().includes(fLow) || (p.owner || '').toLowerCase().includes(fLow));
      if (SPN.libSort === 'Alphabetical') pls.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      else if (SPN.libSort === 'Creator') pls.sort((a, b) => (a.owner || '').localeCompare(b.owner || ''));

      for (const pl of pls) {
        const cnt = pl.ids?.length || pl.count || 0;
        const durSec = Number(pl.totalDur || 0) || computePlaylistStats(pl.ids || [], pl.count).totalSec;
        const durTxt = durSec > 0 ? fmtPlaylistDuration(durSec) : '';
        const row = el('button', { type: 'button', className: 'spn-lib', 'data-open-pl': pl.id }, [
          makeSpnCover(pl.name, pl.cover, pl.id),
          el('div', null, [
            el('b', { text: pl.name }),
            el('span', { text: `Playlist · ${pl.owner || 'You'} · ${cnt} songs${durTxt ? ` · ${durTxt}` : ''}` }),
          ]),
        ]);
        row.addEventListener('click', () => openNormalLibraryOverlay(pl.id));
        listEl.appendChild(row);
      }
    }

    if (SPN.libChip === 'Albums') {
      const albMap = new Map();
      for (const t of S.tracks) {
        if (!t.album) continue;
        const k = t.album.toLowerCase();
        if (!albMap.has(k)) albMap.set(k, { name: t.album, artist: t.artist || 'Spotify', cover: t.cover || '' });
      }
      const albums = Array.from(albMap.values()).filter((a) => !fLow || `${a.name} ${a.artist}`.toLowerCase().includes(fLow));
      for (const al of albums.slice(0, 30)) {
        const row = el('button', { type: 'button', className: 'spn-lib' }, [
          makeSpnCover(al.name, al.cover, al.name),
          el('div', null, [el('b', { text: al.name }), el('span', { text: `Album · ${al.artist}` })]),
        ]);
        row.addEventListener('click', () => openNormalLiveSearch(al.name));
        listEl.appendChild(row);
      }
    }

    if (SPN.libChip === 'Artists' || SPN.libChip === 'All') {
      const followed = Array.isArray(PR.followedArtists) ? PR.followedArtists : [];
      for (const fName of followed) {
        const cap = fName.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        if (fLow && !cap.toLowerCase().includes(fLow)) continue;
        const cachedArt = artistInfoCache.get(normalizeArtistKey(cap) || cap.toLowerCase());
        const trHit = S.tracks.find((x) => trackMatchesArtistName(x, cap));
        const initImg = (cachedArt && !cachedArt.unverified && cachedArt.image) || trHit?.cover || '';
        const covNode = makeSpnCover(cap, initImg, cap);
        const row = el('button', { type: 'button', className: 'spn-lib is-artist' }, [
          covNode,
          el('div', null, [el('b', { text: cap }), el('span', { text: 'Artist' })]),
        ]);
        row.addEventListener('click', () => openNormalArtistView(cap));
        listEl.appendChild(row);
        if ((!cachedArt || !cachedArt.image) && typeof fetchArtistDetails === 'function') {
          fetchArtistDetails({ title: cap, artist: cap, artistUri: cachedArt?.uri || trHit?.artistUri || '', cover: initImg }).then((info) => {
            if (info?.image && covNode.parentNode) {
              clearEl(covNode);
              const imgEl = el('img', { src: info.image, alt: cap, referrerpolicy: 'no-referrer' });
              covNode.appendChild(imgEl);
            }
          }).catch(() => { });
        }
      }
      if (SPN.libChip === 'Artists' && !followed.length) {
        listEl.appendChild(el('div', { className: 'spn-empty' }, [el('b', { text: 'No followed artists yet' }), el('p', { text: 'Tap Follow on any artist page to add them here.' })]));
      }
    }

    if (!fLow && SPN.libChip === 'All') {
      const addArtRow = el('button', { type: 'button', className: 'spn-lib' }, [
        el('div', { className: 'lib-add-tile', style: 'border-radius:50%' }, [svgIc('spPlus')]),
        el('div', null, [el('b', { text: 'Add artists' })]),
      ]);
      addArtRow.addEventListener('click', () => openNormalLiveSearch(''));
      const addPodRow = el('button', { type: 'button', className: 'spn-lib' }, [
        el('div', { className: 'lib-add-tile', style: 'border-radius:6px' }, [svgIc('spPlus')]),
        el('div', null, [el('b', { text: 'Add podcasts' })]),
      ]);
      addPodRow.addEventListener('click', () => openNormalLiveSearch('podcast'));
      listEl.appendChild(addArtRow);
      listEl.appendChild(addPodRow);
    }

    box.appendChild(listEl);
  }

  function openNormalAddSongsToPlaylist(openPlId) {
    const isLiked = openPlId === 'liked';
    const pl = isLiked ? null : findPlaylist(openPlId);
    if (!isLiked && !pl) return;
    const inp = el('input', { type: 'text', className: 'spn-fld', placeholder: 'Search songs to add…' });
    const listBox = el('div', { style: 'max-height:300px;overflow-y:auto' });
    const fill = (items) => {
      clearEl(listBox);
      const existing = new Set((isLiked ? getLikedTrackIds() : (pl.ids || [])).map(normalizeTrackIdForCompare));
      if (!items.length) {
        listBox.appendChild(el('p', { className: 'spn-sub', text: 'No matching tracks.' }));
        return;
      }
      for (const tr of items.slice(0, 25)) {
        const normTrId = normalizeTrackIdForCompare(tr);
        const added = Boolean(normTrId && existing.has(normTrId));
        const r = el('button', { type: 'button', className: 'spn-lib' }, [
          makeSpnCover(tr.title, tr.cover, tr.id),
          el('div', null, [el('b', { text: tr.title }), el('span', { text: tr.artist || 'Spotify' })]),
          el('span', { className: 'spn-pill-btn', style: added ? 'background:#1ed760;color:#000' : '', text: added ? 'Added' : '+ Add' }),
        ]);
        r.addEventListener('click', async () => {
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
          if (normTrId) existing.add(normTrId);
          fill(items);
          if (SPN.view === 'playlist') renderNormalShellPlaylist();
          toast(`Added "${tr.title}"`);
        });
        listBox.appendChild(r);
      }
    };
    let deb = null;
    inp.addEventListener('input', () => {
      const q = inp.value.trim();
      const loc = S.tracks.filter((x) => !q || `${x.title} ${x.artist}`.toLowerCase().includes(q.toLowerCase()));
      fill(loc);
      clearTimeout(deb);
      if (q.length >= 2) {
        deb = setTimeout(async () => {
          const hits = await searchSpotifyTracks(q);
          const merged = [...loc];
          for (const h of hits) if (!merged.some((m) => m.id === h.id)) merged.push(h);
          fill(merged);
        }, 220);
      }
    });
    fill(S.tracks);
    openNormalModal(`Add to ${isLiked ? 'Liked Songs' : pl.name}`, [inp, listBox]);
    setTimeout(() => inp.focus(), 140);
  }

  function openNormalCreatePlaylistModal(isCollab = false) {
    toggleNormalCreateSheet(false);
    const inp = el('input', {
      type: 'text',
      className: 'spn-fld',
      id: 'spn-pname',
      placeholder: isCollab ? `Collab Mix #${getAllPlaylists().length + 1}` : `My playlist #${getAllPlaylists().length + 1}`,
    });
    const submit = el('button', { type: 'button', className: 'spn-go', text: isCollab ? 'Create Collaborative Playlist' : 'Create playlist' });
    submit.addEventListener('click', async () => {
      const name = (inp.value || '').trim() || (isCollab ? `Collab Mix #${getAllPlaylists().length + 1}` : `My playlist #${getAllPlaylists().length + 1}`);
      closeNormalModal();
      const created = await createSpotifyPlaylist(name);
      if (created) {
        S.spPl.unshift(created);
        openNormalLibraryOverlay(created.id);
      } else {
        const loc = { id: 'loc_' + Date.now(), name, owner: isCollab ? `${AUTH.displayName || 'You'} · Collab` : 'You', ids: [], isLocal: true };
        S.localPl.unshift(loc);
        saveLocalMeta();
        openNormalLibraryOverlay(loc.id);
      }
      toast(`Created "${name}"`);
    });
    openNormalModal(isCollab ? 'Name your Collaborative Playlist' : 'Give your playlist a name', [inp, submit]);
    setTimeout(() => inp.focus(), 140);
  }

  function openNormalEditPlaylist(pl) {
    ensureNormalShell();
    const box = document.getElementById('spn-edit');
    if (!box || !pl) return;
    clearEl(box);

    const origIds = [...(pl.ids || [])];
    let draftImgData = '';
    const draftIds = [...origIds];

    const cancelBtn = el('button', { type: 'button', className: 'spn-pill-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => openNormalLibraryOverlay(pl.id));
    const saveBtn = el('button', { type: 'button', className: 'spn-green-btn', style: 'padding:7px 14px', text: 'Save' });

    box.appendChild(el('div', { className: 'spn-edit-head' }, [
      cancelBtn,
      el('b', { style: 'font-size:16px', text: 'Edit Playlist' }),
      saveBtn,
    ]));

    const rawTracks = draftIds.map((id) => getTrack(id)).filter(Boolean);
    const previewCoverWrap = makePlaylistCollageEl(pl, rawTracks, 'spn-cover');
    previewCoverWrap.style.width = '156px';
    box.appendChild(previewCoverWrap);

    const imgFileInp = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    imgFileInp.addEventListener('change', () => {
      const f = imgFileInp.files && imgFileInp.files[0];
      if (!f || typeof FileReader === 'undefined') return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        if (!res) return;
        draftImgData = res;
        clearEl(previewCoverWrap);
        previewCoverWrap.appendChild(el('img', { src: res, alt: 'Cover' }));
      };
      reader.readAsDataURL(f);
    });
    const changeImgBtn = el('button', { type: 'button', className: 'spn-pill-btn', style: 'display:block;margin:0 auto 12px', text: 'Change Image' });
    changeImgBtn.addEventListener('click', () => imgFileInp.click());
    box.appendChild(imgFileInp);
    box.appendChild(changeImgBtn);

    const titleInp = el('input', { type: 'text', className: 'spn-edit-inp', value: pl.name || '', placeholder: 'Playlist name' });
    const descInp = el('input', { type: 'text', className: 'spn-fld', value: pl.description || '', placeholder: 'Write a description…' });
    box.appendChild(titleInp);
    box.appendChild(descInp);

    const trackListBox = el('div');
    const drawDraft = () => {
      renderPlaylistReorderContainer(trackListBox, draftIds, {
        isNorm: true,
        onRemove: (rmIdx, tr) => {
          const [removedId] = draftIds.splice(rmIdx, 1);
          drawDraft();
          toast(`Removed "${tr.title}"`, {
            actionLabel: 'Undo',
            onAction: () => {
              if (removedId && !draftIds.includes(removedId)) {
                draftIds.splice(Math.min(rmIdx, draftIds.length), 0, removedId);
                drawDraft();
                toast('Song restored');
              }
            },
          });
        },
      });
    };
    drawDraft();
    box.appendChild(trackListBox);

    saveBtn.addEventListener('click', async () => {
      const removedUris = origIds.filter((id) => !draftIds.includes(id)).map((id) => getTrack(id)?.uri).filter(Boolean);
      pl.ids = draftIds;
      await updateSpotifyPlaylistDetails(pl, {
        name: titleInp.value,
        description: descInp.value,
        customImageDataUrl: draftImgData || undefined,
      });
      if (pl.isSpotify && removedUris.length) await mutateSpotifyPlaylistTracks(pl.id, 'REM', removedUris);
      await applyPlaylistReorderDiff(pl, origIds, draftIds);
      toast('Playlist updated');
      openNormalLibraryOverlay(pl.id);
    });
    spnShow('edit', 'library');
  }

  let showSpnPlSearch = false;
  function renderNormalShellPlaylist() {
    const box = document.getElementById('spn-playlist');
    if (!box) return;
    clearEl(box);

    const openPlId = SPN.openPlId || 'liked';
    const isLiked = openPlId === 'liked';
    const pl = isLiked ? null : findPlaylist(openPlId);
    const rawIds = isLiked ? getLikedTrackIds() : (pl?.ids || []);
    const ctxUri = isLiked ? (AUTH.username ? `spotify:user:${AUTH.username}:collection` : 'spotify:collection') : (pl?.uri || null);
    let tracks = rawIds.map((id) => getTrack(id)).filter(Boolean);
    if (SPN.plFilter) {
      const fq = SPN.plFilter.trim().toLowerCase();
      if (fq) tracks = tracks.filter((tr) => `${tr.title} ${tr.artist} ${tr.album || ''}`.toLowerCase().includes(fq));
    }
    if (SPN.plSort === 'title') tracks.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    else if (SPN.plSort === 'artist') tracks.sort((a, b) => (a.artist || '').localeCompare(b.artist || ''));
    else if (SPN.plSort === 'dur') tracks.sort((a, b) => (b.dur || 0) - (a.dur || 0));

    const stats = computePlaylistStats(rawIds, isLiked ? (S.spLikedCount || rawIds.length) : pl?.count);
    const [plc] = trackColors({ title: isLiked ? 'Liked Songs' : (pl?.name || 'Playlist'), cover: pl?.cover });

    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => spnShow('library'));

    const moreBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Playlist options' }, [svgIc('spMoreAndroid')]);
    moreBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    moreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const items = [];
      const addOpt = (lbl, fn, danger = false) => {
        const b = el('button', { type: 'button', className: 'drawer-item', style: `${danger ? 'color:#ff6b81' : ''}` }, [el('span', { text: lbl })]);
        b.addEventListener('click', fn);
        items.push(b);
      };
      addOpt('+ Add songs', () => { closeNormalModal(); openNormalAddSongsToPlaylist(openPlId); });
      if (!isLiked && pl) {
        addOpt('Edit playlist', () => { closeNormalModal(); openNormalEditPlaylist(pl); });
        addOpt('Export playlist backup', () => { closeNormalModal(); exportLibraryBackup('m3u'); });
        if (pl.editable || pl.isLocal) {
          addOpt('Delete playlist', async () => {
            closeNormalModal();
            S.open = pl.id;
            await ACT.delpl();
            SPN.openPlId = null;
            spnShow('library');
          }, true);
        }
      }
      openNormalModal(isLiked ? 'Liked Songs' : (pl?.name || 'Playlist'), items);
    });

    const addOneBtn = el('button', { type: 'button', className: 'icon-btn subdued', 'aria-label': openPlId === 'local_songs' ? 'Import audio' : 'Add songs' }, [svgIc('spPlusAlt')]);
    addOneBtn.addEventListener('click', () => {
      if (openPlId === 'local_songs') ACT.add();
      else openNormalAddSongsToPlaylist(openPlId);
    });

    const shBtn = el('button', { type: 'button', className: 'icon-btn subdued', 'aria-label': 'Share playlist' }, [svgIc('spShareAndroid')]);
    shBtn.addEventListener('click', () => {
      const url = pl?.uri?.includes(':playlist:') ? `https://open.spotify.com/playlist/${pl.id}` : '';
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
        pageWin.AndroidMedia.shareSong(isLiked ? 'Liked Songs' : (pl?.name || 'Playlist'), pl?.owner || 'Spotify', url);
      } else toast('Share ready');
    });

    const shufMode = S.shuffleMode || 'off';
    const shufBtn = el('button', {
      type: 'button',
      className: `icon-btn ${shufMode !== 'off' ? 'active-green' : 'subdued'}`,
      'data-spn-pl-shuf': shufMode,
      style: shufMode === 'smart' ? 'color:#4aa3ff' : '',
      'aria-label': SHUFFLE_LABELS[shufMode],
    }, [svgIc(shufMode === 'smart' ? 'spShuffleSmart' : 'spShuffle')]);
    shufBtn.addEventListener('click', () => {
      cycleShuffleMode();
      renderNormalShellPlaylist();
    });

    const cur = getCurrentTrack();
    const isThisPlPlaying = Boolean(cur && !isCurrentPaused() && rawIds.includes(cur.id));
    const bigPlayBtn = el('button', {
      type: 'button',
      className: 'detail-play-fab spn-lp',
      id: 'spn-pl-play',
      'aria-label': isThisPlPlaying ? 'Pause' : 'Play',
    }, [svgIc(isThisPlPlaying ? 'spPause' : 'spPlay')]);
    bigPlayBtn.addEventListener('click', async () => {
      let idsToPlay = isLiked ? getLikedTrackIds() : (pl?.ids || []);
      if ((!idsToPlay.length || !idsToPlay.some((id) => Boolean(getTrack(id)))) && pl?.isSpotify) {
        toast('Loading playlist songs…');
        idsToPlay = await fetchSpotifyPlaylistTracks(pl);
      }
      const resolvedIds = idsToPlay.filter((id) => Boolean(getTrack(id)));
      const playPool = resolvedIds.length ? resolvedIds : idsToPlay;
      if (!playPool.length) {
        if (pl?.uri) {
          startSpotifyPlayback({ id: pl.id, uri: pl.uri, title: pl.name || 'Playlist', cover: pl.cover || '', contextUri: pl.uri });
          return;
        }
        return toast('Playlist is empty');
      }
      const nowCur = getCurrentTrack();
      if (nowCur && idsToPlay.includes(nowCur.id)) {
        togglePlayPause();
      } else {
        const startIdx = (S.shuffleMode && S.shuffleMode !== 'off') ? ((Math.random() * playPool.length) | 0) : 0;
        playIds(idsToPlay, Math.max(0, idsToPlay.indexOf(playPool[startIdx])), { contextUri: ctxUri });
      }
    });

    box.style.background = '';
    const detailHero = el('div', { className: 'detail-hero', style: `--detail-color:${plc || '#2c4a52'}` }, [
      el('div', { className: 'detail-back-row' }, [backBtn, moreBtn]),
      el('div', { className: 'detail-art-box' }, [
        isLiked
          ? el('div', { className: 'detail-art', style: 'background:linear-gradient(135deg,#450af5,#c4efd9);display:grid;place-items:center;color:#fff' }, [svgIc('spHeartActive')])
          : makePlaylistCollageEl(pl, tracks, 'detail-art'),
      ]),
      el('div', { className: 'detail-title', text: isLiked ? 'Liked Songs' : (pl?.name || 'Playlist') }),
      ...(pl?.description ? [el('div', { className: 'detail-desc', text: pl.description })] : []),
      el('div', { className: 'detail-creator' }, [
        el('div', { className: 'avatar-btn', style: 'width:22px;height:22px;font-size:11px;margin:0' }, [((isLiked ? AUTH.displayName : pl?.owner) || 'S')[0].toUpperCase()]),
        el('span', { text: isLiked ? (AUTH.displayName || 'You') : (pl?.owner || 'Spotify') }),
      ]),
      el('div', { className: 'detail-stats', text: `${stats.count} songs · ${stats.durationText}` }),
      el('div', { className: 'detail-action-bar' }, [
        el('div', { className: 'detail-action-left' }, [addOneBtn, shBtn, moreBtn.cloneNode(true)]),
        el('div', { className: 'detail-action-right' }, [shufBtn, bigPlayBtn]),
      ]),
    ]);
    const clonedMore = detailHero.querySelector('.detail-action-left button:last-child');
    if (clonedMore) clonedMore.addEventListener('click', () => moreBtn.click());
    box.appendChild(detailHero);

    const pillsRow = el('div', { className: 'chips-scroll', style: 'padding:4px 16px 12px' });
    const mkPill = (icName, label, fn) => {
      const p = el('button', { type: 'button', className: 'filter-chip' }, [svgIc(icName), label]);
      p.addEventListener('click', fn);
      return p;
    };
    pillsRow.appendChild(mkPill('spPlus', openPlId === 'local_songs' ? 'Import Audio' : 'Add songs', () => {
      if (openPlId === 'local_songs') ACT.add();
      else openNormalAddSongsToPlaylist(openPlId);
    }));
    pillsRow.appendChild(mkPill('spSearch', showSpnPlSearch ? 'Hide find' : 'Find', () => {
      showSpnPlSearch = !showSpnPlSearch;
      if (!showSpnPlSearch) SPN.plFilter = '';
      renderNormalShellPlaylist();
      if (showSpnPlSearch) setTimeout(() => document.getElementById('spn-pl-search')?.focus(), 40);
    }));
    if (!isLiked && pl && !pl.isVirtualLocal) {
      pillsRow.appendChild(mkPill('edit', 'Edit', () => openNormalEditPlaylist(pl)));
      if (pl.editable || pl.isLocal) {
        pillsRow.appendChild(mkPill('grip', SPN.plReordering ? 'Done' : 'Reorder', () => {
          SPN.plReordering = !SPN.plReordering;
          if (SPN.plReordering) {
            SPN.plSort = 'default';
            SPN.plFilter = '';
          }
          renderNormalShellPlaylist();
        }));
      }
    }
    pillsRow.appendChild(mkPill('spSortBy', `Sort (${SPN.plSort})`, () => {
      const orders = ['default', 'title', 'artist', 'dur'];
      SPN.plSort = orders[(orders.indexOf(SPN.plSort) + 1) % orders.length];
      SPN.plReordering = false;
      renderNormalShellPlaylist();
    }));
    pillsRow.appendChild(mkPill('spQueue', 'Queue', () => openNormalQueue()));
    box.appendChild(pillsRow);

    if (showSpnPlSearch) {
      const plFindInp = el('input', {
        type: 'text',
        className: 'spn-fld',
        id: 'spn-pl-search',
        style: 'margin:0 16px 12px;width:calc(100% - 32px)',
        placeholder: 'Find in playlist…',
        value: SPN.plFilter || '',
        autocomplete: 'off',
      });
      plFindInp.addEventListener('input', () => {
        SPN.plFilter = plFindInp.value || '';
        renderNormalShellPlaylist();
        const curEl = document.getElementById('spn-pl-search');
        if (curEl) { curEl.focus(); curEl.selectionStart = curEl.selectionEnd = curEl.value.length; }
      });
      box.appendChild(plFindInp);
    }

    const tracksContainer = el('div', { style: 'padding:0 16px 24px' });
    box.appendChild(tracksContainer);
    const trackAppendTarget = tracksContainer;
    void trackAppendTarget;

    if (SPN.plReordering && !isLiked && pl && (pl.editable || pl.isLocal) && Array.isArray(pl.ids) && pl.ids.length) {
      const dragHost = el('div');
      renderPlaylistReorderContainer(dragHost, pl.ids, {
        isNorm: true,
        onDrop: async (fromIdx, toIdx) => {
          if (pl.isSpotify) {
            const spTo = toIdx > fromIdx ? toIdx + 1 : toIdx;
            await mutateSpotifyPlaylistTracks(pl.id, 'MOV', [], { fromIndex: fromIdx, length: 1, toIndex: spTo });
            saveSpotifyCache();
          } else {
            saveLocalMeta();
          }
          toast('Playlist order saved');
        },
      });
      tracksContainer.appendChild(dragHost);
    } else if (tracks.length) {
      const playCtxIds = tracks.map((x) => x.id);
      for (const tr of tracks) {
        tracksContainer.appendChild(makeNormalTrackRow(tr, playCtxIds, ctxUri));
      }
      if (pl?.isSpotify && getPlaylistMissingCount(pl) > 0) {
        if (pl._tracksLoading || ensurePlaylistFullTracksLoaded(pl, () => {
          if (SPN.view === 'playlist' && SPN.openPlId === pl.id) renderNormalShellPlaylist();
        })) {
          tracksContainer.appendChild(el('p', {
            className: 'spn-sub',
            style: 'text-align:center;padding:12px 0',
            text: `Loading all ${Math.max(pl.count || 0, rawIds.length)} songs…`,
          }));
        }
      }
    } else {
      tracksContainer.appendChild(el('div', { className: 'spn-empty' }, [
        el('b', { text: "Let's find something for your playlist" }),
        el('p', { text: pl?.isSpotify && !pl._tracksLoaded ? 'Loading playlist tracks…' : 'Tap Add songs to put music here.' }),
      ]));
      if (pl?.isSpotify) {
        ensurePlaylistFullTracksLoaded(pl, () => {
          if (SPN.view === 'playlist' && SPN.openPlId === pl.id) renderNormalShellPlaylist();
        });
      }
    }
  }

  function renderNormalDrawer() {
    const drawer = document.getElementById('spn-drawer');
    if (!drawer) return;
    clearEl(drawer);

    const dName = AUTH.displayName || (AUTH.isAnonymous === false ? 'Spotify Listener' : 'Guest');
    const profBtn = el('button', { type: 'button', className: 'drawer-profile' }, [
      el('div', { className: 'avatar-btn', style: 'width:44px;height:44px;font-size:18px;margin:0' }, [
        AUTH.pfpUrl ? el('img', { src: AUTH.pfpUrl, alt: dName }) : dName[0].toUpperCase(),
      ]),
      el('div', null, [
        el('div', { style: 'font-size:18px;font-weight:700', text: dName }),
        el('div', { style: 'font-size:12.5px;color:var(--text-subdued)', text: 'View profile' }),
      ]),
    ]);
    profBtn.addEventListener('click', () => { closeNormalDrawer(); spnShow('profile', 'home'); });
    drawer.appendChild(profBtn);

    const hasSavedVault = getSavedAccountsList().length > 0;
    const addAccBtn = el('button', { type: 'button', className: 'drawer-item' }, [
      svgIc('spPlusAlt'),
      el('span', { text: AUTH.isAnonymous === false || hasSavedVault ? 'Add / Switch account' : 'Sign in with Spotify' }),
    ]);
    addAccBtn.addEventListener('click', () => {
      closeNormalDrawer();
      if (AUTH.isAnonymous === false || hasSavedVault) openAccountSwitcherModal();
      else startSpotifyLoginFlow();
    });
    drawer.appendChild(addAccBtn);

    const items = [
      ['spNotificationNew', "What's new", () => { closeNormalDrawer(); spnShow('whatsnew', 'home'); }],
      ['spRecentlyPlayed', 'Recents', () => { closeNormalDrawer(); spnShow('recents', 'home'); }],
      ['spGears', 'Settings and privacy', () => { closeNormalDrawer(); SPN.settingsSubKey = 'root'; SPN.settingsSearch = ''; spnShow('settings', 'home'); }],
    ];
    for (const [icName, label, fn] of items) {
      const btn = el('button', { type: 'button', className: 'drawer-item' }, [
        svgIc(icName),
        el('span', { text: label }),
      ]);
      btn.addEventListener('click', fn);
      drawer.appendChild(btn);
    }
  }

  function renderNormalSettings(preserveScroll = false) {
    const box = document.getElementById('spn-settings');
    if (!box) return;
    const prevScroll = preserveScroll ? box.scrollTop : 0;
    const subKey = SPN.settingsSubKey || 'root';
    clearEl(box);

    const SPN_SHARED_ROUTES = new Set([
      'appearance', 'lock_screen', 'home_layout', 'audio', 'audio_quality',
      'audio_eq', 'audio_playback', 'lyrics', 'performance', 'local_music',
      'storage', 'backup', 'misc', 'display_lang',
    ]);
    const isSharedRoute = SPN_SHARED_ROUTES.has(subKey) || (typeof settingsRouteStack !== 'undefined' && settingsRouteStack.length > 0 && subKey !== 'root' && SPN_SHARED_ROUTES.has(settingsRouteStack[0]));
    const activeSharedRoute = (typeof settingsRouteStack !== 'undefined' && settingsRouteStack.length > 0)
      ? settingsRouteStack[settingsRouteStack.length - 1]
      : subKey;

    const titles = {
      root: 'Settings',
      account: 'Account',
      connectivity: 'Data-saving and offline',
      playback: 'Playback',
      equalizer: 'Equalizer',
      content: 'Content and display',
      privacy: 'Privacy and social',
      notifications: 'Notifications',
      apps: 'Apps and devices',
      media_quality: 'Media quality',
      advertisements: 'Advertisements',
      about: 'About',
      appearance: 'Appearance',
      lock_screen: 'Lock Screen',
      home_layout: 'Home & Navigation',
      audio: 'Audio & Equalizer',
      audio_quality: 'Audio Quality',
      audio_eq: 'Equalizer',
      audio_playback: 'Playback & AutoMix',
      lyrics: 'Lyrics & Stats',
      performance: 'Performance',
      local_music: 'Local Music',
      storage: 'Storage & Cache',
      backup: 'Backup & Restore',
      misc: 'Miscellaneous',
      display_lang: 'Language & Updates',
    };

    const qToLabel = (q) => ({ auto: 'Automatic', low: 'Low', normal: 'Normal', high: 'High', veryhigh: 'Very high', lossless: 'Lossless' }[String(q || '').toLowerCase()] || 'Lossless');
    const labelToQ = (lbl) => ({ Automatic: 'auto', Low: 'low', Normal: 'normal', High: 'high', 'Very high': 'veryhigh', Lossless: 'lossless' }[lbl] || 'lossless');
    const isSignedIn = AUTH.isAnonymous === false;
    const dName = AUTH.displayName || (isSignedIn ? 'Spotify Listener' : 'Guest');
    const uName = AUTH.username || (isSignedIn ? 'spotify_user' : 'guest_listener');
    const curUiLabel = PR.peekWeb ? 'Spotify Normal UI' : 'Lucent UI';
    const curAnimLabel = PR.animMode === 'none' ? 'Off' : (PR.animMode === 'minimal' ? 'Minimal' : 'All');
    const curThemeLabel = PR.th === 'light' ? 'Light' : (PR.th === 'auto' ? 'Auto' : (PR.amoled ? 'AMOLED Dark' : 'Dark'));

    const openSub = (nextSub) => {
      haptic('light');
      if (SPN_SHARED_ROUTES.has(nextSub)) {
        if (typeof settingsRouteStack !== 'undefined') settingsRouteStack = [nextSub];
      } else {
        if (typeof settingsRouteStack !== 'undefined') settingsRouteStack = [];
      }
      SPN.settingsSubKey = nextSub || 'root';
      renderNormalSettings(false);
    };

    // Header
    const backBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Back' }, [svgIc('spArrowLeft')]);
    backBtn.addEventListener('click', () => {
      haptic('light');
      if (isSharedRoute && typeof settingsRouteStack !== 'undefined' && settingsRouteStack.length > 1) {
        settingsRouteStack.pop();
        SPN.settingsSubKey = settingsRouteStack[settingsRouteStack.length - 1] || 'root';
        renderNormalSettings(false);
      } else if (subKey !== 'root') {
        if (typeof settingsRouteStack !== 'undefined') settingsRouteStack = [];
        SPN.settingsSubKey = 'root';
        renderNormalSettings(false);
      } else {
        spnShow('home');
      }
    });
    const headerTitle = isSharedRoute
      ? (titles[activeSharedRoute] || (typeof routeTitle === 'function' ? routeTitle(activeSharedRoute) : 'Settings'))
      : (titles[subKey] || 'Settings');
    box.appendChild(el('div', { className: 'push-sticky-topbar' }, [
      el('div', { className: 'push-topbar-left' }, [
        backBtn,
        el('div', { className: 'push-topbar-title', text: headerTitle }),
      ]),
    ]));

    // Reusable 1:1 Spotify Encore row builders backed directly by shared PR state
    const makeToggleRow = (title, desc, checked, onToggle, opts = {}) => {
      const sw = el('button', {
        type: 'button',
        className: `encore-switch ${checked ? 'on' : ''}`.trim(),
        ...(opts.disabledReason ? { disabled: 'disabled' } : {}),
        'aria-label': title,
      });
      const kids = [
        el('div', { className: 'setting-title', text: title }),
        ...(desc ? [el('div', { className: 'setting-desc', text: desc })] : []),
        ...(opts.note ? [el('div', { className: 'setting-note', text: opts.note })] : []),
        ...(opts.disabledReason ? [el('div', { className: 'setting-note', style: 'color:#f59e0b', text: opts.disabledReason })] : []),
      ];
      const row = el('div', { className: `setting-row ${opts.disabledReason ? 'disabled' : ''}`.trim() }, [
        el('div', { style: 'flex:1;min-width:0' }, kids),
        sw,
      ]);
      row.addEventListener('click', () => {
        if (opts.disabledReason) return toast(opts.disabledReason);
        haptic('light');
        onToggle();
        savePR();
        applyPreferences();
        renderNormalSettings(true);
      });
      return row;
    };

    const makeNavRow = (title, desc, onClick, iconName = 'spChevronRight16') => {
      const row = el('div', { className: 'setting-row' }, [
        el('div', { style: 'flex:1;min-width:0' }, [
          el('div', { className: 'setting-title', text: title }),
          ...(desc ? [el('div', { className: 'setting-desc', text: desc })] : []),
        ]),
        el('span', { style: 'color:var(--text-subdued);flex-shrink:0;display:inline-flex' }, [svgIcSize(iconName, 16)]),
      ]);
      row.addEventListener('click', onClick);
      return row;
    };

    const makeRadioGroup = (currentVal, options, onPick, disabledReason = '') => options.map((o) => {
      const isOn = currentVal === o.value;
      const row = el('div', { className: `setting-radio-row ${disabledReason ? 'disabled' : ''}`.trim() }, [
        el('div', { style: 'flex:1;min-width:0' }, [
          el('div', { className: 'setting-title' }, [
            o.label,
            ...(o.badge ? [el('span', { className: 'lossless-badge', text: o.badge })] : []),
          ]),
          ...(o.sub ? [el('div', { className: 'setting-desc', text: o.sub })] : []),
        ]),
        el('span', { className: `radio-dot ${isOn ? 'on' : ''}`.trim() }),
      ]);
      row.addEventListener('click', () => {
        if (disabledReason) return toast(disabledReason);
        haptic('light');
        onPick(o.value);
        savePR();
        applyPreferences();
        renderNormalSettings(true);
      });
      return row;
    });

    const mkGroup = (titleTxt, children) => el('div', { className: 'settings-group' }, [
      ...(titleTxt ? [el('div', { className: 'settings-group-title', text: titleTxt })] : []),
      ...children,
    ]);

    const SEARCH_INDEX = [
      { page: 'Account', key: 'account', section: 'Account details', title: 'Username', type: 'Value' },
      { page: 'Account', key: 'account', section: 'Account details', title: 'Account overview', type: 'External link' },
      { page: 'Data-saving and cache', key: 'connectivity', section: 'Data Saver', title: 'Data Saver', type: 'Picker' },
      { page: 'Data-saving and cache', key: 'connectivity', section: 'Streaming', title: 'Audio-only streaming for video podcasts', type: 'Toggle', get: () => Boolean(PR.audioOnlyStreamVideoPodcasts), set: () => { PR.audioOnlyStreamVideoPodcasts = !PR.audioOnlyStreamVideoPodcasts; } },
      { page: 'Data-saving and cache', key: 'connectivity', section: 'Storage', title: 'Storage breakdown', type: 'Bar' },
      { page: 'Data-saving and cache', key: 'connectivity', section: 'Storage', title: 'Clear cache', type: 'Action' },
      { page: 'Playback', key: 'playback', section: 'Track transitions', title: 'Crossfade', type: 'Slider' },
      { page: 'Playback', key: 'playback', section: 'Track transitions', title: 'Gapless playback', type: 'Toggle', get: () => PR.gapless !== false, set: () => { PR.gapless = !(PR.gapless !== false); } },
      { page: 'Playback', key: 'playback', section: 'Track transitions', title: 'Automix', type: 'Toggle', get: () => Boolean(PR.autoMix), set: () => { PR.autoMix = !PR.autoMix; } },
      { page: 'Playback', key: 'playback', section: 'Listening controls', title: 'Autoplay', type: 'Toggle', get: () => PR.autoplay !== false, set: () => { PR.autoplay = !(PR.autoplay !== false); } },
      { page: 'Playback', key: 'playback', section: 'Listening controls', title: 'Include Smart Shuffle in play modes', type: 'Toggle', get: () => PR.includeSmartShuffle === true, set: () => { PR.includeSmartShuffle = !(PR.includeSmartShuffle === true); } },
      { page: 'Playback', key: 'playback', section: 'Listening controls', title: 'Mono audio', type: 'Toggle', get: () => Boolean(PR.monoAudio), set: () => { PR.monoAudio = !PR.monoAudio; applyEqAndFxSettings(); } },
      { page: 'Playback', key: 'playback', section: 'Listening controls', title: 'Canvas', type: 'Toggle', get: () => PR.mobileCanvaEnabled !== false, set: () => { PR.mobileCanvaEnabled = !(PR.mobileCanvaEnabled !== false); updateUI(); } },
      { page: 'Playback', key: 'playback', section: 'Listening controls', title: 'Swipe to play next song', type: 'Toggle', get: () => PR.swipeToNext !== false, set: () => { PR.swipeToNext = !(PR.swipeToNext !== false); } },
      { page: 'Playback', key: 'equalizer', section: 'Listening controls', title: 'Equalizer', type: 'Subpage' },
      { page: 'Playback', key: 'playback', section: 'Volume controls', title: 'Volume normalisation', type: 'Toggle', get: () => PR.normalizeVolume !== false, set: () => { PR.normalizeVolume = !(PR.normalizeVolume !== false); } },
      { page: 'Content and display', key: 'content', section: 'Content preferences', title: 'Allow explicit content', type: 'Toggle', get: () => PR.allowExplicit !== false, set: () => { PR.allowExplicit = !(PR.allowExplicit !== false); } },
      { page: 'Content and display', key: 'content', section: 'Content preferences', title: 'Show unplayable songs', type: 'Toggle', get: () => PR.showUnplayableSongs !== false, set: () => { PR.showUnplayableSongs = !(PR.showUnplayableSongs !== false); } },
      { page: 'Content and display', key: 'content', section: 'Display preferences', title: 'Player Interface Layout (Lucent UI / Normal UI)', type: 'Picker' },
      { page: 'Content and display', key: 'content', section: 'Display preferences', title: 'Theme & Animations', type: 'Picker' },
      { page: 'Content and display', key: 'content', section: 'Display preferences', title: 'Home Screen Widgets', type: 'Subpage' },
      { page: 'Content and display', key: 'content', section: 'Display preferences', title: 'Local audio files', type: 'Action' },
      { page: 'Privacy and social', key: 'privacy', section: 'Listening activity', title: 'Private session', type: 'Toggle', get: () => Boolean(PR.privateSession), set: () => { PR.privateSession = !PR.privateSession; } },
      { page: 'Privacy and social', key: 'privacy', section: 'Listening activity', title: 'Listening activity', type: 'Toggle', get: () => PR.listeningActivity !== false, set: () => { PR.listeningActivity = !(PR.listeningActivity !== false); } },
      { page: 'Privacy and social', key: 'privacy', section: 'Listening activity', title: 'Recently played artists', type: 'Toggle', get: () => PR.recentlyPlayedArtists !== false, set: () => { PR.recentlyPlayedArtists = !(PR.recentlyPlayedArtists !== false); } },
      { page: 'Privacy and social', key: 'privacy', section: 'Social features', title: 'Followers and following', type: 'Toggle', get: () => PR.followersAndFollowing !== false, set: () => { PR.followersAndFollowing = !(PR.followersAndFollowing !== false); } },
      { page: 'Privacy and social', key: 'privacy', section: 'Social features', title: 'stats.fm Stats Sync', type: 'Connect' },
      { page: 'Notifications', key: 'notifications', section: 'Where you’ll receive notifications', title: 'Push', type: 'Toggle', get: () => PR.notifPush !== false, set: () => { PR.notifPush = !(PR.notifPush !== false); } },
      { page: 'Notifications', key: 'notifications', section: 'Where you’ll receive notifications', title: 'Email', type: 'Toggle', get: () => Boolean(PR.notifEmail), set: () => { PR.notifEmail = !PR.notifEmail; } },
      { page: 'Apps and devices', key: 'apps', section: 'Other devices', title: 'Local device visibility', type: 'Toggle', get: () => Boolean(PR.localDevicesOnly), set: () => { PR.localDevicesOnly = !PR.localDevicesOnly; } },
      { page: 'Apps and devices', key: 'apps', section: 'Other devices', title: 'Spotify Connect control', type: 'Toggle', get: () => PR.spotifyConnectBg !== false, set: () => { PR.spotifyConnectBg = !(PR.spotifyConnectBg !== false); } },
      { page: 'Apps and devices', key: 'apps', section: 'Connected apps', title: 'stats.fm', type: 'Connect' },
      { page: 'Media quality', key: 'media_quality', section: 'Audio streaming quality', title: 'Wi-Fi streaming quality (Lossless / High)', type: 'Radio' },
      { page: 'Media quality', key: 'media_quality', section: 'Audio streaming quality', title: 'Cellular streaming quality', type: 'Radio' },
      { page: 'Media quality', key: 'media_quality', section: 'Audio streaming quality', title: 'Auto-adjust', type: 'Toggle', get: () => PR.autoAdjustQuality !== false, set: () => { PR.autoAdjustQuality = !(PR.autoAdjustQuality !== false); } },
      { page: 'Advertisements', key: 'advertisements', section: 'Advertisements', title: 'Ad-Block Shield', type: 'Toggle', get: () => PR.adBlock !== false, set: () => { PR.adBlock = !(PR.adBlock !== false); } },
      { page: 'Advertisements', key: 'advertisements', section: 'Advertisements', title: 'Tailored ads', type: 'Toggle', get: () => PR.tailoredAds !== false, set: () => { PR.tailoredAds = !(PR.tailoredAds !== false); } },
      { page: 'About', key: 'about', section: 'About', title: 'Version', type: 'Copy' },
      { page: 'Appearance', key: 'appearance', section: 'Lucent Settings', title: 'Glass theme, blur, refraction, fonts & cover layout', type: 'Synced' },
      { page: 'Appearance', key: 'appearance', section: 'Lucent Settings', title: 'Hide preview lyrics', type: 'Synced' },
      { page: 'Lock Screen', key: 'lock_screen', section: 'Lock Screen', title: 'Display over other apps & Restricted settings notice', type: 'Synced' },
      { page: 'Lock Screen', key: 'lock_screen', section: 'Lock Screen', title: 'Clock style, size & live preview', type: 'Synced' },
      { page: 'Lock Screen', key: 'lock_screen', section: 'Lock Screen', title: 'Always-on display, Canva & stacked lyrics size', type: 'Synced' },
      { page: 'Home & Navigation', key: 'home_layout', section: 'Layout', title: 'Cover Flow, Explore & Radio tabs, album pop-up', type: 'Synced' },
      { page: 'Audio & Equalizer', key: 'audio', section: 'Audio', title: 'Equalizer, FX, AutoMix & streaming quality', type: 'Synced' },
      { page: 'Lyrics & Stats', key: 'lyrics', section: 'Lyrics', title: 'Providers, Romanize, blur unfocused lyrics & stats.fm', type: 'Synced' },
      { page: 'Performance', key: 'performance', section: 'Performance', title: 'Low-end mode, reduce blur, battery saver & refresh rate', type: 'Synced' },
      { page: 'Local Music', key: 'local_music', section: 'Library', title: 'Local audio files & folder scanner', type: 'Synced' },
      { page: 'Storage & Cache', key: 'storage', section: 'Storage', title: 'Cache cap, playlist cache & clear cache', type: 'Synced' },
      { page: 'Backup & Restore', key: 'backup', section: 'Backup', title: 'Local storage JSON & Google Drive backup', type: 'Synced' },
      { page: 'Miscellaneous', key: 'misc', section: 'System', title: 'Haptics, Bluetooth autoplay, shake skip & restart engine', type: 'Synced' },
      { page: 'Language & Updates', key: 'display_lang', section: 'App', title: 'App language & GitHub auto-updates', type: 'Synced' },
    ];

    if (subKey === 'root') {
      const searchInput = el('input', {
        type: 'text',
        className: 'settings-search-input',
        id: 'spnSettingsSearchInput',
        placeholder: 'Search for a setting',
        value: SPN.settingsSearch || '',
      });
      const resultsHost = el('div');

      const renderRootContent = () => {
        clearEl(resultsHost);
        const q = String(SPN.settingsSearch || '').trim().toLowerCase();
        if (q) {
          const matches = SEARCH_INDEX.filter((x) =>
            x.title.toLowerCase().includes(q) || x.section.toLowerCase().includes(q) || x.page.toLowerCase().includes(q)
          );
          const listWrap = el('div', { style: 'padding:4px 16px 24px' });
          if (matches.length) {
            for (const m of matches) {
              if (typeof m.get === 'function' && typeof m.set === 'function') {
                listWrap.appendChild(makeToggleRow(m.title, `In ${m.page}, section ${m.section}`, m.get(), m.set));
              } else {
                const row = el('div', { className: 'setting-row' }, [
                  el('div', { style: 'flex:1;min-width:0' }, [
                    el('div', { className: 'setting-title', text: m.title }),
                    el('div', { className: 'setting-desc', text: `In ${m.page}, section ${m.section}` }),
                  ]),
                  el('span', { style: 'font-size:11.5px;color:var(--text-subdued);display:inline-flex;align-items:center;gap:6px' }, [
                    m.type,
                    svgIcSize('spChevronRight16', 14),
                  ]),
                ]);
                row.addEventListener('click', () => openSub(m.key));
                listWrap.appendChild(row);
              }
            }
          } else {
            listWrap.appendChild(el('div', { style: 'text-align:center;padding:48px 18px' }, [
              el('div', { style: 'font-size:17px;font-weight:700;margin-bottom:6px', text: 'No results' }),
              el('div', { style: 'font-size:13px;color:var(--text-subdued)', text: 'Try searching again using a different spelling or keyword.' }),
            ]));
          }
          resultsHost.appendChild(listWrap);
          return;
        }

        const curLangObj = (typeof APP_LANGS !== 'undefined' && APP_LANGS.find((lg) => lg.code === getAppLang())) || { label: 'English' };
        const capWord = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());
        const lockStyleLbl = capWord(typeof normalizeCoverLayout === 'function' ? normalizeCoverLayout(PR.lockCoverStyle) : (PR.lockCoverStyle || 'blend'));
        const coverLbl = capWord(typeof normalizeCoverLayout === 'function' ? normalizeCoverLayout(PR.coverArtLayout) : (PR.coverArtLayout || 'blend'));
        const cats = [
          { key: 'weekly_recap', icon: 'spChartBar', title: 'Weekly Recap', sub: (typeof getWeeklyRecapSummaryLabel === 'function' ? getWeeklyRecapSummaryLabel() : 'Your top artists & songs this week') },
          { key: 'appearance', icon: 'spTranslation', title: 'Appearance', sub: `${curThemeLabel} • ${capWord(PR.lgType || 'frosted')} • ${coverLbl} • Synced` },
          { key: 'lock_screen', icon: 'spLock', title: 'Lock Screen', sub: `${lockStyleLbl} • Clock & Restricted settings notice • Synced` },
          { key: 'home_layout', icon: 'spDevices', title: 'Home & Navigation', sub: `Cover Flow • Explore/Radio tabs • Synced` },
          ...(!IS_DESKTOP_EXT ? [{ key: 'widgets', icon: 'spChartBar', title: 'Home Screen Widgets', sub: 'Vinyl, CD, Lyrics & Liquid Glass widgets' }] : []),
          { key: 'audio', icon: 'spSoundwave', title: 'Audio & Equalizer', sub: `EQ ${PR.eqMode || 'graphic'} • AutoMix • Quality • Synced` },
          { key: 'lyrics', icon: 'spTranslation', title: 'Lyrics & Stats', sub: `${String(PR.lyrProv || 'auto').toUpperCase()} • Romanize • Blur • stats.fm • Synced` },
          { key: 'performance', icon: 'spSoundwave', title: 'Performance', sub: `${capWord(PR.perfMode || 'auto')}${PR.reduceBlur ? ' • Blur off' : ''} • Battery saver • Synced` },
          { key: 'local_music', icon: 'spOffline', title: 'Local Music', sub: `${(() => { const n = S.tracks.filter((x) => x.source === 'local').length; return n === 1 ? '1 track' : `${n} tracks`; })()} • Folder scanner • Synced` },
          { key: 'storage', icon: 'spOffline', title: 'Storage & Cache', sub: `${formatSizeMbLabel(getCacheLimitMb())} cap • ${S.spPl.length} playlists • Synced` },
          { key: 'backup', icon: 'spCopyAlt', title: 'Backup & Restore', sub: 'Local storage & Google Drive • Synced' },
          { key: 'misc', icon: 'spInfoAlt', title: 'Miscellaneous', sub: 'Haptics, Bluetooth autoplay, shake skip • Synced' },
          { key: 'display_lang', icon: 'spTranslation', title: 'Language & Updates', sub: `${curLangObj.label} • Check GitHub updates • Synced` },
          { key: 'account', icon: 'spUserCircle', title: 'Account', sub: `${uName} • ${dName}` },
          { key: 'connectivity', icon: 'spOffline', title: 'Data-saving and offline', sub: `Data Saver: ${PR.dataSaver || 'Off'} • ${PR.offlineMode ? 'Offline' : 'Online'} • ${PR.storageLocation || 'Internal storage'}` },
          { key: 'playback', icon: 'spSoundwave', title: 'Playback', sub: `Crossfade ${PR.crossfadeSec ? `${PR.crossfadeSec} s` : 'Off'} • ${PR.gapless !== false ? 'Gapless' : 'Standard'} • Equalizer` },
          { key: 'content', icon: 'spTranslation', title: 'Content and display', sub: `${curUiLabel} • ${curThemeLabel} • Animations ${curAnimLabel}` },
          { key: 'privacy', icon: 'spLock', title: 'Privacy and social', sub: `${PR.privateSession ? 'Private session on' : `Listening activity ${PR.listeningActivity !== false ? 'on' : 'off'}`}` },
          { key: 'notifications', icon: 'spNotifActive', title: 'Notifications', sub: [PR.notifPush !== false && 'Push', PR.notifEmail && 'Email'].filter(Boolean).join(' • ') || 'Off' },
          { key: 'apps', icon: 'spDevices', title: 'Apps and devices', sub: `${PR.statsfmUsername ? 'stats.fm' : 'Stats'} • Spotify Connect` },
          { key: 'media_quality', icon: 'spChartBar', title: 'Media quality', sub: `Wi-Fi: ${qToLabel(PR.wifiQuality)} • Cellular: ${qToLabel(PR.cellularQuality)}` },
          { key: 'advertisements', icon: 'spMegaphone', title: 'Advertisements', sub: PR.adBlock !== false ? 'Ad-Block Shield active' : (PR.tailoredAds !== false ? 'Tailored ads on' : 'Tailored ads off') },
          { key: 'about', icon: 'spInfoAlt', title: 'About', sub: 'Lucent v1.2.1 • Terms • Privacy Policy' },
        ];
        const listDiv = el('div');
        for (const c of cats) {
          const row = el('div', { className: 'settings-cat-row' }, [
            el('div', { className: 'settings-cat-icon' }, [svgIcSize(c.icon, 22)]),
            el('div', { style: 'flex:1;min-width:0' }, [
              el('div', { className: 'settings-cat-title', text: c.title }),
              el('div', { className: 'settings-cat-sub', text: c.sub }),
            ]),
            el('span', { style: 'color:var(--text-subdued);display:inline-flex' }, [svgIcSize('spChevronRight16', 16)]),
          ]);
          row.addEventListener('click', () => {
            if (c.key === 'weekly_recap') {
              if (typeof openWeeklyRecapModal === 'function') openWeeklyRecapModal();
              return;
            }
            if (c.key === 'widgets') {
              if (typeof openWidgetCustomizerModal === 'function') openWidgetCustomizerModal();
              return;
            }
            openSub(c.key);
          });
          listDiv.appendChild(row);
        }
        resultsHost.appendChild(listDiv);

        const logoutBtn = el('button', {
          type: 'button',
          className: 'btn-secondary',
          style: 'min-width:154px;border-color:rgba(255,255,255,0.45)',
          text: isSignedIn ? 'Log out' : 'Sign in with Spotify',
        });
        logoutBtn.addEventListener('click', () => {
          if (isSignedIn) ACT.sp_logout();
          else startSpotifyLoginFlow();
        });
        resultsHost.appendChild(el('div', { style: 'padding:26px 16px 40px;display:flex;flex-direction:column;align-items:center;gap:10px' }, [
          logoutBtn,
          el('div', { style: 'font-size:12px;color:var(--text-subdued)', text: `${isSignedIn ? `Signed in as ${dName}` : 'Guest Session'} • Lucent v1.2.1` }),
        ]));
      };

      const clearBtn = el('button', {
        type: 'button',
        className: 'icon-btn',
        style: `width:28px;height:28px;display:${SPN.settingsSearch ? 'inline-flex' : 'none'}`,
        'aria-label': 'Clear search',
      }, [svgIcSize('spX', 16)]);
      clearBtn.addEventListener('click', () => {
        SPN.settingsSearch = '';
        searchInput.value = '';
        clearBtn.style.display = 'none';
        renderRootContent();
        searchInput.focus();
      });
      searchInput.addEventListener('input', () => {
        SPN.settingsSearch = searchInput.value;
        clearBtn.style.display = SPN.settingsSearch ? 'inline-flex' : 'none';
        renderRootContent();
      });
      box.appendChild(el('div', { className: 'settings-search-bar' }, [
        svgIcSize('spSearch', 18),
        searchInput,
        clearBtn,
      ]));
      box.appendChild(resultsHost);
      renderRootContent();
    } else if (isSharedRoute && typeof buildSettingsAccordionUI === 'function') {
      const sharedHost = el('div', { style: 'padding:6px 14px 40px' });
      box.appendChild(sharedHost);
      buildSettingsAccordionUI(sharedHost, {
        isNorm: true,
        onRerender: () => {
          if (typeof settingsRouteStack !== 'undefined' && settingsRouteStack.length > 0) {
            SPN.settingsSubKey = settingsRouteStack[settingsRouteStack.length - 1];
          }
          renderNormalSettings(true);
        },
      });
    } else if (subKey === 'account') {
      box.appendChild(mkGroup('Account details', [
        el('div', { className: 'setting-row' }, [
          el('div', null, [
            el('div', { className: 'setting-title', text: 'Username' }),
            el('div', { className: 'setting-desc', text: uName }),
          ]),
        ]),
        makeNavRow('Account overview', 'View more account details on the web.', () => {
          window.open('https://www.spotify.com/in-en/account/overview/?utm_source=spotify&utm_medium=menu&utm_campaign=your_account', '_blank', 'noopener');
        }, 'spExtLink'),
      ]));
      box.appendChild(mkGroup('Profile & Layout', [
        makeNavRow('Switch or add account', `Currently active: ${dName}`, () => openAccountSwitcherModal()),
        makeNavRow('Switch to Lucent UI', `Currently using: ${curUiLabel}`, () => {
          closeNormalSpotifyOverlays();
          PR.peekWeb = false;
          applyPreferences();
          go('home');
          toast('Switched to Lucent UI');
        }),
        makeNavRow('Listening stats & Wrapped', `${Math.round((STATS.totalSeconds || 0) / 60)} min listened · Weekly & Yearly charts`, () => spnShow('stats', 'settings')),
        makeNavRow('Manage cache limit', `Current limit: ${formatSizeMbLabel(getCacheLimitMb())} · ${S.spPl.length} playlists cached`, () => {
          openNormalModal('Storage & Cache Limit', [buildCacheLimitControl(() => renderNormalSettings(true))]);
        }),
      ]));
    } else if (subKey === 'connectivity') {
      const ds = PR.dataSaver || 'Off';
      const st = getOfflineCacheStats();
      const cacheMb = Math.max(1.2, Number(st.totalMb || 0));
      const dlMb = Math.max(0, (S.downloadedIds?.size || 0) * 8.4);
      const totalGb = 128.0;
      const dlGb = dlMb / 1024;
      const cacheGb = cacheMb / 1024;
      const otherGb = 44.2;
      const freeGb = Math.max(1, totalGb - dlGb - cacheGb - otherGb);

      const dsPickRow = el('div', { className: 'seg-choice-row', style: 'margin-top:10px' }, ['Off', 'Automatic', 'On'].map((opt) => {
        const b = el('button', { type: 'button', className: `seg-choice-btn ${ds === opt ? 'active' : ''}`.trim(), text: opt });
        b.addEventListener('click', () => {
          haptic('light');
          PR.dataSaver = opt;
          savePR();
          renderNormalSettings(true);
          toast(`Data Saver: ${opt}`);
        });
        return b;
      }));

      box.appendChild(mkGroup('', [
        el('div', { className: 'setting-title', text: 'Data Saver' }),
        el('div', { className: 'setting-desc', text: 'Choose if you’d like to optimise your data usage. “On” lowers streaming quality and disables other features that use a lot of data.' }),
        dsPickRow,
        ...(ds === 'Automatic' ? [el('div', { className: 'setting-note', text: 'Adjusts based on Android’s Data Saver setting.' })] : []),
      ]));
      box.appendChild(mkGroup('Streaming', [
        makeToggleRow('Audio-only streaming for video podcasts', 'Video podcasts play as audio-only when you’re not connected to Wi-Fi.', Boolean(PR.audioOnlyStreamVideoPodcasts), () => { PR.audioOnlyStreamVideoPodcasts = !PR.audioOnlyStreamVideoPodcasts; }, { note: 'Video is never streamed when the Spotify app is running in the background.' }),
      ]));

      const clrCacheBtn = el('button', { type: 'button', className: 'settings-pill-btn', text: 'Clear' });
      clrCacheBtn.addEventListener('click', async () => {
        try { await idbClearAll(); } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
        clearAllSpotifyCaches();
        try { if (pageWin.AndroidMedia?.clearOfflineAudioCache) pageWin.AndroidMedia.clearOfflineAudioCache(); } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
        S.downloadedIds.clear();
        PR.downloadedIds = [];
        savePR();
        const curTrack = getCurrentTrack();
        S.tracks = curTrack ? [curTrack] : [];
        S.trackMap.clear();
        S.tracks.forEach((x) => S.trackMap.set(x.id, x));
        renderAllViews();
        toast('Cache cleared ✓');
        renderNormalSettings(true);
      });
      box.appendChild(mkGroup('Storage', [
        el('div', { style: 'padding:6px 0 12px' }, [
          el('div', { className: 'setting-title', text: 'Storage breakdown' }),
          el('div', { className: 'storage-bar-track' }, [
            el('div', { style: `width:${(dlGb / totalGb) * 100}%;background:#1ed760` }),
            el('div', { style: `width:${Math.max(1.5, (cacheGb / totalGb) * 100)}%;background:#509bf5` }),
            el('div', { style: `width:${(otherGb / totalGb) * 100}%;background:#7f7f7f` }),
            el('div', { style: 'flex:1;background:#2e2e2e' }),
          ]),
          el('div', { className: 'storage-legend' }, [
            el('span', null, [el('span', { className: 'storage-dot', style: 'background:#1ed760' }), `Offline audio (${dlGb.toFixed(2)} GB)`]),
            el('span', null, [el('span', { className: 'storage-dot', style: 'background:#509bf5' }), `Spotify cache (${cacheMb.toFixed(1)} MB)`]),
            el('span', null, [el('span', { className: 'storage-dot', style: 'background:#7f7f7f' }), `Other apps (${otherGb.toFixed(1)} GB)`]),
            el('span', null, [el('span', { className: 'storage-dot', style: 'background:#444' }), `Free (${freeGb.toFixed(1)} GB)`]),
          ]),
        ]),
        el('div', { className: 'setting-row' }, [
          el('div', { style: 'flex:1' }, [
            el('div', { className: 'setting-title', text: 'Clear cache' }),
            el('div', { className: 'setting-desc', text: 'Free up space by clearing your cached metadata and temporary audio.' }),
          ]),
          clrCacheBtn,
        ]),
        makeNavRow('Refresh playlist cache now', `${S.spPl.length} playlists cached for instant startup`, async () => {
          toast('Refreshing playlist cache…');
          try {
            const res = await warmAllPlaylistsCache(true);
            if (res && res.total > 0) toast(`Refreshed ${res.updated}/${res.total} playlists`);
            else toast('Playlist cache refreshed');
            renderNormalSettings(true);
          } catch (_err) {
            toast('Could not refresh playlist cache');
          }
        }),
        makeNavRow('Storage cache limit', `${formatSizeMbLabel(getCacheLimitMb())} maximum cache cap`, () => openNormalModal('Cache Size Limit', [buildCacheLimitControl(() => renderNormalSettings(true))])),
      ]));
    } else if (subKey === 'playback') {
      const cfValEl = el('span', { style: 'color:var(--green,#1ed760);font-weight:700;font-size:13px', text: PR.crossfadeSec ? `${PR.crossfadeSec} s` : 'Off' });
      const cfRange = el('input', { type: 'range', min: '0', max: '12', step: '1', value: String(PR.crossfadeSec || 0), className: 'ch-range encore-slider' });
      cfRange.addEventListener('input', () => {
        PR.crossfadeSec = Number(cfRange.value) || 0;
        if (typeof syncRangePct === 'function') syncRangePct(cfRange);
        cfValEl.textContent = PR.crossfadeSec ? `${PR.crossfadeSec} s` : 'Off';
      });
      cfRange.addEventListener('change', () => { savePR(); toast(`Crossfade: ${PR.crossfadeSec ? `${PR.crossfadeSec} s` : 'Off'}`); });
      if (typeof syncRangePct === 'function') syncRangePct(cfRange);

      const volLvl = PR.volumeLevel || 'Normal';
      const volLvlRow = el('div', { className: 'seg-choice-row' }, ['Quiet', 'Normal', 'Loud'].map((lvl) => {
        const b = el('button', { type: 'button', className: `seg-choice-btn ${volLvl === lvl ? 'active' : ''}`.trim(), text: lvl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.volumeLevel = lvl;
          savePR();
          renderNormalSettings(true);
          toast(`Volume level: ${lvl}`);
        });
        return b;
      }));

      box.appendChild(mkGroup('Track transitions', [
        el('div', { style: 'padding:8px 0' }, [
          el('div', { style: 'display:flex;justify-content:space-between' }, [
            el('span', { className: 'setting-title', text: 'Crossfade' }),
            cfValEl,
          ]),
          el('div', { className: 'setting-desc', text: 'True overlapping crossfade applies to local files only. Spotify Web fades out/in over the chosen duration.' }),
          cfRange,
        ]),
        makeToggleRow('Gapless playback', 'Removes any gaps or pauses that may occur in between tracks.', PR.gapless !== false, () => { PR.gapless = !(PR.gapless !== false); }),
        makeToggleRow('Automix (Local files only)', 'Beat-matched overlapping transitions apply to local files only.', Boolean(PR.autoMix), () => { PR.autoMix = !PR.autoMix; }),
      ]));
      box.appendChild(mkGroup('Listening controls', [
        makeToggleRow('Autoplay', 'Similar content will play when what you’re listening to ends.', PR.autoplay !== false, () => { PR.autoplay = !(PR.autoplay !== false); }),
        makeToggleRow('Include Smart Shuffle in play modes', 'Turning this off will remove the Smart Shuffle option from play modes.', PR.includeSmartShuffle === true, () => { PR.includeSmartShuffle = !(PR.includeSmartShuffle === true); }),
        makeToggleRow('Mono audio', 'Left and right speakers play the same audio.', Boolean(PR.monoAudio), () => { PR.monoAudio = !PR.monoAudio; applyEqAndFxSettings(); }),
        makeToggleRow('Canvas', 'Displays looping Canva / music video visuals as track artwork when available.', PR.mobileCanvaEnabled !== false, () => { PR.mobileCanvaEnabled = !(PR.mobileCanvaEnabled !== false); updateUI(); }),
        makeToggleRow('Swipe left or right to skip', 'Swipe song art horizontally to skip to previous or next song.', PR.swipeToNext !== false, () => { PR.swipeToNext = !(PR.swipeToNext !== false); }),
        makeNavRow('Equalizer', `Preset: ${String(PR.eqPreset || 'flat').toUpperCase()} · Tap to adjust curve`, () => openSub('equalizer')),
        makeNavRow('Audio FX, Pitch & 8D Spatial', `Speed ${Number(PR.playbackSpeed || 1).toFixed(2)}x · Spatial ${String(PR.spatialMode || 'off').toUpperCase()}`, () => openAudioFxModal()),
      ]));
      box.appendChild(mkGroup('Volume controls', [
        makeToggleRow('Volume normalisation', 'Sets the same loudness level for all tracks.', PR.normalizeVolume !== false, () => { PR.normalizeVolume = !(PR.normalizeVolume !== false); }),
        el('div', { style: 'padding:10px 0' }, [
          el('div', { className: 'setting-title', text: 'Volume level' }),
          el('div', { className: 'setting-desc', text: 'Adjust the volume for your environment.' }),
          volLvlRow,
          el('div', { className: 'setting-note', text: 'A loud volume level may diminish audio quality.' }),
        ]),
        makeToggleRow('Volume control for podcasts', 'Automatically adjust podcast volume levels for clarity.', PR.volumeControlPodcasts !== false, () => { PR.volumeControlPodcasts = !(PR.volumeControlPodcasts !== false); }),
      ]));
      box.appendChild(mkGroup('In the car', [
        makeToggleRow('Keep Spotify open', 'Prevents your phone from going to sleep whenever you’re in car mode.', Boolean(PR.keepSpotifyOpenCar), () => { PR.keepSpotifyOpenCar = !PR.keepSpotifyOpenCar; }, { note: 'Always pay full attention to the road and abide by traffic regulations.' }),
      ]));
    } else if (subKey === 'equalizer') {
      const freqs5 = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];
      const b10 = Array.isArray(PR.eqBands) && PR.eqBands.length === 10 ? PR.eqBands : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      const vals5 = [b10[0] || 0, b10[3] || 0, b10[5] || 0, b10[7] || 0, b10[9] || 0];
      const eqSvg = document.createElementNS(SVG_NS, 'svg');
      eqSvg.setAttribute('width', '100%');
      eqSvg.setAttribute('height', '96');
      eqSvg.setAttribute('viewBox', '0 0 320 96');
      eqSvg.setAttribute('style', 'display:block;overflow:visible');
      const pts = vals5.map((db, i) => [20 + i * 70, 50 - (Math.max(-12, Math.min(12, db)) / 12) * 34]);
      let dPath = `M ${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const cx = (pts[i - 1][0] + pts[i][0]) / 2;
        dPath += ` C ${cx} ${pts[i - 1][1]}, ${cx} ${pts[i][1]}, ${pts[i][0]} ${pts[i][1]}`;
      }
      const lineMid = document.createElementNS(SVG_NS, 'line');
      lineMid.setAttribute('x1', '20'); lineMid.setAttribute('y1', '50'); lineMid.setAttribute('x2', '300'); lineMid.setAttribute('y2', '50');
      lineMid.setAttribute('stroke', 'rgba(255,255,255,0.16)'); lineMid.setAttribute('stroke-dasharray', '3 3');
      const curveP = document.createElementNS(SVG_NS, 'path');
      curveP.setAttribute('d', dPath); curveP.setAttribute('fill', 'none');
      curveP.setAttribute('stroke', PR.eqEnabled ? '#1ed760' : '#727272'); curveP.setAttribute('stroke-width', '3'); curveP.setAttribute('stroke-linecap', 'round');
      eqSvg.appendChild(lineMid);
      eqSvg.appendChild(curveP);
      pts.forEach(([cx, cy]) => {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', String(cx)); c.setAttribute('cy', String(cy)); c.setAttribute('r', '4.5');
        c.setAttribute('fill', PR.eqEnabled ? '#1ed760' : '#a7a7a7');
        eqSvg.appendChild(c);
      });

      const bandsRow = el('div', { className: 'spn-eq-bands-row' }, freqs5.map((fr, idx) => {
        const curDb = Math.round(vals5[idx] || 0);
        const inp = el('input', { type: 'range', min: '-12', max: '12', step: '1', value: String(curDb), className: 'spn-eq-band-slider' });
        inp.addEventListener('change', () => {
          const val = Number(inp.value) || 0;
          const next = [...b10];
          const mapIdx = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]][idx];
          mapIdx.forEach((mi) => { next[mi] = val; });
          PR.eqEnabled = true;
          PR.eqPreset = 'custom';
          PR.eqBands = next;
          applyEqAndFxSettings();
          savePR();
          renderNormalSettings(true);
        });
        return el('div', { className: 'spn-eq-band-col' }, [
          el('span', { style: 'font-weight:700', text: `${curDb > 0 ? '+' : ''}${curDb}dB` }),
          inp,
          el('span', { text: fr }),
        ]);
      }));

      box.appendChild(el('div', { className: 'settings-group', style: 'padding-top:6px' }, [
        makeToggleRow('Equalizer', 'Adjust frequency bands or switch to 10-band / Parametric / AutoEQ mode.', Boolean(PR.eqEnabled), () => { PR.eqEnabled = !PR.eqEnabled; applyEqAndFxSettings(); }),
      ]));
      box.appendChild(el('div', { className: 'spn-eq-curve-card' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px' }, [
          el('span', { style: 'font-size:12px;font-weight:700;color:var(--text-subdued);letter-spacing:0.06em', text: 'RESPONSE CURVE' }),
          el('span', { style: 'font-size:12px;color:var(--green,#1ed760);font-weight:700', text: String(PR.eqPreset || 'flat').toUpperCase() }),
        ]),
        eqSvg,
        bandsRow,
      ]));
      box.appendChild(mkGroup('', [
        makeNavRow('Open 10-Band, Parametric & AutoEQ', 'Headphone profiles, curve import/export & Android DSP', () => openEqualizerModal()),
      ]));
      box.appendChild(mkGroup('Presets', [
        ...Object.keys(EQ_PRESETS || {}).map((pName) => {
          const isAct = String(PR.eqPreset || 'flat').toLowerCase() === pName.toLowerCase();
          const pRow = el('div', { className: `spn-eq-preset-row ${isAct ? 'active' : ''}`.trim() }, [
            el('span', { text: pName.charAt(0).toUpperCase() + pName.slice(1) }),
            ...(isAct ? [el('span', { style: 'color:var(--green,#1ed760)' }, [svgIcSize('spCheckAltFill', 18)])] : []),
          ]);
          pRow.addEventListener('click', () => {
            haptic('light');
            PR.eqEnabled = true;
            PR.eqPreset = pName;
            if (Array.isArray(EQ_PRESETS[pName])) PR.eqBands = [...EQ_PRESETS[pName]];
            applyEqAndFxSettings();
            savePR();
            renderNormalSettings(true);
            toast(`EQ Preset: ${pName}`);
          });
          return pRow;
        }),
      ]));
    } else if (subKey === 'content') {
      const uiBtns = el('div', { className: 'seg-choice-row' }, [
        ['normal', 'Spotify Normal UI'],
        ['lucent', 'Lucent UI'],
      ].map(([uKey, uLbl]) => {
        const b = el('button', { type: 'button', className: `seg-choice-btn ${(uKey === 'normal' ? PR.peekWeb : !PR.peekWeb) ? 'active' : ''}`.trim(), text: uLbl });
        b.addEventListener('click', () => {
          haptic('light');
          if (uKey === 'lucent') {
            closeNormalSpotifyOverlays();
            PR.peekWeb = false;
            applyPreferences();
            go('home');
            toast('Switched to Lucent UI');
          } else {
            toast('Already in Spotify Normal UI');
          }
        });
        return b;
      }));

      const thBtns = el('div', { className: 'seg-choice-row' }, [
        ['dark', 'Dark'],
        ['light', 'Light'],
        ['auto', 'Auto'],
      ].map(([tk, tl]) => {
        const b = el('button', { type: 'button', className: `seg-choice-btn ${PR.th === tk ? 'active' : ''}`.trim(), text: tl });
        b.addEventListener('click', () => {
          haptic('light');
          PR.th = tk;
          applyPreferences();
          renderNormalSettings(true);
          toast(`Theme: ${tl}`);
        });
        return b;
      }));

      const animBtns = el('div', { className: 'seg-choice-row' }, [
        ['all', 'All Animations'],
        ['minimum', 'Minimal'],
        ['none', 'Off'],
      ].map(([ak, al]) => {
        const curA = PR.animMode || 'all';
        const b = el('button', { type: 'button', className: `seg-choice-btn ${curA === ak ? 'active' : ''}`.trim(), text: al });
        b.addEventListener('click', () => {
          haptic('light');
          PR.animMode = ak;
          PR.rm = ak === 'none';
          applyPreferences();
          renderNormalSettings(true);
          toast(`Animations: ${al}`);
        });
        return b;
      }));

      const curLang = getAppLang();
      const curLangObj = APP_LANGS.find((x) => x.code === curLang) || APP_LANGS[0];
      const langLblSpan = el('span', { text: curLangObj?.label || 'English' });
      const langDdBtn = el('button', {
        type: 'button',
        className: 'mp-dd-trigger',
        style: 'width:100%;max-width:100%;padding:11px 14px;margin-top:6px;min-height:44px;font-size:14.5px',
        'aria-haspopup': 'listbox',
        'aria-label': t('language'),
      }, [langLblSpan, el('span', { style: 'opacity:.65;font-size:12px', text: '▾' })]);
      langDdBtn.addEventListener('click', () => {
        haptic('light');
        if (typeof pageWin.__mpOpenCustomDropdown === 'function') {
          pageWin.__mpOpenCustomDropdown(
            t('language'),
            APP_LANGS.map((lg) => [lg.code, lg.label]),
            getAppLang(),
            (nextCode, nextLbl) => {
              langLblSpan.textContent = String(nextLbl);
              PR.lang = nextCode || 'en';
              savePR();
              applyPreferences();
              renderNormalSettings(true);
              toast(`${t('language')}: ${nextLbl}`);
            }
          );
        }
      });
      const langBtns = el('div', { className: 'mp-select-wrap' }, [langDdBtn]);

      box.appendChild(mkGroup('Content preferences', [
        makeToggleRow('Allow explicit content', 'Explicit content (labelled with the E tag) is playable.', PR.allowExplicit !== false, () => { PR.allowExplicit = !(PR.allowExplicit !== false); }),
        makeToggleRow('Show unplayable songs', 'Songs that aren’t available are still visible.', PR.showUnplayableSongs !== false, () => { PR.showUnplayableSongs = !(PR.showUnplayableSongs !== false); }),
        makeToggleRow('Personalised recommendations', 'Lets Spotify personalise your Home feed based on your taste.', PR.personalizedRecommendations !== false, () => { PR.personalizedRecommendations = !(PR.personalizedRecommendations !== false); }),
      ]));
      box.appendChild(mkGroup('Display & UI preferences', [
        el('div', { style: 'padding:6px 0 10px' }, [
          el('div', { className: 'setting-title', text: t('language') }),
          langBtns,
        ]),
        el('div', { style: 'padding:6px 0 10px' }, [
          el('div', { className: 'setting-title', text: 'App Interface Layout' }),
          el('div', { className: 'setting-desc', text: 'Switch between classic Spotify Encore UI and Lucent Liquid Glass UI (settings sync automatically).' }),
          uiBtns,
        ]),
        el('div', { style: 'padding:6px 0 10px' }, [
          el('div', { className: 'setting-title', text: 'Theme' }),
          thBtns,
        ]),
        makeToggleRow('AMOLED True Black', 'Use pure #000000 backgrounds in Dark mode.', Boolean(PR.amoled), () => { PR.amoled = !PR.amoled; }),
        el('div', { style: 'padding:6px 0 10px' }, [
          el('div', { className: 'setting-title', text: 'Animations' }),
          animBtns,
        ]),
        makeToggleRow('Picture in picture', 'Shrink video into a mini player when navigating.', Boolean(PR.pictureInPicture), () => { PR.pictureInPicture = !PR.pictureInPicture; }),
        makeNavRow('Home Screen Widgets', 'Vinyl Record, MUJI CD, Square Vinyl & Liquid Glass widgets', () => openWidgetCustomizerModal()),
        makeNavRow('Lyrics Settings & Providers', `Provider: ${String(PR.lyrProv || 'auto').toUpperCase()} · Mode: ${(PR.lyrDisplayMode || 'word').toUpperCase()}`, () => openLyricsChooserSheet()),
        makeToggleRow(t('autoUpdates'), 'Silently check GitHub Releases for new app versions.', PR.autoCheckUpdates !== false, () => { PR.autoCheckUpdates = !(PR.autoCheckUpdates !== false); }),
        makeNavRow(t('checkUpdates'), 'Download & install updates in-app from GitHub Releases', () => {
          if (typeof checkForAppUpdate === 'function') checkForAppUpdate(true);
        }),
        makeNavRow('Import local audio files', 'Load .mp3, .wav, .ogg, .flac, or .m4a tracks into Local Songs', () => ACT.add()),
        makeNavRow('Import entire music folder', 'Scan a device folder for offline music files', () => {
          if (pageWin.AndroidMedia?.pickLocalAudioFolder) pageWin.AndroidMedia.pickLocalAudioFolder();
          else document.getElementById('mp-folder')?.click();
        }),
      ]));
    } else if (subKey === 'privacy') {
      box.appendChild(mkGroup('Listening activity', [
        makeToggleRow('Private session', 'Temporarily hides your listening activity and pauses scrobbling.', Boolean(PR.privateSession), () => { PR.privateSession = !PR.privateSession; }, { note: 'Private sessions automatically end after 6 hours.' }),
        makeToggleRow('Listening activity', 'Your followers can see what you’re listening to in real time.', PR.listeningActivity !== false, () => { PR.listeningActivity = !(PR.listeningActivity !== false); }),
        makeToggleRow('Recently played artists', 'People can see who you recently listened to on your profile.', PR.recentlyPlayedArtists !== false, () => { PR.recentlyPlayedArtists = !(PR.recentlyPlayedArtists !== false); }),
      ]));
      box.appendChild(mkGroup('Social & Cross-Device Stats', [
        makeToggleRow('Followers and following', 'On your profile, people can see who you’re following.', PR.followersAndFollowing !== false, () => { PR.followersAndFollowing = !(PR.followersAndFollowing !== false); }),
        makeToggleRow('Public playlists', 'New playlists you create will be viewable by others by default.', PR.publicPlaylists !== false, () => { PR.publicPlaylists = !(PR.publicPlaylists !== false); }),
        makeToggleRow('Playlists appear on your profile', 'New playlists you create will be visible on your profile by default.', PR.publishPlaylistsProfile !== false, () => { PR.publishPlaylistsProfile = !(PR.publishPlaylistsProfile !== false); }),
        makeNavRow('stats.fm Integration', PR.statsfmUsername ? `Linked to @${PR.statsfmUsername}` : 'Sync streams & export JSON for stats.fm', () => openStatsfmConnectModal(() => renderNormalSettings(true))),
      ]));
      box.appendChild(mkGroup('Account Privacy', [
        makeNavRow('Account Privacy', 'Control your personal data on Spotify Privacy web page.', () => window.open('https://www.spotify.com/account/privacy/', '_blank', 'noopener'), 'spExtLink'),
        makeToggleRow('Tailored ads', 'Control how ads are targeted to you.', PR.tailoredAds !== false, () => { PR.tailoredAds = !(PR.tailoredAds !== false); }),
      ]));
    } else if (subKey === 'notifications') {
      box.appendChild(mkGroup('Where you’ll receive notifications', [
        makeToggleRow('Push', 'Receive mobile push alerts on this device.', PR.notifPush !== false, () => { PR.notifPush = !(PR.notifPush !== false); }),
        makeToggleRow('Email', 'Receive digests and updates from Spotify.', Boolean(PR.notifEmail), () => { PR.notifEmail = !PR.notifEmail; }),
      ]));
      box.appendChild(mkGroup('Music & live events', [
        makeToggleRow('New music & artist updates', 'Get updates about new music from artists you follow.', PR.notifMusicUpdates !== false, () => { PR.notifMusicUpdates = !(PR.notifMusicUpdates !== false); }),
      ]));
    } else if (subKey === 'apps') {
      box.appendChild(mkGroup('Other devices', [
        makeToggleRow('Local device visibility', 'Only devices connected to your local Wi-Fi are shown in Devices menu.', Boolean(PR.localDevicesOnly), () => { PR.localDevicesOnly = !PR.localDevicesOnly; }),
        makeToggleRow('Spotify Connect control', 'Control playback from lock screen when listening on another device.', PR.spotifyConnectBg !== false, () => { PR.spotifyConnectBg = !(PR.spotifyConnectBg !== false); }),
        makeToggleRow('Device broadcast status', 'Allows other apps on your device to show what you’re listening to.', PR.deviceBroadcastStatus !== false, () => { PR.deviceBroadcastStatus = !(PR.deviceBroadcastStatus !== false); }),
        makeNavRow('Open Devices & Audio FX Sheet', 'Adjust Equalizer, Spatial Audio & Output Device', () => openNormalDevicesAndFxSheet()),
      ]));
      const mkConnectPill = (title, desc, connected, onClick) => {
        const b = el('button', { type: 'button', className: `settings-pill-btn ${connected ? 'connected' : ''}`.trim(), text: connected ? 'Connected' : 'Connect' });
        b.addEventListener('click', onClick);
        return el('div', { className: 'setting-row' }, [
          el('div', { style: 'flex:1;min-width:0' }, [
            el('div', { className: 'setting-title', text: title }),
            el('div', { className: 'setting-desc', text: desc }),
          ]),
          b,
        ]);
      };
      box.appendChild(mkGroup('Connected apps', [
        mkConnectPill('stats.fm', PR.statsfmUsername ? `Linked as @${PR.statsfmUsername}` : 'Sync streams and export listening history for stats.fm.', Boolean(PR.statsfmUsername), () => openStatsfmConnectModal(() => renderNormalSettings(true))),
      ]));
    } else if (subKey === 'media_quality') {
      const audioQuals = [
        { value: 'Automatic', label: 'Automatic', sub: 'Adjusts based on network bandwidth' },
        { value: 'Low', label: 'Low', sub: '24 kbps • 0.2 MB/min' },
        { value: 'Normal', label: 'Normal', sub: '96 kbps • 0.6 MB/min' },
        { value: 'High', label: 'High', sub: '160 kbps • 1 MB/min' },
        { value: 'Very high', label: 'Very high', sub: '320 kbps • 2 MB/min' },
        { value: 'Lossless', label: 'Lossless', badge: 'Highest', sub: 'Up to 15.9 MB/min • Up to 24-bit/44.1 kHz • FLAC / ALAC' },
      ];
      const dsBlocked = PR.dataSaver === 'On' ? 'You can’t change this setting when Data Saver is on.' : '';
      box.appendChild(mkGroup('Audio streaming quality', [
        el('div', { className: 'setting-desc', style: 'margin-bottom:6px', text: 'Streaming at a higher audio quality uses more data.' }),
        el('div', { style: 'font-size:13px;font-weight:700;margin-top:8px', text: 'Wi-Fi streaming quality' }),
        el('div', { className: 'setting-desc', style: 'margin-bottom:4px', text: 'Choose the quality of your audio streaming when you’re on Wi-Fi.' }),
        ...makeRadioGroup(qToLabel(PR.wifiQuality), audioQuals, (val) => { PR.wifiQuality = labelToQ(val); toast(`Wi-Fi quality: ${val}`); }),
        el('div', { style: 'font-size:13px;font-weight:700;margin-top:14px', text: 'Cellular streaming quality' }),
        el('div', { className: 'setting-desc', style: 'margin-bottom:4px', text: 'Choose the quality of your audio streaming when you’re using cellular data.' }),
        ...makeRadioGroup(qToLabel(PR.cellularQuality), audioQuals, (val) => { PR.cellularQuality = labelToQ(val); toast(`Cellular quality: ${val}`); }, dsBlocked),
        makeToggleRow('Auto-adjust', 'Your Wi-Fi and cellular streaming quality adjust based on your network bandwidth.', PR.autoAdjustQuality !== false, () => { PR.autoAdjustQuality = !(PR.autoAdjustQuality !== false); }),
      ]));
    } else if (subKey === 'advertisements') {
      box.appendChild(mkGroup('Advertisements', [
        makeToggleRow('Ad-Block Shield', 'Automatically skip and mute sponsored audio & video ads.', PR.adBlock !== false, () => { PR.adBlock = !(PR.adBlock !== false); }),
        makeToggleRow('Tailored ads', 'Control how ads are targeted to you.', PR.tailoredAds !== false, () => { PR.tailoredAds = !(PR.tailoredAds !== false); }),
      ]));
    } else if (subKey === 'about') {
      box.appendChild(mkGroup('About', [
        makeNavRow('Version', 'Lucent v1.2.1 (Spotify Web 9.0.44.478)', () => toast('Version copied to clipboard'), 'spCopyAlt'),
        makeNavRow("What's New", 'View all Lucent updates and changelog', () => spnShow('whatsnew', 'settings')),
        makeNavRow('Terms of Use', '', () => window.open('https://www.spotify.com/legal/end-user-agreement/', '_blank', 'noopener'), 'spExtLink'),
        makeNavRow('Privacy Policy', '', () => window.open('https://www.spotify.com/legal/privacy-policy/', '_blank', 'noopener'), 'spExtLink'),
        makeNavRow('Cookies Policy', '', () => window.open('https://www.spotify.com/legal/cookies-policy/', '_blank', 'noopener'), 'spExtLink'),
        makeNavRow('Platform Rules', '', () => window.open('https://www.spotify.com/safetyandprivacy/platform-rules', '_blank', 'noopener'), 'spExtLink'),
        makeNavRow('Support', '', () => window.open('https://support.spotify.com/', '_blank', 'noopener'), 'spExtLink'),
      ]));
    }

    if (prevScroll > 0) {
      try { box.scrollTop = prevScroll; } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
    }
  }

  function openNormalSettingsModal() {
    ensureNormalShell();
    PR.peekWeb = true;
    if (typeof settingsRouteStack !== 'undefined') settingsRouteStack = [];
    SPN.settingsSubKey = 'root';
    SPN.settingsSearch = '';
    spnShow('settings', 'home');
  }

  function openNormalLibraryOverlay(openPlId = null) {
    ensureNormalShell();
    if (openPlId) {
      SPN.openPlId = openPlId;
      S.open = openPlId;
      const pl = openPlId === 'liked' ? null : findPlaylist(openPlId);
      if (pl?.isSpotify && getPlaylistMissingCount(pl) > 0) {
        pl._fetchAttempted = false;
        pl._forceRefetch = true;
      }
      spnShow('playlist', 'library');
    } else {
      SPN.openPlId = null;
      spnShow('library', 'library');
    }
  }

  function openNormalLyricsOverlay() {
    ensureNormalShell();
    const panel = document.getElementById('spn-lyrics');
    if (!panel) return;
    const t = getCurrentTrack();
    const [c1] = trackColors(t);
    panel.style.setProperty('--npbg', `color-mix(in srgb, ${c1 || '#4f3a75'} 72%, #121212)`);

    clearEl(panel);
    const covUrlLyr = t?.cover ? toHdCoverUrl(t.cover) : '';
    const blurLayer = el('div', {
      id: 'spn-lyr-blur',
      className: `spn-np-blur ${covUrlLyr ? 'has-img' : ''}`.trim(),
      style: covUrlLyr ? `background-image:url("${covUrlLyr.replace(/"/g, '\\"')}")` : '',
    });
    panel.appendChild(blurLayer);
    syncNormalLyricsBackdrop(t, isCurrentPaused());
    const downBtn = el('button', { type: 'button', className: 'icon-btn', 'data-sp-norm-back': '1', 'aria-label': 'Close Lyrics' }, [svgIc('spChevronDown')]);
    downBtn.addEventListener('click', () => { SPN.lyricsOpen = false; panel.classList.remove('on'); });
    const flagBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Lyrics options and providers' }, [svgIc('lyricsOpt')]);
    flagBtn.addEventListener('click', () => openLyricsChooserSheet());

    panel.appendChild(el('div', { className: 'npv-topbar' }, [
      downBtn,
      el('div', { className: 'npv-context' }, [
        el('div', { className: 'npv-context-name', id: 'spn-lyr-title', text: t ? t.title : 'Lyrics' }),
        el('div', { style: 'font-size:11px;opacity:0.75', id: 'spn-lyr-artist', text: t ? (t.artist || 'Spotify') : '' }),
      ]),
      flagBtn,
    ]));

    const lbody = el('div', { className: 'spn-lbody', id: 'spn-lbody' });
    panel.appendChild(lbody);

    const seekEl = el('div', { className: 'spn-seek' }, [el('i'), el('u')]);
    bindPointerBar(
      seekEl,
      (p) => { seeking = false; const d = getCurrentDuration(); if (d > 0) doSeek(p * d); },
      (p) => { seeking = true; previewSeekRatio(p); }
    );
    const ppBtn = el('button', { type: 'button', className: 'npv-play-btn spn-lp', 'aria-label': 'Play or pause' }, [svgIc(isCurrentPaused() ? 'spPlay' : 'spPause')]);
    ppBtn.addEventListener('click', () => togglePlayPause());
    const shareQuoteBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Share Lyric Story Card' }, [svgIc('spShareAndroid')]);
    shareQuoteBtn.addEventListener('click', () => shareLyricQuoteCard(t));

    panel.appendChild(el('div', { className: 'spn-lfoot' }, [
      seekEl,
      el('div', { className: 'spn-times' }, [el('span', { className: 'spn-cur', text: fmt(getCurrentPosition()) }), el('span', { className: 'spn-dur', text: fmt(getCurrentDuration()) })]),
      el('div', { className: 'npv-controls', style: 'margin:8px 0 0;justify-content:space-between' }, [el('span', { style: 'width:44px' }), ppBtn, shareQuoteBtn]),
    ]));

    SPN.lyricsOpen = true;
    panel.classList.add('on');
    refreshSpnSeekCache();
    updateSeekDisplay();
    if (t) {
      ensureLyricsForCurrent();
      renderLyricsTarget(lbody, {
        lineClass: 'spn-ll ln',
        crClass: 'spn-cr',
        emptyClass: 'spn-empty',
        emptyBtnClass: 'btn-primary-green',
      });
      syncLyricsHighlight(true);
      ensureLyricWordLoop();
    } else {
      lbody.appendChild(el('div', { className: 'spn-empty' }, [el('b', { text: 'No song playing' }), el('p', { text: 'Play a song to see synced lyrics.' })]));
    }
  }

  function renderNormalMini() {
    const mini = document.getElementById('spn-mini');
    if (!mini) return;
    clearEl(mini);
    const t = getCurrentTrack();
    const paused = isCurrentPaused();
    const [c1] = trackColors(t);
    mini.style.setProperty('--minibg', `color-mix(in srgb, ${c1 || '#2b3a42'} 48%, #202024)`);

    const metaBtn = el('button', { type: 'button', className: 'mini-meta' }, [
      el('div', { className: 'mini-title', text: t ? t.title : 'Tap a song to play' }),
      el('div', { className: 'mini-artist', text: t ? (t.artist || 'Spotify') : 'Your library & Spotify ready' }),
    ]);
    metaBtn.addEventListener('click', (e) => { e.stopPropagation(); openNormalNP(); });

    const devBtn = el('button', {
      type: 'button',
      className: `icon-btn ${hasNonFlatAudioDsp() ? 'active-green' : 'subdued'}`.trim(),
      style: 'width:34px;height:34px',
      'aria-label': 'Devices & Audio',
    }, [svgIc('spDevices')]);
    devBtn.addEventListener('click', (e) => { e.stopPropagation(); openNormalDevicesAndFxSheet(); });

    const saveEl = spnSaveBtn(t?.id);

    const ppBtn = el('button', { type: 'button', className: 'icon-btn spn-lp', style: 'width:36px;height:36px', 'aria-label': paused ? 'Play' : 'Pause' }, [svgIc(paused ? 'spPlay' : 'spPause')]);
    ppBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlayPause(); });

    mini.appendChild(makeSpnCover(t?.title || '♪', t?.cover || '', t?.id || 'mini'));
    mini.appendChild(metaBtn);
    mini.appendChild(el('div', { className: 'mini-actions' }, [devBtn, saveEl, ppBtn]));
    mini.appendChild(el('div', { className: 'mini-progress-track' }, [el('div', { className: 'mini-progress-fill' })]));
    mini.onclick = () => openNormalNP();
    _spnMiniBarNode = null;
    updateSeekDisplay();
  }

  function openNormalNP() {
    ensureNormalShell();
    renderNormalNP();
    SPN.npOpen = true;
    document.getElementById('spn-np')?.classList.add('on');
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => updateSeekDisplay());
  }

  function closeNormalNP() {
    SPN.npOpen = false;
    document.getElementById('spn-np')?.classList.remove('on');
  }

  function renderNormalNP() {
    const np = document.getElementById('spn-np');
    if (!np) return;
    const t = getCurrentTrack();
    const paused = isCurrentPaused();
    const [c1] = trackColors(t);
    np.style.setProperty('--npbg', `color-mix(in srgb, ${c1 || '#3d2c5e'} 65%, #121212)`);
    if (t && !IS_DESKTOP_EXT && typeof ensureSpotifyCanvasForCurrent === 'function') {
      ensureSpotifyCanvasForCurrent({ probeOnly: PR.mobileCanvaEnabled === false });
    }
    const cvProbe = typeof getCanvasVideoInfoForCurrent === 'function' ? getCanvasVideoInfoForCurrent({ ignoreToggle: true }) : { hasVideo: false, src: '' };
    const hasSpnCanvaVid = Boolean(PR.mobileCanvaEnabled !== false && cvProbe && cvProbe.hasVideo);
    np.classList.toggle('canvas-on', Boolean(hasSpnCanvaVid && !paused));
    clearEl(np);
    const covUrl = t?.cover || '';
    const blurBg = el('div', {
      className: `spn-np-blur ${covUrl ? 'has-img' : ''}`.trim(),
      style: covUrl ? `background-image:url("${covUrl.replace(/"/g, '\\"')}")` : '',
    });
    np.appendChild(blurBg);

    const downBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Close Now Playing' }, [svgIc('spChevronDown')]);
    downBtn.addEventListener('click', closeNormalNP);

    const ctxPl = S.activeContextUri ? getAllPlaylists().find((p) => p.uri === S.activeContextUri) : null;
    const ctxLabel = S.activeContextUri?.includes(':collection')
      ? 'Liked Songs'
      : (ctxPl?.name || (t?.source === 'local' ? 'Local Songs' : 'Lucent'));

    const moreBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Track options' }, [svgIc('spMoreAndroid')]);
    moreBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    moreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openNormalTrackSheet(t);
    });

    np.appendChild(el('div', { className: 'npv-topbar' }, [
      downBtn,
      el('div', { className: 'npv-context' }, [
        el('div', { className: 'npv-context-label', text: 'PLAYING FROM PLAYLIST' }),
        el('div', { className: 'npv-context-name', text: ctxLabel }),
      ]),
      moreBtn,
    ]));

    const artWrap = el('div', { className: 'npv-art-stage' }, [makeSpnCover(t?.title || '♪', t?.cover || '', t?.id || 'np')]);
    artWrap.querySelector('.spn-c').style.width = '100%';
    artWrap.querySelector('.spn-c').style.height = '100%';
    if (hasSpnCanvaVid) {
      const spVid = cvProbe?.el || null;
      const vidSrc = cvProbe?.directUrl || cvProbe?.src || '';
      if (vidSrc || spVid) {
        // Full-screen Canva video with smooth gradient fade behind the entire Normal UI player
        const bgWrap = el('div', { className: 'spn-npv-canva-bg' });
        const cvVid = el('video', { autoplay: '1', muted: '1', loop: '1', playsinline: '1', preload: 'auto' });
        cvVid.muted = true;
        cvVid.loop = true;
        cvVid.playsInline = true;
        const showVid = () => bgWrap.classList.add('ready');
        cvVid.addEventListener('playing', showVid, { once: true });
        cvVid.addEventListener('loadeddata', showVid, { once: true });
        const tryAttachSpn = () => {
          try {
            if (spVid && typeof spVid.captureStream === 'function' && !cvVid.srcObject) {
              cvVid.removeAttribute('src');
              cvVid.srcObject = spVid.captureStream();
              if (spVid.paused && !paused) spVid.play().catch(() => { });
              cvVid.play().then(showVid).catch(() => { });
              return true;
            }
          } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
          return false;
        };
        cvVid.addEventListener('error', tryAttachSpn);
        if (vidSrc && !vidSrc.startsWith('blob:')) cvVid.src = vidSrc;
        else if (!tryAttachSpn() && vidSrc) cvVid.src = vidSrc;
        bgWrap.appendChild(cvVid);
        np.appendChild(bgWrap);
        artWrap.classList.add('has-full-canva');
        if (!paused) try { cvVid.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
      }
    }
    attachHorizontalSwipeSkip(artWrap);
    np.appendChild(artWrap);
    refreshSpnSeekCache();

    const artRowKids = [];
    if (t?.explicit) {
      const exp = svgIc('spExplicit');
      exp.style.width = '15px';
      exp.style.height = '15px';
      artRowKids.push(exp);
    }
    artRowKids.push(el('span', { text: t ? (t.artist || 'Spotify') : '' }));
    const artTap = el('div', { className: 'npv-track-artist-row' }, artRowKids);
    if (t?.artist && !isInvalidArtistName(t.artist)) {
      artTap.addEventListener('click', () => {
        closeNormalNP();
        const leadArtist = t.artist.split(',')[0].trim();
        openNormalArtistView(leadArtist, { uri: t.artistUri || '', name: leadArtist });
      });
    }

    np.appendChild(el('div', { className: 'npv-track-row' }, [
      el('div', { className: 'npv-track-meta' }, [
        el('div', { className: 'npv-track-title', text: t ? t.title : 'Not playing' }),
        artTap,
      ]),
      spnSaveBtn(t?.id),
    ]));

    const seekBar = el('div', { className: 'spn-seek', id: 'spn-np-seek' }, [el('i'), el('u')]);
    bindPointerBar(
      seekBar,
      (p) => { seeking = false; const d = getCurrentDuration(); if (d > 0) doSeek(p * d); },
      (p) => { seeking = true; previewSeekRatio(p); }
    );
    np.appendChild(seekBar);
    np.appendChild(el('div', { className: 'spn-times' }, [
      el('span', { className: 'spn-cur', text: fmt(getCurrentPosition()) }),
      el('span', { className: 'spn-dur', text: fmt(getCurrentDuration()) }),
    ]));

    const shufMode = S.shuffleMode || 'off';
    const shufBtn = el('button', {
      type: 'button',
      className: `npv-ctrl-btn ${shufMode !== 'off' ? 'active' : ''}`.trim(),
      'data-spn-np-shuf': shufMode,
      style: shufMode === 'smart' ? 'color:#4aa3ff' : '',
      'aria-label': SHUFFLE_LABELS[shufMode],
    }, [svgIc(shufMode === 'smart' ? 'spShuffleSmart' : 'spShuffle')]);
    shufBtn.addEventListener('click', () => { cycleShuffleMode(); renderNormalNP(); });

    const prevBtn = el('button', { type: 'button', className: 'npv-ctrl-btn', 'aria-label': 'Previous' }, [svgIc('spSkipBack')]);
    prevBtn.addEventListener('click', () => step(-1));
    const bigPpBtn = el('button', { type: 'button', className: 'npv-play-btn spn-lp', 'aria-label': paused ? 'Play' : 'Pause' }, [svgIc(paused ? 'spPlay' : 'spPause')]);
    bigPpBtn.addEventListener('click', () => togglePlayPause());
    const nextBtn = el('button', { type: 'button', className: 'npv-ctrl-btn', 'aria-label': 'Next' }, [svgIc('spSkipForward')]);
    nextBtn.addEventListener('click', () => step(1));
    const repMode = S.rep || 0;
    const repBtn = el('button', {
      type: 'button',
      className: `npv-ctrl-btn ${repMode > 0 ? 'active' : ''}`.trim(),
      'aria-label': 'Repeat',
    }, [svgIc(repMode === 2 ? 'spRepeatOnce' : 'spRepeat')]);
    repBtn.addEventListener('click', () => { ACT.rep(); renderNormalNP(); });
    np.appendChild(el('div', { className: 'npv-controls' }, [shufBtn, prevBtn, bigPpBtn, nextBtn, repBtn]));

    const devText = (PR.eqPreset && PR.eqPreset !== 'flat') ? `This Phone · EQ ${PR.eqPreset.toUpperCase()}` : 'This Phone';
    const devBtn = el('button', { type: 'button', className: 'npv-device-pill', 'aria-label': 'Connect to a device' }, [
      svgIcSize('spDevices', 18),
      el('span', { text: devText }),
    ]);
    devBtn.addEventListener('click', () => openNormalDevicesAndFxSheet());

    const shBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Share' }, [svgIcSize('spShareAndroid', 20)]);
    shBtn.addEventListener('click', () => openNormalShareSheet(t));
    const lyrQuickBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': 'Lyrics' }, [svgIcSize('quote', 19)]);
    lyrQuickBtn.addEventListener('click', () => openNormalLyricsOverlay());
    const qBtn = el('button', { type: 'button', className: 'icon-btn', id: 'spn-np-queue-btn', 'aria-label': 'Queue' }, [svgIcSize('spQueue', 20)]);
    qBtn.addEventListener('click', () => openNormalQueue());
    np.appendChild(el('div', { className: 'npv-bottom-utils' }, [
      devBtn,
      el('div', { style: 'display:flex;gap:6px;align-items:center' }, [lyrQuickBtn, shBtn, qBtn]),
    ]));

    if (PR.showLyricsPreview !== false) {
      const expBtn = el('button', { type: 'button', 'aria-label': 'Expand lyrics' }, [svgIc('expand')]);
      const prevEl = el('div', { className: 'spn-lyr-prev', id: 'spn-np-lyr-prev' });
      renderNormalNpLyricsPreview(prevEl, activeLyricIdx, 'Tap to view synced lyrics');
      const lyrBox = el('div', { className: 'npv-lyrics-card', id: 'spn-np-lyr-box' }, [
        el('div', { className: 'npv-lyrics-head' }, [el('span', { text: 'Lyrics' }), expBtn]),
        prevEl,
      ]);
      lyrBox.addEventListener('click', () => openNormalLyricsOverlay());
      np.appendChild(lyrBox);
    }

    // About the artist & Credits cards inside NPV scroll (synced with real artist data!)
    if (t && t.artist && !isInvalidArtistName(t.artist)) {
      const leadArtist = t.artist.split(',')[0].trim();
      const cacheKey = normalizeArtistKey(leadArtist) || leadArtist.toLowerCase();
      const cachedArt = artistInfoCache.get(cacheKey);
      const isFol = isArtistFollowed(leadArtist);
      const artAvatar = makeSpnCover(leadArtist, cachedArt?.image || t.cover || '', leadArtist);
      artAvatar.style.width = '48px';
      artAvatar.style.height = '48px';
      artAvatar.style.borderRadius = '50%';
      artAvatar.style.flexShrink = '0';
      const lstText = cachedArt?.monthlyListeners
        ? `${Number(cachedArt.monthlyListeners).toLocaleString()} monthly listeners`
        : 'Verified Artist';
      const folBtn = el('button', { type: 'button', className: `follow-pill ${isFol ? 'following' : ''}`.trim(), text: isFol ? 'Following' : 'Follow' });
      folBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFollowArtist(leadArtist);
        renderNormalNP();
      });
      const bioEl = el('div', { style: 'font-size:13px;color:#d8d8d8;line-height:1.4', text: cachedArt?.bio || `${leadArtist} · Verified Artist` });
      const lstSub = el('div', { style: 'font-size:12px;color:var(--text-subdued)', text: lstText });
      const aboutCard = el('div', { className: 'npv-card', role: 'button', tabindex: '0' }, [
        el('div', { style: 'font-size:15px;font-weight:700;margin-bottom:12px', text: 'About the artist' }),
        el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px' }, [
          el('div', { style: 'display:flex;align-items:center;gap:10px;min-width:0' }, [
            artAvatar,
            el('div', { style: 'min-width:0' }, [
              el('div', { style: 'font-weight:700;font-size:15px;display:flex;align-items:center;gap:5px' }, [
                el('span', { text: leadArtist }),
                el('span', { style: 'color:#3d91f4;display:inline-flex' }, [svgIcSize('spVerified', 14)]),
              ]),
              lstSub,
            ]),
          ]),
          folBtn,
        ]),
        bioEl,
      ]);
      aboutCard.addEventListener('click', () => {
        closeNormalNP();
        openNormalArtistView(leadArtist, cachedArt || { uri: t.artistUri || '', name: leadArtist });
      });
      np.appendChild(aboutCard);
      if (!cachedArt && typeof fetchArtistDetails === 'function') {
        fetchArtistDetails(t).then((info) => {
          if (!info || !aboutCard.parentNode) return;
          if (info.monthlyListeners) lstSub.textContent = `${Number(info.monthlyListeners).toLocaleString()} monthly listeners`;
          if (info.bio) bioEl.textContent = info.bio;
          if (info.image && !artAvatar.querySelector('img')) {
            clearEl(artAvatar);
            artAvatar.appendChild(el('img', { src: info.image, alt: leadArtist, style: 'width:100%;height:100%;object-fit:cover' }));
          }
        }).catch(() => { });
      }
    }

    if (t) {
      const credCard = el('div', { className: 'npv-card', role: 'button', tabindex: '0' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px' }, [
          el('span', { style: 'font-size:15px;font-weight:700', text: 'Credits' }),
          el('span', { style: 'font-size:12px;font-weight:700;color:var(--green)', text: 'Show all' }),
        ]),
        el('div', { style: 'font-size:13.5px;font-weight:700;margin-bottom:2px', text: t.artist || 'Spotify Artist' }),
        el('div', { style: 'font-size:12px;color:var(--text-subdued);margin-bottom:10px', text: 'Main Artist' }),
        el('div', { style: 'font-size:13.5px;font-weight:700;margin-bottom:2px', text: t.album || 'Studio Release' }),
        el('div', { style: 'font-size:12px;color:var(--text-subdued)', text: 'Album / Production' }),
      ]);
      credCard.addEventListener('click', () => openNormalCreditsSheet(t));
      np.appendChild(credCard);
    }

    updateSeekDisplay();
  }

  function syncNormalPlayButtons(paused) {
    document.querySelectorAll('#spn-shell .spn-lp').forEach((btn) => {
      clearEl(btn);
      btn.appendChild(svgIc(paused ? 'spPlay' : 'spPause'));
    });
  }

  let lastNormalMiniSig = '';
  let lastNormalNpSig = '';
  let lastAdScanTs = 0;

  function syncNormalLyricsBackdrop(t, paused) {
    const panel = document.getElementById('spn-lyrics');
    const blurLayer = document.getElementById('spn-lyr-blur');
    if (!panel || !blurLayer) return;
    const track = t || getCurrentTrack();
    const isPaused = typeof paused === 'boolean' ? paused : isCurrentPaused();
    const [c1] = trackColors(track);
    panel.style.setProperty('--npbg', `color-mix(in srgb, ${c1 || '#4f3a75'} 72%, #121212)`);
    const covUrlLyr = track?.cover ? toHdCoverUrl(track.cover) : '';
    blurLayer.style.backgroundImage = covUrlLyr ? `url("${covUrlLyr.replace(/"/g, '\\"')}")` : '';
    const lyrCvProbe = (PR.mobileCanvaEnabled !== false && typeof getCanvasVideoInfoForCurrent === 'function')
      ? getCanvasVideoInfoForCurrent({ ignoreToggle: false })
      : { hasVideo: false };
    const spVidL = lyrCvProbe?.el || null;
    const vidUrlL = lyrCvProbe?.directUrl || lyrCvProbe?.src || '';
    const hasCanva = Boolean(lyrCvProbe && lyrCvProbe.hasVideo && (vidUrlL || spVidL));
    const sig = hasCanva ? `${track?.id || ''}|${vidUrlL || 'stream'}` : '';
    let lyrVid = blurLayer.querySelector('.spn-canva-lyr-vid');
    if (!hasCanva) {
      if (lyrVid) {
        try { lyrVid.pause(); lyrVid.srcObject = null; lyrVid.removeAttribute('src'); lyrVid.load(); } catch (_mpErr) {}
        lyrVid.remove();
      }
      blurLayer.classList.remove('has-canva-vid');
      blurLayer.classList.toggle('has-img', Boolean(covUrlLyr));
      return;
    }
    if (!lyrVid || lyrVid.dataset.sig !== sig) {
      if (lyrVid) {
        try { lyrVid.pause(); lyrVid.srcObject = null; lyrVid.removeAttribute('src'); lyrVid.load(); } catch (_mpErr) {}
        lyrVid.remove();
      }
      lyrVid = el('video', { className: 'spn-canva-lyr-vid', autoplay: '1', muted: '1', loop: '1', playsinline: '1', preload: 'auto', 'data-sig': sig });
      lyrVid.muted = true;
      lyrVid.loop = true;
      lyrVid.playsInline = true;
      try { lyrVid.crossOrigin = 'anonymous'; } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
      const markCanvaReady = () => blurLayer.classList.add('has-canva-vid');
      lyrVid.addEventListener('loadeddata', markCanvaReady, { once: true });
      lyrVid.addEventListener('playing', markCanvaReady, { once: true });
      const attachStreamLyr = () => {
        try {
          if (spVidL && typeof spVidL.captureStream === 'function' && !lyrVid.srcObject) {
            lyrVid.removeAttribute('src');
            lyrVid.srcObject = spVidL.captureStream();
            if (spVidL.paused && !isPaused) spVidL.play().catch(() => { });
            lyrVid.play().then(markCanvaReady).catch(() => { });
            return true;
          }
        } catch (_mpErr) { mpLogWarn("09_normal_ui", _mpErr); }
        return false;
      };
      lyrVid.addEventListener('error', attachStreamLyr);
      if (vidUrlL && !vidUrlL.startsWith('blob:')) lyrVid.src = vidUrlL;
      else if (!attachStreamLyr() && vidUrlL) lyrVid.src = vidUrlL;
      blurLayer.appendChild(lyrVid);
      if (lyrVid.readyState >= 2) markCanvaReady();
    }
    blurLayer.classList.add('has-img');
    if (isPaused) { try { lyrVid.pause(); } catch (_) {} }
    else { try { if (lyrVid.paused) lyrVid.play().catch(() => { }); } catch (_) {} }
  }
  pageWin.__mpSyncNormalLyricsBackdrop = () => {
    if (SPN.lyricsOpen) syncNormalLyricsBackdrop(getCurrentTrack(), isCurrentPaused());
  };

  function syncNormalShellOnTrackUpdate(t, paused) {
    const shell = document.getElementById('spn-shell');
    if (shell) shell.classList.toggle('playing', !paused);

    const miniSig = `${t?.id || ''}|${t?.title || ''}|${t?.artist || ''}|${t?.cover || ''}|${Boolean(t && S.liked.has(t.id))}`;
    if (miniSig !== lastNormalMiniSig || !document.querySelector('#spn-mini .mini-meta')) {
      lastNormalMiniSig = miniSig;
      renderNormalMini();
    }
    if (SPN.npOpen) {
      const spnCv = typeof getCanvasVideoInfoForCurrent === 'function' ? getCanvasVideoInfoForCurrent({ ignoreToggle: true }) : { src: '' };
      const npSig = `${miniSig}|${S.shuffleMode || 'off'}|${S.rep || 0}|${sleepEndOfTrack ? 'eot' : (S.sleep || 0)}|${S.activeContextUri || ''}|${PR.mobileCanvaEnabled !== false ? '1' : '0'}|${spnCv?.src || ''}`;
      if (npSig !== lastNormalNpSig || !document.getElementById('spn-np-seek')) {
        lastNormalNpSig = npSig;
        renderNormalNP();
      }
    }
    document.querySelectorAll('#spn-shell .spn-track[data-track-id]').forEach((row) => {
      const isCur = Boolean(t && row.dataset.trackId === t.id);
      row.classList.toggle('cur', isCur);
      const eq = row.querySelector('.play-eq');
      if (eq) {
        eq.classList.toggle('show', isCur);
        eq.classList.toggle('paused', isCur && paused);
      }
    });
    if (SPN.lyricsOpen) {
      const lyrTitle = document.getElementById('spn-lyr-title');
      const lyrArtist = document.getElementById('spn-lyr-artist');
      if (lyrTitle) lyrTitle.textContent = t ? t.title : 'Lyrics';
      if (lyrArtist) lyrArtist.textContent = t ? (t.artist || 'Spotify') : '';
      syncNormalLyricsBackdrop(t, paused);
    }
    if (SPN.queueOpen && typeof renderNormalQueue === 'function') {
      renderNormalQueue();
    }
    syncNormalPlayButtons(paused);
  }

  function renderNormalShellAll() {
    ensureNormalShell();
    spnShow(SPN.view || 'home');
    lastNormalMiniSig = '';
    renderNormalMini();
    if (SPN.npOpen) {
      lastNormalNpSig = '';
      renderNormalNP();
    }
  }

  let spnInitialRendered = false;
  function refreshNormalSpotifyOverlays() {
    if (!PR.peekWeb) return;
    ensureNormalShell();
    if (!spnInitialRendered) {
      spnInitialRendered = true;
      renderNormalShellAll();
    }
    const now = Date.now();
    if (now - lastAdScanTs > 6000) {
      lastAdScanTs = now;
      removeSpotifyAdElements();
    }
  }

  function installNormalSpotifyFixes() {
    if (normalFixesInstalled) return;
    normalFixesInstalled = true;
    if (PR.peekWeb) refreshNormalSpotifyOverlays();
  }

