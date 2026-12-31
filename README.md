# Lucent Music Player (Desktop, Android & Browser Extension)

A fast, modular web player client and browser extension built with **Rust (`tao` + `wry`)**, **Kotlin (Android)**, and a lightweight **modular JavaScript UI engine** (`src/ui/01..12.js`) for **`open.spotify.com`**. It features the **Tidewater 3-column Desktop UI**, the **Lucent Liquid Glass Mobile & Tablet UI**, an optional **Encore (Normal) UI**, multi-provider synced lyrics with Romanization & English translation, looping Canva / Music Video playback, **AutoMix** & gapless transitions, a **10-band Graphic & Parametric EQ with AutoEQ**, customizable **Android home-screen widgets**, **20 languages**, **in-app GitHub Releases auto-updates**, and built-in tracker/ad filtering.

---

## Table of Contents
- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [Quick Guide: AutoMix & Auto-Update](#quick-guide-automix--auto-update)
- [How This Project Is Built](#how-this-project-is-built)
- [Installation Guide (All Devices)](#installation-guide-all-devices)
  - [1. Windows (`windows/Lucent-Setup.exe`)](#1-windows-windowslucent-setupexe)
  - [2. Linux — All Distros (`linux/build_linux.sh`)](#2-linux--all-distros-linuxbuild_linuxsh)
  - [3. Desktop Browsers (Chrome, Edge, Brave, Opera, Vivaldi)](#3-desktop-browsers-chrome-edge-brave-opera-vivaldi)
  - [4. Android Phone & Tablet](#4-android-phone--tablet)
  - [5. iPhone / iPad (iOS via Extensions)](#5-iphone--ipad-ios-via-extensions)
- [Building from Source](#building-from-source)
- [Keyboard Shortcuts & UI Switching](#keyboard-shortcuts--ui-switching)
- [Project Structure](#project-structure)
- [Disclaimer](#disclaimer)

---

## Screenshots

### Desktop (Windows & Linux — Fullscreen Video / Canvas + Synced Lyrics)
| Fullscreen Video & Synced Lyrics | Player Controls & Lyric Providers |
| :---: | :---: |
| ![Desktop Fullscreen Video and Lyrics](docs/screenshots/desktop-lyrics-video-1.jpg) | ![Desktop Fullscreen Controls and Sources](docs/screenshots/desktop-lyrics-video-2.jpg) |

### Android Phone & Tablet (Lucent Liquid Glass UI — v1.2.2)
| Home & Liquid Glass Refraction | Dynamic Artist Page | Canva Lyrics & 4-Dot Breaks |
| :---: | :---: | :---: |
| ![Mobile Home UI](docs/screenshots/mobile-home.png) | ![Dynamic Full-Bleed Artist Page](docs/screenshots/mobile-artist.png) | ![Blurred Canva Mode Lyrics](docs/screenshots/mobile-lyrics-v122.png) |

| Lock Screen (Art Mode) | Lock Screen (Stacked Words Lyrics) | Lock Screen (Landscape) |
| :---: | :---: | :---: |
| ![Lock Screen Art Mode](docs/screenshots/mobile-lock-art-v122.png) | ![Lock Screen Stacked Words](docs/screenshots/mobile-lock-stacked-v122.png) | ![Lock Screen Landscape](docs/screenshots/mobile-lock-landscape.png) |

| Pinned Playlists (Max 4) | Dead-Center Scrolled Search Circle | Weekly Recap Poster |
| :---: | :---: | :---: |
| ![Pinned Playlists in Library](docs/screenshots/mobile-library-pinned-v122.png) | ![Scrolled Search Circle](docs/screenshots/mobile-search-circle-v122.png) | ![Weekly Recap Poster](docs/screenshots/mobile-weekly-recap.png) |

| Settings & Refined Back Icon | Smoked Song Options | Parametric EQ & AutoEQ |
| :---: | :---: | :---: |
| ![Settings v1.2.2](docs/screenshots/mobile-settings-v122.png) | ![Song Options Sheet](docs/screenshots/mobile-song-menu.png) | ![Parametric EQ Editor](docs/screenshots/mobile-eq-parametric.png) |

| Appearance & Liquid Glass | Performance Mode Note | Display, Language & Updates |
| :---: | :---: | :---: |
| ![Appearance and Liquid Glass Settings](docs/screenshots/mobile-appearance.png) | ![Performance Mode Settings](docs/screenshots/mobile-perf-mode.png) | ![Display Language and Updates Settings](docs/screenshots/mobile-display-lang.png) |

---

## Key Features

### Interface & Design
- **Triple UI Support:** Switch smoothly between **Tidewater Desktop UI** (Windows/Linux/Desktop browser), **Lucent Liquid Glass UI** (Android/Mobile browsers/Tablets), and **Spotify Normal (Encore) UI** — preferences stay synced automatically.
- **Liquid Glass Engine (`Frosted`, `Regular`, `Dark`):** Adjustable glass blur and lens refraction with live preview, layered specular edge rims, light/dark/AMOLED themes, custom accent color picker, and corner-radius presets (`12px` / `18px` / `24px`).
- **Adaptive Across Devices:** Responsive CSS grid and centered floating dock layouts for narrow phones (`320px+`), standard phones, foldables, small & large tablets (`720px+` / `1024px+`), and desktop screens (including a 2-column full-bleed Artist page and landscape Lock Screen).
- **3D Cover Flow & Custom Home Layout:** Choose `Recent Plays`, `Playlists`, or `Liked Songs` for the Home carousel; reorder or hide Home sections, toggle the Radio tab, hide the Explore tab, or enable a sleek Compact Dock.
- **Smooth Motion & Low-End Performance:** Unified animations (`All`, `Minimal`, `Off`), **Performance Mode** (`Auto`, `Full FX`, `Balanced`, `Low-End`) with a live `"What changes"` explanation card, optical Liquid Glass refraction (use **Balanced** or **Low-End** on older phones if heavy SVG refraction causes scroll stutter), adaptive display refresh rate (`Adaptive` / `60` / `90` / `120 Hz`), Reduce Blur toggle, and automatic battery saver at `≤ 20%`.
- **Reorganized Full-Page Settings & Custom Dropdowns:** Zero native Android `<select>` spinners — every picker uses a custom Liquid Glass dropdown sheet. Quick-switch accounts directly from the Settings header, with dedicated pages for **Appearance**, **Lock Screen**, **Home & Navigation**, **Audio**, **Lyrics & Stats**, **Performance**, **Local Music**, **Storage**, **Backup & Restore** (Local JSON/M3U + **Google Drive** via Android Files/SAF), **Miscellaneous**, **Account**, and **Language & Updates**.
- **Full-Screen Dynamic Artist Page:** Full-bleed artist hero photo melting behind the status bar into a dominant color sampled from the artist's profile picture, centered editorial serif title, cream-white Play circle, and frosted Shuffle / Follow actions.
- **20 Languages (Custom Dropdown Menu):** English, Hindi, Spanish, French, German, Japanese, Portuguese, Arabic (RTL), Korean, Chinese, Russian, Italian, Turkish, Indonesian, Bengali, Punjabi, Tamil, Telugu, Marathi, and Urdu (RTL).

### Playback, Audio & Transitions
- **Gapless Playback & Queue Pre-Caching:** Upcoming queued tracks warm metadata, artwork, lyrics, and direct audio buffers while the current track plays, and Spotify sequential switches use native `skipToNext()` to minimize transition latency.
- **AutoMix & Crossfade:** Three DJ-style transition modes (**Beat Blend**, **Cut on the Beat**, **Smooth Fade**), tempo stretching (`preservesPitch` on local audio), and configurable crossfade (`0–12 s`). **Platform limit:** true dual-deck overlapping crossfade/AutoMix works for **Local Files only**; Spotify Web's single-stream Widevine DRM prevents two simultaneous Spotify streams, so Spotify tracks use a smooth volume fade + early `skipToNext()`.
- **Audio Quality & Pitch Control:** Separate **Wi-Fi** and **Mobile Data** quality preferences (including local **Lossless FLAC / ALAC** playback), Data Saver, Volume Normalization, Autoplay, and Pitch Control (`-6` to `+6` semitones).
- **Equalizer, AutoEQ & Spatial FX:** **10-band Graphic EQ**, **5-band Parametric EQ**, headphone **AutoEQ** profiles with curve import/export, Android system equalizer integration, Bass Boost, Mono Audio, and **8D / Dolby Atmos** spatial audio.
- **Local Music Library:** Import individual audio files (`.mp3`, `.m4a`, `.flac`, `.alac`, `.wav`, `.ogg`) or entire folders on device, add them to playlists, and customize local track titles/covers.
- **Built-in Request Filtering:** Filters tracker and sponsored endpoints across desktop, Android, and browser extension builds.

### Lyrics, Stats & Widgets
- **Multi-Provider Synced Lyrics:** Automatic fallback across `Spotify`, `LRCLIB`, `BetterLyrics`, `LyricsPlus`, `lrc.red / BiniLyrics`, `Lyrics.ovh`, `NetEase`, and `Kugou`, with `Line by Line`, `Word by Word`, and `Single Alphabet` modes, responsive screen-fitted sizing, shine glow, sync offset (`-3.0s` to `+3.0s`), phonetic **Romanization**, and **English translation**.
- **Canva & Music Video Mode:** Portrait and landscape Canva / music video playback with full-bleed progressive frosted-glass blur behind the bottom player controls, full-blur (`38px`) video backdrop in Lyrics view, idle auto-hide controls, and automatic fallback when a track has no video.
- **Lucent Lock Screen Mode (Android):**
  - **Display over other apps & Auto-Show:** Grants optional `SYSTEM_ALERT_WINDOW` permission to open cleanly over the lock screen when playback is active and the screen turns off (stays pinned until you tap **`×`** or swipe down; never glitches when paused).
  - **Player View:** Full-bleed cover art or live looping **Canva** video fading into a dominant-color bottom gradient, Star Favorite & Quotes buttons, waveform-ridge seek bar, wide dominant-tinted `Play`/`Pause` pill, and **Auto-hide Shuffle & Repeat** pills.
  - **Dual Lyrics Modes:** **Stacked Words** (bold serif date, large hollow outlined serif clock, cascading 4-word WAAPI spring animation synced via `requestAnimationFrame`) and **Classic Scroll** (progressive word-by-word highlight + Romanized & translated lyrics), plus optional **Blur Unfocused Lyrics** and **Always-On Display**.
- **Sleep Timer Dropdown:** Custom Liquid Glass picker with **End of current song**, **End of queue**, and `5–90 min` timers working across both Spotify Web and local audio.
- **Weekly Recap & Accurate `stats.fm` Sync:** Animated 8-slide weekly recap powered by exact 7-day **stats.fm** or Local Stats with trimmed 10-second `.m4a` previews (HTTP Range + weekly caching for instant reopens), 5 poster themes, native `Save PNG`, and Android Share sheet. Also includes on-device weekly/yearly listening charts synced via **stats.fm** (canonical `customId`, accurate `streams`/`playedMs` sorting, 4-week vs Lifetime windows). *(Last.fm has been removed.)*
- **Android Home-Screen Widgets:** Customizable **Now Playing**, **Vinyl Record**, **Square Vinyl**, **MUJI CD**, **Lyrics Preview**, **Music Quote**, **Playlist**, **Recent Plays**, **Listening History**, and **Stats** widgets styled with your active Liquid Glass settings.
- **Native Haptics:** View-level feedback combined with Android 10+ predefined `VibrationEffect` waveforms (`EFFECT_TICK`, `EFFECT_CLICK`, `EFFECT_HEAVY_CLICK`).

---

## Quick Guide: AutoMix & Auto-Update

### Where are AutoMix Settings?
- **Lucent UI:** Open **Settings** (profile avatar) → **Audio** → **Playback, AutoMix & Pitch**.
  - Toggle **AutoMix** on/off, pick **AutoMix Transition Style** (**Beat Blend**, **Cut on the Beat**, or **Smooth Fade**), toggle **AutoMix Tempo Stretching**, and adjust **Pitch Control** or **Gapless Playback**.
- **Spotify Normal UI:** Open **Settings** → **Playback** → **Track transitions** (**Crossfade**, **Gapless playback**, **Automix**).

### How to Use Auto-Update (Android)
- **For Users:**
  1. Go to **Settings → Display, Language & Updates**.
  2. Keep **Auto-Check for Updates** enabled to silently check GitHub Releases shortly after startup, or tap **Check for Updates** anytime.
  3. When a newer release is available, Lucent downloads the `.apk` directly in-app and opens Android's package installer (you may be prompted once to allow *Install unknown apps* for Lucent).
  4. **Upgrading from `v1.2.0` to signed `v1.2.1`:** Because `v1.2.1+` is signed with a dedicated release keystore (instead of a debug key), Android requires a **one-time uninstall** of debug-signed `v1.2.0` before installing `v1.2.1`. Future releases (`v1.2.2+`) will auto-update in place smoothly.
- **For Maintainers (Publishing a Release):**
  1. Bump `versionCode` and `versionName` in `android/app/build.gradle.kts`, `extension/manifest.json`, and `Cargo.toml` (current: `1.2.2`, `versionCode = 7`).
  2. Provide signing credentials via gitignored `android/keystore.properties` or env vars (`LUCENT_KEYSTORE_PATH`, `LUCENT_KEYSTORE_PASSWORD`, `LUCENT_KEY_ALIAS`, `LUCENT_KEY_PASSWORD`) and run `./gradlew assembleRelease`.
  3. Create a new **GitHub Release** on [`lostagainZ/Lucent-music`](https://github.com/lostagainZ/Lucent-music/releases) with a higher tag (e.g., `v1.2.3`) and attach the signed `.apk` asset.
  4. Users on older signed versions will automatically be notified in-app on next launch or manual check.

### Android 13+ Restricted Settings (Lock Screen Overlay)
- Turning on **Display over other apps** for sideloaded APKs on Android 13+ may be greyed out until you open **App Info → 3-dot menu (top-right) → Allow restricted settings**. Lock Screen Settings includes an inline notice and 2-step guide with direct shortcuts to both toggles.

---

## How This Project Is Built

- **Rust Native Shell ([src/lib.rs](src/lib.rs), [src/policy.rs](src/policy.rs), [Cargo.toml](Cargo.toml)):**
  - Uses `tao` + `wry` (**WebView2** on Windows, **GTK3 + WebKitGTK** on Linux, **Android WebView JNI** on Android) with DRM & autoplay enabled and domain locking strictly to `spotify.com` subdomains.
- **Desktop Parity Bridge ([src/desktop_bridge.js](src/desktop_bridge.js)):**
  - Embedded into the Windows & Linux binaries so standalone desktop builds share the exact same lyrics, profile, artwork color, and video-lookup capabilities as the browser extension via a host-allowlisted Rust HTTPS proxy.
- **Modular UI Engine (`src/ui/01..12.js` → [src/player_ui.js](src/player_ui.js)):**
  - Split into 12 focused modules bundled and validated by [scripts/build_player_ui.mjs](scripts/build_player_ui.mjs) and [scripts/build_extension.mjs](scripts/build_extension.mjs) (zero `.innerHTML =` policy check enforced at build time).
  - Handles Spotify WebPlayback / Harmony integration, MSE recovery, queue management, local IndexedDB audio storage, synced lyrics, EQ/spatial DSP, Liquid Glass rendering, Lucent UI, and Normal Encore UI.
- **Android (`android/`):**
  - Loads the compiled `libspotify_browser.so` (`cdylib`), enforces origin-locked `TrustedBridge` (`addWebMessageListener`), and bridges media notifications, Lock Screen overlay (`ACTION_SCREEN_OFF` + `SYSTEM_ALERT_WINDOW`), Google Drive / local backup SAF document pickers, Quick Settings tile, system equalizer, native haptics, refresh rate, GitHub Releases auto-updater (`MediaBridgeUpdater.kt`), and all home-screen widgets (`WidgetRenderer.kt`).
- **Chrome Manifest V3 Extension (`extension/`):**
  - Runs `page_bridge.js`, `player_ui.js`, and `desktop_ui.js` in the page's `MAIN` world on `https://open.spotify.com/*`, relaying CORS-free metadata calls via `content_bridge.js` → `background.js` and blocking ad domains via `declarativeNetRequest`.

---

## Installation Guide (All Devices)

### 1. Windows (`windows/Lucent-Setup.exe`)
1. Download or open **[windows/Lucent-Setup.exe](windows/Lucent-Setup.exe)** (or grab the latest installer from GitHub Releases).
2. Click **Browse...** to choose any custom install folder (default: `%LOCALAPPDATA%\Programs\Spotify`).
3. Click **Install** and sign in with your Spotify account when the window opens.

### 2. Linux — All Distros (`linux/build_linux.sh`)
Works on **Debian / Ubuntu / Mint / Pop!_OS (`apt`)**, **Fedora / RHEL / Nobara (`dnf`)**, **Arch / Manjaro / EndeavourOS (`pacman`)**, **openSUSE (`zypper`)**, **Void (`xbps`)**, and **Alpine (`apk`)**:
```bash
git clone https://github.com/lostagainZ/Lucent-music.git
cd Lucent-Spotify-web
chmod +x linux/build_linux.sh
./linux/build_linux.sh
```
Pass `--prefix /custom/path` to install non-interactively to a custom folder. The script installs GTK3/WebKitGTK/`curl`/Rust if needed, compiles the release binary, installs the icon & desktop entry, and generates an `uninstall-spotify.sh` helper.

### 3. Desktop Browsers (Chrome, Edge, Brave, Opera, Vivaldi)
1. Clone/download this repository (or extract the extension archive from GitHub Releases).
2. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
3. Enable **Developer mode**, click **Load unpacked**, and select the **`extension/`** folder.
4. Visit `https://open.spotify.com/`.

### 4. Android Phone & Tablet
- **Option A — Native Android APK (`android/`):** Download the signed **`Lucent-v1.2.1.apk`** from GitHub Releases, or build from source below, and install on any Android 7.0+ (`arm64-v8a`) phone or tablet.
  - **APK Signing Certificate (`SHA-256`):** `23899783224ae6344e02484c09d5ab019a8d7860634da25e402bf1442b10b006`
  - **Upgrading from `v1.2.0`:** Uninstall the older debug-signed `v1.2.0` APK once before installing signed `v1.2.1` (`v1.2.2+` auto-updates smoothly in place).
- **Option B — Mobile Extension Browser (no build needed):** Install **Kiwi**, **Lemur**, **Quetta**, or **Edge Canary** on Android, load the `extension/` folder via Developer mode, and open `https://open.spotify.com/` (desktop site mode off). Mobile browsers automatically launch the **Lucent Liquid Glass UI**.

### 5. iPhone / iPad (iOS via Extensions)
- **Orion Browser (App Store):** Enable Chrome Extension support in Orion Settings, import a zipped copy of `extension/`, and visit `https://open.spotify.com/`.
- **Safari Web Extension (Mac + Xcode):** Run `xcrun safari-web-extension-converter /path/to/extension --app-name "Lucent Spotify"`, build to your device in Xcode, and enable it in **Settings → Safari → Extensions**. *(Full Widevine/DRM web playback on iOS depends on Safari/WebKit policies; Windows, Linux, and Android APK provide full native WebView DRM playback.)*

---

## Building from Source

### Prerequisites
- **Node.js 18+** (bundles `src/ui/` → `src/player_ui.js` & validates `extension/`)
- **Rust toolchain (`rustup`)**
- **For Android:** Android SDK (`compileSdk 35`), NDK (`r27`), JDK 17, and `aarch64-linux-android` Rust target (`rustup target add aarch64-linux-android`)

### 1. Bundle & Validate UI + Extension
```bash
node scripts/build_extension.mjs
```

### 2. Build Windows / Linux Desktop Binary
```bash
cargo build --release
```

### 3. Build Android APK
```bash
cargo build --target aarch64-linux-android --release --lib
cp target/aarch64-linux-android/release/libspotify_browser.so android/app/src/main/jniLibs/arm64-v8a/libspotify_browser.so
cd android
./gradlew assembleDebug   # Windows: .\gradlew.bat assembleDebug
```
The compiled APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Keyboard Shortcuts & UI Switching

### Switching UI Modes
- **Desktop:** Click the **Normal UI / Tidewater UI** toggle, press **`Ctrl + Shift + U`** / **`Alt + U`**, or use **Settings → Account & Cache → Desktop Interface Layout**.
- **Android / Mobile:** Tap the **Lucent UI** quick-switch pill on the top-right of the Spotify Normal UI Home header, or go to **Settings → Account & Cache → Player Interface Layout** to switch between **Lucent UI** and **Spotify Normal UI**.

### Desktop Keyboard Shortcuts
| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `←` / `→` | Previous / Next track |
| `F` | Toggle Fullscreen Lyrics / Video player |
| `Esc` | Exit Fullscreen or close context menu |
| `Ctrl + Shift + U` / `Alt + U` | Switch between Tidewater UI & Spotify Normal UI |

---

## Project Structure

```text
├── src/
│   ├── lib.rs, main.rs, policy.rs   # Rust tao/wry shell & domain policy
│   ├── desktop_bridge.js            # Host-allowlisted desktop proxy bridge
│   ├── player_ui.js                 # Generated bundle (do not edit directly)
│   └── ui/01..12.js                 # Modular UI, audio, lyrics, glass & settings source
├── extension/                       # Chrome Manifest V3 extension (+ mobile mode)
├── android/                         # Kotlin Android host, widgets & auto-updater
├── windows/                         # Windows setup executable & icon assets
├── linux/                           # Universal multi-distro Linux build script
├── scripts/                         # build_player_ui.mjs, build_extension.mjs, LucentSetup.cs
└── docs/screenshots/                # README screenshots
```

---

## Disclaimer
This project is an independent open-source client wrapper and UI customization layer for Spotify Web (`open.spotify.com`). It is **not affiliated with, endorsed by, or sponsored by Spotify AB**. Spotify accounts, streaming DRM, and content availability remain governed by Spotify's terms and your account tier.
