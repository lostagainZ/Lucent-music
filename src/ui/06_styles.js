  /* ================== CHORDLY STYLES + NORMAL SPOTIFY OVERLAY STYLES ================== */
  function buildStyles() {
    return `
      html:not([data-mp-adblock="0"]) [data-testid="ad-slot-container"],
      html:not([data-mp-adblock="0"]) [data-testid*="ad-slot"],
      html:not([data-mp-adblock="0"]) [data-testid*="hpto"],
      html:not([data-mp-adblock="0"]) .ButtonInner-sc-14ud5tc-0.fcsOIN,
      html:not([data-mp-adblock="0"]) [data-testid="upgrade-button"],
      html:not([data-mp-adblock="0"]) [aria-label*="Explore Premium" i],
      html:not([data-mp-adblock="0"]) [title*="Explore Premium" i],
      html:not([data-mp-adblock="0"]) [data-testid="download-button"],
      html:not([data-mp-adblock="0"]) a[href="/download"],
      html:not([data-mp-adblock="0"]) a[href*="/download"],
      html:not([data-mp-adblock="0"]) [data-testid*="download-app" i],
      html:not([data-mp-adblock="0"]) [data-testid*="install-app" i],
      html:not([data-mp-adblock="0"]) [aria-label*="Install App" i],
      html:not([data-mp-adblock="0"]) [title*="Install App" i],
      html[data-mp-ext-desktop="1"] a[href="/download"],
      html[data-mp-ext-desktop="1"] a[href*="/download"],
      html[data-mp-ext-desktop="1"] [data-testid="download-button"],
      html[data-mp-ext-desktop="1"] [data-testid*="download-app" i],
      html[data-mp-ext-desktop="1"] [data-testid*="install-app" i],
      html[data-mp-ext-desktop="1"] [aria-label*="Install App" i],
      html[data-mp-ext-desktop="1"] [title*="Install App" i],
      html:not([data-mp-adblock="0"]) [data-testid="upsell-container"],
      html:not([data-mp-adblock="0"]) [data-testid*="premium-upsell"],
      html:not([data-mp-adblock="0"]) [data-testid="upsell-dialog"],
      html:not([data-mp-adblock="0"]) [data-testid="upsell-download-app-button"],
      html:not([data-mp-adblock="0"]) [data-testid="mobile-web-upsell"],
      html:not([data-mp-adblock="0"]) [data-sp-norm-hidden="1"],
      html[data-mp-ext-desktop="1"] [data-testid="control-button-pip"] {
        display: none !important;
      }

      html[data-mp-ext-native="1"] #mp-root:not([data-ext-host="1"]),
      html[data-mp-ext-native="1"] #spn-shell,
      #mp-root[data-peek="1"],
      html[data-mp-peek="1"] #mp-root:not([data-ext-host="1"]) {
        display: none !important;
      }
      #mp-root[data-ext-host="1"] {
        position: fixed;
        inset: 0;
        background: transparent !important;
        pointer-events: none;
        z-index: 2147483500;
        display: block !important;
        overflow: visible;
      }
      #mp-root[data-ext-host="1"] .ch-modal {
        position: fixed;
        align-items: center;
        background: rgba(5, 6, 10, .54);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      #mp-root[data-ext-host="1"] .ch-modal.ch-modal-dock-br {
        align-items: flex-end;
        justify-content: flex-end;
        padding: 16px 20px 92px;
        background: rgba(0, 0, 0, .24);
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }
      #mp-root[data-ext-host="1"] .ch-modal.ch-modal-dock-br .ch-modal-card {
        max-width: 410px;
        max-height: min(76vh, 620px);
        border-radius: 26px;
        transform-origin: bottom right;
      }
      #mp-root[data-ext-host="1"] .ch-modal.ch-modal-full {
        padding: 0;
        background: rgba(8, 8, 12, .72);
        align-items: stretch;
      }
      #mp-root[data-ext-host="1"] .ch-modal.ch-modal-full .ch-modal-card {
        width: 100%;
        max-width: none;
        height: 100%;
        max-height: 100%;
        border-radius: 0;
        border: 0;
        padding: 24px clamp(18px, 10vw, 180px) 48px;
      }
      #mp-root[data-ext-host="1"] .ch-modal.ch-modal-full .ch-mh h2 {
        font-size: 26px;
      }
      #mp-root[data-ext-host="1"] .ch-modal.open {
        pointer-events: auto;
      }
      #mp-root[data-ext-host="1"] .ch-modal:has(input, textarea) {
        padding: 16px !important;
        align-items: center !important;
      }
      #mp-root[data-ext-host="1"] .ch-modal:has(input, textarea) .ch-modal-card {
        max-height: 86vh !important;
        margin: 0 !important;
        transform: none !important;
      }
      #mp-root[data-ext-host="1"] .ch-modal-card {
        max-width: 540px;
        max-height: 86vh;
        border-radius: 26px;
        padding: 20px;
        background: rgba(18, 19, 24, 0.84);
        backdrop-filter: blur(18px) saturate(1.4);
        -webkit-backdrop-filter: blur(18px) saturate(1.4);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 32px 84px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.22);
      }
      #mp-root[data-ext-host="1"] .ch-mh {
        margin-bottom: 16px;
      }
      #mp-root[data-ext-host="1"] .ch-mh h2 {
        font-size: 18px;
        font-weight: 800;
        letter-spacing: -.015em;
      }
      #mp-root[data-ext-host="1"] .ch-mh .ib {
        width: 32px;
        height: 32px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.08);
        display: grid;
        place-items: center;
        transition: background .14s ease, transform .14s ease;
      }
      #mp-root[data-ext-host="1"] .ch-mh .ib:hover {
        background: rgba(255, 255, 255, 0.16);
        transform: scale(1.06);
      }
      #mp-root[data-ext-host="1"] .ch-banner {
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.065);
        border: 1px solid rgba(255, 255, 255, 0.09);
        padding: 13px 15px;
      }
      #mp-root[data-ext-host="1"] .ch-grp {
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.055);
        border: 1px solid rgba(255, 255, 255, 0.08);
        margin-bottom: 11px;
      }
      #mp-root[data-ext-host="1"] .ch-li {
        padding: 12px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        transition: background .14s ease;
      }
      #mp-root[data-ext-host="1"] .ch-li:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.075);
      }
      #mp-root[data-ext-host="1"] .ch-row-ic {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.09);
        display: grid;
        place-items: center;
        flex: none;
        color: rgba(255, 255, 255, 0.88);
      }
      #mp-root[data-ext-host="1"] .ch-row-ic svg { width: 17px; height: 17px; }
      #mp-root[data-ext-host="1"] .ch-pill-badge {
        font-size: 11.5px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.09);
        color: rgba(255, 255, 255, 0.82);
        flex: none;
      }
      #mp-root[data-ext-host="1"] .ch-pill-badge.live {
        background: rgba(30, 215, 96, 0.16);
        color: #1ed760;
      }
      #mp-root[data-ext-host="1"] .ch-pill-badge.ac {
        background: rgba(255, 255, 255, 0.1);
        color: #fff;
      }
      #mp-root[data-ext-host="1"] .ch-switch {
        width: 42px;
        height: 24px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.18);
        position: relative;
        flex: none;
        transition: background .18s ease;
      }
      #mp-root[data-ext-host="1"] .ch-switch::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 2px 6px rgba(0, 0, 0, .35);
        transition: transform .18s cubic-bezier(.22, 1, .36, 1);
      }
      #mp-root[data-ext-host="1"] .ch-switch.on {
        background: var(--ac, #e03e5c);
      }
      #mp-root[data-ext-host="1"] .ch-switch.on::after {
        transform: translateX(18px);
      }
      #mp-root[data-ext-host="1"] .ch-cc-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 14px 13px;
      }
      #mp-root[data-ext-host="1"] .ch-cc-pill {
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.78);
        border: 1px solid rgba(255, 255, 255, 0.08);
        transition: background .14s ease, color .14s ease, border-color .14s ease;
      }
      #mp-root[data-ext-host="1"] .ch-cc-pill:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #fff;
      }
      #mp-root[data-ext-host="1"] .ch-cc-pill.on {
        background: var(--ac, #e03e5c);
        border-color: transparent;
        color: #fff;
      }
      #mp-root[data-ext-host="1"][data-theme="light"] .ch-modal-card {
        background: rgba(248, 249, 253, 0.86);
        border: 1px solid rgba(0, 0, 0, 0.1);
        box-shadow: 0 24px 52px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.75);
      }
      #mp-root[data-anim="minimum"] * {
        transition-duration: .12s !important;
        transition-timing-function: ease-out !important;
        animation-duration: .12s !important;
      }
      #mp-root[data-ext-host="1"] .toast {
        position: fixed;
        bottom: 98px;
      }
      html:not([data-mp-ext-native="1"]):not([data-mp-ext-desktop="1"]) #main,
      html:not([data-mp-ext-native="1"]):not([data-mp-ext-desktop="1"]) [data-testid="root"] {
        position: fixed !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        overflow: hidden !important;
        opacity: 0.001 !important;
        pointer-events: none !important;
        z-index: 0 !important;
        contain: layout style size !important;
      }
      html:not([data-mp-ext-native="1"]):not([data-mp-ext-desktop="1"]) #main img,
      html:not([data-mp-ext-native="1"]):not([data-mp-ext-desktop="1"]) [data-testid="root"] img {
        visibility: hidden !important;
        content-visibility: hidden !important;
      }
      html[data-mp-ext-desktop="1"]:not([data-mp-ext-native="1"]):has(#tw-shell:not([data-hidden="1"])) #main,
      html[data-mp-ext-desktop="1"]:not([data-mp-ext-native="1"]):has(#tw-shell:not([data-hidden="1"])) [data-testid="root"] {
        position: fixed !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        overflow: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
        z-index: 0 !important;
      }
      #spn-shell {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 2147483000;
        --bg: #121212;
        --fg: #ffffff;
        --mut: #b3b3b3;
        --card: rgba(255, 255, 255, 0.08);
        --glass: rgba(24, 24, 24, 0.94);
        --ac: #1ed760;
        background: #121212;
        color: #fff;
        font-family: "SpotifyMixUI", "Circular Std", "Helvetica Neue", -apple-system, Inter, Arial, sans-serif;
        overflow: hidden;
        scrollbar-width: none !important;
        padding-top: 0;
        padding-bottom: 0;
      }
      #spn-shell, #spn-shell * {
        scrollbar-width: none !important;
        -ms-overflow-style: none !important;
      }
      #spn-shell::-webkit-scrollbar,
      #spn-shell *::-webkit-scrollbar {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
      }
      html[data-mp-peek="1"]:not([data-mp-ext-native="1"]) #spn-shell {
        display: block !important;
      }
      @media (min-width: 540px) and (max-width: 699px) and (min-height: 600px) {
        #mp-root #app,
        #spn-shell #spn-app {
          box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 24px 64px rgba(0, 0, 0, 0.7);
          border-radius: 18px;
          margin-top: 8px;
          height: calc(100% - 16px) !important;
        }
      }
      #mp-root[data-amoled="1"][data-theme="dark"] {
        --bg: #000000 !important;
        --glass: rgba(8, 8, 10, 0.92) !important;
      }

      /* Chordly Exact Design Tokens & Rules (scoped cleanly to #mp-root) */
      #mp-root {
        position: fixed;
        inset: 0;
        z-index: 2147483000;
        --mp-hz: 60;
        --mp-frame-ms: 16.67ms;
        --mp-motion-scale: 1;
        --bg: #f2f2f5;
        --fg: #111;
        --mut: #0009;
        --card: #0000000d;
        --glass: #ffffffcc;
        --ac: #fa2d48;
        box-sizing: border-box;
        padding-top: 0;
        padding-bottom: 0;
        height: 100%;
        background: var(--bg);
        color: var(--fg);
        font-family: -apple-system, "SF Pro Display", Inter, Segoe UI, Roboto, sans-serif;
        overflow: hidden;
      }
      #mp-root .row, #mp-root .sq, #mp-root .pc, #mp-root .st-acc, #mp-root .ch-row { contain: layout style; content-visibility: auto; contain-intrinsic-size: 64px; }
      #mp-root .full { transition: opacity calc(.24s * var(--mp-motion-scale, 1)) ease, visibility 0s calc(.24s * var(--mp-motion-scale, 1)); }
      #mp-root .full.open { transition: opacity calc(.20s * var(--mp-motion-scale, 1)) ease; }
      #mp-root #seek .fill { will-change: transform; }
      @media (prefers-color-scheme: dark) {
        #mp-root:not([data-theme="light"]) {
          --bg: #000;
          --fg: #fff;
          --mut: #fff9;
          --card: #ffffff17;
          --glass: #1c1c1ecc;
        }
      }
      #mp-root[data-theme="dark"] {
        --bg: #000;
        --fg: #fff;
        --mut: #fff9;
        --card: #ffffff17;
        --glass: #1c1c1ecc;
      }
      #mp-root[data-theme="light"] {
        --bg: #f2f2f5;
        --fg: #111;
        --mut: #0009;
        --card: #ffffff;
        --glass: #ffffffcc;
      }
      #mp-root[data-theme="light"] .st-acc { background: #fff; border-color: rgba(0, 0, 0, .09); box-shadow: 0 2px 10px rgba(0, 0, 0, .04); }
      #mp-root[data-theme="light"] .st-acc-body { border-top-color: rgba(0, 0, 0, .08); }
      #mp-root[data-theme="light"] .st-row { border-bottom-color: rgba(0, 0, 0, .08); }
      #mp-root[data-theme="light"] .st-swatch { border-color: rgba(0, 0, 0, .2); }
      #mp-root[data-theme="light"] .st-swatch.on { border-color: #111; }
      #mp-root[data-theme="light"] .ch-seg { background: rgba(0, 0, 0, .07); }
      #mp-root[data-theme="light"] .ch-btn.sec { background: rgba(0, 0, 0, .08); color: #111; }
      #mp-root[data-theme="light"] .eq-spatial-card,
      #mp-root[data-theme="light"] .eq-bands-card,
      #mp-root[data-theme="light"] .eq-spatial-card,
      #spn-shell[data-theme="light"] .eq-spatial-card {
        background: rgba(15, 23, 42, 0.045) !important;
        border-color: rgba(15, 23, 42, 0.12) !important;
        color: #14151a !important;
      }
      #mp-root[data-theme="light"] .eq-spatial-card.on,
      #spn-shell[data-theme="light"] .eq-spatial-card.on {
        background: color-mix(in srgb, var(--ac, #fa2d48) 12%, #fff) !important;
        border-color: var(--ac, #fa2d48) !important;
      }
      #mp-root[data-theme="light"] .eq-sec-lbl,
      #spn-shell[data-theme="light"] .eq-sec-lbl,
      #mp-root[data-theme="light"] .eq-readout-pill,
      #spn-shell[data-theme="light"] .eq-readout-pill {
        color: rgba(15, 23, 42, 0.72) !important;
      }
      #mp-root[data-theme="light"] .eq-svg,
      #spn-shell[data-theme="light"] .eq-svg {
        background: rgba(15, 23, 42, 0.03) !important;
        border-radius: 14px;
      }
      #mp-root[data-theme="light"] .eq-preset-chip,
      #mp-root[data-theme="light"] .eq-bands-card,
      #mp-root[data-theme="light"] .eq-curve-box,
      #mp-root[data-theme="light"] .eq-tabs { background: rgba(255, 255, 255, .90); border-color: rgba(15, 23, 42, .12); color: #111111; box-shadow: 0 4px 16px rgba(15, 23, 42, .05); }
      #mp-root[data-theme="light"] .eq-bands-card b,
      #mp-root[data-theme="light"] .eq-bands-card span,
      #mp-root[data-theme="light"] .eq-spatial-card b { color: #111111; }
      #mp-root[data-theme="light"] .eq-spatial-card small,
      #mp-root[data-theme="light"] .eq-sec-lbl { color: rgba(17, 17, 17, .64); }
      #mp-root[data-theme="light"] .eq-tab.on { background: #111111; color: #ffffff; }
      #mp-root[data-theme="light"] .eq-preset-chip.on { background: var(--ac, #fa2d55); border-color: var(--ac, #fa2d55); color: #ffffff; }
      #mp-root[data-theme="light"] .eq-spatial-card.on { background: color-mix(in srgb, var(--ac, #fa2d55) 14%, #ffffff); border-color: var(--ac, #fa2d55); color: #111111; }
      #mp-root[data-theme="light"] .eq-readout-pill { background: rgba(15, 23, 42, .06); border: 1px solid rgba(15, 23, 42, .08); }
      #mp-root[data-theme="light"] .eq-readout-pill b { color: #111111; }
      #mp-root[data-theme="light"] .eq-readout-pill span { color: rgba(17, 17, 17, .62); }
      #mp-root[data-theme="light"] .in { background: #fff; color: #111; box-shadow: 0 1px 4px rgba(0, 0, 0, .07); }
      #mp-root[data-theme="light"] .nav-tab { color: #333; }
      #mp-root[data-theme="light"] .nav-tab.is-active { color: #111; }
      #mp-root[data-theme="light"] .dock-orb { color: #111; }
      #mp-root[data-theme="light"] .player-artist { color: #444; }
      #mp-root *,
      #mp-root *::before,
      #mp-root *::after {
        box-sizing: border-box;
        margin: 0;
        -webkit-tap-highlight-color: transparent;
      }
      #mp-root button {
        font: inherit;
        color: inherit;
        background: none;
        border: 0;
        cursor: pointer;
        text-align: left;
      }
      #mp-root .ic { width: 24px; height: 24px; flex: none; display: block; }
      #mp-root .ic:not([fill="none"]) { fill: currentColor; }
      #mp-root .ic[fill="none"] { fill: none; }
      #mp-root .mp-pin-ic svg { width: 14px; height: 14px; display: block; fill: currentColor; }
      #mp-root .st-back .ic, #mp-root .ch-pl-circle .ic[fill="none"] { fill: none !important; stroke: currentColor !important; width: 20px; height: 20px; }
      #mp-root #app { position: relative; height: 100%; max-width: 460px; margin: auto; overflow: hidden; --c1: #7c5cff; --c2: #18d6c4; }
      #mp-root #scroll { position: relative; z-index: 1; height: 100%; overflow-y: auto; overscroll-behavior: contain; padding: 0 20px; scrollbar-width: none; }
      #mp-root #scroll::-webkit-scrollbar { display: none; }
      #mp-root header { display: flex; justify-content: space-between; align-items: center; padding: 26px 0 14px; gap: 12px; }
      #mp-root h1 { font-size: 34px; letter-spacing: -.6px; }
      #mp-root h3 { font-size: 22px; margin: 22px 0 12px; display: flex; justify-content: space-between; align-items: baseline; }
      #mp-root h3 a,
      #mp-root h3 .ch-see { font-size: 15px; font-weight: 400; color: var(--mut); background: none; border: 0; padding: 0; }
      #mp-root .av, #spn-shell .av {
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: conic-gradient(#ff7a59, #7c5cff, #18d6c4, #ff7a59);
        overflow: hidden;
        padding: 0;
        flex: none;
        display: grid;
        place-items: center;
      }
      #mp-root .av img, #spn-shell .av img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block; }
      #mp-root .cv {
        position: relative;
        overflow: hidden;
        container-type: inline-size;
        background: radial-gradient(circle at 25% 15%, #fff6, transparent 45%), linear-gradient(145deg, var(--a, #7c5cff), var(--b, #18d6c4));
      }
      #mp-root .cv.has-art { container-type: normal; }
      #mp-root .cv::after {
        content: attr(data-l);
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font: italic 800 55cqw/1 Georgia, serif;
        color: #fff4;
      }
      #mp-root .cv.has-art::after { content: none; }
      .cv { position: relative; overflow: hidden; }
      .cv img.cv-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
        display: block;
        border-radius: inherit;
      }
      #mp-root .hs {
        display: flex;
        gap: 14px;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x proximity;
        scroll-padding-inline: 20px;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-x: contain;
        margin: 0 -20px;
        padding: 0 20px 4px;
        scrollbar-width: none;
        transform: translateZ(0);
      }
      #mp-root .hs::-webkit-scrollbar { display: none; }
      #mp-root .pc {
        flex: none;
        width: 74%;
        aspect-ratio: 3/4;
        border-radius: 22px;
        position: relative;
        overflow: hidden;
        scroll-snap-align: start;
        contain: layout paint style;
        transform: translateZ(0);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
        transition: transform .16s cubic-bezier(.22, .61, .36, 1);
      }
      #mp-root .pc:active { transform: scale(.97); }
      #mp-root .pc .cv { position: absolute; inset: 0; }
      #mp-root .pc p { position: absolute; left: 16px; right: 16px; bottom: 16px; z-index: 2; color: #fff; min-width: 0; max-width: calc(100% - 32px); overflow: hidden; }
      #mp-root .pc small { opacity: .88; display: block; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 6px rgba(0,0,0,0.45); }
      #mp-root .pc b { font-size: 18px; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 2px 8px rgba(0,0,0,0.5); }
      html:not(.mp-peek-web) #main img { visibility: hidden !important; content-visibility: hidden !important; }
      #mp-root .pc::before { content: ""; position: absolute; inset: 48% 0 0; background: linear-gradient(transparent, #000b); z-index: 1; }
      #mp-root .pc.ch-artist-tile { background: transparent !important; box-shadow: none !important; overflow: visible !important; height: auto !important; padding: 6px 2px !important; }
      #mp-root .pc.ch-artist-tile::before { display: none !important; content: none !important; }
      #mp-root .pc.ch-artist-tile p { position: static !important; left: auto; right: auto; bottom: auto; margin-top: 8px; color: var(--fg) !important; text-align: center; }
      #mp-root .pc.ch-artist-tile small { color: var(--mut) !important; opacity: 1; font-size: 12.5px; }
      #mp-root .pc.ch-artist-tile b { font-size: 14px; color: var(--fg) !important; }
      #mp-root .st { background: linear-gradient(135deg, #f08a4b, #e8435a 55%, #ee6aa5); }
      #mp-root .st::after { content: ""; position: absolute; inset: 0; background: conic-gradient(from 90deg at 100% 50%, #fff0 0 20%, #fff3 20% 22%, #fff0 22% 30%, #fff2 30% 32%, #fff0 32%); }
      #mp-root .row-wrap { position: relative; overflow: hidden; border-radius: 12px; }
      #mp-root .row-swipe-bg {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        padding-left: 16px;
        background: linear-gradient(90deg, color-mix(in srgb, var(--row-c1, #2a2d38) 66%, #101218) 0%, color-mix(in srgb, var(--row-c1, #2a2d38) 28%, #101218) 65%, rgba(16, 18, 24, 0.92) 100%);
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        opacity: 0;
        pointer-events: none;
        border-radius: 12px;
        transition: opacity .15s;
      }
      #mp-root .row-wrap.swiping .row-swipe-bg { opacity: 1; }
      #mp-root .row-wrap.swiping .row { transition: none; background: var(--bg); }
      #mp-root .row {
        display: flex;
        align-items: center;
        gap: 14px;
        width: 100%;
        padding: 6px 0;
        border-radius: 12px;
        position: relative;
        z-index: 1;
        cursor: pointer;
        transition: transform .22s cubic-bezier(.22, 1.12, .36, 1), background .18s ease;
      }
      #mp-root .row:active { transform: scale(.975); }
      #mp-root .row .cv { width: 56px; height: 56px; border-radius: 10px; flex: none; }
      #mp-root .row .row-meta { flex: 1; min-width: 0; }
      #mp-root .row b,
      #mp-root .row small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #mp-root .row small { color: var(--mut); }
      #mp-root .row.on b { color: var(--ac); }
      #mp-root .row-dots {
        flex: none;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: var(--mut);
      }
      #mp-root .row-dots:active { background: var(--card); }
      #mp-root .sq > * { flex: none; width: 44%; scroll-snap-align: start; }
      #mp-root .sq .cv,
      #mp-root .md { width: 100%; aspect-ratio: 1; border-radius: 20px; display: block; }
      #mp-root .sq p { margin-top: 8px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #mp-root .sq small { color: var(--mut); font-weight: 400; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #mp-root .md { display: grid; place-items: center; background: var(--a); transition: transform .25s; }
      #mp-root .md:active { transform: scale(.96); }
      #mp-root .md svg { width: 58%; fill: none; stroke: #fff8; stroke-width: 1.6; }
      #mp-root .in, #spn-shell .in { width: 100%; padding: 12px 16px; border-radius: 14px; border: 0; background: var(--card, rgba(255,255,255,.09)); color: var(--fg, #fff); font-size: 15px; outline: 0; margin-bottom: 12px; user-select: text; }

      /* Responsive 120Hz GPU Liquid Glass Floating Bottom Dock */
      #mp-root {
        --spring: cubic-bezier(0.22, 1.12, 0.36, 1);
        --ease-out: cubic-bezier(0.25, 1, 0.5, 1);
        --orb-size: clamp(46px, 13.5vw, 54px);
        --dock-gap: 8px;
      }
      @media (max-width: 360px) {
        #mp-root { --orb-size: 46px; --dock-gap: 6px; }
      }
      #mp-root #scroll {
        position: relative;
        z-index: 1;
        height: 100%;
        overflow-y: auto;
        padding: 14px 20px calc(180px + env(safe-area-inset-bottom, 0px));
        -webkit-overflow-scrolling: touch;
        isolation: isolate;
      }
      #mp-root .liquid-dock {
        position: absolute;
        left: 16px;
        right: 16px;
        max-width: 398px;
        margin: auto;
        bottom: calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 14px);
        height: 108px;
        z-index: 22;
        pointer-events: none;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      #mp-root .liquid-glass,
      #mp-root .dock-player {
        background: rgba(38, 38, 42, 0.58);
        backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(145%) brightness(1.04);
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(145%) brightness(1.04);
        border: 0;
        border-radius: 99px;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.45),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.28),
          inset 0 0 14px rgba(255, 255, 255, 0.07),
          0 8px 24px rgba(0, 0, 0, 0.4);
        transition: scale 0.35s cubic-bezier(0.3, 1.8, 0.5, 1), filter 0.2s, background 0.18s ease;
      }
      #mp-root .liquid-glass:active,
      #mp-root .dock-player:active {
        scale: 1.035;
        filter: brightness(1.2);
      }
      #mp-root[data-lg-type="regular"] .liquid-glass,
      #mp-root[data-lg-type="regular"] .dock-player {
        background: rgba(38, 38, 42, 0.58);
        backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(145%) brightness(1.04);
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(145%) brightness(1.04);
        border: 0;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.45),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.28),
          inset 0 0 14px rgba(255, 255, 255, 0.07),
          0 8px 24px rgba(0, 0, 0, 0.4);
      }
      #mp-root[data-lg-type="frosted"] .liquid-glass,
      #mp-root[data-lg-type="frosted"] .dock-player {
        background: var(--lg-bg, rgba(36, 39, 52, 0.62));
        backdrop-filter: blur(min(var(--lg-blur-px, 12px), 14px)) saturate(var(--lg-sat, 1.38)) brightness(var(--lg-bright, 1.04));
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 12px), 14px)) saturate(var(--lg-sat, 1.38)) brightness(var(--lg-bright, 1.04));
        border: 0;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.34),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.18),
          inset 0 0 14px rgba(255, 255, 255, 0.06),
          0 12px 30px rgba(0, 0, 0, 0.36);
      }
      #mp-root[data-lg-type="dark"] .liquid-glass,
      #mp-root[data-lg-type="dark"] .dock-player {
        background: var(--lg-bg, rgba(12, 14, 22, 0.72));
        backdrop-filter: blur(min(var(--lg-blur-px, 10px), 12px)) saturate(var(--lg-sat, 1.28)) brightness(var(--lg-bright, 0.96));
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 10px), 12px)) saturate(var(--lg-sat, 1.28)) brightness(var(--lg-bright, 0.96));
        border: 0;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.24),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.14),
          0 14px 34px rgba(0, 0, 0, 0.5);
        color: #f8fafc;
      }
      #mp-root[data-theme="light"][data-lg-type="dark"] .dock-player .player-title,
      #mp-root[data-theme="light"][data-lg-type="dark"] .nav-tab.is-active,
      #mp-root[data-theme="light"][data-lg-type="dark"] .nav-tab.on,
      #mp-root[data-theme="light"][data-lg-type="dark"] .player-btn {
        color: #f8fafc !important;
      }
      #mp-root[data-theme="light"][data-lg-type="dark"] .dock-player .player-artist,
      #mp-root[data-theme="light"][data-lg-type="dark"] .nav-tab {
        color: rgba(248, 250, 252, 0.74) !important;
      }
      #mp-root[data-theme="light"][data-lg-type="dark"] .nav-indicator {
        background: rgba(255, 255, 255, 0.16) !important;
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.22) !important;
      }
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .liquid-glass,
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .dock-player {
        background: rgba(245, 246, 250, 0.68);
        color: #111;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.92),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.72),
          0 8px 24px rgba(15, 23, 42, 0.14);
      }
      #mp-root[data-theme="light"] .player-title { color: #111; }
      #mp-root[data-theme="light"] .player-artist,
      #mp-root[data-theme="light"] .nav-tab { color: rgba(17, 17, 17, 0.72); }
      #mp-root[data-theme="light"] .nav-tab.is-active,
      #mp-root[data-theme="light"] .nav-tab.on,
      #mp-root[data-theme="light"] .player-btn { color: #111; }
      #mp-root[data-theme="light"] .nav-indicator {
        background: rgba(0, 0, 0, 0.08);
        box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.12);
      }

      #mp-root .row,
      #mp-root [data-open-pl],
      #mp-root .pc,
      #mp-root .ch-artist-tile,
      #mp-root .mp-qbi-tile,
      #mp-root .ch-art-rel-card,
      #mp-root .nav-tab,
      #mp-root .dock-player {
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      #mp-root .dock-player {
        position: absolute;
        left: 0;
        bottom: 62px;
        width: 100%;
        height: 46px;
        z-index: 15;
        border-radius: 99px;
        padding: 0 6px 0 12px;
        display: flex;
        align-items: center;
        gap: 10px;
        pointer-events: auto;
        overflow: hidden;
        color: #fff;
        contain: layout style;
        will-change: transform, opacity;
      }
      #mp-root #app::after {
        content: "";
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: calc(136px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
        background: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--bg, #000) 40%, transparent) 46%, color-mix(in srgb, var(--bg, #000) 84%, transparent) 100%);
        pointer-events: none;
        z-index: 19;
      }
      #mp-root #app:has(.full.open)::after { opacity: 0; }
      #mp-root .dock-player .cv {
        width: 34px;
        height: 34px;
        border-radius: 7px;
        flex: none;
      }
      #mp-root .player-meta {
        flex: 1;
        min-width: 0;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-align: left;
      }
      #mp-root .player-title {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.2;
      }
      #mp-root .player-artist {
        display: block;
        font-size: 12px;
        font-weight: 400;
        color: #8e8e93;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.2;
      }
      #mp-root .player-controls { display: flex; align-items: center; gap: 0; flex: none; }
      #mp-root .player-btn {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: inherit;
        padding: 0;
        flex: none;
        overflow: hidden;
      }
      #mp-root .player-btn .ic,
      #mp-root .player-btn svg { width: 22px; height: 22px; fill: currentColor; }
      #mp-root .btn-next { overflow: hidden; }

      #mp-root .dock-nav-pill {
        position: absolute;
        left: 0;
        bottom: 0;
        width: 100%;
        height: 56px;
        z-index: 15;
        border-radius: 99px;
        padding: 0;
        touch-action: none;
        overflow: hidden;
        pointer-events: auto;
        contain: layout style;
        will-change: transform, opacity;
      }
      #mp-root .dock-search-btn,
      #mp-root .dock-orb { display: none !important; }
      #mp-root .nav-indicator {
        position: absolute;
        top: 4px;
        bottom: 4px;
        left: 0;
        border-radius: 99px;
        background: rgba(255, 255, 255, 0.13);
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.18);
        transform-origin: center center;
        will-change: transform, opacity;
        pointer-events: none;
      }
      /* Home 3D Cover Flow Carousel */
      #mp-root .cf-wrap {
        margin: 8px -6px 18px;
        position: relative;
      }
      #mp-root .cf-hd {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 6px;
        margin-bottom: 6px;
      }
      #mp-root .cf-hd-lbl {
        font-size: 13px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--mut, #b3b3b3);
      }
      #mp-root .cf-stage {
        position: relative;
        height: 214px;
        perspective: 960px;
        transform-style: preserve-3d;
        overflow: hidden;
        touch-action: pan-y;
        user-select: none;
      }
      #mp-root .cf-card {
        position: absolute;
        left: 50%;
        top: 12px;
        width: 158px;
        height: 158px;
        margin-left: -79px;
        border-radius: 18px;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.22);
        box-shadow: 0 10px 22px rgba(0, 0, 0, 0.36);
        background: var(--card, rgba(255, 255, 255, 0.08));
        transform-origin: center center;
        will-change: transform, opacity;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
        transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease;
        cursor: pointer;
      }
      #mp-root.rm .cf-card { transition: none !important; }
      #mp-root .cf-card img { width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
      #mp-root .cf-card-fb {
        width: 100%;
        height: 100%;
        display: grid;
        place-items: center;
        font-size: 42px;
        font-weight: 800;
        color: #fff;
        background: linear-gradient(135deg, var(--ac, #fa2d48), #3a1c71);
      }
      #mp-root .cf-arrow {
        position: absolute;
        top: 68px;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        z-index: 12;
        display: grid;
        place-items: center;
        color: #fff;
        background: rgba(20, 22, 28, 0.62);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.24);
        font-size: 18px;
        font-weight: 700;
      }
      #mp-root[data-theme="light"] .cf-arrow {
        background: rgba(255, 255, 255, 0.84);
        color: #111;
        border-color: rgba(15, 23, 42, 0.14);
      }
      #mp-root .cf-arrow.prev { left: 8px; }
      #mp-root .cf-arrow.next { right: 8px; }
      #mp-root .cf-cap {
        text-align: center;
        width: 100%;
        box-sizing: border-box;
        padding: 0 28px;
        margin-top: -26px;
        position: relative;
        z-index: 11;
        pointer-events: none;
      }
      #mp-root .cf-cap b {
        display: block;
        font-size: 15px;
        font-weight: 800;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #mp-root .cf-cap small {
        display: block;
        font-size: 12.5px;
        color: var(--mut, #b3b3b3);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #mp-root .nav-tab {
        position: absolute;
        top: 0;
        height: 100%;
        z-index: 1;
        color: rgba(255, 255, 255, 0.78);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        padding: 0;
        overflow: hidden;
        transition: color 0.18s ease;
      }
      #mp-root .nav-tab.is-active,
      #mp-root .nav-tab.on { color: #fff; }
      #mp-root .nav-tab svg { width: 22px; height: 22px; min-width: 19px; min-height: 19px; display: block; flex: none; }
      #mp-root .nav-tab svg:not([fill="none"]) { fill: currentColor; }
      #mp-root .nav-tab span { font-size: 10px; font-weight: 600; letter-spacing: 0.01em; line-height: 12px; overflow: hidden; white-space: nowrap; }

      /* Unified Blurred Long-Press Song Context Menu (matches Image 2) */
      .mp-lpm-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(6, 7, 10, 0.56);
        backdrop-filter: blur(7px) saturate(118%) brightness(0.55);
        -webkit-backdrop-filter: blur(7px) saturate(118%) brightness(0.55);
        opacity: 0;
        transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1);
        user-select: none;
        touch-action: none;
      }
      .mp-lpm-overlay.open { opacity: 1; }
      .mp-lpm-song {
        position: fixed;
        left: 16px;
        right: 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        border-radius: 18px;
        background: rgba(26, 26, 29, 0.90);
        border: 1px solid rgba(255, 255, 255, 0.12);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
        color: #fff;
        transform: scale(0.96);
        transition: transform 0.24s cubic-bezier(0.22, 1.2, 0.36, 1);
        max-width: 440px;
        margin: 0 auto;
        box-sizing: border-box;
      }
      .mp-lpm-overlay.open .mp-lpm-song { transform: scale(1); }
      .mp-lpm-song .cv { width: 48px; height: 48px; border-radius: 10px; flex: none; overflow: hidden; position: relative; }
      .mp-lpm-song .cv img.cv-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
      .mp-lpm-song-meta { flex: 1; min-width: 0; }
      .mp-lpm-song-meta b { display: block; font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #fff; }
      .mp-lpm-song-meta small { display: block; font-size: 12.5px; color: rgba(255, 255, 255, 0.68); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
      .mp-lpm-song-dur { flex: none; font-size: 12.5px; color: rgba(255, 255, 255, 0.64); font-variant-numeric: tabular-nums; }
      .mp-lpm-panel {
        position: fixed;
        width: min(272px, calc(100vw - 32px));
        border-radius: 26px;
        padding: 6px 0;
        background: rgba(24, 24, 28, 0.90);
        backdrop-filter: blur(8px) saturate(130%);
        -webkit-backdrop-filter: blur(8px) saturate(130%);
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.18);
        color: #fff;
        transform-origin: left bottom;
        transform: scale(0.84) translateY(8px);
        opacity: 0;
        transition: transform 0.24s cubic-bezier(0.22, 1.24, 0.36, 1), opacity 0.18s ease;
        overflow: hidden;
        box-sizing: border-box;
      }
      .mp-lpm-panel.from-top { transform-origin: left top; transform: scale(0.84) translateY(-8px); }
      .mp-lpm-overlay.open .mp-lpm-panel { transform: scale(1) translateY(0); opacity: 1; }
      .mp-lpm-top-actions {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding: 8px 10px 6px;
      }
      .mp-lpm-top-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 8px 4px;
        border-radius: 14px;
        border: 0;
        background: transparent;
        color: #fff;
        font: inherit;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        text-align: center;
      }
      .mp-lpm-top-btn svg, .mp-lpm-top-btn .ic { width: 22px; height: 22px; }
      .mp-lpm-top-btn:active { background: rgba(255, 255, 255, 0.12); }
      .mp-lpm-top-btn.is-liked { color: var(--ac, #ff375f); }
      .mp-lpm-divider { height: 1px; background: rgba(255, 255, 255, 0.09); margin: 4px 18px; }
      .mp-lpm-row {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 13px;
        padding: 11px 18px;
        border: 0;
        background: transparent;
        color: #fff;
        font: inherit;
        font-size: 15px;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
      }
      .mp-lpm-row:active { background: rgba(255, 255, 255, 0.10); }
      .mp-lpm-row svg, .mp-lpm-row .ic { width: 21px; height: 21px; flex: none; opacity: 0.94; }
      .mp-lpm-row-lbl { flex: 1; min-width: 0; line-height: 1.25; }
      .mp-lpm-row.danger { color: #ff6b81; }
      .mp-lpm-inline-btn {
        border: 0;
        background: transparent;
        color: #fff;
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        padding: 4px 6px;
        border-radius: 8px;
        cursor: pointer;
        flex: none;
      }
      .mp-lpm-inline-btn.danger { color: #ff6b81; }
      .mp-lpm-inline-btn:active { background: rgba(255, 255, 255, 0.14); }
      .mp-qbi-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin: 6px 0 8px;
      }
      .mp-qbi-tile {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0;
        padding-right: 10px;
        height: 56px;
        border-radius: 12px;
        overflow: hidden;
        background: var(--card, rgba(255, 255, 255, 0.08));
        border: 1px solid rgba(255, 255, 255, 0.06);
        cursor: pointer;
        text-align: left;
      }
      .mp-qbi-tile:active { transform: scale(0.975); }
      .mp-qbi-tile .cv { width: 56px; height: 56px; border-radius: 0; flex: none; }
      .mp-qbi-tile b {
        font-size: 13px;
        font-weight: 700;
        line-height: 1.2;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      #mp-root[data-theme="light"] .mp-qbi-tile { background: rgba(15, 23, 42, 0.06); border-color: rgba(15, 23, 42, 0.08); }

      #mp-root .dock-orb {
        position: absolute;
        bottom: 0;
        width: var(--orb-size);
        height: var(--orb-size);
        z-index: 15;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: #fff;
        padding: 0;
        opacity: 0;
        pointer-events: none;
      }
      #mp-root .ib { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; flex: none; transition: transform .2s, background .3s; }
      #mp-root .ib:active { transform: scale(.85); }

      #mp-root .pp { position: relative; width: 28px; height: 28px; display: grid; place-items: center; }
      #mp-root .pp svg { width: 24px; height: 24px; display: block; fill: currentColor; transition: transform .18s cubic-bezier(.22, .61, .36, 1); }
      #mp-root .pp.play svg { transform: translateX(1px); }

      #mp-root .full {
        position: absolute;
        inset: 0;
        z-index: 25;
        display: flex;
        flex-direction: column;
        padding: 10px 22px 18px;
        color: #fff;
        --mut: #fffa;
        --card: #ffffff26;
        background: #101014;
        opacity: 0;
        visibility: hidden;
        transition: opacity .22s ease, visibility 0s .22s;
        overflow: hidden;
        isolation: isolate;
        touch-action: pan-y;
      }
      #mp-root .full > *:not(.f-blur-bg):not(.glow):not(.f-glass):not(.scrim):not(.menu):not(.mp-port-canva-bg) {
        position: relative;
        z-index: 2;
      }
      #mp-root .full.open { opacity: 1; visibility: visible; transition: opacity .22s ease; }
      #mp-root .f-blur-bg {
        position: absolute;
        inset: -8%;
        z-index: 0;
        background-size: cover;
        background-position: center;
        transform: translate3d(0, 0, 0) scale(1.06);
        contain: layout style paint;
        filter: blur(10px) saturate(1.18) brightness(0.72);
        opacity: 0;
        transition: opacity .35s ease;
        pointer-events: none;
      }
      #mp-root .f-blur-bg::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(8, 10, 14, 0.14) 0%, rgba(8, 10, 14, 0.24) 55%, rgba(8, 10, 14, 0.44) 100%);
      }
      /* Match main player lyrics background 1:1 with Lock Screen lyrics depth & dominant vignette (GPU-optimized blur) */
      #mp-root .full[data-m="lyr"] .f-blur-bg {
        filter: blur(11px) saturate(1.16) brightness(0.46);
        will-change: opacity;
      }
      #mp-root .full[data-m="lyr"] .f-blur-bg::after {
        background: linear-gradient(180deg, rgba(6, 6, 10, 0.28) 0%, rgba(6, 6, 10, 0.20) 36%, rgba(6, 6, 10, 0.56) 76%, rgba(5, 5, 7, 0.84) 100%);
      }
      #mp-root:not([data-player-bg="solid"]):not([data-player-bg="gradient"]) .f-blur-bg.has-img { opacity: 1; }
      #mp-root:not([data-player-bg="solid"]):not([data-player-bg="gradient"]) .glow { opacity: 0.1; }
      #mp-root .full[data-m="lyr"]:has(.f-blur-bg.has-img) .glow { opacity: 0 !important; display: none !important; }
      #mp-root .glow {
        position: absolute;
        inset: -14%;
        z-index: 0;
        background:
          radial-gradient(circle at 22% 18%, var(--c1), transparent 58%),
          radial-gradient(circle at 80% 72%, var(--c2), transparent 62%),
          radial-gradient(circle at 50% 56%, color-mix(in srgb, var(--c1) 58%, var(--c2)), transparent 60%);
        filter: blur(10px);
        opacity: .84;
        pointer-events: none;
        transform: translateZ(0);
      }
      #mp-root .f-glass {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        opacity: 0;
        transition: opacity .28s ease;
      }
      #mp-root .full[data-port-canva="1"][data-land-canva="0"] > .hd > *:not(#art),
      #mp-root .full[data-port-canva="1"][data-land-canva="0"] > .mid,
      #mp-root .full[data-port-canva="1"][data-land-canva="0"] > .foot,
      #mp-root .full[data-port-canva="1"][data-land-canva="0"] > .grab {
        position: relative;
        z-index: 2 !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] > .f-glass {
        top: 30dvh;
        opacity: 1;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        background: linear-gradient(
          180deg,
          transparent 0%,
          rgba(0, 0, 0, 0.28) 20%,
          rgba(0, 0, 0, 0.74) 44%,
          #000000 66%,
          #000000 100%
        ) !important;
        -webkit-mask-image: none !important;
        mask-image: none !important;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] > .f-glass {
        top: 0;
        opacity: 0;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        background: transparent !important;
        -webkit-mask-image: none;
        mask-image: none;
      }
      #mp-root .grab { align-self: center; width: 44px; height: 5px; border-radius: 9px; background: rgba(255,255,255,0.68); margin: 4px 0; position: relative; z-index: 3; box-shadow: 0 1px 4px rgba(0,0,0,0.35); }
      #mp-root .pf { text-align: center; font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.88); margin: 4px 0 0; position: relative; z-index: 3; text-shadow: 0 1px 6px rgba(0,0,0,0.45); }
      #mp-root .hd { display: flex; align-items: center; gap: 14px; margin-top: 10px; position: relative; touch-action: pan-y; }
      #mp-root .full #art { width: 58px; height: 58px; border-radius: 12px; flex: none; box-shadow: 0 12px 30px #0005; touch-action: pan-y; }
      #mp-root .full #art img { -webkit-user-drag: none; user-select: none; pointer-events: none; }
      #mp-root .full[data-m="art"] > .hd {
        position: static !important;
        z-index: auto;
        flex-direction: column;
        align-items: stretch;
        gap: 6px;
        margin-top: auto;
        margin-bottom: 4px;
      }
      #mp-root .full[data-m="art"] .hd::after { display: none; }
      #mp-root .full[data-m="art"] #art {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        width: 100%;
        height: min(63vh, 122vw);
        max-height: 65vh;
        margin: 0;
        border-radius: 0;
        box-shadow: none;
        overflow: hidden;
        z-index: 0;
        background: color-mix(in srgb, var(--c1, #1a1a20) 55%, #0e0e12);
        -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 44%, rgba(0, 0, 0, 0.86) 62%, rgba(0, 0, 0, 0.36) 84%, transparent 100%);
        mask-image: linear-gradient(180deg, #000 0%, #000 44%, rgba(0, 0, 0, 0.86) 62%, rgba(0, 0, 0, 0.36) 84%, transparent 100%);
        transition: transform 0.36s var(--spring), opacity 0.28s ease;
      }
      #mp-root #art .mp-port-canva-vid {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        z-index: 2;
        opacity: 0;
        will-change: opacity;
        transform: translateZ(0);
        transition: opacity .24s ease;
        pointer-events: none;
      }
      #mp-root #art .mp-port-canva-vid.ready { opacity: 1; }
      #mp-root .full[data-m="art"] #art .mp-port-canva-vid {
        -webkit-mask-image: none;
        mask-image: none;
      }
      #mp-root .full[data-port-canva="1"] #art img.cv-img,
      #mp-root .full[data-port-canva="1"] #art .cv {
        opacity: 0 !important;
        visibility: hidden !important;
      }
      #mp-root .full[data-port-canva="1"] .glow {
        opacity: 0.68;
        transition: opacity .4s ease, background .7s ease;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] > .hd {
        position: static !important;
        z-index: auto !important;
        flex: none !important;
        min-height: 56px !important;
        padding-top: 4px !important;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] > .hd > *:not(#art),
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] > .mid,
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] > .foot,
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] > .grab {
        position: relative;
        z-index: 2 !important;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] #art {
        display: block !important;
        position: absolute !important;
        inset: 0 !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100% !important;
        height: 100% !important;
        max-height: none !important;
        border-radius: 0 !important;
        -webkit-mask-image: none !important;
        mask-image: none !important;
        z-index: 0 !important;
        pointer-events: none !important;
        overflow: hidden !important;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] #art::after {
        content: "" !important;
        display: block !important;
        position: absolute !important;
        inset: 0 !important;
        z-index: 2 !important;
        pointer-events: none !important;
        background: linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.2) 38%, rgba(0,0,0,0.5) 72%, rgba(0,0,0,0.78) 100%) !important;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] #art img.cv-img,
      #mp-root .full[data-m="lyr"][data-port-canva="1"][data-land-canva="0"] #art .mp-port-canva-vid {
        filter: blur(10px) saturate(1.16) brightness(0.50);
        transform: translate3d(0, 0, 0) scale(1.06);
        -webkit-mask-image: none;
        mask-image: none;
      }
      #mp-root .full[data-m="art"] .tx { margin-top: 0; padding-top: 4px; position: relative; z-index: 2; }
      #mp-root .full[data-m="art"] .tx h2 { font-size: 22px; text-shadow: 0 2px 10px rgba(0,0,0,0.38); }
      #mp-root .full[data-m="art"] .tx p { font-size: 17px; color: rgba(255,255,255,0.84); }
      #mp-root .full[data-m="art"] .mid { flex: none; height: 28px; min-height: 28px; margin-top: 2px; margin-bottom: 6px; opacity: 1; transform: none; z-index: 2; }
      #mp-root .full[data-m="art"] .cl { position: static; font-size: 16px; font-weight: 600; color: rgba(255,255,255,0.88); }
      #mp-root .full:not([data-m="art"]) .pf,
      #mp-root .full:not([data-m="art"]) .cl { display: none; }
      #mp-root .tx { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; position: relative; }
      #mp-root .tx > div { flex: 1; min-width: 0; }
      #mp-root .tx h2 { font-size: 21px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #mp-root .tx p { color: var(--mut); font-size: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #mp-root .rb { width: 42px; height: 42px; border-radius: 50%; background: var(--card); display: grid; place-items: center; flex: none; transition: transform .2s; }
      #mp-root .rb:active { transform: scale(.88); }
      #mp-root .rb.on svg { fill: #fff; }
      #mp-root .mid { flex: 1; min-height: 0; position: relative; margin-top: 6px; opacity: 0; transform: translateY(24px); transition: opacity .5s .1s, transform .5s .1s, margin-bottom .6s cubic-bezier(.2, .9, .2, 1); }
      #mp-root .full.open .mid,
      #mp-root .full.open .foot { opacity: 1; transform: none; }
      #mp-root .cl { position: absolute; left: 0; right: 0; bottom: 6px; font-size: 21px; font-weight: 700; color: var(--mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #mp-root .cl::after { content: " ›"; }
      #mp-root .pane { position: absolute; inset: 0; opacity: 0; pointer-events: none; transition: opacity .4s; }
      #mp-root .full[data-m="lyr"] .lyr,
      #mp-root .full[data-m="q"] .q { opacity: 1; pointer-events: auto; }
      #mp-root .lyr { box-sizing: border-box; width: 100%; max-width: 100%; overflow-y: auto; overflow-x: hidden; padding: 36% 18px 40% 2px; scrollbar-width: none; mask-image: linear-gradient(transparent, #000 14%, #000 82%, transparent); -webkit-mask-image: linear-gradient(transparent, #000 14%, #000 82%, transparent); }
      html[dir="rtl"] #mp-root .lyr { padding: 36% 2px 40% 18px; }
      #mp-root .lyr::-webkit-scrollbar { display: none; }
      #mp-root .ln { box-sizing: border-box; display: block; width: 100%; max-width: 100%; font-size: clamp(18px, 5.4vw, 27px); font-weight: 800; line-height: 1.24; letter-spacing: -.3px; padding: 11px 6px 11px 0; opacity: .32; overflow-wrap: break-word; word-wrap: break-word; word-break: break-word; white-space: normal; transform-origin: left center; transform: translate3d(0, 8px, 0) scale(0.95); contain: style; transition: opacity .34s cubic-bezier(.22, 1, .36, 1), transform .44s cubic-bezier(.22, 1.18, .36, 1); }
      html[dir="rtl"] #mp-root .ln { padding: 11px 0 11px 6px; transform-origin: right center; }
      #mp-root [data-lyr-size="sm"] .ln { font-size: clamp(15px, 4.3vw, 21px); padding: 9px 6px 9px 0; }
      #mp-root [data-lyr-size="lg"] .ln { font-size: clamp(21px, 6.2vw, 33px); line-height: 1.18; padding: 13px 6px 13px 0; }
      #mp-root .ln-og, #mp-root .ln-sub { max-width: 100%; overflow-wrap: break-word; word-break: break-word; }
      @keyframes mpLyrActivePop {
        0%   { transform: translate3d(0, 8px, 0) scale(0.95); }
        55%  { transform: translate3d(0, -1px, 0) scale(1.035); }
        100% { transform: translate3d(0, 0, 0) scale(1.02); }
      }
      #mp-root .ln.cur { opacity: 1; filter: none; transform: translate3d(0, 0, 0) scale(1.02); animation: mpLyrActivePop .42s cubic-bezier(.22, 1.18, .36, 1) both; }
      #mp-root [data-lyr-shine="1"] .ln.cur {
        color: #ffffff;
        text-shadow:
          0 0 calc(22px * var(--lyr-glow-mult, 0.55)) rgba(255, 255, 255, calc(0.82 * var(--lyr-glow-mult, 0.55))),
          0 0 calc(42px * var(--lyr-glow-mult, 0.55)) rgba(255, 255, 255, calc(0.45 * var(--lyr-glow-mult, 0.55))),
          0 3px 16px rgba(0, 0, 0, 0.34);
      }
      #mp-root .ln.past { opacity: .38; transform: translate3d(0, -4px, 0) scale(0.96); }
      #mp-root .ln.plain { opacity: .78; filter: none; transform: none; }
      /* Pulsing 4-dot instrumental break loader (replaces ♪... emojis) */
      @keyframes mpLyrDotWave {
        0%, 80%, 100% { transform: translate3d(0, 0, 0) scale(0.72); opacity: 0.36; }
        40%           { transform: translate3d(0, -6px, 0) scale(1.14); opacity: 1; }
      }
      .mp-lyr-dots {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        padding: 6px 2px;
        vertical-align: middle;
      }
      .mp-lyr-dots i {
        display: inline-block;
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #ffffff;
        animation: mpLyrDotWave 1.15s ease-in-out infinite;
        will-change: transform, opacity;
      }
      .mp-lyr-dots i:nth-child(2) { animation-delay: 0.14s; }
      .mp-lyr-dots i:nth-child(3) { animation-delay: 0.28s; }
      .mp-lyr-dots i:nth-child(4) { animation-delay: 0.42s; }
      .mp-lyr-dots.compact { gap: 7px; }
      .mp-lyr-dots.compact i { width: 9px; height: 9px; }
      /* Inline word/char spans — flicker-free on Android Adreno/Vulkan (no 40-span opacity transition thrash!) */
      #mp-root .ln span { display: inline; opacity: .38; transition: opacity .12s ease; }
      #mp-root .ln .mp-ch { display: inline; opacity: .38; transition: none; }
      #mp-root .ln.cur span.on,
      #mp-root .ln.cur .mp-ch.on,
      #mp-root .ln.past span,
      #mp-root .ln.past .mp-ch,
      #mp-root .ln.plain span,
      #mp-root .ln.plain .mp-ch { opacity: 1; color: #ffffff; }
      #mp-root [data-lyr-shine="1"] .ln.cur,
      #mp-root [data-lyr-shine="1"] .ln.cur span.on,
      #mp-root [data-lyr-shine="1"] .ln.cur .mp-ch.on {
        color: #ffffff;
        text-shadow:
          0 0 calc(20px * var(--lyr-glow-mult, 0.55)) rgba(255, 255, 255, calc(0.88 * var(--lyr-glow-mult, 0.55))),
          0 0 calc(40px * var(--lyr-glow-mult, 0.55)) rgba(255, 255, 255, calc(0.52 * var(--lyr-glow-mult, 0.55)));
      }
      /* Keep offscreen list rows & shelves lightweight for low RAM & steady >=60 FPS scrolling */
      #mp-root .row, #mp-root .q-drag-row {
        content-visibility: auto;
        contain-intrinsic-size: 62px;
      }
      #mp-root #app:has(.full.open) .liquid-dock {
        visibility: hidden;
      }
      html:has(#mp-lock-screen.open) #mp-root .glow {
        animation: none !important;
      }
      /* Low-end phone & low-battery (<20%) essential-only animation mode */
      html[data-low-battery="1"] .mp-skel-box,
      html[data-low-end="1"] .mp-skel-box { animation: none !important; }
      html[data-low-battery="1"] #mp-root .liquid-glass,
      html[data-low-battery="1"] #mp-root .dock-player {
        backdrop-filter: blur(8px) saturate(1.15) !important;
        -webkit-backdrop-filter: blur(8px) saturate(1.15) !important;
      }
      html[data-low-battery="1"] #mp-root *:not(.mp-tab-glide):not(.nav-indicator):not(.mp-btn-spin),
      html[data-low-battery="1"] #spn-shell *:not(.mp-tab-glide) {
        animation-duration: .12s !important;
        transition-duration: .12s !important;
      }
      html[data-low-battery="1"] #mp-root .glow,
      html[data-low-battery="1"] #mp-root [data-lyr-shine="1"] .ln.cur {
        text-shadow: none !important;
        filter: none !important;
      }
      html[data-low-end="1"] #mp-root .glow { filter: blur(10px) !important; }
      #mp-root.rm .ln span, #mp-root.rm .ln .mp-ch { transition: none !important; transform: none !important; }
      #mp-root .ln-og { display: block; line-height: 1.22; }
      #mp-root .ln-sub {
        display: block;
        font-size: 0.54em;
        font-weight: 500;
        line-height: 1.34;
        letter-spacing: 0.01em;
        margin-top: 4px;
        opacity: 0.72;
        color: rgba(255, 255, 255, 0.86);
        transition: opacity .26s ease, color .26s ease;
      }
      #mp-root .ln.cur .ln-sub { opacity: 0.94; color: #ffffff; text-shadow: none; }
      #mp-root .mp-bc-lyr-float {
        position: absolute;
        left: 4px;
        right: 4px;
        bottom: 16px;
        z-index: 8;
        display: none;
        align-items: center;
        justify-content: space-between;
        pointer-events: none !important;
        opacity: 0;
        visibility: hidden;
        transform: translateY(10px);
        transition: opacity .28s var(--spring), transform .28s var(--spring);
      }
      #mp-root .full.open[data-m="lyr"]:not(.fs) .mp-bc-lyr-float {
        display: flex;
        opacity: 1;
        visibility: visible;
        transform: none;
      }
      #mp-root .full[data-m="lyr"]:not(.fs) .lyr { padding-bottom: 86px; }
      #mp-root .mp-bc-lyr-btn {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        pointer-events: none !important;
        display: grid;
        place-items: center;
        color: rgba(255, 255, 255, 0.94);
        background: rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
        transition: transform .2s var(--spring), background .22s ease, color .22s ease;
      }
      #mp-root .full.open[data-m="lyr"]:not(.fs) .mp-bc-lyr-btn {
        pointer-events: auto !important;
      }
      #mp-root .mp-bc-lyr-btn:active { transform: scale(0.9); }
      #mp-root .mp-bc-lyr-btn.on { background: rgba(255, 255, 255, 0.94); color: #111111; }
      #mp-root .mp-bc-lyr-btn svg { width: 22px; height: 22px; }
      #mp-root .mp-bc-lyr-pill {
        pointer-events: none;
        font-size: 12px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.84);
        text-decoration: underline;
        text-underline-offset: 4px;
        text-decoration-color: rgba(255, 255, 255, 0.42);
        opacity: 0;
        transition: opacity .22s ease;
      }
      #mp-root .mp-bc-lyr-pill.show { opacity: 1; }
      #mp-root .mp-port-canva-bg {
        position: absolute;
        inset: 0;
        z-index: 0 !important;
        pointer-events: none;
        overflow: hidden;
        opacity: 0;
        transition: opacity .32s ease;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"].has-ready-vid .mp-port-canva-bg {
        opacity: 1;
      }
      #mp-root .full[data-m="lyr"][data-port-canva="1"] .glow {
        opacity: 0 !important;
        display: none !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] {
        background: #000000 !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] .f-blur-bg {
        background: #000000 !important;
        opacity: 1 !important;
        filter: none !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] .f-blur-bg::after {
        display: none !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] .glow {
        opacity: 0 !important;
        display: none !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] .mp-port-canva-bg {
        display: none !important;
        opacity: 0 !important;
      }
      #mp-root .mp-port-canva-bg::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.28) 38%, rgba(0,0,0,0.58) 72%, rgba(0,0,0,0.82) 100%);
        pointer-events: none;
        z-index: 1;
      }
      #mp-root .mp-port-canva-bg-vid {
        position: absolute;
        inset: -8%;
        width: 116%;
        height: 116%;
        object-fit: cover;
        filter: blur(10px) saturate(1.18) brightness(0.68);
        transform: translate3d(0, 0, 0) scale(1.06);
        opacity: 1;
        display: block;
      }
      /* Stop wasting GPU on hidden cover/foreground blur passes only once Lyrics video is ready */
      #mp-root .full[data-m="lyr"][data-port-canva="1"].has-ready-vid .f-blur-bg,
      #mp-root .full[data-m="lyr"][data-port-canva="1"] #art .mp-port-canva-vid,
      #mp-root .full[data-m="lyr"][data-port-canva="1"] #art img.cv-img {
        filter: none !important;
        opacity: 0 !important;
        display: none !important;
      }
      /* Disable hidden dock SVG/backdrop work while fullscreen player covers the screen */
      #mp-root #app:has(.full.open) .dock-orb,
      #mp-root #app:has(.full.open) .dock-nav-pill,
      #mp-root #app:has(.full.open) .dock-search-btn,
      #mp-root #app:has(.full.open) .dock-player {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] #art {
        position: absolute !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        max-height: 100% !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        overflow: hidden !important;
        background: #000000 !important;
        -webkit-mask-image: none !important;
        mask-image: none !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] #art::after {
        content: "" !important;
        display: block !important;
        position: absolute !important;
        inset: 0 !important;
        z-index: 2 !important;
        pointer-events: none !important;
        backdrop-filter: blur(6px) saturate(1.18) !important;
        -webkit-backdrop-filter: blur(6px) saturate(1.18) !important;
        background: linear-gradient(180deg, rgba(0,0,0,0) 34%, rgba(0,0,0,0.28) 54%, rgba(0,0,0,0.58) 76%, rgba(0,0,0,0.72) 100%) !important;
        -webkit-mask-image: linear-gradient(180deg, transparent 34%, rgba(0,0,0,0.68) 56%, #000 74%, #000 100%) !important;
        mask-image: linear-gradient(180deg, transparent 34%, rgba(0,0,0,0.68) 56%, #000 74%, #000 100%) !important;
      }
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] > .foot,
      #mp-root .full[data-m="art"][data-port-canva="1"][data-land-canva="0"] > .hd > *:not(#art) {
        position: relative !important;
        z-index: 4 !important;
      }
      #mp-root .full[data-port-canva="1"] #art .mp-port-canva-vid {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity .28s ease;
        z-index: 1;
        display: block;
      }
      #mp-root .full[data-port-canva="1"] #art .mp-port-canva-vid.ready { opacity: 1 !important; }
      #mp-root .full[data-m="art"][data-port-canva="1"] #art img.cv-img { opacity: 1 !important; transition: opacity .3s ease; }
      #mp-root .full[data-m="art"][data-port-canva="1"].has-ready-vid #art img.cv-img { opacity: 0 !important; visibility: hidden !important; }
      @keyframes mpMorphEnter {
        0% { opacity: 0.42; transform: translateY(10px) scale(0.978); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      #mp-root:not(.rm) .eq-morph-stage,
      #spn-shell:not(.rm) .eq-morph-stage { animation: mpMorphEnter .32s var(--spring) both; }
      #mp-root, #spn-shell { height: 100vh; height: 100svh; max-height: 100svh; max-width: 100%; overflow-x: hidden; overflow-x: clip; }
      #mp-root #app, #spn-shell #spn-app { height: 100vh; height: 100svh; max-height: 100svh; max-width: 100%; overflow-x: hidden; overflow-x: clip; }
      html:not([data-mp-ext-native="1"]):not([data-mp-ext-desktop="1"]),
      html:not([data-mp-ext-native="1"]):not([data-mp-ext-desktop="1"]) body {
        min-width: 0 !important;
        width: 100% !important;
        max-width: 100vw !important;
        overflow-x: hidden !important;
        overflow-x: clip !important;
      }
      #mp-root #scroll {
        padding-top: var(--safe-top, env(safe-area-inset-top, 0px)) !important;
        padding-left: calc(20px + var(--safe-left, env(safe-area-inset-left, 0px))) !important;
        padding-right: calc(20px + var(--safe-right, env(safe-area-inset-right, 0px))) !important;
        padding-bottom: calc(210px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))) !important;
      }
      .mp-search-tabs .mp-lyr-pill,
      .mp-search-tabs .spn-chip {
        padding: 7px 14px !important;
        border-radius: 999px !important;
        background: transparent !important;
        border-color: transparent !important;
        font-size: 13px !important;
        font-weight: 600 !important;
      }
      .mp-search-tabs .mp-lyr-pill.on,
      .mp-search-tabs .spn-chip.on {
        color: #fff !important;
      }
      #mp-root[data-theme="light"] .mp-search-tabs .mp-lyr-pill.on,
      #spn-shell[data-theme="light"] .mp-search-tabs .spn-chip.on {
        color: #111 !important;
      }
      html.kb-open #mp-root .liquid-dock,
      html.kb-open #spn-shell .bottom-nav { opacity: 0 !important; pointer-events: none !important; transform: translateY(24px) !important; }
      html.kb-open #mp-root .ch-modal,
      html.kb-open #spn-shell .spn-modal {
        padding-bottom: calc(var(--ime-inset, 0px) + 12px) !important;
        align-items: flex-end !important;
      }
      html.kb-open #mp-root .ch-modal-card,
      html.kb-open #spn-shell .spn-modal-card {
        max-height: calc(100dvh - var(--ime-inset, 0px) - 34px) !important;
        overflow-y: auto !important;
      }
      html.kb-open #mp-root #scroll {
        padding-bottom: calc(var(--ime-inset, 0px) + 96px) !important;
      }
      #mp-root .mp-land-canva,
      #mp-root .mp-land-canva-bg { display: none; }
      #mp-root .bt .ib.unavail,
      #mp-root .bt .ib:disabled {
        opacity: 0.32 !important;
        cursor: not-allowed;
        filter: grayscale(0.7);
      }
      @media (orientation: landscape) and (min-width: 560px) {
        #mp-root,
        #mp-root #app,
        #spn-shell #spn-app {
          max-width: 100% !important;
          width: 100% !important;
          height: 100% !important;
          margin: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
        #mp-root .st-page {
          width: 100%;
          max-width: 720px;
          margin-inline: auto;
        }
        #mp-root #scroll {
          padding: 10px 28px 18px;
        }
        #mp-root #view header {
          margin: 4px 0 8px;
          padding: 10px 0 8px;
        }
        #mp-root #view header h1 {
          font-size: 26px;
        }
        #mp-root .pc {
          width: 174px;
          aspect-ratio: 1;
          border-radius: 16px;
        }
        #mp-root .pc p { left: 12px; right: 12px; bottom: 10px; }
        #mp-root .pc b { font-size: 14.5px; }
        #mp-root .pc small { font-size: 12px; }
        #mp-root #view .hs {
          margin: 0 -28px;
          padding: 0 28px;
        }
        #mp-root #view .hs.sq {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(144px, 1fr));
          gap: 14px;
          overflow: visible;
          margin: 8px 0 0;
          padding: 0;
        }
        #mp-root #view .hs.sq > * {
          width: auto;
        }
        #mp-root .cf-stage {
          height: min(170px, 44vh);
        }
        #mp-root .ch-pl-hero {
          margin: 0 -28px 12px;
          padding: 10px 28px 14px;
        }
        #mp-root .ch-pl-cover {
          width: min(124px, 28vh);
          margin: 0 auto 8px;
        }
        #mp-root .ch-art-pic {
          width: min(118px, 28vh);
          height: min(118px, 28vh);
        }
        #mp-root .liquid-dock {
          left: 0;
          right: 0;
          margin-inline: auto;
          bottom: calc(8px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
          width: min(460px, calc(100% - var(--safe-left, 0px) - var(--safe-right, 0px) - 32px));
          max-width: 460px !important;
          transform: none;
        }
        #mp-root .ch-modal-card {
          max-height: 88vh;
          max-width: min(560px, 86vw);
        }
        #mp-root .full {
          padding: 6px 24px 8px;
        }
        #mp-root .full .pf { display: none; }
        #mp-root .full .grab { margin: 2px 0; }
        #mp-root .full .tx h2 { font-size: 18px; }
        #mp-root .full .tx p { font-size: 14px; }
        #mp-root .full .rb { width: 36px; height: 36px; }
        #mp-root .full .ctl { margin: 4px 0 4px; }
        #mp-root .full .ctl .ib { width: 46px; height: 46px; }
        #mp-root .full .ctl .ic { width: 28px; height: 28px; }
        #mp-root .full .ctl .pp { width: 34px; height: 34px; }
        #mp-root .full .ctl .pp svg { width: 26px; height: 26px; }
        #mp-root .full .vr { display: none; }
        #mp-root .full .bt { margin-top: 2px; }
        #mp-root .full .bt .ib { width: 36px; height: 36px; }
        #mp-root .full .dev { display: none !important; }
        #mp-root .full .mp-port-canva-bg,
        #mp-root .full #art .mp-port-canva-vid {
          display: none !important;
          opacity: 0 !important;
        }
        #mp-root .full[data-land-canva="0"][data-m="art"] {
          display: grid;
          grid-template-columns: minmax(226px, 48vh) 1fr;
          grid-template-rows: auto 1fr auto;
          column-gap: 24px;
        }
        #mp-root .full[data-land-canva="0"][data-m="art"] .grab { grid-column: 1 / -1; justify-self: center; }
        #mp-root .full[data-land-canva="0"][data-m="art"] > .hd {
          position: relative !important;
          grid-row: 2 / span 2;
          grid-column: 1;
          justify-content: center;
          align-items: center;
          margin: 0 !important;
          padding: 0 !important;
        }
        #mp-root .full[data-land-canva="0"][data-m="art"] #art {
          position: relative !important;
          top: auto !important;
          left: auto !important;
          right: auto !important;
          width: min(100%, 54vh) !important;
          height: auto !important;
          aspect-ratio: 1;
          border-radius: var(--ui-card-r, 18px) !important;
          -webkit-mask-image: none !important;
          mask-image: none !important;
          box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
        }
        #mp-root .full[data-land-canva="0"][data-m="art"] .tx {
          width: 100%;
          margin-top: 6px;
        }
        #mp-root .full[data-land-canva="0"][data-m="art"] .mid { display: none !important; }
        #mp-root .full[data-land-canva="0"][data-m="art"] .foot {
          grid-column: 2;
          grid-row: 2 / span 2;
          align-self: center;
        }
        #mp-root .full[data-land-canva="0"]:not([data-m="art"]) {
          display: grid;
          grid-template-columns: 38vw 1fr;
          grid-template-rows: auto auto 1fr;
          column-gap: 22px;
        }
        #mp-root .full[data-land-canva="0"]:not([data-m="art"]) .grab { grid-column: 1 / -1; justify-self: center; }
        #mp-root .full[data-land-canva="0"]:not([data-m="art"]) > .hd { grid-column: 1; grid-row: 2; margin: 4px 0 0 !important; }
        #mp-root .full[data-land-canva="0"]:not([data-m="art"]) .foot { grid-column: 1; grid-row: 3; align-self: end; }
        #mp-root .full[data-land-canva="0"]:not([data-m="art"]) .mid { grid-column: 2; grid-row: 2 / span 2; margin: 0 !important; height: auto !important; }
        #mp-root .full[data-land-canva="1"] {
          display: grid;
          grid-template-columns: 46vw 1fr;
          grid-template-rows: auto 1fr auto auto;
          column-gap: 24px;
          padding: 8px 26px 14px;
        }
        #mp-root .full[data-land-canva="1"][data-canva-side="right"] {
          grid-template-columns: 1fr 46vw;
        }
        #mp-root .full[data-land-canva="1"] .grab {
          grid-column: 1 / -1;
          grid-row: 1;
          justify-self: center;
          margin: 2px auto 0;
          z-index: 5;
        }
        #mp-root .full[data-land-canva="1"] > .f-blur-bg,
        #mp-root .full[data-land-canva="1"] > .glow,
        #mp-root .full[data-land-canva="1"] > .f-glass,
        #mp-root .full[data-land-canva="1"] > .mp-port-canva-bg {
          opacity: 0 !important;
          display: none !important;
        }
        #mp-root .full[data-land-canva="1"] > .hd {
          position: relative !important;
          grid-column: 1;
          grid-row: 3;
          align-self: end;
          flex-direction: row !important;
          align-items: center !important;
          margin: 0 0 6px !important;
          padding: 0 !important;
          z-index: 4;
        }
        #mp-root .full[data-land-canva="1"][data-canva-side="right"] > .hd { grid-column: 2; }
        #mp-root .full[data-land-canva="1"] #art {
          display: none !important;
        }
        #mp-root .full[data-land-canva="1"] .tx { margin-top: 0 !important; padding-top: 0 !important; }
        #mp-root .full[data-land-canva="1"] .tx h2 { font-size: 17px !important; }
        #mp-root .full[data-land-canva="1"] .tx p { font-size: 13px !important; }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva-bg {
          display: block;
          position: absolute !important;
          inset: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          pointer-events: none;
          z-index: 0 !important;
        }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva-bg img.canva-bg-poster {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          filter: blur(8px) saturate(1.16) brightness(0.56);
          transform: translate3d(0, 0, 0) scale(1.08);
          z-index: 0;
          display: block;
        }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva-bg video {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          filter: blur(8px) saturate(1.18) brightness(0.60);
          transform: translate3d(0, 0, 0) scale(1.08);
          z-index: 1;
          display: block;
        }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva-bg::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, rgba(6, 8, 12, 0.20) 0%, rgba(6, 8, 12, 0.48) 56%, rgba(4, 6, 10, 0.72) 100%);
          z-index: 2;
        }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva {
          display: block;
          position: absolute !important;
          top: 0;
          bottom: 0;
          left: 0;
          width: 58%;
          height: 100%;
          border-radius: 0;
          overflow: hidden;
          background: transparent;
          border: 0;
          box-shadow: none;
          pointer-events: none;
          z-index: 1 !important;
          -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 42%, rgba(0, 0, 0, 0.72) 68%, transparent 96%);
          mask-image: linear-gradient(90deg, #000 0%, #000 42%, rgba(0, 0, 0, 0.72) 68%, transparent 96%);
        }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva::after {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 46%;
          background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.76));
          z-index: 2;
        }
        #mp-root .full[data-land-canva="1"][data-canva-side="right"] > .mp-land-canva {
          left: auto;
          right: 0;
          -webkit-mask-image: linear-gradient(270deg, #000 0%, #000 42%, rgba(0, 0, 0, 0.72) 68%, transparent 96%);
          mask-image: linear-gradient(270deg, #000 0%, #000 42%, rgba(0, 0, 0, 0.72) 68%, transparent 96%);
        }
        #mp-root .full[data-land-canva="1"] > .mp-land-canva video {
          position: relative;
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          z-index: 1;
        }
        #mp-root .full[data-land-canva="1"] > .hd,
        #mp-root .full[data-land-canva="1"] .foot,
        #mp-root .full[data-land-canva="1"] .grab,
        #mp-root .full[data-land-canva="1"] .mp-land-canva-badge {
          transition: opacity 0.45s ease, transform 0.45s ease;
        }
        #mp-root .full[data-land-canva="1"].fs > .hd,
        #mp-root .full[data-land-canva="1"].fs .foot,
        #mp-root .full[data-land-canva="1"].fs .grab,
        #mp-root .full[data-land-canva="1"].fs .mp-land-canva-badge {
          opacity: 0 !important;
          pointer-events: none !important;
        }
        #mp-root .full[data-land-canva="1"].fs .foot {
          opacity: 0 !important;
          transform: none !important;
          margin-bottom: 0 !important;
          pointer-events: none !important;
        }
        #mp-root .full[data-land-canva="1"] .mid {
          grid-row: 1 / -1;
          grid-column: 2;
          margin: 0 !important;
          min-height: 0 !important;
          height: auto !important;
          flex: 1 !important;
          z-index: 4;
          opacity: 1 !important;
          transform: none !important;
        }
        #mp-root .full[data-land-canva="1"][data-canva-side="right"] .mid { grid-column: 1; }
        #mp-root .full[data-land-canva="1"]:not([data-m="q"]) .lyr { opacity: 1 !important; pointer-events: auto !important; padding: 14% 18px 130px 4px !important; }
        #mp-root .full[data-land-canva="1"][data-m="q"] .lyr { opacity: 0 !important; pointer-events: none !important; display: none !important; }
        #mp-root .full[data-land-canva="1"][data-m="q"] .q { opacity: 1 !important; pointer-events: auto !important; z-index: 5 !important; }
        #mp-root .full[data-land-canva="1"] .ln { font-size: clamp(16px, 2.3vw, 22px); padding: 7px 6px 7px 0; }
        #mp-root .full[data-land-canva="1"] .cl { display: none !important; }
        #mp-root .full[data-land-canva="1"] .foot {
          grid-column: 1;
          grid-row: 4;
          position: static !important;
          transform: none !important;
          will-change: opacity !important;
          contain: none !important;
          filter: none !important;
          backdrop-filter: none !important;
          z-index: 4;
          gap: 6px;
        }
        #mp-root .full[data-land-canva="1"] .foot .vr { display: none !important; }
        #mp-root .full[data-land-canva="1"] .foot .ctl { gap: 18px; justify-content: flex-start; }
        #mp-root .full[data-land-canva="1"] .foot .bt { position: absolute; right: 22px; bottom: 14px; width: auto; gap: 8px; z-index: 5; }
        #mp-root .full[data-land-canva="1"][data-canva-side="right"] .foot { grid-column: 2; }
        #mp-root .full[data-land-canva="1"][data-canva-side="right"] .foot .bt { right: auto; left: 22px; }
        #mp-root .full[data-land-canva="1"] .mp-bc-lyr-float { bottom: 66px; left: 8px; right: 16px; justify-content: flex-end; gap: 10px; }
        #mp-root .full[data-land-canva="1"] .mp-bc-lyr-pill {
          background: rgba(8, 10, 14, 0.72);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          text-decoration: none;
          font-size: 11px;
        }
        #mp-root .full[data-land-canva="1"].fs .mp-bc-lyr-float { display: none !important; opacity: 0 !important; pointer-events: none !important; }
        #mp-root .full[data-land-canva="1"] .mp-land-canva-badge { top: 14px; bottom: auto; }
        #mp-root .mp-land-canva video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        #mp-root .mp-land-canva-badge {
          position: absolute;
          left: 14px;
          bottom: 14px;
          z-index: 3;
          padding: 4px 10px;
          border-radius: 99px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.04em;
          background: rgba(0, 0, 0, 0.56);
          backdrop-filter: blur(10px);
          color: #fff;
        }
      }
      #mp-root .cr { display: inline-block; margin-top: 16px; font-size: 13px; text-decoration: underline; color: var(--mut); }
      .mp-lyr-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; margin-bottom: 10px; }
      .mp-lyr-pill { padding: 6px 11px; border-radius: 99px; background: rgba(255, 255, 255, .12); color: #fff; font-size: 12px; font-weight: 600; border: 1px solid rgba(255, 255, 255, .14); cursor: pointer; }
      .mp-lyr-pill.on { background: #1ed760; color: #000; border-color: #1ed760; }
      #mp-root .ch-modal-glass .mp-lyr-pill {
        padding: 6px 12px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.09);
        border: 1px solid rgba(255, 255, 255, 0.22);
        color: rgba(255, 255, 255, 0.92);
        font-size: 12px;
        font-weight: 600;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease;
      }
      #mp-root .ch-modal-glass .mp-lyr-pill:active { transform: scale(0.95); }
      #mp-root .ch-modal-glass .mp-lyr-pill.on {
        background: rgba(30, 215, 96, 0.24);
        border-color: rgba(30, 215, 96, 0.65);
        color: #6ee7b7;
      }
      #mp-root[data-theme="light"] .ch-modal-glass .mp-lyr-pill {
        background: rgba(0, 0, 0, 0.06);
        border-color: rgba(0, 0, 0, 0.16);
        color: #14151a;
      }
      /* Double-tap album cover heart burst */
      @keyframes mpHeartBurst {
        0%   { transform: translate(-50%, -50%) scale(0.35); opacity: 0; }
        22%  { transform: translate(-50%, -50%) scale(1.18); opacity: 0.98; }
        55%  { transform: translate(-50%, -50%) scale(0.98); opacity: 0.96; }
        100% { transform: translate(-50%, -50%) scale(1.42); opacity: 0; }
      }
      .mp-heart-burst {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 84px;
        height: 84px;
        z-index: 9;
        pointer-events: none;
        color: #ff375f;
        filter: drop-shadow(0 8px 26px rgba(255, 55, 95, 0.58));
        animation: mpHeartBurst 0.68s cubic-bezier(.22, 1.25, .36, 1) forwards;
        will-change: transform, opacity;
      }
      .mp-heart-burst svg { width: 100%; height: 100%; fill: currentColor; }
      /* Suspend ALL CSS animations while app is backgrounded/minimized */
      html[data-app-hidden="1"] * {
        animation-play-state: paused !important;
      }
      #mp-root .ch-lyr-empty { padding: 48px 8px; text-align: center; font-size: 16px; }
      #mp-root .q { overflow-y: auto; scrollbar-width: none; padding-bottom: 24px; }
      #mp-root .q::-webkit-scrollbar { display: none; }
      #mp-root .q .row small { color: var(--mut); }
      #mp-root .qh { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: nowrap; }
      #mp-root .qh button:not(.q-clear-top) { width: 42px; height: 42px; border-radius: 50%; background: var(--card); border: 1px solid rgba(255,255,255,0.12); display: inline-flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.78); padding: 0; flex: none; position: relative; transition: transform .15s ease, background .2s ease, color .2s ease, border-color .2s ease; }
      #mp-root .qh button:not(.q-clear-top):active { transform: scale(.9); }
      #mp-root .qh button:not(.q-clear-top) svg { width: 20px; height: 20px; }
      #mp-root .qh .on { background: color-mix(in srgb, var(--ac, #1ed760) 18%, rgba(255,255,255,0.06)); color: var(--ac, #1ed760); border-color: color-mix(in srgb, var(--ac, #1ed760) 50%, transparent); }
      #mp-root .qh [data-q-shuf="smart"].on { background: rgba(74, 163, 255, 0.18); color: #4aa3ff; border-color: rgba(74, 163, 255, 0.5); }
      #mp-root .q-clear-top { padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.02em; text-transform: none; color: rgba(255,255,255,0.92); background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.2); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); flex: none; transition: transform .12s ease, opacity .15s ease, background .15s ease; }
      #mp-root .q-clear-top:active { transform: scale(0.94); background: rgba(255,255,255,0.2); }
      #mp-root .q-clear-top:disabled { opacity: 0.35; pointer-events: none; }
      #mp-root .q-sec-hd { font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: rgba(255,255,255,0.68); margin: 4px 2px 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      #mp-root .q-sec-divider { height: 1px; background: linear-gradient(90deg, rgba(255,255,255,0.10), rgba(255,255,255,0.34), rgba(255,255,255,0.10)); margin: 12px 2px 14px; border-radius: 1px; }
      #mp-root .q-clear-foot { display: block; width: 100%; margin-top: 14px; padding: 12px 18px; border-radius: 999px; text-align: center; font-size: 14px; font-weight: 700; color: rgba(255,255,255,0.92); background: rgba(255,255,255,0.11); border: 1px solid rgba(255,255,255,0.18); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); transition: transform .14s ease, opacity .18s ease, background .18s ease; }
      #mp-root .q-clear-foot:active { transform: scale(0.97); background: rgba(255,255,255,0.18); }
      #mp-root .q-clear-foot:disabled { opacity: 0.38; pointer-events: none; }
      #mp-root[data-theme="light"] .q-sec-hd { color: rgba(0,0,0,0.58); }
      #mp-root[data-theme="light"] .q-clear-top { color: #111; background: rgba(0,0,0,0.08); border-color: rgba(0,0,0,0.14); }
      #mp-root[data-theme="light"] .q-sec-divider { background: linear-gradient(90deg, rgba(0,0,0,0.06), rgba(0,0,0,0.24), rgba(0,0,0,0.06)); }
      #mp-root[data-theme="light"] .q-clear-foot { color: #111; background: rgba(0,0,0,0.06); border-color: rgba(0,0,0,0.12); }
      #spn-shell .spnq-sec-divider { height: 1px; background: linear-gradient(90deg, rgba(255,255,255,0.08), rgba(255,255,255,0.28), rgba(255,255,255,0.08)); margin: 12px 0; }
      #spn-shell[data-theme="light"] .spnq-sec-divider { background: linear-gradient(90deg, rgba(0,0,0,0.06), rgba(0,0,0,0.20), rgba(0,0,0,0.06)); }
      #spn-shell .spnq-clear-top { padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; color: #ffffff; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.2); flex: none; }
      #spn-shell[data-theme="light"] .spnq-clear-top { color: #111111; background: rgba(0,0,0,0.07); border-color: rgba(0,0,0,0.15); }
      #spn-shell .spnq-clear-foot { display: block; width: 100%; margin: 16px 0 8px; padding: 12px 18px; border-radius: 999px; text-align: center; font-size: 13.5px; font-weight: 700; color: rgba(255,255,255,0.92); background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.18); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
      #spn-shell[data-theme="light"] .spnq-clear-foot { color: #111; background: rgba(0,0,0,0.06); border-color: rgba(0,0,0,0.14); }
      #mp-root .ib { transition: transform .2s cubic-bezier(.22, 1.12, .36, 1), background .18s ease, color .18s ease, opacity .18s ease; }
      #mp-root .ib:active { transform: scale(.9); }
      #mp-root .foot { opacity: 0; transform: translateY(30px); transition: opacity .32s ease, transform .36s var(--spring), margin-bottom .42s cubic-bezier(.22, 1, .36, 1); }
      #mp-root .bar { height: 5px; border-radius: 9px; background: var(--card); overflow: visible; cursor: pointer; touch-action: none; transition: transform .2s cubic-bezier(.22, 1.12, .36, 1); position: relative; }
      #mp-root .bar::before { content: ""; position: absolute; left: 0; right: 0; top: -13px; bottom: -13px; }
      #mp-root .bar.hot { transform: scaleY(1.65); }
      #mp-root .fill { position: absolute; inset: 0; background: #fffe; transform-origin: left; transform: scaleX(0); border-radius: 9px; }
      #mp-root .tm { display: flex; justify-content: space-between; font-size: 13px; color: var(--mut); margin-top: 7px; font-variant-numeric: tabular-nums; }
      #mp-root .ctl { display: flex; justify-content: space-around; align-items: center; margin: 14px 0 18px; }
      #mp-root .ctl .ib { width: 72px; height: 72px; }
      #mp-root .ctl .ic { width: 42px; height: 42px; }
      #mp-root .ctl .pp { width: 46px; height: 46px; }
      #mp-root .ctl .pp svg { width: 38px; height: 38px; }
      #mp-root .vr { display: flex; align-items: center; gap: 12px; margin: 6px 0 14px; }
      #mp-root .vr .ic { width: 20px; height: 20px; opacity: .7; }
      #mp-root .vr .bar { flex: 1; }
      #mp-root .bt { display: flex; justify-content: space-around; align-items: center; }
      #mp-root .bt .ib { position: relative; color: rgba(255,255,255,0.72); background: transparent; }
      #mp-root .bt .ib svg { width: 21px; height: 21px; }
      #mp-root .bt #bl.on, #mp-root .bt #bq.on { background: rgba(255,255,255,0.92); color: #111; }
      #mp-root .bt #bshuf.on, #mp-root .bt #brep.on { background: transparent; color: var(--ac, #1ed760); }
      #mp-root .bt #bshuf[data-shuf-mode="smart"].on { color: #4aa3ff; }
      #mp-root .bt #bshuf.on::after, #mp-root .bt #brep.on::after {
        content: '';
        position: absolute;
        bottom: 3px;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: currentColor;
      }
      #mp-root .dev { text-align: center; font-size: 13px; color: var(--mut); margin-top: 6px; }
      #mp-root .toast { position: absolute; left: 50%; bottom: 110px; transform: translate(-50%, 20px); background: rgba(28, 28, 32, 0.94); color: #fff; padding: 10px 16px; border-radius: 99px; font-size: 14px; opacity: 0; transition: .35s; z-index: 40; pointer-events: none; max-width: 90%; display: flex; align-items: center; gap: 10px; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 10px 26px rgba(0,0,0,0.45); }
      #mp-root .toast.s { opacity: 1; transform: translate(-50%, 0); }
      #mp-root .toast.s.has-action { pointer-events: auto; }
      #mp-root .toast-msg { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
      #mp-root .toast-act { background: #1ed760; color: #000; border: 0; border-radius: 99px; padding: 5px 12px; font-size: 12.5px; font-weight: 800; flex: none; cursor: pointer; pointer-events: auto; }

      #mp-root .so { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
      #mp-root #star svg { fill: none; }
      #mp-root #star.on svg { fill: #fff; animation: mp-pop .45s; }
      @keyframes mp-pop { 40% { transform: scale(1.35); } }
      #mp-root #more .sh { display: none; }
      #mp-root .fs #more .d { display: none; }
      #mp-root .fs #more .sh { display: block; }
      #mp-root .full.fs .mid { margin-bottom: 0; }
      #mp-root .full.fs .foot { opacity: 0 !important; transform: translateY(28px) !important; margin-bottom: calc(var(--fh, 220px) * -1) !important; pointer-events: none !important; overflow: hidden !important; }
      #mp-root .full.fs .mp-bc-lyr-float { opacity: 0 !important; transform: translateY(18px) !important; pointer-events: none !important; }
      #mp-root .full[data-m="lyr"].fs .lyr { padding-top: 22% !important; padding-bottom: 44px !important; }
      #mp-root .full.fs .ln { opacity: .42; }
      #mp-root .full.fs .ln.cur { opacity: 1; }

      #mp-root .scrim { position: absolute; inset: 0; z-index: 20; background: #0006; opacity: 0; pointer-events: none; transition: opacity .25s; }
      #mp-root .menu-o .scrim { opacity: 1; pointer-events: auto; }
      #mp-root .menu {
        position: absolute;
        z-index: 21;
        right: 14px;
        top: 8%;
        width: min(310px, 82%);
        max-height: 86%;
        overflow-y: auto;
        border-radius: 28px;
        padding: 8px 6px;
        background: rgba(20, 22, 30, 0.92);
        -webkit-backdrop-filter: blur(22px) saturate(1.55);
        backdrop-filter: blur(22px) saturate(1.55);
        border: 1px solid rgba(255, 255, 255, 0.22);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.24);
        transform-origin: 100% 0;
        transform: scale(.86);
        opacity: 0;
        pointer-events: none;
        will-change: transform, opacity;
        contain: layout style;
        transition: transform .22s cubic-bezier(.2, .9, .2, 1), opacity .18s ease;
        scrollbar-width: none;
      }
      #mp-root .menu::-webkit-scrollbar { display: none; }
      #mp-root .menu-o .menu { transform: none; opacity: 1; pointer-events: auto; }
      #mp-root .mt3 { display: flex; padding: 14px 4px 10px; }
      #mp-root .mt3 button { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 15px; flex: 1; }
      #mp-root .mt3 .ic { width: 28px; height: 28px; }
      #mp-root .mt3 .on svg { fill: #fff; }
      #mp-root .mh { height: 1px; background: #fff3; margin: 4px 14px; }
      #mp-root .mi { display: flex; align-items: center; gap: 16px; width: 100%; padding: 13px 16px; border-radius: 16px; font-size: 18px; }
      #mp-root .mi:active { background: #fff2; }
      #mp-root .mi small { display: block; font-size: 13px; color: var(--mut); }
      #mp-root .mi .ic { width: 24px; height: 24px; }

      /* Clean Chordly helper modals (Settings, Equalizer, Playlist picker, Track options — shared identically across #mp-root & #spn-shell) */
      #mp-root .ch-banner, #spn-shell .ch-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 18px;
        background: var(--card);
        margin-bottom: 10px;
      }
      #mp-root .ch-btn, #spn-shell .ch-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 12px 18px;
        border-radius: 99px;
        background: var(--ac);
        color: #fff;
        font-weight: 700;
        font-size: 15px;
        text-align: center;
      }
      #mp-root .ch-btn.sec, #spn-shell .ch-btn.sec { background: var(--card); color: var(--fg); }
      #mp-root .ch-btn.danger, #spn-shell .ch-btn.danger { background: rgba(250, 45, 72, .16); color: var(--ac); }
      #mp-root .ch-modal {
        position: absolute;
        inset: 0;
        z-index: 30;
        background: rgba(0, 0, 0, .58);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 12px;
        opacity: 0;
        pointer-events: none;
        transition: opacity .2s ease;
      }
      #mp-root .ch-modal.open { opacity: 1; pointer-events: auto; }
      #mp-root .ch-modal.ch-modal-full {
        padding: 0;
        align-items: stretch;
        background: var(--bg, #0b0c10);
        z-index: 60;
      }
      #mp-root .ch-modal.ch-modal-full .ch-modal-card {
        max-height: 100%;
        height: 100%;
        border-radius: 0;
        border: 0;
        box-shadow: none;
        background: var(--bg, #0b0c10);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
        padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 16px) 18px calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 28px);
      }
      #mp-root[data-theme="light"] .ch-modal.ch-modal-full,
      #mp-root[data-theme="light"] .ch-modal.ch-modal-full .ch-modal-card {
        background: #f6f7fb;
        color: #14151a;
      }
      #mp-root .ch-modal.ch-modal-center {
        align-items: center !important;
        justify-content: center !important;
        padding: 20px 18px !important;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        background: rgba(4, 5, 10, 0.56);
      }
      #mp-root .ch-modal.ch-modal-center .ch-modal-card {
        width: min(410px, 100%);
        max-height: min(82vh, 660px);
        border-radius: 28px;
        transform: scale(0.91) translate3d(0, 6px, 0);
        opacity: 0;
        transition: transform .24s cubic-bezier(.22, 1.24, .36, 1), opacity .18s ease;
      }
      #mp-root .ch-modal.ch-modal-center.open .ch-modal-card {
        transform: scale(1) translate3d(0, 0, 0);
        opacity: 1;
      }
      #mp-root .ch-modal.ch-modal-glass .ch-modal-card {
        background: linear-gradient(160deg, rgba(34, 38, 50, 0.84), rgba(16, 18, 26, 0.78));
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 12px), 14px)) saturate(165%) brightness(1.06);
        backdrop-filter: blur(min(var(--lg-blur-px, 12px), 14px)) saturate(165%) brightness(1.06);
        border: 0;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.40),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.18),
          inset 0 0 18px rgba(255, 255, 255, 0.05),
          0 28px 68px rgba(0, 0, 0, 0.62);
      }
      #mp-root[data-theme="light"] .ch-modal.ch-modal-glass .ch-modal-card {
        background: linear-gradient(160deg, rgba(248, 250, 255, 0.90), rgba(235, 238, 246, 0.86));
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.95),
          0 28px 68px rgba(15, 23, 42, 0.20);
      }
      #mp-root .ch-modal-card {
        width: 100%;
        max-height: 82%;
        overflow-y: auto;
        border-radius: 26px;
        padding: 18px;
        background: linear-gradient(155deg, rgba(28, 30, 40, 0.94), rgba(16, 17, 24, 0.92));
        -webkit-backdrop-filter: blur(12px) saturate(150%);
        backdrop-filter: blur(12px) saturate(150%);
        color: var(--fg);
        border: 1px solid rgba(255, 255, 255, 0.22);
        box-shadow: 0 24px 56px rgba(0, 0, 0, .62), inset 0 1px 0 rgba(255, 255, 255, 0.22);
        transform: translateY(18px);
        will-change: transform, opacity;
        transition: transform .22s cubic-bezier(.2, .9, .2, 1);
      }
      /* Hold-to-Delete tactile button (high specificity to beat #mp-root button resets) */
      #mp-root .mp-hold-del-btn {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 50px;
        border-radius: 999px;
        border: 1.5px solid rgba(255, 69, 88, 0.62);
        background: rgba(255, 69, 88, 0.16);
        color: #ff4558;
        font-family: inherit;
        font-size: 15px;
        font-weight: 700;
        overflow: hidden;
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        touch-action: none;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 20px rgba(225, 29, 72, 0.18);
      }
      #mp-root .mp-hold-del-fill {
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, #ff3b5c, #e11d48);
        transform-origin: left center;
        transform: scaleX(0);
        pointer-events: none;
        will-change: transform;
      }
      #mp-root .mp-hold-del-lbl {
        position: relative;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        width: 100%;
        height: 100%;
        color: #ff4558;
        font-size: 15px !important;
        font-weight: 700 !important;
        letter-spacing: 0.01em;
        transition: color 0.12s ease;
      }
      #mp-root .mp-hold-del-btn.holding .mp-hold-del-lbl { color: #ffffff; }
      /* Create New Playlist Floating Cards */
      .mp-create-opt {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 13px;
        padding: 13px 14px;
        border: 0;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.08);
        color: inherit;
        text-align: left;
        cursor: pointer;
        transition: transform 0.14s ease, background 0.14s ease;
      }
      .mp-create-opt:active { transform: scale(0.97); background: rgba(255, 255, 255, 0.14); }
      .mp-create-ic {
        width: 42px;
        height: 42px;
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.12);
        display: grid;
        place-items: center;
        flex: none;
      }
      .mp-create-ic svg { width: 20px; height: 20px; }
      .mp-create-opt b { display: block; font-size: 15px; font-weight: 650; }
      .mp-create-opt small { display: block; font-size: 12.5px; opacity: 0.66; margin-top: 2px; }
      .mp-pop-item.danger { color: #ff4558 !important; font-weight: 650; }
      .mp-skel-card {
        flex: none;
        width: 142px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .mp-skel-sq {
        width: 142px;
        height: 142px;
        border-radius: 12px;
      }
      #mp-root[data-theme="light"] .ch-modal-card {
        background: linear-gradient(155deg, rgba(252, 253, 255, 0.96), rgba(242, 244, 250, 0.94));
        color: #16161a;
        border-color: rgba(15, 23, 42, 0.14);
        box-shadow: 0 24px 56px rgba(0, 0, 0, .18), inset 0 1px 0 rgba(255, 255, 255, 0.98);
      }
      #mp-root .ch-modal.open .ch-modal-card { transform: none; }
      #mp-root .ch-mh { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
      #mp-root .ch-mh h2 { font-size: 20px; font-weight: 700; }
      #mp-root .ch-grp, #spn-shell .ch-grp { border-radius: 18px; background: var(--card); overflow: hidden; margin-bottom: 12px; }
      #mp-root .ch-modal-card .ch-grp, #spn-shell .spn-modal-card .ch-grp { background: rgba(255, 255, 255, 0.07); border: 1px solid rgba(255, 255, 255, 0.12); }
      #mp-root[data-theme="light"] .ch-modal-card .ch-grp, #spn-shell[data-theme="light"] .spn-modal-card .ch-grp { background: rgba(255, 255, 255, 0.62); border: 1px solid rgba(0, 0, 0, 0.07); }
      #mp-root .ch-li, #spn-shell .ch-li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: 100%;
        padding: 13px 16px;
        border-bottom: 1px solid #8882;
        font-size: 15.5px;
        text-align: left;
      }
      #mp-root .ch-li:last-child, #spn-shell .ch-li:last-child { border-bottom: 0; }
      #mp-root .ch-li small, #spn-shell .ch-li small { color: var(--mut); display: block; font-size: 13px; }
      #mp-root .ch-seg, #spn-shell .ch-seg { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: var(--card); margin-bottom: 12px; }
      #mp-root .ch-seg button, #spn-shell .ch-seg button { flex: 1; text-align: center; padding: 9px 6px; border-radius: 10px; font-size: 13px; font-weight: 600; color: var(--mut); }
      #mp-root .ch-seg button.on, #spn-shell .ch-seg button.on { background: var(--ac); color: #fff; }
      /* Minimalist Equalizer & Audio FX UI (scoped for #mp-root / #spn-shell button resets) */
      #mp-root .eq-sec-lbl, #spn-shell .eq-sec-lbl, .eq-sec-lbl { font-size: 12px; font-weight: 700; color: var(--mut, #a1a1aa); margin: 14px 2px 8px; display: flex; align-items: center; justify-content: space-between; letter-spacing: 0.02em; }
      #mp-root .eq-spatial-grid, #spn-shell .eq-spatial-grid, .eq-spatial-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
      #mp-root .eq-spatial-card, #spn-shell .eq-spatial-card, .eq-spatial-card { position: relative; padding: 14px 10px; border-radius: 14px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); display: flex; flex-direction: column; align-items: center; text-align: center; gap: 3px; color: var(--fg, #fff); transition: background .15s ease, border-color .15s ease, transform .12s ease; }
      #mp-root .eq-spatial-card:active, #spn-shell .eq-spatial-card:active { transform: scale(0.97); }
      #mp-root .eq-spatial-card.on, #spn-shell .eq-spatial-card.on { border-color: var(--ac, #fa2d48); background: color-mix(in srgb, var(--ac, #fa2d48) 16%, rgba(255,255,255,.08)); }
      #mp-root .eq-spatial-card b, #spn-shell .eq-spatial-card b { font-size: 13.5px; font-weight: 700; line-height: 1.2; color: var(--fg, #fff); }
      #mp-root .eq-spatial-card small, #spn-shell .eq-spatial-card small { font-size: 11px; color: var(--mut, #a1a1aa); line-height: 1.25; }
      #mp-root .eq-preset-grid, #spn-shell .eq-preset-grid, .eq-preset-grid { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 12px; }
      #mp-root .eq-preset-chip, #spn-shell .eq-preset-chip, .eq-preset-chip { padding: 7px 14px; border-radius: 999px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.14); color: var(--fg, #fff); font-size: 12.5px; font-weight: 600; transition: background .15s ease, color .15s ease, border-color .15s ease; }
      #mp-root .eq-preset-chip.on, #spn-shell .eq-preset-chip.on, .eq-preset-chip.on { background: var(--ac, #fa2d48); color: #ffffff; border-color: var(--ac, #fa2d48); }
      #mp-root .eq-tabs, #spn-shell .eq-tabs, .eq-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: rgba(255,255,255,.06); margin-bottom: 14px; }
      #mp-root .eq-tab, #spn-shell .eq-tab, .eq-tab { height: 34px; border-radius: 9px; font-size: 13px; font-weight: 600; color: var(--mut, #a1a1aa); transition: background .15s ease, color .15s ease; }
      #mp-root .eq-tab.on, #spn-shell .eq-tab.on { background: rgba(255,255,255,.16); color: #ffffff; }
      #mp-root .eq-curve-box, #spn-shell .eq-curve-box, .eq-curve-box { position: relative; border-radius: 16px; background: rgba(255,255,255,.045); border: 1px solid rgba(255,255,255,.10); padding: 12px 10px 10px; margin-bottom: 12px; touch-action: none; user-select: none; }
      #mp-root[data-theme="light"] .eq-curve-box, #spn-shell[data-theme="light"] .eq-curve-box { background: rgba(15,23,42,.04); border-color: rgba(15,23,42,.10); }
      #mp-root[data-theme="light"] .eq-preset-chip, #spn-shell[data-theme="light"] .eq-preset-chip { background: rgba(15,23,42,.06); border-color: rgba(15,23,42,.12); color: #14151a; }
      #mp-root[data-theme="light"] .eq-preset-chip.on, #spn-shell[data-theme="light"] .eq-preset-chip.on { background: var(--ac, #fa2d48); border-color: var(--ac, #fa2d48); color: #ffffff; }
      #mp-root[data-theme="light"] .eq-readout-pill, #spn-shell[data-theme="light"] .eq-readout-pill { background: rgba(15,23,42,.06); }
      #mp-root[data-theme="light"] .eq-readout-pill b, #spn-shell[data-theme="light"] .eq-readout-pill b { color: #14151a; }
      #mp-root .eq-svg, #spn-shell .eq-svg, .eq-svg { width: 100%; height: 196px; display: block; overflow: visible; touch-action: none; cursor: ns-resize; }
      #mp-root .eq-readout-row, #spn-shell .eq-readout-row, .eq-readout-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
      #mp-root .eq-readout-pill, #spn-shell .eq-readout-pill, .eq-readout-pill { display: flex; flex-direction: column; align-items: center; padding: 6px 4px; border-radius: 9px; background: rgba(255,255,255,.06); }
      #mp-root .eq-readout-pill b, #spn-shell .eq-readout-pill b, .eq-readout-pill b { font-size: 11.5px; font-weight: 700; color: var(--fg, #ffffff); font-variant-numeric: tabular-nums; }
      #mp-root .eq-readout-pill span, #spn-shell .eq-readout-pill span, .eq-readout-pill span { font-size: 10.5px; font-weight: 500; color: var(--mut, #a1a1aa); margin-top: 2px; }
      /* Full Settings Page with Dropdown Accordions, Sliding Toggles, Accent Swatches & Blurry Cover Option */
      #mp-root .st-page, #spn-shell .st-page, #tw-shell .st-page { padding: 6px 0 156px; }
      #mp-root .st-hdr, #spn-shell .st-hdr, #tw-shell .st-hdr { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; }
      #mp-root .st-back, #spn-shell .st-back, #tw-shell .st-back { width: 42px; height: 42px; border-radius: 50%; background: var(--card, rgba(255,255,255,.1)); display: grid; place-items: center; flex: none; color: inherit; }
      #mp-root .st-acc, #spn-shell .st-acc, #tw-shell .st-acc { border-radius: 22px; background: var(--card, rgba(255,255,255,.08)); margin-bottom: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,.09); }
      #mp-root .st-acc-hd, #spn-shell .st-acc-hd, #tw-shell .st-acc-hd { display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; padding: 18px 20px; text-align: left; color: inherit; min-height: 68px; }
      #mp-root .st-acc-hd > div, #spn-shell .st-acc-hd > div, #tw-shell .st-acc-hd > div { min-width: 0; flex: 1; }
      #mp-root .st-acc-hd b, #spn-shell .st-acc-hd b, #tw-shell .st-acc-hd b { display: block; font-size: 16.5px; font-weight: 700; line-height: 1.3; }
      #mp-root .st-acc-hd small, #spn-shell .st-acc-hd small, #tw-shell .st-acc-hd small { display: block; font-size: 13px; color: var(--mut, #b3b3b3); margin-top: 4px; line-height: 1.35; }
      #mp-root .st-acc-chev, #spn-shell .st-acc-chev, #tw-shell .st-acc-chev { width: 22px; height: 22px; display: grid; place-items: center; transition: transform .22s ease; color: var(--mut, #b3b3b3); flex: none; }
      #mp-root .st-acc.open .st-acc-chev, #spn-shell .st-acc.open .st-acc-chev, #tw-shell .st-acc.open .st-acc-chev { transform: rotate(180deg); color: var(--ac, #fa2d48); }
      #mp-root .st-acc-body, #spn-shell .st-acc-body, #tw-shell .st-acc-body { display: none; padding: 6px 18px 18px; border-top: 1px solid rgba(255,255,255,.08); }
      #mp-root .st-acc.open .st-acc-body, #spn-shell .st-acc.open .st-acc-body, #tw-shell .st-acc.open .st-acc-body { display: block; }
      #mp-root .st-row, #spn-shell .st-row, #tw-shell .st-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 15px 4px; min-height: 60px; border-bottom: 1px solid rgba(255,255,255,.08); text-align: left; color: inherit; background: transparent; border-left: 0; border-right: 0; border-top: 0; cursor: pointer; }
      #mp-root .st-row:last-child, #spn-shell .st-row:last-child, #tw-shell .st-row:last-child { border-bottom: 0; }
      #mp-root .st-row > div, #spn-shell .st-row > div, #tw-shell .st-row > div { min-width: 0; flex: 1; }
      #mp-root .st-row b, #spn-shell .st-row b, #tw-shell .st-row b { display: block; font-size: 15.5px; font-weight: 600; line-height: 1.3; }
      #mp-root .st-row small, #spn-shell .st-row small, #tw-shell .st-row small { display: block; font-size: 13px; color: var(--mut, #b3b3b3); margin-top: 4px; line-height: 1.38; }
      #mp-root .mp-tg, #spn-shell .mp-tg, #tw-shell .mp-tg { width: 50px; height: 28px; border-radius: 99px; background: rgba(140,140,150,.38); position: relative; transition: background .2s ease; flex: none; display: inline-block; }
      #mp-root .mp-tg::after, #spn-shell .mp-tg::after, #tw-shell .mp-tg::after { content: ""; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 2px 5px rgba(0,0,0,.3); transition: transform .2s ease; }
      #mp-root .mp-tg.on, #spn-shell .mp-tg.on, #tw-shell .mp-tg.on { background: var(--ac, #fa2d48); }
      #mp-root .mp-tg.on::after, #spn-shell .mp-tg.on::after, #tw-shell .mp-tg.on::after { transform: translateX(22px); }
      #mp-root .mp-morph2, #spn-shell .mp-morph2, #tw-shell .mp-morph2 {
        position: relative;
        display: grid;
        grid-template-columns: 1fr 1fr;
        padding: 4px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.14);
        margin: 8px 0 6px;
        overflow: hidden;
      }
      #mp-root[data-theme="light"] .mp-morph2, #spn-shell[data-theme="light"] .mp-morph2, #tw-shell[data-theme="light"] .mp-morph2 {
        background: rgba(15, 23, 42, 0.06);
        border-color: rgba(15, 23, 42, 0.10);
      }
      #mp-root .mp-morph2-thumb, #spn-shell .mp-morph2-thumb, #tw-shell .mp-morph2-thumb {
        position: absolute;
        top: 4px;
        left: 4px;
        width: calc(50% - 4px);
        height: calc(100% - 8px);
        border-radius: 999px;
        background: var(--ac, #fa2d48);
        box-shadow: 0 4px 14px color-mix(in srgb, var(--ac, #fa2d48) 42%, transparent);
        transition: transform 0.34s cubic-bezier(0.22, 1.15, 0.36, 1);
        pointer-events: none;
      }
      #mp-root.rm .mp-morph2-thumb, #spn-shell.rm .mp-morph2-thumb, #tw-shell[data-rm="1"] .mp-morph2-thumb { transition: none !important; }
      #mp-root .mp-morph2[data-idx="1"] .mp-morph2-thumb, #spn-shell .mp-morph2[data-idx="1"] .mp-morph2-thumb, #tw-shell .mp-morph2[data-idx="1"] .mp-morph2-thumb {
        transform: translate3d(100%, 0, 0);
      }
      #mp-root .mp-morph2 button, #spn-shell .mp-morph2 button, #tw-shell .mp-morph2 button {
        position: relative;
        z-index: 1;
        padding: 9px 10px;
        font-size: 13px;
        font-weight: 700;
        color: var(--mut, #b3b3b3);
        background: transparent;
        border: 0;
        transition: color 0.2s ease, transform 0.15s ease;
        text-align: center;
      }
      #mp-root .mp-morph2 button.on, #spn-shell .mp-morph2 button.on, #tw-shell .mp-morph2 button.on { color: #fff; }
      #mp-root .mp-morph2 button:active, #spn-shell .mp-morph2 button:active, #tw-shell .mp-morph2 button:active { transform: scale(0.96); }
      #mp-root .st-bc, #spn-shell .st-bc, #tw-shell .st-bc {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 12.5px;
        color: var(--mut, #b3b3b3);
        margin: -10px 0 14px 56px;
      }
      #mp-root .st-bc button, #spn-shell .st-bc button, #tw-shell .st-bc button {
        color: var(--ac, #fa2d48);
        font-weight: 700;
        padding: 0;
      }
      #mp-root .st-card-grp, #spn-shell .st-card-grp, #tw-shell .st-card-grp {
        border-radius: 22px;
        background: var(--lg-bg, rgba(255,255,255,0.06));
        border: 1px solid var(--lg-border, rgba(255,255,255,0.10));
        padding: 6px 18px;
        margin-bottom: 16px;
        backdrop-filter: blur(var(--lg-blur-px, 18px)) saturate(var(--lg-sat, 1.35));
        -webkit-backdrop-filter: blur(var(--lg-blur-px, 18px)) saturate(var(--lg-sat, 1.35));
        background: var(--card, rgba(255, 255, 255, 0.08));
        border: 1px solid rgba(255, 255, 255, 0.09);
        padding: 4px 16px;
        margin-bottom: 14px;
        overflow: hidden;
      }
      #mp-root[data-theme="light"] .st-card-grp, #spn-shell[data-theme="light"] .st-card-grp {
        background: #fff;
        border-color: rgba(0, 0, 0, 0.09);
      }
      #mp-root .st-swatches, #spn-shell .st-swatches { display: flex; flex-wrap: wrap; gap: 12px; padding: 10px 0 8px; }
      #mp-root .st-swatch, #spn-shell .st-swatch { width: 36px; height: 36px; border-radius: 50%; border: 2px solid rgba(255,255,255,.22); position: relative; cursor: pointer; flex: none; transition: transform .15s; }
      #mp-root .st-swatch.on, #spn-shell .st-swatch.on { border-color: #fff; box-shadow: 0 0 0 2.5px var(--ac, #fa2d48); transform: scale(1.08); }
      #mp-root.rm *,
      #mp-root.rm *::before,
      #mp-root.rm *::after {
        transition-duration: .01s !important;
        animation: none !important;
      }

      /* ================== SHARED QUEUE 3-LINE DRAG, SLIDER & ARTIST PAGE ================== */
      /* Modern Liquid Glass Form Inputs (.ch-fld) & Smooth Custom Range Sliders (.ch-range) */
      #mp-root .ch-fld, #spn-shell .ch-fld,
      #mp-root input[type="text"]:not(.in), #mp-root input[type="password"], #mp-root textarea,
      #spn-shell input[type="text"]:not(.modern-search-input):not(.settings-search-input):not(.spn-edit-inp),
      #spn-shell input[type="password"], #spn-shell textarea {
        width: 100%;
        padding: 13px 15px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.08);
        color: var(--fg, #ffffff);
        font: inherit;
        font-size: 14.5px;
        outline: none;
        user-select: text;
        -webkit-appearance: none;
        appearance: none;
        margin: 6px 0 12px;
        transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
      }
      #mp-root .ch-fld::placeholder, #spn-shell .ch-fld::placeholder { color: rgba(255, 255, 255, 0.44); }
      #mp-root .ch-fld:focus, #spn-shell .ch-fld:focus {
        border-color: var(--ac, #fa2d48);
        background: rgba(255, 255, 255, 0.12);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--ac, #fa2d48) 24%, transparent);
      }
      #mp-root[data-theme="light"] .ch-fld, #spn-shell[data-theme="light"] .ch-fld {
        background: rgba(15, 23, 42, 0.06);
        border-color: rgba(15, 23, 42, 0.14);
        color: #111111;
      }
      #mp-root[data-theme="light"] .ch-fld::placeholder, #spn-shell[data-theme="light"] .ch-fld::placeholder { color: rgba(17, 17, 17, 0.46); }
      .ch-range {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 34px;
        padding: 0 10px;
        box-sizing: border-box;
        background: transparent;
        cursor: pointer;
        margin: 4px 0;
        outline: none;
        touch-action: pan-x;
        contain: layout style;
      }
      .ch-range::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 999px;
        background: linear-gradient(90deg, var(--ac, #1ed760) 0%, var(--ac, #1ed760) var(--pct, 50%), rgba(145, 148, 160, 0.28) var(--pct, 50%));
        border: 0;
      }
      .ch-range::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: #ffffff;
        border: 0;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.36);
        margin-top: -8px;
        will-change: transform;
        transition: transform .12s cubic-bezier(.22, 1.15, .36, 1);
      }
      .ch-range:active::-webkit-slider-thumb {
        transform: scale(1.16);
      }
      /* Sleek custom in-app Liquid Glass dropdown (replaces native Android <select>) */
      .mp-dd-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        max-width: 50%;
        min-width: 0;
        flex: 0 1 auto;
        padding: 7px 10px 7px 12px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.08);
        color: var(--fg, #ffffff);
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.2;
        cursor: pointer;
        transition: background .14s ease, border-color .14s ease, transform .12s ease;
      }
      .mp-dd-trigger:active { transform: scale(.96); background: rgba(255, 255, 255, 0.14); }
      .mp-dd-trigger > span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }
      .mp-dd-trigger > svg { flex: none; opacity: .72; }
      #mp-root[data-theme="light"] .mp-dd-trigger,
      #spn-shell[data-theme="light"] .mp-dd-trigger,
      #tw-shell[data-theme="light"] .mp-dd-trigger {
        background: rgba(15, 23, 42, 0.06);
        border-color: rgba(15, 23, 42, 0.12);
        color: #111114;
      }
      .mp-dd-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483580;
        background: rgba(0, 0, 0, 0.48);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 16px 14px calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 14px);
        animation: mpDdFade .18s ease;
      }
      @keyframes mpDdFade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes mpDdRise { from { opacity: 0; transform: translate3d(0, 20px, 0) scale(.97); } to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); } }
      .mp-dd-sheet {
        width: min(440px, 100%);
        max-height: min(64vh, 520px);
        display: flex;
        flex-direction: column;
        border-radius: 24px;
        overflow: hidden;
        background: rgba(20, 22, 28, 0.94);
        backdrop-filter: blur(12px) saturate(135%);
        -webkit-backdrop-filter: blur(12px) saturate(135%);
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.58);
        color: #f8fafc;
        animation: mpDdRise .22s cubic-bezier(.22, 1, .36, 1);
      }
      .mp-dd-backdrop[data-light="1"] .mp-dd-sheet {
        background: rgba(250, 250, 252, 0.94);
        border-color: rgba(15, 23, 42, 0.1);
        color: #111114;
        box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22);
      }
      .mp-dd-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 15px 18px 11px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        font-size: 15px;
        font-weight: 700;
        flex: none;
      }
      .mp-dd-backdrop[data-light="1"] .mp-dd-head { border-bottom-color: rgba(15, 23, 42, 0.08); }
      .mp-dd-close {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 0;
        background: rgba(255, 255, 255, 0.1);
        color: inherit;
        font-size: 16px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .mp-dd-backdrop[data-light="1"] .mp-dd-close { background: rgba(15, 23, 42, 0.08); }
      .mp-dd-list {
        overflow-y: auto;
        padding: 6px 8px 10px;
        -webkit-overflow-scrolling: touch;
      }
      .mp-dd-item {
        width: 100%;
        border: 0;
        background: transparent;
        color: inherit;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 12px;
        border-radius: 14px;
        font: inherit;
        font-size: 14.5px;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        transition: background .12s ease;
      }
      .mp-dd-item:active { background: rgba(255, 255, 255, 0.1); }
      .mp-dd-backdrop[data-light="1"] .mp-dd-item:active { background: rgba(15, 23, 42, 0.06); }
      .mp-dd-item.on {
        background: rgba(255, 255, 255, 0.09);
        font-weight: 700;
        color: var(--ac, #fa2d48);
      }
      .mp-dd-backdrop[data-light="1"] .mp-dd-item.on { background: rgba(15, 23, 42, 0.06); }
      .mp-dd-item > svg { flex: none; }
      /* Sleek themed Language & Settings dropdown */
      .mp-select-wrap {
        position: relative;
        width: 100%;
        margin-top: 6px;
      }
      .mp-select {
        width: 100%;
        min-height: 46px;
        padding: 11px 40px 11px 14px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background-color: rgba(255, 255, 255, 0.08);
        color: var(--fg, #ffffff);
        font: inherit;
        font-size: 14.5px;
        font-weight: 600;
        outline: none;
        cursor: pointer;
        -webkit-appearance: none;
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23ffffff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 14px center;
        background-size: 16px 16px;
        transition: border-color .16s ease, background-color .16s ease;
      }
      .mp-select:focus {
        border-color: var(--ac, #fa2d48);
        background-color: rgba(255, 255, 255, 0.12);
      }
      .mp-select option {
        background: #16181f;
        color: #f8fafc;
        font-weight: 500;
      }
      #mp-root[data-theme="light"] .mp-select,
      #spn-shell[data-theme="light"] .mp-select,
      #tw-shell[data-theme="light"] .mp-select {
        background-color: rgba(15, 23, 42, 0.06);
        border-color: rgba(15, 23, 42, 0.14);
        color: #111111;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23111111' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
      }
      #mp-root[data-theme="light"] .mp-select option,
      #spn-shell[data-theme="light"] .mp-select option,
      #tw-shell[data-theme="light"] .mp-select option {
        background: #ffffff;
        color: #111111;
      }
      /* Desktop Liquid Glass & 3D Cover Flow parity */
      #tw-shell[data-theme="light"] .st-card-grp { background: rgba(255,255,255,0.72); border-color: rgba(15,23,42,0.10); }
      #tw-shell[data-theme="light"] .st-row { border-bottom-color: rgba(0,0,0,0.08); }
      #tw-shell #tw-bar {
        background: var(--lg-bg, rgba(16, 18, 24, 0.72));
        backdrop-filter: blur(var(--lg-blur-px, 24px)) saturate(var(--lg-sat, 1.5)) brightness(var(--lg-bright, 1.04));
        -webkit-backdrop-filter: blur(var(--lg-blur-px, 24px)) saturate(var(--lg-sat, 1.5)) brightness(var(--lg-bright, 1.04));
        border-top: 1px solid var(--lg-border, rgba(255,255,255,0.14));
      }
      #tw-shell[data-theme="light"]:not([data-lg-type="dark"]) #tw-bar {
        background: var(--lg-bg-light, rgba(255,255,255,0.72));
        border-top-color: rgba(15,23,42,0.10);
      }
      #tw-shell .tw-cf-wrap { margin: 8px 0 22px; }
      #tw-shell .tw-cf-stage {
        position: relative;
        height: 230px;
        perspective: 1100px;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      #tw-shell .tw-cf-card {
        position: absolute;
        width: 196px;
        height: 196px;
        border-radius: var(--ui-card-r, 18px);
        overflow: hidden;
        cursor: pointer;
        box-shadow: 0 18px 42px rgba(0,0,0,0.45);
        background: var(--tw-hover);
        transition: transform .42s cubic-bezier(.22, 1.12, .36, 1), opacity .32s ease, filter .32s ease;
      }
      #tw-shell .tw-cf-card img { width: 100%; height: 100%; object-fit: cover; display: block; }
      #tw-shell .tw-cf-arrow {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 20;
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background: var(--lg-bg, rgba(255,255,255,0.14));
        border: 1px solid var(--lg-border, rgba(255,255,255,0.22));
        color: #fff;
        font-size: 22px;
        display: grid;
        place-items: center;
        cursor: pointer;
        backdrop-filter: blur(14px);
      }
      #tw-shell .tw-cf-arrow.prev { left: 10px; }
      #tw-shell .tw-cf-arrow.next { right: 10px; }
      #tw-shell .tw-cf-cap { text-align: center; margin-top: 6px; }
      #tw-shell .tw-cf-cap b { display: block; font-size: 16px; }
      #tw-shell .tw-cf-cap small { color: var(--tw-mute); font-size: 13px; }
      /* Tablet & Large Android Display Responsive Support (requires min-height: 600px so phones in landscape keep native landscape + Canva UI!) */
      @media (min-width: 700px) and (min-height: 600px) {
        #mp-root #app,
        #spn-shell #spn-app {
          max-width: 100% !important;
          width: 100% !important;
          height: 100% !important;
          margin: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
        #mp-root #scroll {
          padding: 10px 32px 24px;
        }
        #mp-root #view,
        #spn-shell #spn-view {
          max-width: 1120px;
          margin-inline: auto;
        }
        #mp-root #view header h1 {
          font-size: 36px;
        }
        #mp-root #view .hs.sq {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
          gap: 18px;
          overflow: visible;
          margin: 8px 0 0;
          padding: 0;
        }
        #mp-root #view .hs.sq > * {
          width: auto;
        }
        #mp-root .pc {
          width: clamp(190px, 22vw, 250px);
        }
        #mp-root .liquid-dock {
          left: 0;
          right: 0;
          margin-inline: auto;
          bottom: 14px;
          width: min(460px, calc(100% - 48px));
          max-width: 460px !important;
          transform: none;
        }
        #mp-root .ch-modal-card {
          max-width: min(600px, 86vw);
          border-radius: 24px;
        }
        #mp-root .ln {
          font-size: clamp(24px, 3.3vw, 36px);
          padding: 13px 16px 13px 0;
        }
        #mp-root [data-lyr-size="sm"] .ln { font-size: clamp(19px, 2.5vw, 26px); }
        #mp-root [data-lyr-size="lg"] .ln { font-size: clamp(28px, 4vw, 44px); }
        #mp-root .lyr {
          padding: 18% 28px 28% 8px;
        }
        #mp-root .full:not([data-land-canva="1"]) .mid {
          max-width: 720px;
          width: 100%;
          margin-inline: auto;
        }
        #mp-root .full:not([data-land-canva="1"]) .foot {
          max-width: 680px;
          width: 100%;
          margin-inline: auto;
        }
      }
      @media (min-width: 1024px) and (min-height: 600px) {
        #mp-root #scroll {
          padding: 14px 48px 28px;
        }
        #mp-root #view .hs.sq {
          grid-template-columns: repeat(auto-fill, minmax(194px, 1fr));
          gap: 22px;
        }
        #mp-root .st-card-grp {
          max-width: 780px;
        }
        #mp-root .full[data-m="lyr"]:not([data-land-canva="1"]) {
          display: grid;
          grid-template-columns: minmax(280px, 38%) 1fr;
          grid-template-rows: auto 1fr auto;
          column-gap: 44px;
          padding: 18px 48px 28px;
        }
        #mp-root .full[data-m="lyr"]:not([data-land-canva="1"]) .grab { grid-column: 1 / -1; }
        #mp-root .full[data-m="lyr"]:not([data-land-canva="1"]) > .hd {
          grid-column: 1;
          grid-row: 2;
          align-self: center;
        }
        #mp-root .full[data-m="lyr"]:not([data-land-canva="1"]) .mid {
          grid-column: 2;
          grid-row: 2 / span 2;
          max-width: none;
        }
        #mp-root .full[data-m="lyr"]:not([data-land-canva="1"]) .foot {
          grid-column: 1;
          grid-row: 3;
          max-width: none;
        }
      }
      .q-drag-list {
        position: relative;
      }
      .q-drag-row {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 10px 8px;
        margin-bottom: 4px;
        border-radius: 12px;
        background: transparent;
        user-select: none;
        position: relative;
        transition: background .18s ease, transform .26s cubic-bezier(0.22, 1, 0.36, 1), opacity .22s ease, box-shadow .18s ease;
      }
      .q-drag-row.q-entering {
        opacity: 0;
        transform: translate3d(0, 14px, 0);
        transition: none;
      }
      .q-drag-row.q-now-enter {
        background: transparent;
        box-shadow: none;
      }
      .q-drag-row.q-exiting-prep {
        pointer-events: none;
        overflow: hidden;
      }
      .q-drag-row.q-exiting {
        pointer-events: none;
        overflow: hidden;
        max-height: 0 !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
        margin-top: 0 !important;
        margin-bottom: 0 !important;
        opacity: 0 !important;
        transform: translate3d(-92%, 0, 0) scale(0.94) !important;
        transition: transform 270ms cubic-bezier(0.22, 1, 0.36, 1), opacity 210ms ease, max-height 270ms cubic-bezier(0.22, 1, 0.36, 1), padding 270ms ease, margin 270ms ease !important;
      }
      .q-drag-row.dragging {
        background: rgba(255, 255, 255, 0.14);
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.48);
        transition: none;
        z-index: 6;
      }
      .q-drag-main {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 12px;
        text-align: left;
        cursor: pointer;
      }
      .q-drag-main .cv,
      .q-drag-main .spn-c {
        width: 48px;
        height: 48px;
        border-radius: 6px;
        flex: none;
        overflow: hidden;
      }
      .q-drag-meta {
        flex: 1;
        min-width: 0;
      }
      .q-drag-meta b,
      .q-drag-meta small {
        display: block;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .q-drag-meta b { font-size: 15px; font-weight: 600; }
      .q-drag-row.on .q-drag-meta b,
      .q-drag-row.cur .q-drag-meta b { color: var(--ac, #1ed760); }
      .q-drag-meta small { font-size: 12.5px; color: var(--mut, #b3b3b3); }
      .q-grip {
        width: 40px;
        height: 40px;
        flex: none;
        display: grid;
        place-items: center;
        color: var(--mut, #b3b3b3);
        cursor: grab;
        touch-action: none;
        border-radius: 10px;
      }
      .q-grip:active { cursor: grabbing; color: #fff; background: rgba(255, 255, 255, 0.1); }
      .q-grip svg { width: 20px; height: 20px; }
      .q-rem {
        width: 28px;
        height: 28px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        color: var(--mut, #b3b3b3);
        cursor: pointer;
        transition: background .15s, color .15s, transform .15s;
      }
      .q-rem:active { transform: scale(0.88); color: #fff; background: rgba(255, 255, 255, 0.14); }
      .q-rem svg { width: 14px; height: 14px; }
      .q-drag-row.cur .q-rem { visibility: hidden; pointer-events: none; }
      .q-drag-row.cur .q-grip { opacity: 0.22; pointer-events: none; }
      .ch-art-avatar {
        width: 100%;
        aspect-ratio: 1;
        border-radius: 50% !important;
        overflow: hidden;
      }
      /* Status-bar scrim so scrolled Settings rows stay clear of clock/battery icons */
      #mp-root .st-page {
        padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 8px);
      }
      #mp-root .st-page::before {
        content: "";
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 34px);
        background: linear-gradient(180deg, var(--bg, #000) 0%, color-mix(in srgb, var(--bg, #000) 94%, transparent) 66%, transparent 100%);
        pointer-events: none;
        z-index: 6;
      }
      /* Full-bleed edge-to-edge Artist Page (zero top/side borders, melts behind status bar) */
      #mp-root #scroll:has(.ch-artist-page),
      #mp-root #scroll:has(.ch-pl-hero) {
        padding: 0 !important;
      }
      #mp-root #scroll:has(.ch-artist-page) {
        background: var(--artist-bg, #221e1b);
      }
      #mp-root .ch-artist-page {
        margin: 0;
        padding: 0 0 calc(210px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
        min-height: 100svh;
        width: 100%;
        box-sizing: border-box;
        background: var(--artist-bg, #221e1b);
        color: #f8f5f0;
        transition: background .45s ease;
      }
      #mp-root .ch-artist-page > :not(.ch-art-hero) {
        padding-left: 20px;
        padding-right: 20px;
      }
      #mp-root .ch-artist-page .ch-row {
        background: transparent;
        border-bottom: 1px solid rgba(255,255,255,0.09);
      }
      #mp-root .ch-artist-page .ch-row b { color: #fff; }
      #mp-root .ch-artist-page .ch-row small { color: rgba(255,255,255,0.7); }
      .ch-art-hero {
        position: relative;
        width: 100%;
        max-width: none;
        margin: 0 0 14px;
        padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 260px) 22px 18px;
        min-height: 460px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        overflow: hidden;
        color: #fff;
        text-align: center;
        background: var(--artist-bg, #221e1b);
        box-sizing: border-box;
      }
      .ch-art-hero-bg {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        max-height: 100%;
        object-fit: cover;
        object-position: center top;
        z-index: 0;
        pointer-events: none;
        -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 52%, rgba(0,0,0,0.5) 76%, transparent 96%);
        mask-image: linear-gradient(180deg, #000 0%, #000 52%, rgba(0,0,0,0.5) 76%, transparent 96%);
      }
      @media (min-width: 720px) {
        #mp-root .st-page {
          max-width: 680px;
          margin-left: auto;
          margin-right: auto;
        }
        #mp-root .liquid-dock {
          max-width: 460px !important;
          left: 0 !important;
          right: 0 !important;
          margin-inline: auto !important;
          transform: none !important;
          width: calc(100% - 32px) !important;
        }
        #mp-root .ch-artist-page {
          display: grid;
          grid-template-columns: minmax(280px, 42%) 1fr;
          column-gap: 28px;
          align-items: start;
          padding: calc(var(--safe-top, 0px) + 18px) 28px calc(180px + var(--safe-bottom, 0px));
        }
        #mp-root .ch-art-hero {
          grid-column: 1;
          position: sticky;
          top: calc(var(--safe-top, 0px) + 14px);
          margin: 0;
          min-height: min(76vh, 560px);
          border-radius: 26px;
          padding: 22px 20px 24px;
        }
        #mp-root .ch-artist-page > :not(.ch-art-hero) {
          grid-column: 2;
        }
      }
      .ch-art-hero-scrim {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background: linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 24%, color-mix(in srgb, var(--artist-bg, #221e1b) 18%, transparent) 52%, var(--artist-bg, #221e1b) 82%, var(--artist-bg, #221e1b) 100%);
      }
      .ch-art-hero > *:not(.ch-art-hero-bg):not(.ch-art-hero-scrim) {
        position: relative;
        z-index: 2;
      }
      .ch-art-topbar {
        position: absolute !important;
        top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 12px);
        left: 16px;
        right: 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        z-index: 4 !important;
      }
      /* Liquid Glass theming for Artist & Playlist controls (synced with bottom bar theme) */
      #mp-root .ch-art-topbar .ch-pl-circle,
      #mp-root .ch-art-pill-glass,
      #mp-root .ch-pl-circle,
      #mp-root .ch-pl-pill,
      #mp-root .ch-pl-act {
        background: rgba(38, 38, 42, 0.58);
        backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(145%) brightness(1.04);
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(145%) brightness(1.04);
        border: 0;
        color: #fff;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.42),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.22),
          inset 0 0 12px rgba(255, 255, 255, 0.06),
          0 6px 18px rgba(0, 0, 0, 0.34);
        transition: transform 0.14s ease, filter 0.18s ease, background 0.18s ease;
      }
      #mp-root[data-lg-type="frosted"] .ch-art-topbar .ch-pl-circle,
      #mp-root[data-lg-type="frosted"] .ch-art-pill-glass,
      #mp-root[data-lg-type="frosted"] .ch-pl-circle,
      #mp-root[data-lg-type="frosted"] .ch-pl-pill,
      #mp-root[data-lg-type="frosted"] .ch-pl-act {
        background: var(--lg-bg, rgba(36, 39, 52, 0.62));
        backdrop-filter: blur(min(var(--lg-blur-px, 10px), 12px)) saturate(var(--lg-sat, 1.38)) brightness(var(--lg-bright, 1.04));
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 10px), 12px)) saturate(var(--lg-sat, 1.38)) brightness(var(--lg-bright, 1.04));
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.34),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.18),
          0 10px 24px rgba(0, 0, 0, 0.32);
      }
      #mp-root[data-lg-type="dark"] .ch-art-topbar .ch-pl-circle,
      #mp-root[data-lg-type="dark"] .ch-art-pill-glass,
      #mp-root[data-lg-type="dark"] .ch-pl-circle,
      #mp-root[data-lg-type="dark"] .ch-pl-pill,
      #mp-root[data-lg-type="dark"] .ch-pl-act {
        background: var(--lg-bg, rgba(12, 14, 22, 0.72));
        backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(var(--lg-sat, 1.28)) brightness(var(--lg-bright, 0.96));
        -webkit-backdrop-filter: blur(min(var(--lg-blur-px, 8px), 10px)) saturate(var(--lg-sat, 1.28)) brightness(var(--lg-bright, 0.96));
        color: #f8fafc;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.24),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.14),
          0 10px 26px rgba(0, 0, 0, 0.44);
      }
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .ch-pl-circle,
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .ch-pl-pill,
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .ch-pl-act {
        background: rgba(245, 246, 250, 0.72);
        color: #111;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.92),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.72),
          0 6px 18px rgba(15, 23, 42, 0.12);
      }
      #mp-root .ch-art-topbar .ch-pl-circle:active,
      #mp-root .ch-art-pill-glass:active,
      #mp-root .ch-pl-circle:active,
      #mp-root .ch-pl-act:active { transform: scale(0.93); filter: brightness(1.16); }

      /* Anchored Liquid Glass pop-out menu (springs directly from clicked ⋯ button) */
      @keyframes mpPopOutIn {
        from { opacity: 0; transform: scale(0.56) translate3d(0, -4px, 0); }
        to   { opacity: 1; transform: scale(1) translate3d(0, 0, 0); }
      }
      @keyframes mpPopOutEnd {
        from { opacity: 1; transform: scale(1); }
        to   { opacity: 0; transform: scale(0.68); }
      }
      .mp-pop-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483645;
        background: rgba(0, 0, 0, 0.34);
        opacity: 1;
        transition: opacity 0.16s ease;
        -webkit-tap-highlight-color: transparent;
      }
      .mp-pop-overlay.closing { opacity: 0; pointer-events: none; }
      .mp-pop-card {
        position: fixed;
        min-width: 224px;
        max-width: min(290px, calc(100vw - 24px));
        max-height: min(68vh, 460px);
        overflow-y: auto;
        scrollbar-width: none;
        padding: 6px;
        border-radius: 18px;
        background: rgba(28, 30, 36, 0.94);
        backdrop-filter: blur(10px) saturate(140%) brightness(1.02);
        -webkit-backdrop-filter: blur(10px) saturate(140%) brightness(1.02);
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.32),
          inset -1px -1px 1px -0.5px rgba(255, 255, 255, 0.14),
          0 22px 58px rgba(0, 0, 0, 0.62);
        color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif;
        transform-origin: top right;
        animation: mpPopOutIn 0.24s cubic-bezier(0.22, 1.28, 0.36, 1) both;
        will-change: transform, opacity;
      }
      .mp-pop-card::-webkit-scrollbar { display: none; }
      .mp-pop-overlay.closing .mp-pop-card {
        animation: mpPopOutEnd 0.14s ease forwards;
      }
      #mp-root[data-lg-type="frosted"] .mp-pop-card {
        background: rgba(34, 38, 48, 0.93);
      }
      #mp-root[data-lg-type="dark"] .mp-pop-card {
        background: rgba(12, 14, 20, 0.95);
      }
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .mp-pop-card {
        background: rgba(248, 249, 252, 0.95);
        color: #111;
        box-shadow:
          inset 1px 1px 1px -0.5px rgba(255, 255, 255, 0.95),
          0 18px 46px rgba(15, 23, 42, 0.22);
      }
      .mp-pop-hdr {
        padding: 8px 12px 6px;
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.02em;
        color: rgba(255, 255, 255, 0.56);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        margin-bottom: 4px;
      }
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .mp-pop-hdr {
        color: rgba(17, 17, 17, 0.55);
        border-bottom-color: rgba(0, 0, 0, 0.08);
      }
      .mp-pop-item {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 10px 12px;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: inherit;
        font-size: 14px;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        transition: background 0.12s ease, transform 0.12s ease;
      }
      .mp-pop-item:active {
        background: rgba(255, 255, 255, 0.14);
        transform: scale(0.98);
      }
      .mp-pop-item svg { width: 17px; height: 17px; flex: none; opacity: 0.88; }
      .mp-pop-item .mp-pop-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
        flex: 1;
      }
      .mp-pop-item .mp-pop-meta b {
        font-weight: 550;
        font-size: 14px;
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .mp-pop-item .mp-pop-meta small {
        font-size: 11.5px;
        opacity: 0.6;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .mp-pop-item.danger { color: #ff5b6a; }
      .mp-pop-sep {
        height: 1px;
        margin: 4px 10px;
        background: rgba(255, 255, 255, 0.10);
      }
      #mp-root[data-theme="light"]:not([data-lg-type="dark"]) .mp-pop-sep {
        background: rgba(0, 0, 0, 0.08);
      }

      #mp-root .ch-art-topbar .ch-pl-circle {
        width: 40px;
        height: 40px;
        border-radius: 50%;
      }
      #mp-root .ch-art-title-xl {
        font-family: Georgia, "Times New Roman", "Noto Serif", serif;
        font-size: clamp(32px, 8.8vw, 44px);
        font-weight: 700;
        letter-spacing: -0.02em;
        line-height: 1.06;
        margin: 4px 0 6px;
        color: #ffffff;
        text-shadow: 0 4px 20px rgba(0,0,0,0.28);
      }
      #mp-root .ch-art-eyebrow {
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: rgba(255,255,255,0.82);
        margin: 0 0 18px;
      }
      #mp-root .ch-art-actions {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        margin-bottom: 14px;
      }
      #mp-root .ch-art-play-lg {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        border: 0;
        background: #f5f0e8;
        color: #121212;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 10px 28px rgba(0,0,0,0.26);
        cursor: pointer;
        transition: transform .15s ease;
      }
      #mp-root .ch-art-play-lg:active { transform: scale(.92); }
      #mp-root .ch-art-act-btn {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: 0;
        background: rgba(255,255,255,0.16);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: #fff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform .15s ease, background .15s ease;
      }
      #mp-root .ch-art-act-btn.on { background: rgba(245,240,232,0.92); color: #121212; }
      #mp-root .ch-art-act-btn:active { transform: scale(.9); }

      /* 1:1 Concept B Artist Page Styles */
      .ch-art-hero.ch-art-hero-b {
        padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 230px) 18px 14px;
        min-height: 410px;
        margin-bottom: 10px;
      }
      #mp-root .ch-art-name-row {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        max-width: 100%;
      }
      #mp-root .ch-art-name-b {
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif;
        font-size: clamp(30px, 8.6vw, 40px);
        font-weight: 800;
        letter-spacing: -0.025em;
        line-height: 1.08;
        margin: 0;
        color: #fff;
        text-shadow: 0 3px 16px rgba(0, 0, 0, 0.32);
      }
      #mp-root .ch-art-verified-dot {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        color: #3b82f6;
        flex: none;
        filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.35));
      }
      #mp-root .ch-art-verified-dot svg { width: 20px; height: 20px; }
      #mp-root .ch-art-listeners-b {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font-size: 13.5px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.78);
        margin: 6px 0 18px;
      }
      #mp-root .ch-art-listeners-b svg { width: 15px; height: 15px; opacity: 0.85; }
      #mp-root .ch-art-pills-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        flex-wrap: nowrap;
        margin-bottom: 14px;
      }
      #mp-root .ch-art-pill-play {
        height: 42px;
        padding: 0 22px;
        border-radius: 999px;
        border: 0;
        background: #ffffff;
        color: #111318;
        font-size: 14.5px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
        cursor: pointer;
        flex: none;
        transition: transform 0.14s ease;
      }
      #mp-root .ch-art-pill-play:active { transform: scale(0.95); }
      #mp-root .ch-art-pill-play svg { width: 16px; height: 16px; }
      #mp-root .ch-art-pill-glass {
        height: 42px;
        padding: 0 16px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.20);
        background: rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: #fff;
        font-size: 14px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        cursor: pointer;
        flex: none;
        transition: transform 0.14s ease, background 0.16s ease;
      }
      #mp-root .ch-art-pill-glass:active { transform: scale(0.95); }
      #mp-root .ch-art-pill-glass.on {
        background: rgba(255, 255, 255, 0.28);
        border-color: rgba(255, 255, 255, 0.45);
      }
      #mp-root .ch-art-pill-glass svg { width: 16px; height: 16px; }
      #mp-root .ch-art-pill-dots {
        width: 42px;
        height: 42px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.20);
        background: rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: #fff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex: none;
      }
      #mp-root .ch-art-pill-dots:active { transform: scale(0.92); }
      #mp-root .ch-art-pill-dots svg { width: 18px; height: 18px; }
      #mp-root .ch-art-tabs-row {
        display: flex;
        align-items: center;
        gap: 8px;
        overflow-x: auto;
        scrollbar-width: none;
        padding: 4px 18px 10px;
        -webkit-overflow-scrolling: touch;
      }
      #mp-root .ch-art-tabs-row::-webkit-scrollbar { display: none; }
      #mp-root .ch-art-tab-chip {
        height: 32px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(255, 255, 255, 0.10);
        color: rgba(255, 255, 255, 0.90);
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
        flex: none;
        cursor: pointer;
        transition: background 0.16s ease, color 0.16s ease, transform 0.12s ease;
      }
      #mp-root .ch-art-tab-chip.on {
        background: #ffffff;
        color: #111318;
        border-color: #ffffff;
      }
      #mp-root .ch-art-tab-chip:active { transform: scale(0.95); }
      #mp-root .ch-art-sec-hdr {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        padding: 0 2px;
        margin: 16px 0 8px;
      }
      #mp-root .ch-art-sec-hdr h3 {
        margin: 0 !important;
        font-size: 19px;
        font-weight: 700;
        color: #fff;
      }
      #mp-root .ch-art-see-all {
        font-size: 13px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.68);
        background: none;
        border: 0;
        padding: 2px 4px;
        flex: none;
        cursor: pointer;
      }
      #mp-root .ch-artist-page .row {
        padding: 7px 0;
        border-radius: 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
      }
      #mp-root .ch-artist-page .row .cv { width: 48px; height: 48px; border-radius: 9px; }
      #mp-root .ch-artist-page .row b { font-size: 14.5px; color: #fff; }
      #mp-root .ch-artist-page .row small { font-size: 12.5px; color: rgba(255, 255, 255, 0.62); }
      #mp-root .ch-art-rel-row {
        display: flex;
        gap: 12px;
        overflow-x: auto;
        scrollbar-width: none;
        margin: 0 -16px;
        padding: 0 16px 6px;
        -webkit-overflow-scrolling: touch;
      }
      #mp-root .ch-art-rel-row::-webkit-scrollbar { display: none; }
      #mp-root .ch-art-rel-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px 12px;
        padding-bottom: 8px;
      }
      #mp-root .ch-art-rel-card {
        flex: none;
        width: 142px;
        text-align: left;
        background: none;
        border: 0;
        padding: 0;
        cursor: pointer;
        color: #fff;
      }
      #mp-root .ch-art-rel-grid .ch-art-rel-card { width: 100%; }
      #mp-root .ch-art-rel-card .cv {
        width: 100%;
        aspect-ratio: 1 / 1;
        border-radius: 12px;
        overflow: hidden;
        display: block;
      }
      #mp-root .ch-art-rel-card b {
        display: block;
        margin-top: 7px;
        font-size: 13.5px;
        font-weight: 700;
        color: #fff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #mp-root .ch-art-rel-card small {
        display: block;
        margin-top: 2px;
        font-size: 12px;
        color: rgba(255, 255, 255, 0.62);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #mp-root .ch-art-hero-fb {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 112px;
        font-weight: 800;
        color: rgba(255, 255, 255, 0.14);
        pointer-events: none;
        z-index: 0;
      }
      #mp-root .ch-art-meta-line {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: rgba(255,255,255,0.68);
        margin: 2px 0 0;
      }
      #mp-root .in.mp-search-morph {
        transform-origin: center top;
        animation: mpSearchMorphIn 0.34s cubic-bezier(0.22, 1.15, 0.36, 1) both;
        transition: transform 0.24s cubic-bezier(0.22, 1.15, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease;
      }
      #mp-root .in.mp-search-morph:focus {
        transform: scale(1.016);
        border-color: rgba(255, 255, 255, 0.42);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28), 0 0 0 3px color-mix(in srgb, var(--ac, #fa2d48) 28%, transparent);
      }
      @keyframes mpSearchMorphIn {
        0% { opacity: 0.45; transform: translate3d(0, 14px, 0) scale(0.92); border-radius: 28px; }
        100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); border-radius: 14px; }
      }
      #tw-shell .ch-art-hero {
        margin: 0 0 18px;
        border-radius: 18px;
        min-height: 240px;
        background: linear-gradient(180deg, color-mix(in srgb, var(--pl-c1, #3b82f6) 54%, #18181f), #141418 100%) !important;
        color: #fff !important;
      }
      #tw-shell .ch-art-hero h1,
      #tw-shell .ch-art-hero .spn-pill-btn {
        color: #fff !important;
      }
      #tw-shell .ch-art-hero .spn-pill-btn {
        background: rgba(255,255,255,.16) !important;
      }
      .ch-art-pic {
        width: 168px;
        height: 168px;
        border-radius: 50%;
        overflow: hidden;
        margin: 8px auto 12px;
        background: #282828;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
        font-size: 46px;
        font-weight: 800;
      }
      .ch-art-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .spn-art {
        width: 48px;
        height: 48px;
        border-radius: 8px;
        overflow: hidden;
        flex: none;
        background: #282828;
        display: grid;
        place-items: center;
        font-weight: 800;
      }
      .spn-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .spn-green-btn {
        background: #1ed760;
        color: #000;
        border: 0;
        border-radius: 99px;
        padding: 10px 18px;
        font-weight: 700;
        font-size: 14px;
        cursor: pointer;
      }
      .spn-pill-btn {
        background: #ffffff1f;
        color: #fff;
        border: 0;
        border-radius: 99px;
        padding: 8px 14px;
        font-weight: 600;
        font-size: 13px;
        cursor: pointer;
      }

      /* Chordly New UI Playlist Hero (Full-Bleed Edge-to-Edge) & Badges */
      #mp-root .ch-pl-hero {
        position: relative;
        width: 100vw;
        max-width: none;
        margin: 0 0 14px calc(50% - 50vw);
        padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 14px) 20px 20px;
        background: linear-gradient(180deg, color-mix(in srgb, var(--pl-c1, var(--c1)) 72%, #121216) 0%, color-mix(in srgb, var(--pl-c1, var(--c1)) 24%, var(--bg)) 64%, var(--bg) 100%);
        text-align: center;
        box-sizing: border-box;
        transition: background 0.35s ease;
      }
      #mp-root #scroll:has(.ch-pl-hero) #view > :not(.ch-pl-hero) {
        padding-left: 16px;
        padding-right: 16px;
      }
      #mp-root[data-theme="light"] .ch-pl-hero {
        background: linear-gradient(180deg, color-mix(in srgb, var(--pl-c1, var(--c1)) 42%, #ffffff) 0%, color-mix(in srgb, var(--pl-c1, var(--c1)) 14%, var(--bg)) 62%, var(--bg) 100%);
      }
      #mp-root .ch-pl-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }
      #mp-root .ch-pl-circle {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: rgba(24, 24, 28, 0.72);
        border: 1px solid rgba(255, 255, 255, 0.16);
        display: grid;
        place-items: center;
        color: #fff;
      }
      #mp-root .ch-pl-pill {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 999px;
        background: rgba(24, 24, 28, 0.72);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #fff;
      }
      #mp-root .ch-pl-pill button {
        width: 34px;
        height: 32px;
        display: grid;
        place-items: center;
        border-radius: 50%;
      }
      #mp-root .ch-pl-pill .ic,
      #mp-root .ch-pl-circle .ic { width: 19px; height: 19px; }
      #mp-root .ch-pl-cover {
        width: min(215px, 56vw);
        aspect-ratio: 1;
        margin: 0 auto 14px;
        border-radius: 16px;
        overflow: hidden;
        background: #222;
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
      }
      #mp-root .ch-pl-cover img,
      #mp-root .ch-pl-cover .ch-pl-fallback { width: 100%; height: 100%; object-fit: cover; display: block; }
      #mp-root .ch-pl-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-template-rows: 1fr 1fr;
        width: 100%;
        height: 100%;
      }
      #mp-root .ch-pl-grid img { width: 100%; height: 100%; object-fit: cover; display: block; }
      #mp-root .ch-pl-title { font-size: 22px; font-weight: 800; letter-spacing: -0.3px; margin-bottom: 4px; }
      #mp-root .ch-pl-sub1 { font-size: 15px; opacity: 0.85; font-weight: 500; }
      #mp-root .ch-pl-sub2 { font-size: 13px; color: var(--mut); margin-top: 3px; }
      #mp-root .ch-pl-desc { font-size: 13px; color: var(--mut); margin-top: 6px; padding: 0 8px; }
      #mp-root .ch-pl-btns {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 14px;
        margin-top: 16px;
      }
      #mp-root .ch-pl-act {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(255, 255, 255, 0.16);
        display: grid;
        place-items: center;
      }
      #mp-root .ch-pl-act.on { background: var(--ac); color: #fff; border-color: transparent; }
      #mp-root .ch-pl-play {
        min-width: 170px;
        height: 48px;
        padding: 0 28px;
        border-radius: 999px;
        background: #ffffff;
        color: #111111;
        font-size: 16px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
      }
      #mp-root[data-theme="light"] .ch-pl-play { background: #111; color: #fff; }
      #mp-root .ch-pl-play .ic { width: 18px; height: 18px; }
      #mp-root .row-dur {
        font-size: 13px;
        color: var(--mut);
        font-variant-numeric: tabular-nums;
        flex: none;
        margin-right: 2px;
      }
      .dl-dot {
        display: inline-grid;
        place-items: center;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: #1db954;
        color: #000;
        font-size: 9px;
        font-weight: 900;
        margin-right: 5px;
        vertical-align: middle;
      }
      .ch-brand-grid { display: flex; gap: 10px; margin: 8px 0 14px; }
      .ch-brand-opt {
        flex: 1;
        padding: 10px;
        border-radius: 16px;
        background: var(--card, #ffffff14);
        border: 2px solid transparent;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        color: inherit;
        font-size: 13px;
        font-weight: 600;
      }
      .ch-brand-opt.on { border-color: var(--ac, #fa2d48); background: color-mix(in srgb, var(--ac, #fa2d48) 14%, transparent); }
      .ch-brand-opt img { width: 52px; height: 52px; border-radius: 12px; display: block; object-fit: cover; }

      /* ================== SPOTIFY ANDROID 9.0.44.478 ENCORE NORMAL UI (#spn-shell) ================== */
      #spn-shell {
        --bg: #121212;
        --bg-base: #121212;
        --bg-elevated: #1f1f1f;
        --bg-elevated-highlight: #2a2a2a;
        --bg-elevated-press: #191919;
        --surface: #1f1f1f;
        --surface2: #2a2a2a;
        --gray-15: #282828;
        --opacity-white-10: rgba(255, 255, 255, 0.10);
        --opacity-white-15: rgba(255, 255, 255, 0.15);
        --opacity-white-07: rgba(255, 255, 255, 0.07);
        --bright-accent: #1ed760;
        --green: #1ed760;
        --ac: #1ed760;
        --announcement-blue: #4cb3ff;
        --episodes-emerald: #006450;
        --negative: #ed2c3f;
        --text: #ffffff;
        --text-base: #ffffff;
        --fg: #ffffff;
        --sub: #b3b3b3;
        --text-subdued: #b3b3b3;
        --mut: #ffffff99;
        --card: #ffffff17;
        --glass: #1c1c1ee8;
        --ease-encore-btn: cubic-bezier(0.3, 0, 0, 1);
        --ease-encore-box: cubic-bezier(0.3, 0, 0.4, 1);
        --ease-decel: cubic-bezier(0, 0, 0.2, 1);
        --ease-accel: cubic-bezier(0.4, 0, 1, 1);
        --mini-player-h: 56px;
        --mini-player-margin: 8px;
        --bottom-nav-h: 56px;
        --gesture-bar-h: env(safe-area-inset-bottom, 0px);
        --dynamic-header-color: #1f4e5f;
        --npbg: #3d2c5e;
        box-sizing: border-box;
        font-family: 'SpotifyMixUI', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: var(--text-base);
        background: var(--bg-base);
      }
      #spn-shell[data-amoled="1"][data-theme="dark"] { --bg: #000000; --bg-base: #000000; --surface: #141416; --bg-elevated: #141416; }
      #spn-shell[data-theme="light"] {
        --bg: #f4f4f7; --bg-base: #f4f4f7; --surface: #ffffff; --bg-elevated: #ffffff;
        --surface2: #e7e7ec; --bg-elevated-highlight: #e7e7ec; --gray-15: #e4e4e9;
        --opacity-white-10: rgba(0, 0, 0, 0.08); --opacity-white-15: rgba(0, 0, 0, 0.13); --opacity-white-07: rgba(0, 0, 0, 0.05);
        --text: #111111; --text-base: #111111; --fg: #111111; --sub: #555555; --text-subdued: #555555; --mut: rgba(0, 0, 0, 0.58);
        --card: rgba(0, 0, 0, 0.055); --glass: rgba(255, 255, 255, 0.94);
        background: #f4f4f7; color: #111111;
      }
      #spn-shell[data-theme="light"] .bottom-gradient-overlay { background: linear-gradient(180deg, rgba(244,244,247,0) 0%, rgba(244,244,247,0.88) 42%, #f4f4f7 78%); }
      #spn-shell[data-theme="light"] .nav-item.active { color: #111111; }
      #spn-shell[data-theme="light"] .account-drawer, #spn-shell[data-theme="light"] .bottom-sheet { background: #ffffff; color: #111111; }
      #spn-shell[data-theme="light"] .drawer-profile { border-color: rgba(0, 0, 0, 0.09); }
      #spn-shell[data-theme="light"] .home-header.scrolled, #spn-shell[data-theme="light"] .push-sticky-topbar { background: rgba(244, 244, 247, 0.94); color: #111111; }
      #spn-shell[data-theme="light"] .mini-player { background: #ffffff !important; color: #111111 !important; box-shadow: 0 6px 20px rgba(0,0,0,0.14); }
      #spn-shell[data-theme="light"] .mini-artist { color: #555555 !important; }
      #spn-shell[data-theme="light"] .mini-progress-track { background: rgba(0,0,0,0.14); }
      #spn-shell[data-theme="light"] .mini-progress-fill { background: var(--ac, #1ed760); }
      #spn-shell[data-theme="light"] .spn-np { background: linear-gradient(180deg, color-mix(in srgb, var(--npbg, #e2e4ea) 26%, #f4f4f7) 0%, #f4f4f7 72%) !important; color: #111111 !important; }
      #spn-shell[data-theme="light"] .spn-np .spn-times, #spn-shell[data-theme="light"] .spn-np .npv-context-label, #spn-shell[data-theme="light"] .spn-np .npv-track-artist-row { color: #555555 !important; }
      #spn-shell[data-theme="light"] .spn-np .npv-context-name { color: #111111; }
      #spn-shell[data-theme="light"] .spn-np .spn-seek { background: rgba(0,0,0,0.18); }
      #spn-shell[data-theme="light"] .spn-np .spn-seek i, #spn-shell[data-theme="light"] .spn-np .spn-seek u, #spn-shell[data-theme="light"] .npv-play-btn { background: #111111; color: #ffffff; }
      #spn-shell[data-theme="light"] .spn-lyrics .spn-ll.cur { color: #111111; }
      #spn-shell[data-theme="light"] .spn-lyrics .spn-ll { color: rgba(0,0,0,0.45); }
      #spn-shell[data-theme="light"] .spn-lyrics .spn-ll.past { color: rgba(0,0,0,0.78); }
      #spn-shell[data-theme="light"] .npv-lyrics-card, #spn-shell[data-theme="light"] .spn-lyrics { background: #e8e6f0; color: #111111; }
      #spn-shell[data-theme="light"] .lyric-line.past, #spn-shell[data-theme="light"] .lyric-line.current { color: #111111; }
      #spn-shell[data-theme="light"] .lyric-line.future { color: rgba(0,0,0,0.52); }
      #spn-shell[data-theme="light"] .spn-round { background: rgba(0,0,0,0.08); color: #111111; }
      #spn-shell[data-theme="light"] .spn-fld, #spn-shell[data-theme="light"] .in { background: #e8e8ee; color: #111111; }
      #spn-shell[data-theme="light"] .spn-modal-card { background: #ffffff; color: #111111; border-color: rgba(0,0,0,0.12); }
      #spn-shell[data-theme="light"] .st-acc { background: #ffffff; border-color: rgba(0,0,0,0.09); box-shadow: 0 2px 10px rgba(0,0,0,0.04); }
      #spn-shell[data-theme="light"] .st-acc-body, #spn-shell[data-theme="light"] .st-row { border-color: rgba(0,0,0,0.08); }
      #spn-shell[data-theme="light"] .ch-seg { background: rgba(0,0,0,0.07); }
      #spn-shell[data-theme="light"] .ch-btn.sec { background: rgba(0,0,0,0.08); color: #111111; }
      #spn-shell[data-theme="light"] .follow-pill { border-color: rgba(0,0,0,0.35); color: #111111; }
      #spn-shell[data-theme="light"] .artist-hero-overlay { background: linear-gradient(180deg, rgba(244,244,247,0.1) 0%, rgba(244,244,247,0.55) 65%, #f4f4f7 100%); }
      #spn-shell[data-theme="light"] .verified-badge-row, #spn-shell[data-theme="light"] .artist-name-xl { color: #111111; }

      #spn-shell *, #spn-shell *::before, #spn-shell *::after { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
      #spn-shell, #spn-shell *, #mp-root, #mp-root * { scrollbar-width: none !important; -ms-overflow-style: none !important; }
      #spn-shell::-webkit-scrollbar, #spn-shell *::-webkit-scrollbar, #mp-root::-webkit-scrollbar, #mp-root *::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; background: transparent !important; }
      #spn-shell button { background: none; border: 0; color: inherit; font: inherit; cursor: pointer; }
      #spn-shell .ch-btn { background: var(--ac, #1ed760); color: #fff; }
      #spn-shell .ch-btn.sec { background: var(--card); color: var(--fg); }
      #spn-shell .ch-btn.danger { background: rgba(250, 45, 72, .16); color: var(--ac, #fa2d48); }
      #spn-shell .ch-seg button.on { background: var(--ac, #1ed760); color: #fff; }
      #spn-shell svg.ic { width: 22px; height: 22px; flex: none; display: block; }
      #spn-shell svg.ic:not([fill="none"]) { fill: currentColor; }
      #spn-shell #spn-app { position: relative; height: 100%; width: 100%; max-width: 480px; margin: 0 auto; background: var(--bg-base); overflow: hidden; display: flex; flex-direction: column; }
      #spn-shell .main-viewport { position: relative; flex: 1; overflow: hidden; background: var(--bg-base); }
      #spn-shell .spn-view { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; padding: 0 0 calc(154px + var(--gesture-bar-h)); scrollbar-width: none; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .18s ease; }
      #spn-shell .spn-view::-webkit-scrollbar { display: none; }
      #spn-shell .spn-view.on { opacity: 1; visibility: visible; pointer-events: auto; z-index: 2; }
      #spn-shell .push-screen {
        position: absolute; inset: 0; z-index: 23; background: var(--bg-base);
        transform: translateX(100%); visibility: hidden; pointer-events: none;
        transition: transform 220ms var(--ease-encore-box), visibility 0s linear 220ms;
        overflow-y: auto; padding-top: max(6px, env(safe-area-inset-top, 6px)); padding-bottom: calc(154px + var(--gesture-bar-h)); scrollbar-width: none;
      }
      #spn-shell .push-screen::-webkit-scrollbar { display: none; }
      #spn-shell .push-screen.on { transform: translateX(0); visibility: visible; pointer-events: auto; transition: transform 220ms var(--ease-encore-box), visibility 0s; }

      /* Ambient Home Header + Chips */
      #spn-shell .home-ambient-bg {
        position: absolute; top: -40px; left: 0; right: 0; height: 290px;
        background: linear-gradient(180deg, var(--dynamic-header-color) 0%, rgba(18, 18, 18, 0.55) 60%, var(--bg-base) 100%);
        pointer-events: none; transition: background 450ms ease; z-index: 0;
      }
      #spn-shell .home-header {
        position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 8px;
        padding: max(12px, env(safe-area-inset-top, 12px)) 16px 12px;
        background: linear-gradient(180deg, rgba(18, 18, 18, 0.94) 0%, rgba(18, 18, 18, 0.72) 72%, rgba(18, 18, 18, 0) 100%);
        transition: background-color 200ms ease;
      }
      #spn-shell .home-header.scrolled { background: rgba(18, 18, 18, 0.98); }
      #spn-shell .avatar-btn {
        width: 32px; height: 32px; border-radius: 50%; background: #b49bc8; color: #000000;
        font-weight: 800; font-size: 14px; display: inline-flex; align-items: center; justify-content: center;
        flex-shrink: 0; margin-right: 4px; overflow: hidden; transition: transform 120ms var(--ease-encore-btn);
      }
      #spn-shell .avatar-btn:active { transform: scale(0.9); }
      #spn-shell .avatar-btn img { width: 100%; height: 100%; object-fit: cover; display: block; }
      #spn-shell .chips-scroll { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; flex: 1; }
      #spn-shell .chips-scroll::-webkit-scrollbar { display: none; }
      #spn-shell .filter-chip {
        height: 32px; padding: 0 14px; border-radius: 9999px; background: var(--opacity-white-10); color: var(--text-base);
        font-size: 13px; font-weight: 500; white-space: nowrap; display: inline-flex; align-items: center; gap: 6px;
        transition: background-color 150ms ease, color 150ms ease, transform 120ms var(--ease-encore-btn);
      }
      #spn-shell .filter-chip:active { transform: scale(0.94); }
      #spn-shell .filter-chip.active { background: var(--green); color: #000000; font-weight: 700; }
      #spn-shell .filter-chip.lucent-quick-btn {
        flex: none;
        margin-left: auto;
        white-space: nowrap;
        background: rgba(250, 45, 72, 0.16);
        border: 1px solid rgba(250, 45, 72, 0.45);
        color: #fff;
        font-weight: 700;
        padding: 0 12px;
      }

      /* 2x4 Shortcuts Grid + 3-bar Equalizer */
      #spn-shell .shortcuts-grid { position: relative; z-index: 2; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 4px 16px 20px; }
      #spn-shell .shortcut-card {
        height: 56px; background: var(--opacity-white-10); border-radius: 4px; overflow: hidden;
        display: flex; align-items: center; text-align: left; transition: background-color 150ms ease, transform 150ms var(--ease-encore-box);
      }
      #spn-shell .shortcut-card:active { transform: scale(0.97); }
      #spn-shell .shortcut-art { width: 56px; height: 56px; flex-shrink: 0; object-fit: cover; display: grid; place-items: center; }
      #spn-shell .shortcut-title { flex: 1; padding: 0 8px; font-size: 12.5px; font-weight: 700; line-height: 1.25; color: var(--text-base); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      #spn-shell .shortcut-accessory { padding-right: 10px; display: flex; align-items: center; justify-content: center; }
      #spn-shell .play-eq { width: 12px; height: 12px; display: none; align-items: flex-end; justify-content: space-between; gap: 2px; flex-shrink: 0; margin-right: 4px; }
      #spn-shell .play-eq s { width: 2.5px; height: 12px; background: var(--green); border-radius: 1px; transform-origin: bottom; display: block; }
      #spn-shell.playing .play-eq.show { display: flex; }
      #spn-shell .play-eq.show.paused { display: flex; }
      #spn-shell.playing .play-eq.show s:nth-child(1) { animation: spnEq1 1.25s linear infinite; }
      #spn-shell.playing .play-eq.show s:nth-child(2) { animation: spnEq2 1.25s linear infinite; }
      #spn-shell.playing .play-eq.show s:nth-child(3) { animation: spnEq3 1.25s linear infinite; }
      #spn-shell .play-eq.paused s:nth-child(1) { transform: scaleY(0.45); animation: none; }
      #spn-shell .play-eq.paused s:nth-child(2) { transform: scaleY(0.75); animation: none; }
      #spn-shell .play-eq.paused s:nth-child(3) { transform: scaleY(0.35); animation: none; }
      @keyframes spnEq1 { 0%, 100% { transform: scaleY(0.66); } 20% { transform: scaleY(0.20); } 40% { transform: scaleY(0.66); } 60% { transform: scaleY(0.42); } 80% { transform: scaleY(0.95); } }
      @keyframes spnEq2 { 0%, 100% { transform: scaleY(0.95); } 20% { transform: scaleY(0.66); } 40% { transform: scaleY(0.42); } 60% { transform: scaleY(0.66); } 80% { transform: scaleY(0.20); } }
      @keyframes spnEq3 { 0%, 100% { transform: scaleY(0.42); } 20% { transform: scaleY(0.66); } 40% { transform: scaleY(0.20); } 60% { transform: scaleY(0.95); } 80% { transform: scaleY(0.66); } }

      /* Sections & Carousels */
      #spn-shell .section-block { position: relative; z-index: 2; margin-bottom: 24px; }
      #spn-shell .section-header { padding: 0 16px 12px; display: flex; align-items: baseline; justify-content: space-between; }
      #spn-shell .section-title { font-size: 21px; font-weight: 800; letter-spacing: -0.02em; color: var(--text-base); }
      #spn-shell .carousel-row { display: flex; gap: 14px; overflow-x: auto; padding: 0 16px; scrollbar-width: none; }
      #spn-shell .carousel-row::-webkit-scrollbar { display: none; }
      #spn-shell .media-card { width: 148px; flex-shrink: 0; text-align: left; transition: transform 150ms var(--ease-encore-box); }
      #spn-shell .media-card:active { transform: scale(0.96); }
      #spn-shell .media-card-art-wrap { position: relative; width: 148px; height: 148px; margin-bottom: 8px; border-radius: 4px; overflow: hidden; background: var(--bg-elevated); }
      #spn-shell .media-card-art-wrap.circle { border-radius: 50%; }
      #spn-shell .media-card-art { width: 100%; height: 100%; object-fit: cover; display: block; }
      #spn-shell .media-card-title { font-size: 13.5px; font-weight: 700; color: var(--text-base); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 3px; }
      #spn-shell .media-card.artist .media-card-title { text-align: center; }
      #spn-shell .media-card-sub { font-size: 12px; color: var(--text-subdued); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

      /* Search Screen & Live Search Overlay */
      #spn-shell .search-top-header { padding: max(14px, env(safe-area-inset-top, 14px)) 16px 10px; display: flex; align-items: center; justify-content: space-between; }
      #spn-shell .search-top-left { display: flex; align-items: center; gap: 12px; }
      #spn-shell .page-title-xl { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
      #spn-shell .search-pill-wrap { position: sticky; top: 0; z-index: 20; padding: 6px 16px 12px; background: var(--bg-base); }
      #spn-shell .search-pill-trigger {
        width: 100%; height: 48px; border-radius: 4px; background: #ffffff; color: #121212;
        padding: 0 14px; display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 700;
      }
      #spn-shell .browse-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 0 16px 20px; }
      #spn-shell .genre-card { position: relative; height: 98px; border-radius: 6px; padding: 12px; overflow: hidden; text-align: left; transition: transform 150ms var(--ease-encore-box); }
      #spn-shell .genre-card:active { transform: scale(0.96); }
      #spn-shell .genre-card-title { position: relative; z-index: 2; font-size: 15.5px; font-weight: 800; line-height: 1.2; max-width: 74%; color: #ffffff; }
      #spn-shell .genre-card-art { position: absolute; right: -12px; bottom: -6px; width: 64px; height: 64px; border-radius: 4px; background: rgba(0,0,0,0.28); transform: rotate(25deg); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35); }
      #spn-shell .live-search-overlay {
        position: absolute; inset: 0; z-index: 21; background: var(--bg-base); display: flex; flex-direction: column;
        opacity: 0; visibility: hidden; pointer-events: none; transform: translateY(8px);
        transition: opacity 150ms ease, transform 150ms var(--ease-encore-box), visibility 0s linear 150ms;
      }
      #spn-shell .live-search-overlay.on { opacity: 1; visibility: visible; pointer-events: auto; transform: translateY(0); transition: opacity 150ms ease, transform 150ms var(--ease-encore-box), visibility 0s; }
      #spn-shell .modern-search-bar { display: flex; align-items: center; gap: 4px; padding: 10px 10px 8px 4px; background: var(--bg-elevated); }
      #spn-shell .modern-search-input-box { flex: 1; height: 40px; background: var(--gray-15); border-radius: 8px; display: flex; align-items: center; padding: 0 12px; gap: 8px; }
      #spn-shell .modern-search-input { flex: 1; border: none; outline: none; background: transparent; color: var(--text-base); caret-color: var(--green); font-size: 15px; user-select: text; min-width: 0; }
      #spn-shell .modern-search-input::placeholder { color: var(--text-subdued); }
      #spn-shell .live-search-results { flex: 1; overflow-y: auto; padding: 8px 16px 160px; scrollbar-width: none; }

      /* Library Screen */
      #spn-shell .library-sticky-header { position: sticky; top: 0; z-index: 20; background: var(--bg-base); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35); padding-bottom: 10px; }
      #spn-shell .library-top-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px 10px; }
      #spn-shell .library-top-left { display: flex; align-items: center; gap: 12px; }
      #spn-shell .library-top-actions { display: flex; align-items: center; gap: 2px; }
      #spn-shell .icon-btn { width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: var(--text-base); transition: transform 120ms var(--ease-encore-btn), background-color 150ms ease; }
      #spn-shell .icon-btn:active { transform: scale(0.9); }
      #spn-shell .icon-btn.subdued { color: var(--text-subdued); }
      #spn-shell .icon-btn.active-green { color: var(--green); }
      #spn-shell .library-sort-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px 6px; }
      #spn-shell .sort-trigger { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; padding: 4px 0; }
      #spn-shell .library-list { padding: 4px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
      #spn-shell .library-list.grid-mode { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 10px; }
      #spn-shell .spn-lib { display: flex; align-items: center; gap: 12px; width: 100%; padding: 4px 0; text-align: left; transition: transform 140ms var(--ease-encore-box); }
      #spn-shell .spn-lib:active { transform: scale(0.98); }
      #spn-shell .spn-lib .spn-c { width: 64px; height: 64px; border-radius: 4px; flex: none; }
      #spn-shell .spn-lib.is-artist .spn-c { border-radius: 50%; }
      #spn-shell .spn-lib > div:last-child { flex: 1; min-width: 0; }
      #spn-shell .spn-lib b { display: block; font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 3px; }
      #spn-shell .spn-lib span, #spn-shell .spn-sub { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--text-subdued); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell .library-list.grid-mode .spn-lib { flex-direction: column; align-items: flex-start; gap: 6px; }
      #spn-shell .library-list.grid-mode .spn-lib .spn-c { width: 100%; height: auto; aspect-ratio: 1 / 1; }
      #spn-shell .library-list.grid-mode .spn-lib b { font-size: 13px; font-weight: 700; width: 100%; }

      /* Covers, Detail, Track Rows */
      #spn-shell .spn-c { background: var(--g, linear-gradient(135deg, #2b2b30, #161618)); position: relative; overflow: hidden; display: grid; place-items: center; color: #ffffffc8; font-weight: 800; }
      #spn-shell .spn-c img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
      #spn-shell .detail-hero { padding: 14px 16px 16px; background: linear-gradient(180deg, var(--detail-color, #2c4a52) 0%, rgba(18, 18, 18, 0.85) 85%, var(--bg-base) 100%); }
      #spn-shell .detail-back-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
      #spn-shell .detail-art-box { display: flex; justify-content: center; margin-bottom: 18px; }
      #spn-shell .detail-art { width: 204px; height: 204px; border-radius: 4px; box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55); overflow: hidden; }
      #spn-shell .detail-art img, #spn-shell .detail-art .ch-pl-fallback { width: 100%; height: 100%; object-fit: cover; display: block; }
      #spn-shell .detail-art .ch-pl-grid { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; width: 100%; height: 100%; }
      #spn-shell .detail-title { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 6px; }
      #spn-shell .detail-stats { font-size: 12px; color: var(--text-subdued); margin-bottom: 14px; }
      #spn-shell .detail-action-bar { display: flex; align-items: center; justify-content: space-between; }
      #spn-shell .detail-action-left, #spn-shell .detail-action-right { display: flex; align-items: center; gap: 8px; }
      #spn-shell .detail-play-fab { width: 48px; height: 48px; border-radius: 50%; background: var(--green); color: #000000; display: inline-flex; align-items: center; justify-content: center; transition: transform 120ms var(--ease-encore-btn); }
      #spn-shell .detail-play-fab:active { transform: scale(0.9); }

      #spn-shell .spn-track { display: flex; align-items: center; gap: 12px; width: 100%; padding: 7px 0; text-align: left; }
      #spn-shell .spn-track .spn-c { width: 48px; height: 48px; border-radius: 3px; flex: none; }
      #spn-shell .spn-track > .spn-tmeta { min-width: 0; flex: 1; }
      #spn-shell .spn-track b { display: block; font-size: 15px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px; }
      #spn-shell .spn-track.cur b { color: var(--green); font-weight: 700; }
      #spn-shell .popular-rank { width: 18px; text-align: center; font-size: 13px; color: var(--text-subdued); font-variant-numeric: tabular-nums; flex-shrink: 0; }

      /* Artist Page */
      #spn-shell .artist-hero { position: relative; height: 280px; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; padding: 12px 16px 18px; background-size: cover; background-position: center; }
      #spn-shell .artist-hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; z-index: 0; pointer-events: none; }
      #spn-shell .artist-hero-overlay { position: absolute; inset: 0; z-index: 1; background: linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(18,18,18,0.2) 45%, rgba(18,18,18,0.95) 95%, #121212 100%); pointer-events: none; }
      #spn-shell .artist-hero-top { position: relative; z-index: 2; display: flex; justify-content: space-between; align-items: center; }
      #spn-shell .artist-hero-bottom { position: relative; z-index: 2; }
      #spn-shell .artist-name-xl { font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.05; }
      #spn-shell .artist-controls-bar { padding: 4px 16px 14px; display: flex; align-items: center; justify-content: space-between; }
      #spn-shell .follow-pill { height: 32px; padding: 0 16px; border-radius: 9999px; border: 1px solid rgba(255,255,255,0.45); background: transparent; color: #ffffff; font-size: 13px; font-weight: 700; }
      #spn-shell .follow-pill.following { border-color: var(--green); color: var(--green); }
      #spn-shell .about-artist-card { margin: 0 16px 24px; padding: 18px; border-radius: 10px; background: linear-gradient(155deg, #2a2a2a 0%, #181818 100%); }
      #spn-shell .artist-pick-card { margin: 0 16px 24px; padding: 12px; border-radius: 8px; background: var(--bg-elevated, #1f1f1f); display: flex; align-items: center; gap: 12px; cursor: pointer; }
      #spn-shell .spn-np-blur.has-canva-vid { filter: none; transform: translate3d(0, 0, 0); }
      #spn-shell .spn-np-blur.has-canva-vid::after { background: linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.16) 36%, color-mix(in srgb, var(--npbg, #18141c) 56%, rgba(0,0,0,0.68)) 72%, #000000 100%); }
      #spn-shell .spn-np-blur .spn-canva-lyr-vid { position: absolute; inset: -6%; width: 112%; height: 112%; object-fit: cover; display: block; z-index: 0; pointer-events: none; filter: blur(10px) saturate(1.18) brightness(0.68); transform: translate3d(0,0,0) scale(1.06); }

      /* 1:1 Spotify Encore Settings UI (Normal Spotify UI only) */
      #spn-shell .push-sticky-topbar { position: sticky; top: 0; z-index: 12; height: 52px; padding: 0 8px; background: rgba(18, 18, 18, 0.94); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      #spn-shell .push-topbar-left { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1; }
      #spn-shell .push-topbar-title { font-size: 17px; font-weight: 700; color: var(--text-base); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell .settings-search-bar { margin: 4px 16px 12px; height: 40px; border-radius: 6px; background: #242424; display: flex; align-items: center; padding: 0 12px; gap: 10px; color: var(--text-subdued); }
      #spn-shell .settings-search-input { flex: 1; background: transparent; border: none; outline: none; color: #ffffff; font-size: 14px; user-select: text; min-width: 0; }
      #spn-shell .settings-search-input::placeholder { color: var(--text-subdued); }
      #spn-shell .settings-cat-row { display: flex; align-items: center; gap: 14px; padding: 13px 16px; cursor: pointer; transition: background-color 140ms ease; width: 100%; text-align: left; }
      #spn-shell .settings-cat-row:active { background: rgba(255,255,255,0.07); }
      #spn-shell .settings-cat-icon { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; color: var(--text-base); flex-shrink: 0; }
      #spn-shell .settings-cat-title { font-size: 15.5px; font-weight: 400; color: var(--text-base); }
      #spn-shell .settings-cat-sub { font-size: 12px; color: var(--text-subdued); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell .settings-group { padding: 14px 16px 6px; }
      #spn-shell .settings-group-title { font-size: 14.5px; font-weight: 700; color: var(--text-base); margin-bottom: 8px; }
      #spn-shell .setting-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 11px 0; cursor: pointer; width: 100%; text-align: left; }
      #spn-shell .setting-row.disabled { opacity: 0.45; }
      #spn-shell .setting-title { font-size: 15px; font-weight: 400; color: var(--text-base); margin-bottom: 2px; }
      #spn-shell .setting-desc { font-size: 12.5px; color: var(--text-subdued); line-height: 1.35; }
      #spn-shell .setting-note { font-size: 11.5px; color: var(--text-subdued); margin-top: 4px; line-height: 1.3; opacity: 0.88; }
      #spn-shell .encore-switch { position: relative; width: 44px; height: 24px; border-radius: 999px; border: none; background: #535353; cursor: pointer; flex-shrink: 0; transition: background-color 160ms ease; }
      #spn-shell .encore-switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #ffffff; transition: transform 160ms var(--ease-encore-btn); }
      #spn-shell .encore-switch.on { background: var(--green, #1ed760); }
      #spn-shell .encore-switch.on::after { transform: translateX(20px); }
      #spn-shell .encore-slider { width: 100%; accent-color: var(--green, #1ed760); margin-top: 8px; cursor: pointer; }
      #spn-shell .settings-input { width: 100%; margin-top: 6px; height: 38px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.16); background: #282828; color: #ffffff; padding: 0 10px; font-size: 13px; outline: none; user-select: text; }
      #spn-shell .setting-radio-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; cursor: pointer; width: 100%; text-align: left; }
      #spn-shell .radio-dot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid #727272; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; }
      #spn-shell .radio-dot.on { border-color: var(--green, #1ed760); }
      #spn-shell .radio-dot.on::after { content: ''; width: 10px; height: 10px; border-radius: 50%; background: var(--green, #1ed760); }
      #spn-shell .seg-choice-row { display: flex; gap: 8px; margin-top: 8px; }
      #spn-shell .seg-choice-btn { flex: 1; height: 34px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.22); background: transparent; color: var(--text-base); font-size: 12.5px; font-weight: 700; cursor: pointer; }
      #spn-shell .seg-choice-btn.active { background: var(--green, #1ed760); border-color: var(--green, #1ed760); color: #000000; }
      #spn-shell .storage-bar-track { height: 10px; border-radius: 999px; overflow: hidden; display: flex; background: #2e2e2e; margin: 10px 0 8px; }
      #spn-shell .storage-legend { display: flex; flex-wrap: wrap; gap: 8px 14px; font-size: 11.5px; color: var(--text-subdued); margin-bottom: 6px; }
      #spn-shell .storage-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 5px; }
      #spn-shell .settings-pill-btn { height: 32px; padding: 0 14px; border-radius: 9999px; border: 1px solid rgba(255,255,255,0.35); background: transparent; color: var(--text-base); font-size: 12.5px; font-weight: 700; cursor: pointer; flex-shrink: 0; }
      #spn-shell .settings-pill-btn.connected { border-color: var(--green, #1ed760); color: var(--green, #1ed760); }
      #spn-shell .lossless-badge { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 3px; background: rgba(30,215,96,0.18); color: var(--green, #1ed760); margin-left: 6px; }
      #spn-shell .spn-eq-curve-card { margin: 8px 16px 14px; padding: 14px; border-radius: 10px; background: linear-gradient(180deg, #22303c 0%, #181818 100%); }
      #spn-shell .spn-eq-bands-row { display: flex; justify-content: space-between; gap: 8px; padding: 6px 0; }
      #spn-shell .spn-eq-band-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px; color: var(--text-subdued); }
      #spn-shell .spn-eq-band-slider { writing-mode: vertical-lr; direction: rtl; height: 106px; width: 22px; accent-color: var(--green, #1ed760); cursor: pointer; }
      #spn-shell .spn-eq-preset-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; cursor: pointer; font-size: 14.5px; width: 100%; text-align: left; }
      #spn-shell .spn-eq-preset-row.active { color: var(--green, #1ed760); font-weight: 700; }
      #spn-shell[data-theme="light"] .push-sticky-topbar { background: rgba(244, 244, 247, 0.94); }
      #spn-shell[data-theme="light"] .settings-search-bar { background: #e8e8ee; color: #555; }
      #spn-shell[data-theme="light"] .settings-search-input { color: #111; }
      #spn-shell[data-theme="light"] .settings-cat-row:active { background: rgba(0,0,0,0.05); }
      #spn-shell[data-theme="light"] .settings-input { background: #e8e8ee; color: #111; border-color: rgba(0,0,0,0.14); }
      #spn-shell[data-theme="light"] .encore-switch { background: #b8b8c2; }
      #spn-shell[data-theme="light"] .seg-choice-btn, #spn-shell[data-theme="light"] .settings-pill-btn { border-color: rgba(0,0,0,0.28); color: #111; }
      #spn-shell[data-theme="light"] .storage-bar-track { background: #dcdce2; }
      #spn-shell[data-theme="light"] .spn-eq-curve-card { background: linear-gradient(180deg, #e8edf2 0%, #dcdce4 100%); }
      #spn-shell[data-theme="light"] .about-artist-card { background: linear-gradient(155deg, #ededf2 0%, #e0e0e6 100%); }

      /* Bottom Gradient, 56px Floating Mini Player & 4-Tab Nav */
      #spn-shell .bottom-gradient-overlay { position: absolute; left: 0; right: 0; bottom: 0; height: 148px; background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.80) 42%, #000000 74%); pointer-events: none; z-index: 15; }
      #spn-shell .mini-player-wrap { position: absolute; left: var(--mini-player-margin); right: var(--mini-player-margin); bottom: calc(var(--bottom-nav-h) + var(--gesture-bar-h) + 4px); z-index: 18; }
      #spn-shell .mini-player {
        position: relative; height: var(--mini-player-h); background: var(--minibg, #2b3a42); border-radius: 6px; padding: 8px;
        display: flex; align-items: center; gap: 10px; cursor: pointer; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
        transition: background-color 300ms ease, transform 120ms var(--ease-encore-btn); overflow: hidden;
      }
      #spn-shell .mini-player .spn-c { width: 40px; height: 40px; border-radius: 4px; flex-shrink: 0; }
      #spn-shell .mini-meta { flex: 1; min-width: 0; text-align: left; }
      #spn-shell .mini-title { font-size: 13px; font-weight: 700; color: var(--text-base); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell .mini-artist { font-size: 12px; color: rgba(255, 255, 255, 0.78); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell .mini-actions { display: flex; align-items: center; gap: 2px; }
      #spn-shell .mini-progress-track { position: absolute; left: 8px; right: 8px; bottom: 0; height: 2px; background: rgba(255, 255, 255, 0.25); border-radius: 2px; overflow: hidden; }
      #spn-shell .mini-progress-fill { height: 100%; width: 100%; background: #ffffff; border-radius: 2px; transform-origin: left center; transform: scaleX(0); will-change: transform; }
      #spn-shell .bottom-nav-wrap { position: absolute; left: 0; right: 0; bottom: 0; z-index: 18; padding-bottom: var(--gesture-bar-h); }
      #spn-shell .bottom-nav { height: var(--bottom-nav-h); display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; padding: 0 8px; }
      #spn-shell .nav-item { height: 100%; color: var(--text-subdued); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 11px; transition: color 120ms ease, transform 120ms var(--ease-encore-btn); }
      #spn-shell .nav-item:active { transform: scale(0.9); }
      #spn-shell .nav-item.active { color: var(--text-base); font-weight: 700; }

      /* Save Morph (+) -> Checkmark (✓) */
      #spn-shell .save-morph-btn { width: 34px; height: 34px; border-radius: 50%; color: var(--text-base); display: inline-flex; align-items: center; justify-content: center; transition: transform 120ms var(--ease-encore-btn); }
      #spn-shell .save-morph-btn.saved { color: var(--green); }
      #spn-shell .save-morph-btn.animating svg { animation: spnSavePop 366ms cubic-bezier(0.2, 0, 0.8, 1); }
      @keyframes spnSavePop { 0% { transform: scale(1) rotate(0deg); } 45% { transform: scale(0.72) rotate(90deg); } 75% { transform: scale(1.16) rotate(135deg); } 100% { transform: scale(1) rotate(0deg); } }

      /* Full-Screen Now Playing Sheet & Lyrics */
      #spn-shell .spn-np {
        position: absolute; inset: 0; z-index: 45;
        background: linear-gradient(180deg, var(--npbg, #3d2c5e) 0%, #1c1824 55%, #121212 100%);
        transform: translateY(105%); visibility: hidden; pointer-events: none;
        transition: transform 200ms var(--ease-accel), visibility 0s linear 200ms;
        overflow-x: hidden; overflow-y: auto; scrollbar-width: none; display: flex; flex-direction: column; padding: max(22px, env(safe-area-inset-top, 22px)) 22px calc(32px + var(--gesture-bar-h));
      }
      #spn-shell .spn-np.on { transform: translateY(0); visibility: visible; pointer-events: auto; transition: transform 150ms var(--ease-decel), visibility 0s; }
      #spn-shell .spn-np-blur { position: absolute; inset: 0; z-index: 0; background-size: cover; background-position: center; filter: blur(10px) saturate(1.22) brightness(0.72); transform: translate3d(0, 0, 0) scale(1.1); backface-visibility: hidden; will-change: opacity; opacity: 0; pointer-events: none; transition: opacity .3s ease; }
      #spn-shell .spn-np-blur::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12, 12, 16, 0.16) 0%, rgba(12, 12, 16, 0.38) 65%, rgba(12, 12, 16, 0.62) 100%); }
      html:not([data-player-bg="solid"]):not([data-player-bg="gradient"]) #spn-shell .spn-np-blur.has-img { opacity: 0.96; }
      #spn-shell .spn-np > *:not(.spn-np-blur) { position: relative; z-index: 1; flex-shrink: 0; }
      #spn-shell .npv-topbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
      #spn-shell .npv-context { text-align: center; flex: 1; min-width: 0; padding: 0 8px; }
      #spn-shell .npv-context-label { font-size: 10.5px; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(255, 255, 255, 0.78); margin-bottom: 2px; }
      #spn-shell .npv-context-name { font-size: 13px; font-weight: 700; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell .npv-art-stage { position: relative; width: min(100%, 37dvh); max-width: 348px; aspect-ratio: 1 / 1; margin: 2px auto 22px; border-radius: 10px; overflow: hidden; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55); transition: transform 280ms var(--ease-encore-box); flex-shrink: 0; }
      #spn-shell .spn-npv { position: relative; overflow-x: hidden; }
      #spn-shell .spn-npv-canva-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; opacity: 0; transition: opacity .35s ease; }
      #spn-shell .spn-npv-canva-bg.ready { opacity: 1; }
      #spn-shell .spn-npv-canva-bg video { width: 100%; height: 100%; object-fit: cover; display: block; }
      #spn-shell .spn-npv-canva-bg::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12,12,16,0.32) 0%, rgba(12,12,16,0.18) 38%, rgba(12,12,16,0.72) 72%, rgba(12,12,16,0.96) 100%); pointer-events: none; }
      #spn-shell .spn-npv > *:not(.spn-npv-canva-bg) { position: relative; z-index: 1; }
      #spn-shell .npv-art-stage.has-full-canva { opacity: 0; height: 22dvh; min-height: 120px; pointer-events: auto; box-shadow: none; background: transparent; }
      #spn-shell .npv-art-stage .spn-canva-vid { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 2; opacity: 0; transition: opacity .35s ease; pointer-events: none; display: block; }
      #spn-shell .npv-art-stage .spn-canva-vid.ready { opacity: 1; }
      #spn-shell .npv-art-stage .spn-canva-pill { position: absolute; left: 10px; bottom: 10px; z-index: 3; padding: 3px 9px; border-radius: 99px; font-size: 10px; font-weight: 800; letter-spacing: .06em; background: rgba(0,0,0,0.52); color: rgba(255,255,255,0.92); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); pointer-events: none; }
      #spn-shell:not(.playing) .npv-art-stage { transform: scale(0.92); }
      #spn-shell .npv-track-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; flex-shrink: 0; }
      #spn-shell .npv-track-meta { flex: 1; min-width: 0; }
      #spn-shell .npv-track-title { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 4px; }
      #spn-shell .npv-track-artist-row { display: inline-flex; align-items: center; gap: 6px; font-size: 15px; color: rgba(255, 255, 255, 0.78); cursor: pointer; }
      #spn-shell .spn-seek { width: 100%; height: 4px; min-height: 4px; flex-shrink: 0; border-radius: 2px; background: rgba(255, 255, 255, .28); position: relative; margin-bottom: 8px; cursor: pointer; touch-action: none; display: block; }
      #spn-shell .spn-seek::before { content: ""; position: absolute; left: 0; right: 0; top: -14px; bottom: -14px; }
      #spn-shell .spn-seek i { position: absolute; inset: 0; background: #fff; border-radius: 2px; transform-origin: left center; transform: scaleX(0); will-change: transform; }
      #spn-shell .spn-seek u { position: absolute; top: -4px; left: 0; width: 12px; height: 12px; border-radius: 50%; background: #fff; margin-left: -6px; transform: translate3d(0, 0, 0); will-change: transform; }
      #spn-shell .spn-times { display: flex; justify-content: space-between; font-size: 11px; color: rgba(255, 255, 255, 0.68); margin-bottom: 16px; font-variant-numeric: tabular-nums; flex-shrink: 0; }
      #spn-shell .npv-controls { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-shrink: 0; }
      #spn-shell .npv-ctrl-btn { position: relative; width: 44px; height: 44px; color: #ffffff; display: inline-flex; align-items: center; justify-content: center; transition: transform 120ms var(--ease-encore-btn), color 150ms ease; }
      #spn-shell .npv-ctrl-btn.active { color: var(--green); }
      #spn-shell .npv-ctrl-btn.active::after { content: ''; position: absolute; bottom: 4px; width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
      #spn-shell .npv-play-btn { width: 64px; height: 64px; border-radius: 50%; background: #ffffff; color: #000000; display: inline-flex; align-items: center; justify-content: center; transition: transform 120ms var(--ease-encore-btn); }
      #spn-shell .npv-play-btn:active { transform: scale(0.9); }
      #spn-shell .npv-bottom-utils { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-shrink: 0; }
      #spn-shell .npv-lyrics-card { border-radius: 16px; background: color-mix(in srgb, var(--npbg, #4f3a75) 85%, #1a1a1d); padding: 18px; cursor: pointer; min-height: 175px; margin-bottom: 18px; flex-shrink: 0; }
      #spn-shell .npv-lyrics-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; font-size: 15px; font-weight: 800; }
      #spn-shell .spn-lyr-prev { font-size: 18px; font-weight: 800; line-height: 1.4; color: #ffffff; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
      #spn-shell .spn-lyrics { z-index: 48; }
      #spn-shell .spn-lbody { flex: 1; overflow-y: auto; padding: 6px 0 20px; scrollbar-width: none; }
      #spn-shell .spn-lbody::-webkit-scrollbar { display: none; }
      #spn-shell .spn-ll.cur {
        color: #ffffff;
        text-shadow:
          0 0 calc(22px * var(--lyr-glow-mult, 0.55)) rgba(255, 255, 255, calc(0.85 * var(--lyr-glow-mult, 0.55))),
          0 0 calc(42px * var(--lyr-glow-mult, 0.55)) rgba(255, 255, 255, calc(0.48 * var(--lyr-glow-mult, 0.55)));
      }
      #spn-shell .spn-ll { display: block; width: 100%; text-align: left; font-size: 21px; font-weight: 800; line-height: 1.24; margin: 0 0 14px; color: rgba(255, 255, 255, .44); transition: color .25s, transform .25s; transform-origin: left; }
      #spn-shell .spn-ll.cur { color: #ffffff; transform: scale(1.03); }
      #spn-shell .spn-ll.past { color: rgba(255, 255, 255, .82); }
      #spn-shell .spn-lfoot { padding-top: 8px; }

      /* Sheets, Drawer, Modals, Push Sticky Topbar, AI Hero */
      #spn-shell .spn-scrim { position: absolute; inset: 0; background: rgba(0, 0, 0, .65); z-index: 50; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 220ms ease, visibility 0s linear 220ms; }
      #spn-shell .spn-scrim.on { opacity: 1; visibility: visible; pointer-events: auto; transition: opacity 220ms ease, visibility 0s; }
      #spn-shell .account-drawer {
        position: absolute; top: 0; bottom: 0; left: 0; width: 82%; max-width: 330px; z-index: 56; background: #1f1f1f;
        transform: translateX(-100%); visibility: hidden; pointer-events: none;
        transition: transform 240ms var(--ease-encore-btn), visibility 0s linear 240ms;
        padding: max(42px, env(safe-area-inset-top, 42px)) 18px 28px; display: flex; flex-direction: column; overflow-y: auto;
      }
      #spn-shell .account-drawer.on { transform: translateX(0); visibility: visible; pointer-events: auto; transition: transform 240ms var(--ease-encore-btn), visibility 0s; }
      #spn-shell .drawer-profile { display: flex; align-items: center; gap: 12px; padding-bottom: 18px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); margin-bottom: 14px; cursor: pointer; text-align: left; }
      #spn-shell .drawer-item { display: flex; align-items: center; gap: 14px; padding: 13px 4px; font-size: 15px; font-weight: 500; color: var(--text-base); cursor: pointer; text-align: left; width: 100%; }
      #spn-shell .bottom-sheet {
        position: absolute; left: 0; right: 0; bottom: 0; z-index: 55; background: #1f1f1f;
        border-radius: 16px 16px 0 0; padding: 10px 18px calc(28px + var(--gesture-bar-h));
        transform: translateY(100%); opacity: 0; visibility: hidden; pointer-events: none;
        transition: transform 300ms var(--ease-encore-btn), opacity 220ms ease, visibility 0s linear 300ms;
        max-height: 82%; overflow-y: auto; scrollbar-width: none;
      }
      #spn-shell .bottom-sheet.on { transform: translateY(0); opacity: 1; visibility: visible; pointer-events: auto; transition: transform 300ms var(--ease-encore-btn), opacity 220ms ease, visibility 0s; }
      #spn-shell .sheet-handle { width: 36px; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.3); margin: 0 auto 14px; }
      #spn-shell .create-item { display: flex; align-items: center; gap: 14px; padding: 12px 4px; cursor: pointer; border-radius: 8px; width: 100%; text-align: left; }
      #spn-shell .create-icon-circle { width: 48px; height: 48px; border-radius: 50%; background: #2c2c2c; display: flex; align-items: center; justify-content: center; color: #a7a7a7; flex-shrink: 0; }
      #spn-shell .create-title-row { display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 700; color: var(--text-base); margin-bottom: 2px; }
      #spn-shell .beta-pill { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: var(--opacity-white-15); color: #ffffff; }
      #spn-shell .create-desc { font-size: 12.5px; color: var(--text-subdued); }
      #spn-shell .spn-round { width: 38px; height: 38px; border-radius: 50%; background: rgba(0, 0, 0, .48); display: grid; place-items: center; flex: none; }
      #spn-shell .spn-fld { width: 100%; padding: 12px; border-radius: 8px; border: 0; background: var(--surface2); color: #fff; font-size: 15px; margin: 8px 0 12px; outline: 0; user-select: text; }
      #spn-shell .spn-go, #spn-shell .btn-primary-green { width: 100%; background: var(--green); color: #000; text-align: center; border-radius: 999px; font-weight: 800; padding: 12px 18px; font-size: 14px; }
      #spn-shell .btn-secondary { height: 38px; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.35); color: #fff; font-weight: 700; font-size: 13px; }
      #spn-shell .ai-hero-card { margin: 10px 16px 16px; padding: 16px; border-radius: 12px; background: linear-gradient(145deg, #1b3b2b 0%, #1c1f2e 60%, #181818 100%); border: 1px solid rgba(30, 215, 96, 0.25); }
      #spn-shell .ai-prompt-box { width: 100%; min-height: 76px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.15); background: rgba(0,0,0,0.45); color: #fff; padding: 10px 12px; resize: none; font-size: 14px; outline: none; user-select: text; }
      #spn-shell .spn-modal-back { position: absolute; inset: 0; z-index: 60; background: rgba(0, 0, 0, .58); display: none; align-items: flex-end; justify-content: center; padding: 12px; }
      #spn-shell .spn-modal-back.on { display: flex; }
      #spn-shell .spn-modal-card { width: 100%; max-height: 84%; overflow-y: auto; background: linear-gradient(155deg, rgba(36, 38, 48, 0.88), rgba(20, 21, 28, 0.82)); -webkit-backdrop-filter: blur(12px) saturate(140%); backdrop-filter: blur(12px) saturate(140%); color: var(--fg, #fff); border-radius: 26px; padding: 18px; border: 1px solid rgba(255,255,255,0.22); box-shadow: 0 24px 56px rgba(0, 0, 0, .56), inset 0 1px 0 rgba(255,255,255,0.24); }
      #spn-shell[data-theme="light"] .spn-modal-card { background: linear-gradient(155deg, rgba(255, 255, 255, 0.88), rgba(242, 244, 250, 0.80)); color: #16161a; border-color: rgba(255,255,255,0.82); box-shadow: 0 24px 56px rgba(0, 0, 0, .16), inset 0 1px 0 rgba(255,255,255,0.96); }
      #spn-shell[data-theme="light"] .eq-spatial-card { background: rgba(0,0,0,0.045); border-color: rgba(0,0,0,0.09); }
      #spn-shell[data-theme="light"] .eq-spatial-ico { background: rgba(0,0,0,0.08); }
      #spn-shell[data-theme="light"] .eq-preset-chip, #spn-shell[data-theme="light"] .eq-bands-card { background: rgba(0,0,0,0.045); border-color: rgba(0,0,0,0.09); color: #111111; }
      #spn-shell[data-theme="light"] .eq-preset-chip.on { background: var(--ac, #1ed760); color: #fff; }
      #spn-shell[data-theme="light"] .eq-spatial-card.on .eq-spatial-ico { color: #fff; }
      #spn-shell .spn-empty { text-align: center; padding: 36px 12px; color: var(--sub); }
      #spn-shell .spn-empty b { display: block; color: var(--text-base); font-size: 17px; margin-bottom: 6px; }
      #spn-shell .spn-toast { position: absolute; left: 50%; bottom: 138px; transform: translate(-50%, 18px); background: #fff; color: #000; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: 700; opacity: 0; pointer-events: none; transition: .22s; z-index: 70; max-width: 90%; }
      #spn-shell .spn-toast.s { opacity: 1; transform: translate(-50%, 0); }
      #spn-shell .spn-tophd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
      #spn-shell .spn-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
      #spn-shell .spn-stat-card { background: var(--surface); border-radius: 12px; padding: 14px; }
      #spn-shell .spn-stat-card b { font-size: 24px; display: block; color: var(--green); }
      #spn-shell .spn-edit-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; }
      #spn-shell .spn-edit-inp { width: 86%; margin: 10px auto 12px; display: block; background: transparent; border: 0; border-bottom: 1px solid #ffffff38; color: var(--text-base); font-size: 22px; font-weight: 800; text-align: center; padding: 8px 4px; outline: 0; }
      /* 1:1 Spotify v9.0.44 Spotlight, Episode Card, Explore Clips, Inline Search, Canvas & Share Cards */
      #spn-shell .picked-card { position: relative; z-index: 2; margin: 0 16px 24px; padding: 14px; border-radius: 8px; background: linear-gradient(135deg, #2b2338 0%, #1c1c20 100%); display: flex; gap: 14px; align-items: center; cursor: pointer; transition: transform 150ms var(--ease-encore-box); animation: mpTopPickIn 320ms cubic-bezier(.22, .61, .36, 1) both; }
      #spn-shell .picked-card:active { transform: scale(0.98); }
      #spn-shell .picked-art { width: 104px; height: 104px; border-radius: 4px; flex-shrink: 0; overflow: hidden; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45); }
      #spn-shell .picked-art .spn-c { width: 100%; height: 100%; border-radius: 4px; }
      #spn-shell .picked-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; min-height: 104px; text-align: left; }
      #spn-shell .picked-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; }
      #spn-shell .ep-play-pill { width: 34px; height: 34px; border-radius: 50%; border: none; background: #ffffff; color: #000000; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: transform 120ms var(--ease-encore-btn); }
      #spn-shell .ep-play-pill:active { transform: scale(0.9); }
      #spn-shell .episode-feature-card { position: relative; z-index: 2; margin: 0 16px 24px; padding: 16px; border-radius: 10px; background: linear-gradient(145deg, #27323f 0%, #191d22 100%); cursor: pointer; text-align: left; transition: transform 150ms var(--ease-encore-box); }
      #spn-shell .episode-feature-card:active { transform: scale(0.98); }
      #spn-shell .ep-top { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
      #spn-shell .ep-art { width: 64px; height: 64px; border-radius: 6px; flex-shrink: 0; overflow: hidden; }
      #spn-shell .ep-meta-tag { font-size: 11px; color: var(--text-subdued); margin-bottom: 4px; }
      #spn-shell .ep-title { font-size: 15px; font-weight: 700; line-height: 1.25; margin-bottom: 3px; }
      #spn-shell .ep-show { font-size: 12px; color: var(--text-subdued); }
      #spn-shell .ep-desc { font-size: 12.5px; color: #d6d6d6; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-bottom: 14px; }
      #spn-shell .ep-actions { display: flex; align-items: center; justify-content: space-between; }
      #spn-shell .section-subtitle { font-size: 11px; color: var(--text-subdued); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 2px; display: block; }
      #spn-shell .media-card.compact { width: 114px; }
      #spn-shell .media-card.compact .media-card-art-wrap { width: 114px; height: 114px; }
      #spn-shell .explore-clips-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; padding: 0 16px 20px; }
      #spn-shell .clip-card { position: relative; aspect-ratio: 9 / 15; border-radius: 8px; overflow: hidden; cursor: pointer; display: flex; flex-direction: column; justify-content: flex-end; padding: 10px; text-align: left; transition: transform 150ms var(--ease-encore-box); }
      #spn-shell .clip-card:active { transform: scale(0.96); }
      #spn-shell .clip-card::before { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0, 0, 0, 0.08) 35%, rgba(0, 0, 0, 0.82) 100%); z-index: 1; }
      #spn-shell .clip-card-tag { position: relative; z-index: 2; font-size: 13px; font-weight: 700; color: #ffffff; }
      #spn-shell .lib-inline-search { display: none; padding: 4px 16px 10px; gap: 8px; align-items: center; }
      #spn-shell .lib-inline-search.open { display: flex; }
      #spn-shell .lib-add-tile { width: 64px; height: 64px; background: #242424; display: flex; align-items: center; justify-content: center; color: #b3b3b3; flex-shrink: 0; }
      #spn-shell .library-list.grid-mode .lib-add-tile { width: 100%; height: auto; aspect-ratio: 1 / 1; }
      #spn-shell .chip-close-btn { width: 32px; height: 32px; border-radius: 50%; border: none; background: var(--opacity-white-10); color: var(--text-base); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; }
      #spn-shell .npv-sheet.canvas-on, #spn-shell .spn-np.canvas-on { --spn-canvas-on: 1; }
      #spn-shell .npv-device-pill { display: inline-flex; align-items: center; gap: 6px; background: transparent; border: none; color: var(--green); font-size: 12px; font-weight: 700; cursor: pointer; padding: 6px 0; }
      #spn-shell .npv-card { border-radius: 14px; background: #242424; padding: 16px; margin-top: 14px; cursor: pointer; text-align: left; }
      #spn-shell .share-targets-row { display: flex; justify-content: space-between; gap: 6px; overflow-x: auto; padding: 12px 2px 6px; }
      #spn-shell .share-target { display: flex; flex-direction: column; align-items: center; gap: 7px; flex: 1 0 54px; cursor: pointer; }
      #spn-shell .share-target-icon { width: 46px; height: 46px; border-radius: 50%; background: #2c2c2c; display: flex; align-items: center; justify-content: center; color: #ffffff; }
      #spn-shell .share-target-label { font-size: 11px; color: var(--text-subdued); text-align: center; white-space: nowrap; }
      .spn-minus-btn { width: 28px; height: 28px; border: 0; background: transparent; color: #b3b3b3; display: grid; place-items: center; cursor: pointer; flex: none; }
      #spn-shell .npv-lyrics-card { display: block !important; opacity: 1 !important; visibility: visible !important; height: auto; min-height: 132px; padding: 16px 16px 18px; margin-bottom: 16px; transition: background-color 220ms ease; position: relative; z-index: 2; }
      #spn-shell .spn-lyr-prev { display: flex; flex-direction: column; gap: 8px; font-size: 17px; font-weight: 800; line-height: 1.32; color: #ffffff; -webkit-line-clamp: unset; overflow: visible; }
      #spn-shell .spn-lyr-line { font-size: 17px; font-weight: 800; line-height: 1.32; color: rgba(255, 255, 255, 0.56); transition: color 180ms ease; word-break: break-word; }
      #spn-shell .spn-lyr-line.cur { color: #ffffff; }
      #spn-shell .spn-lyr-line.next { color: rgba(255, 255, 255, 0.72); }
      #spn-shell .spn-lyr-line.empty { font-size: 15px; font-weight: 700; color: rgba(255, 255, 255, 0.78); }
      #spn-shell[data-theme="light"] .spn-lyr-line { color: rgba(17, 17, 17, 0.52); }
      #spn-shell[data-theme="light"] .spn-lyr-line.cur { color: #111111; }
      #spn-shell[data-theme="light"] .spn-lyr-line.next { color: rgba(17, 17, 17, 0.74); }
      #spn-shell[data-theme="light"] .spn-lyr-line.empty { color: rgba(17, 17, 17, 0.7); }
      #spn-shell #spn-queue { background: #121212; padding: 0; overflow: hidden; display: flex; flex-direction: column; }
      #spn-shell[data-theme="light"] #spn-queue { background: #f4f4f7 !important; color: #111111 !important; }
      #spn-shell .spnq-topbar { flex: none; display: flex; align-items: center; justify-content: space-between; padding: calc(var(--status-bar-h, 0px) + 12px) 14px 10px; gap: 8px; }
      #spn-shell .spnq-close-btn { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; color: #ffffff; background: transparent; flex: none; }
      #spn-shell[data-theme="light"] .spnq-close-btn { color: #111111; }
      #spn-shell .spnq-title { flex: 1; min-width: 0; text-align: center; font-size: 15px; font-weight: 700; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell[data-theme="light"] .spnq-title { color: #111111; }
      #spn-shell .spnq-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 16px 20px; scrollbar-width: none; }
      #spn-shell .spnq-body::-webkit-scrollbar { display: none; }
      #spn-shell .spnq-sec-head { display: flex; align-items: center; justify-content: space-between; margin: 18px 0 8px; gap: 10px; }
      #spn-shell .spnq-sec-head:first-child { margin-top: 6px; }
      #spn-shell .spnq-sec-title { font-size: 16px; font-weight: 800; color: #ffffff; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #spn-shell[data-theme="light"] .spnq-sec-title { color: #111111; }
      #spn-shell .spnq-clear-btn { border: 0; background: transparent; color: #b3b3b3; font-size: 13px; font-weight: 700; padding: 6px 4px; cursor: pointer; flex: none; }
      #spn-shell .spnq-clear-btn:active { opacity: 0.7; }
      #spn-shell .spnq-now { display: flex; align-items: center; gap: 12px; padding: 6px 0 10px; }
      #spn-shell .spnq-now .spn-c { width: 46px; height: 46px; border-radius: 4px; flex: none; }
      #spn-shell .spnq-now-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; cursor: pointer; text-align: left; padding: 0; }
      #spn-shell .spnq-now-trow { display: flex; align-items: center; gap: 5px; min-width: 0; width: 100%; }
      #spn-shell .spnq-now-title { font-size: 15px; font-weight: 700; color: #1ed760; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
      #spn-shell #spn-queue .play-eq s { background: #1ed760; }
      #spn-shell[data-theme="light"] .spnq-now-title { color: #118c44; }
      #spn-shell[data-theme="light"] #spn-queue .play-eq s { background: #118c44; }
      #spn-shell .spnq-sub { width: 100%; font-size: 13px; color: #b3b3b3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
      #spn-shell[data-theme="light"] .spnq-sub { color: #555555; }
      #spn-shell .spnq-now-more { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; color: #b3b3b3; flex: none; }
      #spn-shell .spnq-list { position: relative; display: flex; flex-direction: column; }
      #spn-shell .spnq-row { display: flex; align-items: center; gap: 14px; padding: 10px 0; min-height: 58px; box-sizing: border-box; position: relative; transition: transform .12s ease, opacity .12s ease; }
      #spn-shell .spnq-row.dragging { opacity: 0.96; z-index: 4; background: rgba(40, 40, 44, 0.96); border-radius: 8px; padding-left: 6px; padding-right: 6px; box-shadow: 0 10px 24px rgba(0, 0, 0, 0.45); }
      #spn-shell .spnq-chk { width: 34px; height: 34px; display: grid; place-items: center; flex: none; padding: 0; border: 0; background: transparent; cursor: pointer; margin-left: -6px; }
      #spn-shell .spnq-circle { width: 22px; height: 22px; border-radius: 50%; border: 1.8px solid rgba(255, 255, 255, 0.46); display: grid; place-items: center; transition: background-color .15s ease, border-color .15s ease, transform .14s ease; }
      #spn-shell .spnq-chk.on .spnq-circle { background: #ffffff; border-color: #ffffff; color: #121212; transform: scale(1.04); }
      #spn-shell[data-theme="light"] .spnq-circle { border-color: rgba(0, 0, 0, 0.35); }
      #spn-shell[data-theme="light"] .spnq-chk.on .spnq-circle { background: #1ed760; border-color: #1ed760; color: #000000; }
      #spn-shell .spnq-chk .ic { width: 14px; height: 14px; }
      #spn-shell .spnq-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; cursor: pointer; text-align: left; padding: 0; }
      #spn-shell .spnq-title { width: 100%; font-size: 15px; font-weight: 600; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
      #spn-shell[data-theme="light"] .spnq-title { color: #111111; }
      #spn-shell .spnq-grip { width: 36px; height: 38px; display: grid; place-items: center; color: #8c8c8c; flex: none; touch-action: none; cursor: grab; margin-right: -6px; }
      #spn-shell .spnq-grip .ic { width: 20px; height: 20px; }
      #spn-shell .spnq-bottom { flex: none; background: linear-gradient(180deg, rgba(18, 18, 18, 0.88) 0%, #121212 24%); padding: 12px 20px calc(18px + var(--gesture-bar-h, 0px)); display: flex; align-items: center; justify-content: space-between; border-top: 1px solid rgba(255, 255, 255, 0.06); min-height: 82px; }
      #spn-shell[data-theme="light"] .spnq-bottom { background: #f4f4f7; border-top-color: rgba(0, 0, 0, 0.08); }
      #spn-shell .spnq-bottom.selecting { justify-content: center; gap: 14px; }
      #spn-shell .spnq-remove-btn { background: transparent; border: 1px solid rgba(255, 255, 255, 0.3); color: #ffffff; font-size: 13px; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase; padding: 11px 28px; border-radius: 999px; cursor: pointer; transition: transform .12s ease, background-color .15s ease; }
      #spn-shell .spnq-remove-btn:active { transform: scale(0.95); background: rgba(255, 255, 255, 0.12); }
      #spn-shell[data-theme="light"] .spnq-remove-btn { border-color: rgba(0, 0, 0, 0.25); color: #111111; }
      #spn-shell .spnq-cancel-btn { background: transparent; border: 0; color: #b3b3b3; font-size: 13px; font-weight: 700; padding: 10px 14px; cursor: pointer; }
      #spn-shell .spnq-play-btn { width: 54px; height: 54px; border-radius: 50%; background: #ffffff; color: #000000; display: grid; place-items: center; cursor: pointer; transition: transform .12s ease; }
      #spn-shell .spnq-play-btn:active { transform: scale(0.92); }
      #spn-shell[data-theme="light"] .spnq-play-btn { background: #111111; color: #ffffff; }
      #spn-shell .spnq-ctl-btn { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; color: #ffffff; background: transparent; cursor: pointer; }
      #spn-shell[data-theme="light"] .spnq-ctl-btn { color: #111111; }
      #spn-shell .spnq-ctl-btn.dim { color: rgba(255, 255, 255, 0.65); }
      #spn-shell[data-theme="light"] .spnq-ctl-btn.dim { color: rgba(0, 0, 0, 0.55); }
      /* Center text-input modals cleanly above Android IME without shifting Audio FX sliders or shrinking root viewport */
      #mp-root .ch-modal:has(input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="color"]), textarea) {
        align-items: center;
        padding-top: calc(var(--status-bar-h, 0px) + 16px);
        padding-bottom: calc(16px + var(--ime-inset, 0px));
      }
      #mp-root .ch-modal:has(input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="color"]), textarea) .ch-modal-card {
        border-radius: 22px;
        margin: auto 0;
        max-height: calc(100% - var(--status-bar-h, 0px) - var(--ime-inset, 0px) - 32px);
        transform: none;
      }
      #spn-shell .spn-modal-back:has(input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="color"]), textarea) {
        align-items: center;
        padding-top: calc(var(--status-bar-h, 0px) + 16px);
        padding-bottom: calc(16px + var(--ime-inset, 0px));
      }
      #spn-shell .spn-modal-back:has(input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="color"]), textarea) .spn-modal-card {
        border-radius: 22px;
        margin: auto 0;
        max-height: calc(100% - var(--status-bar-h, 0px) - var(--ime-inset, 0px) - 32px);
      }
      html.kb-open #spn-shell .bottom-sheet.on {
        max-height: calc(100% - var(--status-bar-h, 0px) - var(--ime-inset, 0px) - 12px);
        padding-bottom: calc(16px + var(--ime-inset, 0px));
      }
      /* 4-Stage Audio Signal Pipeline Card (Track Info -> Decoder -> Resampler -> DSP) */
      /* Animated Node-Flow Audio Signal Pipeline */
      @keyframes pipeDotFlow {
        0%   { transform: translate3d(-50%, 0, 0); opacity: 0; }
        20%  { opacity: 1; }
        80%  { opacity: 1; }
        100% { transform: translate3d(-50%, 24px, 0); opacity: 0; }
      }
      @keyframes pipeLivePulse {
        0%, 100% { transform: scale(1); opacity: 0.92; }
        50%      { transform: scale(1.38); opacity: 0.55; }
      }
      @keyframes pipeCardIn {
        from { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.97); }
        to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      #mp-root .pipe-wrap, #spn-shell .pipe-wrap {
        margin-top: 12px;
        border-radius: 20px;
        padding: 14px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
      }
      #mp-root[data-theme="light"] .pipe-wrap, #spn-shell[data-theme="light"] .pipe-wrap {
        background: rgba(255, 255, 255, 0.56);
        border-color: rgba(0, 0, 0, 0.08);
      }
      #mp-root .pipe-title, #spn-shell .pipe-title {
        font-size: 11.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: rgba(255, 255, 255, 0.74);
        margin-bottom: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .pipe-live-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 10.5px;
        font-weight: 700;
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(52, 211, 153, 0.16);
        color: #34d399;
      }
      .pipe-live-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #34d399;
        animation: pipeLivePulse 1.5s ease-in-out infinite;
      }
      #mp-root .pipe-stage, #spn-shell .pipe-stage {
        position: relative;
        border-radius: 15px;
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.14);
        padding: 10px 12px;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        animation: pipeCardIn 0.34s cubic-bezier(.22, 1, .36, 1) both;
      }
      #mp-root .pipe-stage-hd, #spn-shell .pipe-stage-hd {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 3px;
      }
      .pipe-conn {
        position: relative;
        height: 26px;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }
      .pipe-conn-line {
        position: relative;
        width: 2px;
        height: 100%;
        background: linear-gradient(180deg, rgba(96, 165, 250, 0.35), rgba(52, 211, 153, 0.75));
        border-radius: 2px;
      }
      .pipe-flow-dot {
        position: absolute;
        top: -2px;
        left: 50%;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #6ee7b7;
        box-shadow: 0 0 8px #34d399;
        animation: pipeDotFlow 1.25s linear infinite;
        will-change: transform, opacity;
      }
      .pipe-conn-tag {
        position: absolute;
        left: calc(50% + 12px);
        font-size: 9.5px;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: rgba(255, 255, 255, 0.48);
        white-space: nowrap;
      }
      #mp-root .pipe-stage-name, #spn-shell .pipe-stage-name {
        font-size: 13px;
        font-weight: 700;
        color: var(--fg, #fff);
      }
      #mp-root .pipe-badge, #spn-shell .pipe-badge {
        font-size: 11px;
        font-weight: 600;
        padding: 0;
        border-radius: 0;
        background: transparent;
        color: rgba(255, 255, 255, 0.68);
        white-space: nowrap;
      }
      #mp-root[data-theme="light"] .pipe-badge, #spn-shell[data-theme="light"] .pipe-badge {
        color: rgba(17, 17, 17, 0.64);
        background: transparent;
      }
      #mp-root .pipe-sub, #spn-shell .pipe-sub {
        font-size: 12px;
        line-height: 1.4;
        color: rgba(255, 255, 255, 0.78);
        background: transparent !important;
        padding: 0 !important;
        margin: 0;
        word-break: break-word;
      }
      #mp-root[data-theme="light"] .pipe-sub, #spn-shell[data-theme="light"] .pipe-sub {
        color: rgba(17, 17, 17, 0.74);
      }
      #mp-root .pipe-arrow, #spn-shell .pipe-arrow {
        text-align: center;
        font-size: 12px;
        font-weight: 700;
        color: rgba(255, 255, 255, 0.45);
        line-height: 16px;
        opacity: 0.85;
      }
      #mp-root[data-theme="light"] .pipe-arrow, #spn-shell[data-theme="light"] .pipe-arrow {
        color: rgba(17, 17, 17, 0.4);
      }

      /* ================== 6 UNIFIED SPRING & MORPH ANIMATIONS ================== */
      @keyframes mpSquashPop {
        0% { transform: scale(1, 1); }
        32% { transform: scale(1.16, 0.84); }
        68% { transform: scale(0.94, 1.06); }
        100% { transform: scale(1, 1); }
      }
      @keyframes mpHandoffIn {
        from { opacity: 0; transform: translate3d(0, 8px, 0) scale(0.985); }
        to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      @keyframes mpSkelShimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }
      @keyframes mpBtnSpin {
        to { transform: rotate(360deg); }
      }

      /* ====== DESIGN POLISH: SVH, ZERO HORIZONTAL SCROLL, ONE-LINE BUTTONS, FEWER LINES, EASED GRADIENTS, HANGING QUOTES ====== */
      #mp-root #scroll, #mp-root #view, #spn-shell .spn-view, #spn-shell .push-screen,
      #mp-root .ch-modal-card, #spn-shell .spn-modal-card {
        max-width: 100%;
        overflow-x: hidden;
        overflow-x: clip;
        box-sizing: border-box;
      }
      #mp-root .full, #spn-shell .spn-np {
        height: 100vh;
        height: 100svh;
        max-height: 100svh;
        overflow-x: hidden;
        overflow-x: clip;
      }
      #mp-root .ch-modal, #spn-shell .spn-modal-back {
        min-height: 100svh;
      }
      /* Keep all buttons/tabs/pills crisp on a single line */
      #mp-root button, #spn-shell button {
        white-space: nowrap;
      }
      #mp-root .st-row, #spn-shell .setting-row, #mp-root .row, #mp-root .ch-li {
        white-space: normal;
      }
      #mp-root .ch-btn, #mp-root .ch-seg button, #mp-root .mp-lyr-pill, #spn-shell .spn-chip,
      #mp-root .nav-tab, #spn-shell .bottom-nav button {
        white-space: nowrap !important;
        flex-shrink: 0;
      }
      /* Fewer alignment lines: clean borderless surface spacing instead of noisy hairlines */
      #mp-root .st-row, #mp-root .ch-li, #mp-root .st-acc-body, #mp-root .row,
      #spn-shell .setting-row, #spn-shell .spn-list-row {
        border-bottom-color: transparent !important;
        border-top-color: transparent !important;
      }
      #mp-root .st-row + .st-row, #mp-root .ch-li + .ch-li {
        margin-top: 2px;
      }
      /* Eased multi-stop gradients (smooth cubic-eased alpha falloff) */
      #mp-root .pc::before {
        background: linear-gradient(
          180deg,
          rgba(0,0,0,0) 0%,
          rgba(0,0,0,0.04) 24%,
          rgba(0,0,0,0.14) 46%,
          rgba(0,0,0,0.36) 66%,
          rgba(0,0,0,0.68) 84%,
          rgba(0,0,0,0.88) 100%
        ) !important;
      }
      #mp-root .lyr {
        -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.12) 4%, rgba(0,0,0,0.48) 9%, rgba(0,0,0,0.88) 14%, #000 18%, #000 78%, rgba(0,0,0,0.82) 84%, rgba(0,0,0,0.38) 91%, rgba(0,0,0,0.08) 97%, rgba(0,0,0,0) 100%) !important;
        mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.12) 4%, rgba(0,0,0,0.48) 9%, rgba(0,0,0,0.88) 14%, #000 18%, #000 78%, rgba(0,0,0,0.82) 84%, rgba(0,0,0,0.38) 91%, rgba(0,0,0,0.08) 97%, rgba(0,0,0,0) 100%) !important;
      }
      /* Hang quote marks outside the text edge so every line starts on one crisp vertical edge */
      #mp-root blockquote, #spn-shell blockquote,
      #mp-root .mp-quote, #spn-shell .mp-quote {
        position: relative;
        hanging-punctuation: first allow-end last;
        padding-inline-start: 0.72em;
        text-indent: 0;
      }
      #mp-root blockquote::before, #spn-shell blockquote::before,
      #mp-root .mp-quote::before, #spn-shell .mp-quote::before {
        content: "“";
        position: absolute;
        inset-inline-start: 0;
        top: -0.06em;
        font-family: Georgia, serif;
        font-weight: 700;
        font-size: 1.35em;
        line-height: 1;
        opacity: 0.45;
        pointer-events: none;
      }
      #mp-root blockquote::after, #spn-shell blockquote::after,
      #mp-root .mp-quote::after, #spn-shell .mp-quote::after {
        content: "”";
        font-family: Georgia, serif;
        font-weight: 700;
        font-size: 1.2em;
        opacity: 0.45;
        margin-inline-start: 0.08em;
      }

      /* 1. Toggle Squash (Settings toggles, buttons, swatches, rows, tabs — NO permanent will-change layer bloat) */
      html:not([data-anim-mode="none"]) #mp-root .tg,
      html:not([data-anim-mode="none"]) #mp-root .mp-tg,
      html:not([data-anim-mode="none"]) #spn-shell .tg,
      html:not([data-anim-mode="none"]) #mp-root .spn-tg,
      html:not([data-anim-mode="none"]) #spn-shell .spn-tg,
      html:not([data-anim-mode="none"]) #mp-root .ch-seg button,
      html:not([data-anim-mode="none"]) #mp-root .st-row,
      html:not([data-anim-mode="none"]) #mp-root .ch-btn {
        transition: transform .26s cubic-bezier(.34, 1.56, .64, 1), opacity .2s ease;
      }
      html:not([data-anim-mode="none"]) .mp-squash-hit {
        animation: mpSquashPop .32s cubic-bezier(.22, 1.28, .36, 1);
      }
      html:not([data-anim-mode="none"]) #mp-root .tg::after,
      html:not([data-anim-mode="none"]) #spn-shell .tg::after {
        transition: transform .28s cubic-bezier(.34, 1.48, .64, 1);
      }

      /* 2. Gliding Tab (Bottom Bar + Search Filter Bar + Segmented Controls) */
      #mp-root .tabs, #spn-shell .bottom-nav, #mp-root .seg, .mp-search-tabs {
        position: relative;
      }
      .mp-tab-glide {
        position: absolute;
        left: 0;
        top: 0;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.18);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.22);
        pointer-events: none;
        z-index: 0;
        opacity: 0;
        transition: transform .32s cubic-bezier(.22, 1.18, .36, 1), width .28s cubic-bezier(.22, 1.18, .36, 1), opacity .18s ease;
        will-change: transform;
      }
      #mp-root[data-theme="light"] .mp-tab-glide,
      #spn-shell[data-theme="light"] .mp-tab-glide {
        background: rgba(0, 0, 0, 0.08);
        border-color: rgba(0, 0, 0, 0.09);
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
      }
      #mp-root .tabs button, #spn-shell .bottom-nav button, #mp-root .seg button, .mp-search-tabs button {
        position: relative;
        z-index: 1;
      }

      /* Keep modals/sheets smooth using GPU-only opacity+translate (NO menu-from-button) */
      html:not([data-anim-mode="none"]) #mp-root .ch-modal.open .ch-modal-card,
      html:not([data-anim-mode="none"]) #spn-shell .spn-modal-back.on .spn-modal-card {
        animation: mpHandoffIn .24s cubic-bezier(.22, 1, .36, 1) both;
      }

      /* 4. Skeleton Handoff */
      .mp-skel-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 0;
      }
      .mp-skel-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 10px;
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.04);
      }
      .mp-skel-box {
        border-radius: 10px;
        background: linear-gradient(100deg, rgba(255,255,255,0.06) 20%, rgba(255,255,255,0.16) 50%, rgba(255,255,255,0.06) 80%);
        background-size: 200% 100%;
        animation: mpSkelShimmer 1.25s linear infinite;
      }
      .mp-skel-circle {
        border-radius: 50% !important;
        background: linear-gradient(100deg, rgba(255,255,255,0.07) 20%, rgba(255,255,255,0.20) 50%, rgba(255,255,255,0.07) 80%);
        background-size: 200% 100%;
        animation: mpSkelShimmer 1.25s linear infinite;
      }
      #mp-root[data-theme="light"] .mp-skel-box,
      #mp-root[data-theme="light"] .mp-skel-circle,
      #spn-shell[data-theme="light"] .mp-skel-box {
        background: linear-gradient(100deg, rgba(0,0,0,0.06) 20%, rgba(0,0,0,0.14) 50%, rgba(0,0,0,0.06) 80%);
        background-size: 200% 100%;
      }
      html:not([data-anim-mode="none"]) .mp-handoff-in {
        animation: mpHandoffIn .24s cubic-bezier(.22, 1, .36, 1) both;
        will-change: transform, opacity;
      }

      /* 5. Button to Progress */
      .mp-btn-prog {
        position: relative;
        transition: opacity .2s ease, transform .22s cubic-bezier(.34, 1.4, .64, 1);
      }
      .mp-btn-prog.is-loading {
        pointer-events: none;
        opacity: 0.9;
        transform: scale(0.96);
      }
      .mp-btn-prog .mp-btn-spin {
        display: inline-block;
        width: 14px;
        height: 14px;
        border: 2px solid currentColor;
        border-right-color: transparent;
        border-radius: 50%;
        vertical-align: -2px;
        margin-right: 6px;
        animation: mpBtnSpin .7s linear infinite;
      }
      .mp-btn-prog.is-done {
        transform: scale(1.04);
      }

      /* 6. Elastic Pull (minimal visual indicator dot — NO "Pull to refresh" / "Release to refresh" text) */
      .mp-elastic-pill {
        position: sticky;
        top: 8px;
        z-index: 12;
        margin: -22px auto 6px;
        width: 34px;
        height: 8px;
        border-radius: 999px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.22);
        opacity: 0;
        transform: translate3d(0, -10px, 0) scale(0.8);
        transition: opacity .18s ease, transform .22s cubic-bezier(.22, 1.2, .36, 1);
        pointer-events: none;
      }
      .mp-elastic-pill .mp-elastic-dot {
        width: 14px;
        height: 3px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.72);
        transition: transform .2s cubic-bezier(.34, 1.5, .64, 1), opacity .2s ease;
      }
      .mp-elastic-pill.ready .mp-elastic-dot {
        background: var(--ac, #fa2d48);
        transform: scaleX(1.65);
      }
      #mp-root[data-theme="light"] .mp-elastic-pill,
      #spn-shell[data-theme="light"] .mp-elastic-pill {
        background: rgba(0, 0, 0, 0.14);
      }
      .mp-elastic-pill.vis {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
      }

      /* Respect minimum & none animation modes on both html[data-anim-mode] and #mp-root[data-anim] */
      html[data-anim-mode="minimum"] .mp-squash-hit,
      #mp-root[data-anim="minimum"] .mp-squash-hit,
      html[data-anim-mode="minimum"] #mp-root .ch-modal.open .ch-modal-card,
      html[data-anim-mode="minimum"] #spn-shell .spn-modal-back.on .spn-modal-card {
        animation-duration: .14s !important;
      }
      html[data-anim-mode="none"] .mp-squash-hit,
      #mp-root[data-anim="none"] .mp-squash-hit,
      html[data-anim-mode="none"] .mp-handoff-in,
      #mp-root[data-anim="none"] .mp-handoff-in,
      html[data-anim-mode="none"] #mp-root .ch-modal.open .ch-modal-card,
      html[data-anim-mode="none"] #spn-shell .spn-modal-back.on .spn-modal-card {
        animation: none !important;
      }
      html[data-anim-mode="none"] .mp-tab-glide,
      html[data-anim-mode="none"] .mp-btn-prog,
      html[data-anim-mode="none"] .mp-elastic-pill,
      #mp-root[data-anim="none"] .mp-tab-glide {
        transition: none !important;
      }
    `;
  }

  let stylesInjected = false;
  function injectStyles() {
    if (!IS_DESKTOP_EXT && document.head && typeof document.querySelector === 'function') {
      try {
        let vp = document.querySelector('meta[name="viewport"]');
        if (!vp) {
          vp = document.createElement('meta');
          vp.setAttribute('name', 'viewport');
          document.head.appendChild(vp);
        }
        vp.setAttribute('content', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
      } catch (_mpErr) { mpLogWarn("06_styles", _mpErr); }
    }
    if (stylesInjected || document.getElementById('mp-player-style')) {
      stylesInjected = true;
      return;
    }
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const style = document.createElement('style');
    style.id = 'mp-player-style';
    style.textContent = buildStyles();
    parent.appendChild(style);
    stylesInjected = true;
    injectAdBlockStyle();
  }

  function ensureCookieBannerHiddenStyle() {
    try {
      try {
        if (!String(document.cookie || '').includes('OptanonAlertBoxClosed')) {
          document.cookie = 'OptanonAlertBoxClosed=2026-12-01T00:00:00.000Z; Domain=.spotify.com; Path=/; Secure; SameSite=Lax; Max-Age=31536000';
        }
      } catch (_mpErr) { mpLogWarn("06_styles", _mpErr); }
      const parent = document.head || document.documentElement;
      if (parent && !document.getElementById('mp-cookie-hide-style')) {
        const cs = document.createElement('style');
        cs.id = 'mp-cookie-hide-style';
        cs.textContent = '#onetrust-consent-sdk, #onetrust-banner-sdk, .onetrust-pc-dark-filter, [id^="onetrust-"] { display: none !important; visibility: hidden !important; pointer-events: none !important; opacity: 0 !important; }';
        parent.appendChild(cs);
      }
      document.getElementById('onetrust-accept-btn-handler')?.click?.();
      document.getElementById('onetrust-consent-sdk')?.remove?.();
    } catch (_mpErr) { mpLogWarn("06_styles", _mpErr); }
  }

  function injectAdBlockStyle() {
    ensureCookieBannerHiddenStyle();
    if (PR.adBlock === false) {
      try { document.getElementById('mp-adblock-style')?.remove(); } catch (_mpErr) { mpLogWarn("06_styles", _mpErr); }
      return;
    }
    if (document.getElementById('mp-adblock-style')) return;
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const adStyle = document.createElement('style');
    adStyle.id = 'mp-adblock-style';
    adStyle.textContent = `
      #onetrust-consent-sdk,
      #onetrust-banner-sdk,
      .onetrust-pc-dark-filter,
      .HomeNativeAdsSection-root,
      .HomePromotionSection-root,
      .HomeSpotlightSection-root,
      .AdContainer-root,
      .VideoTakeover-root,
      .spc-highlight-focal-point-container,
      [data-testid="ad-slot-container"],
      [data-testid*="ad-slot"],
      [data-testid*="hpto"],
      [data-testadtype]:not([data-testadtype="ad-type-none"]),
      [data-ad-id],
      [aria-label*="Advertisement" i],
      [aria-label*="Sponsored" i],
      [aria-label*="Upgrade to Premium" i],
      [aria-label*="Explore Premium" i],
      [title*="Explore Premium" i],
      a[href*="/ad/"],
      .ButtonInner-sc-14ud5tc-0.fcsOIN,
      [data-testid="upsell-dialog"],
      [data-testid="upsell-download-app-button"],
      [data-testid="mobile-web-upsell"],
      [data-testid*="premium-upsell"] {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
        height: 0 !important;
        max-height: 0 !important;
        overflow: hidden !important;
      }
    `;
    parent.appendChild(adStyle);
  }

