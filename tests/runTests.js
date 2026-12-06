/**
 * Automated unit & integration test suite for Luthier Chronograph (G1047).
 * Run with: node tests/runTests.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function createStorageMock() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
    clear() {
      store.clear();
    }
  };
}

function createTestEnvironment() {
  const storage = createStorageMock();
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Set,
    Map,
    Infinity,
    NaN,
    isFinite,
    performance: { now: () => 1000 },
    localStorage: storage,
    LuthierGame: {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const scripts = [
    'scripts/systems/saveSystem.js',
    'scripts/systems/collision.js',
    'scripts/systems/scoring.js',
    'scripts/mechanics/masterBeat.js',
    'scripts/mechanics/lapHands.js',
    'scripts/mechanics/relaySystem.js',
    'scripts/mechanics/batterySystem.js'
  ];

  for (const relPath of scripts) {
    const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    vm.runInContext(code, sandbox, { filename: relPath });
  }

  return { LG: sandbox.LuthierGame, storage, sandbox };
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// ==================== UNIT TESTS ====================

test('MasterBeat fires initial downbeat on first update and evaluates wraparound precision', () => {
  const { LG } = createTestEnvironment();
  const mb = new LG.MasterBeat({ bpm: 120, beatsPerMeasure: 4, perfectWindowSec: 0.15, goodWindowSec: 0.25 });
  const fired = [];
  mb.onBeat = (idx, isDownbeat) => fired.push({ idx, isDownbeat });

  mb.update(0.01);
  assert.deepStrictEqual(fired, [{ idx: 0, isDownbeat: true }]);

  // Advance to beat 1 (0.5s at 120 BPM)
  mb.update(0.5);
  assert.strictEqual(fired.length, 2);
  assert.deepStrictEqual(fired[1], { idx: 1, isDownbeat: false });

  // Evaluate wraparound near end of measure (beatFloat ~ 3.9, target beat 0 => 0.1 beats = 0.05s early -> perfect)
  mb.beatFloat = 3.9;
  const wrapPerfect = mb.evaluateBeat(0);
  assert.strictEqual(wrapPerfect.quality, 'perfect');

  // Evaluate good early (0.2s early = 0.4 beats before beat 2 -> beatFloat = 1.6)
  mb.beatFloat = 1.6;
  const goodEarly = mb.evaluateBeat(2);
  assert.strictEqual(goodEarly.quality, 'good');
  assert.strictEqual(goodEarly.direction, 'early');

  // Evaluate missed late
  mb.beatFloat = 2.7;
  const missedLate = mb.evaluateBeat(2);
  assert.strictEqual(missedLate.quality, 'missed');
  assert.strictEqual(missedLate.direction, 'late');
});

test('SplitLapHands tracks CW/CCW rotation, speedRatio, lock hold, and expiration', () => {
  const { LG } = createTestEnvironment();
  const mb = new LG.MasterBeat({ bpm: 120, beatsPerMeasure: 4 });
  const hands = new LG.SplitLapHands({ leftDir: 1, leftSpeed: 1, rightDir: -1, rightSpeed: 2 });

  const angleAtBeat1Left = hands.left.getAngleAtBeat(1, 4);
  const angleAtBeat1Right = hands.right.getAngleAtBeat(1, 4);
  assert(Math.abs(angleAtBeat1Left - 0) < 1e-6, 'Left CW beat 1 should point right (0 rad)');
  assert(Math.abs(angleAtBeat1Right - (-Math.PI * 1.5)) < 1e-6, 'Right CCW 2x beat 1 should sweep 180 deg');

  hands.left.lock(0, 4, 0.5, 'perfect');
  hands.right.lock(2, 4, 0.5, 'good');
  assert.strictEqual(hands.bothLocked(), true);

  const expired = [];
  hands.update(0.6, mb, (side) => expired.push(side));
  assert.strictEqual(expired.length, 2);
  assert.strictEqual(hands.bothLocked(), false);
  assert.strictEqual(hands.left.state, 'sweeping');
});

test('RelaySystem progresses sequentially and reports completion', () => {
  const { LG } = createTestEnvironment();
  const rs = new LG.RelaySystem([
    { id: 'r1', label: 'I', x: 100, y: 200, leftBeat: 0, rightBeat: 1, syncBeat: 2 },
    { id: 'r2', label: 'II', x: 150, y: 200, leftBeat: 1, rightBeat: 3, syncBeat: 0, strictOrder: true }
  ]);

  assert.strictEqual(rs.isComplete(), false);
  assert.strictEqual(rs.getCurrentRelay().id, 'r1');

  rs.completeCurrentRelay();
  assert.strictEqual(rs.getCompletedCount(), 1);
  assert.strictEqual(rs.getCurrentRelay().id, 'r2');
  assert.strictEqual(rs.isComplete(), false);

  rs.completeCurrentRelay();
  assert.strictEqual(rs.getCompletedCount(), 2);
  assert.strictEqual(rs.isComplete(), true);

  rs.reset();
  assert.strictEqual(rs.getCompletedCount(), 0);
  assert.strictEqual(rs.getCurrentRelay().id, 'r1');
});

test('BatterySystem enforces dual-cell dash costs, tracks deficient cells, and caps recharge', () => {
  const { LG } = createTestEnvironment();
  const bat = new LG.BatterySystem();

  assert.strictEqual(bat.isFull(), true);
  assert.strictEqual(bat.consumeDash('quick'), true);
  assert.strictEqual(bat.battery1, 80);
  assert.strictEqual(bat.battery2, 92);

  // Drain battery2 below phase cost (30)
  bat.battery2 = 20;
  assert.strictEqual(bat.canDash('phase'), false);
  assert.strictEqual(bat.consumeDash('phase'), false);
  assert.strictEqual(bat.lastInsufficientCells.b2, true);
  assert.strictEqual(bat.lastInsufficientCells.b1, false);

  bat.recharge(5, 50);
  assert.strictEqual(bat.battery1, 100);
  assert.strictEqual(bat.battery2, 100);
  assert.strictEqual(bat.isFull(), true);
});

test('CollisionSystem checks overlap and resolves horizontal blocking cleanly', () => {
  const { LG } = createTestEnvironment();
  const C = LG.CollisionSystem;

  assert.strictEqual(C.rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.strictEqual(C.rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), false);
  assert.strictEqual(C.pointInCircle(3, 4, 0, 0, 5), true);
  assert.strictEqual(C.pointInRect(5, 5, 0, 0, 10, 10), true);

  const blocker = {
    isBlocking: () => true,
    getBounds: () => ({ x: 100, y: 0, w: 20, h: 100 })
  };
  const res = C.resolveHorizontalBlocking({ x: 90, y: 10, w: 20, h: 40 }, 70, [blocker]);
  assert.strictEqual(res.blockedBy, blocker);
  assert.strictEqual(res.x, 79);
});

test('ScoringSystem calculates streaks, weighted accuracy, grades, and guards invalid inputs', () => {
  const { LG } = createTestEnvironment();
  const sc = new LG.ScoringSystem();
  sc.setTotalRelays(3);
  sc.recordTiming('perfect');
  sc.recordTiming('perfect');
  sc.recordTiming('perfect');
  sc.recordRelayComplete();
  sc.recordRelayComplete();
  sc.recordRelayComplete();

  const reportS = sc.computeFinalReport(40, 180, 95);
  assert.strictEqual(reportS.accuracy, 100);
  assert.strictEqual(reportS.bestStreak, 3);
  assert.strictEqual(reportS.grade, 'S');
  assert(reportS.score > 3000);

  const safeReport = sc.computeFinalReport(-10, 500, NaN);
  assert.strictEqual(safeReport.time, 0);
  assert.strictEqual(safeReport.batteryRemaining, 200);
});

test('SaveSystem unlocks Level 2, awards achievements, and sanitizes corrupted storage', () => {
  const { LG, storage } = createTestEnvironment();
  storage.setItem(
    'luthier_chronograph_g1047_save_v1',
    JSON.stringify({
      unlockedLevel: 99,
      lastPlayedLevel: 2,
      settings: { musicVolume: 5, sfxVolume: -1, muted: 'yes', showHints: 1 },
      levels: { 1: { completed: true, bestTime: -5, bestAccuracy: 150, highScore: -20 } }
    })
  );

  const save = new LG.SaveSystem();
  assert.strictEqual(save.data.unlockedLevel, 1);
  assert.strictEqual(save.data.lastPlayedLevel, 1);
  assert.strictEqual(save.getSettings().musicVolume, 1);
  assert.strictEqual(save.getSettings().sfxVolume, 0);
  assert.strictEqual(save.getLevelRecord(1).bestTime, null);
  assert.strictEqual(save.getLevelRecord(1).bestAccuracy, 100);
  assert.strictEqual(save.getLevelRecord(1).highScore, 0);

  save.resetAll();
  assert.strictEqual(save.isLevelUnlocked(2), false);
  const unlocked = save.recordLevelCompletion(1, {
    time: 52.4,
    accuracy: 95,
    score: 4100,
    batteryRemaining: 150,
    missedCount: 0
  });
  assert.strictEqual(save.isLevelUnlocked(2), true);
  assert(unlocked.includes('First Harmonic Measure'));
  assert(unlocked.includes('Master Tuner (90%+ Accuracy)'));
  assert(unlocked.includes('Dual-Cell Conservationist'));
  assert(unlocked.includes('Flawless Resonance'));
});

function run() {
  let passed = 0;
  for (const t of tests) {
    try {
      t.fn();
      console.log(`PASS: ${t.name}`);
      passed++;
    } catch (err) {
      console.error(`FAIL: ${t.name}`);
      console.error(err);
      process.exitCode = 1;
    }
  }
  console.log(`\n${passed}/${tests.length} tests passed.`);
}

run();
