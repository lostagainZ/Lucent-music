import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function extractFn(source, signature) {
  const start = source.indexOf(signature);
  assert.ok(start >= 0, `Could not find ${signature}`);
  let braceStart = source.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unbalanced braces for ${signature}`);
}

function makeHarness(overrides = {}) {
  const src04 = fs.readFileSync(path.join(ROOT, 'src', 'ui', '04_playback_and_audio.js'), 'utf8');
  const logFn = extractFn(src04, 'function logSwitchTiming(');
  const skipFn = extractFn(src04, 'function trySpotifyFastSkipToNext(');
  const stepFn = extractFn(src04, 'function step(');
  const shufCopyFn = extractFn(src04, 'function shuffleArrayCopy(');
  const shufFn = extractFn(src04, 'function buildQueueForShuffleMode(');

  const calls = { skipToNext: 0, loadById: [], seeks: [], paused: 0 };
  const tracks = new Map([
    ['t1', { id: 't1', uri: 'spotify:track:1111111111111111111111', source: 'spotify', title: 'One' }],
    ['t2', { id: 't2', uri: 'spotify:track:2222222222222222222222', source: 'spotify', title: 'Two' }],
    ['t3', { id: 't3', uri: 'spotify:track:3333333333333333333333', source: 'spotify', title: 'Three' }],
    ['u1', { id: 'u1', uri: 'spotify:track:4444444444444444444444', source: 'spotify', title: 'UpNext' }],
  ]);
  const SP_MEDIA = { switchTimings: [] };
  const S = {
    engine: 'spotify',
    queue: ['t1', 't2', 't3'],
    origQueue: ['t1', 't2', 't3'],
    upNext: [],
    qi: 0,
    rep: 0,
    shuffleMode: 'off',
    activeContextUri: 'spotify:playlist:abc',
    spLiveNextIds: [],
    spLikedIds: [],
    tracks: [...tracks.values()],
    playedHistory: [],
    ...overrides.S,
  };
  const pApi = overrides.playerApi || {
    getState: () => ({ nextTracks: [{ uri: 'spotify:track:2222222222222222222222' }], disallows: {} }),
    skipToNext: () => { calls.skipToNext++; return Promise.resolve(); },
  };
  const sandbox = {
    S,
    PR: { autoMix: false, crossfadeSec: 0 },
    SP_MEDIA,
    A: { pause: () => { calls.paused++; }, currentTime: 0, play: () => Promise.resolve() },
    Date,
    Math,
    Array,
    String,
    Number,
    Boolean,
    Promise,
    Set,
    Map,
    performance: { now: () => 100 },
    console: { debug: () => {}, warn: () => {} },
    mpLogWarn: () => {},
    lastStepTapTs: 0,
    stepReqToken: 0,
    setTimeout: () => 0,
    resumeAudioContextSafe: () => {},
    getCurrentTrack: () => tracks.get(S.queue[S.qi]) || null,
    getTrack: (id) => tracks.get(id) || null,
    pushPlayedHistory: (id) => S.playedHistory.push(id),
    savePlaybackResumeState: () => {},
    resetLyricsForTrackSwitch: () => {},
    recordRecentTrack: () => {},
    refreshQueueViewsIfOpen: () => {},
    precacheUpcomingQueue: () => {},
    getAllPlaylists: () => [],
    isCurrentPaused: () => false,
    togglePlayPause: () => {},
    doSeek: (pos) => calls.seeks.push(pos),
    triggerNativeSpotifyStep: () => false,
    getMwebBridges: () => ({ playerApi: pApi }),
    playResolvedTrackById: (id, opts) => {
      calls.loadById.push({ id, opts });
      return true;
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${logFn}\n${skipFn}\n${stepFn}\n${shufCopyFn}\n${shufFn}`, sandbox);
  return { sandbox, S, SP_MEDIA, calls };
}

test('manual skip uses fast skipToNext when Spotify nextTrack matches', async () => {
  const { sandbox, S, SP_MEDIA, calls } = makeHarness();
  sandbox.step(1, false);
  await Promise.resolve();
  assert.equal(calls.skipToNext, 1);
  assert.equal(calls.loadById.length, 0);
  assert.equal(S.qi, 1);
  assert.ok(SP_MEDIA.switchTimings.some((e) => e.path === 'skipToNext_dispatch' && e.detail === 'manual'));
  assert.ok(SP_MEDIA.switchTimings.some((e) => e.path === 'skipToNext_resolved' && e.detail === 'manual'));
});

