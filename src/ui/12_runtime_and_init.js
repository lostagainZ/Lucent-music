  /* ================== SPOTIFY POLLING & RUNTIME SYNC ================== */
  function extractCssBgUrl(node) {
    if (!node || !node.style) return '';
    const raw = node.style.backgroundImage || '';
    const m = /url\(["']?([^"')]+)["']?\)/.exec(raw);
    return m && m[1] ? m[1] : '';
  }

  function pickCenterCarouselChild(carousel) {
    if (!carousel || !carousel.children || !carousel.children.length) return null;
    const kids = Array.from(carousel.children);
    if (kids.length === 1) return kids[0];
    try {
      const cRect = typeof carousel.getBoundingClientRect === 'function' ? carousel.getBoundingClientRect() : null;
      if (cRect && cRect.width > 0) {
        const cMid = cRect.left + cRect.width / 2;
        let best = kids[0];
        let bestDist = Infinity;
        for (const k of kids) {
          const r = k.getBoundingClientRect();
          const kMid = r.left + r.width / 2;
          const dist = Math.abs(kMid - cMid);
          if (dist < bestDist) {
            bestDist = dist;
            best = k;
          }
        }
        return best;
      }
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    return kids.length === 3 ? kids[1] : kids[0];
  }

  function readMwebNowPlayingDom() {
    const out = { title: '', artist: '', art: '' };
    // 1. Mobile NPV metadata container (title + artist; never npv-header-title which is playlist name)
    const npvMeta = document.querySelector('[data-testid="npv-metadata-container"]');
    if (npvMeta) {
      const box = npvMeta.querySelector('.laAN3vJ_ucDOj1UM1aPi') || npvMeta;
      const kids = box.children ? Array.from(box.children) : [];
      const titleEl = kids[0] || null;
      const artEl = npvMeta.querySelector('.yQkma5J5NCBMBu54Wypp') || kids[1] || null;
      if (titleEl && titleEl.textContent) out.title = titleEl.textContent.trim();
      if (artEl && artEl.textContent) out.artist = artEl.textContent.trim();
    }
    const npvCoverCar = document.querySelector('[data-testid="npv-container"] .adcgsL7nwCqhsba_yS6w');
    const npvSlide = npvCoverCar ? pickCenterCarouselChild(npvCoverCar) : null;
    const npvCover = (npvSlide && npvSlide.querySelector('[data-testid="npv-cover-art"]')) || document.querySelector('[data-testid="npv-cover-art"]');
    if (npvCover) {
      const bgUrl = extractCssBgUrl(npvCover);
      if (bgUrl) out.art = upgradeSpotifyArtUrl(bgUrl);
    }

    // 2. Mobile floating now-playing bar active slide
    const floatBar = document.querySelector('[data-testid="floating-now-playing-bar"]');
    if (floatBar) {
      if (!out.title) {
        const carousel = floatBar.querySelector('.adcgsL7nwCqhsba_yS6w');
        const activeSlide = carousel ? pickCenterCarouselChild(carousel) : floatBar;
        const tNode = activeSlide && (activeSlide.querySelector('.wn3jVXqyps7i_aVofJgp') || activeSlide.querySelector('span, p'));
        const aNode = activeSlide && (activeSlide.querySelector('.H4lQwLNvtA2B6VXDpmJU') || activeSlide.querySelector('[class*="bodySmall"]'));
        if (tNode && tNode.textContent) out.title = tNode.textContent.trim();
        if (aNode && aNode.textContent) out.artist = aNode.textContent.trim();
      }
      if (!out.art) {
        const imgSrc = floatBar.querySelector('img')?.getAttribute('src') || '';
        if (imgSrc) out.art = upgradeSpotifyArtUrl(imgSrc);
      }
    }
    return out;
  }

  let lastPollUiSig = '';
  let lastRepeatOneSeekTs = 0;
  let lastAutoStepTs = 0;
  let fadeInTrackKey = '';
  let autoCrossfadePending = false;
  let lastCrossfadeStepKey = '';
  let lastStatPollWallMs = Date.now();
  let stallWatchUri = '';
  let stallWatchLastPos = -1;
  let stallWatchSinceTs = 0;
  let stallWatchRecoveryAttempts = 0;
  let lastSpGainApplied = -1;
  function setSpotifyStreamerVolume(sp, linearVol) {
    if (!sp) return;
    const clamped = Math.max(0, Math.min(1, Number(linearVol) || 0));
    if (typeof sp.setVolume === 'function') {
      const target = sp._cubicVolume ? Math.cbrt(clamped) : clamped;
      try { sp.setVolume(Math.max(0, Math.min(1, target))); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
  }
  function applyCrossfadeVolume(audioEl, pos, dur, isPaused, trackKey) {
    const baseVol = Math.max(0, Math.min(1, Number(PR.vol ?? 1)));
    const rawCf = Number(PR.crossfadeSec || 0);
    const amMode = PR.autoMix ? (PR.autoMixMode || 'beat_blend') : 'smooth_fade';
    const cf = PR.autoMix
      ? (amMode === 'cut_beat' ? Math.max(rawCf, 2.2) : (amMode === 'smooth_fade' ? Math.max(rawCf, 8) : Math.max(rawCf, 6)))
      : rawCf;
    let factor = 1;
    if (!isPaused && !SP_MEDIA.adActive && dur > 15) {
      const rem = dur - pos;
      // Pre-load the next queued song early so transitions have zero delay
      if (rem > 0 && rem <= 35) gaplessPreloadNextTrack();
      if (cf > 0 && dur > cf + 2) {
        const isLocalEl = audioEl?.dataset?.mpLocal === '1';
        const effectiveFadeTail = cf;
        if (rem > 0 && rem <= effectiveFadeTail) {
          autoCrossfadePending = true;
          const frac = Math.max(0, Math.min(1, rem / effectiveFadeTail)); // 1 -> 0
          if (amMode === 'cut_beat') {
            factor = rem <= 0.35 ? Math.max(0.26, rem / 0.35) : 1;
          } else if (amMode === 'smooth_fade') {
            // Equal-power cosine fade with smooth floor (avoids long dead silence before Spotify track switch)
            factor = Math.max(isLocalEl ? 0.14 : 0.30, Math.cos((1 - frac) * Math.PI * 0.5));
          } else {
            // Beat Blend: energetic curve + gentle tempo stretch on local audio
            factor = Math.max(isLocalEl ? 0.22 : 0.32, Math.pow(frac, 0.72));
            if (PR.autoMix && PR.autoMixTempoSync !== false && isLocalEl) {
              try {
                audioEl.preservesPitch = Number(PR.pitchSemitones || 0) === 0;
                audioEl.playbackRate = Math.min(1.05, Number(S.speed || 1) * (1 + (1 - frac) * 0.035));
              } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
            }
          }
        } else {
          const fadeInDur = amMode === 'cut_beat' ? 0.16 : Math.min(cf, isLocalEl ? 2.5 : 2.5);
          if (trackKey && fadeInTrackKey === trackKey && pos >= 0 && pos < fadeInDur) {
            factor = Math.max(isLocalEl ? 0.38 : 0.62, Math.min(1, (isLocalEl ? 0.38 : 0.62) + (isLocalEl ? 0.62 : 0.38) * (pos / fadeInDur)));
          } else {
            if (trackKey && fadeInTrackKey === trackKey && pos >= fadeInDur) fadeInTrackKey = '';
            if (PR.autoMix && isLocalEl) applyPlaybackTempoAndPitch();
          }
        }
      }
    }
    const targetVol = baseVol * factor;
    if (audioEl?.dataset?.mpLocal === '1') {
      if (cf > 0 || PR.eqPreset !== 'flat' || PR.bassBoost || PR.monoAudio) {
        ensureWebAudioPipeline(audioEl);
      }
      const isWiredMaster = Boolean(masterGainNode && wiredMediaMap.get(audioEl));
      if (isWiredMaster && !SP_MEDIA.adActive) {
        try { masterGainNode.gain.value = targetVol; } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
        if (Math.abs((audioEl.volume ?? 1) - 1) > 0.02) {
          try { audioEl.volume = 1; } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
        }
        return;
      }
      if (!SP_MEDIA.adActive && Math.abs((audioEl.volume ?? 1) - targetVol) > 0.02) {
        try { audioEl.volume = targetVol; } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      }
      return;
    }
    if (!SP_MEDIA.adActive) {
      if (SP_MEDIA.streamerPlayer) {
        if (lastSpGainApplied < 0 || Math.abs(lastSpGainApplied - targetVol) > 0.025) {
          lastSpGainApplied = targetVol;
          setSpotifyStreamerVolume(SP_MEDIA.streamerPlayer, targetVol);
        }
      }
      if (audioEl) {
        if (!isCanvasVideoEl(audioEl) && audioEl.muted && baseVol > 0) {
          try { audioEl.muted = false; } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
        }
        if (Math.abs((audioEl.volume ?? 1) - targetVol) > 0.025) {
          try { audioEl.volume = targetVol; } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
        }
      }
    }
  }
  function pollSpotifyRuntime() {
    if (!AUTH.accessToken || AUTH.isAnonymous === null) {
      readInitialSessionState();
    }
    handleSpotifyAudioAds();
    if (PR.peekWeb && !spnInitialRendered) refreshNormalSpotifyOverlays();

    // Show Login sheet on first visit if user is unauthenticated & hasn't picked guest mode
    if (!PR.peekWeb && AUTH.isAnonymous === true && !S.guestDismissed && !S.loginGateShown) {
      const shw = document.getElementById('ch-modal');
      if (shw && !shw.classList.contains('open')) {
        openLoginSheet();
      }
    }

    if ((AUTH.isAnonymous === false || AUTH.accessToken) && AUTH.isAnonymous !== true && !spotifyLoadedOnce && !spotifyLoadingInFlight && spotifySyncAttempts < 6) {
      loadSpotifyData(true);
    }

    // Read Spotify playback metadata in freshness priority order:
    // 1. Live Desktop Harmony PlayerAPI state (hSt.item) / Mobile Web store (pcTrack)
    // 2. Live MediaSession metadata (hooked at document-start)
    // 3. Fresh WebSocket/Connect state (within 12s) or live Desktop/Mobile DOM
    // 4. Stale Connect State only as last fallback
    const hSt = getHarmonyState();
    const hItem = hSt?.item || null;
    const hUri = canonicalSpotifyTrackUri(hItem?.uri);
    const hArtist = Array.isArray(hItem?.artists)
      ? hItem.artists.map((a) => a?.name || '').filter(Boolean).join(', ')
      : '';
    const hArt = upgradeSpotifyArtUrl(hItem?.images?.[0]?.url || '');

    const liveMs = SP_MEDIA.liveMeta || pageWin.navigator?.mediaSession?.metadata;
    const ps = SP_MEDIA.lastConnectState;
    const psFresh = Boolean(ps?.track?.metadata?.title && Date.now() - (SP_MEDIA.lastConnectTs || 0) < 12000);
    const psMeta = ps?.track?.metadata;
    const pc = getMwebPlaybackCurrent();
    const pcTrack = pc?.track_window?.current_track;
    const pcArtist = Array.isArray(pcTrack?.artists)
      ? pcTrack.artists.map((a) => a?.name || a?.profile?.name || '').filter(Boolean).join(', ')
      : '';
    const pcArt = Array.isArray(pcTrack?.album?.images) && pcTrack.album.images.length
      ? upgradeSpotifyArtUrl(pcTrack.album.images[0]?.url || '')
      : '';

    let dwpArtists = '';
    let dwpTitle = '';
    if (!hItem || !hArtist) {
      const dwpArtistNodes = document.querySelectorAll('[data-testid="context-item-info-subtitles"] a, [data-testid="context-item-info-artist"] a, [data-testid="now-playing-widget-v2-byline"] a, [data-testid="now-playing-widget-v2-byline"]');
      if (dwpArtistNodes.length) {
        dwpArtists = Array.from(dwpArtistNodes).map((a) => a.textContent.trim()).filter(Boolean).join(', ');
      }
      dwpTitle =
        document.querySelector('[data-testid="context-item-info-title"] a, [data-testid="now-playing-widget"] [data-testid="context-item-link"], [data-testid="now-playing-widget-v2"] a[href*="/track/"]')?.textContent?.trim() ||
        '';
    }
    const mwebDom = (!hItem && !pcTrack && !dwpTitle && !psFresh) ? readMwebNowPlayingDom() : { title: '', artist: '', art: '' };

    const domHref =
      document.querySelector('[data-testid="now-playing-widget-v2"] a[href*="/track/"], [data-testid="now-playing-widget"] a[href*="/track/"], [data-testid="context-item-info-title"] a[href*="/track/"]')?.getAttribute('href') ||
      '';
    const domHrefUri = canonicalSpotifyTrackUri(domHref);
    const connectUri = canonicalSpotifyTrackUri(ps?.track?.uri);
    const pcUri = canonicalSpotifyTrackUri(pcTrack?.uri);
    const candidateUri = hUri || pcUri || (connectUri && psFresh ? connectUri : '') || domHrefUri || '';
    const candidateId = candidateUri ? candidateUri.split(':').pop() : '';
    const matchedTrack = candidateUri
      ? S.tracks.find((x) => canonicalSpotifyTrackUri(x.uri || x.id) === candidateUri)
      : null;

    // Select an atomic metadata snapshot so track B's URI never mixes with track A's artist/cover
    const useHItem = Boolean(hItem && hItem.name && (!candidateUri || !hUri || hUri === candidateUri));
    const usePc = !useHItem && Boolean(pcTrack && pcTrack.name && (!candidateUri || !pcUri || pcUri === candidateUri));
    const usePs = !useHItem && !usePc && Boolean(psFresh && psMeta?.title && (!candidateUri || !connectUri || connectUri === candidateUri));
    const domConsistent = !candidateUri || !domHrefUri || domHrefUri === candidateUri;

    const pickedSourceTitle = useHItem
      ? hItem.name
      : (usePc ? pcTrack.name : (usePs ? psMeta.title : ''));
    const liveMsCompatible = Boolean(
      liveMs &&
      liveMs.title &&
      (!pickedSourceTitle || liveMs.title === pickedSourceTitle)
    );
    const matchedVerifiedOk = Boolean(
      matchedTrack &&
      matchedTrack.verified === true &&
      (!pickedSourceTitle || matchedTrack.title === pickedSourceTitle)
    );

    const domTitle =
      pickedSourceTitle ||
      (matchedVerifiedOk ? matchedTrack.title : '') ||
      (liveMsCompatible ? liveMs.title : '') ||
      (domConsistent ? (dwpTitle || mwebDom.title) : '') ||
      (!candidateUri && psMeta?.title ? psMeta.title : '') ||
      '';

    const pickedSourceArtist = useHItem
      ? hArtist
      : (usePc ? pcArtist : (usePs ? psMeta?.artist_name : ''));
    const domArtist =
      pickedSourceArtist ||
      (matchedVerifiedOk && !isInvalidArtistName(matchedTrack.artist) ? matchedTrack.artist : '') ||
      (liveMsCompatible && !isInvalidArtistName(liveMs.artist) ? liveMs.artist : '') ||
      (domConsistent && !isInvalidArtistName(dwpArtists || mwebDom.artist) ? (dwpArtists || mwebDom.artist) : '') ||
      '';

    const domImgSrc =
      document.querySelector('[data-testid="now-playing-widget-v2"] img, [data-testid="now-playing-widget"] [data-testid="cover-art-image"], [data-testid="now-playing-bar"] img[data-testid="cover-art-image"]')?.getAttribute('src') ||
      '';
    const connectImg = psMeta?.image_xlarge_url || psMeta?.image_large_url || psMeta?.image_url || '';
    const bestMsArt = liveMsCompatible ? pickBestImage(liveMs?.artwork) : '';
    const pickedSourceArt = useHItem
      ? hArt
      : (usePc ? pcArt : (usePs ? upgradeSpotifyArtUrl(connectImg) : ''));
    const domArt =
      pickedSourceArt ||
      (matchedVerifiedOk && matchedTrack.cover ? matchedTrack.cover : '') ||
      bestMsArt ||
      (domConsistent ? (upgradeSpotifyArtUrl(domImgSrc) || mwebDom.art) : '') ||
      '';

    if (candidateId && /^[A-Za-z0-9]{22}$/.test(candidateId) && !verifiedTrackIdSet.has(candidateId) && (!matchedTrack || !matchedTrack.verified)) {
      verifyAndHealTrackById(candidateId);
    }

    const sa = getSpotifyAudioEl();
    const spPaused = isCurrentPaused();

    if (S.engine === 'local') {
      const escapedLock = SP_MEDIA.adEscapedUntilTs && Date.now() < SP_MEDIA.adEscapedUntilTs;
      const mirrorLock = S.localActiveTrack?.isDspBridge && hasNonFlatAudioDsp();
      const saIsRealAudio = Boolean(
        sa && !sa.paused && !sa.muted && !SP_MEDIA.adActive && domTitle &&
        !isSpotifyAdData({ uri: candidateUri || connectUri || pcUri, title: domTitle, track: hItem || pcTrack || ps?.track, meta: psMeta })
      );
      if (saIsRealAudio && !escapedLock && !mirrorLock) {
        A.pause();
        S.engine = 'spotify';
      } else {
        return;
      }
    }

    const pcTrackForAd = getMwebPlaybackCurrent()?.track_window?.current_track;
    const psTrackForAd = SP_MEDIA.lastConnectState?.track;
    const anyRealTrackNow = Boolean(
      (hItem && hItem.type === 'track' && canonicalSpotifyTrackUri(hItem.uri) && !isSpotifyAdData({ uri: hItem.uri, title: hItem.name, track: hItem })) ||
      (pcTrackForAd && canonicalSpotifyTrackUri(pcTrackForAd.uri) && !isSpotifyAdData({ uri: pcTrackForAd.uri, title: pcTrackForAd.name, track: pcTrackForAd })) ||
      (psTrackForAd && canonicalSpotifyTrackUri(psTrackForAd.uri) && !isSpotifyAdData({ uri: psTrackForAd.uri, track: psTrackForAd, meta: psTrackForAd?.metadata }))
    );
    if (anyRealTrackNow && SP_MEDIA.adActive) {
      SP_MEDIA.adActive = false;
      SP_MEDIA.adActiveSince = 0;
      SP_MEDIA.intendedPlayTs = Date.now();
      SP_MEDIA.stallRecoveryCount = 0;
      adAttemptByUri.clear();
      muteSpotifyMediaForAd(false);
    } else if (!SP_MEDIA.adActive) {
      // Ensure stray muted elements recover even if muted transiently
      muteSpotifyMediaForAd(false);
    }
    const rawAdMeta = isSpotifyAdData({
      uri: candidateUri || connectUri || pcUri,
      title: domTitle,
      track: hItem || pcTrack || ps?.track,
      meta: psMeta,
    });
    const isActualAdNow = !anyRealTrackNow && rawAdMeta;
    const liveIsAd =
      PR.adBlock !== false &&
      !anyRealTrackNow &&
      (SP_MEDIA.adActive || rawAdMeta);
    if (liveIsAd) {
      handleSpotifyAudioAds(Boolean(isActualAdNow));
      updatePlayStateOnly();
      return;
    }

    if (isActualAdNow) {
      // Ad Block is OFF: display clean non-blocking UI status for the ad, but NEVER add ads into Recents, Track Cache, or Listening Stats
      S.spActiveTrack = {
        id: 'sp_ad_active',
        uri: '',
        title: domTitle || 'Advertisement',
        artist: 'Spotify Ad (Ad Block Off)',
        cover: domArt || S.spActiveTrack?.cover || '',
        dur: getCurrentDuration(),
        pos: getCurrentPosition(),
        paused: spPaused,
        source: 'spotify',
        isAd: true,
      };
      scrubAdsFromHistory();
      updateUI();
      return;
    }

    if (domTitle || pcTrack || hItem) {
      const prevUri = canonicalSpotifyTrackUri(S.spActiveTrack?.uri);
      const prevId = S.spActiveTrack?.id || '';
      const uri = candidateUri;
      const id = uri ? uri.split(':').pop() : '';
      const title = domTitle;
      const artist = domArtist || (!isInvalidArtistName(S.spActiveTrack?.artist) && id && id === prevId ? S.spActiveTrack.artist : 'Spotify');
      const changed = (uri && prevUri) ? (uri !== prevUri) : (`${title}|${artist}` !== `${S.spActiveTrack?.title || ''}|${S.spActiveTrack?.artist || ''}`);
      const finalArt = domArt || (!changed ? (S.spActiveTrack?.cover || '') : '');

      const hadPendingPlay = Boolean(S.pendingSpPlay);
      if (S.pendingSpPlay) {
        const pendingUri = canonicalSpotifyTrackUri(S.pendingSpPlay.uri);
        const pendingIsTrack = Boolean(pendingUri);
        const elapsed = Date.now() - S.pendingSpPlay.ts;
        if (pendingIsTrack) {
          if (uri && uri === pendingUri) {
            if (!S.pendingSpPlay.confirmedAt) S.pendingSpPlay.confirmedAt = Date.now();
            const posNow = getCurrentPosition();
            if ((posNow >= 2.2 && !spPaused) || Date.now() - S.pendingSpPlay.confirmedAt >= 2400) {
              S.pendingSpPlay = null;
            }
          } else if (elapsed > 14000) {
            S.pendingSpPlay = null;
          } else if (uri && uri !== pendingUri && (S.pendingSpPlay.confirmedAt || (S.pendingSpPlay.prevUri && uri === S.pendingSpPlay.prevUri && elapsed >= 1400 && !S.pendingSpPlay.retriedLock))) {
            // Re-assert intended track if Spotify transiently snapped back to the previous track after 1-2s
            S.pendingSpPlay.retriedLock = true;
            S.pendingSpPlay.ts = Date.now();
            try {
              const pApi = getMwebBridges().playerApi;
              if (pApi && typeof pApi.play === 'function') {
                Promise.resolve(pApi.play({ uri: pendingUri }, {}, {})).catch(() => { });
                return;
              }
            } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
          } else if (uri && uri !== pendingUri && (!S.pendingSpPlay.prevUri || uri === S.pendingSpPlay.prevUri) && elapsed < 2200) {
            return;
          } else if (uri && uri !== pendingUri && (!S.pendingSpPlay.prevUri || uri !== S.pendingSpPlay.prevUri) && elapsed > 2000) {
            if (!S.pendingSpPlay.retriedDirect && !spPaused) {
              S.pendingSpPlay.retriedDirect = true;
              S.pendingSpPlay.ts = Date.now();
              try {
                const pApi = getMwebBridges().playerApi;
                if (pApi && typeof pApi.play === 'function') {
                  Promise.resolve(pApi.play({ uri: pendingUri }, {}, {})).catch(() => { });
                  return;
                }
              } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
            }
            if (!S.pendingSpPlay.warned && elapsed > 3400 && !spPaused) {
              S.pendingSpPlay.warned = true;
              toast(`Spotify is playing “${title}” instead of the requested track`);
            }
            if (!spPaused || elapsed > 4200) S.pendingSpPlay = null;
          }
        } else if ((hSt?.context?.uri || pc?.context?.uri || ps?.context?.uri) === S.pendingSpPlay.uri || elapsed > 8000) {
          S.pendingSpPlay = null;
        }
      }

      if (changed) {
        if (prevUri || prevId) SP_MEDIA.trackSwitchTs = Date.now();
        if (prevUri && uri !== prevUri) {
          abLoop = { a: null, b: null, lastJumpTs: 0 };
          const isAutoAdvance = !hadPendingPlay && (!SP_MEDIA.intendedPlayTs || Date.now() - SP_MEDIA.intendedPlayTs > 3500);
          if (sleepEndOfTrack && isAutoAdvance) {
            sleepEndOfTrack = false;
            setTimeout(() => {
              togglePlayPause('pause');
              toast('Sleep timer: Stopped at end of song');
              updateUI();
            }, 180);
          } else if (sleepEndOfQueue && isAutoAdvance) {
            const noUpNext = !S.upNext || S.upNext.length === 0;
            const atQueueEnd = !S.queue || S.queue.length === 0 || S.qi >= S.queue.length - 1;
            if (noUpNext && atQueueEnd) {
              sleepEndOfQueue = false;
              setTimeout(() => {
                togglePlayPause('pause');
                toast('Sleep timer: Stopped at end of queue');
                updateUI();
              }, 180);
            }
          }
        }
        SP_MEDIA.position = 0;
        SP_MEDIA.lastReportedTrackKey = uri || title;
        SP_MEDIA.lastReportedPos = 0;
        if (uri && SP_MEDIA.trackZeroUri !== uri) {
          SP_MEDIA.trackZeroUri = uri;
          SP_MEDIA.trackZeroSinceTs = 0;
          SP_MEDIA.stallRecoveryCount = 0;
        }
      }

      if (id && S.queue.length && !S.pendingSpPlay) {
        const qMatch = findQueueIndexForId(id, S.qi);
        if (qMatch >= 0 && S.qi !== qMatch) S.qi = qMatch;
      }

      if (uri || title) {
        const idChanged = Boolean(id && prevId && id !== prevId);
        const titleChanged = Boolean(title && S.spActiveTrack?.title && title !== S.spActiveTrack.title);
        S.spActiveTrack = {
          id: id || (!titleChanged ? (S.spActiveTrack?.id || '') : ''),
          uri: uri || (!titleChanged ? (S.spActiveTrack?.uri || '') : ''),
          title: title || (!idChanged ? (S.spActiveTrack?.title || '') : ''),
          artist: artist,
          cover: finalArt,
          dur: getCurrentDuration(),
          pos: changed ? 0 : getCurrentPosition(),
          paused: spPaused,
          source: 'spotify',
        };
      }
      if (sa && Math.abs((sa.playbackRate || 1) - S.speed) > 0.05) {
        try { sa.playbackRate = S.speed; } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      }
      if (!spPaused && S.spActiveTrack) {
        const nowWall = Date.now();
        const wallDt = lastStatPollWallMs ? Math.min(6, Math.max(0, (nowWall - lastStatPollWallMs) / 1000)) : 0;
        lastStatPollWallMs = nowWall;
        if (changed) {
          recordPlayStat(S.spActiveTrack, 0);
        } else if (!hSt?.isBuffering && !S.spActiveTrack.isRestored) {
          recordPlayStat(S.spActiveTrack, wallDt > 0 ? wallDt : 0.65);
        }
      } else {
        lastStatPollWallMs = Date.now();
      }
      if (changed && (uri || title)) {
        fadeInTrackKey = autoCrossfadePending ? (uri || title) : '';
        autoCrossfadePending = false;
        lastCrossfadeStepKey = '';
        if (Array.isArray(S.upNext) && S.upNext.length && (id || uri)) {
          S.upNext = S.upNext.filter((x) => x !== id && x !== uri);
        }
        applyEqAndFxSettings();
        upsertTrack(S.spActiveTrack);
        recordRecentTrack(id);
        ensureLyricsForCurrent();
        if (typeof precacheUpcomingQueue === 'function') setTimeout(() => precacheUpcomingQueue(3), 500);
        refreshQueueViewsIfOpen();
      }
      try {
        const rawNext =
          (Array.isArray(hSt?.nextTracks) && hSt.nextTracks) ||
          (Array.isArray(pc?.track_window?.next_tracks) && pc.track_window.next_tracks) ||
          (Array.isArray(ps?.next_tracks) && ps.next_tracks) ||
          [];
        const nextIds = [];
        for (const item of rawNext) {
          if (!item) continue;
          const nUri = canonicalSpotifyTrackUri(item.uri);
          if (!nUri || isSpotifyAdData({ uri: nUri, title: item.name || item.metadata?.title, track: item, meta: item.metadata })) continue;
          const nId = nUri.split(':').pop();
          if (!nId || nId === id || nextIds.includes(nId)) continue;
          const existing = getTrack(nId);
          const nTitle = item.name || item.metadata?.title || existing?.title || '';
          if (!nTitle) continue;
          const nArtist =
            (Array.isArray(item.artists) ? item.artists.map((a) => a?.name || a?.profile?.name || '').filter(Boolean).join(', ') : '') ||
            item.metadata?.artist_name ||
            existing?.artist ||
            'Spotify';
          const nArt =
            item.images?.[0]?.url ||
            item.album?.images?.[0]?.url ||
            item.metadata?.image_xlarge_url ||
            item.metadata?.image_large_url ||
            item.metadata?.image_url ||
            existing?.cover ||
            '';
          upsertTrack({
            id: nId,
            uri: nUri,
            title: nTitle,
            artist: nArtist,
            album: item.album?.name || item.metadata?.album_title || existing?.album || 'Spotify',
            cover: upgradeSpotifyArtUrl(nArt),
            dur: item.duration?.milliseconds ? item.duration.milliseconds / 1000 : (item.duration_ms ? item.duration_ms / 1000 : (existing?.dur || 0)),
            source: 'spotify',
          });
          nextIds.push(nId);
          if (nextIds.length >= 40) break;
        }
        const prevSig = Array.isArray(S.spLiveNextIds) ? S.spLiveNextIds.join(',') : '';
        const nextSig = nextIds.join(',');
        const queueWasCleared = Boolean(S._clearedQueueTrackUri && uri && S._clearedQueueTrackUri === uri);
        if (!queueWasCleared && prevSig !== nextSig) {
          S.spLiveNextIds = nextIds;
          if (typeof precacheUpcomingQueue === 'function') precacheUpcomingQueue(3);
          refreshQueueViewsIfOpen();
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      const curPos = getCurrentPosition();
      const curDur = getCurrentDuration();
      const nowPollTs = Date.now();
      try {
        const hm = getMwebBridges().playerApi?._harmony;
        if (hm?._streamer && hm._streamer._stopOnBackground === true) {
          hm._streamer._stopOnBackground = false;
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      const notInSwitchGrace = !SP_MEDIA.trackSwitchTs || (nowPollTs - SP_MEDIA.trackSwitchTs) >= 6000;
      const userPausedRecently = SP_MEDIA.explicitPauseTs > SP_MEDIA.intendedPlayTs || (nowPollTs - (SP_MEDIA.explicitPauseTs || 0)) < 20000;
      if (
        !userPausedRecently &&
        SP_MEDIA.intendedPlayTs > (SP_MEDIA.explicitPauseTs || 0) &&
        nowPollTs - SP_MEDIA.intendedPlayTs < 15000 &&
        hSt?.isPaused === true &&
        hSt?.item?.uri &&
        String(hSt.item.uri).startsWith('spotify:ad:') &&
        hSt?.restrictions?.canResume !== false &&
        nowPollTs - (SP_MEDIA._lastPausedAdResumeTs || 0) > 1500
      ) {
        SP_MEDIA._lastPausedAdResumeTs = nowPollTs;
        try {
          const pApi = getMwebBridges().playerApi;
          if (pApi && typeof pApi.resume === 'function') Promise.resolve(pApi.resume()).catch(() => { });
        } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      }
      // Myspoti SpotifyPlayer.stallOf rules: only recover when paused at the end of a track with a next item,
      // buffering > 18s, or clock past duration — NEVER interrupt healthy mid-track playback!
      const mediaEndedOrStalledAtEnd = Boolean(
        sa && (sa.ended || (sa.paused && curDur > 15 && curPos >= curDur - 1.1))
      );
      const pausedAtEndStall = Boolean(
        uri &&
        S.rep !== 2 &&
        (spPaused || mediaEndedOrStalledAtEnd) &&
        !userPausedRecently &&
        !hSt?.isBuffering &&
        !SP_MEDIA.adActive &&
        !S.pendingSpPlay &&
        !S.spActiveTrack?.isRestored &&
        curDur > 15 &&
        curPos >= curDur - 1.2
      );
      if (curPos > 0.25 && !spPaused && !(sa && sa.paused) && !hSt?.isBuffering) {
        SP_MEDIA.position = curPos;
        SP_MEDIA.trackZeroSinceTs = 0;
        SP_MEDIA.stallRecoveryCount = 0;
        SP_MEDIA.unexpectedPauseSinceTs = 0;
        SP_MEDIA._endStallConfirmSince = 0;
        stallWatchSinceTs = 0;
        stallWatchRecoveryAttempts = 0;
      } else if (pausedAtEndStall && notInSwitchGrace && SP_MEDIA.stallRecoveryCount < 2 && (nowPollTs - SP_MEDIA.lastStallRecoveryTs) >= 2500) {
        if (!SP_MEDIA._endStallConfirmSince) {
          SP_MEDIA._endStallConfirmSince = nowPollTs;
        } else if (sa?.ended || nowPollTs - SP_MEDIA._endStallConfirmSince >= 900) {
          SP_MEDIA._endStallConfirmSince = 0;
          SP_MEDIA.stallRecoveryCount += 1;
          SP_MEDIA.lastStallRecoveryTs = nowPollTs;
          step(1, true);
        }
      } else if (uri && !spPaused && notInSwitchGrace && !SP_MEDIA.adActive && !S.spActiveTrack?.isRestored) {
        const watchPos = (sa && isFinite(sa.currentTime) && sa.currentTime > 0) ? Math.max(curPos, sa.currentTime) : curPos;
        const pastEnd = Boolean(curDur > 10 && watchPos > curDur + 2.0);
        const rpMedia = SP_MEDIA.streamerPlayer?._player || sa;
        const wedgedMse = Boolean(rpMedia && rpMedia.readyState === 0 && rpMedia.networkState === 2 && watchPos <= 0.15);
        const zeroBuffering = Boolean(watchPos <= 0.15 && (hSt?.isBuffering || (rpMedia && rpMedia.paused) || wedgedMse));
        if (stallWatchUri !== uri || (!pastEnd && !zeroBuffering && Math.abs(watchPos - stallWatchLastPos) > 0.2)) {
          stallWatchUri = uri;
          stallWatchLastPos = watchPos;
          stallWatchSinceTs = nowPollTs;
          stallWatchRecoveryAttempts = 0;
        } else if (
          stallWatchSinceTs &&
          ((pastEnd && nowPollTs - stallWatchSinceTs > 1500) || (zeroBuffering && nowPollTs - stallWatchSinceTs > (wedgedMse ? 3200 : (sa && sa.paused ? 3500 : 14000)))) &&
          stallWatchRecoveryAttempts < 2
        ) {
          stallWatchRecoveryAttempts++;
          stallWatchSinceTs = nowPollTs;
          if (pastEnd) {
            step(1, true);
          } else if (wedgedMse && typeof unwedgeSpotifyMseTrack === 'function' && /^spotify:track:/.test(uri)) {
            unwedgeSpotifyMseTrack(uri, getMwebBridges().playerApi);
          } else if (sa && sa.readyState === 0 && sa.networkState === 2 && !SP_MEDIA._mseWedgedRecovered && typeof reconnectAudioEngine === 'function') {
            SP_MEDIA._mseWedgedRecovered = true;
            try { reconnectAudioEngine(true); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
            setTimeout(() => {
              SP_MEDIA._mseWedgedRecovered = false;
              const pApi = getMwebBridges().playerApi;
              if (pApi?.play && /^spotify:track:/.test(uri)) {
                const ctx = hSt?.context?.uri || S.activeContextUri || uri;
                Promise.resolve(pApi.play({ uri: ctx }, {}, ctx !== uri ? { skipTo: { uri } } : {})).catch(() => { });
              }
            }, 450);
          } else {
            try {
              if (sa && sa.paused && typeof sa.play === 'function') {
                Promise.resolve(sa.play()).catch(() => { });
              }
              const pApi = getMwebBridges().playerApi;
              if (pApi?.play && /^spotify:track:/.test(uri)) {
                const ctx = hSt?.context?.uri || S.activeContextUri || uri;
                Promise.resolve(pApi.play({ uri: ctx }, {}, ctx !== uri ? { skipTo: { uri } } : {})).catch(() => { });
              }
            } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
          }
        }
      }

      applyCrossfadeVolume(sa, curPos, curDur, spPaused, uri || title);

      // AutoMix / Crossfade early transition cleanly into the pre-cached next queued song
      const amOn = Boolean(PR.autoMix);
      const amMode = PR.autoMixMode || 'beat_blend';
      const cfSec = Number(PR.crossfadeSec || 0);
      const earlyCutWindow = amOn
        ? (amMode === 'cut_beat' ? 0.55 : (amMode === 'beat_blend' ? 1.15 : Math.min(1.1, Math.max(0.55, cfSec * 0.18))))
        : (cfSec > 0 ? Math.min(0.85, Math.max(0.4, cfSec * 0.14)) : 0);
      if (
        earlyCutWindow > 0 &&
        !spPaused &&
        !SP_MEDIA.adActive &&
        !S.pendingSpPlay &&
        S.rep !== 2 &&
        curDur > Math.max(cfSec, 6) + 6 &&
        curPos > 5 &&
        curDur - curPos <= earlyCutWindow &&
        (S.queue.length > 1 || S.upNext.length > 0 || (Array.isArray(S.spLiveNextIds) && S.spLiveNextIds.length > 0)) &&
        lastCrossfadeStepKey !== (uri || title)
      ) {
        lastCrossfadeStepKey = uri || title;
        step(1, true);
      }

      if (!spPaused && curDur > 8 && curPos >= curDur - 0.65 && !S.pendingSpPlay) {
        if (S.rep === 2 && nowPollTs - lastRepeatOneSeekTs > 2500) {
          lastRepeatOneSeekTs = nowPollTs;
          doSeek(0);
        }
      }
      if (!spPaused && !SP_MEDIA.adActive && !S.pendingSpPlay) {
        checkAbLoopTick(curPos);
      }
      const uiSig = `${id}|${uri}|${title}|${artist}|${finalArt}|${spPaused}|${S.shuffleMode || 'off'}`;
      if (changed || uiSig !== lastPollUiSig) {
        lastPollUiSig = uiSig;
        updateUI();
      } else if (!document.hidden) {
        updateSeekDisplay();
      }
      if (!document.hidden || (!spPaused && LY.length)) {
        syncLyricsHighlight();
      }
    }
  }

  notifyPlaybackCb = () => {
    try { pollSpotifyRuntime(); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
  };

  /* ================== GLOBAL BRIDGES (ANDROID BACK & MEDIA CONTROLS) ================== */
  pageWin.__bcHandleBackPress = pageWin.__mpHandleBackPress = function () {
    if (typeof isLockScreenOpen === 'function' && isLockScreenOpen()) {
      toast('Tap × or swipe down to exit');
      return true;
    }
    if (PR.peekWeb) {
      const m = document.getElementById('spn-modal');
      if (m && m.classList.contains('on')) {
        closeNormalModal();
        return true;
      }
      if (SPN.sheetOpen || document.getElementById('spn-sheet')?.classList.contains('on')) {
        toggleNormalCreateSheet(false);
        return true;
      }
      const lyr = document.getElementById('spn-lyrics');
      if (lyr && lyr.classList.contains('on')) {
        SPN.lyricsOpen = false;
        lyr.classList.remove('on');
        return true;
      }
      const q = document.getElementById('spn-queue');
      if (q && q.classList.contains('on')) {
        SPN.queueOpen = false;
        ensureNormalQueueSelectionSet().clear();
        q.classList.remove('on');
        return true;
      }
      const np = document.getElementById('spn-np');
      if (np && np.classList.contains('on')) {
        closeNormalNP();
        return true;
      }
      const dr = document.getElementById('spn-drawer');
      if (dr && dr.classList.contains('on')) {
        closeNormalDrawer();
        return true;
      }
      if (SPN.view === 'edit' && SPN.openPlId) {
        openNormalLibraryOverlay(SPN.openPlId);
        return true;
      }
      if (SPN.view === 'playlist') {
        spnShow('library');
        return true;
      }
      if (SPN.view === 'settings' || SPN.view === 'artist' || SPN.view === 'stats') {
        spnShow('home');
        return true;
      }
      if (SPN.view !== 'home') {
        spnShow('home');
        return true;
      }
      return false;
    }
    const chModal = document.getElementById('ch-modal');
    if (chModal && chModal.classList.contains('open')) {
      closeModal();
      return true;
    }
    const full = document.getElementById('full');
    if (full && full.classList.contains('menu-o')) {
      full.classList.remove('menu-o');
      return true;
    }
    if (full && full.classList.contains('open')) {
      closeFull();
      return true;
    }
    if (S.view === 'lib' && S.openCatalogPage) {
      S.openCatalogPage = null;
      go('home');
      return true;
    }
    if (S.view === 'lib' && S.openArtist) {
      S.openArtist = null;
      renderLibrary();
      return true;
    }
    if (S.view === 'lib' && S.open !== null) {
      S.open = null;
      renderLibrary();
      return true;
    }
    if (S.view === 'settings') {
      if (settingsRouteStack.length) {
        settingsRouteStack.pop();
        renderView('settings');
      } else {
        go(preSettingsTab && preSettingsTab !== 'settings' ? preSettingsTab : 'home');
      }
      return true;
    }
    if (S.view !== 'home') {
      nav('home');
      return true;
    }
    return false;
  };

  pageWin.__mpMediaAction = pageWin.__bcMediaAction = function (action) {
    if (!action) return;
    if (action.startsWith('seek:')) {
      const ms = parseFloat(action.slice(5));
      if (!isNaN(ms)) doSeek(ms / 1000);
      return;
    }
    if (action.startsWith('playWidgetPlaylist:')) {
      const targetId = action.slice('playWidgetPlaylist:'.length).trim();
      const targetPl = (targetId ? findPlaylist(targetId) : null) || getAllPlaylists()[0] || null;
      if (targetPl) {
        S.open = targetPl.id;
        go('lib');
        const plIds = Array.isArray(targetPl.ids) && targetPl.ids.length ? [...targetPl.ids] : [];
        if (plIds.length) {
          playIds(plIds, 0, { contextUri: targetPl.uri || null });
          toast(`Playing ${targetPl.name || 'Playlist'}`);
        } else if (targetPl.isSpotify) {
          fetchSpotifyPlaylistTracks(targetPl).then((ids) => {
            if (ids && ids.length) playIds(ids, 0, { contextUri: targetPl.uri || null });
            else if (targetPl.uri) startSpotifyPlayback({ id: targetPl.id, uri: targetPl.uri, title: targetPl.name || 'Playlist', cover: targetPl.cover || '', contextUri: targetPl.uri });
          }).catch(() => { });
        } else if (targetPl.uri) {
          startSpotifyPlayback({ id: targetPl.id, uri: targetPl.uri, title: targetPl.name || 'Playlist', cover: targetPl.cover || '', contextUri: targetPl.uri });
        }
      }
      return;
    }
    if (action === 'play') togglePlayPause('play');
    else if (action === 'pause') togglePlayPause('pause');
    else if (action === 'playPause') togglePlayPause();
    else if (action === 'next') step(1);
    else if (action === 'prev') step(-1);
    else if (action === 'toggleLike') ACT.like();
    else if (action === 'toggleShuffle') cycleShuffleMode();
    else if (action === 'toggleRepeat') ACT.rep();
  };

  // Track explicit user taps on Spotify's native DOM play/pause button so mid-track watchdog respects manual pauses
  if (typeof document !== 'undefined' && !pageWin.__mpDomPauseCaptureInstalled) {
    pageWin.__mpDomPauseCaptureInstalled = true;
    document.addEventListener('click', (ev) => {
      try {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-testid="control-button-playpause"], button[title="Pause"], button[title="Play"]') : null;
        if (btn && !btn.closest('#mp-root, #spn-shell')) {
          const lbl = String(btn.getAttribute('aria-label') || btn.getAttribute('title') || '').toLowerCase();
          if (lbl.includes('pause')) {
            SP_MEDIA.explicitPauseTs = Date.now();
            SP_MEDIA.intendedPlayTs = 0;
          } else if (lbl.includes('play')) {
            SP_MEDIA.intendedPlayTs = Date.now();
            SP_MEDIA.explicitPauseTs = 0;
          }
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }, true);
  }

  /* ================== LOCAL AUDIO EVENTS, DEEP LINKS & INIT ================== */
  let lastLocalStatTime = 0;
  A.onplay = A.onpause = () => {
    if (!A.paused) {
      applyEqAndFxSettings();
      recordPlayStat(getCurrentTrack(), 0);
      lastLocalStatTime = A.currentTime || 0;
    }
    updatePlayStateOnly();
  };
  A.onended = () => {
    try { A.volume = Math.max(0, Math.min(1, Number(PR.vol ?? 1))); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    if (S.engine === 'local') {
      if (sleepEndOfTrack) {
        sleepEndOfTrack = false;
        togglePlayPause('pause');
        toast('Sleep timer: Stopped at end of song');
        updateUI();
        return;
      }
      if (sleepEndOfQueue) {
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
      step(1, true);
    }
  };
  A.ontimeupdate = () => {
    if (S.engine !== 'local') return;
    const nowT = A.currentTime || 0;
    const dur = A.duration || 0;
    const dt = nowT - lastLocalStatTime;
    if (!A.paused && (dt >= 0.45 || dt < -0.5)) {
      const deltaSec = (dt > 0 && dt < 5) ? dt : 0.45;
      recordPlayStat(getCurrentTrack(), deltaSec);
      lastLocalStatTime = nowT;
    }
    const curLoc = getCurrentTrack();
    applyCrossfadeVolume(A, nowT, dur, A.paused, curLoc?.id || '');
    updateSeekDisplay();
    syncLyricsHighlight();
    notifyNativeMediaState();
  };
  A.onloadedmetadata = () => {
    A.playbackRate = S.speed;
    try { A.volume = Math.max(0, Math.min(1, Number(PR.vol ?? 1))); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    updateSeekDisplay();
  };
  A.onerror = async () => {
    if (S.engine !== 'local') return;
    const cur = getCurrentTrack();
    if (cur && (cur.source === 'regional' || cur.regionalFallback) && !cur._retryFallback && cur.previewUrl && A.src !== cur.previewUrl) {
      cur._retryFallback = true;
      A.src = cur.previewUrl;
      A.play().catch(() => { });
    }
  };

  pageWin.__mpHandleDeepLink = function (rawUrl) {
    if (typeof isLockScreenOpen === 'function' && isLockScreenOpen()) {
      toast('Unlock to navigate out of Lock Screen');
      return;
    }
    const u = String(rawUrl || '').trim();
    if (!u) return;
    if (u.includes('shortcut/search')) {
      if (PR.peekWeb) spnShow('search'); else go('search');
      return;
    }
    if (u.includes('shortcut/library')) {
      if (PR.peekWeb) spnShow('library'); else go('lib');
      return;
    }
    if (u.includes('shortcut/stats')) {
      if (PR.peekWeb) spnShow('stats', 'home'); else openListeningStatsModal();
      return;
    }
    const plM = u.match(/playlist[:/]([a-zA-Z0-9_-]+)/);
    if (plM) {
      const plId = plM[1];
      if (PR.peekWeb) openNormalLibraryOverlay(plId);
      else if (pageWin.__mpMediaAction) pageWin.__mpMediaAction(`playWidgetPlaylist:${plId}`);
      else { S.open = plId; go('lib'); }
      return;
    }
    const trM = u.match(/track[:/]([a-zA-Z0-9]+)/);
    if (trM) {
      const tid = trM[1];
      const existing = getTrack(tid);
      if (existing) playIds([existing.id], 0);
      else startSpotifyPlayback({ id: tid, uri: `spotify:track:${tid}`, title: 'Loading track…', cover: '' });
    }
  };

  if (mqDark && typeof mqDark.addEventListener === 'function') {
    mqDark.addEventListener('change', applyPreferences);
  }

  pageWin.__mpExt = {
    getState() {
      const t = getCurrentTrack();
      const sa = getSpotifyAudioEl();
      return {
        uiMode: IS_DESKTOP_EXT ? (PR.desktopUi === 'normal' ? 'normal' : 'tidewater') : (PR.extNative ? 'native' : (PR.peekWeb ? 'normal' : 'chordly')),
        theme: PR.th || 'dark',
        amoled: Boolean(PR.amoled),
        adBlock: PR.adBlock !== false,
        shuffleMode: S.shuffleMode || 'off',
        paused: isCurrentPaused(),
        id: t ? (t.id || '') : '',
        uri: t ? (t.uri || '') : '',
        title: t ? (t.title || '') : '',
        artist: t ? (t.artist || '') : '',
        cover: t ? (t.cover || '') : '',
        pos: Number(getCurrentPosition().toFixed(2)),
        dur: Number(getCurrentDuration().toFixed(2)),
        speed: Number(S.speed || 1),
        sleep: S.sleep || 0,
        sleepEndOfTrack: Boolean(sleepEndOfTrack),
        abLoop: { a: abLoop.a, b: abLoop.b },
        adActive: Boolean(SP_MEDIA.adActive),
        detectedAdUri: SP_MEDIA.detectedAdUri || '',
        melPaused: sa ? Boolean(sa.paused) : null,
        melMuted: sa ? Boolean(sa.muted) : null,
        melRate: sa ? Number(sa.playbackRate || 1) : null,
        fps: MP_PERF.measuredHz || MP_PERF.displayHz || 0,
        avgFrameMs: Number((MP_PERF.avgDeltaMs || 0).toFixed(2)),
        downloadedCount: S.downloadedIds ? S.downloadedIds.size : 0,
        ollamaUrl: PR.ollamaUrl || '',
        ollamaModel: PR.ollamaModel || '',
        engine: S.engine || 'local',
        source: t ? (t.source || '') : '',
        eqPreset: PR.eqPreset || 'flat',
        spatialMode: PR.spatialMode || 'off',
        bassBoost: Boolean(PR.bassBoost),
      };
    },
    getStats() {
      return STATS;
    },
    getAudioPipeline() {
      return getAudioPipelineReport(getCurrentTrack());
    },
    repairStats(force = false) {
      return repairCorruptedStats(force);
    },
    setSpatial(mode) {
      PR.spatialMode = mode === '8d' ? '8d' : (mode === 'atmos' ? 'atmos' : 'off');
      if (PR.spatialMode !== 'off') PR.monoAudio = false;
      applyEqAndFxSettings();
      savePR();
      return this.getState();
    },
    searchCatalog(q) {
      return searchSpotifyCatalog(q);
    },
    openArtist(name) {
      if (PR.peekWeb) openNormalArtistView(name);
      else openArtistPage(name);
      return this.getState();
    },
    playTrackById(id) {
      if (getTrack(id)) {
        playIds([id], 0, { oneOff: true });
        return true;
      }
      return playResolvedTrackById(id, { oneOff: true });
    },
    setBrandingUrls(spotifyLogoUrl, lucentLogoUrl) {
      if (spotifyLogoUrl) BRAND_INFO.spotifyLogoUrl = spotifyLogoUrl;
      if (lucentLogoUrl) BRAND_INFO.lucentLogoUrl = lucentLogoUrl;
    },
    setUiMode(mode) {
      if (IS_DESKTOP_EXT) {
        const dm = (mode === 'normal' || mode === 'native') ? 'normal' : 'tidewater';
        PR.desktopUi = dm;
        PR.extNative = dm === 'normal';
        PR.peekWeb = false;
        applyPreferences();
        pageWin.__mpDesktopUi?.syncMode?.();
        if (PR.adBlock !== false) {
          lastAdDomCleanTs = 0;
          lastPromoDomScanTs = 0;
          removeSpotifyAdElements(true);
        }
        return this.getState();
      }
      const m = mode === 'native' ? 'native' : (mode === 'normal' ? 'normal' : 'chordly');
      PR.extNative = m === 'native';
      PR.peekWeb = m === 'normal';
      applyPreferences();
      renderAllViews();
      updateUI();
      return this.getState();
    },
    command(cmd, payload) {
      if (cmd === 'setUiMode') return this.setUiMode(payload?.mode || payload);
      if (cmd === 'playPause') { togglePlayPause(); return this.getState(); }
      if (cmd === 'next') { step(1); return this.getState(); }
      if (cmd === 'prev') { step(-1); return this.getState(); }
      if (cmd === 'cycleShuffle') { cycleShuffleMode(); return this.getState(); }
      if (cmd === 'toggleTheme') {
        PR.th = payload?.theme === 'light' ? 'light' : (payload?.theme === 'dark' ? 'dark' : (PR.th === 'light' ? 'dark' : 'light'));
        applyPreferences();
        return this.getState();
      }
      if (cmd === 'toggleAmoled') {
        PR.amoled = !PR.amoled;
        applyPreferences();
        return this.getState();
      }
      if (cmd === 'toggleAdBlock') {
        PR.adBlock = typeof payload?.enabled === 'boolean' ? payload.enabled : (PR.adBlock === false);
        applyPreferences();
        if (PR.adBlock !== false) {
          lastAdDomCleanTs = 0;
          lastPromoDomScanTs = 0;
          removeSpotifyAdElements(true);
          handleSpotifyAudioAds();
        }
        return this.getState();
      }
      if (cmd === 'toggleFullscreen') {
        if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi?.toggleFullscreen) pageWin.__mpDesktopUi.toggleFullscreen();
        return this.getState();
      }
      if (cmd === 'openLyrics') {
        if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi?.openLyrics) pageWin.__mpDesktopUi.openLyrics();
        return this.getState();
      }
      if (cmd === 'openSettings') {
        if (!IS_DESKTOP_EXT && PR.extNative) this.setUiMode('chordly');
        if (!IS_DESKTOP_EXT && PR.peekWeb) openNormalSettingsModal(); else openSettingsModal();
        return this.getState();
      }
      if (cmd === 'openEq') {
        if (!IS_DESKTOP_EXT && PR.extNative) this.setUiMode('chordly');
        openEqualizerModal();
        return this.getState();
      }
      if (cmd === 'openFx') {
        if (!IS_DESKTOP_EXT && PR.extNative) this.setUiMode('chordly');
        openAudioFxModal();
        return this.getState();
      }
      if (cmd === 'openQueue') {
        if (IS_DESKTOP_EXT && pageWin.__mpDesktopUi?.openQueue) {
          pageWin.__mpDesktopUi.openQueue();
          return this.getState();
        }
        if (PR.extNative) this.setUiMode('chordly');
        if (PR.peekWeb) openNormalQueue();
        else { openFull(); setMode('q'); }
        return this.getState();
      }
      if (cmd === 'restartEngine') {
        restartPlaybackEngine();
        return this.getState();
      }
      return this.getState();
    },
  };

  function purgeStaleCanvaVideos(snapshotDom = false, prevKey = '') {
    try {
      document.querySelectorAll('.mp-port-canva-vid, .mp-port-canva-bg-vid, #mp-land-canva video, #mp-land-canva-bg video, .spn-canva-vid, .spn-canva-lyr-vid').forEach((v) => {
        try { v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
        try { v.remove(); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      });
      const landBox = document.getElementById('mp-land-canva');
      const landBg = document.getElementById('mp-land-canva-bg');
      const portBg = document.getElementById('mp-port-canva-bg');
      if (landBox) { landBox.dataset.landSig = ''; clearEl(landBox); }
      if (landBg) clearEl(landBg);
      if (portBg) clearEl(portBg);
      if (snapshotDom && prevKey) {
        if (!SP_MEDIA._staleCanvasVideoMap) SP_MEDIA._staleCanvasVideoMap = new WeakMap();
        const cur = getCurrentTrack();
        const curKey = String(cur?.uri || cur?.id || '') || (cur?.title ? `${cur.title}|${cur.artist || ''}` : '');
        document.querySelectorAll('video').forEach((v) => {
          if (!v.closest('#tw-shell, #tw-fs, #mp-root, #spn-shell') && (!v.dataset || v.dataset.mpLocal !== '1')) {
            const s = String(v.currentSrc || v.src || '');
            const existingOwner = s ? SP_MEDIA._canvasSrcToTrack.get(s) : '';
            if (curKey && existingOwner === curKey) return;
            // Never blacklist a video that ALREADY belongs to the newly playing track!
            const looksFreshPlaying = Boolean(!v.paused && v.readyState >= 2 && v.videoWidth > 0 && isCanvasVideoEl(v) && SP_MEDIA._lastObservedCanvaSrc !== s);
            if (looksFreshPlaying) return;
            SP_MEDIA._staleCanvasVideoMap.set(v, s);
            if (s && !SP_MEDIA._canvasSrcToTrack.has(s) && SP_MEDIA._lastObservedCanvaSrc === s) {
              SP_MEDIA._canvasSrcToTrack.set(s, prevKey);
              if (!SP_MEDIA._trackToCanvasSrc.has(prevKey)) SP_MEDIA._trackToCanvasSrc.set(prevKey, s);
            }
          }
        });
      }
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
  }

  function refreshAllCanvasUiTargets() {
    try {
      if (typeof updateUI === 'function') updateUI();
      if (typeof SPN !== 'undefined') {
        if (SPN.npOpen && typeof renderNormalNP === 'function') renderNormalNP();
        if (SPN.lyricsOpen && typeof pageWin.__mpSyncNormalLyricsBackdrop === 'function') {
          pageWin.__mpSyncNormalLyricsBackdrop();
        }
      }
      if (typeof isLockScreenOpen === 'function' && isLockScreenOpen() && typeof syncLockScreenUi === 'function') {
        syncLockScreenUi(false);
      }
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
  }

  let _mpCanvasDiscoveredTimer = null;
  pageWin.__mpOnCanvasDiscovered = () => {
    if (_mpCanvasDiscoveredTimer) clearTimeout(_mpCanvasDiscoveredTimer);
    _mpCanvasDiscoveredTimer = setTimeout(() => {
      _mpCanvasDiscoveredTimer = null;
      refreshAllCanvasUiTargets();
    }, 100);
  };

  function clearCanvasRetryTimers() {
    if (Array.isArray(SP_MEDIA._canvasRetryTimers)) {
      SP_MEDIA._canvasRetryTimers.forEach((id) => clearTimeout(id));
    }
    SP_MEDIA._canvasRetryTimers = [];
    if (SP_MEDIA._canvasSettleTimer) { clearTimeout(SP_MEDIA._canvasSettleTimer); SP_MEDIA._canvasSettleTimer = null; }
    if (SP_MEDIA._canvasSettleTimer2) { clearTimeout(SP_MEDIA._canvasSettleTimer2); SP_MEDIA._canvasSettleTimer2 = null; }
  }

  function ensureSpotifyCanvasForCurrent(opts = {}) {
    try {
      const cur = getCurrentTrack();
      if (!cur) return;
      const uri = String(cur?.uri || (cur?.id && !String(cur.id).startsWith('loc') ? `spotify:track:${cur.id}` : ''));
      const tid = uri.includes(':') ? uri.split(':').pop() : String(cur?.id || '');
      if (uri && (SP_MEDIA.canvasUrls.has(uri) || (tid && SP_MEDIA.canvasUrls.has(tid)))) return;
      if (!GQL_OPS.canvas && !GQL_OPS.queryCanvas && !GQL_OPS.getCanvas) refreshGqlHashesFromPage();
      if (uri && uri !== SP_MEDIA._lastCanvasGqlUri && (GQL_OPS.canvas || GQL_OPS.queryCanvas || GQL_OPS.getCanvas)) {
        SP_MEDIA._lastCanvasGqlUri = uri;
        const opName = GQL_OPS.canvas ? 'canvas' : (GQL_OPS.queryCanvas ? 'queryCanvas' : 'getCanvas');
        pathfinderQuery(opName, GQL_OPS[opName], { uri }).then((g) => {
          if (g) collectCanvasUrlsFromPayload(g, 0, uri);
          if (SP_MEDIA.canvasUrls.has(uri) || (tid && SP_MEDIA.canvasUrls.has(tid))) {
            refreshAllCanvasUiTargets();
          }
        }).catch(() => { });
      }
      if (!opts.probeOnly && !IS_DESKTOP_EXT && (opts.ignoreToggle || PR.mobileCanvaEnabled !== false) && Date.now() - (SP_MEDIA._npvLastAttemptTs || 0) > 1800 && (SP_MEDIA._npvRetryCount || 0) < 4) {
        const alreadyShown = Boolean(document.querySelector('button[aria-label="Hide Now Playing view"]'));
        const npvBtn = document.querySelector('[data-testid="control-button-npv"]');
        const showNpvBtn = !alreadyShown ? document.querySelector('button[aria-label="Show Now Playing view"]') : null;
        if (npvBtn && npvBtn.getAttribute('aria-pressed') === 'false') {
          SP_MEDIA._npvRetryCount = (SP_MEDIA._npvRetryCount || 0) + 1;
          SP_MEDIA._npvLastAttemptTs = Date.now();
          npvBtn.click();
        } else if (showNpvBtn) {
          SP_MEDIA._npvRetryCount = (SP_MEDIA._npvRetryCount || 0) + 1;
          SP_MEDIA._npvLastAttemptTs = Date.now();
          showNpvBtn.click();
        }
      }
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
  }

  function getCanvasVideoInfoForCurrent(opts = {}) {
    try {
      if (!opts.ignoreToggle && !IS_DESKTOP_EXT && PR.mobileCanvaEnabled === false) {
        return { el: null, src: '', directUrl: '', hasVideo: false, pending: false };
      }
      const cur = getCurrentTrack();
      if (!cur) return { el: null, src: '', directUrl: '', hasVideo: false, pending: false };
      const uri = String(cur?.uri || cur?.id || '');
      const tid = uri.includes(':') ? uri.split(':').pop() : uri;
      const freeKey = uri || `${cur?.title || ''}|${cur?.artist || ''}`;
      if (freeKey && SP_MEDIA._trackCanvasKey !== freeKey) {
        const prevKey = SP_MEDIA._trackCanvasKey || '';
        SP_MEDIA._trackCanvasKey = freeKey;
        SP_MEDIA._trackCanvasChangedAt = Date.now();
        // Reset Canva retry counters on every new song so Canva auto-starts without opening Lyrics!
        SP_MEDIA._npvRetryCount = 0;
        SP_MEDIA._npvLastAttemptTs = 0;
        SP_MEDIA._lastCanvasGqlUri = '';
        clearCanvasRetryTimers();
        purgeStaleCanvaVideos(Boolean(prevKey), prevKey);
        if (!IS_DESKTOP_EXT && (opts.ignoreToggle || PR.mobileCanvaEnabled !== false)) {
          ensureSpotifyCanvasForCurrent({ probeOnly: false, ignoreToggle: Boolean(opts.ignoreToggle) });
        }
        if (cur.source !== 'local') {
          const retryKey = freeKey;
          const retryDelays = [750, 2100, 4200];
          SP_MEDIA._canvasRetryTimers = retryDelays.map((ms) => setTimeout(() => {
            try {
              if (SP_MEDIA._trackCanvasKey !== retryKey) return;
              const live = getCurrentTrack();
              if (!live || live.source === 'local') return;
              const liveUri = String(live.uri || live.id || '');
              const liveTid = liveUri.includes(':') ? liveUri.split(':').pop() : liveUri;
              const knownUrl = Boolean((liveUri && SP_MEDIA.canvasUrls.get(liveUri)) || (liveTid && SP_MEDIA.canvasUrls.get(liveTid)));
              if (knownUrl) {
                refreshAllCanvasUiTargets();
                clearCanvasRetryTimers();
              } else if (!IS_DESKTOP_EXT && (opts.ignoreToggle || PR.mobileCanvaEnabled !== false)) {
                ensureSpotifyCanvasForCurrent({ probeOnly: false, ignoreToggle: Boolean(opts.ignoreToggle) });
              }
            } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
          }, ms));
        }
      }
      let stateCanvas = '';
      try {
        const st = getMwebBridges().mwebStore?.getState?.();
        const stTrack = st?.playback?.track;
        const stMatches = !uri || !stTrack?.uri || stTrack.uri === uri || (tid && stTrack.uri.endsWith(`:${tid}`));
        const csTrack = SP_MEDIA.lastConnectState?.track;
        const csMatches = !uri || !csTrack?.uri || csTrack.uri === uri || (tid && csTrack.uri.endsWith(`:${tid}`));
        stateCanvas = (stMatches && stTrack?.metadata?.['canvas.url'])
          || (csMatches && csTrack?.metadata?.['canvas.url'])
          || '';
        if (stateCanvas && uri) {
          SP_MEDIA.canvasUrls.set(uri, stateCanvas);
          SP_MEDIA.noCanvasUris.delete(uri);
          if (tid) SP_MEDIA.noCanvasUris.delete(tid);
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      const spotifyUrl = stateCanvas || (uri && SP_MEDIA.canvasUrls.get(uri)) || (tid && SP_MEDIA.canvasUrls.get(tid)) || '';
      if (cur.source === 'local') {
        return { el: null, src: '', directUrl: '', hasVideo: false, pending: false };
      }
      const pool = [];
      const seen = new Set();
      document.querySelectorAll('video').forEach((v) => { if (!seen.has(v)) { seen.add(v); pool.push(v); } });
      if (SP_MEDIA.mediaEls) {
        for (const m of SP_MEDIA.mediaEls) {
          if (m && String(m.tagName || '').toUpperCase() === 'VIDEO' && !seen.has(m)) { seen.add(m); pool.push(m); }
        }
      }
      const curPaused = isCurrentPaused();
      let bestEl = null;
      let bestScore = -1;
      for (const v of pool) {
        if (!v || (v.dataset && v.dataset.mpLocal === '1')) continue;
        if (v.closest && v.closest('#tw-shell, #tw-fs, #mp-root, #spn-shell')) continue;
        if (v === SP_MEDIA.audioEl || v === SP_MEDIA.streamerPlayer?._player) continue;
        const s = String(v.currentSrc || v.src || '');
        const hasLoadedFrames = Boolean(v.readyState >= 2 && v.videoWidth > 0 && !v.ended);
        if (!s && !hasLoadedFrames) continue;
        const inCanvasWrap = Boolean(v.closest && v.closest('[data-testid*="canvas" i], [class*="canvas" i], [class*="Canvas"]'));
        const isCanvasLike = isCanvasVideoEl(v) || inCanvasWrap;
        if (!isCanvasLike) continue;
        if (!spotifyUrl) {
          if (v.closest('[hidden]') && (!curPaused && v.paused)) continue;
          const owner = s ? SP_MEDIA._canvasSrcToTrack.get(s) : '';
          if (owner && owner !== freeKey) continue;
          const staleSrc = SP_MEDIA._staleCanvasVideoMap?.get(v);
          if (staleSrc !== undefined && staleSrc === s && SP_MEDIA._trackToCanvasSrc.get(freeKey) !== s) continue;
          const isReadyPlayingCanva = Boolean(!v.paused && v.readyState >= 2 && v.videoWidth > 0 && isCanvasLike);
          if (!isReadyPlayingCanva && !curPaused && v.paused && SP_MEDIA._trackToCanvasSrc.get(freeKey) !== s) continue;
          const sinceSwitch = Date.now() - Math.max(SP_MEDIA.trackSwitchTs || 0, SP_MEDIA._trackCanvasChangedAt || 0);
          if (!isReadyPlayingCanva && sinceSwitch < 320 && SP_MEDIA._trackToCanvasSrc.get(freeKey) !== s) continue;
        }
        const score = (s ? 10 : 0) + (v.readyState >= 2 ? 6 : 0) + (v.videoWidth > 0 ? 4 : 0) + (inCanvasWrap ? 3 : 0) + (!v.paused ? 2 : 0);
        if (score > bestScore) { bestScore = score; bestEl = v; }
      }
      const elSrc = bestEl ? String(bestEl.currentSrc || bestEl.src || '') : '';
      if (bestEl && elSrc && freeKey) {
        SP_MEDIA._lastObservedCanvaSrc = elSrc;
        SP_MEDIA._trackToCanvasSrc.set(freeKey, elSrc);
        SP_MEDIA._canvasSrcToTrack.set(elSrc, freeKey);
      }
      const hasVideo = Boolean(spotifyUrl || bestEl);
      return {
        el: bestEl,
        src: spotifyUrl || elSrc || '',
        directUrl: spotifyUrl || '',
        hasVideo,
        pending: Boolean(freeKey && SP_MEDIA.freeVideoPending.has(freeKey)),
      };
    } catch {
      return { el: null, src: '', directUrl: '', hasVideo: false, pending: false };
    }
  }

  async function removeTrackFromSpecificPlaylist(plOrId, tr) {
    if (!tr) return false;
    const plId = typeof plOrId === 'string' ? plOrId : plOrId?.id;
    const prevOpen = S.open;
    S.open = plId;
    try {
      await ACT.rm_from_open({ id: tr.id });
    } finally {
      S.open = prevOpen;
    }
    return true;
  }

  async function addTracksToPlaylistBulk(targetPl, tracks) {
    if (!targetPl || !Array.isArray(tracks) || !tracks.length) return 0;
    if (targetPl.id === 'local_songs') {
      toast('Imported device songs appear automatically in Local Songs');
      return 0;
    }
    await ensurePlaylistIdsLoadedForDupCheck(targetPl);
    if (!targetPl.ids) targetPl.ids = [];
    const urisToAdd = [];
    let added = 0;
    for (const tr of tracks) {
      if (!tr || isTrackInPlaylist(targetPl, tr)) continue;
      const canonicalId = normalizeTrackIdForCompare(tr) || tr.id;
      const addId = tr.source === 'local' ? (tr.id || canonicalId) : canonicalId;
      if (!addId) continue;
      if (!targetPl.ids.includes(addId)) targetPl.ids.push(addId);
      if (tr.source !== 'local' && targetPl.isSpotify && (tr.uri || canonicalId)) {
        urisToAdd.push(tr.uri || `spotify:track:${canonicalId}`);
      } else if (targetPl.isSpotify) {
        if (!localMeta.plExtras || typeof localMeta.plExtras !== 'object') localMeta.plExtras = {};
        const list = Array.isArray(localMeta.plExtras[targetPl.id]) ? localMeta.plExtras[targetPl.id] : [];
        if (!list.includes(addId)) list.push(addId);
        localMeta.plExtras[targetPl.id] = list;
      }
      added++;
    }
    if (targetPl.isSpotify && urisToAdd.length) {
      for (let i = 0; i < urisToAdd.length; i += 50) {
        await mutateSpotifyPlaylistTracks(targetPl.id, 'ADD', urisToAdd.slice(i, i + 50));
      }
    } else if (!targetPl.isSpotify || added > 0) {
      saveLocalMeta();
    }
    if (added > 0) {
      targetPl.count = Math.max(targetPl.count || 0, targetPl.ids.length);
      renderLibIfVisible();
      toast(`Added ${added} song${added === 1 ? '' : 's'} to ${targetPl.name}`);
    } else {
      toast(`All songs are already in ${targetPl.name}`);
    }
    return added;
  }

  function isTrackExcludedFromTaste(tr) {
    if (!tr) return false;
    const key = normalizeTrackIdForCompare(tr) || tr.id;
    return Array.isArray(PR.excludedTrackIds) && PR.excludedTrackIds.includes(key);
  }

  function toggleTrackTasteProfile(tr) {
    if (!tr) return false;
    const key = normalizeTrackIdForCompare(tr) || tr.id;
    if (!key) return false;
    if (!Array.isArray(PR.excludedTrackIds)) PR.excludedTrackIds = [];
    const idx = PR.excludedTrackIds.indexOf(key);
    const excluded = idx === -1;
    if (excluded) PR.excludedTrackIds.push(key);
    else PR.excludedTrackIds.splice(idx, 1);
    savePR();
    toast(excluded ? 'Excluded from your taste profile' : 'Included in your taste profile');
    return excluded;
  }

  function isPlaylistExcludedFromTaste(pl) {
    const id = typeof pl === 'string' ? pl : pl?.id;
    return Boolean(id && Array.isArray(PR.excludedPlIds) && PR.excludedPlIds.includes(id));
  }

  function togglePlaylistTasteProfile(pl) {
    const id = typeof pl === 'string' ? pl : pl?.id;
    if (!id) return false;
    if (!Array.isArray(PR.excludedPlIds)) PR.excludedPlIds = [];
    const idx = PR.excludedPlIds.indexOf(id);
    const excluded = idx === -1;
    if (excluded) PR.excludedPlIds.push(id);
    else PR.excludedPlIds.splice(idx, 1);
    savePR();
    toast(excluded ? 'Excluded from your taste profile' : 'Included in your taste profile');
    return excluded;
  }

  function isPlaylistPinned(plId) {
    return Boolean(plId && Array.isArray(PR.pinnedPlIds) && PR.pinnedPlIds.includes(plId));
  }

  async function togglePinPlaylist(plId) {
    if (!plId) return false;
    if (!Array.isArray(PR.pinnedPlIds)) PR.pinnedPlIds = [];
    const idx = PR.pinnedPlIds.indexOf(plId);
    const nowPinned = idx === -1;
    if (nowPinned) PR.pinnedPlIds.unshift(plId);
    else PR.pinnedPlIds.splice(idx, 1);
    savePR();
    const pl = findPlaylist(plId);
    const uri = plId === 'liked'
      ? (AUTH.username ? `spotify:user:${AUTH.username}:collection` : 'spotify:collection')
      : (pl?.uri || '');
    if (uri && AUTH.isAnonymous !== true) {
      const op = nowPinned ? 'pinLibraryItem' : 'unpinLibraryItem';
      pathfinderQuery(op, GQL_OPS[op], { uris: [uri] }).catch(() => { });
    }
    renderLibIfVisible();
    toast(nowPinned ? 'Pinned to Your Library' : 'Unpinned from Your Library');
    return nowPinned;
  }

  function isPlaylistInProfile(pl) {
    const id = typeof pl === 'string' ? pl : pl?.id;
    return !(id && Array.isArray(PR.profileHiddenPlIds) && PR.profileHiddenPlIds.includes(id));
  }

  async function togglePlaylistProfileVisibility(pl) {
    const id = typeof pl === 'string' ? pl : pl?.id;
    if (!id) return true;
    if (!Array.isArray(PR.profileHiddenPlIds)) PR.profileHiddenPlIds = [];
    const idx = PR.profileHiddenPlIds.indexOf(id);
    const nowHidden = idx === -1;
    if (nowHidden) PR.profileHiddenPlIds.push(id);
    else PR.profileHiddenPlIds.splice(idx, 1);
    savePR();
    const plObj = typeof pl === 'object' ? pl : findPlaylist(id);
    if (plObj?.isSpotify && AUTH.isAnonymous !== true) {
      const plUri = plObj.uri || `spotify:playlist:${plObj.id}`;
      callSpotifyService('PlaylistAPI', nowHidden ? 'unpublishFromProfile' : 'publishToProfile', plUri).catch(() => { });
    }
    toast(nowHidden ? 'Removed from profile' : 'Added to profile');
    return !nowHidden;
  }

  async function togglePlaylistCollaborative(pl) {
    if (!pl || !pl.id) return { ok: false, url: '' };
    if (!Array.isArray(PR.collabPlIds)) PR.collabPlIds = [];
    const isCollab = Boolean(pl.collaborative || PR.collabPlIds.includes(pl.id));
    const nextCollab = !isCollab;
    pl.collaborative = nextCollab;
    PR.collabPlIds = PR.collabPlIds.filter((x) => x !== pl.id);
    if (nextCollab) PR.collabPlIds.push(pl.id);
    savePR();
    if (pl.isSpotify && AUTH.isAnonymous !== true) {
      const plUri = pl.uri || `spotify:playlist:${pl.id}`;
      try {
        await callSpotifyService('PlaylistPermissionsAPI', 'setBasePermission', plUri, nextCollab ? 'CONTRIBUTOR' : (pl.isPublic === false ? 'BLOCKED' : 'VIEWER')).catch(() => { });
        await pageFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(pl.id)}`, {
          method: 'PUT',
          headers: spHeaders(true),
          body: JSON.stringify({ collaborative: nextCollab, public: nextCollab ? false : (pl.isPublic !== false) }),
        }).catch(() => { });
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    const inviteUrl = pl.uri?.includes(':playlist:') ? `https://open.spotify.com/playlist/${pl.id}?pt=collab` : '';
    if (inviteUrl && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(inviteUrl).catch(() => { });
    }
    toast(nextCollab ? 'Collaboration enabled · Invite link copied' : 'Collaboration disabled');
    return { ok: true, collaborative: nextCollab, url: inviteUrl };
  }

  function getPlaylistFolders() {
    if (!Array.isArray(PR.plFolders)) PR.plFolders = [];
    if (!PR.plFolderMap || typeof PR.plFolderMap !== 'object') PR.plFolderMap = {};
    return PR.plFolders;
  }

  async function createPlaylistFolder(name) {
    const clean = String(name || '').trim() || `New Folder #${getPlaylistFolders().length + 1}`;
    let uri = '';
    if (AUTH.isAnonymous !== true) {
      try {
        const res = await callSpotifyService('RootlistAPI', 'createFolder', clean, { before: 'start' });
        uri = (typeof res === 'string' ? res : res?.uri) || '';
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    const folder = {
      id: uri ? (uri.split(':').pop() || `fld_${Date.now()}`) : `fld_${Date.now()}`,
      uri,
      name: clean,
      expanded: true,
    };
    getPlaylistFolders().unshift(folder);
    savePR();
    renderLibIfVisible();
    toast(`Created folder "${clean}"`);
    return folder;
  }

  function renamePlaylistFolder(folderId, newName) {
    const clean = String(newName || '').trim();
    if (!clean) return false;
    const f = getPlaylistFolders().find((x) => x.id === folderId);
    if (!f) return false;
    f.name = clean;
    savePR();
    if (f.uri && AUTH.isAnonymous !== true) {
      callSpotifyService('RootlistAPI', 'renameFolder', f.uri, clean).catch(() => { });
    }
    renderLibIfVisible();
    toast(`Renamed folder to "${clean}"`);
    return true;
  }

  function deletePlaylistFolder(folderId) {
    PR.plFolders = getPlaylistFolders().filter((x) => x.id !== folderId);
    if (PR.plFolderMap && typeof PR.plFolderMap === 'object') {
      for (const k of Object.keys(PR.plFolderMap)) {
        if (PR.plFolderMap[k] === folderId) delete PR.plFolderMap[k];
      }
    }
    savePR();
    renderLibIfVisible();
    toast('Folder removed');
  }

  async function movePlaylistToFolder(plId, folderId) {
    if (!plId) return false;
    if (!PR.plFolderMap || typeof PR.plFolderMap !== 'object') PR.plFolderMap = {};
    if (folderId) {
      PR.plFolderMap[plId] = folderId;
      const folder = getPlaylistFolders().find((x) => x.id === folderId);
      const pl = findPlaylist(plId);
      if (folder?.uri && pl?.uri && AUTH.isAnonymous !== true) {
        callSpotifyService('RootlistAPI', 'move', [{ uri: pl.uri }], { after: folder.uri }).catch(() => { });
      }
      toast(`Moved to "${folder?.name || 'folder'}"`);
    } else {
      delete PR.plFolderMap[plId];
      toast('Removed from folder');
    }
    savePR();
    renderLibIfVisible();
    return true;
  }

  async function deletePlaylistById(plOrId) {
    const pl = typeof plOrId === 'string' ? findPlaylist(plOrId) : plOrId;
    if (!pl || pl.id === 'liked' || pl.id === 'local_songs') return false;
    if (pl.isSpotify) {
      await deleteSpotifyPlaylistFromRootlist(pl.uri || `spotify:playlist:${pl.id}`);
      S.spPl = S.spPl.filter((p) => p.id !== pl.id);
    } else {
      S.localPl = S.localPl.filter((p) => p.id !== pl.id);
      saveLocalMeta();
    }
    if (Array.isArray(PR.pinnedPlIds)) PR.pinnedPlIds = PR.pinnedPlIds.filter((x) => x !== pl.id);
    if (PR.plFolderMap && PR.plFolderMap[pl.id]) delete PR.plFolderMap[pl.id];
    savePR();
    if (S.open === pl.id) S.open = null;
    renderAllViews();
    toast(`Deleted "${pl.name || 'playlist'}"`);
    return true;
  }

  async function fetchTrackCredits(tr) {
    const out = {
      title: tr?.title || 'Unknown Track',
      artist: tr?.artist || 'Spotify',
      album: tr?.album || 'Single',
      performers: tr?.artist ? String(tr.artist).split(',').map((s) => s.trim()).filter(Boolean) : [],
      writers: [],
      producers: [],
      sourceLabel: '',
      releaseDate: '',
    };
    if (!tr) return out;
    const uri = tr.uri || (tr.id && /^[A-Za-z0-9]{22}$/.test(tr.id) ? `spotify:track:${tr.id}` : '');
    const tid = uri.includes(':') ? uri.split(':').pop() : '';
    if (uri) {
      try {
        const gql = await pathfinderQuery(
          'queryTrackCreditsGroupedModal',
          GQL_OPS.queryTrackCreditsGroupedModal,
          { trackUri: uri }
        );
        const cr = gql?.data?.trackUnion?.credits || gql?.data?.track?.credits || gql?.data;
        if (cr) {
          const roleGroups = cr.roleCredits || cr.groups || [];
          for (const grp of roleGroups) {
            const roleTitle = String(grp?.roleTitle || grp?.name || '').toLowerCase();
            const names = (grp?.artists || grp?.contributors || []).map((a) => a?.name || a?.profile?.name).filter(Boolean);
            if (!names.length) continue;
            if (roleTitle.includes('perform')) out.performers = Array.from(new Set([...out.performers, ...names]));
            else if (roleTitle.includes('writ') || roleTitle.includes('compos') || roleTitle.includes('lyric')) out.writers = Array.from(new Set([...out.writers, ...names]));
            else if (roleTitle.includes('produc')) out.producers = Array.from(new Set([...out.producers, ...names]));
          }
          if (cr.sourceNames?.length) out.sourceLabel = cr.sourceNames.join(', ');
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    const token = await ensureToken();
    if (token && tid && /^[A-Za-z0-9]{22}$/.test(tid)) {
      try {
        const r = await pageFetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(tid)}`, { headers: spHeaders(false) });
        if (r.ok) {
          const td = await r.json();
          if (Array.isArray(td?.artists) && td.artists.length) {
            out.performers = td.artists.map((a) => a.name).filter(Boolean);
          }
          if (td?.album?.name) out.album = td.album.name;
          if (td?.album?.release_date) out.releaseDate = td.album.release_date;
          if (td?.album?.label && !out.sourceLabel) out.sourceLabel = td.album.label;
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    return out;
  }

  async function resolveTrackAlbumInfo(tr) {
    if (!tr) return null;
    const base = {
      id: tr.albumUri ? String(tr.albumUri).split(':').pop() : '',
      uri: tr.albumUri || '',
      name: tr.album || tr.title || 'Album',
      artist: tr.artist || 'Spotify',
      image: tr.cover || '',
    };
    if (base.uri) return base;
    const tid = tr.uri ? String(tr.uri).split(':').pop() : (tr.id || '');
    const token = await ensureToken();
    if (token && tid && /^[A-Za-z0-9]{22}$/.test(tid)) {
      try {
        const r = await pageFetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(tid)}`, { headers: spHeaders(false) });
        if (r.ok) {
          const td = await r.json();
          if (td?.album?.id) {
            tr.albumUri = td.album.uri || `spotify:album:${td.album.id}`;
            if (td.album.name) tr.album = td.album.name;
            return {
              id: td.album.id,
              uri: tr.albumUri,
              name: td.album.name || base.name,
              artist: (td.artists || []).map((a) => a.name).filter(Boolean).join(', ') || base.artist,
              image: pickBestImage(td.album.images) || base.image,
              releaseDate: td.album.release_date || '',
            };
          }
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    try {
      const cat = await searchSpotifyCatalog(`${tr.album || tr.title} ${String(tr.artist || '').split(',')[0]}`.trim());
      const hit = (cat?.albums || [])[0];
      if (hit) {
        if (hit.uri) tr.albumUri = hit.uri;
        return {
          id: hit.id || '',
          uri: hit.uri || '',
          name: hit.name || base.name,
          artist: hit.artist || base.artist,
          image: hit.image || base.image,
          releaseDate: hit.releaseDate || '',
        };
      }
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    return base;
  }

  async function fetchSongRadioTracks(tr) {
    if (!tr) return [];
    const results = [];
    const seen = new Set();
    const pushTrack = (x) => {
      if (!x || !x.id || seen.has(x.id) || isTrackExcludedFromTaste(x)) return;
      seen.add(x.id);
      results.push(x);
    };
    const tid = tr.uri ? String(tr.uri).split(':').pop() : (tr.id || '');
    const token = await ensureToken();
    if (token && tid && /^[A-Za-z0-9]{22}$/.test(tid)) {
      try {
        const r = await pageFetch(`https://api.spotify.com/v1/recommendations?seed_tracks=${encodeURIComponent(tid)}&limit=30`, {
          headers: spHeaders(false),
        });
        if (r.ok) {
          const d = await r.json();
          for (const raw of (d?.tracks || [])) {
            const nt = normalizeTrackData(raw);
            if (nt) pushTrack(nt);
          }
        }
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    if (results.length < 10) {
      const leadArtist = String(tr.artist || '').split(',')[0].trim();
      try {
        const cat = await searchSpotifyCatalog(`${tr.title} ${leadArtist} radio`.trim());
        const radioPl = (cat?.playlists || [])[0];
        if (radioPl) {
          const plTracks = await fetchExternalPlaylistTracks(radioPl);
          for (const pt of plTracks) pushTrack(pt);
        }
        for (const ct of (cat?.tracks || [])) pushTrack(ct);
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    if (results.length < 10 && tr.artist) {
      try {
        const artInfo = await fetchArtistDetails(tr);
        for (const at of (artInfo?.topTracks || [])) pushTrack(at);
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    }
    return results;
  }

  function uploadLocalSongsToPlaylist(targetPlId = '') {
    if (typeof pageWin.__mpPendingUploadPlId === 'function') {
      pageWin.__mpPendingUploadPlId(targetPlId || '');
    }
    const fInput = document.getElementById('mp-file');
    if (fInput) fInput.click();
  }

  function playFromQueueAt(idxInUpIds) {
    const qOrder = buildQueueOrderFromState();
    const upIds = qOrder.headId ? qOrder.all.slice(1) : [...qOrder.all];
    const safeIdx = Math.max(0, Math.min(Number(idxInUpIds) || 0, upIds.length - 1));
    const targetId = upIds[safeIdx];
    if (!targetId) return false;
    const curTrack = getCurrentTrack();
    if (curTrack?.id && curTrack.id !== targetId) pushPlayedHistory(curTrack.id);
    const remaining = upIds.slice(safeIdx + 1);
    const upCount = qOrder.up.length;
    if (safeIdx < upCount) {
      // Keep remaining upNext items after targetId, and keep tailContext in S.queue
      S.upNext = upIds.slice(safeIdx + 1, upCount);
      const tail = upIds.slice(upCount);
      S.queue = [targetId, ...tail];
    } else {
      // Played into main queue past upNext; discard songs above selected song
      S.upNext = [];
      S.queue = [targetId, ...remaining];
    }
    if ((S.shuffleMode || 'off') === 'off') S.origQueue = [...S.queue];
    S.qi = 0;
    S.spLiveNextIds = remaining;
    savePlaybackResumeState(true);
    playResolvedTrackById(targetId, {
      contextUri: S.activeContextUri || null,
      clearContext: !S.activeContextUri,
      oneOff: !S.activeContextUri,
    });
    refreshQueueViewsIfOpen();
    return true;
  }

  function reorderUpcomingQueue(fromIdx, toIdx) {
    const qOrder = buildQueueOrderFromState();
    const upIds = qOrder.headId ? qOrder.all.slice(1) : [...qOrder.all];
    if (fromIdx < 0 || fromIdx >= upIds.length || toIdx < 0 || toIdx >= upIds.length || fromIdx === toIdx) return false;
    let upCount = qOrder.up.length;
    const [moved] = upIds.splice(fromIdx, 1);
    upIds.splice(toIdx, 0, moved);
    if (fromIdx < upCount && toIdx >= upCount) upCount = Math.max(0, upCount - 1);
    else if (fromIdx >= upCount && toIdx < upCount) upCount = Math.min(upIds.length, upCount + 1);
    const newAll = qOrder.headId ? [qOrder.headId, ...upIds] : upIds;
    commitReorderedQueueList(newAll, upCount, qOrder.headId ? 1 : 0);
    S.spLiveNextIds = upIds.slice(upCount);
    refreshQueueViewsIfOpen();
    return true;
  }

  function promoteQueueItemToNow(idxInUpIds) {
    const qOrder = buildQueueOrderFromState();
    const upIds = qOrder.headId ? qOrder.all.slice(1) : [...qOrder.all];
    const safeIdx = Math.max(0, Math.min(Number(idxInUpIds) || 0, upIds.length - 1));
    const targetId = upIds[safeIdx];
    if (!targetId) return false;
    const prevHeadId = qOrder.headId || getCurrentTrack()?.id || '';
    const remaining = upIds.slice();
    remaining.splice(safeIdx, 1);
    let nextUpCount = safeIdx < qOrder.up.length ? Math.max(0, qOrder.up.length - 1) : qOrder.up.length;
    if (prevHeadId && prevHeadId !== targetId) {
      remaining.unshift(prevHeadId);
      nextUpCount = Math.min(remaining.length, nextUpCount + 1);
    }
    S.upNext = remaining.slice(0, nextUpCount);
    S.queue = [targetId, ...remaining.slice(nextUpCount)];
    if ((S.shuffleMode || 'off') === 'off') S.origQueue = [...S.queue];
    S.qi = 0;
    S.spLiveNextIds = remaining.slice(nextUpCount);
    savePlaybackResumeState(true);
    playResolvedTrackById(targetId, {
      contextUri: S.activeContextUri || null,
      clearContext: !S.activeContextUri,
      oneOff: !S.activeContextUri,
    });
    refreshQueueViewsIfOpen();
    return true;
  }

  function removeUpcomingQueueAt(idxInUpIds) {
    const qOrder = buildQueueOrderFromState();
    const upIds = qOrder.headId ? qOrder.all.slice(1) : [...qOrder.all];
    if (idxInUpIds < 0 || idxInUpIds >= upIds.length) return false;
    const upCount = qOrder.up.length;
    const removedId = upIds[idxInUpIds];
    upIds.splice(idxInUpIds, 1);
    const nextUpCount = idxInUpIds < upCount ? Math.max(0, upCount - 1) : upCount;
    const newAll = qOrder.headId ? [qOrder.headId, ...upIds] : upIds;
    commitReorderedQueueList(newAll, nextUpCount, qOrder.headId ? 1 : 0);
    if (Array.isArray(S.spLiveNextIds)) {
      S.spLiveNextIds = S.spLiveNextIds.filter((x) => x !== removedId);
    }
    refreshQueueViewsIfOpen();
    return true;
  }

  function clearUpcomingQueue() {
    const cur = getCurrentTrack();
    const curId = cur?.id || '';
    const curUri = canonicalSpotifyTrackUri(cur?.uri || curId);
    S.upNext = [];
    S.queue = curId ? [curId] : [];
    S.origQueue = curId ? [curId] : [];
    S.qi = curId ? 0 : -1;
    S.spLiveNextIds = [];
    if (curUri) S._clearedQueueTrackUri = curUri;
    try {
      const pApi = getMwebBridges().playerApi;
      if (pApi && typeof pApi.clearQueue === 'function') Promise.resolve(pApi.clearQueue()).catch(() => { });
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    callSpotifyService('PlayerAPI', 'clearQueue').catch(() => { });
    savePlaybackResumeState(true);
    const qPane = document.getElementById('q');
    if (qPane) makeQueueReorderList(qPane, { headClass: 'qh', force: true });
    if (SPN.queueOpen && typeof renderNormalQueue === 'function') renderNormalQueue({ force: true });
    toast('Up next cleared');
    return true;
  }

  if (IS_DESKTOP_EXT) {
    pageWin.__mpDesktopBridge = {
      S,
      PR,
      AUTH,
      STATS,
      BRAND_INFO,
      getBrandNameText,
      getBrandLogoKind,
      makeBrandLogoNode,
      applyAppBranding,
      getLY: () => LY,
      getActiveLyricIdx: () => activeLyricIdx,
      getActiveLyricOffset,
      el,
      clearEl,
      svgIc,
      fmt,
      hue,
      trackColors,
      toast,
      savePR,
      applyPreferences,
      openModal,
      closeModal,
      getCurrentTrack,
      getCurrentPosition,
      getCurrentDuration,
      isCurrentPaused,
      getTrack,
      upsertTrack,
      getAllPlaylists,
      findPlaylist,
      getLocalSongsPlaylist,
      getLikedTrackIds,
      buildQueueOrderFromState,
      playFromQueueAt,
      promoteQueueItemToNow,
      reorderUpcomingQueue,
      removeUpcomingQueueAt,
      clearUpcomingQueue,
      getFollowedArtistsEntries,
      fetchSpotifyUserProfile,
      openAccountOverviewPage,
      togglePlaylistInLibrary,
      fetchExternalPlaylistTracks,
      fetchUserProfile,
      uploadLocalSongsToPlaylist,
      buildArtistPageNode,
      togglePlayPause,
      step,
      doSeek,
      setVolumePct,
      cycleShuffleMode,
      setShuffleMode,
      setSleepTimer,
      getSleepTimerState: () => ({ minutes: S.sleep || 0, endOfTrack: Boolean(sleepEndOfTrack) }),
      ACT,
      startSpotifyPlayback,
      playIds,
      playOneOffTrack,
      addToUpNext,
      fetchSpotifyPlaylistTracks,
      loadSpotifyData,
      createSpotifyPlaylist,
      mutateSpotifyPlaylistTracks,
      updateSpotifyPlaylistDetails,
      addTrackToTargetPlaylist,
      addTracksToPlaylistBulk,
      removeTrackFromSpecificPlaylist,
      isTrackInPlaylist,
      ensurePlaylistIdsLoadedForDupCheck,
      showDuplicatePlaylistPopup,
      normalizeTrackIdForCompare,
      isTrackExcludedFromTaste,
      toggleTrackTasteProfile,
      isPlaylistExcludedFromTaste,
      togglePlaylistTasteProfile,
      isPlaylistPinned,
      togglePinPlaylist,
      isPlaylistInProfile,
      togglePlaylistProfileVisibility,
      togglePlaylistCollaborative,
      getPlaylistFolders,
      createPlaylistFolder,
      renamePlaylistFolder,
      deletePlaylistFolder,
      movePlaylistToFolder,
      deletePlaylistById,
      fetchTrackCredits,
      fetchSongRadioTracks,
      resolveTrackAlbumInfo,
      setSpotifyTrackLiked,
      toggleFollowArtist,
      fetchHomeShelvesData,
      searchSpotifyCatalog,
      fetchArtistDetails,
      fetchAlbumTracks,
      getArtistCache: (name) => artistInfoCache.get(normalizeArtistKey(name) || String(name || '').toLowerCase()) || null,
      renderLyricsTarget,
      ensureLyricsForCurrent,
      openLyricsChooserSheet,
      openLyricShareCardModal: shareLyricQuoteCard,
      openSettingsModal,
      buildSettingsAccordionUI,
      openEqualizerModal,
      openAudioFxModal,
      openListeningStatsModal,
      openSongInfoModal,
      openCreatePlaylistModal,
      openChordlyEditPlaylistModal,
      openAddSongsToPlaylistModal,
      openTrackOptionsModal,
      openPickPlaylistForTrack,
      openCatalogAlbumModal,
      openCatalogPlaylistModal,
      openAccountSwitcherModal,
      makeQueueReorderList,
      makePlaylistCollageEl,
      startSpotifyLoginFlow,
      callSpotifyService,
      hasNonFlatAudioDsp,
      getDesktopDspStatus,
      getSpotifyCanvasVideoInfo: getCanvasVideoInfoForCurrent,
      ensureNativeSpotifyCanvasLoaded: (opts = {}) => {
        try {
          if (PR.desktopUi === 'normal') return;
          const shell = document.getElementById('tw-shell');
          if (!shell || shell.dataset.hidden === '1') return;
          const probeOnly = Boolean(opts && opts.probeOnly);
          const hasDomCanvas = Array.from(document.querySelectorAll('video')).some((v) => {
            if (v.closest('#tw-shell, #tw-fs, #mp-root') || (v.dataset && v.dataset.mpLocal === '1')) return false;
            const s = String(v.currentSrc || v.src || '');
            return Boolean((s || (v.readyState >= 2 && v.videoWidth > 0)) && isCanvasVideoEl(v));
          });
          if (!probeOnly && PR.desktopCanvasVideo !== false && !hasDomCanvas && (Date.now() - (SP_MEDIA._npvLastAttemptTs || 0) > 1800) && (SP_MEDIA._npvRetryCount || 0) < 4) {
            const npvBtn = document.querySelector('[data-testid="control-button-npv"]');
            if (npvBtn && npvBtn.getAttribute('aria-pressed') === 'false') {
              SP_MEDIA._npvRetryCount = (SP_MEDIA._npvRetryCount || 0) + 1;
              SP_MEDIA._npvLastAttemptTs = Date.now();
              npvBtn.click();
            }
          }
          if (!GQL_OPS.canvas && !GQL_OPS.queryCanvas && !GQL_OPS.getCanvas) refreshGqlHashesFromPage();
          const cur = getCurrentTrack();
          const uri = String(cur?.uri || (cur?.id && !String(cur.id).startsWith('loc') ? `spotify:track:${cur.id}` : ''));
          if (uri && uri !== SP_MEDIA._lastCanvasGqlUri && (GQL_OPS.canvas || GQL_OPS.queryCanvas || GQL_OPS.getCanvas)) {
            SP_MEDIA._lastCanvasGqlUri = uri;
            const opName = GQL_OPS.canvas ? 'canvas' : (GQL_OPS.queryCanvas ? 'queryCanvas' : 'getCanvas');
            pathfinderQuery(opName, GQL_OPS[opName], { uri }).then((g) => {
              if (g) collectCanvasUrlsFromPayload(g, 0, uri);
              if (pageWin.__mpDesktopUi?.onUpdateUI) pageWin.__mpDesktopUi.onUpdateUI();
            }).catch(() => { });
          }
          const freeKey = String(cur?.uri || cur?.id || '') || (cur?.title ? `${cur.title}|${cur.artist || ''}` : '');
          const tid = uri.includes(':') ? uri.split(':').pop() : String(cur?.id || '');
          const hasSpotifyCanvas = Boolean(hasDomCanvas || (uri && SP_MEDIA.canvasUrls.get(uri)) || (tid && SP_MEDIA.canvasUrls.get(tid)));
          if (
            !hasSpotifyCanvas &&
            cur?.title &&
            freeKey &&
            !SP_MEDIA.freeVideoUrls.has(freeKey) &&
            !SP_MEDIA.freeVideoPending.has(freeKey) &&
            typeof pageWin.AndroidMedia?.fetchMusicVideoFromFreeSources === 'function'
          ) {
            SP_MEDIA.freeVideoPending.add(freeKey);
            pageWin.AndroidMedia.fetchMusicVideoFromFreeSources(cur.title, cur.artist || '').then((res) => {
              SP_MEDIA.freeVideoPending.delete(freeKey);
              const url = (res && res.ok && res.url) ? String(res.url) : '';
              SP_MEDIA.freeVideoUrls.set(freeKey, url);
              if (SP_MEDIA.freeVideoUrls.size > 80) SP_MEDIA.freeVideoUrls.delete(SP_MEDIA.freeVideoUrls.keys().next().value);
              if (pageWin.__mpDesktopUi?.onUpdateUI) pageWin.__mpDesktopUi.onUpdateUI();
            }).catch(() => {
              SP_MEDIA.freeVideoPending.delete(freeKey);
              SP_MEDIA.freeVideoUrls.set(freeKey, '');
              if (pageWin.__mpDesktopUi?.onUpdateUI) pageWin.__mpDesktopUi.onUpdateUI();
            });
          }
        } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      },
      SHUFFLE_LABELS,
    };
    try { pageWin.dispatchEvent(new Event('mp-desktop-bridge-ready')); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
  }

  async function init() {
    document.documentElement.dataset.mpExtNative = PR.extNative ? '1' : '0';
    if (IS_DESKTOP_EXT) document.documentElement.dataset.mpExtDesktop = '1';
    document.documentElement.dataset.mpAdblock = PR.adBlock === false ? '0' : '1';
    injectStyles();
    readInitialSessionState();
    hydrateSpotifyCache();
    restorePlaybackResumeState();
    mountRootUI();
    initMotionEngine();
    installNormalSpotifyFixes();
    if (PR.peekWeb && !PR.extNative) refreshNormalSpotifyOverlays();
    installAdBlocker();
    if (typeof startLocalConnectPullWatch === 'function') startLocalConnectPullWatch();
    if (!IS_DESKTOP_EXT && PR.autoCheckUpdates !== false) {
      setTimeout(() => {
        if (typeof checkForAppUpdate === 'function') checkForAppUpdate(false);
      }, 8000);
    }
    try {
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.notifyUiReady === 'function') {
        pageWin.AndroidMedia.notifyUiReady();
      }
      if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.consumePendingDeepLink === 'function') {
        const pendingLink = pageWin.AndroidMedia.consumePendingDeepLink();
        if (pendingLink) setTimeout(() => pageWin.__mpHandleDeepLink(pendingLink), 120);
      }
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    // Ensure input dialogs (Create Playlist, Search, Settings, AI Playlist) never hide behind touch keyboard.
    try {
      let baseInnerH = window.innerHeight || 0;
      const syncKbClass = (imeDp) => {
        if (IS_DESKTOP_EXT) {
          document.documentElement.classList.remove('kb-open');
          document.documentElement.style.setProperty('--ime-inset', '0px');
          return;
        }
        const dp = Math.max(0, Number(imeDp) || 0);
        const vv = window.visualViewport;
        const vvShrink = vv && baseInnerH > 320 ? Math.max(0, baseInnerH - vv.height) : 0;
        const activeInp = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
        const isOpen = dp > 40 || vvShrink > 110 || Boolean(activeInp && vvShrink > 60);
        document.documentElement.classList.toggle('kb-open', isOpen);
        document.documentElement.style.setProperty('--ime-inset', `${Math.max(dp, vvShrink)}px`);
      };
      pageWin.__mpOnImeChange = (imeDp) => {
        syncKbClass(imeDp);
        const active = document.activeElement;
        if (imeDp > 40 && active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) {
          setTimeout(() => { try { active.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); } }, 90);
        }
      };
      if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
        window.visualViewport.addEventListener('resize', () => {
          if (!document.documentElement.classList.contains('kb-open') && (window.innerHeight || 0) > baseInnerH) {
            baseInnerH = window.innerHeight || baseInnerH;
          }
          syncKbClass(0);
        });
      }
      let lastOrientLand = window.innerWidth >= 560 && window.innerWidth > window.innerHeight;
      const syncOrientationCanva = () => {
        const nextLand = (window.innerWidth >= 560 && window.innerWidth > window.innerHeight)
          || (typeof window.matchMedia === 'function' && window.matchMedia('(orientation: landscape) and (min-width: 560px)').matches);
        if (nextLand !== lastOrientLand) {
          lastOrientLand = nextLand;
          if (!IS_DESKTOP_EXT && typeof updateUI === 'function') updateUI();
        }
      };
      if (typeof window.matchMedia === 'function') {
        const landMq = window.matchMedia('(orientation: landscape) and (min-width: 560px)');
        if (typeof landMq.addEventListener === 'function') landMq.addEventListener('change', syncOrientationCanva);
        else if (typeof landMq.addListener === 'function') landMq.addListener(syncOrientationCanva);
      }
      window.addEventListener('resize', () => {
        clearTimeout(pageWin.__mpRotSyncTimer);
        pageWin.__mpRotSyncTimer = setTimeout(syncOrientationCanva, 60);
      });
      window.addEventListener('orientationchange', () => {
        setTimeout(syncOrientationCanva, 80);
        setTimeout(syncOrientationCanva, 260);
      });
      document.addEventListener('focusin', (e) => {
        const t = e.target;
        if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName) && t.closest('#mp-root, #spn-shell')) {
          setTimeout(() => { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); } }, 120);
          setTimeout(() => { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); } }, 320);
        }
      });
      document.addEventListener('focusout', () => {
        setTimeout(() => {
          if (!document.activeElement || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
            syncKbClass(0);
          }
        }, 120);
      });
    } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    try { applyEqAndFxSettings(); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    try { if (typeof applyExtraCustomPrefs === 'function') applyExtraCustomPrefs(); } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const saveOnExit = () => { savePlaybackResumeState(true); savePR(); };
      window.addEventListener('pagehide', saveOnExit);
      window.addEventListener('beforeunload', saveOnExit);
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') {
            document.documentElement.dataset.appHidden = '1';
            stopUiFrameLoop();
            if (typeof stopSongInfoPipelineTimer === 'function') stopSongInfoPipelineTimer();
            if (typeof stopLyricWordLoop === 'function') stopLyricWordLoop();
            savePlaybackResumeState(true);
            saveStats();
          } else if (document.visibilityState === 'visible') {
            delete document.documentElement.dataset.appHidden;
            syncNativeDisplayRefreshInfo();
            resumeAudioContextSafe();
            ensureUiFrameLoop();
            if (typeof ensureLyricWordLoop === 'function') ensureLyricWordLoop();
            pollSpotifyRuntime();
          }
        });
      }
      syncNativeDisplayRefreshInfo();
      applyPerfCssMetrics();
      ensureUiFrameLoop();
    }

    // Dismiss/remove Spotify cookie banner immediately & after hydration so it never blocks first launch
    ensureCookieBannerHiddenStyle();
    setTimeout(ensureCookieBannerHiddenStyle, 600);
    setTimeout(ensureCookieBannerHiddenStyle, 1800);

    // Option A cache-first boot: show cached Home immediately, connect API shortly after first paint,
    // then gently warm the first 4 playlists in the background.
    setTimeout(() => {
      loadSpotifyData();
    }, 1100);

    setTimeout(() => {
      Promise.resolve().then(async () => {
        try {
          if (typeof AUTH !== 'undefined' && AUTH.accessToken && Array.isArray(S.spPl) && S.spPl.length && typeof fetchSpotifyPlaylistTracks === 'function') {
            const firstFour = S.spPl.slice(0, 4).filter((p) => p && p.isSpotify && !p._tracksLoaded);
            for (const pl of firstFour) {
              if (document.documentElement.dataset.appHidden === '1') break;
              await fetchSpotifyPlaylistTracks(pl, { silent: true }).catch(() => null);
              await new Promise((r) => setTimeout(r, 650));
            }
          }
        } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      });
    }, 6200);

    setTimeout(async () => {
      try {
        rebuildArtistCountsFromTracks();
        saveStats(true);
      } catch (_mpErr) { mpLogWarn("12_runtime_and_init", _mpErr); }
      const savedLocal = typeof idbLoadAllTrackMeta === 'function'
        ? await idbLoadAllTrackMeta()
        : await idbLoadAllTracks();
      if (savedLocal.length) {
        for (const rec of savedLocal) {
          const src = rec.blob ? URL.createObjectURL(rec.blob) : '';
          const editMeta = (localMeta.trackEdits && localMeta.trackEdits[rec.id]) || null;
          const finTitle = editMeta?.title || rec.title;
          const finArtist = editMeta?.artist || rec.artist || 'Local file';
          const tKey = `${finTitle}|${finArtist}`;
          const cachedPick = lyrOverrides[tKey];
          upsertTrack({
            id: rec.id,
            uri: '',
            title: finTitle,
            artist: finArtist,
            cover: editMeta?.cover || '',
            dur: 0,
            source: 'local',
            src,
            lyrics: typeof cachedPick === 'string' ? cachedPick : (cachedPick?.text || ''),
          });
        }
        renderAllViews();
        updateUI();
      }
    }, 4500);

    window.addEventListener('offline', () => toast("You're offline — local songs stay playable"));
    window.addEventListener('online', () => {
      toast('Back online');
      loadSpotifyData(true);
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); togglePlayPause(); }
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    });

    const timerFn = typeof setInterval === 'function' ? setInterval : (pageWin.setInterval ? pageWin.setInterval.bind(pageWin) : null);
    if (timerFn) {
      timerFn(() => {
        pollSpotifyRuntime();
      }, 1000);
    }

    if (typeof MutationObserver === 'function' && document.documentElement) {
      const mo = new MutationObserver(() => {
        if (!document.getElementById('mp-player-style')) {
          stylesInjected = false;
          injectStyles();
        }
        if (!document.getElementById('mp-root') && document.body) {
          rootMounted = false;
          mountRootUI();
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: false });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
