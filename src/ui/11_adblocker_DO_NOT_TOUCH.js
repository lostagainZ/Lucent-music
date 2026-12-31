  /* ================== SPOTIFY ADBLOCKER & UA SYNC ================== */
  let lastAdSkipTs = 0;
  let adBlockerInstalled = false;
  const seenAdUris = new Set();
  const adAttemptByUri = new Map();
  let adSkipTokens = 20;
  let lastAdTokenRefillTs = Date.now();

  let lastAdDomCleanTs = 0;
  let lastPromoDomScanTs = 0;
  function removeSpotifyAdElements(force = false) {
    if (PR.adBlock === false) return;
    injectAdBlockStyle();
    const nowClean = Date.now();
    if (!force && nowClean - lastAdDomCleanTs < 2200) return;
    lastAdDomCleanTs = nowClean;
    try {
      const adNodes = document.querySelectorAll(
        '.HomeNativeAdsSection-root, .HomePromotionSection-root, .HomeSpotlightSection-root, ' +
        '.AdContainer-root, .VideoTakeover-root, .spc-highlight-focal-point-container, ' +
        '[data-testid="ad-slot-container"], [data-testid*="ad-slot"], [data-testid*="hpto"], ' +
        '[data-testadtype]:not([data-testadtype="ad-type-none"]), .ButtonInner-sc-14ud5tc-0.fcsOIN, ' +
        '[data-testid="upgrade-button"], [aria-label*="Explore Premium" i], [title*="Explore Premium" i], ' +
        '[aria-label="Upgrade to Premium"], [data-testid="upsell-dialog"], [data-testid="upsell-download-app-button"], ' +
        '[data-testid="download-button"], a[href="/download"], a[href*="/download"], [data-testid*="download-app" i], [data-testid*="install-app" i], [aria-label*="Install App" i], [title*="Install App" i], ' +
        '[data-testid="mobile-web-upsell"], [data-testid*="premium-upsell"]'
      );
      if (adNodes && adNodes.length) {
        adNodes.forEach((node) => {
          if (node && !node.closest('#mp-root, #spn-shell, #sp-norm-root')) {
            try {
              node.dataset.spNormHidden = '1';
              node.style.setProperty('display', 'none', 'important');
            } catch { }
          }
        });
      }

      // Always strip header Install App / Explore Premium buttons in desktop & Normal/Peek UI
      if (((PR.peekWeb && !PR.extNative) || IS_DESKTOP_EXT) && (force || nowClean - lastPromoDomScanTs >= 2500)) {
        lastPromoDomScanTs = nowClean;
        const headerUpsells = document.querySelectorAll('header a, header button, [data-testid="global-nav-bar"] a, [data-testid="global-nav-bar"] button');
        for (const btn of headerUpsells) {
          if (btn.closest('#mp-root, #tw-shell, #tw-norm-toolbar, [data-sp-norm-hidden="1"]')) continue;
          const bt = (btn.textContent || '').trim();
          const href = String(btn.getAttribute('href') || '');
          if (/^(explore premium|upgrade to premium|get premium|install app|download app)$/i.test(bt) || href.includes('/download')) {
            btn.dataset.spNormHidden = '1';
            btn.style.setProperty('display', 'none', 'important');
          }
        }
        const mainRoot = ((PR.peekWeb && !PR.extNative) || (IS_DESKTOP_EXT && PR.desktopUi === 'normal')) ? document.getElementById('main') : null;
        if (mainRoot) {
          const promoTextRe = /listen without limits|try \d+ months? of premium|premium standard only|view all plans|offer ends/i;
          const candidates = mainRoot.querySelectorAll('h2, h3, p, span, a, button');
          for (const leaf of candidates) {
            if (leaf.closest('#mp-root, #spn-shell, #sp-norm-root, [data-sp-norm-hidden="1"], [data-testid="bottom-tab-navigation"], [data-testid="floating-now-playing-bar"]')) continue;
            const t = (leaf.textContent || '').trim();
            if (t.length < 10 || t.length > 220 || !promoTextRe.test(t)) continue;
            let cur = leaf.parentNode;
            let bestCard = leaf;
            for (let depth = 0; depth < 6 && cur && cur !== mainRoot && cur !== document.body; depth++) {
              const cText = (cur.textContent || '').trim();
              if (
                cText.length <= 780 &&
                !cur.querySelector('[data-testid="bottom-tab-navigation"], [data-testid="floating-now-playing-bar"], a[href*="/playlist/"], a[href*="/album/"], a[href*="/track/"], a[href*="/episode/"]')
              ) {
                bestCard = cur;
              } else {
                break;
              }
              cur = cur.parentNode;
            }
            if (bestCard && bestCard !== mainRoot && bestCard !== document.body) {
              bestCard.dataset.spNormHidden = '1';
              bestCard.style.setProperty('display', 'none', 'important');
            }
          }
        }
      }
    } catch { }
  }

  let adRepollTimer = null;
  function handleSpotifyAudioAds(forceAdHint = false, hintAdUri = '') {
    if (PR.adBlock === false) {
      if (SP_MEDIA.adActive) {
        SP_MEDIA.adActive = false;
        SP_MEDIA.adActiveSince = 0;
        adAttemptByUri.clear();
        muteSpotifyMediaForAd(false);
      }
      return;
    }
    try {
      const nowTokenTs = Date.now();
      if (nowTokenTs - lastAdTokenRefillTs >= 3000) {
        const refill = Math.floor((nowTokenTs - lastAdTokenRefillTs) / 3000);
        adSkipTokens = Math.min(20, adSkipTokens + refill);
        lastAdTokenRefillTs += refill * 3000;
      }
      let directAdElementFound = false;
      const allAudios = document.querySelectorAll('audio, video');
      if (allAudios && allAudios.length) {
        allAudios.forEach((adEl) => {
          if (adEl.dataset && adEl.dataset.mpLocal === '1') return;
          const adSrc = String((adEl.getAttribute && adEl.getAttribute('src')) || adEl.currentSrc || adEl.src || '');
          if (adSrc.includes('spotify.com/ad')) {
            directAdElementFound = true;
            try {
              adEl.muted = true;
              adEl.src = '';
              if (typeof adEl.pause === 'function') adEl.pause();
            } catch { }
          }
        });
      }
      const sa = SP_MEDIA.audioEl || findSpotifyAudioEl();
      const hSt = getHarmonyState();
      const hItem = hSt?.item || null;
      const psTrack = SP_MEDIA.lastConnectState?.track;
      const pcTrack = getMwebPlaybackCurrent()?.track_window?.current_track;
      const msMeta = pageWin.navigator?.mediaSession?.metadata;
      const npTrackEl = document.querySelector('.now-playing__track');
      const npUri = npTrackEl?.dataset?.uri || '';
      const npAdLink = document.querySelector('.now-playing > a');
      const npAdHref = String(npAdLink?.getAttribute('href') || '');
      const npAdIsRealMedia = /\/(track|album|playlist|artist|episode|show)\//i.test(npAdHref);
      const npBarAdActive = Boolean(npAdLink && npAdHref && (!npAdIsRealMedia || /\/ad\b|advert|campaign|sponsored/i.test(npAdHref)));
      const dwpT = document.querySelector('[data-testid="context-item-info-title"] a, [data-testid="now-playing-widget"] [data-testid="context-item-link"]')?.textContent?.trim() || '';
      const dwpH = document.querySelector('[data-testid="now-playing-widget"] a[href*="/track/"], [data-testid="context-item-info-title"] a[href*="/track/"]')?.getAttribute('href') || '';
      const hItemIsReal = Boolean(
        hItem &&
        hItem.type === 'track' &&
        canonicalSpotifyTrackUri(hItem.uri) &&
        !isSpotifyAdData({ uri: hItem.uri, title: hItem.name, track: hItem })
      );
      const pcIsReal = Boolean(
        pcTrack &&
        canonicalSpotifyTrackUri(pcTrack.uri) &&
        !isSpotifyAdData({ uri: pcTrack.uri, title: pcTrack.name, track: pcTrack })
      );
      const psIsReal = Boolean(
        psTrack &&
        canonicalSpotifyTrackUri(psTrack.uri) &&
        !isSpotifyAdData({ uri: psTrack.uri, track: psTrack, meta: psTrack?.metadata })
      );
      const anyRealTrackNow = Boolean(hItemIsReal || pcIsReal || psIsReal);
      const detectedAdUri = String(
        hintAdUri ||
        (isSpotifyAdData({ uri: hItem?.uri, title: hItem?.name, track: hItem }) ? hItem?.uri : '') ||
        (!hItemIsReal && isSpotifyAdData({ uri: psTrack?.uri, track: psTrack, meta: psTrack?.metadata }) ? psTrack?.uri : '') ||
        (!hItemIsReal && isSpotifyAdData({ uri: pcTrack?.uri, title: pcTrack?.name, track: pcTrack }) ? pcTrack?.uri : '') ||
        (!anyRealTrackNow && (npUri.startsWith('spotify:ad:') || npUri.startsWith('spotify:interruption:')) ? npUri : '') ||
        (!anyRealTrackNow && npBarAdActive ? (npAdHref || 'spotify:ad:nowplaying') : '') ||
        ''
      ).trim();
      const isAdTrack = Boolean(
        directAdElementFound ||
        forceAdHint ||
        detectedAdUri ||
        (!anyRealTrackNow && (
          isSpotifyAdData({ uri: dwpH, title: dwpT }) ||
          (msMeta && isSpotifyAdData({ title: msMeta.title, artist: msMeta.artist }))
        ))
      );
      if (anyRealTrackNow && !detectedAdUri && !forceAdHint) {
        if (SP_MEDIA.adActive) {
          SP_MEDIA.adActive = false;
          SP_MEDIA.adActiveSince = 0;
          adAttemptByUri.clear();
        }
        muteSpotifyMediaForAd(false);
        return;
      }
      if (isAdTrack && SP_MEDIA.adActiveSince && (Date.now() - SP_MEDIA.adActiveSince > 20000) && !detectedAdUri) {
        SP_MEDIA.adActive = false;
        SP_MEDIA.adActiveSince = 0;
        adAttemptByUri.clear();
        muteSpotifyMediaForAd(false);
        return;
      }
      if (isAdTrack) {
        SP_MEDIA.adActive = true;
        if (!SP_MEDIA.adActiveSince) SP_MEDIA.adActiveSince = Date.now();
        const bridges = getMwebBridges();
        const pApi = bridges.playerApi;
        try {
          if (!SP_MEDIA.streamerPlayer && pApi?._harmony?._streamer?._playerPromise) {
            pApi._harmony._streamer._playerPromise.then((sp) => {
              if (sp) {
                SP_MEDIA.streamerPlayer = sp;
                if (SP_MEDIA.adActive) muteSpotifyMediaForAd(true);
              }
            }).catch(() => { });
          }
        } catch { }
        muteSpotifyMediaForAd(true);

        const adMediaEls = [];
        if (sa) adMediaEls.push(sa);
        if (SP_MEDIA.streamerPlayer?._player && !adMediaEls.includes(SP_MEDIA.streamerPlayer._player)) {
          adMediaEls.push(SP_MEDIA.streamerPlayer._player);
        }
        if (SP_MEDIA.mediaEls && SP_MEDIA.mediaEls.size) {
          for (const mEl of SP_MEDIA.mediaEls) {
            if (mEl && !adMediaEls.includes(mEl)) adMediaEls.push(mEl);
          }
        }
        const now = Date.now();
        if (now - (SP_MEDIA._lastGenericResetTs || 0) > 6000) {
          adAttemptByUri.delete('__ad_generic__');
          SP_MEDIA._lastGenericResetTs = now;
        }
        const adKey = detectedAdUri || '__ad_generic__';
        const attemptsForUri = adAttemptByUri.get(adKey) || 0;
        const disallowList = hSt?.restrictions?.disallowSkippingNextReasons;
        const serverDisallowSkip = Boolean(
          (Array.isArray(disallowList) && disallowList.length > 0) ||
          hSt?.restrictions?.canSkipNext === false
        );

        for (const mel of adMediaEls) {
          try {
            mel.muted = true;
            try { mel.volume = 0; } catch { }
            const melSrc = String(mel.currentSrc || mel.src || '');
            const isDrmBlob = melSrc.startsWith('blob:') || isDrmOrVideoMedia(mel);
            if (melSrc.includes('spotify.com/ad') && !melSrc.startsWith('blob:')) {
              try { mel.src = ''; mel.pause(); } catch { }
            } else if (!isDrmBlob && melSrc && isFinite(mel.duration) && mel.duration > 0 && mel.duration < 45.0) {
              try { mel.currentTime = mel.duration; } catch { }
            } else if (isDrmBlob && isFinite(mel.duration) && mel.duration > 1 && mel.duration < 45.0) {
              try {
                mel.playbackRate = 8;
                mel.currentTime = Math.max(0, mel.duration - 0.1);
              } catch {
                try { mel.pause(); } catch { }
              }
            }
          } catch { }
        }

        const pickNextNonAdTrack = () => {
          const candidates = [];
          if (S.pendingSpPlay?.uri) candidates.push(getTrack(S.pendingSpPlay.id) || S.pendingSpPlay);
          if (Array.isArray(S.upNext) && S.upNext.length) candidates.push(getTrack(S.upNext[0]));
          if (Array.isArray(S.queue) && S.queue.length > 1) candidates.push(getTrack(S.queue[(S.qi + 1) % S.queue.length]));
          const hNext = hSt?.nextTracks?.[0] || SP_MEDIA.lastConnectState?.next_tracks?.[0];
          if (hNext?.uri) {
            const hId = canonicalSpotifyTrackUri(hNext.uri)?.split(':').pop();
            candidates.push(getTrack(hId) || normalizeTrackData(hNext) || { id: hId, uri: canonicalSpotifyTrackUri(hNext.uri), title: hNext.name || hNext.metadata?.title || 'Next Track', artist: hNext.artists?.[0]?.name || hNext.metadata?.artist_name || 'Spotify', source: 'spotify' });
          }
          for (const t of (S.tracks || [])) {
            if (t && t.id && t.id !== S.spActiveTrack?.id && !isInvalidArtistName(t.artist)) {
              candidates.push(t);
              break;
            }
          }
          return candidates.find((c) => c && !isSpotifyAdData({ uri: c.uri, title: c.title })) || null;
        };

        const nextTrackObj = pickNextNonAdTrack();
        const nextUri = canonicalSpotifyTrackUri(nextTrackObj?.uri || S.spActiveTrack?.uri);
        const adAgeMs = now - (SP_MEDIA.adActiveSince || now);
        const adStuck = Boolean((hSt?.isBuffering || hSt?.playbackSpeed === 0) && adAgeMs >= 1600);

        // Myspoti SpotifyPlayer pattern: refused/blocked ad sits buffering at 0:00 — jump directly to next real Spotify song in context
        if ((adStuck || adAgeMs >= 2600) && pApi && typeof pApi.play === 'function' && nextUri && (now - lastAdSkipTs > 900)) {
          lastAdSkipTs = now;
          const ctxUri = hSt?.context?.uri || S.activeContextUri || nextUri;
          try {
            if (ctxUri && ctxUri !== nextUri) {
              Promise.resolve(pApi.play({ uri: ctxUri }, {}, { skipTo: { uri: nextUri } })).catch(() => {
                Promise.resolve(pApi.play({ uri: nextUri }, {}, {})).catch(() => { });
              });
            } else {
              Promise.resolve(pApi.play({ uri: nextUri }, {}, {})).catch(() => { });
            }
          } catch { }
          adAttemptByUri.set(adKey, attemptsForUri + 1);
          if (!adRepollTimer) {
            adRepollTimer = setTimeout(() => {
              adRepollTimer = null;
              try { pollSpotifyRuntime(); } catch { }
            }, 600);
          }
          return;
        }

        const canSkip = adSkipTokens > 0 && attemptsForUri < 3 && (now - lastAdSkipTs > 650);
        if (canSkip) {
          adSkipTokens--;
          lastAdSkipTs = now;
          adAttemptByUri.set(adKey, attemptsForUri + 1);
          if (detectedAdUri) seenAdUris.add(detectedAdUri);
          let jumped = false;
          try {
            const ctxUri = hSt?.context?.uri || S.activeContextUri || '';
            if (pApi && typeof pApi.play === 'function' && nextUri && ctxUri) {
              Promise.resolve(pApi.play({ uri: ctxUri }, {}, { skipTo: { uri: nextUri } })).catch(() => {
                if (typeof pApi.skipToNext === 'function') Promise.resolve(pApi.skipToNext()).catch(() => { });
              });
              jumped = true;
            } else if (pApi && typeof pApi.skipToNext === 'function') {
              Promise.resolve(pApi.skipToNext()).catch(() => { });
              jumped = true;
            }
          } catch { }
          if (!jumped && bridges.mwebStore && !pApi?._harmony && typeof bridges.mwebStore.dispatch === 'function') {
            try {
              bridges.mwebStore.dispatch({ type: 'NEXT_TRACK' });
              jumped = true;
            } catch { }
          }
          spClickSelector([...DWP_SKIP_FWD, '.button.icon.icon-skip']);
          if (SP_MEDIA.handlers.nexttrack) {
            try { SP_MEDIA.handlers.nexttrack({ action: 'nexttrack' }); } catch { }
          }
        }
        if (!adRepollTimer) {
          adRepollTimer = setTimeout(() => {
            adRepollTimer = null;
            try { pollSpotifyRuntime(); } catch { }
          }, 550);
        }
      } else {
        if (SP_MEDIA.adActive) adAttemptByUri.clear();
        SP_MEDIA.adActive = false;
        SP_MEDIA.adActiveSince = 0;
        muteSpotifyMediaForAd(false);
      }
    } catch { }
  }

  let adMoTimer = null;
  function installAdBlocker() {
    if (adBlockerInstalled || !document.body) return;
    adBlockerInstalled = true;
    injectAdBlockStyle();
    removeSpotifyAdElements(true);
    handleSpotifyAudioAds();
    if (typeof MutationObserver === 'function') {
      try {
        const adMo = new MutationObserver(() => {
          if (adMoTimer) return;
          adMoTimer = setTimeout(() => {
            adMoTimer = null;
            removeSpotifyAdElements();
            handleSpotifyAudioAds();
            if (PR.peekWeb && !spnInitialRendered) refreshNormalSpotifyOverlays();
          }, 1200);
        });
        adMo.observe(document.body, { childList: true, subtree: true });
      } catch { }
    }
    const timerFn = typeof setInterval === 'function' ? setInterval : (pageWin.setInterval ? pageWin.setInterval.bind(pageWin) : null);
    if (timerFn) {
      timerFn(() => {
        removeSpotifyAdElements();
        handleSpotifyAudioAds();
      }, 2600);
    }
  }

