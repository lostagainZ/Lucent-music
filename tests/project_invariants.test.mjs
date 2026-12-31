import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { UI_MODULES } from '../scripts/build_player_ui.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('all UI_MODULES exist and build script produces valid player_ui.js', () => {
  assert.ok(Array.isArray(UI_MODULES) && UI_MODULES.length >= 12);
  for (const mod of UI_MODULES) {
    const p = path.join(ROOT, 'src', 'ui', mod);
    assert.ok(fs.existsSync(p), `Missing UI module: ${mod}`);
  }
  const bundled = path.join(ROOT, 'src', 'player_ui.js');
  const extBundled = path.join(ROOT, 'extension', 'player_ui.js');
  assert.ok(fs.existsSync(bundled), 'src/player_ui.js must exist');
  assert.ok(fs.existsSync(extBundled), 'extension/player_ui.js must exist');
  assert.equal(
    fs.readFileSync(bundled, 'utf8'),
    fs.readFileSync(extBundled, 'utf8'),
    'extension/player_ui.js must stay in sync with src/player_ui.js'
  );
});

test('no .innerHTML assignments exist in src/ui or extension JS', () => {
  const uiDir = path.join(ROOT, 'src', 'ui');
  for (const f of fs.readdirSync(uiDir)) {
    if (!f.endsWith('.js')) continue;
    const text = fs.readFileSync(path.join(uiDir, f), 'utf8');
    assert.equal(/\.innerHTML\s*=/.test(text), false, `src/ui/${f} must not assign innerHTML`);
  }
  const extDir = path.join(ROOT, 'extension');
  for (const f of fs.readdirSync(extDir)) {
    if (!f.endsWith('.js')) continue;
    const text = fs.readFileSync(path.join(extDir, f), 'utf8');
    assert.equal(/\.innerHTML\s*=/.test(text), false, `extension/${f} must not assign innerHTML`);
  }
});

test('MainActivity uses origin-locked TrustedBridge instead of addJavascriptInterface', () => {
  const mainKt = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/kotlin/com/spotifybrowser/app/MainActivity.kt'),
    'utf8'
  );
  assert.equal(mainKt.includes('addJavascriptInterface('), false, 'MainActivity must not register unrestricted addJavascriptInterface');
  assert.equal(mainKt.includes('TrustedBridge.attach('), true, 'MainActivity must attach TrustedBridge');
});

test('extension manifest v3 and rules.json are valid', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension', 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension', 'rules.json'), 'utf8'));
  assert.ok(Array.isArray(rules) && rules.length >= 5);
  const ids = new Set(rules.map((r) => r.id));
  assert.equal(ids.size, rules.length, 'DNR rule IDs must be unique');
});

test('settings backup sanitizer excludes tokens, cookies, Last.fm, and stats.fm keys', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'ui', '08d_extra_settings.js'), 'utf8');
  const match = src.match(/const SENSITIVE_PREF_KEY_RE = (\/[^/]+\/i);/);
  assert.ok(match, 'SENSITIVE_PREF_KEY_RE must be defined');
  const re = new RegExp(match[1].slice(1, -2), 'i');
  const secretKeys = [
    'accessToken', 'clientToken', 'sp_dc', 'cookieHeader', 'sessionId',
    'lastfmApiKey', 'lastfmSessionKey', 'statsfmToken', 'statsfmUserId',
    'bearerAuth', 'password', 'secret',
  ];
  for (const k of secretKeys) {
    assert.equal(re.test(k), true, `Secret key must be excluded from backup: ${k}`);
  }
  const safeKeys = ['th', 'ac', 'lgType', 'lgBlur', 'uiFont', 'coverArtLayout', 'lockClock24h', 'haptics'];
  for (const k of safeKeys) {
    assert.equal(re.test(k), false, `Safe preference key must be kept in backup: ${k}`);
  }
});