test('auto skip uses fast skipToNext when Spotify nextTrack matches', async () => {
  const { sandbox, SP_MEDIA, calls } = makeHarness();
  sandbox.step(1, true);
  await Promise.resolve();
  assert.equal(calls.skipToNext, 1);
  assert.equal(calls.loadById.length, 0);
  assert.ok(SP_MEDIA.switchTimings.some((e) => e.path === 'skipToNext_dispatch' && e.detail === 'auto'));
});

test('falls back to loadById when Spotify nextTrack does not match', () => {
  const { sandbox, SP_MEDIA, calls } = makeHarness({
    playerApi: {
      getState: () => ({ nextTracks: [{ uri: 'spotify:track:9999999999999999999999' }], disallows: {} }),
      skipToNext: () => { calls.skipToNext++; return Promise.resolve(); },
    },
  });
  sandbox.step(1, false);
  assert.equal(calls.skipToNext, 0);
  assert.equal(calls.loadById.length, 1);
  assert.equal(calls.loadById[0].id, 't2');
  assert.ok(SP_MEDIA.switchTimings.some((e) => e.path === 'loadById'));
});

test('falls back to loadById when skipToNext rejects', async () => {
  const { sandbox, SP_MEDIA, calls } = makeHarness({
    playerApi: {
      getState: () => ({ nextTracks: [{ uri: 'spotify:track:2222222222222222222222' }], disallows: {} }),
      skipToNext: () => Promise.reject(new Error('harmony_fail')),
    },
  });
  sandbox.step(1, false);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls.loadById.length, 1);
  assert.equal(calls.loadById[0].id, 't2');
  assert.ok(SP_MEDIA.switchTimings.some((e) => e.path === 'skipToNext_fallback_to_loadById'));
});

test('Up Next drains before queue and uses fast skipToNext if matched', async () => {
  const { sandbox, S, calls } = makeHarness({
    S: { upNext: ['u1'] },
    playerApi: {
      getState: () => ({ nextTracks: [{ uri: 'spotify:track:4444444444444444444444' }], disallows: {} }),
      skipToNext: () => { calls.skipToNext++; return Promise.resolve(); },
    },
  });
  sandbox.step(1, false);
  await Promise.resolve();
  assert.equal(S.upNext.length, 0);
  assert.equal(calls.skipToNext, 1);
  assert.equal(calls.loadById.length, 0);
});

test('repeat one seeks to 0 on auto advance; repeat all wraps queue', () => {
  const repOne = makeHarness({ S: { rep: 2 } });
  repOne.sandbox.step(1, true);
  assert.deepEqual(repOne.calls.seeks, [0]);
  assert.equal(repOne.calls.loadById.length, 0);

  const repAll = makeHarness({ S: { rep: 1, qi: 2 } });
  repAll.sandbox.step(1, true);
  assert.equal(repAll.S.qi, 0);
  assert.equal(repAll.calls.loadById[0].id, 't1');
});

test('shuffle keeps current track first and preserves all tracks', () => {
  const { sandbox } = makeHarness();
  const base = ['t1', 't2', 't3', 't4', 't5'];
  const res = sandbox.buildQueueForShuffleMode(base, 't3', 'shuffle');
  assert.equal(res.qi, 0);
  assert.equal(res.queue[0], 't3');
  assert.deepEqual([...res.queue].sort(), [...base].sort());
});

test('Spotify fade follows chosen duration and true crossfade/Automix are labeled local files only', () => {
  const src12 = fs.readFileSync(path.join(ROOT, 'src', 'ui', '12_runtime_and_init.js'), 'utf8');
  assert.equal(src12.includes('Math.min(cf, 3.2)'), false, 'Spotify fade tail must not be capped at 3.2s');
  const src08b = fs.readFileSync(path.join(ROOT, 'src', 'ui', '08b_settings_and_actions.js'), 'utf8');
  assert.equal(src08b.includes('AutoMix (Local Files Only)'), true);
  const src09 = fs.readFileSync(path.join(ROOT, 'src', 'ui', '09_normal_ui.js'), 'utf8');
  assert.equal(src09.includes('Automix (Local files only)'), true);
});
