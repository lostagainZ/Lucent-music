import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');
const OUT_FILE = path.join(ROOT, 'src', 'player_ui.js');

export const UI_MODULES = [
  '01_core_hooks.js',
  '02_state_and_cache.js',
  '03_catalog_api.js',
  '04_playback_and_audio.js',
  '05_lyrics_engine.js',
  '06_styles.js',
  '07_fx_stats_and_builders.js',
  '08_views_and_modals.js',
  '08b_settings_and_actions.js',
  '08c_lock_screen.js',
  '08d_extra_settings.js',
  '08e_weekly_recap.js',
  '09_normal_ui.js',
  '10_shell_mount.js',
  '11_adblocker_DO_NOT_TOUCH.js',
  '12_runtime_and_init.js',
];

export function buildPlayerUi() {
  if (!fs.existsSync(UI_DIR)) {
    throw new Error(`Missing src/ui directory: ${UI_DIR}`);
  }
  const chunks = [];
  for (const name of UI_MODULES) {
    const filePath = path.join(UI_DIR, name);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing UI module: ${filePath}`);
    }
    chunks.push(fs.readFileSync(filePath, 'utf8').replace(/\r?\n$/, ''));
  }
  const bundled = chunks.join('\n') + '\n';
  fs.writeFileSync(OUT_FILE, bundled, 'utf8');
  execFileSync(process.execPath, ['--check', OUT_FILE], { stdio: 'inherit' });
  return { outFile: OUT_FILE, bytes: Buffer.byteLength(bundled, 'utf8'), lines: bundled.split('\n').length - 1 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const info = buildPlayerUi();
  console.log(`PLAYER_UI_BUILT ${info.lines} lines (${info.bytes} bytes) -> ${info.outFile}`);
}
