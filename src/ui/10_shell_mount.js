  /* ================== MOUNT CHORDLY ROOT SHELL ================== */
  function bindPointerBar(barEl, cb, onPreview = null) {
    if (!barEl) return;
    let active = false;
    let lastPct = 0;
    let lastCommitTs = 0;
    const computePct = (e) => {
      const r = typeof barEl.getBoundingClientRect === 'function' ? barEl.getBoundingClientRect() : { left: 0, width: 0 };
      if (!r.width || r.width <= 2) return null;
      return Math.min(1, Math.max(0, (Number(e.clientX || 0) - r.left) / r.width));
    };
    barEl.addEventListener('pointerdown', (e) => {
      const nextPct = computePct(e);
      if (nextPct === null) return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      active = true;
      if (typeof barEl.setPointerCapture === 'function' && e.pointerId !== undefined) {
        try { barEl.setPointerCapture(e.pointerId); } catch (_mpErr) { mpLogWarn("10_shell_mount", _mpErr); }
      }
      barEl.classList.add('hot');
      lastPct = nextPct;
      if (typeof onPreview === 'function') onPreview(lastPct);
      else cb(lastPct);
      lastCommitTs = Date.now();
    });
    let dragRafPending = false;
    barEl.addEventListener('pointermove', (e) => {
      if (!active) return;
      const nextPct = computePct(e);
      if (nextPct === null) return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      lastPct = nextPct;
      if (typeof onPreview === 'function') {
        if (!dragRafPending) {
          dragRafPending = true;
          const runPrev = () => {
            dragRafPending = false;
            if (active) onPreview(lastPct);
          };
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(runPrev);
          else runPrev();
        }
      } else {
        const now = Date.now();
        if (now - lastCommitTs > 80) {
          lastCommitTs = now;
          cb(lastPct);
        }
      }
    });
    const end = (e) => {
      if (!active) return;
      if (e) e.stopPropagation();
      active = false;
      barEl.classList.remove('hot');
      cb(lastPct);
    };
    barEl.addEventListener('pointerup', end);
    barEl.addEventListener('pointercancel', end);
  }

  function mountRootUI() {
    if (rootMounted || document.getElementById('mp-root')) {
      rootMounted = true;
      return;
    }
    if (!document.body) return;
    rootMounted = true;

    let pendingUploadPlId = '';
    const fileInput = el('input', {
      id: 'mp-file',
      type: 'file',
      accept: 'audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac,.opus',
      multiple: 'multiple',
      style: 'display:none',
    });
    const folderInput = el('input', {
      id: 'mp-folder',
      type: 'file',
      webkitdirectory: 'webkitdirectory',
      directory: 'directory',
      multiple: 'multiple',
      style: 'display:none',
    });
    pageWin.__mpOnNativeFolderPicked = (jsonStr) => {
      try {
        const list = JSON.parse(jsonStr || '[]');
        if (!Array.isArray(list) || !list.length) {
          toast('No audio files found in selected folder');
          return;
        }
        const addedIds = [];
        for (const item of list) {
          if (!item || !item.src) continue;
          const cleanTitle = String(item.title || 'Local Track').trim();
          const cleanArtist = String(item.artist || 'Local Folder').trim();
          const id = 'loc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          const trObj = upsertTrack({
            id,
            uri: '',
            title: cleanTitle,
            artist: cleanArtist,
            album: 'Local Songs',
            cover: '',
            dur: Number(item.dur || 0),
            source: 'local',
            src: item.src,
          });
          S.downloadedIds.add(trObj.id);
          addedIds.push(trObj.id);
        }
        saveLocalMeta();
        renderAllViews();
        if (addedIds.length) playIds(addedIds, 0);
        toast(`Imported ${addedIds.length} songs from folder ✓`);
      } catch {
        toast('Could not import folder');
      }
    };
    folderInput.addEventListener('change', async () => {
      const audioExtRe = /\.(mp3|m4a|flac|wav|ogg|aac|opus|alac|aiff)$/i;
      const files = Array.from(folderInput.files || []).filter((f) => String(f.type || '').startsWith('audio/') || audioExtRe.test(f.name || ''));
      if (!files.length) { toast('No audio files found in folder'); folderInput.value = ''; return; }
      const addedIds = [];
      for (const f of files.slice(0, 150)) {
        const cleanTitle = (f.name || 'Local Track').replace(/\.[^.]+$/, '');
        const parts = cleanTitle.split(' - ');
        const trTitle = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanTitle;
        const trArtist = parts.length > 1 ? parts[0].trim() : 'Local Folder';
        const id = 'loc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        const src = URL.createObjectURL(f);
        const trObj = upsertTrack({ id, uri: '', title: trTitle, artist: trArtist, album: 'Local Songs', cover: '', dur: 0, source: 'local', src });
        await idbPutTrack({ id: trObj.id, title: trObj.title, artist: trObj.artist, blob: f });
        addedIds.push(trObj.id);
      }
      folderInput.value = '';
      renderAllViews();
      if (addedIds.length) playIds(addedIds, 0);
      toast(`Imported ${addedIds.length} folder song${addedIds.length > 1 ? 's' : ''}`);
    });
    pageWin.__mpPendingUploadPlId = (plId) => { pendingUploadPlId = plId || ''; };
    fileInput.addEventListener('change', async () => {
      const files = Array.from(fileInput.files || []);
      if (!files.length) { pendingUploadPlId = ''; return; }
      const targetPlId = pendingUploadPlId;
      pendingUploadPlId = '';
      const addedIds = [];
      for (const f of files) {
        const cleanTitle = (f.name || 'Local Track').replace(/\.[^.]+$/, '');
        const parts = cleanTitle.split(' - ');
        const trTitle = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanTitle;
        const trArtist = parts.length > 1 ? parts[0].trim() : 'Local file';
        const id = 'loc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        const src = URL.createObjectURL(f);
        const trObj = upsertTrack({ id, uri: '', title: trTitle, artist: trArtist, album: 'Local Songs', cover: '', dur: 0, source: 'local', src });
        try {
          const probe = new Audio();
          probe.preload = 'metadata';
          probe.src = src;
          probe.addEventListener('loadedmetadata', () => {
            if (isFinite(probe.duration) && probe.duration > 0) {
              trObj.dur = probe.duration;
              renderAllViews();
            }
          }, { once: true });
        } catch (_mpErr) { mpLogWarn("10_shell_mount", _mpErr); }
        await idbPutTrack({ id, title: trTitle, artist: trArtist, blob: f });
        addedIds.push(id);
      }
      fileInput.value = '';
      if (targetPlId && targetPlId !== 'local_songs') {
        if (targetPlId === 'liked') {
          for (const tid of addedIds) S.liked.add(tid);
          saveLocalMeta();
        } else {
          const tpl = findPlaylist(targetPlId);
          if (tpl) {
            for (const tid of addedIds) {
              const tObj = getTrack(tid);
              if (tObj) await addTrackToTargetPlaylist(tpl, tObj);
            }
          }
        }
      }
      renderAllViews();
      if (!targetPlId && addedIds.length) playIds(addedIds, 0);
      toast(`Uploaded ${addedIds.length} local song${addedIds.length > 1 ? 's' : ''}`);
    });

    if (IS_DESKTOP_EXT) {
      const modalWrap = el('div', { className: 'ch-modal', id: 'ch-modal' }, [
        el('div', { className: 'ch-modal-card', id: 'ch-modal-card' }),
      ]);
      modalWrap.addEventListener('click', (e) => {
        if (e.target === modalWrap) closeModal();
      });
      const extHostRoot = el('div', { id: 'mp-root', 'data-ext-host': '1' }, [
        fileInput,
        folderInput,
        modalWrap,
        el('div', { className: 'toast', id: 'toast' }),
      ]);
      document.body.appendChild(extHostRoot);
      applyPreferences();
      return;
    }

    const scrollBox = el('div', { id: 'scroll' }, [
      el('div', { id: 'view' }),
      el('div', { style: 'height:190px' }),
    ]);

    const mppBtn = el('button', { type: 'button', className: 'player-btn', id: 'mpp', 'aria-label': 'Play or pause' }, [svgIc('play')]);
    mppBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlayPause(); });
    const mnxBtn = el('button', { type: 'button', className: 'player-btn btn-next', id: 'mnx', 'aria-label': 'Next Track' }, [svgIc('ff')]);
    mnxBtn.addEventListener('click', (e) => { e.stopPropagation(); step(1); });

    const miniBtn = el('div', { className: 'dock-player', id: 'mini', role: 'button', tabindex: '0' }, [
      el('div', { className: 'cv', id: 'mth', 'data-l': '♪' }),
      el('div', { className: 'player-meta t' }, [
        el('div', { className: 'player-title', id: 'mt', text: 'Not playing' }),
        el('div', { className: 'player-artist', id: 'ma', text: 'Tap a song' }),
      ]),
      el('div', { className: 'player-controls' }, [mppBtn, mnxBtn]),
    ]);
    let miniSwipeTs = 0;
    miniBtn.addEventListener('click', (e) => {
      if (Date.now() - miniSwipeTs < 340) return;
      if (e.target && e.target.closest('.player-controls')) return;
      openFull();
    });
    attachHorizontalSwipeSkip(miniBtn, () => { miniSwipeTs = Date.now(); });

    const navIndicator = el('div', { className: 'nav-indicator', id: 'navIndicator' });
    const tabsNav = el('nav', { className: 'dock-nav-pill liquid-glass', id: 'tabs', 'aria-label': 'Primary Navigation' }, [
      navIndicator,
      ...[
        ['home', 'Home', 'home'],
        ['explore', 'Explore', 'grid'],
        ['radio', 'Radio', 'radio'],
        ['lib', 'Library', 'lib'],
        ['search', 'Search', 'search'],
      ].map(([tKey, label, iconName], idx) =>
        el('button', {
          type: 'button',
          className: `nav-tab ${tKey === 'home' ? 'is-active on' : ''}`.trim(),
          'data-index': String(idx),
          'data-t': tKey,
          'aria-label': label,
          style: ((tKey === 'radio' && !PR.showRadioTab) || (tKey === 'explore' && PR.hideExploreTab)) ? 'display:none' : '',
        }, [svgIc(iconName), el('span', { text: label })])
      ),
    ]);

    const liquidDock = el('div', { className: 'liquid-dock', id: 'liquidDock' }, [
      miniBtn,
      tabsNav,
    ]);

    const grabBtn = el('button', { type: 'button', className: 'grab', id: 'close', 'aria-label': 'Close' });
    grabBtn.addEventListener('click', closeFull);

    const starBtn = el('button', { type: 'button', className: 'rb', id: 'star', 'aria-label': 'Favorite' }, [svgIc('star')]);
    starBtn.addEventListener('click', () => ACT.like());

    const moreBtn = el('button', { type: 'button', className: 'rb', id: 'more', 'aria-label': 'More' }, [
      svgIc('dots', 'd'),
      svgIc('share', 'sh so'),
    ]);
    moreBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    moreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const f = document.getElementById('full');
      if (!f) return;
      if (f.classList.contains('fs')) {
        const cur = getCurrentTrack();
        if (cur) ACT.share_track_id({ id: cur.id });
        return;
      }
      if (!f.classList.contains('menu-o')) {
        buildPopMenu();
      }
      f.classList.toggle('menu-o');
      resetIdleTimer(true);
    });

    const scrim = el('div', { className: 'scrim', id: 'scrim' });
    scrim.addEventListener('click', () => document.getElementById('full')?.classList.remove('menu-o'));
    const popMenu = el('div', { className: 'menu', id: 'pop' });

    const clBtn = el('button', { type: 'button', className: 'cl', id: 'cl' });
    clBtn.addEventListener('click', () => setMode('lyr'));

    const seekBar = el('div', { className: 'bar', id: 'seek' }, [el('i', { className: 'fill' })]);
    bindPointerBar(
      seekBar,
      (p) => {
        seeking = false;
        const dur = getCurrentDuration();
        if (dur > 0) doSeek(p * dur);
      },
      (p) => {
        seeking = true;
        previewSeekRatio(p);
      }
    );

    const prevBtn = el('button', { type: 'button', className: 'ib', id: 'prev', 'aria-label': 'Previous' }, [svgIc('rw')]);
    prevBtn.addEventListener('click', () => step(-1));
    const ppBtn = el('button', { type: 'button', className: 'ib', id: 'pp', 'aria-label': 'Play or pause' }, [
      el('span', { className: 'pp play', id: 'pp-ic' }, [svgIc('play')]),
    ]);
    ppBtn.addEventListener('click', () => togglePlayPause());
    const nextBtn = el('button', { type: 'button', className: 'ib', id: 'next', 'aria-label': 'Next' }, [svgIc('ff')]);
    nextBtn.addEventListener('click', () => step(1));

    const volBar = el('div', { className: 'bar', id: 'vol' }, [
      el('i', { className: 'fill', style: `transform:scaleX(${Math.max(0, Math.min(1, Number(PR.vol ?? 1)))})` }),
    ]);
    bindPointerBar(volBar, (p) => {
      volDragging = true;
      PR.vol = p;
      savePR();
      const vf = volBar.querySelector('.fill');
      if (vf) vf.style.transform = `scaleX(${p})`;
      setVolumePct(p * 100);
      volDragging = false;
    });

    const blBtn = el('button', { type: 'button', className: 'ib', id: 'bl', 'aria-label': 'Lyrics' }, [svgIc('quote')]);
    blBtn.addEventListener('click', () => setMode('lyr'));
    const initShufMode = S.shuffleMode || 'off';
    const bshufBtn = el('button', {
      type: 'button',
      className: `ib ${initShufMode !== 'off' ? 'on' : ''}`.trim(),
      id: 'bshuf',
      'data-shuf-mode': initShufMode,
      style: initShufMode === 'smart' ? 'color:#4aa3ff' : (initShufMode === 'shuffle' ? 'color:var(--ac, #1ed760)' : ''),
      'aria-label': SHUFFLE_LABELS[initShufMode] || 'No Shuffle',
    }, [svgIc(initShufMode === 'smart' ? 'spShuffleSmart' : 'spShuffle')]);
    bshufBtn.addEventListener('click', () => cycleShuffleMode());
    const initRepMode = S.rep || 0;
    const brepBtn = el('button', {
      type: 'button',
      className: `ib ${initRepMode > 0 ? 'on' : ''}`.trim(),
      id: 'brep',
      'data-rep': String(initRepMode),
      style: initRepMode > 0 ? 'color:var(--ac, #1ed760)' : '',
      'aria-label': ['Repeat off', 'Repeat all', 'Repeat one'][initRepMode] || 'Repeat off',
      title: ['Repeat off', 'Repeat all', 'Repeat one'][initRepMode] || 'Repeat off',
    }, [svgIc(initRepMode === 2 ? 'spRepeatOnce' : 'spRepeat')]);
    brepBtn.addEventListener('click', () => ACT.rep());
    const bqBtn = el('button', { type: 'button', className: 'ib', id: 'bq', 'aria-label': 'Queue' }, [svgIc('list')]);
    bqBtn.addEventListener('click', () => setMode('q'));

    const faEl = el('p', { id: 'fa', text: '', style: 'cursor:pointer' });
    faEl.addEventListener('click', () => {
      const curT = getCurrentTrack();
      if (curT && curT.artist && !isInvalidArtistName(curT.artist)) {
        closeFull();
        openArtistPage(curT.artist.split(',')[0].trim(), { uri: curT.artistUri || '', name: curT.artist.split(',')[0].trim() });
      }
    });
    const mkIconRaw = (paths) => {
      const s = document.createElementNS(SVG_NS, 'svg');
      s.setAttribute('viewBox', '0 0 24 24');
      s.setAttribute('fill', 'none');
      s.setAttribute('stroke', 'currentColor');
      s.setAttribute('stroke-width', '2');
      s.setAttribute('stroke-linecap', 'round');
      s.setAttribute('stroke-linejoin', 'round');
      paths.forEach(([tag, attrs]) => s.appendChild(buildSvgChild([tag, attrs])));
      return s;
    };
    const bcTransBtn = el('button', {
      type: 'button',
      id: 'mp-lyr-trans-btn',
      className: `mp-bc-lyr-btn ${PR.lyrTranslate ? 'on' : ''}`.trim(),
      'aria-label': 'Translate lyrics to English',
      title: 'Translate to English',
    }, [mkIconRaw([['path', { d: 'm5 8 6 6' }], ['path', { d: 'm4 14 6-6 2-3' }], ['path', { d: 'M2 5h12' }], ['path', { d: 'M7 2h1' }], ['path', { d: 'm22 22-5-10-5 10' }], ['path', { d: 'M14 18h6' }]])]);
    bcTransBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const fullHost = document.getElementById('full');
      if (!fullHost || !fullHost.classList.contains('open') || fullHost.dataset.m !== 'lyr' || fullHost.classList.contains('fs') || S.mode !== 'lyr') {
        return;
      }
      haptic('light');
      PR.lyrTranslate = !PR.lyrTranslate;
      if (PR.lyrTranslate) PR.lyrRomanize = false;
      savePR();
      renderLyricsStage(getCurrentTrack());
      if (PR.lyrTranslate && currentLyricsKey && LY.length) ensureGoogleTranslationForLyrics(currentLyricsKey, LY);
      resetIdleTimer(true);
      toast(PR.lyrTranslate ? 'Translated to English' : 'Translation off');
    });
    const bcLyrStatus = el('span', { className: 'mp-bc-lyr-pill', id: 'mp-lyr-status-lbl', text: '' });
    const bcLyrFloatBar = el('div', { className: 'mp-bc-lyr-float', id: 'mp-bc-lyr-float' }, [
      bcLyrStatus,
      bcTransBtn,
    ]);

    const lgSvgNode = (() => {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('id', 'mp-lg-svg');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0';
      const defs = document.createElementNS(SVG_NS, 'defs');
      const flt = document.createElementNS(SVG_NS, 'filter');
      flt.setAttribute('id', 'mp-lg-filter');
      flt.setAttribute('x', '-8%');
      flt.setAttribute('y', '-8%');
      flt.setAttribute('width', '116%');
      flt.setAttribute('height', '116%');
      flt.setAttribute('color-interpolation-filters', 'sRGB');
      const turb = document.createElementNS(SVG_NS, 'feTurbulence');
      turb.setAttribute('type', 'fractalNoise');
      turb.setAttribute('baseFrequency', '0.008 0.015');
      turb.setAttribute('numOctaves', '1');
      turb.setAttribute('seed', '7');
      turb.setAttribute('result', 'noise');
      const blurN = document.createElementNS(SVG_NS, 'feGaussianBlur');
      blurN.setAttribute('in', 'noise');
      blurN.setAttribute('stdDeviation', '4');
      blurN.setAttribute('result', 'smoothNoise');
      const disp = document.createElementNS(SVG_NS, 'feDisplacementMap');
      disp.setAttribute('id', 'mp-lg-disp');
      disp.setAttribute('in', 'SourceGraphic');
      disp.setAttribute('in2', 'smoothNoise');
      disp.setAttribute('scale', '16');
      disp.setAttribute('xChannelSelector', 'R');
      disp.setAttribute('yChannelSelector', 'G');
      flt.appendChild(turb);
      flt.appendChild(blurN);
      flt.appendChild(disp);
      defs.appendChild(flt);
      svg.appendChild(defs);
      return svg;
    })();

    const fullEl = el('div', { className: 'full', id: 'full', 'data-m': 'art' }, [
      el('div', { className: 'mp-port-canva-bg', id: 'mp-port-canva-bg' }),
      el('div', { className: 'f-blur-bg', id: 'f-blur-bg' }),
      el('div', { className: 'glow' }),
      grabBtn,
      el('p', { className: 'pf', text: 'Lucent' }),
      el('div', { className: 'hd' }, [
        el('div', { className: 'cv', id: 'art', 'data-l': '♪' }),
        el('div', { className: 'tx' }, [
          el('div', null, [el('h2', { id: 'ft', text: 'Not playing' }), faEl]),
          starBtn,
          moreBtn,
        ]),
      ]),
      el('div', { className: 'f-glass', id: 'f-glass' }),
      scrim,
      popMenu,
      el('div', { className: 'mp-land-canva-bg', id: 'mp-land-canva-bg' }),
      el('div', { className: 'mp-land-canva', id: 'mp-land-canva' }),
      el('div', { className: 'mid' }, [
        clBtn,
        el('div', { className: 'pane lyr', id: 'lyr' }),
        el('div', { className: 'pane q', id: 'q' }),
        bcLyrFloatBar,
      ]),
      el('div', { className: 'foot' }, [
        seekBar,
        el('div', { className: 'tm' }, [el('span', { id: 'cur', text: '0:00' }), el('span', { id: 'rem', text: '-0:00' })]),
        el('div', { className: 'ctl' }, [prevBtn, ppBtn, nextBtn]),
        el('div', { className: 'vr' }, [svgIc('vl'), volBar, svgIc('vh')]),
        el('div', { className: 'bt' }, [blBtn, bshufBtn, brepBtn, bqBtn]),
        el('p', { className: 'dev', id: 'dev', text: '', style: 'display:none' }),
      ]),
    ]);

    // ONLY real user touch/click/key wakes the hidden player controls; auto-scroll & pointermove never wake them
    ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => {
      fullEl.addEventListener(ev, () => resetIdleTimer(true), { passive: true });
    });

    attachHorizontalSwipeSkip(
      fullEl,
      () => { },
      (e) => Boolean(e?.target && !e.target.closest('#seek, #vol, .bar, .menu, .lyr, .q, .rb, .ib'))
    );

    // Swipe down on grab / player header to close full player
    let fsStartY = 0;
    fullEl.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches[0] && e.target && e.target.closest('.grab, .hd, .pf')) {
        fsStartY = e.touches[0].clientY;
      } else {
        fsStartY = 0;
      }
    }, { passive: true });
    fullEl.addEventListener('touchend', (e) => {
      if (fsStartY && e.changedTouches && e.changedTouches[0] && e.changedTouches[0].clientY - fsStartY > 75) {
        closeFull();
      }
      fsStartY = 0;
    }, { passive: true });

    const modalWrap = el('div', { className: 'ch-modal', id: 'ch-modal' }, [
      el('div', { className: 'ch-modal-card', id: 'ch-modal-card' }),
    ]);
    modalWrap.addEventListener('click', (e) => {
      if (e.target === modalWrap) closeModal();
    });

    const app = el('div', { id: 'app' }, [
      lgSvgNode,
      scrollBox,
      liquidDock,
      fullEl,
      modalWrap,
      el('div', { className: 'toast', id: 'toast' }),
    ]);

    // Dual-spring Liquid Glass bottom bar physics (from Liquid glass bottom bar.html, demand-driven for 0% idle CPU)
    const rafFn = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
    const P = { x: 0, v: 0, to: 0 };
    const L = { x: 4, v: 0, to: 4 };
    let dockSel = 0;
    let dockDrag = false;
    let dockDragMoved = false;
    let dockPointerStartX = 0;
    let dockRafId = 0;
    let dockLastTs = 0;
    let lastScrollY = 0;
    const dockEase = (u, v) => {
      const t = Math.min(1, Math.max(0, (P.x - u) / (v - u)));
      return t * t * (3 - 2 * t);
    };
    const dockStep = (s, k, c, dt) => {
      s.v += (k * (s.to - s.x) - c * s.v) * dt;
      s.x += s.v * dt;
    };
    let cachedDockW = 0;
    const readDockW = () => {
      const w = liquidDock.clientWidth;
      if (w > 120) cachedDockW = w;
      return cachedDockW || Math.min(398, (window.innerWidth || 390) - 32);
    };
    const getVisibleDockTabs = () => Array.from(tabsNav.querySelectorAll('button.nav-tab')).filter((b) => b.style.display !== 'none');
    const getTabWidth = (vis) => {
      const W = cachedDockW || readDockW();
      const count = Math.max(1, vis.length);
      return (W - 8) / count;
    };
    let lastVisCache = [];
    let lastDockKey = '';
    const renderDockFrame = (forceRefresh = false) => {
      if (forceRefresh || !lastVisCache.length) lastVisCache = getVisibleDockTabs();
      if (forceRefresh || !cachedDockW) readDockW();
      const vis = lastVisCache;
      const count = Math.max(1, vis.length);
      const W = cachedDockW || Math.min(398, (window.innerWidth || 390) - 32);
      const a = dockEase(0.0, 0.48);
      const b = dockEase(0.26, 0.90);
      const tw = (W - 8) / count;
      const mix = (x, y, t) => x + (y - x) * t;
      const collapsedH = PR.dockCompact ? 42 : 48;
      const expandedH = PR.dockCompact ? 48 : 56;
      const stretch = Math.min(16, Math.abs(L.v) * 0.02);
      const curKey = `${a.toFixed(3)}|${b.toFixed(3)}|${L.x.toFixed(1)}|${stretch.toFixed(1)}|${W}|${count}|${dockDrag ? 1 : 0}`;
      if (!forceRefresh && curKey === lastDockKey) return;
      lastDockKey = curKey;

      tabsNav.style.width = `${mix(W, collapsedH, a).toFixed(1)}px`;
      tabsNav.style.height = `${mix(expandedH, collapsedH, a).toFixed(1)}px`;
      miniBtn.style.left = `${mix(mix(0, 12, a), collapsedH + 8, b).toFixed(1)}px`;
      miniBtn.style.width = `${Math.max(100, mix(mix(W, W - 24, a), W - collapsedH - 8, b)).toFixed(1)}px`;
      miniBtn.style.bottom = `${mix(mix(expandedH + 6, collapsedH + 6, a), 0, b).toFixed(1)}px`;
      mnxBtn.style.opacity = String(Math.max(0, 1 - a * 1.4).toFixed(2));
      mnxBtn.style.transform = `scale(${(1 - a * 0.35).toFixed(2)})`;
      mnxBtn.style.width = a > 0.92 ? '0px' : `${(40 * (1 - a)).toFixed(1)}px`;
      mnxBtn.style.pointerEvents = a > 0.7 ? 'none' : '';
      const keepIdx = Math.max(0, vis.findIndex((btn) => btn.dataset.t === 'search'));
      vis.forEach((btn, i) => {
        const keep = i === keepIdx;
        const wNow = keep ? mix(tw, collapsedH, a) : tw;
        const xNow = keep ? mix(4 + i * tw, 0, a) : 4 + i * tw;
        btn.style.width = `${wNow.toFixed(1)}px`;
        btn.style.left = `${xNow.toFixed(1)}px`;
        btn.style.opacity = keep ? '1' : String(Math.max(0, 1 - a * 1.9).toFixed(2));
        // Dead-center the magnifying glass SVG vertically inside the circle as label fades out
        const svgEl = btn.firstElementChild;
        const lbl = btn.lastElementChild;
        if (keep && svgEl && lbl && svgEl !== lbl) {
          svgEl.style.transform = `translate3d(0, ${(a * 7).toFixed(1)}px, 0)`;
        }
        if (lbl) {
          lbl.style.opacity = String(Math.max(0, 1 - a * 2.2).toFixed(2));
          lbl.style.transform = `translate3d(0, ${(a * 6).toFixed(1)}px, 0)`;
        }
      });
      navIndicator.style.width = `${Math.max(12, tw + stretch).toFixed(1)}px`;
      navIndicator.style.transform = `translate3d(${(L.x - stretch / 2).toFixed(1)}px, 0, 0) scale(${dockDrag ? 1.10 : 1})`;
      navIndicator.style.opacity = String(Math.max(0, 1 - a * 3).toFixed(2));
    };
    const wakeDockLoop = () => {
      if (dockRafId) return;
      pageWin.__mpDockAnimating = true;
      // Measure once before loop starts (zero reflow inside rAF!)
      lastVisCache = getVisibleDockTabs();
      readDockW();
      dockLastTs = performance.now ? performance.now() : Date.now();
      const tick = (t) => {
        const nowTs = t || Date.now();
        const dt = Math.min(0.032, Math.max(0.001, (nowTs - dockLastTs) / 1000 || 0.016));
        dockLastTs = nowTs;
        for (let i = 0; i < 3; i++) {
          dockStep(P, 260, 28, dt / 3);
          dockStep(L, 680, 38, dt / 3);
        }
        renderDockFrame(false);
        const moving =
          dockDrag ||
          Math.abs(P.to - P.x) > 0.003 ||
          Math.abs(P.v) > 0.008 ||
          Math.abs(L.to - L.x) > 0.25 ||
          Math.abs(L.v) > 0.8;
        if (moving) {
          dockRafId = rafFn(tick);
        } else {
          P.x = P.to; P.v = 0;
          L.x = L.to; L.v = 0;
          renderDockFrame(false);
          dockRafId = 0;
          pageWin.__mpDockAnimating = false;
        }
      };
      dockRafId = rafFn(tick);
    };
    const selectDockIdx = (idx, snap = false) => {
      const vis = getVisibleDockTabs();
      if (!vis.length) return;
      lastVisCache = vis;
      readDockW();
      dockSel = Math.max(0, Math.min(vis.length - 1, idx));
      const tw = getTabWidth(vis);
      L.to = 4 + dockSel * tw;
      if (snap) { L.x = L.to; L.v = 0; renderDockFrame(true); }
      else wakeDockLoop();
    };
    pageWin.__mpDockCtrl = {
      setCollapsed(collapsed) {
        P.to = collapsed ? 1 : 0;
        liquidDock.classList.toggle('is-morphed', Boolean(collapsed));
        app.classList.toggle('col', Boolean(collapsed));
        wakeDockLoop();
      },
      syncActive(tabKey, snap = false) {
        const vis = getVisibleDockTabs();
        lastVisCache = vis;
        const idx = vis.findIndex((b) => b.dataset.t === tabKey);
        if (idx >= 0) selectDockIdx(idx, snap);
        else renderDockFrame(true);
      },
      relayout(snap = false) {
        cachedDockW = 0;
        lastVisCache = getVisibleDockTabs();
        readDockW();
        const curIdx = lastVisCache.findIndex((b) => b.dataset.t === (S.view || 'home'));
        selectDockIdx(curIdx >= 0 ? curIdx : 0, snap);
        renderDockFrame(true);
      },
    };

    scrollBox.addEventListener('scroll', () => {
      lastChordlyScrollTs = Date.now();
      const s = scrollBox.scrollTop || 0;
      const d = s - lastScrollY;
      if (s < 20 || d < -4) {
        if (P.to !== 0) pageWin.__mpDockCtrl.setCollapsed(false);
      } else if (d > 4 && s > 40) {
        if (P.to !== 1) pageWin.__mpDockCtrl.setCollapsed(true);
      }
      lastScrollY = s;
    }, { passive: true });

    const pointerTabAt = (e) => {
      const vis = getVisibleDockTabs();
      const tw = getTabWidth(vis);
      const rect = tabsNav.getBoundingClientRect ? tabsNav.getBoundingClientRect() : { left: 0 };
      return Math.max(0, Math.min(vis.length - 1, (Number(e.clientX || 0) - rect.left - 4) / tw - 0.5));
    };
    tabsNav.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (P.x > 0.5) {
        pageWin.__mpDockCtrl.setCollapsed(false);
        return;
      }
      dockDrag = true;
      dockDragMoved = false;
      dockPointerStartX = Number(e.clientX || 0);
      if (typeof tabsNav.setPointerCapture === 'function' && e.pointerId !== undefined) {
        try { tabsNav.setPointerCapture(e.pointerId); } catch (_mpErr) { mpLogWarn("10_shell_mount", _mpErr); }
      }
      const idx = Math.round(pointerTabAt(e));
      selectDockIdx(idx);
    });
    tabsNav.addEventListener('pointermove', (e) => {
      if (!dockDrag) return;
      if (Math.abs(Number(e.clientX || 0) - dockPointerStartX) > 6) dockDragMoved = true;
      const vis = getVisibleDockTabs();
      L.to = 4 + pointerTabAt(e) * getTabWidth(vis);
      wakeDockLoop();
    });
    const finishDockDrag = () => {
      if (!dockDrag) return;
      dockDrag = false;
      const vis = getVisibleDockTabs();
      const tw = getTabWidth(vis);
      const targetIdx = Math.max(0, Math.min(vis.length - 1, Math.round((L.to - 4) / tw)));
      selectDockIdx(targetIdx);
      const targetBtn = vis[targetIdx];
      if (targetBtn && targetBtn.dataset.t) {
        haptic('light');
        go(targetBtn.dataset.t);
      }
    };
    tabsNav.addEventListener('pointerup', finishDockDrag);
    tabsNav.addEventListener('pointercancel', finishDockDrag);
    tabsNav.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    tabsNav.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dockDragMoved) { dockDragMoved = false; return; }
      if (P.x > 0.5) {
        pageWin.__mpDockCtrl.setCollapsed(false);
        return;
      }
      const tabBtn = e.target && e.target.closest ? e.target.closest('[data-t]') : null;
      if (tabBtn && tabBtn.dataset.t && tabBtn.dataset.t !== S.view) {
        haptic('light');
        go(tabBtn.dataset.t);
      }
    });
    window.addEventListener('resize', () => {
      if (pageWin.__mpDockCtrl) pageWin.__mpDockCtrl.relayout(true);
    }, { passive: true });
    miniBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    miniBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

    app.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('#tabs')) return;
      const tabBtn = e.target && e.target.closest ? e.target.closest('[data-t]') : null;
      if (tabBtn && !tabBtn.closest('#ch-modal')) {
        haptic('light');
        go(tabBtn.dataset.t);
      }
    });

    const root = el('div', { id: 'mp-root' }, [fileInput, folderInput, app]);
    document.body.appendChild(root);
    initMotionEngine();
    attachElasticPull(scrollBox, () => {
      loadSpotifyData(true);
      toast('Refreshing library…');
    });
    applyPreferences();
    go(S.view || 'home');
    // Double-tap album cover in Now Playing to Like/Unlike with animated heart burst
    const artElBind = document.getElementById('art');
    if (artElBind && !artElBind.dataset.dblLikeBound) {
      artElBind.dataset.dblLikeBound = '1';
      let lastArtTapTs = 0;
      artElBind.addEventListener('click', (e) => {
        const fullEl = document.getElementById('full');
        if (!fullEl || !fullEl.classList.contains('open') || fullEl.getAttribute('data-m') !== 'art') return;
        const now = Date.now();
        if (now - lastArtTapTs < 320) {
          lastArtTapTs = 0;
          const cur = getCurrentTrack();
          if (!cur) return;
          const willLike = !S.liked.has(cur.id);
          ACT.toggle_like_id({ id: cur.id });
          haptic('medium');
          if (willLike) {
            const burst = el('div', { className: 'mp-heart-burst', 'aria-hidden': 'true' }, [svgIc('spHeartActive')]);
            artElBind.appendChild(burst);
            burst.addEventListener('animationend', () => burst.remove(), { once: true });
            setTimeout(() => { try { burst.remove(); } catch (_err) { /* ignore */ } }, 780);
          }
          e.stopPropagation();
        } else {
          lastArtTapTs = now;
        }
      });
    }

    if (pageWin.__mpDockCtrl) pageWin.__mpDockCtrl.relayout(true);
    updateUI();
  }

