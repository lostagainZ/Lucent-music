  /* ================== CHORDLY VIEWS (HOME / EXPLORE / LIB / SEARCH) ================== */
  let coverFlowIndex = 0;

  function buildCoverFlowCarousel() {
    const srcMode = PR.coverFlowSource || 'recent';
    let items = [];
    let labelText = 'Recently Played';

    if (srcMode === 'playlists') {
      labelText = 'Your Playlists';
      items = (S.spPl || []).map((p) => ({
        kind: 'playlist',
        id: p.id,
        uri: p.uri,
        title: p.name || 'Playlist',
        sub: p.owner || `${p.count || 0} songs`,
        cover: p.cover || '',
        raw: p,
      }));
    } else if (srcMode === 'liked') {
      labelText = 'Liked Songs';
      const likedIds = Array.from(S.liked || []);
      items = likedIds.map((id) => getTrack(id)).filter(Boolean).map((t) => ({
        kind: 'track',
        id: t.id,
        uri: t.uri,
        title: t.title || 'Song',
        sub: t.artist || '',
        cover: t.cover || '',
        raw: t,
      }));
    } else {
      labelText = 'Recently Played';
      const recentIds = (S.spRecent && S.spRecent.length ? S.spRecent : S.tracks.map((t) => t.id)).slice(0, 40);
      items = recentIds.map((id) => getTrack(id)).filter(Boolean).map((t) => ({
        kind: 'track',
        id: t.id,
        uri: t.uri,
        title: t.title || 'Song',
        sub: t.artist || '',
        cover: t.cover || '',
        raw: t,
      }));
    }

    if (!items.length && S.spHomeShelves && S.spHomeShelves.length) {
      const shItems = S.spHomeShelves.flatMap((sh) => sh.items || []).slice(0, 12);
      items = shItems.map((it) => ({
        kind: it.type === 'playlist' ? 'playlist' : 'shelf',
        id: it.id,
        uri: it.uri,
        title: it.title || it.name || 'Featured',
        sub: it.subtitle || it.kicker || '',
        cover: it.cover || '',
        raw: it,
      }));
    }

    if (!items.length) return null;
    if (coverFlowIndex >= items.length) coverFlowIndex = Math.max(0, items.length - 1);

    const wrap = el('div', { className: 'cf-wrap' });
    const badgeLbl = el('span', { className: 'cf-hd-lbl', text: labelText });
    const srcPill = el('span', { style: 'font-size:11.5px;color:var(--mut,#b3b3b3);font-weight:600', text: `${coverFlowIndex + 1} / ${items.length}` });
    wrap.appendChild(el('div', { className: 'cf-hd' }, [badgeLbl, srcPill]));

    const stage = el('div', { className: 'cf-stage' });
    const capTitle = el('b', { text: items[coverFlowIndex]?.title || '' });
    const capSub = el('small', { text: items[coverFlowIndex]?.sub || '' });
    const capBox = el('div', { className: 'cf-cap' }, [capTitle, capSub]);

    const cardCache = new Map();
    const getOrMakeCard = (idx) => {
      if (cardCache.has(idx)) return cardCache.get(idx);
      const item = items[idx];
      const card = el('div', { className: 'cf-card', 'data-idx': String(idx), style: `border-radius:${Number(PR.uiCardRadius || 18)}px` }, [
        item.cover
          ? el('img', { src: item.cover, alt: item.title, loading: 'lazy' })
          : el('div', { className: 'cf-card-fb', text: (item.title || '♪').charAt(0).toUpperCase() }),
      ]);
      card.addEventListener('click', async () => {
        haptic('light');
        if (idx !== coverFlowIndex) {
          coverFlowIndex = idx;
          layoutCards();
          return;
        }
        if (item.kind === 'playlist' && item.raw) {
          const targetPl = item.raw;
          let plIds = Array.isArray(targetPl.ids) ? [...targetPl.ids] : [];
          const missingCnt = typeof getPlaylistMissingCount === 'function' ? getPlaylistMissingCount(targetPl) : 0;
          const expectedCnt = Number(targetPl.count || 0);
          const needsFetch = Boolean(targetPl.isSpotify && (!targetPl._tracksLoaded || missingCnt > 0 || (expectedCnt > 0 && plIds.length < expectedCnt)));
          if (needsFetch) {
            toast(`Loading all songs from ${targetPl.name || 'playlist'}…`);
            const fetchedIds = await fetchSpotifyPlaylistTracks(targetPl);
            if (Array.isArray(fetchedIds) && fetchedIds.length) plIds = fetchedIds;
            else plIds = Array.isArray(targetPl.ids) ? [...targetPl.ids] : plIds;
          }
          const fullQueueIds = (plIds || []).filter(Boolean);
          if (fullQueueIds.length) {
            const startIdx = (S.shuffleMode && S.shuffleMode !== 'off') ? ((Math.random() * fullQueueIds.length) | 0) : 0;
            playIds(fullQueueIds, startIdx, { contextUri: targetPl.uri || null });
            if (targetPl.isSpotify && AUTH.accessToken) {
              hydrateMissingTracksByIds(fullQueueIds, AUTH.accessToken, 200);
            }
            toast(`Playing ${fullQueueIds.length} songs · ${targetPl.name || 'Playlist'}`);
          } else if (targetPl.uri) {
            startSpotifyPlayback({ id: targetPl.id, uri: targetPl.uri, title: targetPl.name || 'Playlist', cover: targetPl.cover || '', contextUri: targetPl.uri });
          } else {
            toast('Playlist has no playable songs yet');
          }
        } else if (item.kind === 'track' && item.raw) {
          playOneOffTrack(item.raw);
        } else if (item.raw && item.raw.uri) {
          startSpotifyPlayback({ id: item.id, uri: item.uri, title: item.title, cover: item.cover });
        }
      });
      cardCache.set(idx, card);
      return card;
    };

    const prevArrow = el('button', { type: 'button', className: 'cf-arrow prev', 'aria-label': 'Previous', text: '‹' });
    const nextArrow = el('button', { type: 'button', className: 'cf-arrow next', 'aria-label': 'Next', text: '›' });
    prevArrow.addEventListener('click', (e) => {
      e.stopPropagation();
      haptic('light');
      coverFlowIndex = (coverFlowIndex - 1 + items.length) % items.length;
      layoutCards();
    });
    nextArrow.addEventListener('click', (e) => {
      e.stopPropagation();
      haptic('light');
      coverFlowIndex = (coverFlowIndex + 1) % items.length;
      layoutCards();
    });
    stage.appendChild(prevArrow);
    stage.appendChild(nextArrow);

    let cfTouchX = 0;
    stage.addEventListener('touchstart', (e) => {
      cfTouchX = e.touches && e.touches[0] ? e.touches[0].clientX : 0;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!cfTouchX || !e.changedTouches || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - cfTouchX;
      cfTouchX = 0;
      if (Math.abs(dx) > 36) {
        haptic('light');
        coverFlowIndex = dx < 0
          ? (coverFlowIndex + 1) % items.length
          : (coverFlowIndex - 1 + items.length) % items.length;
        layoutCards();
      }
    }, { passive: true });

    function layoutCards() {
      const cur = items[coverFlowIndex] || items[0];
      capTitle.textContent = cur.title || '';
      capSub.textContent = cur.sub || '';
      srcPill.textContent = `${coverFlowIndex + 1} / ${items.length}`;
      const minI = Math.max(0, coverFlowIndex - 4);
      const maxI = Math.min(items.length - 1, coverFlowIndex + 4);
      for (const [kIdx, card] of cardCache.entries()) {
        if (kIdx < minI || kIdx > maxI) {
          if (card.parentNode === stage) card.remove();
        }
      }
      for (let i = minI; i <= maxI; i++) {
        const card = getOrMakeCard(i);
        if (card.parentNode !== stage) stage.insertBefore(card, prevArrow);
        const diff = i - coverFlowIndex;
        const absD = Math.abs(diff);
        if (absD > 3) {
          card.style.opacity = '0';
          card.style.pointerEvents = 'none';
          card.style.zIndex = '1';
          card.style.transform = `translate3d(${diff * 60}px, 0, -240px) scale(0.5)`;
          continue;
        }
        const tx = diff === 0 ? 0 : (diff > 0 ? 74 + (absD - 1) * 44 : -(74 + (absD - 1) * 44));
        const tz = diff === 0 ? 0 : -(65 + (absD - 1) * 55);
        const ry = diff === 0 ? 0 : (diff > 0 ? -34 : 34);
        const sc = diff === 0 ? 1 : Math.max(0.64, 0.85 - (absD - 1) * 0.12);
        const op = diff === 0 ? 1 : Math.max(0.28, 0.86 - (absD - 1) * 0.25);
        card.style.opacity = String(op);
        card.style.pointerEvents = 'auto';
        card.style.zIndex = String(10 - absD);
        card.style.transform = `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
      }
    }
    layoutCards();

    wrap.appendChild(stage);
    wrap.appendChild(capBox);
    return wrap;
  }

  function renderHomeView(view) {
    view.appendChild(el('header', null, [el('h1', { text: 'Home' }), makeAvatarButton()]));

    if (AUTH.isAnonymous === true && !S.guestDismissed) {
      const signBtn = el('button', { type: 'button', className: 'ch-btn', style: 'padding:8px 14px;font-size:13px', text: 'Sign in' });
      signBtn.addEventListener('click', () => startSpotifyLoginFlow());
      view.appendChild(
        el('div', { className: 'ch-banner' }, [
          el('div', null, [
            el('b', { style: 'display:block;font-size:15px', text: 'Connect Spotify' }),
            el('small', { style: 'color:var(--mut)', text: 'Stream your playlists & songs' }),
          ]),
          signBtn,
        ])
      );
    }

    const shelfItems = S.spHomeShelves.flatMap((sh) => sh.items || []);
    const shelfAlbums = shelfItems.filter((it) => it && (it.kind === 'album' || it.type === 'album' || String(it.uri || '').includes(':album:')));
    const shelfPlaylists = shelfItems.filter((it) => it && (it.kind === 'playlist' || it.type === 'playlist' || String(it.uri || '').includes(':playlist:')));

    // Quick 2-column Jump Back In tiles so Home feels rich immediately
    const qbiCandidates = [
      ...(S.liked.size ? [{ kind: 'liked', id: 'liked', name: 'Liked Songs', cover: '', isLiked: true }] : []),
      ...S.spPl.slice(0, 6).map((p) => ({ kind: 'playlist', id: p.id, uri: p.uri, name: p.name, cover: p.cover })),
      ...shelfAlbums.slice(0, 4).map((a) => ({ kind: 'album', id: a.id, uri: a.uri, name: a.name || a.title, cover: a.cover || a.image, subtitle: a.subtitle })),
    ];
    const seenQbi = new Set();
    const qbiItems = [];
    for (const q of qbiCandidates) {
      const qk = q.id || q.uri || q.name;
      if (!qk || seenQbi.has(qk)) continue;
      seenQbi.add(qk);
      qbiItems.push(q);
      if (qbiItems.length >= 6) break;
    }
    if (qbiItems.length >= 2) {
      const qbiGrid = el('div', { className: 'mp-qbi-grid' });
      for (const qi of qbiItems) {
        const tileCv = qi.isLiked
          ? el('div', { className: 'cv', style: 'background:linear-gradient(135deg,#450af5,#c4efd9);display:grid;place-items:center;font-size:20px;color:#fff' }, ['♥'])
          : makeCv({ title: qi.name, cover: qi.cover, artist: qi.subtitle || '' }, 'eager-img');
        const tileBtn = el('button', { type: 'button', className: 'mp-qbi-tile' }, [
          tileCv,
          el('b', { text: qi.name }),
        ]);
        tileBtn.addEventListener('click', () => {
          haptic('light');
          if (qi.isLiked) { S.open = 'liked'; go('lib'); return; }
          if (qi.kind === 'playlist' && findPlaylist(qi.id)) {
            S.openCatalogPage = null; S.openArtist = null; S.open = qi.id; go('lib'); return;
          }
          openCatalogEntryByMode(qi, false);
        });
        qbiGrid.appendChild(tileBtn);
      }
      view.appendChild(qbiGrid);
    }

    const defaultOrder = ['coverflow', 'toppicks', 'recents', 'artists', 'albums'];
    const order = Array.isArray(PR.homeSections) && PR.homeSections.length
      ? [...new Set([...PR.homeSections, ...defaultOrder])]
      : defaultOrder;
    const hiddenSet = new Set(Array.isArray(PR.hiddenHomeSections) ? PR.hiddenHomeSections : []);

    const appendSection = {
      coverflow() {
        const cfNode = buildCoverFlowCarousel();
        if (cfNode) view.appendChild(cfNode);
      },
      toppicks() {
        view.appendChild(el('h3', { text: 'Top Picks for You' }));
        const topScroll = el('div', { className: 'hs' });
        const stationBtn = el('button', { type: 'button', className: 'pc st', 'data-s': '1' }, [
          el('p', null, [
            el('small', { text: 'Made for You' }),
            el('b', { text: 'Your Mix Station' }),
          ]),
        ]);
        stationBtn.addEventListener('click', () => {
          haptic('light');
          const ids = S.tracks.map((t) => t.id);
          if (!ids.length && S.spPl.length) {
            const pl = S.spPl[0];
            startSpotifyPlayback({ id: pl.id, uri: pl.uri, title: pl.name, cover: pl.cover });
            return;
          }
          if (!ids.length) return toast('Sign in or add local songs first');
          for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
          }
          playIds(ids, 0);
          toast('Station started');
        });
        topScroll.appendChild(stationBtn);
        const heroCandidates = [
          ...shelfItems.filter((it) => it && !it.isArtist).slice(0, 10),
          ...S.spPl.slice(0, 6).map((p) => ({ id: p.id, uri: p.uri, name: p.name, subtitle: p.owner || 'Playlist', cover: p.cover, kicker: 'Playlist', type: 'playlist' })),
          ...S.tracks.slice(0, 6).map((t) => ({ id: t.id, uri: t.uri, title: t.title, subtitle: t.artist, cover: t.cover, type: 'track', kicker: 'Song', source: t.source })),
        ];
        const seenHero = new Set();
        let heroCount = 0;
        for (const item of heroCandidates) {
          const hk = item.uri || item.id || item.name || item.title;
          if (!hk || seenHero.has(hk)) continue;
          seenHero.add(hk);
          topScroll.appendChild(makeShelfItemCard(item, { square: false, eager: heroCount < 3 }));
          heroCount++;
          if (heroCount >= 12) break;
        }
        if (heroCount > 0) view.appendChild(topScroll);
      },
      recents() {
        view.appendChild(el('h3', { text: 'Recents' }));
        const recentIds = S.spRecent.length ? S.spRecent : S.tracks.slice(0, 8).map((t) => t.id);
        const recentTracks = recentIds.map((id) => getTrack(id)).filter(Boolean).slice(0, 8);
        if (recentTracks.length) {
          for (const tr of recentTracks) {
            view.appendChild(makeChordlyRow(tr, { oneOff: true }));
          }
        } else if (AUTH.isAnonymous === true) {
          view.appendChild(
            el('p', { style: 'color:var(--mut);font-size:15px', text: 'Sign in above or add local audio in Library.' })
          );
        } else {
          view.appendChild(buildSkeletonRows(4));
        }
      },
      artists() {
        view.appendChild(el('h3', { text: 'Popular Artists' }));
        const artScroll = el('div', { className: 'hs' });
        const topArtMap = new Map();
        for (const a of shelfItems.filter((it) => it && (it.isArtist || it.kind === 'artist'))) {
          const aName = String(a.name || '').trim();
          if (isInvalidArtistName(aName)) continue;
          const k = normalizeArtistKey(aName) || aName.toLowerCase();
          if (!topArtMap.has(k)) topArtMap.set(k, { name: aName, uri: a.uri || '', cover: a.cover || '', isRealPfp: Boolean(a.cover) });
          if (topArtMap.size >= 12) break;
        }
        for (const t of S.tracks) {
          const aName = String(t.artist || '').split(',')[0].trim();
          if (isInvalidArtistName(aName)) continue;
          const k = normalizeArtistKey(aName) || aName.toLowerCase();
          if (!topArtMap.has(k)) {
            const cached = artistInfoCache.get(k);
            const realPfp = (cached && !cached.imageIsFallback && cached.image) ? cached.image : '';
            topArtMap.set(k, { name: aName, uri: cached?.uri || t.artistUri || '', cover: realPfp, isRealPfp: Boolean(realPfp) });
          }
          if (topArtMap.size >= 12) break;
        }
        const missingPfps = [];
        for (const aItem of topArtMap.values()) {
          const avatarInner = el('div', {
            className: aItem.cover ? '' : 'mp-skel-circle',
            style: 'width:88px;height:88px;border-radius:50%;overflow:hidden;margin:0 auto 4px;background:rgba(128,128,140,.22);display:grid;place-items:center;font-weight:800;font-size:26px;color:#fff;box-shadow:0 6px 16px rgba(0,0,0,.22)',
          }, aItem.cover
            ? [el('img', { src: aItem.cover, alt: aItem.name, loading: 'eager', decoding: 'async', style: 'width:100%;height:100%;object-fit:cover' })]
            : []);
          if (!aItem.cover) missingPfps.push({ aItem, avatarInner });
          const aCard = el('button', { type: 'button', className: 'pc ch-artist-tile', style: 'width:104px;text-align:center' }, [
            avatarInner,
            el('p', { style: 'text-align:center' }, [el('b', { text: aItem.name }), el('small', { text: 'Artist' })]),
          ]);
          aCard.addEventListener('click', () => openArtistPage(aItem.name, { uri: aItem.uri, name: aItem.name, image: aItem.isRealPfp ? aItem.cover : '', imageIsFallback: !aItem.isRealPfp }));
          artScroll.appendChild(aCard);
        }
        if (topArtMap.size) view.appendChild(artScroll);
        if (missingPfps.length && typeof hydrateHomeArtistAvatars === 'function') {
          hydrateHomeArtistAvatars(missingPfps);
        }
      },
      albums() {
        view.appendChild(el('h3', { text: 'Albums & Singles' }));
        const albumScroll = el('div', { className: 'hs sq' });
        const cachedArtistAlbs = [];
        for (const info of artistInfoCache.values()) {
          for (const al of (info?.albums || []).slice(0, 2)) {
            if (al?.name) cachedArtistAlbs.push({ id: al.id, uri: al.uri, name: al.name, subtitle: al.artist || info.name, cover: al.image, type: 'album' });
          }
          if (cachedArtistAlbs.length >= 8) break;
        }
        const albumCandidates = [
          ...shelfAlbums,
          ...cachedArtistAlbs,
          ...S.tracks.filter((t) => t.album && t.album !== 'Local Songs').slice(0, 8).map((t) => ({ id: t.id, uri: t.albumUri || t.uri, title: t.album || t.title, subtitle: t.artist, cover: t.cover, type: t.albumUri ? 'album' : 'track', source: t.source })),
          ...shelfPlaylists.slice(0, 6),
        ];
        const seenAlb = new Set();
        let albCount = 0;
        for (const item of albumCandidates) {
          const ak = (item.uri || item.id || item.name || item.title) + '_sq';
          if (seenAlb.has(ak)) continue;
          seenAlb.add(ak);
          albumScroll.appendChild(makeShelfItemCard(item, { square: true }));
          albCount++;
          if (albCount >= 14) break;
        }
        if (!albCount) {
          albumScroll.appendChild(el('p', { style: 'color:var(--mut);font-size:15px', text: 'Your Spotify releases & albums will appear here.' }));
        }
        view.appendChild(albumScroll);
      },
    };

    for (const secKey of order) {
      if (hiddenSet.has(secKey)) continue;
      if (typeof appendSection[secKey] === 'function') appendSection[secKey]();
    }

    if (S.spPl.length) {
      const seePlBtn = el('button', { type: 'button', className: 'ch-see', text: 'See all' });
      seePlBtn.addEventListener('click', () => { S.open = null; S.openArtist = null; go('lib'); });
      view.appendChild(el('h3', null, ['Your Playlists', seePlBtn]));
      const plScroll = el('div', { className: 'hs sq' });
      for (const pl of S.spPl.slice(0, 10)) {
        plScroll.appendChild(makeShelfItemCard({ id: pl.id, uri: pl.uri, name: pl.name, subtitle: `${pl.count || pl.ids?.length || 0} songs`, cover: pl.cover, type: 'playlist' }, { square: true }));
      }
      view.appendChild(plScroll);
    }

    // Render up to 2 extra Spotify home shelves on boot to keep DOM & image decode lean (fast startup!)
    const renderedShelfTitles = new Set(['recently played', 'your playlists', 'popular artists', 'top picks for you']);
    let extraShelvesAdded = 0;
    for (const sh of (S.spHomeShelves || [])) {
      const title = String(sh?.title || '').trim();
      if (!title || renderedShelfTitles.has(title.toLowerCase())) continue;
      const items = (sh.items || []).filter((it) => it && (it.name || it.title || it.track));
      if (items.length < 2) continue;
      renderedShelfTitles.add(title.toLowerCase());
      view.appendChild(el('h3', { text: title }));
      const shScroll = el('div', { className: 'hs sq' });
      for (const it of items.slice(0, 10)) {
        shScroll.appendChild(makeShelfItemCard(it, { square: true }));
      }
      view.appendChild(shScroll);
      extraShelvesAdded++;
      if (extraShelvesAdded >= 2) break;
    }
  }

  let exploreActiveTag = '';
  function renderExploreView(view) {
    view.appendChild(el('header', null, [el('h1', { text: 'Explore' })]));

    const moods = [
      ['Chill', 'chill relaxing hits'],
      ['Focus', 'deep focus instrumental'],
      ['Workout', 'workout gym hits'],
      ['Party', 'party dance hits'],
      ['Romance', 'romantic love songs'],
      ['Sad / Soul', 'sad emotional acoustic'],
      ['Sleep', 'ambient sleep calm'],
      ['Throwback', '90s 2000s classics'],
    ];
    const languages = [
      ['Hindi', 'top hindi songs'],
      ['Punjabi', 'latest punjabi hits'],
      ['English', 'english top hits'],
      ['K-Pop', 'kpop hits'],
      ['Urdu / Qawwali', 'qawwali sufi nusrat'],
      ['Tamil', 'tamil hits'],
      ['Telugu', 'telugu hits'],
      ['Spanish', 'latin spanish hits'],
      ['Japanese', 'jpop anime hits'],
    ];

    const resultsBox = el('div', { style: 'margin-bottom:18px' });
    const runExploreFilter = async (label, query) => {
      haptic('light');
      exploreActiveTag = label;
      clearEl(resultsBox);
      resultsBox.appendChild(el('h3', { text: `${label} Picks` }));
      resultsBox.appendChild(el('p', { style: 'color:var(--mut);font-size:14px;padding:6px 0', text: `Loading ${label} tracks & playlists…` }));
      const cat = typeof searchSpotifyCatalog === 'function' ? await searchSpotifyCatalog(query) : { tracks: await searchSpotifyTracks(query), playlists: [] };
      clearEl(resultsBox);
      const tracks = (cat?.tracks || []).slice(0, 10);
      const pls = (cat?.playlists || []).slice(0, 6);
      const hdrBtn = el('button', { type: 'button', className: 'ch-see', text: 'Play All' });
      hdrBtn.addEventListener('click', () => {
        if (tracks.length) playIds(tracks.map((x) => x.id), 0);
      });
      resultsBox.appendChild(el('h3', null, [`${label}`, hdrBtn]));
      if (pls.length) {
        const pScroll = el('div', { className: 'hs sq', style: 'margin-bottom:10px' });
        for (const pl of pls) {
          pScroll.appendChild(makeShelfItemCard({ id: pl.id, uri: pl.uri, name: pl.name, subtitle: pl.owner || 'Playlist', cover: pl.image || pl.cover, type: 'playlist' }, { square: true }));
        }
        resultsBox.appendChild(pScroll);
      }
      if (tracks.length) {
        const cIds = tracks.map((x) => x.id);
        for (const tr of tracks) resultsBox.appendChild(makeChordlyRow(tr, { ctxIds: cIds }));
      } else if (!pls.length) {
        resultsBox.appendChild(el('p', { style: 'color:var(--mut);padding:8px 0', text: 'Sign in with Spotify or check connection to explore more.' }));
      }
    };

    const mkTagRow = (titleText, list) => {
      view.appendChild(el('h3', { text: titleText }));
      const row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px' });
      for (const [lbl, qStr] of list) {
        const btn = el('button', {
          type: 'button',
          className: `eq-preset-chip ${exploreActiveTag === lbl ? 'on' : ''}`.trim(),
          style: 'padding:9px 14px;border-radius:999px;font-size:13.5px',
          text: lbl,
        });
        btn.addEventListener('click', () => runExploreFilter(lbl, qStr));
        row.appendChild(btn);
      }
      view.appendChild(row);
    };

    mkTagRow('Browse by Mood', moods);
    mkTagRow('Languages & Regions', languages);
    view.appendChild(resultsBox);

    view.appendChild(el('h3', { text: 'Featured Playlists & Releases' }));
    const grid = el('div', {
      className: 'hs sq',
      style: 'flex-wrap:wrap;overflow:visible;margin:0;padding:0;gap:16px 4%',
    });
    const items = [
      ...S.spHomeShelves.flatMap((sh) => sh.items || []),
      ...S.spPl.map((p) => ({ id: p.id, uri: p.uri, name: p.name, subtitle: p.owner || 'Playlist', cover: p.cover })),
      ...S.tracks.slice(0, 12).map((t) => ({ id: t.id, uri: t.uri, title: t.title, subtitle: t.artist, cover: t.cover, type: 'track', source: t.source })),
    ];
    const seen = new Set();
    let count = 0;
    for (const item of items) {
      const k = item.uri || item.id || item.name || item.title;
      if (!k || seen.has(k)) continue;
      seen.add(k);
      grid.appendChild(makeShelfItemCard(item, { square: true, grid: true }));
      count++;
      if (count >= 14) break;
    }
    view.appendChild(grid);
  }

  function renderRadioView(view) {
    view.appendChild(el('header', null, [el('h1', { text: 'Radio' }), makeAvatarButton()]));
    const stCard = el('button', { type: 'button', className: 'pc st', style: 'width:100%;aspect-ratio:16/9;margin-bottom:18px' }, [
      el('p', null, [
        el('small', { text: 'Personal Mix Station' }),
        el('b', { text: AUTH.displayName ? `${AUTH.displayName}'s Radio` : 'Infinite Shuffle Station' }),
      ]),
    ]);
    stCard.addEventListener('click', () => {
      haptic('light');
      const ids = S.tracks.map((x) => x.id);
      if (!ids.length) return toast('Sign in or add local music first');
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      S.shuffle = true;
      playIds(ids, 0);
      toast('Radio started');
    });
    view.appendChild(stCard);

    view.appendChild(el('h3', { text: 'Playlist & Mix Radios' }));
    const stationItems = [
      ...S.spPl.slice(0, 6).map((p) => ({ id: p.id, uri: p.uri, name: `${p.name} Radio`, subtitle: `${p.count || (p.ids?.length || 0)} tracks`, cover: p.cover })),
      ...S.tracks.slice(0, 6).map((t) => ({ id: t.id, uri: t.uri, title: `${t.artist || t.title} Mix`, subtitle: `Based on ${t.title}`, cover: t.cover, type: 'track', source: t.source })),
    ];
    if (stationItems.length) {
      const grid = el('div', { className: 'hs sq', style: 'flex-wrap:wrap;overflow:visible;margin:0;padding:0;gap:16px 4%' });
      stationItems.slice(0, 8).forEach((item) => grid.appendChild(makeShelfItemCard(item, { square: true, grid: true })));
      view.appendChild(grid);
    } else {
      view.appendChild(el('p', { style: 'color:var(--mut)', text: 'Sign in or play a song to unlock personal radio stations.' }));
    }
  }

  async function applyPlaylistReorderDiff(pl, beforeIds, afterIds) {
    if (!pl) return;
    if (!pl.isSpotify) {
      saveLocalMeta();
      return;
    }
    const work = [...beforeIds.filter((id) => afterIds.includes(id))];
    for (let targetIdx = 0; targetIdx < afterIds.length; targetIdx++) {
      const wantId = afterIds[targetIdx];
      const curIdx = work.indexOf(wantId);
      if (curIdx >= 0 && curIdx !== targetIdx) {
        const spTo = targetIdx > curIdx ? targetIdx + 1 : targetIdx;
        await mutateSpotifyPlaylistTracks(pl.id, 'MOV', [], { fromIndex: curIdx, length: 1, toIndex: spTo });
        const [mv] = work.splice(curIdx, 1);
        work.splice(targetIdx, 0, mv);
      } else if (curIdx === -1) {
        break;
      }
    }
    saveSpotifyCache();
  }

  function renderPlaylistReorderContainer(container, idsArr, opts = {}) {
    clearEl(container);
    if (!idsArr.length) {
      container.appendChild(el('p', { style: 'color:var(--mut,#b3b3b3);padding:12px 0;text-align:center', text: 'No tracks to reorder.' }));
      return;
    }
    const listWrap = el('div', { className: 'q-drag-list', 'data-pl-reorder': '1' });
    let dragSt = null;

    const getRows = () => Array.from(listWrap.querySelectorAll('.q-drag-row'));
    const syncRowIndices = () => {
      getRows().forEach((r, i) => {
        r.setAttribute('data-pl-idx', String(i));
      });
    };

    const swapIdx = (fromIdx, toIdx) => {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= idsArr.length || toIdx >= idsArr.length) return;
      const rows = getRows();
      const dragged = rows[fromIdx];
      const displaced = rows[toIdx];
      const [moved] = idsArr.splice(fromIdx, 1);
      idsArr.splice(toIdx, 0, moved);
      if (dragged && displaced) {
        if (fromIdx < toIdx) listWrap.insertBefore(dragged, displaced.nextSibling);
        else listWrap.insertBefore(dragged, displaced);
      }
      syncRowIndices();
    };

    idsArr.forEach((tid, idx) => {
      const tr = getTrack(tid);
      if (!tr) return;
      const rowKids = [];
      if (typeof opts.onRemove === 'function') {
        const rmBtn = el('button', { type: 'button', className: 'spn-minus-btn', 'aria-label': `Remove ${tr.title}` }, [svgIc('minusCircle')]);
        rmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const curIdx = getRows().indexOf(rowEl);
          opts.onRemove(curIdx >= 0 ? curIdx : idx, tr);
        });
        rowKids.push(rmBtn);
      }
      const coverNode = opts.isNorm ? makeSpnCover(tr.title, tr.cover, tr.id) : makeCv(tr);
      const mainBtn = el('button', { type: 'button', className: 'q-drag-main', style: 'min-width:0;flex:1' }, [
        coverNode,
        el('div', { className: 'q-drag-meta' }, [
          el('b', { text: tr.title }),
          el('small', { text: tr.artist || 'Spotify' }),
        ]),
      ]);
      mainBtn.addEventListener('click', () => {
        if (typeof opts.onPlayTrack === 'function') opts.onPlayTrack(tr);
      });
      const gripBtn = el('button', {
        type: 'button',
        className: 'q-grip',
        'aria-label': `Drag to reorder ${tr.title}`,
      }, [svgIc('grip')]);

      rowKids.push(mainBtn, gripBtn);
      const rowEl = el('div', { className: 'q-drag-row', 'data-pl-idx': String(idx), 'data-track-id': tid }, rowKids);

      const getY = (ev) => (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY);
      const startDrag = (ev) => {
        if (ev.cancelable) ev.preventDefault();
        ev.stopPropagation();
        haptic('light');
        const rows = getRows();
        const curIdx = rows.indexOf(rowEl);
        if (curIdx < 0) return;
        const rect = rowEl.getBoundingClientRect();
        dragSt = {
          rowEl,
          origIdx: curIdx,
          idx: curIdx,
          anchorY: getY(ev),
          rowH: Math.max(46, rect.height || 58),
          moved: false,
        };
        rowEl.classList.add('dragging');
        if (ev.pointerId != null && gripBtn.setPointerCapture) {
          try { gripBtn.setPointerCapture(ev.pointerId); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
        }
      };
      const moveDrag = (ev) => {
        if (!dragSt || dragSt.rowEl !== rowEl) return;
        if (ev.cancelable) ev.preventDefault();
        const y = getY(ev);
        let dy = y - dragSt.anchorY;
        const rowH = dragSt.rowH || 58;
        const stepPx = rowH * 0.56;
        if (Math.abs(dy) > 4) dragSt.moved = true;
        while (dy > stepPx && dragSt.idx < idsArr.length - 1) {
          swapIdx(dragSt.idx, dragSt.idx + 1);
          dragSt.idx += 1;
          dragSt.anchorY += rowH;
          dy = y - dragSt.anchorY;
        }
        while (dy < -stepPx && dragSt.idx > 0) {
          swapIdx(dragSt.idx, dragSt.idx - 1);
          dragSt.idx -= 1;
          dragSt.anchorY -= rowH;
          dy = y - dragSt.anchorY;
        }
      };
      const endDrag = () => {
        if (!dragSt || dragSt.rowEl !== rowEl) return;
        const { origIdx, idx: finalIdx, moved } = dragSt;
        dragSt = null;
        rowEl.classList.remove('dragging');
        if (moved && origIdx !== finalIdx && typeof opts.onDrop === 'function') {
          opts.onDrop(origIdx, finalIdx);
        }
      };

      gripBtn.addEventListener('pointerdown', startDrag);
      gripBtn.addEventListener('pointermove', moveDrag);
      gripBtn.addEventListener('pointerup', endDrag);
      gripBtn.addEventListener('pointercancel', endDrag);
      gripBtn.addEventListener('touchstart', startDrag, { passive: false });
      gripBtn.addEventListener('touchmove', moveDrag, { passive: false });
      gripBtn.addEventListener('touchend', endDrag, { passive: true });
      gripBtn.addEventListener('touchcancel', endDrag, { passive: true });

      listWrap.appendChild(rowEl);
    });

    container.appendChild(listWrap);
  }

  let allSongsShowLimit = 35;

  function openChordlyPlaylistMoreModal(pl, isLiked, anchorEl = null) {
    const isVirtLocal = Boolean(pl && pl.isVirtualLocal);
    const getPlIds = () => (isLiked ? getLikedTrackIds() : (pl?.ids || []));
    const plLabel = isLiked ? 'Liked Songs' : (pl?.name || 'Playlist');
    const contextUri = isLiked
      ? (AUTH.username ? `spotify:user:${AUTH.username}:collection` : 'spotify:collection')
      : (pl?.uri || null);
    const popItems = [
      {
        label: 'Play playlist',
        icon: 'spPlay',
        onClick: async () => {
          let ids = getPlIds();
          if (!ids.length && pl?.isSpotify) ids = await fetchSpotifyPlaylistTracks(pl);
          if (ids.length) playIds(ids, 0, { contextUri });
          else if (pl?.uri) startSpotifyPlayback({ id: pl.id, uri: pl.uri, title: plLabel, cover: pl.cover || '', contextUri: pl.uri });
          else toast('Playlist is empty');
        },
      },
      {
        label: 'Shuffle playlist',
        icon: 'spShuffle',
        onClick: async () => {
          let ids = [...getPlIds()];
          if (!ids.length && pl?.isSpotify) ids = [...(await fetchSpotifyPlaylistTracks(pl))];
          if (!ids.length) return toast('Playlist is empty');
          for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
          }
          playIds(ids, 0, { contextUri });
          toast(`Shuffling ${plLabel}`);
        },
      },
      {
        label: 'Play next',
        sub: 'Queue tracks right after current',
        icon: 'playNext',
        onClick: async () => {
          let ids = getPlIds();
          if (!ids.length && pl?.isSpotify) ids = await fetchSpotifyPlaylistTracks(pl);
          const tracks = ids.map((id) => getTrack(id)).filter(Boolean).slice(0, 40);
          if (!tracks.length) return toast('No tracks loaded to queue');
          for (let i = tracks.length - 1; i >= 0; i--) addToUpNext(tracks[i], { front: true });
          renderQueuePane();
          toast(`Queued ${tracks.length} songs next`);
        },
      },
      {
        label: 'Add to queue',
        sub: 'Append songs to Up Next',
        icon: 'aqueue',
        onClick: async () => {
          let ids = getPlIds();
          if (!ids.length && pl?.isSpotify) ids = await fetchSpotifyPlaylistTracks(pl);
          const tracks = ids.map((id) => getTrack(id)).filter(Boolean).slice(0, 40);
          if (!tracks.length) return toast('No tracks loaded to queue');
          for (const tr of tracks) addToUpNext(tr);
          renderQueuePane();
          toast(`Added ${tracks.length} songs to queue`);
        },
      },
      {
        label: (() => {
          const pid = isLiked ? 'liked' : (pl?.id || '');
          const pins = Array.isArray(PR.pinnedPlIds) ? PR.pinnedPlIds : [];
          return pins.includes(pid) ? 'Unpin playlist' : `Pin playlist (${pins.length}/4)`;
        })(),
        sub: (() => {
          const pid = isLiked ? 'liked' : (pl?.id || '');
          const pins = Array.isArray(PR.pinnedPlIds) ? PR.pinnedPlIds : [];
          return pins.includes(pid) ? 'Remove from top of Library' : 'Keep at top of Library (max 4)';
        })(),
        icon: 'pin',
        onClick: () => {
          const pid = isLiked ? 'liked' : (pl?.id || '');
          if (!pid) return;
          const pins = Array.isArray(PR.pinnedPlIds) ? [...PR.pinnedPlIds] : [];
          const idx = pins.indexOf(pid);
          if (idx >= 0) {
            pins.splice(idx, 1);
            PR.pinnedPlIds = pins;
            savePR();
            toast(`Unpinned ${plLabel}`);
          } else {
            if (pins.length >= 4) {
              toast('You can pin up to 4 playlists only — unpin one first');
              return;
            }
            pins.push(pid);
            PR.pinnedPlIds = pins;
            savePR();
            toast(`Pinned ${plLabel} (${pins.length}/4)`);
          }
          if (S.view === 'lib') {
            const lv = document.getElementById('v-lib') || document.querySelector('#mp-root .vw.on');
            if (lv && !S.open && !S.openArtist && !S.openCatalogPage) renderView('lib');
            else renderLibViewOrCurrent();
          } else {
            renderLibViewOrCurrent();
          }
        },
      },
      { sep: true },
      {
        label: isVirtLocal ? 'Import audio files' : 'Add songs',
        icon: 'plus',
        onClick: () => {
          if (isVirtLocal) ACT.add();
          else openAddSongsToPlaylistModal();
        },
      },
      ...(isVirtLocal ? [{
        label: 'Import folder of songs',
        sub: 'Scan music in a device folder',
        icon: 'plus',
        onClick: () => ACT.addFolder(),
      }] : []),
    ];
    if (!isLiked && pl) {
      if (S.open === pl.id) {
        popItems.push({
          label: 'Search in playlist',
          sub: 'Filter visible tracks',
          icon: 'search',
          onClick: () => {
            showPlSearchInput = true;
            renderLibViewOrCurrent();
          },
        });
        popItems.push({
          label: 'Sort playlist',
          sub: S.plSort || 'default',
          icon: 'sort',
          onClick: () => {
            openModal('Sort Playlist', [
              el('div', { className: 'ch-grp' }, [
                makeModalLi('Custom order', S.plSort === 'default' ? 'Active' : '', () => { S.plSort = 'default'; closeModal(); renderLibViewOrCurrent(); }),
                makeModalLi('Title (A–Z)', S.plSort === 'title' ? 'Active' : '', () => { S.plSort = 'title'; closeModal(); renderLibViewOrCurrent(); }),
                makeModalLi('Artist (A–Z)', S.plSort === 'artist' ? 'Active' : '', () => { S.plSort = 'artist'; closeModal(); renderLibViewOrCurrent(); }),
                makeModalLi('Duration (Longest)', S.plSort === 'dur' ? 'Active' : '', () => { S.plSort = 'dur'; closeModal(); renderLibViewOrCurrent(); }),
              ]),
            ]);
          },
        });
      }
      if ((pl.editable || pl.isLocal) && !isVirtLocal) {
        popItems.push({
          label: S.plReordering ? 'Done reordering' : 'Reorder songs',
          sub: 'Drag tracks into custom order',
          icon: 'sort',
          onClick: () => {
            S.plReordering = !S.plReordering;
            if (S.plReordering) S.plSort = 'default';
            renderLibViewOrCurrent();
          },
        });
      }
      if (!isVirtLocal) {
        popItems.push({
          label: 'Edit playlist',
          sub: 'Title, description & songs',
          icon: 'edit',
          onClick: () => openChordlyEditPlaylistModal(pl),
        });
      }
      popItems.push({
        label: 'Share playlist',
        icon: 'share',
        onClick: () => {
          const url = pl.uri?.includes(':playlist:') ? `https://open.spotify.com/playlist/${pl.id}` : '';
          if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
            pageWin.AndroidMedia.shareSong(pl.name || 'Playlist', pl.owner || 'Lucent', url);
          } else {
            toast('Share ready');
          }
        },
      });
      if ((pl.editable || pl.isLocal) && !isVirtLocal) {
        popItems.push({ sep: true });
        popItems.push({
          label: 'Delete playlist',
          danger: true,
          onClick: () => openHoldToDeletePlaylistModal(pl),
        });
      }
    }
    if (anchorEl && typeof openAnchoredPopMenu === 'function') {
      openAnchoredPopMenu(anchorEl, plLabel, popItems);
      return;
    }
    const rows = popItems.filter((it) => !it.sep).map((it) => makeModalLi(it.label, it.sub || '', () => { closeModal(); it.onClick(); }, Boolean(it.danger)));
    openModal(plLabel, [el('div', { className: 'ch-grp' }, rows)]);
  }

  function openChordlyEditPlaylistModal(pl) {
    if (!pl) return;
    const origIds = [...(pl.ids || [])];
    let draftName = pl.name || '';
    let draftDesc = pl.description || '';
    let draftImgData = '';
    const draftIds = [...origIds];
    const previewCover = makePlaylistCollageEl(pl, draftIds.map((id) => getTrack(id)).filter(Boolean), 'ch-pl-cover');
    previewCover.style.width = '140px';
    previewCover.style.margin = '0 auto 10px';
    const imgInp = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    imgInp.addEventListener('change', () => {
      const f = imgInp.files && imgInp.files[0];
      if (!f || typeof FileReader === 'undefined') return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        if (!res) return;
        draftImgData = res;
        clearEl(previewCover);
        previewCover.appendChild(el('img', { src: res, alt: 'Cover' }));
      };
      reader.readAsDataURL(f);
    });
    const changeImgBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'display:block;margin:0 auto 10px;padding:7px 14px;font-size:13px', text: 'Change Cover Image' });
    changeImgBtn.addEventListener('click', () => imgInp.click());

    const nameInp = el('input', { type: 'text', className: 'in', value: draftName, placeholder: 'Playlist name' });
    const descInp = el('input', { type: 'text', className: 'in', value: draftDesc, placeholder: 'Add description (optional)' });
    const listWrap = el('div', { className: 'ch-grp' });
    const drawTracks = () => {
      renderPlaylistReorderContainer(listWrap, draftIds, {
        isNorm: false,
        onRemove: (rmIdx, tr) => {
          const [removedId] = draftIds.splice(rmIdx, 1);
          drawTracks();
          toast(`Removed "${tr.title}"`, {
            actionLabel: 'Undo',
            onAction: () => {
              if (removedId && !draftIds.includes(removedId)) {
                draftIds.splice(Math.min(rmIdx, draftIds.length), 0, removedId);
                drawTracks();
                toast('Song restored');
              }
            },
          });
        },
      });
    };
    drawTracks();
    const saveBtn = el('button', { type: 'button', className: 'ch-btn', style: 'width:100%;margin-top:8px', text: 'Save changes' });
    saveBtn.addEventListener('click', async () => {
      const removedUris = origIds.filter((id) => !draftIds.includes(id)).map((id) => getTrack(id)?.uri).filter(Boolean);
      pl.ids = draftIds;
      await updateSpotifyPlaylistDetails(pl, { name: nameInp.value, description: descInp.value, customImageDataUrl: draftImgData || undefined });
      if (pl.isSpotify && removedUris.length) await mutateSpotifyPlaylistTracks(pl.id, 'REM', removedUris);
      await applyPlaylistReorderDiff(pl, origIds, draftIds);
      closeModal();
      renderLibViewOrCurrent();
      toast('Playlist saved');
    });
    openModal('Edit Playlist', [imgInp, previewCover, changeImgBtn, nameInp, descInp, listWrap, saveBtn]);
  }

  let showPlSearchInput = false;
  function renderLibView(view) {
    if (S.openCatalogPage) {
      const cat = S.openCatalogPage;
      const trs = Array.isArray(cat.tracks) ? cat.tracks : [];
      const backBtn = el('button', { type: 'button', className: 'ch-pl-circle', 'aria-label': 'Back' }, [svgIc('back')]);
      backBtn.addEventListener('click', () => {
        haptic('light');
        S.openCatalogPage = null;
        go('home');
      });
      const playAllBtn = el('button', { type: 'button', className: 'ch-pl-play' }, [svgIc('play'), 'Play']);
      playAllBtn.addEventListener('click', () => {
        if (trs.length) {
          playIds(trs.map((x) => x.id), 0, { contextUri: cat.uri || null });
        } else if (cat.uri) {
          startSpotifyPlayback({ id: cat.id, uri: cat.uri, title: cat.name, artist: cat.artist, cover: cat.image, contextUri: cat.uri });
        }
      });
      const shufBtn = el('button', { type: 'button', className: 'ch-pl-act', 'aria-label': 'Shuffle' }, [svgIc('shuf')]);
      shufBtn.addEventListener('click', () => {
        if (trs.length) {
          S.shuffleMode = 'shuffle';
          playIds(trs.map((x) => x.id), (Math.random() * trs.length) | 0, { contextUri: cat.uri || null });
        }
      });
      const heroChildren = [
        el('div', { className: 'ch-pl-topbar' }, [backBtn]),
        makeCv({ title: cat.name, cover: cat.image, id: cat.id }, 'ch-pl-cover'),
        el('h2', { className: 'ch-pl-title', text: cat.name }),
        el('p', { className: 'ch-pl-sub1', text: cat.artist || 'Spotify' }),
        el('p', { className: 'ch-pl-sub2', text: `${cat.kind === 'album' ? 'Album / Single' : 'Playlist'}${trs.length ? ` · ${trs.length} Tracks` : ''}` }),
        el('div', { className: 'ch-pl-btns' }, [shufBtn, playAllBtn]),
      ];
      const [fallbackHc1] = trackColors({ title: cat.name, cover: cat.image });
      view.appendChild(el('div', { className: 'ch-pl-hero', style: `--pl-c1:${fallbackHc1}` }, heroChildren));
      if (cat.loading) {
        view.appendChild(buildSkeletonRows(6));
      } else if (!trs.length) {
        view.appendChild(el('p', { style: 'color:var(--mut);padding:16px;text-align:center', text: 'No tracks loaded. Tap Play to stream from Spotify.' }));
      } else {
        const cIds = trs.map((x) => x.id);
        trs.forEach((tr) => {
          const row = makeChordlyRow(tr, { ctxIds: cIds, contextUri: cat.uri || null });
          if (row) row.classList.add('mp-handoff-in');
          view.appendChild(row);
        });
      }
      return;
    }
    if (S.openArtist) {
      view.appendChild(buildArtistPageNode(S.openArtist, {
        spn: false,
        onBack: () => {
          S.openArtist = null;
          renderLibViewOrCurrent();
        },
      }));
      return;
    }
    if (S.open !== null) {
      const isLiked = S.open === 'liked';
      const pl = isLiked ? null : findPlaylist(S.open);
      const rawIds = getOpenedIds();
      const contextUri = isLiked
        ? (AUTH.username ? `spotify:user:${AUTH.username}:collection` : 'spotify:collection')
        : (pl?.uri || null);
      const rawTracks = rawIds.map((id) => getTrack(id)).filter(Boolean);
      const stats = computePlaylistStats(rawIds, isLiked ? (S.spLikedCount || rawIds.length) : pl?.count);

      // Filter & sort tracks cleanly while keeping original playback ctx
      let displayTracks = [...rawTracks];
      if (S.plFilter) {
        const q = S.plFilter.trim().toLowerCase();
        if (q) displayTracks = displayTracks.filter((tr) => `${tr.title} ${tr.artist} ${tr.album || ''}`.toLowerCase().includes(q));
      }
      if (S.plSort === 'title') displayTracks.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
      else if (S.plSort === 'artist') displayTracks.sort((a, b) => (a.artist || '').localeCompare(b.artist || ''));
      else if (S.plSort === 'dur') displayTracks.sort((a, b) => (b.dur || 0) - (a.dur || 0));

      const backBtn = el('button', { type: 'button', className: 'ch-pl-circle', 'aria-label': 'Back to Library' }, [svgIc('back')]);
      backBtn.addEventListener('click', () => {
        haptic('light');
        S.open = null;
        S.plFilter = '';
        showPlSearchInput = false;
        renderLibViewOrCurrent();
      });

      const searchToggleBtn = el('button', { type: 'button', 'aria-label': 'Search playlist' }, [svgIc('search')]);
      searchToggleBtn.addEventListener('click', () => {
        showPlSearchInput = !showPlSearchInput;
        if (!showPlSearchInput) S.plFilter = '';
        renderLibViewOrCurrent();
      });

      const sortBtn = el('button', { type: 'button', 'aria-label': 'Sort playlist' }, [svgIc('sort')]);
      sortBtn.addEventListener('click', () => {
        openModal('Sort Playlist', [
          el('div', { className: 'ch-grp' }, [
            makeModalLi('Custom order', S.plSort === 'default' ? 'Active' : '', () => { S.plSort = 'default'; closeModal(); renderLibViewOrCurrent(); }),
            makeModalLi('Title (A–Z)', S.plSort === 'title' ? 'Active' : '', () => { S.plSort = 'title'; closeModal(); renderLibViewOrCurrent(); }),
            makeModalLi('Artist (A–Z)', S.plSort === 'artist' ? 'Active' : '', () => { S.plSort = 'artist'; closeModal(); renderLibViewOrCurrent(); }),
            makeModalLi('Duration (Longest)', S.plSort === 'dur' ? 'Active' : '', () => { S.plSort = 'dur'; closeModal(); renderLibViewOrCurrent(); }),
          ]),
        ]);
      });

      const morePlBtn = el('button', { type: 'button', 'aria-label': 'Playlist options' }, [svgIc('dots')]);
      morePlBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      morePlBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openChordlyPlaylistMoreModal(pl, isLiked, morePlBtn);
      });

      const shufModeCur = S.shuffleMode || 'off';
      const shufCircleBtn = el('button', {
        type: 'button',
        className: `ch-pl-act ${shufModeCur !== 'off' ? 'on' : ''}`.trim(),
        style: shufModeCur === 'smart' ? 'background:#4aa3ff;color:#000;border-color:transparent' : (shufModeCur === 'shuffle' ? 'background:#1ed760;color:#000;border-color:transparent' : ''),
        'aria-label': `Shuffle mode (${SHUFFLE_LABELS[shufModeCur]})`,
        'data-shuf-mode': shufModeCur,
      }, [svgIc('shuf')]);
      shufCircleBtn.addEventListener('click', () => {
        const nextMode = cycleShuffleMode();
        shufCircleBtn.setAttribute('data-shuf-mode', nextMode);
        shufCircleBtn.classList.toggle('on', nextMode !== 'off');
        shufCircleBtn.style.background = nextMode === 'smart' ? '#4aa3ff' : (nextMode === 'shuffle' ? '#1ed760' : '');
        shufCircleBtn.style.color = nextMode === 'off' ? '' : '#000';
      });

      const playPillBtn = el('button', { type: 'button', className: 'ch-pl-play' }, [svgIc('play'), 'Play']);
      playPillBtn.addEventListener('click', async () => {
        let idsToPlay = getOpenedIds();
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
        const curT = getCurrentTrack();
        if (curT && idsToPlay.includes(curT.id) && !isCurrentPaused()) {
          togglePlayPause('pause');
          return;
        }
        if (curT && idsToPlay.includes(curT.id) && isCurrentPaused()) {
          togglePlayPause('play');
          return;
        }
        const startIdx = (S.shuffleMode && S.shuffleMode !== 'off') ? ((Math.random() * playPool.length) | 0) : 0;
        playIds(idsToPlay, Math.max(0, idsToPlay.indexOf(playPool[startIdx])), { contextUri });
      });

      const addCircleBtn = el('button', { type: 'button', className: 'ch-pl-act', 'aria-label': isLiked === false && pl?.id === 'local_songs' ? 'Import audio' : 'Add songs' }, [svgIc('plus')]);
      addCircleBtn.addEventListener('click', () => {
        if (pl?.id === 'local_songs') ACT.add();
        else openAddSongsToPlaylistModal();
      });

      const ownerLabel = isLiked ? (AUTH.displayName || AUTH.username || 'You') : (pl?.owner || AUTH.displayName || 'Spotify');
      const heroChildren = [
        el('div', { className: 'ch-pl-topbar' }, [
          backBtn,
          el('div', { className: 'ch-pl-pill' }, [searchToggleBtn, sortBtn, morePlBtn]),
        ]),
        isLiked
          ? el('div', { className: 'ch-pl-cover', style: 'background:linear-gradient(135deg,#450af5,#c4efd9);display:grid;place-items:center;font-size:64px' }, ['♥'])
          : makePlaylistCollageEl(pl, rawTracks, 'ch-pl-cover'),
        el('h2', { className: 'ch-pl-title', text: isLiked ? 'Liked Songs' : (pl?.name || 'Playlist') }),
        el('p', { className: 'ch-pl-sub1', text: `${ownerLabel}, ${stats.count} track${stats.count === 1 ? '' : 's'}` }),
        el('p', { className: 'ch-pl-sub2', text: `${isLiked ? 'Collection' : 'Playlist'} · ${stats.count} Tracks · ${stats.durationText}` }),
      ];
      if (!isLiked && pl?.description) {
        heroChildren.push(el('p', { className: 'ch-pl-desc', text: pl.description }));
      }
      heroChildren.push(el('div', { className: 'ch-pl-btns' }, [shufCircleBtn, playPillBtn, addCircleBtn]));

      const heroCoverUrl = pl?.cover || rawTracks.find((x) => x?.cover)?.cover || '';
      const cachedHeroHue = heroCoverUrl && artHueCache.has(heroCoverUrl) ? artHueCache.get(heroCoverUrl) : null;
      const [fallbackHc1] = trackColors({ title: isLiked ? 'Liked Songs' : (pl?.name || 'Playlist'), cover: heroCoverUrl });
      const initHc1 = cachedHeroHue !== null ? `hsl(${((cachedHeroHue % 360) + 360) % 360},76%,54%)` : fallbackHc1;
      const heroBox = el('div', { className: 'ch-pl-hero', style: `--pl-c1:${initHc1}` }, heroChildren);
      view.appendChild(heroBox);
      if (!isLiked && heroCoverUrl && cachedHeroHue === null && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.extractArtHue === 'function') {
        try {
          const cid = 'plhue_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          pendingHueCallbacks.set(cid, (h) => {
            const cleanH = ((Number(h) || 0) % 360 + 360) % 360;
            artHueCache.set(heroCoverUrl, cleanH);
            heroBox.style.setProperty('--pl-c1', `hsl(${cleanH},76%,54%)`);
          });
          pageWin.AndroidMedia.extractArtHue(heroCoverUrl, cid);
        } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      }

      if (showPlSearchInput) {
        const fInp = el('input', {
          type: 'text',
          className: 'in',
          id: 'ch-pl-search',
          placeholder: 'Filter songs in playlist…',
          value: S.plFilter || '',
        });
        fInp.addEventListener('input', () => {
          S.plFilter = fInp.value || '';
          renderLibViewOrCurrent();
          const curEl = document.getElementById('ch-pl-search');
          if (curEl) { curEl.focus(); curEl.selectionStart = curEl.selectionEnd = curEl.value.length; }
        });
        view.appendChild(fInp);
      }

      if (S.plReordering && !isLiked && pl && (pl.editable || pl.isLocal) && Array.isArray(pl.ids) && pl.ids.length) {
        const dragWrap = el('div');
        renderPlaylistReorderContainer(dragWrap, pl.ids, {
          isNorm: false,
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
        view.appendChild(dragWrap);
      } else if (displayTracks.length) {
        const ctxIds = displayTracks.map((tr) => tr.id);
        for (const tr of displayTracks) {
          view.appendChild(makeChordlyRow(tr, { swipeQueue: true, ctxIds, contextUri, showDuration: true, verticalDots: true }));
        }
        if (pl?.isSpotify && getPlaylistMissingCount(pl) > 0) {
          if (pl._tracksLoading || ensurePlaylistFullTracksLoaded(pl, () => { if (S.open === pl.id) renderLibViewOrCurrent(); })) {
            view.appendChild(el('p', {
              style: 'color:var(--mut);padding:12px 0;text-align:center',
              text: `Loading all ${Math.max(pl.count || 0, rawIds.length)} playlist songs…`,
            }));
          }
        }
      } else if (pl?.isSpotify && !pl._tracksLoaded) {
        view.appendChild(buildSkeletonRows(6));
        ensurePlaylistFullTracksLoaded(pl, () => { if (S.open === pl.id) renderLibViewOrCurrent(); });
      } else {
        view.appendChild(el('p', {
          style: 'color:var(--mut);padding:16px 0;text-align:center',
          text: S.plFilter ? 'No matching tracks in playlist.' : 'No songs yet. Tap + above to add songs.',
        }));
      }
      return;
    }

    const addBtn = el('button', { type: 'button', className: 'ib', id: 'ch-lib-add', 'aria-label': 'Create playlist or add music' }, [svgIc('plus')]);
    addBtn.addEventListener('click', () => openCreateMenuModal());
    view.appendChild(el('header', null, [el('h1', { text: 'Library' }), addBtn]));

    const likedIds = getLikedTrackIds();
    const seeLikedBtn = el('button', { type: 'button', className: 'ch-see', text: `See all (${S.spLikedCount || likedIds.length})` });
    seeLikedBtn.addEventListener('click', () => {
      S.open = 'liked';
      renderLibViewOrCurrent();
    });
    view.appendChild(el('h3', null, ['Favorites', seeLikedBtn]));
    const likedTracks = likedIds.map((id) => getTrack(id)).filter(Boolean);
    if (likedTracks.length) {
      for (const lt of likedTracks.slice(0, 5)) {
        view.appendChild(makeChordlyRow(lt, { ctxIds: likedIds, contextUri: AUTH.username ? `spotify:user:${AUTH.username}:collection` : 'spotify:collection' }));
      }
    } else {
      view.appendChild(el('p', { style: 'color:var(--mut)', text: 'Tap the star in the player to add songs here.' }));
    }

    const locPl = getLocalSongsPlaylist();
    const locPlRow = el('div', { className: 'row', role: 'button', tabindex: '0', 'data-open-pl': 'local_songs' }, [
      makeCv({ title: 'Local Songs', cover: locPl.cover || '', artist: 'This Device' }),
      el('div', { className: 'row-meta' }, [
        el('b', { text: 'Local Songs' }),
        el('small', { text: `${locPl.ids.length} song${locPl.ids.length === 1 ? '' : 's'} · On Device` }),
      ]),
      el('button', { type: 'button', className: 'ch-see', style: 'margin:0', text: '+ Import' }),
    ]);
    locPlRow.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); ACT.add(); });
    locPlRow.addEventListener('click', () => {
      haptic('light');
      S.open = 'local_songs';
      renderLibViewOrCurrent();
    });

    const newPlBtn = el('button', { type: 'button', className: 'ch-see', text: '+ New playlist' });
    newPlBtn.addEventListener('click', () => openCreatePlaylistModal());
    view.appendChild(el('h3', null, ['Playlists', newPlBtn]));
    view.appendChild(locPlRow);
    const allPls = getAllPlaylists();
    const pinnedIds = Array.isArray(PR.pinnedPlIds) ? PR.pinnedPlIds.slice(0, 4) : [];
    const pinnedSet = new Set(pinnedIds);
    const sortedPls = [
      ...pinnedIds.map((id) => allPls.find((p) => p && p.id === id)).filter(Boolean),
      ...allPls.filter((p) => p && !pinnedSet.has(p.id)),
    ];
    if (sortedPls.length) {
      for (const pl of sortedPls) {
        const isPinned = pinnedSet.has(pl.id);
        const cnt = pl.ids?.length || pl.count || 0;
        const durSec = Number(pl.totalDur || 0) || computePlaylistStats(pl.ids || [], pl.count).totalSec;
        const durTxt = durSec > 0 ? fmtPlaylistDuration(durSec) : '';
        const plDotsBtn = el('button', {
          type: 'button',
          className: 'row-dots',
          'aria-label': 'Playlist options',
        }, [svgIc('dots')]);
        plDotsBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        plDotsBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
        plDotsBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          haptic('light');
          openChordlyPlaylistMoreModal(pl, false, plDotsBtn);
        });

        const plRow = el('div', { className: 'row', role: 'button', tabindex: '0', 'data-open-pl': pl.id, 'data-pinned': isPinned ? '1' : '0' }, [
          makeCv({ title: pl.name, cover: pl.cover || '', artist: pl.owner || 'Playlist' }),
          el('div', { className: 'row-meta' }, [
            el('b', { style: 'display:flex;align-items:center;gap:6px;min-width:0' }, [
              ...(isPinned ? [el('span', { className: 'mp-pin-ic', 'aria-label': 'Pinned', style: 'display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;color:var(--ac,#fa2d48);flex:none' }, [svgIc('pin')])] : []),
              el('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: pl.name }),
            ]),
            el('small', { text: `${cnt} songs${durTxt ? ` · ${durTxt}` : ''} · ${pl.isSpotify ? 'Spotify' : 'Local'}` }),
          ]),
          plDotsBtn,
        ]);

        plRow.addEventListener('contextmenu', (e) => e.preventDefault());
        plRow.addEventListener('selectstart', (e) => e.preventDefault());
        plRow.addEventListener('click', (e) => {
          if (e.target && e.target.closest('#tabs, #mini, .mini, .cbtn, .row-dots')) return;
          haptic('light');
          S.open = pl.id;
          if (pl.isSpotify && getPlaylistMissingCount(pl) > 0) {
            pl._fetchAttempted = false;
            pl._forceRefetch = true;
          }
          renderLibViewOrCurrent();
        });
        view.appendChild(plRow);
      }
    } else {
      view.appendChild(el('p', { style: 'color:var(--mut)', text: 'Create a playlist or sign in to sync Spotify playlists.' }));
    }

    const followedArtists = typeof getFollowedArtistsEntries === 'function' ? getFollowedArtistsEntries() : [];
    if (followedArtists.length) {
      view.appendChild(el('h3', { text: 'Followed Artists' }));
      const folScroll = el('div', { className: 'hs' });
      const missingFolPfps = [];
      for (const art of followedArtists) {
        const avInner = el('div', {
          className: art.image ? '' : 'mp-skel-circle',
          style: 'width:86px;height:86px;border-radius:50%;overflow:hidden;margin:0 auto 4px;background:rgba(128,128,140,.22);display:grid;place-items:center;font-weight:800;font-size:24px;box-shadow:0 8px 20px rgba(0,0,0,.18)',
        }, art.image ? [el('img', { src: art.image, alt: art.name, loading: 'eager', decoding: 'async', style: 'width:100%;height:100%;object-fit:cover' })] : []);
        if (!art.image) missingFolPfps.push({ aItem: art, avatarInner: avInner });
        const card = el('button', { type: 'button', className: 'pc ch-artist-tile', style: 'width:104px;text-align:center' }, [
          avInner,
          el('p', { style: 'text-align:center' }, [el('b', { text: art.name }), el('small', { text: 'Artist' })]),
        ]);
        card.addEventListener('click', () => openArtistPage(art.name, { uri: art.uri || '', name: art.name, image: art.image || '', imageIsFallback: !art.image }));
        folScroll.appendChild(card);
      }
      view.appendChild(folScroll);
      if (missingFolPfps.length && typeof hydrateHomeArtistAvatars === 'function') {
        hydrateHomeArtistAvatars(missingFolPfps);
      }
    }

    const importBtn = el('button', { type: 'button', className: 'ch-see', text: '+ Files' });
    importBtn.addEventListener('click', () => ACT.add());
    const importFolderBtn = el('button', { type: 'button', className: 'ch-see', style: 'margin-left:6px', text: '+ Folder' });
    importFolderBtn.addEventListener('click', () => ACT.addFolder());
    view.appendChild(el('h3', null, ['All songs', el('span', null, [importBtn, importFolderBtn])]));
    if (S.tracks.length) {
      const allIds = S.tracks.map((t) => t.id);
      const visibleTracks = S.tracks.slice(0, allSongsShowLimit);
      for (const tr of visibleTracks) {
        view.appendChild(makeChordlyRow(tr, { ctxIds: allIds }));
      }
      if (S.tracks.length > allSongsShowLimit) {
        const moreBtn = el('button', {
          type: 'button',
          className: 'ch-btn sec',
          style: 'width:100%;margin-top:10px',
          text: `Show more songs (${S.tracks.length - allSongsShowLimit} remaining)`,
        });
        moreBtn.addEventListener('click', () => {
          allSongsShowLimit += 45;
          renderLibViewOrCurrent();
        });
        view.appendChild(moreBtn);
      }
    } else {
      view.appendChild(el('p', { style: 'color:var(--mut)', text: 'No synced or local tracks loaded yet.' }));
    }
  }

  function makeArtistCardRow(art, isNorm, onPick) {
    const sub = art.followers > 0
      ? `Artist · ${art.followers >= 1e6 ? `${(art.followers / 1e6).toFixed(1)}M` : art.followers.toLocaleString()} followers`
      : 'Artist';
    const av = el('div', {
      style: 'width:46px;height:46px;border-radius:50%;overflow:hidden;background:rgba(128,128,140,.18);display:grid;place-items:center;font-weight:700;flex-shrink:0',
    }, art.image ? [el('img', { src: art.image, alt: art.name, loading: 'lazy', decoding: 'async', style: 'width:100%;height:100%;object-fit:cover' })] : [(art.name || 'A')[0].toUpperCase()]);
    const row = el('button', {
      type: 'button',
      className: isNorm ? 'spn-track' : 'row',
      style: 'width:100%;text-align:left;background:transparent',
    }, [
      av,
      el('div', { className: isNorm ? 'spn-tmeta' : 'row-meta' }, [
        el('b', { text: art.name }),
        el(isNorm ? 'span' : 'small', { className: isNorm ? 'spn-sub' : '', text: sub }),
      ]),
    ]);
    row.addEventListener('click', onPick);
    return row;
  }

  function makeCatalogMediaRow(item, subText, isNorm, onPick) {
    const coverEl = isNorm
      ? makeSpnCover(item.name, item.image, item.id)
      : makeCv({ title: item.name, cover: item.image, id: item.id });
    const row = el('button', {
      type: 'button',
      className: isNorm ? 'spn-track' : 'row',
      style: 'width:100%;text-align:left;background:transparent',
    }, [
      coverEl,
      el('div', { className: isNorm ? 'spn-tmeta' : 'row-meta' }, [
        el('b', { text: item.name }),
        el(isNorm ? 'span' : 'small', { className: isNorm ? 'spn-sub' : '', text: subText }),
      ]),
    ]);
    row.addEventListener('click', onPick);
    return row;
  }

  async function openCatalogAlbumModal(album, isNorm) {
    if (!album) return;
    if (typeof closeModal === 'function') try { closeModal(); } catch {}
    if (typeof closeNormalModal === 'function') try { closeNormalModal(); } catch {}
    if (typeof openCatalogEntryByMode === 'function') {
      openCatalogEntryByMode({
        ...album,
        type: 'album',
        title: album.name || album.title || 'Album',
        subtitle: album.artist || album.subtitle || 'Album',
        cover: album.image || album.cover || '',
      }, Boolean(isNorm));
      return;
    }
    const statusP = el('p', { style: 'color:var(--mut,#b3b3b3);font-size:13px;padding:12px 0', text: 'Loading album tracks…' });
    const listWrap = el('div', null, [statusP]);
    const playAllBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-green-btn' : 'ch-btn',
      style: 'width:100%;margin-bottom:12px',
      text: 'Play Album',
    });
    let loadedAlbumTracks = [];
    const albMoreBtn = el('button', { type: 'button', className: isNorm ? 'icon-btn' : 'row-dots', 'aria-label': 'Album options' }, [svgIc(isNorm ? 'spMoreAndroid' : 'dots')]);
    albMoreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const popItems = [
        {
          label: 'Shuffle Album',
          icon: 'spShuffle',
          onClick: () => {
            if (!loadedAlbumTracks.length) return toast('Still loading tracks…');
            const ids = loadedAlbumTracks.map((x) => x.id);
            for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
            if (isNorm) closeNormalModal(); else closeModal();
            playIds(ids, 0, { contextUri: album.uri || null });
          },
        },
        {
          label: 'Add all to queue',
          icon: 'aqueue',
          onClick: () => {
            if (!loadedAlbumTracks.length) return toast('Still loading tracks…');
            loadedAlbumTracks.forEach((tr) => addToUpNext(tr));
            renderQueuePane();
            toast(`Added ${loadedAlbumTracks.length} songs to queue`);
          },
        },
        ...(album.artist ? [{
          label: 'Go to artist',
          sub: album.artist.split(',')[0].trim(),
          icon: 'spArtist',
          onClick: () => {
            if (isNorm) closeNormalModal(); else closeModal();
            openArtistPage(album.artist.split(',')[0].trim(), { name: album.artist.split(',')[0].trim() });
          },
        }] : []),
        {
          label: 'Share Album',
          icon: 'share',
          onClick: () => {
            const url = album.uri?.includes(':album:') && album.id ? `https://open.spotify.com/album/${album.id}` : '';
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
              pageWin.AndroidMedia.shareSong(album.name, album.artist || 'Album', url);
            } else toast('Share ready');
          },
        },
      ];
      openAnchoredPopMenu(albMoreBtn, album.name, popItems);
    });
    const head = el('div', { style: 'display:flex;align-items:center;gap:12px;margin-bottom:12px' }, [
      isNorm ? makeSpnCover(album.name, album.image, album.id) : makeCv({ title: album.name, cover: album.image, id: album.id }),
      el('div', { style: 'min-width:0;flex:1' }, [
        el('b', { style: 'display:block;font-size:16px', text: album.name }),
        el('small', { style: 'color:var(--mut,#b3b3b3)', text: `${album.artist}${album.releaseDate ? ` · ${album.releaseDate.slice(0, 4)}` : ''}` }),
      ]),
      albMoreBtn,
    ]);
    if (isNorm) openNormalModal('Album', [head, playAllBtn, listWrap]);
    else openModal('Album', [head, playAllBtn, listWrap]);

    const tracks = await fetchAlbumTracks(album);
    loadedAlbumTracks = tracks;
    clearEl(listWrap);
    if (!tracks.length) {
      listWrap.appendChild(el('p', { style: 'color:var(--mut,#b3b3b3);padding:10px 0', text: 'No playable album tracks loaded.' }));
      playAllBtn.addEventListener('click', () => {
        if (album.uri) startSpotifyPlayback({ id: album.id, uri: album.uri, title: album.name, artist: album.artist, cover: album.image, contextUri: album.uri });
      });
      return;
    }
    const ctxIds = tracks.map((x) => x.id);
    playAllBtn.addEventListener('click', () => {
      if (isNorm) closeNormalModal(); else closeModal();
      playIds(ctxIds, 0, { contextUri: album.uri || null });
    });
    for (const tr of tracks) {
      listWrap.appendChild(isNorm ? makeNormalTrackRow(tr, ctxIds, album.uri) : makeChordlyRow(tr, { ctxIds, contextUri: album.uri }));
    }
  }

  async function openCatalogPlaylistModal(plItem, isNorm) {
    if (!plItem) return;
    if (typeof closeModal === 'function') try { closeModal(); } catch {}
    if (typeof closeNormalModal === 'function') try { closeNormalModal(); } catch {}
    if (typeof openCatalogEntryByMode === 'function') {
      openCatalogEntryByMode({
        ...plItem,
        type: 'playlist',
        title: plItem.name || plItem.title || 'Playlist',
        subtitle: plItem.owner || plItem.subtitle || 'Playlist',
        cover: plItem.image || plItem.cover || '',
      }, Boolean(isNorm));
      return;
    }
    const statusP = el('p', { style: 'color:var(--mut,#b3b3b3);font-size:13px;padding:12px 0', text: 'Loading playlist tracks…' });
    const listWrap = el('div', null, [statusP]);
    const playAllBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-green-btn' : 'ch-btn',
      style: 'width:100%;margin-bottom:12px',
      text: 'Play Playlist',
    });
    let loadedPlTracks = [];
    const plMoreBtn = el('button', { type: 'button', className: isNorm ? 'icon-btn' : 'row-dots', 'aria-label': 'Playlist options' }, [svgIc(isNorm ? 'spMoreAndroid' : 'dots')]);
    plMoreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const popItems = [
        {
          label: 'Shuffle Playlist',
          icon: 'spShuffle',
          onClick: () => {
            if (!loadedPlTracks.length) return toast('Still loading tracks…');
            const ids = loadedPlTracks.map((x) => x.id);
            for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
            if (isNorm) closeNormalModal(); else closeModal();
            playIds(ids, 0, { contextUri: plItem.uri || null });
          },
        },
        {
          label: 'Add all to queue',
          icon: 'aqueue',
          onClick: () => {
            if (!loadedPlTracks.length) return toast('Still loading tracks…');
            loadedPlTracks.forEach((tr) => addToUpNext(tr));
            renderQueuePane();
            toast(`Added ${loadedPlTracks.length} songs to queue`);
          },
        },
        {
          label: 'Share Playlist',
          icon: 'share',
          onClick: () => {
            const url = plItem.uri?.includes(':playlist:') && plItem.id ? `https://open.spotify.com/playlist/${plItem.id}` : '';
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.shareSong === 'function') {
              pageWin.AndroidMedia.shareSong(plItem.name, plItem.owner || 'Spotify', url);
            } else toast('Share ready');
          },
        },
      ];
      openAnchoredPopMenu(plMoreBtn, plItem.name, popItems);
    });
    const head = el('div', { style: 'display:flex;align-items:center;gap:12px;margin-bottom:12px' }, [
      isNorm ? makeSpnCover(plItem.name, plItem.image, plItem.id) : makeCv({ title: plItem.name, cover: plItem.image, id: plItem.id }),
      el('div', { style: 'min-width:0;flex:1' }, [
        el('b', { style: 'display:block;font-size:16px', text: plItem.name }),
        el('small', { style: 'color:var(--mut,#b3b3b3)', text: `By ${plItem.owner || 'Spotify'}${plItem.count ? ` · ${plItem.count} songs` : ''}` }),
      ]),
      plMoreBtn,
    ]);
    if (isNorm) openNormalModal('Playlist', [head, playAllBtn, listWrap]);
    else openModal('Playlist', [head, playAllBtn, listWrap]);

    const tracks = await fetchExternalPlaylistTracks(plItem);
    loadedPlTracks = tracks;
    clearEl(listWrap);
    if (!tracks.length) {
      listWrap.appendChild(el('p', { style: 'color:var(--mut,#b3b3b3);padding:10px 0', text: 'Could not load playlist tracks.' }));
      playAllBtn.addEventListener('click', () => {
        if (plItem.uri) startSpotifyPlayback({ id: plItem.id, uri: plItem.uri, title: plItem.name, artist: plItem.owner, cover: plItem.image, contextUri: plItem.uri });
      });
      return;
    }
    const ctxIds = tracks.map((x) => x.id);
    playAllBtn.addEventListener('click', () => {
      if (isNorm) closeNormalModal(); else closeModal();
      playIds(ctxIds, 0, { contextUri: plItem.uri || null });
    });
    for (const tr of tracks) {
      listWrap.appendChild(isNorm ? makeNormalTrackRow(tr, ctxIds, plItem.uri) : makeChordlyRow(tr, { ctxIds, contextUri: plItem.uri }));
    }
  }

  function renderSearchHistorySection(container, { isNorm, onPickQuery, onChanged }) {
    const hist = getSearchHistory();
    if (!hist.length) return false;
    const clrAllBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-chip' : 'mp-lyr-pill',
      style: 'font-size:12px;padding:4px 10px',
      text: 'Clear history',
    });
    clrAllBtn.addEventListener('click', () => {
      clearSearchHistory();
      onChanged();
    });
    container.appendChild(el('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin:8px 0 6px' }, [
      el(isNorm ? 'h2' : 'h3', { style: 'font-size:15px;margin:0', text: 'Recent searches' }),
      clrAllBtn,
    ]));
    const chipWrap = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px' });
    for (const hq of hist) {
      const rm = el('span', { style: 'margin-left:6px;opacity:.7;font-weight:700', text: '×' });
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        removeSearchHistory(hq);
        onChanged();
      });
      const chip = el('button', {
        type: 'button',
        className: isNorm ? 'spn-chip' : 'mp-lyr-pill',
      }, [hq, rm]);
      chip.addEventListener('click', () => onPickQuery(hq));
      chipWrap.appendChild(chip);
    }
    container.appendChild(chipWrap);
    return true;
  }

  function renderSearchFilterBar(container, activeType, onPickType, isNorm) {
    const tabs = [
      ['all', t('all')],
      ['tracks', t('songs')],
      ['artists', t('artists')],
      ['albums', t('albums')],
      ['playlists', t('playlists')],
    ];
    const row = el('div', {
      className: isNorm ? 'spn-chips mp-search-tabs' : 'spn-pills mp-search-tabs',
      style: 'position:relative;display:flex;gap:8px;overflow-x:auto;margin:6px 0 10px;padding:3px;scrollbar-width:none',
    });
    let activeBtn = null;
    for (const [id, lbl] of tabs) {
      const on = activeType === id;
      const b = el('button', {
        type: 'button',
        className: isNorm ? `spn-chip ${on ? 'on' : ''}`.trim() : `mp-lyr-pill ${on ? 'on' : ''}`.trim(),
        'data-search-tab': id,
        text: lbl,
      });
      if (on) activeBtn = b;
      b.addEventListener('click', () => {
        row.querySelectorAll('button[data-search-tab]').forEach((x) => x.classList.toggle('on', x === b));
        syncGlidingTab(row, b);
        onPickType(id);
      });
      row.appendChild(b);
    }
    container.appendChild(row);
    requestAnimationFrame(() => syncGlidingTab(row, activeBtn));
  }

  function renderRichSearchSections(container, { q, activeType, catalog, localTracks, searching, isNorm }) {
    const qLow = String(q || '').trim().toLowerCase();
    const locHits = (localTracks || []).filter((t) => `${t.title} ${t.artist} ${t.album || ''}`.toLowerCase().includes(qLow));
    const tracks = [...locHits];
    for (const h of (catalog?.tracks || [])) {
      if (!tracks.some((x) => x.id === h.id)) tracks.push(h);
    }
    const artists = catalog?.artists || [];
    const albums = catalog?.albums || [];
    const playlists = catalog?.playlists || [];

    const want = (k) => activeType === 'all' || activeType === k;
    let renderedCount = 0;

    if (want('tracks') && tracks.length) {
      const lim = activeType === 'tracks' ? 35 : 8;
      container.appendChild(el(isNorm ? 'h2' : 'h3', { style: 'font-size:16px;margin:10px 0 6px', text: 'Songs' }));
      for (const tr of tracks.slice(0, lim)) {
        const node = isNorm ? makeNormalTrackRow(tr, null, '__oneoff__') : makeChordlyRow(tr, { oneOff: true });
        node.addEventListener('click', () => addSearchHistory(q));
        container.appendChild(node);
        renderedCount++;
      }
    }

    if (want('artists') && artists.length) {
      const lim = activeType === 'artists' ? 20 : 5;
      container.appendChild(el(isNorm ? 'h2' : 'h3', { style: 'font-size:16px;margin:12px 0 6px', text: 'Artists' }));
      for (const art of artists.slice(0, lim)) {
        container.appendChild(makeArtistCardRow(art, isNorm, () => {
          addSearchHistory(q);
          const infoObj = {
            uri: art.uri,
            id: art.id,
            name: art.name,
            bio: art.genres?.length ? `${art.name} · ${art.genres.join(', ')}` : '',
            monthlyListeners: art.followers || 0,
            image: art.image || '',
            unverified: false,
          };
          if (isNorm) openNormalArtistView(art.name, infoObj);
          else openArtistPage(art.name, infoObj);
        }));
        renderedCount++;
      }
    }

    if (want('albums') && albums.length) {
      const lim = activeType === 'albums' ? 20 : 5;
      container.appendChild(el(isNorm ? 'h2' : 'h3', { style: 'font-size:16px;margin:12px 0 6px', text: 'Albums' }));
      for (const al of albums.slice(0, lim)) {
        const sub = `Album · ${al.artist}${al.totalTracks ? ` · ${al.totalTracks} tracks` : ''}`;
        container.appendChild(makeCatalogMediaRow(al, sub, isNorm, () => {
          addSearchHistory(q);
          openCatalogAlbumModal(al, isNorm);
        }));
        renderedCount++;
      }
    }

    if (want('playlists') && playlists.length) {
      const lim = activeType === 'playlists' ? 20 : 5;
      container.appendChild(el(isNorm ? 'h2' : 'h3', { style: 'font-size:16px;margin:12px 0 6px', text: 'Playlists' }));
      for (const pl of playlists.slice(0, lim)) {
        const sub = `Playlist · ${pl.owner}${pl.count ? ` · ${pl.count} songs` : ''}`;
        container.appendChild(makeCatalogMediaRow(pl, sub, isNorm, () => {
          addSearchHistory(q);
          openCatalogPlaylistModal(pl, isNorm);
        }));
        renderedCount++;
      }
    }

    if (!renderedCount) {
      container.appendChild(el('p', {
        className: isNorm ? 'spn-sub' : '',
        style: isNorm ? 'padding:12px 0' : 'color:var(--mut);padding:12px 0',
        text: searching ? 'Searching Spotify…' : 'No matching results found',
      }));
    }
  }

  let searchDebounce = null;
  function populateSearchResultsBox(srBox) {
    if (!srBox) return;
    clearEl(srBox);
    const q = (S.q || '').trim();
    const applyQuery = (picked) => {
      S.q = picked;
      const inp = document.getElementById('si');
      if (inp) inp.value = picked;
      addSearchHistory(picked);
      S.searching = true;
      populateSearchResultsBox(srBox);
      searchSpotifyCatalog(picked).then((cat) => {
        S.searching = false;
        S.searchCatalog = cat;
        S.searchResults = cat.tracks || [];
        populateSearchResultsBox(document.getElementById('sr'));
      });
    };

    if (!q) {
      const hadHist = renderSearchHistorySection(srBox, {
        isNorm: false,
        onPickQuery: applyQuery,
        onChanged: () => populateSearchResultsBox(srBox),
      });
      const quickCats = ['Pop', 'Hindi', 'Hip-Hop', 'Chill', 'Workout', 'Punjabi'];
      srBox.appendChild(el('h3', { style: 'font-size:15px;margin:8px 0 6px', text: hadHist ? 'Browse suggestions' : 'Quick search' }));
      const brow = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, quickCats.map((c) => {
        const b = el('button', { type: 'button', className: 'mp-lyr-pill', text: c });
        b.addEventListener('click', () => applyQuery(c));
        return b;
      }));
      srBox.appendChild(brow);
      return;
    }

    renderSearchFilterBar(srBox, S.searchType || 'all', (t) => {
      S.searchType = t;
      populateSearchResultsBox(srBox);
    }, false);
    renderRichSearchSections(srBox, {
      q,
      activeType: S.searchType || 'all',
      catalog: S.searchCatalog,
      localTracks: S.tracks,
      searching: S.searching,
      isNorm: false,
    });
  }

  function renderSearchView(view) {
    view.appendChild(el('header', null, [el('h1', { text: t('search') })]));
    const inp = el('input', {
      type: 'text',
      className: 'in mp-search-morph',
      id: 'si',
      placeholder: t('searchPh'),
      autocomplete: 'off',
      value: S.q || '',
    });
    const srBox = el('div', { id: 'sr' });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && inp.value.trim().length >= 2) {
        addSearchHistory(inp.value.trim());
      }
    });
    inp.addEventListener('input', () => {
      S.q = inp.value;
      populateSearchResultsBox(srBox);
      clearTimeout(searchDebounce);
      const qTrim = S.q.trim();
      if (qTrim.length >= 2) {
        S.searching = true;
        searchDebounce = setTimeout(async () => {
          const cat = await searchSpotifyCatalog(qTrim);
          S.searching = false;
          S.searchCatalog = cat;
          S.searchResults = cat.tracks || [];
          populateSearchResultsBox(document.getElementById('sr'));
        }, 220);
      } else {
        S.searchResults = [];
        S.searchCatalog = { tracks: [], artists: [], albums: [], playlists: [] };
        S.searching = false;
        populateSearchResultsBox(srBox);
      }
    });
    view.appendChild(inp);
    view.appendChild(srBox);
    populateSearchResultsBox(srBox);
  }

  let lastChordlyScrollTs = 0;
  let deferredHomeLibTimer = null;
  function computeHomeRenderSig() {
    const shelves = Array.isArray(S.spHomeShelves) ? S.spHomeShelves : [];
    const pls = Array.isArray(S.spPl) ? S.spPl : [];
    const trks = Array.isArray(S.tracks) ? S.tracks : [];
    const recs = Array.isArray(S.spRecent) ? S.spRecent : [];
    const heroUris = [
      ...shelves.flatMap((sh) => sh?.items || []).slice(0, 6).map((x) => x?.uri || x?.id || x?.name || x?.title || ''),
      ...pls.slice(0, 4).map((p) => `${p?.id || ''}:${p?.cover || ''}`),
      ...trks.slice(0, 4).map((t) => `${t?.id || ''}:${t?.cover || ''}`),
    ].join('|');
    const recIds = (recs.length ? recs : trks.slice(0, 5).map((t) => t?.id || '')).slice(0, 5).join(',');
    const av = AUTH.avatarUrl || '';
    return `${AUTH.isAnonymous ? 1 : 0}|${S.guestDismissed ? 1 : 0}|${av}|${shelves.length}|${pls.length}|${trks.length}|${recIds}|${heroUris}`;
  }

  function renderView(tab) {
    const view = document.getElementById('view');
    if (!view) return;
    if (tab === 'home') {
      const nextSig = computeHomeRenderSig();
      if (view.dataset.renderedTab === 'home' && view.dataset.homeSig === nextSig && view.children.length > 0) {
        return;
      }
      view.dataset.homeSig = nextSig;
    } else {
      delete view.dataset.homeSig;
    }
    const sameTab = view.dataset.renderedTab === tab;
    const sc = document.getElementById('scroll');
    const prevTop = sameTab ? (sc ? sc.scrollTop : view.scrollTop) : 0;
    const prevHs = sameTab ? Array.from(view.querySelectorAll('.hs')).map((h) => h.scrollLeft) : [];
    const frag = document.createDocumentFragment();
    if (tab === 'home') renderHomeView(frag);
    else if (tab === 'explore') renderExploreView(frag);
    else if (tab === 'radio') renderRadioView(frag);
    else if (tab === 'lib') renderLibView(frag);
    else if (tab === 'search') renderSearchView(frag);
    else if (tab === 'settings') renderChordlySettingsPage(frag);
    view.dataset.renderedTab = tab;
    view.replaceChildren(frag);
    if (sameTab) {
      if (prevTop > 0) {
        if (sc) sc.scrollTop = prevTop;
        else view.scrollTop = prevTop;
      }
      if (prevHs.length) {
        const nextHs = view.querySelectorAll('.hs');
        for (let i = 0; i < prevHs.length && i < nextHs.length; i++) {
          if (prevHs[i] > 0) nextHs[i].scrollLeft = prevHs[i];
        }
      }
    }
  }

  function refreshSpnIfActive(targets) {
    if (!PR.peekWeb || !spnInitialRendered) return;
    if (targets.includes(SPN.view)) spnShow(SPN.view);
  }
  function renderLibViewOrCurrent() {
    if (S.view === 'lib') renderView('lib');
    refreshSpnIfActive(['library', 'playlist']);
  }
  function renderAllViews() {
    if (!IS_DESKTOP_EXT) renderView(S.view);
    refreshSpnIfActive(['home', 'search', 'library', 'playlist', 'artist', 'stats']);
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onRenderViews === 'function') {
      try { pageWin.__mpDesktopUi.onRenderViews(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    }
  }
  function scheduleChordlyCoalescedRender(targets) {
    if (IS_DESKTOP_EXT) return;
    const view = document.getElementById('view');
    if (!view || !targets.includes(S.view)) return;
    if (view.children.length === 0) {
      renderView(S.view);
      return;
    }
    if (deferredHomeLibTimer) clearTimeout(deferredHomeLibTimer);
    const sinceScroll = Date.now() - lastChordlyScrollTs;
    const delayMs = sinceScroll < 500 ? 580 - sinceScroll : 560;
    deferredHomeLibTimer = setTimeout(() => {
      deferredHomeLibTimer = null;
      if (targets.includes(S.view)) {
        if (Date.now() - lastChordlyScrollTs < 320) {
          scheduleChordlyCoalescedRender(targets);
        } else {
          renderView(S.view);
        }
      }
    }, delayMs);
  }
  function renderHomeIfVisible() {
    scheduleChordlyCoalescedRender(['home']);
    if (PR.peekWeb && spnInitialRendered) renderNormalHome();
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onRenderViews === 'function') {
      try { pageWin.__mpDesktopUi.onRenderViews('home'); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    }
  }
  function renderLibIfVisible() {
    scheduleChordlyCoalescedRender(['lib']);
    refreshSpnIfActive(['library', 'playlist']);
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onRenderViews === 'function') {
      try { pageWin.__mpDesktopUi.onRenderViews('lib'); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    }
  }
  function renderHomeAndLibIfVisible() {
    scheduleChordlyCoalescedRender(['home', 'lib']);
    refreshSpnIfActive(['home', 'library', 'playlist']);
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onRenderViews === 'function') {
      try { pageWin.__mpDesktopUi.onRenderViews(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    }
  }
  function renderHome() { renderView('home'); }
  function renderLibrary() { renderView('lib'); }
  function renderSearchResults() { populateSearchResultsBox(document.getElementById('sr')); }

  function syncDockTabsLayout() {
    const showRadio = Boolean(PR.showRadioTab);
    const showExplore = !PR.hideExploreTab;
    const tabsNav = document.getElementById('tabs');
    if (tabsNav) {
      const buttons = Array.from(tabsNav.querySelectorAll('button.nav-tab'));
      let idx = 0;
      buttons.forEach((b) => {
        const isRadio = b.dataset.t === 'radio';
        const isExplore = b.dataset.t === 'explore';
        const hide = (isRadio && !showRadio) || (isExplore && !showExplore);
        b.style.display = hide ? 'none' : '';
        if (!hide) {
          b.dataset.index = String(idx++);
        }
      });
      tabsNav.style.setProperty('--dock-cols', String(Math.max(1, idx)));
    }
    if (pageWin.__mpDockCtrl && typeof pageWin.__mpDockCtrl.relayout === 'function') {
      pageWin.__mpDockCtrl.relayout(true);
    }
  }

  function setDockMorphed(morphed) {
    if (pageWin.__mpDockCtrl && typeof pageWin.__mpDockCtrl.setCollapsed === 'function') {
      pageWin.__mpDockCtrl.setCollapsed(Boolean(morphed));
      return;
    }
    const dock = document.getElementById('liquidDock');
    if (dock) dock.classList.toggle('is-morphed', Boolean(morphed));
  }

  function go(tab) {
    let normalized = tab === 'library' ? 'lib' : (tab || 'home');
    if (normalized === 'radio' && !PR.showRadioTab) normalized = 'home';
    if (normalized === 'explore' && PR.hideExploreTab) normalized = 'home';
    if (normalized !== 'lib') {
      S.openArtist = null;
    }
    S.view = normalized;
    renderView(normalized);
    // Opening Library tab quickly refreshes playlist counts/metadata (throttled, non-blocking)
    if (normalized === 'lib' && !S.open && !S.openArtist && !S.openCatalogPage && typeof fetchSpotifyPlaylists === 'function') {
      const nowLib = Date.now();
      if (!S._lastLibFastRefreshTs || (nowLib - S._lastLibFastRefreshTs) > 30000) {
        S._lastLibFastRefreshTs = nowLib;
        Promise.resolve().then(async () => {
          try {
            if (typeof AUTH !== 'undefined' && AUTH.accessToken) {
              await fetchSpotifyPlaylists(AUTH.accessToken);
              if (S.view === 'lib' && !S.open && !S.openArtist && !S.openCatalogPage) renderLibViewOrCurrent();
            }
          } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
        });
      }
    }
    const sc = document.getElementById('scroll');
    if (sc) sc.scrollTop = 0;
    setDockMorphed(false);
    syncDockTabsLayout();
    const tabBtns = Array.from(document.querySelectorAll('#tabs button.nav-tab'));
    tabBtns.forEach((b) => {
      const match = b.dataset.t === normalized && b.style.display !== 'none';
      b.classList.toggle('on', match);
      b.classList.toggle('is-active', match);
    });
    if (pageWin.__mpDockCtrl && typeof pageWin.__mpDockCtrl.syncActive === 'function') {
      pageWin.__mpDockCtrl.syncActive(normalized, false);
    }
  }
  function nav(tab) { go(tab); }

  /* ================== CHORDLY FULL PLAYER MORPHS, QUEUE & LIQUID MENU ================== */
  function flipEl(node, fromRect, dur = 650) {
    if (!node || !fromRect || PR.rm || typeof node.animate !== 'function' || typeof node.getBoundingClientRect !== 'function') return;
    try {
      const to = node.getBoundingClientRect();
      if (!to.width || !fromRect.width) return;
      const s = fromRect.width / to.width;
      const r = typeof getComputedStyle === 'function' ? getComputedStyle(node).borderRadius : '12px';
      node.animate(
        [
          { transformOrigin: '0 0', transform: `translate(${fromRect.left - to.left}px,${fromRect.top - to.top}px) scale(${s})`, borderRadius: `${(parseFloat(r) || 12) / s}px` },
          { transformOrigin: '0 0', transform: 'none', borderRadius: r },
        ],
        { duration: dur, easing: 'cubic-bezier(.2,.9,.2,1)' }
      );
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
  }

  function openFull() {
    const t = getCurrentTrack();
    if (!t) return toast('Pick a song to open the player');
    haptic('light');
    const full = document.getElementById('full');
    const mth = document.getElementById('mth');
    const art = document.getElementById('art');
    if (!full) return;
    const fromRect = mth && typeof mth.getBoundingClientRect === 'function' ? mth.getBoundingClientRect() : null;
    full.classList.add('open');
    updateUI();
    flipEl(art, fromRect, 280);
    // Defer heavy offscreen Queue DOM & Lyrics network kick until after the open animation frame
    setTimeout(() => {
      if (!full.classList.contains('open')) return;
      if (S.mode === 'q') renderQueuePane();
      ensureLyricsForCurrent();
      ensureLyricWordLoop();
    }, 120);
    resetIdleTimer();
  }

  function closeFull() {
    const full = document.getElementById('full');
    const art = document.getElementById('art');
    const mth = document.getElementById('mth');
    if (!full) return;
    haptic('light');
    clearIdleTimer();
    stopLyricWordLoop();
    full.classList.remove('menu-o', 'fs');
    if (!PR.rm && art && mth && typeof art.animate === 'function' && typeof art.getBoundingClientRect === 'function') {
      try {
        const f = art.getBoundingClientRect();
        const t = mth.getBoundingClientRect();
        if (f.width > 0 && t.width > 0) {
          const s = t.width / f.width;
          art.animate(
            [
              { transformOrigin: '0 0', transform: 'none' },
              { transformOrigin: '0 0', transform: `translate(${t.left - f.left}px,${t.top - f.top}px) scale(${s})` },
            ],
            { duration: 450, easing: 'cubic-bezier(.5,0,.2,1)' }
          );
        }
      } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    }
    full.classList.remove('open');
    full.dataset.landCanva = '0';
    full.dataset.portCanva = '0';
    // Stop background Canva <video> decoders immediately when player closes
    try {
      const vids = document.querySelectorAll('.mp-port-canva-vid, .mp-port-canva-bg-vid, #mp-land-canva video, #mp-land-canva-bg video');
      vids.forEach((v) => {
        try { if (v && typeof v.pause === 'function' && !v.paused) v.pause(); } catch (_ve) { /* ignore */ }
      });
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
  }

  function setMode(m) {
    const full = document.getElementById('full');
    const art = document.getElementById('art');
    if (!full) return;
    haptic('light');
    const fromRect = art && typeof art.getBoundingClientRect === 'function' ? art.getBoundingClientRect() : null;
    S.mode = S.mode === m ? 'art' : m;
    setDataAttr(full, 'm', S.mode);
    const skipArtFlip = full.dataset.portCanva === '1' || full.dataset.landCanva === '1';
    if (!skipArtFlip) flipEl(art, fromRect, 240);
    const bl = document.getElementById('bl');
    const bq = document.getElementById('bq');
    if (bl) bl.classList.toggle('on', S.mode === 'lyr');
    if (bq) bq.classList.toggle('on', S.mode === 'q');
    if (S.mode === 'lyr') {
      ensureLyricsForCurrent();
      requestAnimationFrame(() => {
        activeLyricIdx = -1;
        syncLyricsHighlight(true);
      });
    } else if (S.mode === 'q') {
      renderQueuePane();
    } else {
      updateUI();
    }
    ensureLyricWordLoop();
    resetIdleTimer();
  }

  function renderQueuePane() {
    const qPane = document.getElementById('q');
    if (!qPane) return;
    makeQueueReorderList(qPane, {
      headClass: 'qh',
      onReorder: () => {
        highlightPlayingRowOnly();
      },
    });
  }

  /* ================== UNIFIED BLURRED LONG-PRESS SONG CONTEXT MENU ================== */
  let _activeLpmOverlay = null;
  function closeAnchoredPopMenu() {
    const ov = document.querySelector('.mp-pop-overlay');
    if (!ov) return;
    ov.classList.add('closing');
    setTimeout(() => { try { ov.remove(); } catch (_err) { /* ignore */ } }, 150);
  }

  function openAnchoredPopMenu(anchorEl, title, items = []) {
    closeAnchoredPopMenu();
    closeSongContextMenu();
    const list = (items || []).filter(Boolean);
    if (!list.length) return;
    haptic('light');

    const vw = window.innerWidth || 390;
    const vh = window.innerHeight || 844;
    const rect = anchorEl && typeof anchorEl.getBoundingClientRect === 'function'
      ? anchorEl.getBoundingClientRect()
      : { left: vw - 56, right: vw - 16, top: 80, bottom: 112, width: 32, height: 32 };

    const overlay = el('div', { className: 'mp-pop-overlay', role: 'dialog', 'aria-label': title || 'Options' });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeAnchoredPopMenu();
    });
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        closeAnchoredPopMenu();
        document.removeEventListener('keydown', onEsc);
      }
    };
    document.addEventListener('keydown', onEsc);

    const card = el('div', { className: 'mp-pop-card' });
    if (title) card.appendChild(el('div', { className: 'mp-pop-hdr', text: title }));

    for (const it of list) {
      if (it.sep) {
        card.appendChild(el('div', { className: 'mp-pop-sep' }));
        continue;
      }
      const btnChildren = [];
      if (it.icon) {
        try { btnChildren.push(svgIc(it.icon)); } catch (_e) { /* skip unknown icon */ }
      }
      const meta = el('span', { className: 'mp-pop-meta' }, [
        el('b', { text: it.label || '' }),
        ...(it.sub ? [el('small', { text: it.sub })] : []),
      ]);
      btnChildren.push(meta);
      const btn = el('button', {
        type: 'button',
        className: `mp-pop-item ${it.danger ? 'danger' : ''}`.trim(),
      }, btnChildren);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic('light');
        closeAnchoredPopMenu();
        if (typeof it.onClick === 'function') it.onClick();
      });
      card.appendChild(btn);
    }

    const host = document.getElementById('mp-root') || document.body;
    overlay.appendChild(card);
    host.appendChild(overlay);

    // Measure card & anchor cleanly from button corner with viewport clamping
    const cw = Math.min(card.offsetWidth || 240, vw - 24);
    const ch = Math.min(card.offsetHeight || 260, vh - 32);
    const alignRight = rect.left > vw * 0.42;
    let left = alignRight ? (rect.right - cw) : rect.left;
    left = Math.max(12, Math.min(left, vw - cw - 12));
    const spaceBelow = vh - rect.bottom - 16;
    const openUp = spaceBelow < Math.min(ch, 220) && rect.top > ch * 0.6;
    let top = openUp ? (rect.top - ch - 6) : (rect.bottom + 6);
    top = Math.max(16, Math.min(top, vh - ch - 16));

    const ox = alignRight ? 'right' : 'left';
    const oy = openUp ? 'bottom' : 'top';
    card.style.transformOrigin = `${oy} ${ox}`;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  const homeArtistPfpMissTs = new Map();
  let homeArtistHydrateGen = 0;
  function hydrateHomeArtistAvatars(missingPfps) {
    if (!Array.isArray(missingPfps) || !missingPfps.length || typeof fetchArtistDetails !== 'function') return;
    const myGen = ++homeArtistHydrateGen;
    const now = Date.now();
    const queue = missingPfps.filter(({ aItem }) => {
      const k = normalizeArtistKey(aItem.name) || aItem.name.toLowerCase();
      const missTs = homeArtistPfpMissTs.get(k) || 0;
      return !missTs || (now - missTs) > 300000;
    }).slice(0, 10);
    if (!queue.length) return;
    let idx = 0;
    const workers = Math.min(2, queue.length);
    const waitIdleForHydrate = async () => {
      let guard = 0;
      while (guard++ < 14 && myGen === homeArtistHydrateGen) {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        const scrolling = typeof lastChordlyScrollTs === 'number' && (Date.now() - lastChordlyScrollTs < 300);
        const dockBusy = Boolean(pageWin.__mpDockAnimating);
        if (!scrolling && !dockBusy) return;
        await new Promise((r) => setTimeout(r, 180));
      }
    };
    const runWorker = async () => {
      while (idx < queue.length && myGen === homeArtistHydrateGen) {
        await waitIdleForHydrate();
        if (myGen !== homeArtistHydrateGen) return;
        const entry = queue[idx++];
        const { aItem, avatarInner } = entry;
        const k = normalizeArtistKey(aItem.name) || aItem.name.toLowerCase();
        try {
          const info = await fetchArtistDetails({ artist: aItem.name, title: aItem.name, artistUri: aItem.uri || '' });
          if (myGen !== homeArtistHydrateGen || !avatarInner.isConnected) return;
          if (info && info.image && !info.imageIsFallback) {
            avatarInner.classList.remove('mp-skel-circle');
            clearEl(avatarInner);
            avatarInner.appendChild(el('img', {
              src: info.image,
              alt: aItem.name,
              decoding: 'async',
              style: 'width:100%;height:100%;object-fit:cover',
            }));
          } else {
            homeArtistPfpMissTs.set(k, Date.now());
            avatarInner.classList.remove('mp-skel-circle');
            avatarInner.textContent = aItem.name[0].toUpperCase();
          }
        } catch (_err) {
          homeArtistPfpMissTs.set(k, Date.now());
          if (avatarInner.isConnected) {
            avatarInner.classList.remove('mp-skel-circle');
            avatarInner.textContent = aItem.name[0].toUpperCase();
          }
        }
      }
    };
    for (let w = 0; w < workers; w++) runWorker();
  }

  function closeSongContextMenu() {
    const ov = _activeLpmOverlay;
    if (!ov) return;
    _activeLpmOverlay = null;
    ov.classList.remove('open');
    setTimeout(() => { try { ov.remove(); } catch (_err) { /* ignore */ } }, 190);
  }

  function openSongContextMenu(t, anchorEl, opts = {}) {
    if (!t) return;
    closeSongContextMenu();
    haptic('medium');
    const isLiked = S.liked.has(t.id);
    const isLocal = t.source === 'local';
    const isDownloaded = isLocal || (S.downloadedIds && S.downloadedIds.has(t.id));
    const inOpenPl = S.view === 'lib' && S.open !== null && S.open !== 'liked';
    const openPl = inOpenPl ? findPlaylist(S.open) : null;
    const vw = window.innerWidth || 390;
    const vh = window.innerHeight || 844;
    const rect = anchorEl && typeof anchorEl.getBoundingClientRect === 'function'
      ? anchorEl.getBoundingClientRect()
      : { top: vh * 0.62, bottom: vh * 0.62 + 64, height: 64, left: 16 };

    const overlay = el('div', { className: 'mp-lpm-overlay', role: 'dialog', 'aria-label': `Options for ${t.title || 'Song'}` });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeSongContextMenu();
    });
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        closeSongContextMenu();
        document.removeEventListener('keydown', onEsc);
      }
    };
    document.addEventListener('keydown', onEsc);

    const subBits = [t.artist || (isLocal ? 'Local Audio' : 'Spotify')];
    if (isLocal) subBits.push('LOCAL');
    if (t.bitrate) subBits.push(`${t.bitrate} kbps`);
    const songCard = el('div', { className: 'mp-lpm-song' }, [
      makeCv(t),
      el('div', { className: 'mp-lpm-song-meta' }, [
        el('b', { text: t.title || 'Unknown Title' }),
        el('small', { text: subBits.join(' · ') }),
      ]),
      el('span', { className: 'mp-lpm-song-dur', text: t.dur > 0 ? fmt(t.dur) : '' }),
    ]);
    songCard.addEventListener('click', () => {
      closeSongContextMenu();
      playOneOffTrack(t);
    });

    const mkTopBtn = (iconName, label, activeCls, onClick) => {
      const btn = el('button', { type: 'button', className: `mp-lpm-top-btn ${activeCls || ''}`.trim() }, [
        svgIc(iconName),
        el('span', { text: label }),
      ]);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic('light');
        closeSongContextMenu();
        onClick();
      });
      return btn;
    };

    const mkRow = (iconName, label, onClick, extraRight = null, danger = false) => {
      const children = [
        svgIc(iconName),
        el('span', { className: 'mp-lpm-row-lbl', text: label }),
      ];
      if (extraRight) children.push(extraRight);
      const row = el('div', { className: `mp-lpm-row ${danger ? 'danger' : ''}`.trim(), role: 'button', tabindex: '0' }, children);
      row.addEventListener('click', (e) => {
        if (e.target && e.target.closest('.mp-lpm-inline-btn')) return;
        e.stopPropagation();
        haptic('light');
        closeSongContextMenu();
        onClick();
      });
      return row;
    };

    let inlineActionBtn = null;
    if (isLocal || isDownloaded) {
      inlineActionBtn = el('button', { type: 'button', className: 'mp-lpm-inline-btn', text: 'Delete' });
      inlineActionBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        haptic('medium');
        closeSongContextMenu();
        if (isLocal) {
          await removeTrackCompletely(t);
        } else if (S.downloadedIds) {
          S.downloadedIds.delete(t.id);
          saveLocalMeta();
          toast('Removed from downloads');
        }
      });
    } else if (inOpenPl && openPl && (openPl.editable || openPl.isLocal)) {
      inlineActionBtn = el('button', { type: 'button', className: 'mp-lpm-inline-btn danger', text: 'Remove' });
      inlineActionBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        haptic('medium');
        closeSongContextMenu();
        await ACT.rm_from_open({ id: t.id });
      });
    }

    const primaryArtistName = String(t.artist || '').split(',')[0].trim();
    const canOpenArtist = Boolean(primaryArtistName && !isInvalidArtistName(primaryArtistName));
    const panelKids = [
      el('div', { className: 'mp-lpm-top-actions' }, [
        mkTopBtn('star', isLiked ? 'Liked' : 'Like', isLiked ? 'is-liked' : '', () => ACT.toggle_like_id({ id: t.id })),
        mkTopBtn('spBan', 'Dislike', '', () => {
          toast(`Less like "${t.title || 'this song'}"`);
          if (S.liked.has(t.id)) ACT.toggle_like_id({ id: t.id });
        }),
        mkTopBtn('share', 'Share', '', () => ACT.share_track_id({ id: t.id })),
      ]),
      el('div', { className: 'mp-lpm-divider' }),
      mkRow('plist', 'Add to playlist', () => openPickPlaylistForTrack(t)),
      el('div', { className: 'mp-lpm-divider' }),
      mkRow('radio', 'Start radio', () => {
        playOneOffTrack(t);
        if (canOpenArtist) {
          searchSpotifyTracks(`${primaryArtistName} ${t.title}`).then((hits) => {
            const extras = hits.filter((h) => h.id !== t.id).slice(0, 12);
            extras.forEach((h) => addToUpNext(h));
            if (extras.length) renderQueuePane();
          }).catch(() => { });
        }
        toast(`Radio started from "${t.title}"`);
      }),
      mkRow('pnext', 'Play next', () => { addToUpNext(t, { front: true }); renderQueuePane(); }),
      mkRow('aqueue', 'Add to queue', () => { addToUpNext(t); renderQueuePane(); }),
      ...(canOpenArtist ? [
        mkRow('spArtist', 'Go to artist', () => {
          openArtistPage(primaryArtistName, { uri: t.artistUri || '', name: primaryArtistName });
        }),
      ] : []),
      el('div', { className: 'mp-lpm-divider' }),
      mkRow('spInfoAlt', 'Song Info', () => openSongInfoModal(t)),
    ];

    const panel = el('div', { className: 'mp-lpm-panel' }, panelKids);
    const estCardH = 70;
    const estMenuH = 388;
    const safeTop = 58;
    const safeBottom = 34;
    const preferredTop = Math.max(safeTop + estMenuH + 14, Math.min(vh - estCardH - safeBottom, rect.top));
    const showAbove = preferredTop - 14 - estMenuH >= safeTop;

    const finalCardTop = showAbove
      ? Math.max(safeTop + estMenuH + 14, Math.min(vh - estCardH - safeBottom, Math.max(rect.top, vh * 0.56)))
      : Math.max(safeTop, Math.min(vh - estMenuH - estCardH - 28, rect.top));

    songCard.style.top = `${Math.round(finalCardTop)}px`;
    const leftEdge = Math.max(16, Math.min(vw - 288, (vw - Math.min(440, vw - 32)) / 2));
    panel.style.left = `${Math.round(leftEdge)}px`;
    if (showAbove) {
      panel.style.bottom = `${Math.round(vh - finalCardTop + 12)}px`;
    } else {
      panel.classList.add('from-top');
      panel.style.top = `${Math.round(finalCardTop + estCardH + 12)}px`;
    }

    // Format multiline "Saved to\nDownloads" cleanly without innerHTML
    panel.querySelectorAll('.mp-lpm-row-lbl').forEach((lbl) => {
      if (lbl.textContent && lbl.textContent.includes('\n')) {
        lbl.style.whiteSpace = 'pre-line';
      }
    });

    overlay.appendChild(panel);
    overlay.appendChild(songCard);
    (document.getElementById('mp-root') || document.body).appendChild(overlay);
    _activeLpmOverlay = overlay;
    requestAnimationFrame(() => {
      if (_activeLpmOverlay === overlay) overlay.classList.add('open');
    });
  }

  function attachSongLongPressMenu(rowNode, t, opts = {}) {
    if (!rowNode || !t) return;
    let holdTimer = 0;
    let holdX = 0;
    let holdY = 0;
    const clearHold = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
    };
    rowNode.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      if (e.target && e.target.closest('.row-dots, .save-morph-btn, button.icon-btn')) return;
      holdX = Number(e.clientX || 0);
      holdY = Number(e.clientY || 0);
      clearHold();
      holdTimer = setTimeout(() => {
        holdTimer = 0;
        rowNode.dataset.holdTs = String(Date.now());
        openSongContextMenu(t, rowNode, opts);
      }, 450);
    });
    rowNode.addEventListener('pointermove', (e) => {
      if (holdTimer && (Math.abs(Number(e.clientX || 0) - holdX) > 10 || Math.abs(Number(e.clientY || 0) - holdY) > 10)) {
        clearHold();
      }
    });
    rowNode.addEventListener('pointerup', clearHold);
    rowNode.addEventListener('pointercancel', clearHold);
    rowNode.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      rowNode.dataset.holdTs = String(Date.now());
      openSongContextMenu(t, rowNode, opts);
    });
  }

  function openLocalSongEditSheet(t) {
    if (!t) return;
    const titleInp = el('input', { className: 'ch-fld', type: 'text', placeholder: 'Song title', value: t.title || '' });
    const artInp = el('input', { className: 'ch-fld', type: 'text', placeholder: 'Artist name', value: t.artist || 'Local Audio' });
    const covPrev = el('div', { style: 'width:84px;height:84px;border-radius:16px;overflow:hidden;margin:4px auto 10px;background:rgba(255,255,255,0.1);display:grid;place-items:center' }, [
      t.cover ? el('img', { src: t.cover, alt: '', style: 'width:100%;height:100%;object-fit:cover' }) : el('span', { style: 'font-size:28px', text: '♪' }),
    ]);
    let nextCover = t.cover || '';
    const pickCovBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%;margin-bottom:8px', text: 'Pick Cover Image from Device' });
    pickCovBtn.addEventListener('click', () => {
      const fInp = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
      fInp.addEventListener('change', () => {
        const file = fInp.files && fInp.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          const im = new Image();
          im.onload = () => {
            try {
              const sz = 420;
              const cv = document.createElement('canvas');
              cv.width = sz;
              cv.height = sz;
              const ctx = cv.getContext('2d');
              const s = Math.max(sz / im.width, sz / im.height);
              ctx.drawImage(im, (sz - im.width * s) / 2, (sz - im.height * s) / 2, im.width * s, im.height * s);
              nextCover = cv.toDataURL('image/jpeg', 0.84);
              clearEl(covPrev);
              covPrev.appendChild(el('img', { src: nextCover, alt: '', style: 'width:100%;height:100%;object-fit:cover' }));
            } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          };
          im.src = r.result;
        };
        r.readAsDataURL(file);
      });
      document.body.appendChild(fInp);
      fInp.click();
      setTimeout(() => fInp.remove(), 3000);
    });
    const saveBtn = el('button', { type: 'button', className: 'ch-btn', style: 'width:100%', text: 'Save Song Details' });
    saveBtn.addEventListener('click', () => {
      const nextT = (titleInp.value || '').trim();
      const nextA = (artInp.value || '').trim();
      if (nextT) t.title = nextT;
      if (nextA) t.artist = nextA;
      if (nextCover) t.cover = nextCover;
      upsertTrack(t);
      if (S.localActiveTrack && S.localActiveTrack.id === t.id) S.localActiveTrack = t;
      if (!localMeta.trackEdits || typeof localMeta.trackEdits !== 'object') localMeta.trackEdits = {};
      localMeta.trackEdits[t.id] = { title: t.title, artist: t.artist, cover: t.cover || '' };
      saveLocalMeta();
      closeModal();
      renderAllViews();
      updateUI();
      toast('Saved local song metadata ✓');
    });
    openModal('Edit Local Song', [
      covPrev,
      pickCovBtn,
      el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Song Name' }),
      titleInp,
      el('small', { style: 'color:var(--mut,#b3b3b3)', text: 'Artist Name' }),
      artInp,
      saveBtn,
    ]);
  }

  function restartPlaybackEngine() {
    savePR();
    savePlaybackResumeState(true);
    SP_MEDIA.trackSwitchTs = 0;
    SP_MEDIA.stallRecoveryCount = 0;
    SP_MEDIA.adActive = false;
    S.pendingSpPlay = null;
    activePlayRequestToken++;
    try { stopSpatial8dOrbit(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    try {
      if (audioCtx) { audioCtx.close().catch(() => { }); audioCtx = null; eqFilters = []; }
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    if (!IS_DESKTOP_EXT && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.restartApp === 'function') {
      toast('Refreshing Lucent audio engine…');
      setTimeout(() => {
        try { pageWin.AndroidMedia.restartApp(); } catch { try { location.reload(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); } }
      }, 120);
      return;
    }
    toast('Refreshing player…');
    setTimeout(() => { try { location.reload(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); } }, 120);
  }

  function buildPopMenu() {
    const pop = document.getElementById('pop');
    if (!pop) return;
    clearEl(pop);
    const t = getCurrentTrack();
    if (!t) return;
    pop.dataset.popTrackId = t.id || '';
    const isLiked = S.liked.has(t.id);

    const likeBtn = el('button', { type: 'button', className: isLiked ? 'on' : '' }, [svgIc('star', 'so'), 'Like']);
    likeBtn.addEventListener('click', () => {
      ACT.like();
      buildPopMenu();
    });
    const shBtn = el('button', { type: 'button' }, [svgIc('share', 'so'), 'Share']);
    shBtn.addEventListener('click', () => {
      document.getElementById('full')?.classList.remove('menu-o');
      ACT.share_track_id({ id: t.id });
    });
    pop.appendChild(el('div', { className: 'mt3' }, [likeBtn, shBtn]));

    const addDiv = () => pop.appendChild(el('div', { className: 'mh' }));
    const addMi = (iconName, label, subText, handler, opts = {}) => {
      const children = [svgIc(iconName, 'so')];
      const textWrap = el('span', null, [label]);
      if (subText) textWrap.appendChild(el('small', { text: subText }));
      children.push(textWrap);
      const b = el('button', {
        type: 'button',
        className: 'mi',
        disabled: Boolean(opts.disabled),
        style: opts.disabled ? 'opacity:0.4;pointer-events:none;cursor:not-allowed' : '',
      }, children);
      b.addEventListener('click', () => {
        if (!opts.disabled) handler();
      });
      pop.appendChild(b);
    };
    const closeMenu = () => document.getElementById('full')?.classList.remove('menu-o');

    addDiv();
    addMi('plist', 'Add to playlist', 'Save song to a playlist', () => { closeMenu(); openPickPlaylistForTrack(t); });
    addDiv();
    addMi('pnext', 'Play next', 'Move to top of Up Next', () => {
      closeMenu();
      addToUpNext(t, { front: true });
      renderQueuePane();
    });
    addMi('aqueue', 'Add to queue', 'Append after current queue', () => { closeMenu(); addToUpNext(t); renderQueuePane(); });
    addMi('shuf', 'Shuffle mode', SHUFFLE_LABELS[S.shuffleMode || 'off'] || 'No Shuffle', () => { ACT.shuf(); buildPopMenu(); });
    addMi('rep', 'Repeat', ['Off', 'All', 'One'][S.rep || 0], () => { ACT.rep(); buildPopMenu(); });
    addMi('clock', 'Playback speed', `${S.speed || 1}x`, () => {
      const spds = [0.75, 1, 1.25, 1.5, 2];
      const nextSpd = spds[(spds.indexOf(S.speed || 1) + 1) % spds.length];
      setActivePlaybackSpeed(nextSpd);
      toast(`Playback speed: ${nextSpd}x`);
      buildPopMenu();
    });
    const abSub = abLoop.a !== null && abLoop.b !== null
      ? `Active: ${fmt(abLoop.a)} – ${fmt(abLoop.b)}`
      : (abLoop.a !== null ? `Point A set (${fmt(abLoop.a)}) — tap for B` : 'Off');
    addMi('rep', 'A–B Repeat Loop', abSub, () => {
      const curSec = getCurrentPosition();
      if (abLoop.a === null) {
        abLoop.a = Math.max(0, curSec);
        abLoop.b = null;
        toast(`Loop Point A set at ${fmt(abLoop.a)}`);
      } else if (abLoop.b === null) {
        if (curSec > abLoop.a + 1.5) {
          abLoop.b = curSec;
          toast(`A–B Loop active: ${fmt(abLoop.a)} → ${fmt(abLoop.b)}`);
        } else {
          abLoop = { a: null, b: null, lastJumpTs: 0 };
          toast('Point B must be after A — Loop cleared');
        }
      } else {
        abLoop = { a: null, b: null, lastJumpTs: 0 };
        toast('A–B Loop cleared');
      }
      buildPopMenu();
    });
    addMi('spark', 'Share lyric quote card', 'Create lyric poster image', () => { closeMenu(); shareLyricQuoteCard(t); });
    addDiv();
    addMi('search', 'Open song in Search', t.title, () => {
      closeMenu();
      closeFull();
      S.q = t.title;
      go('search');
      searchSpotifyTracks(t.title).then((hits) => { S.searchResults = hits; renderSearchResults(); });
    });
    addMi('chart', 'Listening stats', `${Math.round((STATS.totalSeconds || 0) / 60)} min total`, () => {
      closeMenu();
      openListeningStatsModal();
    });
    if (t.artist && !isInvalidArtistName(t.artist)) {
      addMi('user', 'Go to artist', t.artist.split(',')[0].trim(), () => {
        closeMenu();
        closeFull();
        openArtistPage(t.artist.split(',')[0].trim(), { uri: t.artistUri || '', name: t.artist.split(',')[0].trim() });
      });
    }
    addMi('info', 'Song info', `${t.source === 'spotify' ? 'Spotify' : (t.source === 'regional' ? `Regional ${t.region || 'PK'}` : 'Local')} · ${fmt(getCurrentDuration())}`, () => {
      closeMenu();
      openSongInfoModal(t);
    });
    addDiv();
    addMi('moon', 'Sleep timer', typeof getSleepTimerLabel === 'function' ? getSleepTimerLabel() : (sleepEndOfTrack ? 'End of song' : (S.sleep ? `${S.sleep} min` : 'Off')), () => {
      closeMenu();
      if (typeof openSleepTimerDropdown === 'function') openSleepTimerDropdown();
      else cycleSleepTimer();
    });
    const curT = getCurrentTrack();
    const curOff = getActiveLyricOffset(curT);
    addMi('lyricsOpt', 'Lyrics Options & Search', `${String(PR.lyrProv || 'auto').toUpperCase()} · Size ${(PR.lyrSize || 'md').toUpperCase()}`, () => {
      closeMenu();
      openLyricsChooserSheet();
    });
    const popCvProbe = typeof getCanvasVideoInfoForCurrent === 'function' ? getCanvasVideoInfoForCurrent({ ignoreToggle: true }) : { hasVideo: false };
    const popHasCanva = Boolean(popCvProbe && popCvProbe.hasVideo);
    addMi('mobileCanva', 'Canva / Music Video', popHasCanva ? (PR.mobileCanvaEnabled !== false ? 'On (Portrait & Landscape)' : 'Off (Tap to enable)') : 'Unavailable for this song', () => {
      if (!popHasCanva) return;
      PR.mobileCanvaEnabled = !(PR.mobileCanvaEnabled !== false);
      savePR();
      updateUI();
      buildPopMenu();
      toast(PR.mobileCanvaEnabled ? 'Canva / Music Video enabled' : 'Canva / Music Video turned off');
    }, { disabled: !popHasCanva });
    addMi('sliders', 'Lyrics offset', curOff ? `${curOff > 0 ? '+' : ''}${curOff}s` : '0s', () => {
      const next = curOff >= 1.5 ? -1.5 : Math.round((curOff + 0.5) * 10) / 10;
      const applied = setActiveLyricOffset(curT, next);
      toast(`Lyrics offset ${applied > 0 ? '+' : ''}${applied}s`);
      buildPopMenu();
    });
    addMi('rep', 'Restart Engine', 'Reset audio & sync', () => {
      closeMenu();
      restartPlaybackEngine();
    });
    addDiv();
    addMi('cast', 'Normal Spotify UI', 'Switch view', () => {
      closeMenu();
      closeFull();
      PR.peekWeb = true;
      applyPreferences();
      toast('Switched to Normal Spotify UI (Work in Progress)');
    });
    addMi('gear', 'Settings & Account', AUTH.displayName || (AUTH.isAnonymous === false ? 'Signed in' : 'Guest'), () => {
      closeMenu();
      openSettingsModal();
    });
  }

  /* ================== UI UPDATE / SYNC HELPERS ================== */
  function highlightPlayingRowOnly() {
    const cur = getCurrentTrack();
    const curId = cur?.id || '';
    const curUri = cur?.uri || '';
    document.querySelectorAll('#mp-root .row[data-track-id]').forEach((row) => {
      const tid = row.dataset.trackId;
      const isOn = Boolean(cur && (tid === curId || (curUri && getTrack(tid)?.uri === curUri)));
      row.classList.toggle('on', isOn);
    });
  }

  function updatePlayStateOnly() {
    const paused = isCurrentPaused();
    const pKey = paused ? '1' : '0';
    document.querySelectorAll('#mp-root .pp').forEach((pp) => {
      pp.classList.toggle('play', paused);
      if (pp.dataset.paused !== pKey) {
        pp.dataset.paused = pKey;
        clearEl(pp);
        pp.appendChild(svgIc(paused ? 'play' : 'pause'));
      }
    });
    const mppBtn = document.getElementById('mpp');
    if (mppBtn && mppBtn.dataset.paused !== pKey) {
      mppBtn.dataset.paused = pKey;
      clearEl(mppBtn);
      mppBtn.appendChild(svgIc(paused ? 'play' : 'pause'));
    }
    const spnShell = document.getElementById('spn-shell');
    if (spnShell) spnShell.classList.toggle('playing', !paused);
    if (typeof syncNormalPlayButtons === 'function') syncNormalPlayButtons(paused);
    ensureLyricWordLoop();
    notifyNativeMediaState();
  }

  let lastPreviewLyricTs = 0;
  let lastSeekTxtSec = -1;
  let lastSeekDurSec = -1;
  let _seekFillNode = null;
  let _seekCurNode = null;
  let _seekRemNode = null;
  let _spnMiniBarNode = null;

  let _spnSeekCache = [];
  let _spnCurCache = [];
  let _spnDurCache = [];
  function refreshSpnSeekCache() {
    _spnSeekCache = Array.from(document.querySelectorAll('#spn-np .spn-seek, #spn-lyrics .spn-seek')).map((bar) => ({
      bar,
      fill: bar.querySelector('i'),
      knob: bar.querySelector('u'),
    }));
    _spnCurCache = Array.from(document.querySelectorAll('#spn-np .spn-cur, #spn-lyrics .spn-cur'));
    _spnDurCache = Array.from(document.querySelectorAll('#spn-np .spn-dur, #spn-lyrics .spn-dur'));
  }

  function applySeekBarTransforms(ratio) {
    const r = Math.max(0, Math.min(1, ratio));
    const scaleStr = `scaleX(${r.toFixed(4)})`;
    if (!_seekFillNode || !_seekFillNode.isConnected) _seekFillNode = document.querySelector('#seek .fill');
    if (_seekFillNode) _seekFillNode.style.transform = scaleStr;
    if (!_spnMiniBarNode || !_spnMiniBarNode.isConnected) _spnMiniBarNode = document.querySelector('#spn-mini .mini-progress-fill, #spn-mini .spn-bar i');
    if (_spnMiniBarNode) _spnMiniBarNode.style.transform = scaleStr;
    if (PR.peekWeb) {
      if (!_spnSeekCache.length || !_spnSeekCache[0].bar.isConnected) refreshSpnSeekCache();
      for (const entry of _spnSeekCache) {
        const { bar, fill: elFill, knob } = entry;
        if (elFill) elFill.style.transform = scaleStr;
        if (knob) {
          const w = bar.clientWidth || 0;
          if (w > 0) {
            knob.style.left = '0px';
            knob.style.transform = `translate3d(${(r * w).toFixed(2)}px, 0, 0)`;
          } else {
            knob.style.transform = '';
            knob.style.left = `${(r * 100).toFixed(2)}%`;
          }
        }
      }
    }
  }

  function previewSeekRatio(pct) {
    const dur = getCurrentDuration();
    const ratio = Math.max(0, Math.min(1, Number(pct) || 0));
    const pos = dur * ratio;
    applySeekBarTransforms(ratio);
    if (!_seekCurNode || !_seekCurNode.isConnected) _seekCurNode = document.getElementById('cur');
    if (!_seekRemNode || !_seekRemNode.isConnected) _seekRemNode = document.getElementById('rem');
    if (_seekCurNode) _seekCurNode.textContent = fmt(pos);
    if (_seekRemNode && dur > 0) _seekRemNode.textContent = '-' + fmt(Math.max(0, dur - pos));
    lastSeekTxtSec = Math.floor(pos);
    if (PR.peekWeb) {
      if (!_spnCurCache.length || !_spnCurCache[0].isConnected) refreshSpnSeekCache();
      const posTxt = fmt(pos);
      for (const n of _spnCurCache) n.textContent = posTxt;
    }
    const now = Date.now();
    if (LY.length && now - lastPreviewLyricTs >= 55) {
      lastPreviewLyricTs = now;
      syncLyricsHighlight(true, pos);
    }
  }

  function updateSeekDisplay() {
    const pos = getCurrentPosition();
    const dur = getCurrentDuration();
    const ratio = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
    applySeekBarTransforms(ratio);
    const posSec = Math.floor(pos);
    const durSec = Math.floor(dur);
    if (posSec !== lastSeekTxtSec || durSec !== lastSeekDurSec) {
      lastSeekTxtSec = posSec;
      lastSeekDurSec = durSec;
      if (!_seekCurNode || !_seekCurNode.isConnected) _seekCurNode = document.getElementById('cur');
      if (!_seekRemNode || !_seekRemNode.isConnected) _seekRemNode = document.getElementById('rem');
      if (_seekCurNode) _seekCurNode.textContent = fmt(pos);
      if (_seekRemNode) _seekRemNode.textContent = '-' + fmt(Math.max(0, dur - pos));
      if (PR.peekWeb) {
        if (!_spnCurCache.length || !_spnCurCache[0].isConnected) refreshSpnSeekCache();
        const curText = fmt(pos);
        const durText = dur > 0 ? fmt(dur) : '0:00';
        for (const n of _spnCurCache) n.textContent = curText;
        for (const n of _spnDurCache) n.textContent = durText;
      }
    }
  }

  let lastNativeReportSig = '';
  function notifyNativeMediaState() {
    const t = getCurrentTrack();
    if (!t || !t.title) return;
    const paused = isCurrentPaused();
    const liked = Boolean(S.liked.has(t.id));
    const durMs = Math.round((getCurrentDuration() || 0) * 1000);
    const posMs = Math.round((getCurrentPosition() || 0) * 1000);
    const sig = `${t.title}|${t.artist}|${paused}|${liked}|${Math.floor(posMs / 2000)}`;
    if (sig === lastNativeReportSig) return;
    lastNativeReportSig = sig;
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.updateTrackRich === 'function') {
        pageWin.AndroidMedia.updateTrackRich(t.title, t.artist || 'Spotify', !paused, durMs, posMs, t.cover || '', liked);
      } else if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.updateTrackWithArt === 'function') {
        pageWin.AndroidMedia.updateTrackWithArt(t.title, t.artist || 'Spotify', !paused, durMs, posMs, t.cover || '');
        if (typeof pageWin.AndroidMedia.updateLikedState === 'function') {
          pageWin.AndroidMedia.updateLikedState(liked);
        }
      } else if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.updateTrack === 'function') {
        pageWin.AndroidMedia.updateTrack(t.title, t.artist || 'Spotify', !paused);
      }
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
  }

  function applyCoverToNode(cvNode, track) {
    if (!cvNode) return;
    const title = track?.title || 'Not playing';
    const cover = track?.cover || '';
    const sig = `${cover}|${title}`;
    if (cvNode.dataset.lastCoverKey === sig) return;
    cvNode.dataset.lastCoverKey = sig;
    clearEl(cvNode);
    const [c1, c2] = trackColors(track);
    cvNode.style.setProperty('--a', c1);
    cvNode.style.setProperty('--b', c2);
    const initial = (title.trim()[0] || '♪').toUpperCase();
    if (cover) {
      cvNode.classList.add('has-art');
      cvNode.setAttribute('data-l', '');
      const img = el('img', { className: 'cv-img', src: cover, alt: title });
      img.addEventListener('error', () => {
        cvNode.classList.remove('has-art');
        cvNode.setAttribute('data-l', initial);
        img.remove();
      });
      cvNode.appendChild(img);
    } else {
      cvNode.classList.remove('has-art');
      cvNode.setAttribute('data-l', initial);
    }
  }

  function updateUI() {
    const t = getCurrentTrack();
    const paused = isCurrentPaused();
    const mt = document.getElementById('mt');
    const ma = document.getElementById('ma');
    const ft = document.getElementById('ft');
    const fa = document.getElementById('fa');
    if (mt) mt.textContent = t ? t.title : 'Not playing';
    if (ft) ft.textContent = t ? t.title : 'Not playing';
    if (ma) ma.textContent = t ? (t.artist || 'Spotify') : 'Tap a song';
    if (fa) fa.textContent = t ? (t.artist || 'Spotify') : '';

    const artEl = document.getElementById('art');
    const mthEl = document.getElementById('mth');
    const nextArtKey = t ? `${t.id || ''}|${t.cover || ''}` : '';
    const artChanged = Boolean(artEl && artEl.dataset.lastArtKey && artEl.dataset.lastArtKey !== nextArtKey);
    if (artEl) artEl.dataset.lastArtKey = nextArtKey;
    const hdTrack = t && t.cover ? { ...t, cover: toHdCoverUrl(t.cover) } : t;
    applyCoverToNode(mthEl, t);
    applyCoverToNode(artEl, hdTrack);
    if (artChanged && PR.animMode !== 'none') {
      [artEl, mthEl].forEach((node, idx) => {
        if (!node || typeof node.animate !== 'function') return;
        try {
          node.animate(
            [
              { opacity: 0.35, transform: idx === 0 ? 'translate3d(28px, 0, 0) scale(0.92)' : 'scale(0.84)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            ],
            { duration: idx === 0 ? 360 : 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      });
    }
    const fBlurBg = document.getElementById('f-blur-bg');
    if (fBlurBg) {
      const covUrl = toHdCoverUrl(t?.cover || '');
      if (fBlurBg.dataset.lastBg !== covUrl) {
        fBlurBg.dataset.lastBg = covUrl;
        if (covUrl) {
          fBlurBg.style.backgroundImage = `url("${covUrl.replace(/"/g, '\\"')}")`;
          fBlurBg.classList.add('has-img');
        } else {
          fBlurBg.style.backgroundImage = '';
          fBlurBg.classList.remove('has-img');
        }
      }
    }

    const paletteKey = `${t?.title || ''}|${t?.cover || ''}`;
    if (document.documentElement.dataset.mpLastPalette !== paletteKey) {
      document.documentElement.dataset.mpLastPalette = paletteKey;
      const [c1, c2] = trackColors(t);
      applyChordlyPalette(c1, c2);
      if (t?.cover) resolveCoverHue(t.cover, t.title);
    }

    const pf = document.querySelector('#full .pf');
    if (pf) {
      let ctxText = t ? (t.source === 'spotify' ? 'Playing from Spotify' : 'Playing from Device') : 'Lucent';
      if (S.activeContextUri) {
        if (S.activeContextUri.includes(':collection')) ctxText = 'Playing from Liked Songs';
        else {
          const pl = getAllPlaylists().find((p) => p.uri === S.activeContextUri);
          if (pl) ctxText = `Playing from ${pl.name}`;
        }
      }
      pf.textContent = ctxText;
    }

    const fullEl = document.getElementById('full');
    if (fullEl) {
      if (t && !IS_DESKTOP_EXT && typeof ensureSpotifyCanvasForCurrent === 'function') {
        ensureSpotifyCanvasForCurrent({ probeOnly: PR.mobileCanvaEnabled === false });
      }
      const probeCv = typeof getCanvasVideoInfoForCurrent === 'function' ? getCanvasVideoInfoForCurrent({ ignoreToggle: true }) : { hasVideo: false, src: '' };
      const hasRealCanva = Boolean(probeCv && probeCv.hasVideo);
      const hasTrackCanva = hasRealCanva;
      const isCanvaOn = Boolean(hasTrackCanva && PR.mobileCanvaEnabled !== false);
      fullEl.dataset.paused = paused ? '1' : '0';

      const isLandscapeScreen = typeof window !== 'undefined' && (
        (window.innerWidth >= 560 && window.innerWidth > window.innerHeight) ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(orientation: landscape) and (min-width: 560px)').matches)
      );

      document.querySelectorAll('#mp-root .mp-lyr-mv-pill').forEach((pill) => {
        pill.disabled = !hasTrackCanva;
        pill.classList.toggle('on', isCanvaOn);
        pill.title = hasTrackCanva ? 'Toggle Music Video / Canva' : 'No Music Video or Canva available for this song';
        pill.textContent = hasTrackCanva ? (isCanvaOn ? 'Canva / Video: On' : 'Canva / Video: Off') : 'Canva / Video: Unavailable';
        pill.style.opacity = hasTrackCanva ? '' : '0.38';
        pill.style.cursor = hasTrackCanva ? '' : 'not-allowed';
        pill.style.pointerEvents = hasTrackCanva ? '' : 'none';
      });
      if (fullEl.classList.contains('menu-o')) {
        const popEl = document.getElementById('pop');
        const nextPopState = `${t?.id || ''}|${hasRealCanva ? '1' : '0'}|${PR.mobileCanvaEnabled !== false ? '1' : '0'}`;
        if (popEl && popEl.dataset.popSyncKey !== nextPopState) {
          popEl.dataset.popSyncKey = nextPopState;
          buildPopMenu();
        }
      }
      const prevLandCanva = fullEl.dataset.landCanva;
      const enableLand = Boolean(isLandscapeScreen && isCanvaOn && PR.landscapeCanvaLyrics !== false && t && fullEl.classList.contains('open'));
      const renderCanvaStage = enableLand;
      fullEl.dataset.landCanva = enableLand ? '1' : '0';
      fullEl.dataset.canvaSide = PR.landscapeCanvaSide === 'right' ? 'right' : 'left';

      // Portrait Canva / Music Video directly inside #art + full-screen blurred video layer in #mp-port-canva-bg
      const enablePortCanva = Boolean(!isLandscapeScreen && isCanvaOn && t && fullEl.classList.contains('open') && (S.mode === 'art' || S.mode === 'lyr'));
      fullEl.dataset.portCanva = enablePortCanva ? '1' : '0';
      const portBgBox = document.getElementById('mp-port-canva-bg');
      const spVidElP = hasRealCanva ? (probeCv?.el || null) : null;
      const vidUrlP = hasRealCanva ? (probeCv?.directUrl || probeCv?.src || '') : '';
      const curTrackKey = String(t?.id || t?.uri || '');
      const syncPortBgVid = (fgVidEl) => {
        if (!portBgBox) return;
        let bgV = portBgBox.querySelector('.mp-port-canva-bg-vid');
        // Save an entire video decoder (~30-50MB Graphics RAM): only run blurred bg video while Lyrics pane is open!
        const needPortBg = Boolean(enablePortCanva && S.mode === 'lyr' && document.documentElement.dataset.lowBattery !== '1');
        if (!needPortBg || (!vidUrlP && !spVidElP && !fgVidEl)) {
          if (bgV) {
            try { bgV.pause(); bgV.srcObject = null; bgV.removeAttribute('src'); bgV.load(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            bgV.remove();
          }
          return;
        }
        const bgSig = `${curTrackKey}|${vidUrlP || (spVidElP ? 'stream' : '')}`;
        if (!bgV || bgV.dataset.pSig !== bgSig) {
          if (bgV) {
            try { bgV.pause(); bgV.srcObject = null; bgV.removeAttribute('src'); bgV.load(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            bgV.remove();
          }
          bgV = el('video', {
            className: 'mp-port-canva-bg-vid',
            autoplay: '1',
            muted: '1',
            loop: '1',
            playsinline: '1',
            preload: 'auto',
            'data-p-sig': bgSig,
          });
          bgV.muted = true;
          bgV.defaultMuted = true;
          bgV.loop = true;
          bgV.playsInline = true;
          bgV.setAttribute('muted', '');
          bgV.setAttribute('playsinline', '');
          bgV.setAttribute('webkit-playsinline', '');
          const attachBgStream = () => {
            try {
              const streamSrc = spVidElP || fgVidEl;
              if (streamSrc && typeof streamSrc.captureStream === 'function' && !bgV.srcObject) {
                bgV.removeAttribute('src');
                bgV.srcObject = streamSrc.captureStream();
                bgV.play().catch(() => { });
                return true;
              }
            } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            return false;
          };
          bgV.addEventListener('error', attachBgStream);
          const markBgReady = () => { if (fullEl) fullEl.classList.add('has-ready-vid'); };
          bgV.addEventListener('loadeddata', markBgReady, { once: true });
          bgV.addEventListener('playing', markBgReady, { once: true });
          if (vidUrlP && !vidUrlP.startsWith('blob:')) bgV.src = vidUrlP;
          else if (!attachBgStream() && vidUrlP) bgV.src = vidUrlP;
          portBgBox.appendChild(bgV);
          if (bgV.readyState >= 2) markBgReady();
          if (!paused) try { bgV.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
        } else {
          if (!paused && bgV.paused) try { bgV.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          else if (paused && !bgV.paused) try { bgV.pause(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
        }
      };
      if (artEl) {
        let portVid = artEl.querySelector('.mp-port-canva-vid');
        if (enablePortCanva && (vidUrlP || spVidElP)) {
          const pSig = `${curTrackKey}|${vidUrlP || (spVidElP ? 'stream' : '')}`;
          const sameTrackVideoAlive = Boolean(
            portVid &&
            portVid.dataset.trackId === curTrackKey &&
            (portVid.src || portVid.srcObject)
          );
          const upgradeToDirectUrl = Boolean(
            sameTrackVideoAlive &&
            vidUrlP &&
            !vidUrlP.startsWith('blob:') &&
            !portVid.getAttribute('src')
          );
          if (!portVid || (!sameTrackVideoAlive && portVid.dataset.pSig !== pSig) || upgradeToDirectUrl) {
            if (fullEl) fullEl.classList.remove('has-ready-vid');
            if (portVid) {
              try { portVid.pause(); portVid.srcObject = null; portVid.removeAttribute('src'); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              portVid.remove();
            }
            portVid = el('video', {
              className: 'mp-port-canva-vid',
              autoplay: '1',
              muted: '1',
              loop: '1',
              playsinline: '1',
              preload: 'auto',
              'data-p-sig': pSig,
              'data-track-id': curTrackKey,
            });
            portVid.muted = true;
            portVid.defaultMuted = true;
            portVid.loop = true;
            portVid.playsInline = true;
            portVid.setAttribute('muted', '');
            portVid.setAttribute('playsinline', '');
            portVid.setAttribute('webkit-playsinline', '');
            const markReady = () => {
              portVid.classList.add('ready');
              if (fullEl) fullEl.classList.add('has-ready-vid');
              syncPortBgVid(portVid);
            };
            portVid.addEventListener('playing', markReady, { once: true });
            portVid.addEventListener('loadeddata', markReady, { once: true });
            portVid.addEventListener('canplay', markReady, { once: true });
            const tryStreamAttach = () => {
              try {
                if (spVidElP && typeof spVidElP.captureStream === 'function' && !portVid.srcObject) {
                  portVid.removeAttribute('src');
                  portVid.srcObject = spVidElP.captureStream();
                  if (spVidElP.paused && !paused) spVidElP.play().catch(() => { });
                  portVid.play().then(markReady).catch(() => { });
                  return true;
                }
              } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              return false;
            };
            portVid.addEventListener('error', tryStreamAttach);
            if (vidUrlP && !vidUrlP.startsWith('blob:')) portVid.src = vidUrlP;
            else if (!tryStreamAttach() && vidUrlP) portVid.src = vidUrlP;
            artEl.appendChild(portVid);
            syncPortBgVid(portVid);
            if (portVid.readyState >= 2) markReady();
            if (!paused) try { portVid.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          } else {
            if (!paused && portVid.paused) {
              try { if (spVidElP && spVidElP.paused) spVidElP.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              try { portVid.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            } else if (paused && !portVid.paused) {
              try { portVid.pause(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            }
            syncPortBgVid(portVid);
          }
        } else if (portVid) {
          if (fullEl) fullEl.classList.remove('has-ready-vid');
          try { portVid.pause(); portVid.srcObject = null; portVid.removeAttribute('src'); portVid.load(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          portVid.remove();
          syncPortBgVid(null);
        } else {
          if (fullEl) fullEl.classList.remove('has-ready-vid');
          syncPortBgVid(null);
        }
      } else {
        syncPortBgVid(null);
      }

      if (enableLand && prevLandCanva !== '1') resetIdleTimer(false);
      else if (!enableLand && prevLandCanva === '1') {
        if (S.mode !== 'lyr') clearIdleTimer();
        else resetIdleTimer(false);
      }
      if (!paused && fullEl.classList.contains('open')) ensureUiFrameLoop();
      const landBox = document.getElementById('mp-land-canva');
      const landBgBox = document.getElementById('mp-land-canva-bg');
      if (landBox && renderCanvaStage) {
        const spVidEl = hasRealCanva ? (probeCv?.el || null) : null;
        const vidUrl = hasRealCanva ? (probeCv?.directUrl || probeCv?.src || '') : '';
        const covUrl = t?.cover ? toHdCoverUrl(t.cover) : '';
        const landSig = `${t?.id || ''}|video|${vidUrl || (spVidEl ? 'stream' : '')}`;
        if (landBox.dataset.landSig !== landSig) {
          landBox.dataset.landSig = landSig;
          clearEl(landBox);
          if (landBgBox) {
            clearEl(landBgBox);
            if (covUrl) {
              landBgBox.appendChild(el('img', { className: 'canva-bg-poster', src: covUrl, alt: '' }));
            }
          }
          if (vidUrl || spVidEl) {
            const vEl = el('video', { autoplay: '1', muted: '1', loop: '1', playsinline: '1', preload: 'auto', style: 'opacity:1;transition:opacity .25s ease' });
            vEl.muted = true;
            vEl.defaultMuted = true;
            vEl.loop = true;
            vEl.playsInline = true;
            vEl.setAttribute('muted', '');
            vEl.setAttribute('playsinline', '');
            vEl.setAttribute('webkit-playsinline', '');
            let vBg = null;
            if (landBgBox) {
              vBg = el('video', { autoplay: '1', muted: '1', loop: '1', playsinline: '1', preload: 'auto', style: 'opacity:1;transition:opacity .35s ease' });
              vBg.muted = true;
              vBg.defaultMuted = true;
              vBg.loop = true;
              vBg.playsInline = true;
              vBg.setAttribute('muted', '');
              vBg.setAttribute('playsinline', '');
              vBg.setAttribute('webkit-playsinline', '');
              landBgBox.appendChild(vBg);
            }
            const syncBgFromForeground = () => {
              if (!vBg) return;
              try {
                if (vidUrl && !vidUrl.startsWith('blob:')) {
                  if (vBg.getAttribute('src') !== vidUrl) vBg.src = vidUrl;
                } else if (spVidEl && typeof spVidEl.captureStream === 'function' && !vBg.srcObject) {
                  vBg.srcObject = spVidEl.captureStream();
                } else if (typeof vEl.captureStream === 'function' && !vBg.srcObject) {
                  vBg.srcObject = vEl.captureStream();
                }
                vBg.style.opacity = '1';
                if (!paused) vBg.play().catch(() => { });
              } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            };
            const reveal = () => {
              vEl.style.opacity = '1';
              syncBgFromForeground();
            };
            vEl.addEventListener('playing', reveal, { once: true });
            vEl.addEventListener('loadeddata', reveal, { once: true });
            vEl.addEventListener('canplay', reveal, { once: true });
            const attachStreamFallback = () => {
              try {
                if (spVidEl && typeof spVidEl.captureStream === 'function' && !vEl.srcObject) {
                  vEl.removeAttribute('src');
                  vEl.srcObject = spVidEl.captureStream();
                  if (vBg) {
                    vBg.srcObject = spVidEl.captureStream();
                    vBg.style.opacity = '1';
                    if (!paused) vBg.play().catch(() => { });
                  }
                  if (spVidEl.paused && !paused) spVidEl.play().catch(() => { });
                  vEl.play().then(reveal).catch(() => { });
                  return true;
                }
              } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              return false;
            };
            vEl.addEventListener('error', () => { attachStreamFallback(); });
            if (vidUrl && !vidUrl.startsWith('blob:')) {
              vEl.src = vidUrl;
              if (vBg) vBg.src = vidUrl;
            } else if (!attachStreamFallback() && vidUrl) {
              vEl.src = vidUrl;
            }
            landBox.appendChild(vEl);
            landBox.appendChild(el('span', { className: 'mp-land-canva-badge', text: 'CANVA' }));
            if (!paused) {
              try { vEl.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              if (vBg) try { vBg.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            }
          }
        } else {
          const activeLandVid = landBox.querySelector('video');
          const activeBgVid = landBgBox ? landBgBox.querySelector('video') : null;
          if (activeLandVid) {
            if (!paused) {
              try { if (spVidEl && spVidEl.paused) spVidEl.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              if (activeLandVid.paused) try { activeLandVid.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              if (activeBgVid && activeBgVid.paused) try { activeBgVid.play().catch(() => { }); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            } else {
              if (!activeLandVid.paused) try { activeLandVid.pause(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
              if (activeBgVid && !activeBgVid.paused) try { activeBgVid.pause(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
            }
          }
        }
      } else if ((landBox && !renderCanvaStage && landBox.childElementCount) || (landBgBox && !renderCanvaStage && landBgBox.childElementCount)) {
        [landBox, landBgBox].forEach((bx) => {
          if (!bx) return;
          bx.querySelectorAll('video').forEach((lv) => {
            try { lv.pause(); lv.srcObject = null; lv.removeAttribute('src'); lv.load(); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          });
          clearEl(bx);
        });
        if (landBox) landBox.dataset.landSig = '';
      }
    }

    const starBtn = document.getElementById('star');
    if (starBtn) starBtn.classList.toggle('on', Boolean(t && S.liked.has(t.id)));

    const shufMode = S.shuffleMode || 'off';
    const bshuf = document.getElementById('bshuf');
    if (bshuf) {
      bshuf.classList.toggle('on', shufMode !== 'off');
      bshuf.setAttribute('data-shuf-mode', shufMode);
      bshuf.setAttribute('aria-label', SHUFFLE_LABELS[shufMode] || 'No Shuffle');
      bshuf.style.color = shufMode === 'smart' ? '#4aa3ff' : (shufMode === 'shuffle' ? 'var(--ac, #1ed760)' : '');
      if (bshuf.dataset.lastShuf !== shufMode) {
        bshuf.dataset.lastShuf = shufMode;
        clearEl(bshuf);
        bshuf.appendChild(svgIc(shufMode === 'smart' ? 'spShuffleSmart' : 'spShuffle'));
      }
    }
    const brep = document.getElementById('brep');
    if (brep) {
      const rMode = S.rep || 0;
      const repStr = ['Repeat off', 'Repeat all', 'Repeat one'][rMode] || 'Repeat off';
      brep.classList.toggle('on', rMode > 0);
      brep.setAttribute('data-rep', String(rMode));
      brep.setAttribute('aria-label', repStr);
      brep.title = repStr;
      brep.style.color = rMode > 0 ? 'var(--ac, #1ed760)' : '';
      if (brep.dataset.lastRep !== String(rMode)) {
        brep.dataset.lastRep = String(rMode);
        clearEl(brep);
        brep.appendChild(svgIc(rMode === 2 ? 'spRepeatOnce' : 'spRepeat'));
      }
    }

    const dev = document.getElementById('dev');
    if (dev) {
      const devParts = [];
      if (PR.spatialMode === '8d') devParts.push(`8D ${String(PR.audio8dSpeed || 'normal').toUpperCase()}`);
      else if (PR.spatialMode === 'atmos') devParts.push('Dolby Atmos');
      if (t?.source === 'local') devParts.push('Device Audio');
      if (shufMode !== 'off') devParts.push(SHUFFLE_LABELS[shufMode]);
      dev.textContent = devParts.join(' · ');
      dev.style.display = dev.textContent ? '' : 'none';
    }

    const pKey = paused ? '1' : '0';
    document.querySelectorAll('#mp-root .pp').forEach((pp) => {
      pp.classList.toggle('play', paused);
      if (pp.dataset.paused !== pKey) {
        pp.dataset.paused = pKey;
        clearEl(pp);
        pp.appendChild(svgIc(paused ? 'play' : 'pause'));
      }
    });
    const mppBtn = document.getElementById('mpp');
    if (mppBtn && mppBtn.dataset.paused !== pKey) {
      mppBtn.dataset.paused = pKey;
      clearEl(mppBtn);
      mppBtn.appendChild(svgIc(paused ? 'play' : 'pause'));
    }

    const volFill = document.querySelector('#vol .fill');
    if (volFill) volFill.style.transform = `scaleX(${Math.max(0, Math.min(1, Number(PR.vol ?? 1)))})`;

    updateSeekDisplay();
    ensureUiFrameLoop();
    highlightPlayingRowOnly();
    notifyNativeMediaState();
    savePlaybackResumeState();

    if (typeof syncNormalShellOnTrackUpdate === 'function') syncNormalShellOnTrackUpdate(t, paused);
    if (PR.peekWeb) refreshNormalSpotifyOverlays();
    if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi && typeof pageWin.__mpDesktopUi.onUpdateUI === 'function') {
      try { pageWin.__mpDesktopUi.onUpdateUI(t, paused); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    }
  }

  /* ================== CHORDLY MODALS & SHEETS ================== */
  let pendingPickTrack = null;
  // ================== IN-APP GITHUB RELEASES AUTO-UPDATER (NO BROWSER REQUIRED) ==================
  let _updateCheckInFlight = false;
  function openUpdateAvailableModal(info) {
    if (!info || !info.apkUrl) return;
    const sizeMb = info.apkSize ? ` (${(info.apkSize / 1048576).toFixed(1)} MB)` : '';
    const statusEl = el('small', { style: 'display:block;color:var(--mut,#b3b3b3);margin:8px 0 6px', text: `Version ${info.currentVersion} → ${info.latestVersion}${sizeMb}` });
    const barFill = el('div', { style: 'height:100%;width:0%;border-radius:999px;background:var(--ac,#fa2d48);transition:width .2s ease' });
    const barWrap = el('div', { style: 'display:none;height:6px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;margin:8px 0 12px' }, [barFill]);
    const notesBox = el('div', {
      style: 'max-height:160px;overflow-y:auto;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);font-size:12.5px;line-height:1.45;color:var(--mut,#d4d4d8);white-space:pre-wrap;margin-bottom:12px',
      text: info.notes || 'Bug fixes, performance upgrades & new features.',
    });
    const instBtn = el('button', {
      type: 'button',
      className: PR.peekWeb ? 'btn-primary-green' : 'ch-btn',
      style: 'width:100%',
      text: `Download & Install v${info.latestVersion}`,
    });
    pageWin.__mpOnUpdateProgress = (pct, msg) => {
      if (msg) statusEl.textContent = String(msg);
      if (pct >= 0) {
        barWrap.style.display = 'block';
        barFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
        if (pct >= 100) {
          instBtn.disabled = false;
          instBtn.textContent = `Install v${info.latestVersion}`;
        }
      } else {
        instBtn.disabled = false;
        instBtn.textContent = 'Retry Download';
      }
    };
    const laterBtn = el('button', {
      type: 'button',
      className: PR.peekWeb ? 'btn-outline-sp' : 'ch-btn sec',
      style: 'width:100%;margin-top:8px',
      text: 'Update Later',
    });
    laterBtn.addEventListener('click', () => {
      PR.dismissedUpdateVersion = String(info.latestVersion || '');
      savePR();
      closeModal();
      if (typeof closeNormalModal === 'function') closeNormalModal();
      toast('You can update anytime in Settings → Display, Language & Updates → Check for Updates.');
    });
    instBtn.addEventListener('click', () => {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.downloadAndInstallApk === 'function') {
        instBtn.disabled = true;
        instBtn.textContent = 'Downloading…';
        laterBtn.disabled = true;
        barWrap.style.display = 'block';
        Promise.resolve(pageWin.AndroidMedia.downloadAndInstallApk(info.apkUrl, info.latestVersion || 'latest'))
          .then((started) => {
            if (started === false) {
              instBtn.disabled = false;
              laterBtn.disabled = false;
              instBtn.textContent = `Download & Install v${info.latestVersion}`;
              statusEl.textContent = 'Blocked: update URL is not from official GitHub Releases.';
            }
          })
          .catch(() => {
            instBtn.disabled = false;
            laterBtn.disabled = false;
            instBtn.textContent = 'Retry Download';
          });
      } else {
        toast('In-app APK install is available on Android');
      }
    });
    const body = [statusEl, notesBox, barWrap, instBtn, laterBtn];
    if (PR.peekWeb && typeof openNormalModal === 'function') openNormalModal(`Update Ready · ${info.releaseName || info.latestVersion}`, body);
    else openModal(`Update Ready · ${info.releaseName || info.latestVersion}`, body);
  }

  function openChangelogModal() {
    const entries = [
      {
        ver: 'v1.2.2',
        date: 'Dec 2026',
        tag: 'Latest',
        notes: [
          'Parks Spotify hidden WebView on /preferences (~96% fewer boot nodes) & gentle 4-playlist warm-up for much faster startup & first play.',
          'Fixed background/close phone glitch in MainActivity (no longer forces webView.onResume() in onPause/onStop).',
          'Lyrics Glow Meter (0–100%) slider with live preview, glow fixed in both Lucent & Normal UI, flicker-free active lines, default 0.5 s offset, Romanize ON by default.',
          '4-dot animated break waves replacing ♪/🎶, multi-language custom dropdown Translate Language (14 langs) + parallel MyMemory fallback on HTTP 429.',
          'Real cover-art color extraction (16×16 CORS canvas) for swipe-to-action & pure blurred Canva Mode Lyrics with zero green tint.',
          'Pin up to 4 playlists in Library with instant refresh & flat accent-colored thumbtack icon; albums & playlists always open full-screen.',
          'Weekly Recap locked strictly to Sunday 8:00 PM snapshots, GitHub-style Yearly Listening Activity heatmap, dead-center 42×42 scrolled search circle, sleeker rounded back chevron, and async Listening History widget covers.',
          'Spotify Normal UI: Lucent UI switcher moved to Settings only, dismissible WIP banner, full-screen blended Canva, restored lyrics preview card, renamed spotify asset/source files, and auto-update switched to lostagainZ/Lucent-music.',
        ],
      },
      {
        ver: 'v1.2.1',
        date: 'Dec 2026',
        tag: 'Previous',
        notes: [
          'Mobile Liquid Glass refraction, Saver contrast fixes, Performance Mode explanation note, signed R8 APK, and Last.fm cleanup.',
          'Full-bleed Artist hero, smoked Song Options sheet, parametric EQ GAIN/FREQ sliders, and landscape Lock Screen clock scaling.',
        ],
      },
      {
        ver: 'v1.2.0',
        date: 'Dec 2026',
        tag: 'Earlier',
        notes: [
          'Weekly Recap animated story with 10 s previews & poster export, Lock Screen clock styles, Restricted Settings guide, and full dual-UI Settings sync.',
        ],
      },
      {
        ver: 'v1.1.4',
        date: 'Dec 2026',
        tag: 'Earlier',
        notes: [
          'Optical Liquid Glass engine, adaptive Home Screen widgets, and modernized playback controls.',
        ],
      },
    ];
    const body = el('div', { style: 'display:flex;flex-direction:column;gap:12px;padding:4px 0 18px' }, entries.map((e) =>
      el('div', { style: 'padding:14px;border-radius:16px;background:var(--card,rgba(255,255,255,0.08));border:1px solid rgba(255,255,255,0.12)' }, [
        el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px' }, [
          el('div', { style: 'display:flex;align-items:center;gap:8px' }, [
            el('b', { style: 'font-size:16px', text: e.ver }),
            el('span', { style: `font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:99px;background:${e.tag === 'Latest' ? 'var(--ac,#fa2d48)' : 'rgba(255,255,255,0.14)'};color:#fff`, text: e.tag }),
          ]),
          el('small', { style: 'color:var(--mut,#b3b3b3)', text: e.date }),
        ]),
        el('ul', { style: 'margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.38;opacity:0.92' },
          e.notes.map((n) => el('li', { text: n }))
        ),
      ])
    ));
    openModal('Changelog & Update Log', body, { liquidGlass: true, centerFloating: true });
  }

  async function checkForAppUpdate(manual = false) {
    if (_updateCheckInFlight) return null;
    _updateCheckInFlight = true;
    try {
      let info = null;
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.checkForGitHubUpdate === 'function') {
        const raw = await pageWin.AndroidMedia.checkForGitHubUpdate();
        info = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
      } else {
        const r = await fetch('https://api.github.com/repos/lostagainZ/Lucent-music/releases/latest', {
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (r.ok) {
          const j = await r.json();
          const apk = (j.assets || []).find((a) => String(a.name || '').toLowerCase().endsWith('.apk'));
          info = {
            ok: true,
            hasUpdate: Boolean(apk),
            currentVersion: 'web',
            latestVersion: String(j.tag_name || '').replace(/^v/i, ''),
            releaseName: j.name || j.tag_name,
            notes: j.body || '',
            apkUrl: apk?.browser_download_url || '',
            apkSize: apk?.size || 0,
          };
        }
      }
      if (!info || !info.ok) {
        if (manual) toast(info?.error || 'Could not check GitHub releases');
        return info;
      }
      if (info.hasUpdate && info.apkUrl) {
        if (!manual && PR.dismissedUpdateVersion && String(PR.dismissedUpdateVersion) === String(info.latestVersion || '')) {
          return info;
        }
        openUpdateAvailableModal(info);
      } else if (manual) {
        toast(`You’re on the latest version (v${info.currentVersion || '1.0.0'})`);
      }
      return info;
    } catch (e) {
      if (manual) toast('Update check failed — check your internet connection');
      return null;
    } finally {
      _updateCheckInFlight = false;
    }
  }

  function openHoldToDeletePlaylistModal(pl) {
    if (!pl) return;
    const fillEl = el('div', { className: 'mp-hold-del-fill' });
    const lblEl = el('span', {
      className: 'mp-hold-del-lbl',
      style: 'font-size:15.5px;font-weight:700;line-height:1.2;color:#ff4558',
      text: 'Hold to Delete Playlist',
    });
    const holdBtn = el('button', { type: 'button', className: 'mp-hold-del-btn', 'aria-label': `Hold to delete ${pl.name || 'playlist'}` }, [fillEl, lblEl]);
    const cancelBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%;margin-top:10px;border-radius:999px', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => closeModal());

    let rafId = 0;
    let holdStart = 0;
    let deleted = false;
    const HOLD_MS = 1200;
    const stopHold = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      holdStart = 0;
      holdBtn.classList.remove('holding');
      if (!deleted) {
        fillEl.style.transition = 'transform 0.18s ease';
        fillEl.style.transform = 'scaleX(0)';
        lblEl.textContent = 'Hold to Delete Playlist';
      }
    };
    const startHold = (e) => {
      if (deleted) return;
      e.preventDefault();
      haptic('light');
      holdStart = performance.now ? performance.now() : Date.now();
      holdBtn.classList.add('holding');
      fillEl.style.transition = 'none';
      lblEl.textContent = 'Keep holding…';
      const tick = (now) => {
        if (!holdStart || deleted) return;
        const p = Math.min(1, ((now || Date.now()) - holdStart) / HOLD_MS);
        fillEl.style.transform = `scaleX(${p.toFixed(3)})`;
        if (p >= 1) {
          deleted = true;
          rafId = 0;
          haptic('heavy');
          S.open = pl.id;
          closeModal();
          ACT.delpl();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };
    holdBtn.addEventListener('pointerdown', startHold);
    holdBtn.addEventListener('pointerup', stopHold);
    holdBtn.addEventListener('pointerleave', stopHold);
    holdBtn.addEventListener('pointercancel', stopHold);
    holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());

    openModal('Delete Playlist', [
      el('p', {
        style: 'font-size:14px;line-height:1.45;color:rgba(255,255,255,0.78);margin:0 0 16px',
        text: `Press and hold below to permanently delete "${pl.name || 'this playlist'}".`,
      }),
      holdBtn,
      cancelBtn,
    ], null, { centerFloating: true, liquidGlass: true });
  }

  function openModal(titleText, bodyChildren, afterFn, modalOpts = null) {
    const wrap = document.getElementById('ch-modal');
    const card = document.getElementById('ch-modal-card');
    if (!wrap || !card) return;
    clearEl(card);
    wrap.classList.toggle('ch-modal-full', Boolean(modalOpts && modalOpts.fullScreen));
    wrap.classList.toggle('ch-modal-dock-br', Boolean(modalOpts && modalOpts.dockBottomRight));
    wrap.classList.toggle('ch-modal-center', Boolean(modalOpts && modalOpts.centerFloating));
    wrap.classList.toggle('ch-modal-glass', Boolean(modalOpts && modalOpts.liquidGlass));
    const closeBtn = el('button', { type: 'button', className: 'ib', 'aria-label': 'Close' }, [svgIc('x')]);
    closeBtn.addEventListener('click', () => closeModal());
    card.appendChild(el('div', { className: 'ch-mh' }, [el('h2', { text: titleText }), closeBtn]));
    for (const c of bodyChildren) {
      if (c) card.appendChild(c);
    }
    wrap.classList.add('open');
    clearIdleTimer();
    if (typeof afterFn === 'function') afterFn();
  }

  function closeModal() {
    stopSongInfoPipelineTimer();
    const wrap = document.getElementById('ch-modal');
    if (wrap) {
      wrap.classList.remove('open');
      wrap.classList.remove('ch-modal-full');
      wrap.classList.remove('ch-modal-dock-br');
      wrap.classList.remove('ch-modal-center');
      wrap.classList.remove('ch-modal-glass');
    }
    resetIdleTimer();
  }

  function makeModalLi(label, subOrBadge, handler, danger = false) {
    const left = el('div', null, [el('b', { style: danger ? 'color:#ff4558' : '', text: label })]);
    const children = [left];
    if (subOrBadge) children.push(el('span', { style: 'color:var(--mut);font-size:14px', text: subOrBadge }));
    const btn = el('button', { type: 'button', className: 'ch-li' }, children);
    btn.addEventListener('click', handler);
    return btn;
  }

  function startSpotifyLoginFlow() {
    syncSavedAccountProfile();
    if (AUTH.isAnonymous === false && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.addAnotherAccount === 'function') {
      clearSpotifySessionStorageKeepPrefs();
      pageWin.AndroidMedia.addAnotherAccount();
      return;
    }
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.prepareLoginUa === 'function') {
        pageWin.AndroidMedia.prepareLoginUa();
      }
    } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
    pageWin.location.href = 'https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F';
  }

  function openAccountSwitcherModal() {
    syncSavedAccountProfile();
    const accounts = getSavedAccountsList();
    const isNorm = Boolean(PR.peekWeb);

    const listWrap = el('div', { style: 'display:flex;flex-direction:column;gap:8px;margin-bottom:14px' });
    if (accounts.length) {
      for (const acc of accounts) {
        const isActive = AUTH.isAnonymous === false && ((AUTH.username && acc.username === AUTH.username) || acc.active);
        const avNode = acc.pfpUrl
          ? el('img', {
              src: acc.pfpUrl,
              alt: acc.displayName || acc.username,
              style: 'width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0',
            })
          : el('div', {
              style: 'width:40px;height:40px;border-radius:50%;background:rgba(29,185,84,.22);color:#1ed760;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;flex-shrink:0',
              text: String(acc.displayName || acc.username || 'S').charAt(0).toUpperCase(),
            });

        const rmBtn = el('button', {
          type: 'button',
          'aria-label': 'Remove saved account',
          style: 'background:transparent;border:none;color:var(--mut,#b3b3b3);font-size:18px;padding:4px 8px;cursor:pointer;line-height:1',
          text: '×',
        });
        rmBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          try {
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.removeSavedAccount === 'function') {
              pageWin.AndroidMedia.removeSavedAccount(acc.username);
            }
          } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
          if (isActive) {
            ACT.sp_logout();
          } else {
            openAccountSwitcherModal();
            toast(`Removed ${acc.displayName || acc.username}`);
          }
        });

        const badge = isActive
          ? el('span', {
              style: 'font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(30,215,96,.18);color:#1ed760;flex-shrink:0',
              text: 'Active',
            })
          : el('span', { style: 'font-size:12px;color:var(--mut,#b3b3b3);flex-shrink:0', text: 'Switch' });

        const row = el('div', {
          className: isNorm ? 'spn-sr' : 'ch-li',
          style: 'display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);cursor:pointer;width:100%;text-align:left',
        }, [
          avNode,
          el('div', { style: 'min-width:0;flex:1' }, [
            el('div', { style: 'font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: acc.displayName || acc.username }),
            el('div', { style: 'font-size:12px;color:var(--mut,#b3b3b3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: `@${acc.username}` }),
          ]),
          badge,
          rmBtn,
        ]);

        row.addEventListener('click', () => {
          if (isActive) {
            closeModal();
            closeNormalModal();
            return;
          }
          clearSpotifySessionStorageKeepPrefs();
          closeModal();
          closeNormalModal();
          toast(`Switching to ${acc.displayName || acc.username}...`);
          try {
            if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.switchAccount === 'function') {
              Promise.resolve(pageWin.AndroidMedia.switchAccount(acc.username))
                .then((ok) => { if (!ok) toast('Session expired — please sign in again'); })
                .catch(() => toast('Could not switch account'));
            }
          } catch {
            toast('Could not switch account');
          }
        });
        listWrap.appendChild(row);
      }
    } else {
      listWrap.appendChild(el('p', {
        style: 'color:var(--mut,#b3b3b3);font-size:14px;margin:2px 0 6px',
        text: AUTH.isAnonymous === false
          ? 'Current account session is being saved. You can add another account below without logging out.'
          : 'No saved Spotify accounts yet. Sign in to save an account for instant switching.',
      }));
    }

    const addBtn = el('button', {
      type: 'button',
      className: isNorm ? 'spn-go' : 'ch-btn',
      style: 'width:100%;margin-bottom:10px',
      text: '+ Add another Spotify account',
    });
    addBtn.addEventListener('click', () => {
      syncSavedAccountProfile();
      clearSpotifySessionStorageKeepPrefs();
      closeModal();
      closeNormalModal();
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.addAnotherAccount === 'function') {
        pageWin.AndroidMedia.addAnotherAccount();
      } else {
        startSpotifyLoginFlow();
      }
    });

    const kids = [listWrap, addBtn];
    if (AUTH.isAnonymous === false) {
      const signOutBtn = el('button', {
        type: 'button',
        className: isNorm ? 'spn-pill-btn' : 'ch-btn danger',
        style: isNorm ? 'width:100%;color:#ff6b81;border-color:rgba(255,107,129,.4)' : 'width:100%',
        text: 'Sign out of current account',
      });
      signOutBtn.addEventListener('click', () => ACT.sp_logout());
      kids.push(signOutBtn);
    }

    if (isNorm) {
      openNormalModal('Switch account', kids);
    } else {
      openModal('Switch account', kids);
    }
  }

  function openLoginSheet() {
    S.loginGateShown = true;
    const saved = getSavedAccountsList();
    const loginBtn = el('button', { type: 'button', className: 'ch-btn', style: 'width:100%;margin-bottom:10px', text: 'Sign in with Spotify' });
    loginBtn.addEventListener('click', () => startSpotifyLoginFlow());
    const kids = [
      el('p', { style: 'color:var(--mut);margin-bottom:14px;font-size:15px', text: 'Sign in to stream Spotify playlists and songs, or listen to local files.' }),
      loginBtn,
    ];
    if (saved.length) {
      const savedBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%;margin-bottom:10px', text: `Switch saved account (${saved.length})` });
      savedBtn.addEventListener('click', () => openAccountSwitcherModal());
      kids.push(savedBtn);
    }
    const guestBtn = el('button', { type: 'button', className: 'ch-btn sec', style: 'width:100%', text: 'Use offline / local audio' });
    guestBtn.addEventListener('click', () => {
      S.guestDismissed = true;
      try { pageWin.sessionStorage.setItem(GUEST_DISMISS_KEY, '1'); } catch (_mpErr) { mpLogWarn("08_views_and_modals", _mpErr); }
      closeModal();
    });
    kids.push(guestBtn);
    openModal('Welcome to Spotify', kids);
  }

  function makeInlineBrandLogoSvg(kind, size = 44) {
    const px = String(Math.max(16, Number(size) || 44));
    if (kind === 'lucent') {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 64 64');
      svg.setAttribute('width', px);
      svg.setAttribute('height', px);
      svg.style.display = 'block';
      svg.style.flex = 'none';
      const defs = document.createElementNS(SVG_NS, 'defs');
      const g = document.createElementNS(SVG_NS, 'linearGradient');
      g.setAttribute('id', 'luc_g_inline');
      g.setAttribute('x1', '0.15'); g.setAttribute('y1', '0.15'); g.setAttribute('x2', '0.88'); g.setAttribute('y2', '0.9');
      const s1 = document.createElementNS(SVG_NS, 'stop'); s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#ff4066');
      const s2 = document.createElementNS(SVG_NS, 'stop'); s2.setAttribute('offset', '58%'); s2.setAttribute('stop-color', '#ff2f8e');
      const s3 = document.createElementNS(SVG_NS, 'stop'); s3.setAttribute('offset', '100%'); s3.setAttribute('stop-color', '#9438ff');
      g.appendChild(s1); g.appendChild(s2); g.appendChild(s3); defs.appendChild(g); svg.appendChild(defs);
      svg.appendChild(buildSvgChild(['rect', { x: '2', y: '2', width: '60', height: '60', rx: '14', fill: '#0b040c' }]));
      svg.appendChild(buildSvgChild(['path', { d: 'M27 19.5l19-4.5c1.8-.4 3.2.9 3.2 2.7V40a6.6 6.6 0 1 1-4.2-6V23.8l-14 3.4v15.6a6.6 6.6 0 1 1-4-6V19.5z', fill: 'url(#luc_g_inline)' }]));
      return svg;
    }
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('width', px);
    svg.setAttribute('height', px);
    svg.style.display = 'block';
    svg.style.flex = 'none';
    svg.appendChild(buildSvgChild(['circle', { cx: '32', cy: '32', r: '30', fill: '#1db954' }]));
    svg.appendChild(buildSvgChild(['path', { d: 'M17 24.5c9.5-2.8 22.5-2.1 30.5 2.7M19.5 33.8c7.6-2 17.8-1.4 24.5 2.5M21.8 42.3c5.8-1.3 13.4-.9 18.6 1.9', fill: 'none', stroke: '#ffffff', 'stroke-width': '4.4', 'stroke-linecap': 'round' }]));
    return svg;
  }


