  /* ================== LUCENT LOCK SCREEN (1:1 IMAGES 2 & 3 + CANVA + VINYL + PAUSE-SAFE) ================== */
  let _lockScreenOpen = false;
  let _lockScreenMode = 'art'; // 'art' | 'lyr'
  let _lockClockTimer = null;
  let _lockSyncTimer = null;
  let _lockLastTrackId = '';
  let _lockLastLyricSig = '';
  let _lockActiveIdx = -1;
  let _lockSeeking = false;
  let _lockSeekPendingRatio = null;
  let _lockCanvaKey = '';
  let _lockStreamRef = null;
  let _lockSwipeStartY = null;
  let _lockSwipeDeltaY = 0;
  let _lockLastColorUrl = '';
  let _lockKeepAwakeState = null;
  let _lockSrIdleTimer = null;
  let _lockKineticSig = '';
  let _lockRafId = 0;
  let _lockClockSig = '';

  function getLockTrackPos() {
    const rpEl = (typeof S !== 'undefined' && S.engine === 'spotify' && typeof SP_MEDIA !== 'undefined') ? SP_MEDIA.streamerPlayer?._player : null;
    if (rpEl && rpEl.readyState >= 2 && isFinite(rpEl.currentTime) && rpEl.currentTime > 0 && !rpEl.paused) {
      return rpEl.currentTime;
    }
    return getCurrentPosition() || 0;
  }

  function getLockEffLyricPos(t) {
    // getSmoothLyricPos() already applies PR.lyrOffsetSec; do NOT double-add offset!
    if (typeof getSmoothLyricPos === 'function') {
      return Math.max(0, getSmoothLyricPos());
    }
    const raw = getLockTrackPos();
    const off = typeof getActiveLyricOffset === 'function' ? getActiveLyricOffset(t) : (Number(PR.lyrOffsetSec || 0) || 0);
    return Math.max(0, raw + off);
  }

  function computeLockWordIndex(ln, parts, lines, idx, effPos) {
    if (!ln || !parts || !parts.length) return 0;
    const timedWords = Array.isArray(ln.words) ? ln.words : [];
    const validTimed = timedWords.filter((w) => w && (typeof w.t0 === 'number' || typeof w.t === 'number'));
    if (validTimed.length > 0) {
      let twIdx = 0;
      for (let i = 0; i < validTimed.length; i++) {
        const wt = typeof validTimed[i].t0 === 'number' ? validTimed[i].t0 : validTimed[i].t;
        if (effPos >= wt - 0.03) twIdx = i;
      }
      if (validTimed.length === parts.length) return twIdx;
      // Map proportionally when romanized/translated splits change word count
      return Math.min(parts.length - 1, Math.round((twIdx / Math.max(1, validTimed.length - 1)) * (parts.length - 1)));
    }
    const startT = typeof ln.t === 'number' ? ln.t : (typeof ln.time === 'number' ? ln.time : 0);
    const nextLn = lines && lines[idx + 1];
    const nextStart = (nextLn && typeof nextLn.t === 'number') ? nextLn.t : ((nextLn && typeof nextLn.time === 'number') ? nextLn.time : -1);
    const lineChars = String(ln.s || ln.text || '').length || 24;
    const estDur = Math.max(1.4, Math.min(7.5, lineChars * 0.11));
    // Respect actual next line start so slow singing never rushes ahead!
    const nextT = nextStart > startT ? nextStart : (startT + estDur);
    const endT = (typeof ln.endT === 'number' && ln.endT > startT) ? ln.endT : Math.max(startT + 0.6, nextT);
    if (effPos < startT - 0.03) return 0;
    const frac = Math.max(0, Math.min(0.999, (effPos - startT) / Math.max(0.35, endT - startT)));
    return Math.min(parts.length - 1, Math.floor(frac * parts.length));
  }

  function findLockLyricIndex(lines, effPos) {
    if (!lines || !lines.length) return -1;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      const tm = lines[i] && (typeof lines[i].t === 'number' ? lines[i].t : (typeof lines[i].time === 'number' ? lines[i].time : null));
      if (tm !== null && tm <= effPos) idx = i;
    }
    if (idx < 0 && lines.some((l) => l && typeof l.t === 'number')) idx = 0;
    return idx;
  }

  function isLockScreenOpen() {
    return _lockScreenOpen;
  }

  function makeLockSvg(name, size = 22) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const add = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach((k) => n.setAttribute(k, String(attrs[k])));
      svg.appendChild(n);
      return n;
    };
    switch (name) {
      case 'star':
        add('path', { d: 'M12 3.1l2.76 5.59 6.17.9-4.46 4.35 1.05 6.14L12 17.18 6.48 20.08l1.05-6.14L3.07 9.59l6.17-.9L12 3.1z' });
        break;
      case 'star-fill':
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.2');
        add('path', { d: 'M12 3.1l2.76 5.59 6.17.9-4.46 4.35 1.05 6.14L12 17.18 6.48 20.08l1.05-6.14L3.07 9.59l6.17-.9L12 3.1z' });
        break;
      case 'prev':
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('stroke', 'none');
        add('rect', { x: '5', y: '5.5', width: '2.4', height: '13', rx: '1.1' });
        add('path', { d: 'M18.2 5.9a.9.9 0 0 1 1.3.8v10.6a.9.9 0 0 1-1.45.7l-7.2-5.3a.9.9 0 0 1 0-1.4l7.35-5.4z' });
        break;
      case 'next':
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('stroke', 'none');
        add('rect', { x: '16.6', y: '5.5', width: '2.4', height: '13', rx: '1.1' });
        add('path', { d: 'M5.8 5.9a.9.9 0 0 0-1.3.8v10.6a.9.9 0 0 0 1.45.7l7.2-5.3a.9.9 0 0 0 0-1.4L5.8 5.9z' });
        break;
      case 'play':
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('stroke', 'none');
        add('path', { d: 'M7.5 4.8c0-1.08 1.18-1.74 2.11-1.18l10.2 6.2a1.38 1.38 0 0 1 0 2.36l-10.2 6.2c-.93.56-2.11-.1-2.11-1.18V4.8z' });
        break;
      case 'pause':
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('stroke', 'none');
        add('rect', { x: '6', y: '4.5', width: '4.5', height: '15', rx: '1.8' });
        add('rect', { x: '13.5', y: '4.5', width: '4.5', height: '15', rx: '1.8' });
        break;
      case 'quotes':
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('stroke', 'none');
        add('path', { d: 'M7.8 11.2c1.4 0 2.4 1 2.4 2.4 0 1.8-1.2 3.3-3 4.2l-.8-1.2c1-.5 1.6-1.2 1.7-2-.2.1-.5.2-.8.2-1.4 0-2.5-1.1-2.5-2.5 0-1.6 1.2-2.9 3-2.9v1.8zm7.8 0c1.4 0 2.4 1 2.4 2.4 0 1.8-1.2 3.3-3 4.2l-.8-1.2c1-.5 1.6-1.2 1.7-2-.2.1-.5.2-.8.2-1.4 0-2.5-1.1-2.5-2.5 0-1.6 1.2-2.9 3-2.9v1.8z' });
        break;
      case 'shuffle':
        add('path', { d: 'M3 7h3.2c1.4 0 2.7.7 3.5 1.8l4.6 6.4c.8 1.1 2.1 1.8 3.5 1.8H21' });
        add('path', { d: 'M18 4l3 3-3 3' });
        add('path', { d: 'M18 14l3 3-3 3' });
        add('path', { d: 'M3 17h3.2c1.4 0 2.7-.7 3.5-1.8l.9-1.2' });
        add('path', { d: 'M13.6 9.8l.7-1c.8-1.1 2.1-1.8 3.5-1.8H21' });
        break;
      case 'repeat':
        add('path', { d: 'M17 3l3 3-3 3' });
        add('path', { d: 'M4 11V9a3 3 0 0 1 3-3h13' });
        add('path', { d: 'M7 21l-3-3 3-3' });
        add('path', { d: 'M20 13v2a3 3 0 0 1-3 3H4' });
        break;
      case 'back':
        add('path', { d: 'M15 5l-7 7 7 7' });
        break;
      case 'canva':
        add('rect', { x: '3', y: '5', width: '18', height: '14', rx: '3.5' });
        add('path', { d: 'M10.2 9.4l5 2.6-5 2.6V9.4z', fill: 'currentColor', stroke: 'none' });
        break;
      case 'close':
        add('path', { d: 'M6 6l12 12M18 6L6 18' });
        break;
      default:
        add('circle', { cx: '12', cy: '12', r: '6' });
        break;
    }
    return svg;
  }

  function formatLockClock(dateObj) {
    const use24 = Boolean(PR.lockClock24h);
    let h = dateObj.getHours();
    const m = String(dateObj.getMinutes()).padStart(2, '0');
    if (!use24) h = h % 12 || 12;
    return `${use24 ? String(h).padStart(2, '0') : h}:${m}`;
  }

  function formatLockDateLong(dateObj) {
    try {
      return dateObj.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    } catch (_err) {
      return dateObj.toDateString();
    }
  }

  function getLockLyricLines() {
    if (typeof LY === 'undefined' || !LY) return [];
    if (Array.isArray(LY)) return LY;
    if (Array.isArray(LY.lines)) return LY.lines;
    return [];
  }

  function sampleLockAccentColor(artUrl, root) {
    if (!artUrl || !root || _lockLastColorUrl === artUrl) return;
    _lockLastColorUrl = artUrl;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const cv = document.createElement('canvas');
        cv.width = 12;
        cv.height = 12;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 12, 12);
        const data = ctx.getImageData(0, 0, 12, 12).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < data.length; i += 4) {
          const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
          if (lum < 22 || lum > 235) continue;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
        if (n > 0) {
          const rr = Math.round((r / n) * 0.48);
          const gg = Math.round((g / n) * 0.48);
          const bb = Math.round((b / n) * 0.48);
          root.style.setProperty('--lock-tint', `rgb(${rr}, ${gg}, ${bb})`);
          root.style.setProperty('--lock-pill', `rgba(${Math.min(255, rr + 34)}, ${Math.min(255, gg + 26)}, ${Math.min(255, bb + 26)}, 0.84)`);
        }
      } catch (_err) { /* ignore CORS */ }
    };
    img.src = artUrl;
  }

  function ensureLockScreenStyles() {
    if (document.getElementById('mp-lock-style')) return;
    const css = `
#mp-lock-screen{--lock-tint:#1b110d;--lock-pill:rgba(76,22,20,0.88);position:fixed;inset:0;z-index:2147483450;display:none;flex-direction:column;justify-content:space-between;background:#08080a;color:#fff;overflow:hidden;font-family:var(--lock-font,-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif);padding:calc(var(--safe-top,env(safe-area-inset-top,0px)) + 10px) 20px calc(var(--safe-bottom,env(safe-area-inset-bottom,0px)) + 16px);touch-action:none;user-select:none;transition:transform .24s cubic-bezier(.22,1,.36,1),opacity .24s ease}
#mp-lock-screen.open{display:flex;animation:mpLockFadeIn .26s cubic-bezier(.22,1,.36,1)}
#mp-lock-screen.dragging{transition:none}
@keyframes mpLockFadeIn{from{opacity:0;transform:scale(1.02)}to{opacity:1;transform:scale(1)}}
#mp-lock-bg,#mp-lock-bg-vid{position:absolute;inset:-10%;width:120%;height:120%;object-fit:cover;filter:blur(44px) saturate(1.28) brightness(.38);transform:scale(1.08);pointer-events:none;z-index:0}
#mp-lock-blend-art,#mp-lock-blend-vid{position:absolute;inset:0;width:100%;height:70%;object-fit:cover;object-position:center 18%;pointer-events:none;z-index:0;display:none;-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 54%,rgba(0,0,0,.62) 76%,transparent 100%);mask-image:linear-gradient(180deg,#000 0%,#000 54%,rgba(0,0,0,.62) 76%,transparent 100%)}
#mp-lock-bg-vid{display:none}
#mp-lock-screen[data-cover-style="blend"]:not(.has-canva) #mp-lock-blend-art{display:block}
#mp-lock-screen[data-cover-style="blend"].has-canva:not(.canva-ready) #mp-lock-blend-art{display:block}
#mp-lock-screen[data-cover-style="blend"].has-canva #mp-lock-blend-vid{display:block;opacity:0;transition:opacity .26s ease}
#mp-lock-screen[data-cover-style="blend"].has-canva.canva-ready #mp-lock-blend-vid{opacity:1}
#mp-lock-screen.has-canva #mp-lock-bg-vid{display:block}
#mp-lock-screen.has-canva #mp-lock-bg{opacity:.18}
#mp-lock-screen[data-mode="lyr"] #mp-lock-blend-art,
#mp-lock-screen[data-mode="lyr"] #mp-lock-blend-vid{opacity:.22;filter:blur(34px);height:100%;-webkit-mask-image:none;mask-image:none}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-blend-art,
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-blend-vid{display:block;opacity:1;filter:none;height:100%;object-fit:cover;object-position:center 18%;-webkit-mask-image:none;mask-image:none}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"].has-canva:not(.canva-ready) #mp-lock-blend-vid{opacity:0}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"].has-canva.canva-ready #mp-lock-blend-vid{opacity:1}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-bg-vid{display:none}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-vignette{background:linear-gradient(180deg,rgba(8,6,8,.28) 0%,rgba(8,6,8,.18) 34%,rgba(6,6,8,.56) 66%,rgba(4,4,6,.96) 90%,#040406 100%)}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-head,
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-lyr-meta,
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-lyr-wrap{display:none !important}
#mp-lock-kinetic{display:none;flex-direction:column;align-items:center;justify-content:flex-start;width:100%;height:100%;padding:0 10px 8px;text-align:center;position:relative;z-index:3}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-kinetic{display:flex}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-stage{overflow:visible}
#mp-lock-screen.aod-dim #mp-lock-vignette{background:linear-gradient(180deg,rgba(0,0,0,.64) 0%,rgba(0,0,0,.46) 45%,rgba(0,0,0,.86) 80%,#000 100%)}
#mp-lock-kin-date,#mp-lock-art-date{font-family:Georgia,"Times New Roman","Noto Serif",serif;font-size:17px;font-weight:700;letter-spacing:0.01em;color:rgba(255,255,255,.95);text-shadow:0 2px 12px rgba(0,0,0,.55);margin-top:6px}
#mp-lock-kin-clock,#mp-lock-art-clock{font-family:Georgia,"Times New Roman","Noto Serif",serif;font-size:calc(clamp(68px,21vw,100px) * var(--lock-clock-scale,1));line-height:.94;font-weight:400;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.06);-webkit-text-stroke:1.75px rgba(255,255,255,.88);paint-order:stroke fill;text-shadow:0 6px 26px rgba(0,0,0,.28);margin:4px 0 6px;transition:font-size .16s ease}
#mp-lock-art-clock-wrap{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;position:relative;z-index:3;padding-top:4px;pointer-events:none;flex:none;width:100%}
#mp-lock-screen[data-mode="lyr"] #mp-lock-art-clock-wrap{display:none}
#mp-lock-screen[data-cover-style="normal"] #mp-lock-stage{justify-content:flex-start;gap:12px}
#mp-lock-screen[data-cover-style="normal"] #mp-lock-art-wrap{flex:1;min-height:0;height:auto}
#mp-lock-screen[data-cover-style="normal"] #mp-lock-art{width:min(72vw,270px)}
#mp-lock-screen[data-clock-style="solid"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="solid"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="solid"]{font-family:var(--lock-font,-apple-system,BlinkMacSystemFont,"SF Pro Display","Inter",sans-serif);font-weight:800;letter-spacing:-0.04em;color:#fff;-webkit-text-stroke:0;text-shadow:0 8px 28px rgba(0,0,0,.46)}
#mp-lock-screen[data-clock-style="glass"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="glass"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="glass"]{font-family:var(--lock-font,-apple-system,BlinkMacSystemFont,"SF Pro Display","Inter",sans-serif);font-weight:700;letter-spacing:-0.03em;color:transparent;background:linear-gradient(180deg,rgba(255,255,255,.92) 0%,rgba(255,255,255,.46) 52%,rgba(255,255,255,.18) 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-stroke:1px rgba(255,255,255,.58);filter:drop-shadow(0 8px 20px rgba(0,0,0,.42));text-shadow:none}
#mp-lock-screen[data-clock-style="minimal"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="minimal"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="minimal"]{font-family:var(--lock-font,-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif);font-weight:200;letter-spacing:0.02em;color:rgba(255,255,255,.94);-webkit-text-stroke:0;text-shadow:0 4px 18px rgba(0,0,0,.38)}
#mp-lock-screen[data-clock-style="neon"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="neon"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="neon"]{font-family:Georgia,"Times New Roman","Noto Serif",serif;font-weight:600;letter-spacing:0.01em;color:#fff;-webkit-text-stroke:0;text-shadow:0 0 18px rgba(255,255,255,.72),0 0 38px rgba(170,210,255,.48),0 6px 22px rgba(0,0,0,.4)}
#mp-lock-screen[data-clock-style="editorial"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="editorial"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="editorial"]{font-family:Georgia,"Times New Roman","Palatino Linotype",serif;font-style:italic;font-weight:700;letter-spacing:-0.01em;color:#fff;-webkit-text-stroke:0;text-shadow:0 10px 30px rgba(0,0,0,.48)}
#mp-lock-screen[data-clock-style="chrome"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="chrome"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="chrome"]{font-family:var(--lock-font,-apple-system,BlinkMacSystemFont,"SF Pro Display","Inter",sans-serif);font-weight:900;letter-spacing:-0.04em;color:transparent;background:linear-gradient(180deg,#ffffff 0%,#d7dde8 32%,#6b7280 54%,#f8fafc 76%,#9ca3af 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-stroke:0.6px rgba(255,255,255,.55);filter:drop-shadow(0 8px 22px rgba(0,0,0,.5));text-shadow:none}
#mp-lock-screen[data-clock-style="pill"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="pill"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="pill"]{font-family:var(--lock-font,-apple-system,BlinkMacSystemFont,"SF Pro Display","Inter",sans-serif);font-weight:800;letter-spacing:-0.03em;color:#fff;-webkit-text-stroke:0;padding:8px 22px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 10px 28px rgba(0,0,0,.38);text-shadow:0 2px 10px rgba(0,0,0,.35)}
#mp-lock-screen[data-clock-style="stacked"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="stacked"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="stacked"]{font-family:-apple-system,BlinkMacSystemFont,"Arial Black","SF Pro Display",sans-serif;font-weight:900;letter-spacing:-0.06em;color:rgba(255,255,255,.96);-webkit-text-stroke:0;text-shadow:0 10px 30px rgba(0,0,0,.55),0 2px 0 rgba(255,255,255,.16)}
#mp-lock-screen[data-clock-style="retro"] #mp-lock-kin-clock,#mp-lock-screen[data-clock-style="retro"] #mp-lock-art-clock,.mp-clk-prev-num[data-clock-style="retro"]{font-family:"JetBrains Mono","SF Mono",ui-monospace,Menlo,Consolas,monospace;font-weight:700;letter-spacing:0.06em;color:#f5f5f5;-webkit-text-stroke:0;text-shadow:0 0 14px rgba(255,255,255,.32),0 6px 22px rgba(0,0,0,.48)}
.mp-clk-prev-num[data-clock-style="outline"]{font-family:Georgia,"Times New Roman","Noto Serif",serif;font-weight:400;letter-spacing:-0.02em;color:rgba(255,255,255,.06);-webkit-text-stroke:1.5px rgba(255,255,255,.9);paint-order:stroke fill;text-shadow:0 6px 20px rgba(0,0,0,.3)}
#mp-lock-kin-words{flex:1;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0px;min-height:0;padding:6px 0 12px;overflow:visible}
.mp-lock-kw{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Inter","Segoe UI",sans-serif;line-height:1.06;letter-spacing:-0.04em;color:#fff;white-space:nowrap;max-width:94vw;overflow:visible;text-shadow:0 10px 36px rgba(0,0,0,.48);transform-origin:center bottom;will-change:transform,opacity;min-height:1em}
.mp-lock-kw:empty{display:none}
.mp-lock-kw.k3{font-size:calc(clamp(19px,5.6vw,25px) * var(--lock-kw-scale,1));font-weight:700;opacity:.30;filter:blur(1.4px)}
.mp-lock-kw.k2{font-size:calc(clamp(28px,8vw,38px) * var(--lock-kw-scale,1));font-weight:700;opacity:.56;filter:blur(.6px)}
.mp-lock-kw.k1{font-size:calc(clamp(42px,11.8vw,56px) * var(--lock-kw-scale,1));font-weight:800;opacity:.84}
.mp-lock-kw.k0{font-size:calc(clamp(58px,17vw,80px) * var(--lock-kw-scale,1));font-weight:900;opacity:1;text-shadow:0 0 calc(28px * var(--lyr-glow-mult,0.55)) rgba(255,255,255,calc(0.92 * var(--lyr-glow-mult,0.55))),0 0 calc(54px * var(--lyr-glow-mult,0.55)) rgba(255,255,255,calc(0.55 * var(--lyr-glow-mult,0.55))),0 10px 36px rgba(0,0,0,.5)}
@media (orientation:landscape) and (min-width:640px){
  #mp-lock-screen{padding-left:max(32px,env(safe-area-inset-left,0px));padding-right:max(32px,env(safe-area-inset-right,0px));padding-top:max(8px,var(--safe-top,env(safe-area-inset-top,0px)));padding-bottom:max(10px,var(--safe-bottom,env(safe-area-inset-bottom,0px)))}
  #mp-lock-bottom{max-width:560px;width:100%;align-self:center;gap:8px;padding-top:2px}
  #mp-lock-lyr-wrap{max-width:640px;margin:0 auto}
  #mp-lock-art-clock-wrap{padding-top:6px;gap:2px;justify-content:center;flex:1;min-height:0}
  #mp-lock-art-date{font-size:12.5px;margin-top:4px;line-height:1.2}
  #mp-lock-art-clock{font-size:clamp(40px,calc(14.5vh * var(--lock-clock-scale,1)),76px) !important;line-height:.98;margin:2px 0 6px}
  #mp-lock-title{font-size:21px}
  #mp-lock-artist{font-size:14px}
  #mp-lock-pills{min-height:36px}
  #mp-lock-kin-clock{font-size:clamp(48px,12vh,82px)}
  .mp-lock-kw.k0{font-size:clamp(42px,10vh,68px)}
  .mp-lock-kw.k1{font-size:clamp(30px,7vh,46px)}
  .mp-lock-kw.k2{font-size:clamp(22px,5vh,32px)}
  .mp-lock-kw.k3{font-size:clamp(16px,3.6vh,22px)}
}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-bottom{gap:10px}
#mp-lock-screen[data-mode="lyr"][data-lyr-style="kinetic"] #mp-lock-seek-wrap{display:none}
#mp-lock-vignette{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,6,10,.34) 0%,rgba(6,6,10,.06) 24%,color-mix(in srgb,var(--lock-tint) 36%,transparent) 52%,color-mix(in srgb,var(--lock-tint) 90%,#050507) 72%,#050507 100%);pointer-events:none;z-index:1}
#mp-lock-topbar{position:relative;z-index:4;display:flex;align-items:center;justify-content:space-between;min-height:46px}
.mp-lock-icon-btn{width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(16,18,24,.34);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .14s ease,background .14s ease,opacity .14s ease;flex:none}
.mp-lock-icon-btn:active{transform:scale(.9);background:rgba(255,255,255,.22)}
.mp-lock-icon-btn.on{background:rgba(255,255,255,.92);color:#0a0b0f}
.mp-lock-icon-btn:disabled{opacity:.3;cursor:default}
#mp-lock-head{flex:1;min-width:0;text-align:center;padding:0 10px}
#mp-lock-kicker{font-size:12px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.4)}
#mp-lock-subhead{font-size:12px;font-weight:500;color:rgba(255,255,255,.72);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mp-lock-stage{position:relative;z-index:2;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
#mp-lock-art-wrap{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%}
#mp-lock-screen[data-mode="lyr"] #mp-lock-art-wrap{display:none}
#mp-lock-screen[data-cover-style="blend"] #mp-lock-stage{justify-content:flex-start}
#mp-lock-screen[data-cover-style="blend"] #mp-lock-art-wrap{display:none}
#mp-lock-art,#mp-lock-art-vid{width:min(80vw,310px);aspect-ratio:1/1;border-radius:22px;object-fit:cover;box-shadow:0 24px 60px rgba(0,0,0,.58);background:#15161b}
#mp-lock-art-vid{display:none}
#mp-lock-screen[data-cover-style="normal"].has-canva #mp-lock-art-vid{display:block;width:min(74vw,290px);aspect-ratio:9/14;max-height:100%}
#mp-lock-screen[data-cover-style="normal"].has-canva #mp-lock-art{display:none}
#mp-lock-lyr-meta{display:none;text-align:center;font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.78);margin:8px 0 4px}
#mp-lock-screen[data-mode="lyr"] #mp-lock-lyr-meta{display:block}
#mp-lock-lyr-wrap{display:none;width:100%;flex:1;min-height:0;overflow-y:auto;padding:18px 8px 34px;mask-image:linear-gradient(180deg,transparent 0%,#000 12%,#000 84%,transparent 100%);-webkit-mask-image:linear-gradient(180deg,transparent 0%,#000 12%,#000 84%,transparent 100%);scrollbar-width:none;touch-action:pan-y}
#mp-lock-lyr-wrap::-webkit-scrollbar{display:none}
#mp-lock-screen[data-mode="lyr"] #mp-lock-lyr-wrap{display:block}
.mp-lock-ln{padding:11px 4px;font-size:clamp(22px,6.4vw,29px);line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:rgba(255,255,255,.46);transition:color .22s ease,opacity .22s ease,filter .22s ease;cursor:pointer;overflow-wrap:break-word;filter:none}
.mp-lock-ln.active{color:rgba(255,255,255,.76);opacity:1;filter:none !important}
.mp-lock-ln.active .mp-lock-ln-w{color:rgba(255,255,255,.52);transition:color .12s ease}
.mp-lock-ln.active .mp-lock-ln-w.on{color:#fff;text-shadow:0 2px 18px rgba(255,255,255,.3)}
.mp-lock-ln.past{color:rgba(255,255,255,.32)}
#mp-lock-screen[data-lyr-blur="1"] .mp-lock-ln:not(.active){filter:blur(2.2px);opacity:.44}
.mp-lock-ln-sub{font-size:14px;font-weight:500;color:rgba(255,255,255,.62);margin-top:4px}
.mp-lock-ln-empty{text-align:center;color:rgba(255,255,255,.66);font-size:16px;font-weight:500;padding:56px 18px}
#mp-lock-bottom{position:relative;z-index:3;display:flex;flex-direction:column;gap:14px;padding-top:6px}
#mp-lock-meta{display:flex;align-items:center;justify-content:space-between;gap:12px}
#mp-lock-screen[data-mode="lyr"] #mp-lock-meta{display:none}
#mp-lock-meta-tx{min-width:0;flex:1}
#mp-lock-title{font-size:26px;font-weight:800;letter-spacing:-0.025em;line-height:1.12;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mp-lock-artist{font-size:16px;font-weight:500;color:rgba(255,255,255,.78);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mp-lock-meta-btns{display:flex;align-items:center;gap:10px;flex:none}
.mp-lock-round-ol{width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.26);background:rgba(255,255,255,.06);color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .14s ease,background .14s ease,border-color .14s ease}
.mp-lock-round-ol:active{transform:scale(.9)}
.mp-lock-round-ol.like-on{color:var(--ac,#fa2d48);border-color:rgba(250,45,72,.55)}
.mp-lock-round-ol.on{background:rgba(255,255,255,.92);color:#0b0c10}
#mp-lock-seek-wrap{position:relative;display:flex;flex-direction:column;gap:7px}
#mp-lock-seek-track{position:relative;height:22px;display:flex;align-items:center}
#mp-lock-seek-wave{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);height:20px;pointer-events:none;clip-path:inset(0 calc(100% - var(--pct,0%)) 0 0);opacity:.92}
#mp-lock-seek{--pct:0%;position:relative;z-index:2;width:100%;appearance:none;-webkit-appearance:none;height:5px;border-radius:999px;background:linear-gradient(90deg,rgba(255,232,232,.96) var(--pct),rgba(255,255,255,.22) var(--pct));outline:none;cursor:pointer;touch-action:none}
#mp-lock-seek::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#ffe7e7;box-shadow:0 2px 10px rgba(0,0,0,.48)}
#mp-lock-times{display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.82)}
#mp-lock-transport{display:flex;align-items:center;justify-content:center;gap:12px}
.mp-lock-circ{width:62px;height:62px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:color-mix(in srgb,var(--lock-tint) 70%,rgba(255,255,255,.08));color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .14s ease,background .14s ease;flex:none}
.mp-lock-circ:active{transform:scale(.92)}
#mp-lock-pp{width:68px;height:68px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:var(--lock-pill);color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,.38);transition:transform .14s ease,background .14s ease;flex:none;padding:0}
#mp-lock-pp:active{transform:scale(.92)}
#mp-lock-screen[data-mode="lyr"] .mp-lock-circ{width:54px;height:54px}
#mp-lock-screen[data-mode="lyr"] #mp-lock-pp{width:60px;height:60px}
#mp-lock-pills{display:flex;align-items:center;justify-content:center;gap:14px;transition:opacity .32s ease,transform .32s ease,max-height .32s ease;max-height:56px;overflow:hidden}
#mp-lock-pills.sr-hidden{opacity:0;transform:translateY(10px);max-height:0;pointer-events:none;margin-top:-10px}
#mp-lock-screen[data-mode="lyr"] #mp-lock-pills{display:none}
.mp-lock-pill{height:44px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:rgba(255,255,255,.88);display:inline-flex;align-items:center;justify-content:center;gap:7px;font-size:13px;font-weight:700;cursor:pointer;padding:0 26px;flex:1;max-width:150px;transition:transform .14s ease,background .14s ease,color .14s ease}
.mp-lock-pill:active{transform:scale(.94)}
.mp-lock-pill.on{border-color:rgba(255,255,255,.45);background:rgba(255,255,255,.14);color:#fff}
`;
    const styleEl = document.createElement('style');
    styleEl.id = 'mp-lock-style';
    styleEl.textContent = css;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function makeLockVid(id) {
    const v = el('video', { id, muted: '', loop: '', playsinline: '', autoplay: '', preload: 'auto', 'aria-hidden': 'true' });
    v.muted = true;
    v.playsInline = true;
    v.loop = true;
    v.autoplay = true;
    v.setAttribute('webkit-playsinline', '');
    return v;
  }

  function makeWaveRidgeSvg() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 260 22');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.style.width = '100%';
    svg.style.height = '100%';
    const p1 = document.createElementNS(NS, 'path');
    p1.setAttribute('d', 'M0 16 C28 16 42 4 64 11 C86 18 110 2 132 11 C154 20 176 4 198 11 C220 18 238 14 260 14');
    p1.setAttribute('fill', 'none');
    p1.setAttribute('stroke', 'rgba(255,220,220,0.85)');
    p1.setAttribute('stroke-width', '1.6');
    const p2 = document.createElementNS(NS, 'path');
    p2.setAttribute('d', 'M0 16 C32 6 58 20 88 9 C118 -1 142 20 172 10 C202 2 228 17 260 14');
    p2.setAttribute('fill', 'none');
    p2.setAttribute('stroke', 'rgba(255,200,200,0.45)');
    p2.setAttribute('stroke-width', '1.2');
    svg.appendChild(p1);
    svg.appendChild(p2);
    return svg;
  }

  function ensureLockScreenDom() {
    ensureLockScreenStyles();
    let root = document.getElementById('mp-lock-screen');
    if (root) return root;

    const bg = el('img', { id: 'mp-lock-bg', alt: '' });
    const bgVid = makeLockVid('mp-lock-bg-vid');
    const blendArt = el('img', { id: 'mp-lock-blend-art', alt: '' });
    const blendVid = makeLockVid('mp-lock-blend-vid');
    const vignette = el('div', { id: 'mp-lock-vignette' });

    const leftBtn = el('button', { id: 'mp-lock-left-btn', type: 'button', className: 'mp-lock-icon-btn', 'aria-label': 'Exit Lock Screen' }, [makeLockSvg('close', 19)]);
    const kicker = el('div', { id: 'mp-lock-kicker', text: 'NOW PLAYING' });
    const subhead = el('div', { id: 'mp-lock-subhead', text: formatLockClock(new Date()) });
    const head = el('div', { id: 'mp-lock-head' }, [kicker, subhead]);
    const canvaBtn = el('button', { id: 'mp-lock-canva-top', type: 'button', className: 'mp-lock-icon-btn', 'aria-label': 'Toggle Canvas video' }, [makeLockSvg('canva', 18)]);
    const topbar = el('div', { id: 'mp-lock-topbar' }, [leftBtn, head, canvaBtn]);

    const nowInit = new Date();
    const artDate = el('div', { id: 'mp-lock-art-date', text: formatLockDateLong(nowInit) });
    const artClock = el('div', { id: 'mp-lock-art-clock', text: formatLockClock(nowInit) });
    const artClockWrap = el('div', { id: 'mp-lock-art-clock-wrap' }, [artDate, artClock]);

    const artImg = el('img', { id: 'mp-lock-art', alt: 'Album art' });
    const artVid = makeLockVid('mp-lock-art-vid');
    const artWrap = el('div', { id: 'mp-lock-art-wrap' }, [artImg, artVid]);

    const lyrMeta = el('div', { id: 'mp-lock-lyr-meta', text: 'SYNCED LYRICS' });
    const lyrWrap = el('div', { id: 'mp-lock-lyr-wrap' });
    const kinDate = el('div', { id: 'mp-lock-kin-date', text: formatLockDateLong(nowInit) });
    const kinClock = el('div', { id: 'mp-lock-kin-clock', text: formatLockClock(nowInit) });
    const kinWords = el('div', { id: 'mp-lock-kin-words' });
    const kinBox = el('div', { id: 'mp-lock-kinetic' }, [kinDate, kinClock, kinWords]);
    const stage = el('div', { id: 'mp-lock-stage' }, [artClockWrap, artWrap, lyrMeta, lyrWrap, kinBox]);

    const titleEl = el('div', { id: 'mp-lock-title', text: 'Not playing' });
    const artistEl = el('div', { id: 'mp-lock-artist', text: 'Lucent' });
    const metaTx = el('div', { id: 'mp-lock-meta-tx' }, [titleEl, artistEl]);
    const likeBtn = el('button', { id: 'mp-lock-like', type: 'button', className: 'mp-lock-round-ol', 'aria-label': 'Favorite' }, [makeLockSvg('star', 21)]);
    const lyrBtn = el('button', { id: 'mp-lock-lyr-btn', type: 'button', className: 'mp-lock-round-ol', 'aria-label': 'Lyrics' }, [makeLockSvg('quotes', 21)]);
    const meta = el('div', { id: 'mp-lock-meta' }, [metaTx, el('div', { id: 'mp-lock-meta-btns' }, [likeBtn, lyrBtn])]);

    const waveBox = el('div', { id: 'mp-lock-seek-wave' }, [makeWaveRidgeSvg()]);
    const seek = el('input', { id: 'mp-lock-seek', type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Seek' });
    const tCur = el('span', { id: 'mp-lock-cur', text: '0:00' });
    const tRem = el('span', { id: 'mp-lock-rem', text: '-0:00' });
    const seekWrap = el('div', { id: 'mp-lock-seek-wrap' }, [
      el('div', { id: 'mp-lock-seek-track' }, [waveBox, seek]),
      el('div', { id: 'mp-lock-times' }, [tCur, tRem]),
    ]);

    const prevBtn = el('button', { id: 'mp-lock-prev', type: 'button', className: 'mp-lock-circ', 'aria-label': 'Previous' }, [makeLockSvg('prev', 23)]);
    const ppIconWrap = el('span', { id: 'mp-lock-pp-ico', style: 'display:inline-flex' }, [makeLockSvg('play', 25)]);
    const ppBtn = el('button', { id: 'mp-lock-pp', type: 'button', 'aria-label': 'Play or Pause' }, [ppIconWrap]);
    const nextBtn = el('button', { id: 'mp-lock-next', type: 'button', className: 'mp-lock-circ', 'aria-label': 'Next' }, [makeLockSvg('next', 23)]);
    const transport = el('div', { id: 'mp-lock-transport' }, [prevBtn, ppBtn, nextBtn]);

    const shufBtn = el('button', { id: 'mp-lock-shuf', type: 'button', className: 'mp-lock-pill', 'aria-label': 'Shuffle' }, [makeLockSvg('shuffle', 18)]);
    const repBtn = el('button', { id: 'mp-lock-rep', type: 'button', className: 'mp-lock-pill', 'aria-label': 'Repeat' }, [makeLockSvg('repeat', 18)]);
    const pills = el('div', { id: 'mp-lock-pills' }, [shufBtn, repBtn]);

    const bottom = el('div', { id: 'mp-lock-bottom' }, [meta, seekWrap, transport, pills]);

    root = el('div', {
      id: 'mp-lock-screen',
      'data-mode': 'art',
      'data-cover-style': 'blend',
      role: 'dialog',
      'aria-label': 'Lucent Lock Screen',
    }, [bg, bgVid, blendArt, blendVid, vignette, topbar, stage, bottom]);

    root.addEventListener('pointerdown', () => resetLockSrIdle(), { passive: true });
    // Swipe-down gesture to unlock/exit
    root.addEventListener('touchstart', (e) => {
      if (e.target && e.target.closest && e.target.closest('#mp-lock-seek, #mp-lock-lyr-wrap, button')) {
        _lockSwipeStartY = null;
        return;
      }
      _lockSwipeStartY = e.touches[0].clientY;
      _lockSwipeDeltaY = 0;
      root.classList.add('dragging');
    }, { passive: true });
    root.addEventListener('touchmove', (e) => {
      if (_lockSwipeStartY === null) return;
      const dy = e.touches[0].clientY - _lockSwipeStartY;
      _lockSwipeDeltaY = Math.max(0, dy);
      if (_lockSwipeDeltaY > 0) {
        root.style.transform = `translate3d(0, ${Math.min(220, _lockSwipeDeltaY * 0.72)}px, 0)`;
        root.style.opacity = String(Math.max(0.45, 1 - _lockSwipeDeltaY / 420));
      }
    }, { passive: true });
    const endSwipe = () => {
      if (_lockSwipeStartY === null) return;
      const dy = _lockSwipeDeltaY;
      _lockSwipeStartY = null;
      _lockSwipeDeltaY = 0;
      root.classList.remove('dragging');
      root.style.transform = '';
      root.style.opacity = '';
      if (dy > 110) {
        haptic('light');
        requestCloseLockScreen();
      }
    };
    root.addEventListener('touchend', endSwipe, { passive: true });
    root.addEventListener('touchcancel', endSwipe, { passive: true });

    const setLockMode = (mode) => {
      _lockScreenMode = mode;
      root.dataset.mode = mode;
      lyrBtn.classList.toggle('on', mode === 'lyr');
      clearEl(leftBtn);
      leftBtn.appendChild(makeLockSvg(mode === 'lyr' ? 'back' : 'close', 19));
      leftBtn.setAttribute('aria-label', mode === 'lyr' ? 'Back to player' : 'Exit Lock Screen');
      syncLockScreenUi(true);
      if (mode === 'lyr' && !document.hidden) {
        if (!_lockRafId) _lockRafId = requestAnimationFrame(tickLockRaf);
      } else {
        stopLockRaf();
      }
    };

    leftBtn.addEventListener('click', () => {
      haptic('light');
      if (_lockScreenMode === 'lyr') setLockMode('art');
      else requestCloseLockScreen();
    });
    lyrBtn.addEventListener('click', () => {
      haptic('light');
      if (_lockScreenMode === 'lyr') setLockMode('art');
      else {
        if (typeof ensureLyricsForCurrent === 'function') ensureLyricsForCurrent();
        setLockMode('lyr');
      }
    });
    canvaBtn.addEventListener('click', () => {
      if (canvaBtn.disabled) return;
      haptic('light');
      PR.lockCanvaEnabled = PR.lockCanvaEnabled === false ? true : false;
      savePR();
      syncLockScreenCanva(getCurrentTrack(), isCurrentPaused());
    });
    likeBtn.addEventListener('click', () => {
      haptic('light');
      const cur = getCurrentTrack();
      if (cur && cur.id && typeof ACT !== 'undefined' && ACT.toggle_like_id) {
        ACT.toggle_like_id({ id: cur.id });
        syncLockScreenUi(false);
      }
    });
    prevBtn.addEventListener('click', () => { haptic('light'); step(-1); });
    ppBtn.addEventListener('click', () => { haptic('light'); togglePlayPause(); syncLockScreenUi(false); });
    nextBtn.addEventListener('click', () => { haptic('light'); step(1); });
    shufBtn.addEventListener('click', () => {
      haptic('light');
      if (typeof toggleShuffle === 'function') toggleShuffle();
      syncLockScreenUi(false);
    });
    repBtn.addEventListener('click', () => {
      haptic('light');
      if (typeof cycleRepeat === 'function') cycleRepeat();
      syncLockScreenUi(false);
    });

    const commitLockSeek = () => {
      if (_lockSeekPendingRatio === null && !_lockSeeking) return;
      const dur = getCurrentDuration() || 0;
      const ratio = _lockSeekPendingRatio !== null
        ? _lockSeekPendingRatio
        : Math.max(0, Math.min(1, Number(seek.value || 0) / 1000));
      const hadMove = _lockSeekPendingRatio !== null;
      _lockSeekPendingRatio = null;
      _lockSeeking = false;
      if (hadMove && dur > 0) doSeek(ratio * dur);
    };
    seek.addEventListener('pointerdown', (e) => {
      _lockSeeking = true;
      _lockSeekPendingRatio = null;
      try { if (e && e.pointerId != null && seek.setPointerCapture) seek.setPointerCapture(e.pointerId); } catch (_) {}
    });
    seek.addEventListener('touchstart', () => { _lockSeeking = true; _lockSeekPendingRatio = null; }, { passive: true });
    seek.addEventListener('input', () => {
      const dur = getCurrentDuration() || 0;
      const ratio = Math.max(0, Math.min(1, Number(seek.value || 0) / 1000));
      _lockSeeking = true;
      _lockSeekPendingRatio = ratio;
      const pct = `${(ratio * 100).toFixed(2)}%`;
      seek.style.setProperty('--pct', pct);
      waveBox.style.setProperty('--pct', pct);
      tCur.textContent = fmt(ratio * dur);
      tRem.textContent = `-${fmt(Math.max(0, dur - ratio * dur))}`;
    });
    seek.addEventListener('change', commitLockSeek);
    seek.addEventListener('pointerup', commitLockSeek);
    seek.addEventListener('touchend', commitLockSeek, { passive: true });
    seek.addEventListener('pointercancel', commitLockSeek);

    // Prevent GPU thrashing / phone freezes when screen goes off while paused
    document.addEventListener('visibilitychange', () => {
      if (!_lockScreenOpen) return;
      if (document.hidden) {
        clearInterval(_lockSyncTimer);
        clearInterval(_lockClockTimer);
        stopLockRaf();
        _lockSyncTimer = null;
        _lockClockTimer = null;
        ['mp-lock-bg-vid', 'mp-lock-blend-vid', 'mp-lock-art-vid'].forEach((id) => {
          const v = document.getElementById(id);
          if (v) { try { v.pause(); } catch (_) {} }
        });
      } else {
        syncLockScreenUi(true);
        startLockTimers();
      }
    });
    window.addEventListener('focus', () => {
      if (_lockScreenOpen && !document.hidden && !_lockSyncTimer) {
        syncLockScreenUi(true);
        startLockTimers();
      }
    });
    window.addEventListener('pageshow', () => {
      if (_lockScreenOpen && !document.hidden && !_lockSyncTimer) {
        syncLockScreenUi(true);
        startLockTimers();
      }
    });

    document.body.appendChild(root);
    return root;
  }

  function resetLockSrIdle() {
    const pills = document.getElementById('mp-lock-pills');
    if (!pills) return;
    pills.classList.remove('sr-hidden');
    clearTimeout(_lockSrIdleTimer);
    if (PR.lockAutoHideSR === false) return;
    _lockSrIdleTimer = setTimeout(() => {
      if (_lockScreenOpen && PR.lockAutoHideSR !== false) {
        const p = document.getElementById('mp-lock-pills');
        if (p) p.classList.add('sr-hidden');
      }
    }, 3500);
  }

  function stopLockRaf() {
    if (_lockRafId) {
      try { cancelAnimationFrame(_lockRafId); } catch (_) {}
      _lockRafId = 0;
    }
  }

  function tickLockRaf() {
    _lockRafId = 0;
    if (!_lockScreenOpen || document.hidden || _lockScreenMode !== 'lyr') return;
    if (PR.lockLyricsStyle !== 'classic') syncLockScreenKineticWords();
    else syncLockScreenLyricsPosition();
    _lockRafId = requestAnimationFrame(tickLockRaf);
  }

  function startLockTimers() {
    clearInterval(_lockClockTimer);
    clearInterval(_lockSyncTimer);
    stopLockRaf();
    _lockClockTimer = setInterval(() => { if (!document.hidden) syncLockScreenUi(false); }, 15000);
    _lockSyncTimer = setInterval(() => {
      if (document.hidden) return;
      syncLockScreenUi(false);
    }, 180);
    if (_lockScreenMode === 'lyr' && !document.hidden) {
      _lockRafId = requestAnimationFrame(tickLockRaf);
    }
  }

  function applyLockVidSource(vid, url, stream) {
    if (!vid) return;
    if (stream) {
      if (vid.srcObject !== stream) {
        vid.removeAttribute('src');
        vid.srcObject = stream;
      }
    } else if (url) {
      if (vid.srcObject) vid.srcObject = null;
      if (vid.getAttribute('src') !== url) {
        vid.src = url;
        try { vid.load(); } catch (_) {}
      }
    }
  }

  function ensureLockScreenVideos() {
    const root = document.getElementById('mp-lock-screen');
    if (!root) return;
    const bgImg = document.getElementById('mp-lock-bg');
    const blendArt = document.getElementById('mp-lock-blend-art');
    const artWrap = document.getElementById('mp-lock-art-wrap');
    if (!document.getElementById('mp-lock-bg-vid') && bgImg && bgImg.parentNode) {
      bgImg.parentNode.insertBefore(makeLockVid('mp-lock-bg-vid'), bgImg.nextSibling);
    }
    if (!document.getElementById('mp-lock-blend-vid') && blendArt && blendArt.parentNode) {
      blendArt.parentNode.insertBefore(makeLockVid('mp-lock-blend-vid'), blendArt.nextSibling);
    }
    if (!document.getElementById('mp-lock-art-vid') && artWrap) {
      artWrap.appendChild(makeLockVid('mp-lock-art-vid'));
    }
  }

  function stopLockScreenVideos(removeNodes = false) {
    _lockCanvaKey = '';
    const root = document.getElementById('mp-lock-screen');
    if (root) root.classList.remove('canva-ready');
    if (_lockStreamRef) {
      try { _lockStreamRef.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
      _lockStreamRef = null;
    }
    ['mp-lock-bg-vid', 'mp-lock-blend-vid', 'mp-lock-art-vid'].forEach((id) => {
      const v = document.getElementById(id);
      if (v) {
        try { v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); } catch (_) {}
        if (removeNodes) {
          try { v.remove(); } catch (_) {}
        }
      }
    });
  }

  function syncLockScreenCanva(t, paused) {
    if (_lockScreenOpen && !document.hidden) ensureLockScreenVideos();
    const root = document.getElementById('mp-lock-screen');
    const bgVid = document.getElementById('mp-lock-bg-vid');
    const blendVid = document.getElementById('mp-lock-blend-vid');
    const artVid = document.getElementById('mp-lock-art-vid');
    const canvaBtn = document.getElementById('mp-lock-canva-top');
    if (!root || !bgVid || !blendVid || !artVid) return;
    if (!_lockScreenOpen || document.hidden) {
      if (_lockCanvaKey) stopLockScreenVideos();
      return;
    }

    let info = null;
    try {
      if (typeof getCanvasVideoInfoForCurrent === 'function') {
        info = getCanvasVideoInfoForCurrent({ ignoreToggle: true });
      }
    } catch (err) {
      mpLogWarn('lock_canva_info', err);
    }
    const directUrl = (info && info.directUrl) ? String(info.directUrl) : '';
    const srcUrl = directUrl || (info && info.src && /^https?:/i.test(info.src) ? String(info.src) : '');
    const srcEl = (info && info.el) ? info.el : null;
    const hasCanva = Boolean(srcUrl || (srcEl && srcEl.readyState >= 2 && srcEl.videoWidth > 0));
    const enabled = PR.lockCanvaEnabled !== false;
    const showVideo = hasCanva && enabled;

    if (canvaBtn) {
      canvaBtn.disabled = !hasCanva;
      canvaBtn.classList.toggle('on', showVideo);
    }
    root.classList.toggle('has-canva', showVideo);

    if (!showVideo) {
      if (_lockCanvaKey) stopLockScreenVideos();
      return;
    }

    // Only allocate the single visible video decoder for the active layout (cuts Graphics RAM ~66%)
    const coverStyle = root.dataset.coverStyle === 'normal' ? 'normal' : 'blend';
    const isLyrClassic = _lockScreenMode === 'lyr' && root.dataset.lyrStyle === 'classic';
    const primaryVid = isLyrClassic ? bgVid : (coverStyle === 'normal' && _lockScreenMode !== 'lyr' ? artVid : blendVid);
    const nextKey = `${primaryVid.id}|${srcUrl ? `url:${srcUrl}` : `el:${srcEl.currentSrc || (t && t.id) || ''}`}`;
    if (_lockCanvaKey !== nextKey) {
      // Keep <video> elements mounted in DOM (removeNodes=false) so listeners & playback attach to the live node!
      stopLockScreenVideos(false);
      _lockCanvaKey = nextKey;
      const markReady = () => root.classList.add('canva-ready');
      primaryVid.addEventListener('loadeddata', markReady, { once: true });
      primaryVid.addEventListener('canplay', markReady, { once: true });
      primaryVid.addEventListener('playing', markReady, { once: true });
      if (srcUrl) {
        applyLockVidSource(primaryVid, srcUrl, null);
      } else if (srcEl) {
        try {
          const fn = srcEl.captureStream || srcEl.mozCaptureStream;
          if (typeof fn === 'function') {
            _lockStreamRef = fn.call(srcEl);
            applyLockVidSource(primaryVid, '', _lockStreamRef);
          }
        } catch (err) {
          mpLogWarn('lock_canva_stream', err);
        }
      }
      if (!paused && !document.hidden) {
        try { primaryVid.play().catch(() => {}); } catch (_) {}
      }
    }
    if (primaryVid.readyState >= 2 && primaryVid.videoWidth > 0) root.classList.add('canva-ready');

    [bgVid, blendVid, artVid].forEach((v) => {
      if (v !== primaryVid || paused || document.hidden) {
        try { v.pause(); } catch (_) {}
      } else {
        try { if (v.paused) v.play().catch(() => {}); } catch (_) {}
      }
    });
  }

  function renderLockScreenLyrics(force = false) {
    const wrap = document.getElementById('mp-lock-lyr-wrap');
    if (!wrap) return;
    const t = getCurrentTrack();
    const lines = getLockLyricLines();
    const curId = (t && (t.uri || t.id)) || '';
    const tKey = (typeof lyricsTrackKey === 'function') ? lyricsTrackKey(t) : curId;
    const doRom = Boolean(PR.lyrRomanize);
    const doTrans = Boolean(PR.lyrTranslate && !doRom);
    let subPack = null;
    try {
      if ((doRom || doTrans) && typeof getCachedLyricSubLines === 'function') {
        subPack = getCachedLyricSubLines(tKey, lines);
      }
    } catch (err) {
      mpLogWarn('lock_lyr_sub', err);
    }
    const romCount = subPack && subPack.mode === 'romanize' && Array.isArray(subPack.lines) ? subPack.lines.length : 0;
    const trCount = subPack && subPack.mode === 'translate' && Array.isArray(subPack.lines) ? subPack.lines.length : 0;
    const sig = `${curId}|${lines.length}|${doRom ? 1 : 0}|${doTrans ? 1 : 0}|${romCount}|${trCount}|${lines[0]?.s || lines[0]?.text || ''}`;
    if (!force && curId === _lockLastTrackId && sig === _lockLastLyricSig && wrap.childElementCount > 0) return;
    _lockLastTrackId = curId;
    _lockLastLyricSig = sig;
    _lockActiveIdx = -1;
    clearEl(wrap);
    if (!lines.length) {
      wrap.appendChild(el('div', {
        className: 'mp-lock-ln-empty',
        text: (typeof lyrLoading !== 'undefined' && lyrLoading) ? 'Loading lyrics…' : 'No synced lyrics for this track.',
      }));
      return;
    }
    if (doRom && !romCount && typeof ensureGoogleRomanizationForLyrics === 'function' && tKey) {
      ensureGoogleRomanizationForLyrics(tKey, lines);
    } else if (doTrans && !trCount && typeof ensureGoogleTranslationForLyrics === 'function' && tKey) {
      ensureGoogleTranslationForLyrics(tKey, lines);
    }
    lines.forEach((ln, idx) => {
      const rawText = typeof ln === 'string' ? ln : (ln && (ln.s || ln.text) || '');
      let mainText = rawText;
      let subText = '';
      if (doRom) {
        const cachedRom = (subPack && subPack.mode === 'romanize' && subPack.lines) ? (subPack.lines[idx] || '') : '';
        mainText = cachedRom || ((typeof romanizeLyricLine === 'function' && rawText) ? romanizeLyricLine(rawText) : rawText);
      } else if (doTrans && subPack && subPack.mode === 'translate' && subPack.lines && subPack.lines[idx]) {
        subText = String(subPack.lines[idx]);
      }
      const row = el('div', { className: 'mp-lock-ln', 'data-i': String(idx) }, [
        (typeof isInstrumentalLyricText === 'function' && isInstrumentalLyricText(mainText))
          ? el('div', null, [makeLyricDotsEl(true)])
          : el('div', { text: mainText }),
      ]);
      if (subText) {
        row.appendChild(el('div', { className: 'mp-lock-ln-sub', text: subText }));
      }
      row.addEventListener('click', () => {
        const tm = ln && (typeof ln.t === 'number' ? ln.t : (typeof ln.time === 'number' ? ln.time : -1));
        if (tm >= 0 && Number.isFinite(tm)) {
          const off = typeof getActiveLyricOffset === 'function' ? getActiveLyricOffset(t) : 0;
          doSeek(Math.max(0, tm - off));
          haptic('light');
        }
      });
      wrap.appendChild(row);
    });
  }

  function syncLockScreenKineticWords() {
    if (_lockScreenMode !== 'lyr') return;
    if (PR.lockLyricsStyle === 'classic') return;
    const kinWords = document.getElementById('mp-lock-kin-words');
    const kinDate = document.getElementById('mp-lock-kin-date');
    const kinClock = document.getElementById('mp-lock-kin-clock');
    const now = new Date();
    const clkStr = formatLockClock(now);
    const sigNow = `${now.getDate()}|${clkStr}|${Boolean(PR.lockClock24h)}`;
    if (sigNow !== _lockClockSig) {
      _lockClockSig = sigNow;
      if (kinDate) kinDate.textContent = formatLockDateLong(now);
      if (kinClock) kinClock.textContent = clkStr;
    }
    if (!kinWords) return;

    const t = getCurrentTrack();
    const lines = getLockLyricLines();
    if (!lines.length) {
      if (_lockKineticSig !== '__empty__') {
        _lockKineticSig = '__empty__';
        clearEl(kinWords);
        kinWords.appendChild(
          (typeof lyrLoading !== 'undefined' && lyrLoading)
            ? el('div', { className: 'mp-lock-kw k2', text: '…' })
            : el('div', { className: 'mp-lock-kw k0' }, [typeof makeLyricDotsEl === 'function' ? makeLyricDotsEl(false) : el('span', { text: '• • • •' })])
        );
      }
      return;
    }

    const effPos = getLockEffLyricPos(t);
    const idx = findLockLyricIndex(lines, effPos);
    if (idx < 0) return;

    const ln = lines[idx];
    const tKey = (typeof lyricsTrackKey === 'function') ? lyricsTrackKey(t) : ((t && (t.uri || t.id)) || '');
    const doRom = Boolean(PR.lyrRomanize);
    let subPack = null;
    if (doRom && typeof getCachedLyricSubLines === 'function') {
      subPack = getCachedLyricSubLines(tKey, lines);
      if (!(subPack && subPack.mode === 'romanize' && Array.isArray(subPack.lines) && subPack.lines.length) && typeof ensureGoogleRomanizationForLyrics === 'function' && tKey) {
        ensureGoogleRomanizationForLyrics(tKey, lines);
      }
    }
    const rawLine = typeof ln === 'string' ? ln : (ln && (ln.s || ln.text) || '');
    const lineText = doRom
      ? ((subPack && subPack.mode === 'romanize' && subPack.lines && subPack.lines[idx]) || (typeof romanizeLyricLine === 'function' ? romanizeLyricLine(rawLine) : rawLine))
      : rawLine;
    const parts = String(lineText || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length || (typeof isInstrumentalLyricText === 'function' && isInstrumentalLyricText(lineText))) {
      if (_lockKineticSig !== `${idx}|__dots__`) {
        _lockKineticSig = `${idx}|__dots__`;
        clearEl(kinWords);
        kinWords.appendChild(el('div', { className: 'mp-lock-kw k0' }, [typeof makeLyricDotsEl === 'function' ? makeLyricDotsEl(false) : el('span', { text: '• • • •' })]));
      }
      return;
    }

    const wIdx = computeLockWordIndex(ln, parts, lines, idx, effPos);

    const startW = Math.max(0, wIdx - 3);
    const slice = parts.slice(startW, wIdx + 1);
    const sig = `${idx}|${wIdx}|${slice.join(' ')}`;
    if (sig === _lockKineticSig) return;
    _lockKineticSig = sig;

    // Persistent 4-slot stack (k3..k0) with real WAAPI spring glide so every word flows upward smoothly
    if (kinWords.childElementCount !== 4) {
      clearEl(kinWords);
      ['k3', 'k2', 'k1', 'k0'].forEach((cls) => kinWords.appendChild(el('div', { className: `mp-lock-kw ${cls}`, text: '' })));
    }
    const slots = [kinWords.children[0], kinWords.children[1], kinWords.children[2], kinWords.children[3]];
    const padded = ['', '', '', ''];
    for (let i = 0; i < slice.length; i++) {
      padded[4 - slice.length + i] = slice[i];
    }
    const animateSlots = PR.animMode !== 'none';
    slots.forEach((slotEl, sIdx) => {
      const nextWord = padded[sIdx];
      const prevWord = slotEl.textContent || '';
      if (prevWord !== nextWord) {
        slotEl.textContent = nextWord;
        if (animateSlots && nextWord && typeof slotEl.animate === 'function') {
          const isLead = sIdx === 3;
          try {
            slotEl.animate(
              isLead
                ? [
                    { opacity: 0.12, transform: 'translate3d(0, 38px, 0) scale(0.68)', filter: 'blur(4px)' },
                    { opacity: 1, transform: 'translate3d(0, -4px, 0) scale(1.06)', filter: 'blur(0px)' },
                    { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'blur(0px)' },
                  ]
                : [
                    { opacity: 0.96, transform: 'translate3d(0, 26px, 0) scale(1.26)' },
                    { opacity: sIdx === 2 ? 0.84 : (sIdx === 1 ? 0.56 : 0.30), transform: 'translate3d(0, 0, 0) scale(1)' },
                  ],
              { duration: isLead ? 150 : 180, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' }
            );
          } catch (_err) {}
        }
      }
    });
  }

  function syncLockScreenLyricsPosition() {
    if (_lockScreenMode !== 'lyr') return;
    const wrap = document.getElementById('mp-lock-lyr-wrap');
    if (!wrap) return;
    const t = getCurrentTrack();
    const lines = getLockLyricLines();
    if (!lines.length) return;
    const effPos = getLockEffLyricPos(t);
    const idx = findLockLyricIndex(lines, effPos);
    const rows = wrap.querySelectorAll('.mp-lock-ln');

    if (idx !== _lockActiveIdx) {
      const prevRow = _lockActiveIdx >= 0 ? rows[_lockActiveIdx] : null;
      if (prevRow && prevRow.dataset.origText) {
        const mainDiv = prevRow.firstChild;
        if (mainDiv) mainDiv.textContent = prevRow.dataset.origText;
      }
      _lockActiveIdx = idx;
      rows.forEach((row, i) => {
        row.classList.toggle('active', i === idx);
        row.classList.toggle('past', idx >= 0 && i < idx);
      });
      if (idx >= 0 && rows[idx]) {
        try {
          rows[idx].scrollIntoView({ behavior: PR.animMode === 'none' ? 'auto' : 'smooth', block: 'center' });
        } catch (err) {
          mpLogWarn('lock_lyr_scroll', err);
        }
      }
    }

    // Highlight exact current word inside Classic / Static Lock Screen active line synced to effPos
    if (idx >= 0 && rows[idx] && lines[idx]) {
      const row = rows[idx];
      const mainDiv = row.firstChild;
      if (!mainDiv) return;
      const lineText = row.dataset.origText || mainDiv.textContent || '';
      if (!row.dataset.origText) row.dataset.origText = lineText;
      const parts = lineText.trim().split(/\s+/).filter(Boolean);
      if (parts.length > 0) {
        const ln = lines[idx];
        const wIdx = computeLockWordIndex(ln, parts, lines, idx, effPos);
        if (mainDiv.childElementCount !== parts.length) {
          clearEl(mainDiv);
          parts.forEach((w, i) => {
            mainDiv.appendChild(el('span', { className: `mp-lock-ln-w${i <= wIdx ? ' on' : ''}`, text: w + (i < parts.length - 1 ? ' ' : '') }));
          });
        } else {
          for (let i = 0; i < parts.length; i++) {
            mainDiv.children[i].classList.toggle('on', i <= wIdx);
          }
        }
      }
    }
  }

  function syncLockScreenUi(forceLyrics = false) {
    if (!_lockScreenOpen || document.hidden) return;
    const root = document.getElementById('mp-lock-screen');
    if (!root) return;
    try {
      const coverStyle = (typeof normalizeCoverLayout === 'function') ? normalizeCoverLayout(PR.lockCoverStyle) : (PR.lockCoverStyle === 'normal' ? 'normal' : 'blend');
      root.dataset.coverStyle = coverStyle;
      root.dataset.lyrStyle = PR.lockLyricsStyle === 'classic' ? 'classic' : 'kinetic';
      root.dataset.lyrBlur = PR.lyrInactiveBlur ? '1' : '0';
      root.dataset.clockStyle = PR.lockClockStyle || 'outline';
      root.style.setProperty('--lock-kw-scale', String(Math.max(0.65, Math.min(1.45, Number(PR.lockKineticScale) || 1))));
      root.style.setProperty('--lock-clock-scale', String(Math.max(0.65, Math.min(1.40, Number(PR.lockClockScale) || 1))));
      if (typeof getFontStackForKey === 'function') {
        root.style.setProperty('--lock-font', getFontStackForKey(PR.lockFont || 'system'));
      }

      const tr = getCurrentTrack();
      const paused = isCurrentPaused();

      // Keep screen awake when playing (if lockKeepScreenOn) OR always when Always-On Display (lockAod) is enabled
      const aodActive = Boolean(PR.lockAod);
      root.classList.toggle('aod-dim', aodActive && paused);
      const wantAwake = aodActive || Boolean(!paused && PR.lockKeepScreenOn !== false);
      if (wantAwake !== _lockKeepAwakeState) {
        _lockKeepAwakeState = wantAwake;
        if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setKeepScreenOn === 'function') {
          pageWin.AndroidMedia.setKeepScreenOn(wantAwake);
        }
      }

      const artUrl = (tr && (tr.art || tr.cover)) ? upgradeSpotifyArtUrl(tr.art || tr.cover) : '';
      ['mp-lock-bg', 'mp-lock-blend-art', 'mp-lock-art'].forEach((id) => {
        const img = document.getElementById(id);
        if (img && artUrl && img.getAttribute('src') !== artUrl) img.src = artUrl;
      });
      if (artUrl) sampleLockAccentColor(artUrl, root);

      const kicker = document.getElementById('mp-lock-kicker');
      const subhead = document.getElementById('mp-lock-subhead');
      const nowTick = new Date();
      const clkTick = formatLockClock(nowTick);
      const dateTick = formatLockDateLong(nowTick);
      const artDateEl = document.getElementById('mp-lock-art-date');
      const artClockEl = document.getElementById('mp-lock-art-clock');
      const kinDateEl = document.getElementById('mp-lock-kin-date');
      const kinClockEl = document.getElementById('mp-lock-kin-clock');
      const sigNow = `${nowTick.getDate()}|${clkTick}|${Boolean(PR.lockClock24h)}`;
      if (sigNow !== _lockClockSig || (artClockEl && artClockEl.textContent !== clkTick)) {
        _lockClockSig = sigNow;
        if (artDateEl) artDateEl.textContent = dateTick;
        if (artClockEl) artClockEl.textContent = clkTick;
        if (kinDateEl) kinDateEl.textContent = dateTick;
        if (kinClockEl) kinClockEl.textContent = clkTick;
      }
      if (kicker) kicker.textContent = _lockScreenMode === 'lyr' ? String(t('lyrics', 'Lyrics')).toUpperCase() : String(t('nowPlaying', 'Now Playing')).toUpperCase();
      if (subhead) {
        subhead.textContent = _lockScreenMode === 'lyr'
          ? `${(tr && tr.title) || 'Not playing'} • ${(tr && tr.artist) || 'Lucent'}`
          : '';
      }

      const lyrMeta = document.getElementById('mp-lock-lyr-meta');
      if (lyrMeta) {
        const prov = String(PR.lyrProv || 'auto').toUpperCase();
        lyrMeta.textContent = `${PR.lyrWordSyncPriority !== false ? 'WORD SYNC' : 'SYNCED'} • ${prov}`;
      }

      const title = document.getElementById('mp-lock-title');
      const artist = document.getElementById('mp-lock-artist');
      if (title) title.textContent = (tr && tr.title) || 'Not playing';
      if (artist) artist.textContent = (tr && tr.artist) || 'Lucent';

      const shufBtn = document.getElementById('mp-lock-shuf');
      if (shufBtn) shufBtn.classList.toggle('on', Boolean(S.shuffleMode && S.shuffleMode !== 'off'));
      const repBtn = document.getElementById('mp-lock-rep');
      if (repBtn) repBtn.classList.toggle('on', Boolean(S.rep > 0));

      const likeBtn = document.getElementById('mp-lock-like');
      if (likeBtn) {
        const liked = Boolean(tr && tr.id && S.liked && S.liked.has(tr.id));
        const wasLiked = likeBtn.dataset.liked === '1';
        if (liked !== wasLiked || !likeBtn.firstChild) {
          likeBtn.dataset.liked = liked ? '1' : '0';
          likeBtn.classList.toggle('like-on', liked);
          clearEl(likeBtn);
          likeBtn.appendChild(makeLockSvg(liked ? 'star-fill' : 'star', 21));
        }
      }

      const ppIco = document.getElementById('mp-lock-pp-ico');
      if (ppIco && ppIco.dataset.state !== (paused ? 'play' : 'pause')) {
        ppIco.dataset.state = paused ? 'play' : 'pause';
        clearEl(ppIco);
        ppIco.appendChild(makeLockSvg(paused ? 'play' : 'pause', 25));
      }

      syncLockScreenCanva(tr, paused);

      if (!_lockSeeking) {
        const pos = getLockTrackPos();
        const dur = getCurrentDuration() || 0;
        const ratio = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
        const pct = `${(ratio * 100).toFixed(2)}%`;
        const seek = document.getElementById('mp-lock-seek');
        const waveBox = document.getElementById('mp-lock-seek-wave');
        const tCur = document.getElementById('mp-lock-cur');
        const tRem = document.getElementById('mp-lock-rem');
        if (seek) {
          seek.value = String(Math.round(ratio * 1000));
          seek.style.setProperty('--pct', pct);
        }
        if (waveBox) waveBox.style.setProperty('--pct', pct);
        if (tCur) tCur.textContent = fmt(pos);
        if (tRem) tRem.textContent = `-${fmt(Math.max(0, dur - pos))}`;
      }

      if (_lockScreenMode === 'lyr') {
        if (PR.lockLyricsStyle === 'classic') {
          renderLockScreenLyrics(forceLyrics);
          syncLockScreenLyricsPosition();
        } else {
          syncLockScreenKineticWords();
        }
      }
    } catch (err) {
      mpLogWarn('lock_sync_ui', err);
    }
  }

  function openLockScreenMode(instant = false) {
    const root = ensureLockScreenDom();
    ensureLockScreenVideos();
    _lockScreenOpen = true;
    _lockScreenMode = 'art';
    _lockKeepAwakeState = null;
    root.dataset.mode = 'art';
    root.style.transform = '';
    root.style.opacity = '';
    root.style.animation = instant ? 'none' : '';
    const leftBtn = document.getElementById('mp-lock-left-btn');
    if (leftBtn) { clearEl(leftBtn); leftBtn.appendChild(makeLockSvg('close', 19)); }
    const lyrBtn = document.getElementById('mp-lock-lyr-btn');
    if (lyrBtn) lyrBtn.classList.remove('on');
    root.classList.add('open');

    // Seed initial position immediately so Lock Screen never flashes 0:00 while playing
    try {
      const initDur = getCurrentDuration() || 0;
      const initPos = getLockTrackPos();
      const initRatio = initDur > 0 ? Math.max(0, Math.min(1, initPos / initDur)) : 0;
      const initPct = `${(initRatio * 100).toFixed(2)}%`;
      const sEl = document.getElementById('mp-lock-seek');
      const wEl = document.getElementById('mp-lock-seek-wave');
      const cEl = document.getElementById('mp-lock-cur');
      const rEl = document.getElementById('mp-lock-rem');
      if (sEl) { sEl.value = String(Math.round(initRatio * 1000)); sEl.style.setProperty('--pct', initPct); }
      if (wEl) wEl.style.setProperty('--pct', initPct);
      if (cEl) cEl.textContent = fmt(initPos);
      if (rEl) rEl.textContent = `-${fmt(Math.max(0, initDur - initPos))}`;
    } catch (_) {}

    const allowShowLocked = Boolean(PR.lockShowWhenLocked || PR.lockAutoShow);
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setLockScreenWindowMode === 'function') {
      pageWin.AndroidMedia.setLockScreenWindowMode(true, allowShowLocked);
    }

    if (typeof ensureSpotifyCanvasForCurrent === 'function') {
      ensureSpotifyCanvasForCurrent({ probeOnly: false, ignoreToggle: true });
    }
    if (typeof ensureLyricsForCurrent === 'function') ensureLyricsForCurrent();
    syncLockScreenUi(true);
    resetLockSrIdle();
    startLockTimers();
    if (instant && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.dismissLockSplash === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        try { pageWin.AndroidMedia.dismissLockSplash(); } catch (_) {}
      }));
    }
  }

  function closeLockScreenModeImmediate() {
    _lockScreenOpen = false;
    _lockKeepAwakeState = null;
    _lockKineticSig = '';
    stopLockRaf();
    clearTimeout(_lockSrIdleTimer);
    _lockSrIdleTimer = null;
    stopLockScreenVideos(true);
    clearInterval(_lockClockTimer);
    clearInterval(_lockSyncTimer);
    _lockClockTimer = null;
    _lockSyncTimer = null;
    const root = document.getElementById('mp-lock-screen');
    if (root) {
      root.classList.remove('open');
      root.classList.remove('has-canva');
      root.style.transform = '';
      root.style.opacity = '';
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setLockScreenWindowMode === 'function') {
      pageWin.AndroidMedia.setLockScreenWindowMode(false, false);
    }
    if (pageWin.AndroidMedia && typeof pageWin.AndroidMedia.setKeepScreenOn === 'function') {
      pageWin.AndroidMedia.setKeepScreenOn(Boolean(PR.keepScreenOn));
    }
  }

  function requestCloseLockScreen() {
    if (!_lockScreenOpen) return;
    if ((PR.lockShowWhenLocked || PR.lockAutoShow) && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.requestUnlockToExitLockScreen === 'function') {
      pageWin.AndroidMedia.requestUnlockToExitLockScreen();
      // Safety fallback: never trap user if Android keyguard callback is dropped
      setTimeout(() => {
        if (_lockScreenOpen && document.hidden) return;
        if (_lockScreenOpen && pageWin.AndroidMedia && typeof pageWin.AndroidMedia.isDeviceKeyguardLocked === 'function') {
          Promise.resolve(pageWin.AndroidMedia.isDeviceKeyguardLocked())
            .then((locked) => { if (!locked && _lockScreenOpen) closeLockScreenModeImmediate(); })
            .catch(() => {});
        }
      }, 950);
      return;
    }
    closeLockScreenModeImmediate();
  }

  pageWin.__mpOpenLockScreen = openLockScreenMode;
  pageWin.__mpOnLockScreenUnlocked = (unlocked) => {
    if (unlocked) closeLockScreenModeImmediate();
    else toast('Unlock your device to exit Lock Screen');
  };
