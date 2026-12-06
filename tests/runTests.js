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
    'scripts/mechanics/chronograph.js',
    'scripts/mechanics/batterySystem.js',
    'scripts/environment/stringTension.js',
    'scripts/environment/obstacles.js',
    'scripts/player/animation.js',
    'scripts/player/movement.js',
    'scripts/player/player.js',
    'scripts/levels/level1.js',
    'scripts/levels/level2.js'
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

// ==================== INTEGRATION TESTS ====================

function createAudioStub() {
  return {
    playDissonance() {},
    playDash() {},
    playBatteryWarning() {},
    playChargeTick() {},
    playGateTick() {}
  };
}

function createInputStub(heldSet, pressedSet) {
  const held = heldSet || new Set();
  const pressed = pressedSet || new Set();
  return {
    isAnyHeld(codes) {
      return codes.some((c) => held.has(c));
    },
    consumeAnyPress(codes) {
      for (const c of codes) {
        if (pressed.has(c)) {
          pressed.delete(c);
          return true;
        }
      }
      return false;
    }
  };
}

test('ChronographUnit enforces strictOrder, completes Q/E/SPACE relay, and releases StringTensionBarrier', () => {
  const { LG } = createTestEnvironment();
  const mb = new LG.MasterBeat({ bpm: 120, beatsPerMeasure: 4, perfectWindowSec: 0.16, goodWindowSec: 0.28 });
  const unit = new LG.ChronographUnit({
    id: 'C_TEST',
    x: 300,
    y: 545,
    relays: [{ id: 'R1', label: 'I', x: 350, y: 450, leftBeat: 0, rightBeat: 2, syncBeat: 3, strictOrder: true }]
  });
  const barrier = new LG.StringTensionBarrier({
    id: 'B_TEST',
    x: 450,
    topY: 400,
    bottomY: 545,
    linkedChronoIds: ['C_TEST']
  });

  // Strict order: pressing Right before Left triggers order miss
  mb.beatFloat = 2.0;
  let missReason = null;
  const earlyRight = unit.triggerRightHand(mb, { onMiss: (_, reason) => { missReason = reason; } });
  assert.strictEqual(earlyRight, false);
  assert.strictEqual(missReason, 'order');

  // Wait out cooldown and lock Left on beat 0, then Right on beat 2, then Sync on beat 3
  unit.update(0.5, mb, { x: 300, y: 545 });
  mb.beatFloat = 0.0;
  assert.strictEqual(unit.triggerLeftHand(mb, {}), true);
  mb.beatFloat = 2.0;
  assert.strictEqual(unit.triggerRightHand(mb, {}), true);
  assert.strictEqual(unit.hands.bothLocked(), true);

  mb.beatFloat = 3.0;
  let completed = false;
  assert.strictEqual(unit.triggerSync(mb, { onRelaySynced: () => { completed = true; } }), true);
  assert.strictEqual(completed, true);
  assert.strictEqual(unit.solved, true);

  const released = barrier.update(0.016, [unit]);
  assert.strictEqual(released, true);
  assert.strictEqual(barrier.isBlocking(), false);
});

test('Player clamps dissonant string knockback within lane bounds and recovers on ChargingCoil', () => {
  const { LG } = createTestEnvironment();
  const lvl1 = LG.createLevel1();
  const player = new LG.Player();
  const audio = createAudioStub();

  // Place a barrier right near the left boundary to test knockback clamping
  const edgeBarrier = new LG.StringTensionBarrier({
    id: 'EDGE_B',
    x: 70,
    topY: 400,
    bottomY: 545,
    linkedChronoIds: []
  });
  player.spawn(64, 545, 0, 1.0);
  player.onTouchDissonantString(edgeBarrier, audio, null, lvl1);
  const bounds = player.movement.getLaneBounds(player, lvl1);
  assert(player.x >= bounds.minX && player.x <= bounds.maxX, 'Player x must remain clamped inside lane bounds');
  assert(player.stability < 100);

  // Dash drains energy, ChargingCoil restores it
  player.spawn(560, 545, 0, 1.0);
  const dashInput = createInputStub(new Set(['KeyD']), new Set(['ShiftLeft']));
  player.update(0.016, dashInput, lvl1, audio, null, false, false);
  assert(player.batteries.battery1 < 100, 'Dash should drain Battery 1');

  // Stand on Charging Coil at x=560 in Level 1 and recover
  player.movement.reset();
  player.vx = 0;
  player.x = 560;
  player.y = 545;
  const idleInput = createInputStub();
  for (let i = 0; i < 40; i++) {
    player.update(0.05, idleInput, lvl1, audio, null, false, false);
  }
  assert.strictEqual(player.batteries.isFull(), true);
});

test('Level 1 and Level 2 entity graphs are valid and Level 2 Grand Core unlocks on 4-rig completion', () => {
  const { LG } = createTestEnvironment();
  const levels = [LG.createLevel1(), LG.createLevel2()];

  for (const lvl of levels) {
    const chronoIds = new Set(lvl.chronographs.map((c) => c.id));
    const gateIds = new Set(lvl.relayGates.map((g) => g.id));

    for (const sb of lvl.stringBarriers) {
      assert(sb.linkedChronoIds.length > 0, `${sb.id} must link to at least one chronograph`);
      for (const cid of sb.linkedChronoIds) {
        assert(chronoIds.has(cid), `${sb.id} references missing chronograph ${cid}`);
      }
    }

    for (const c of lvl.chronographs) {
      for (const r of c.relaySystem.relays) {
        if (r.unlocksGateId) {
          assert(gateIds.has(r.unlocksGateId), `${r.id} references missing gate ${r.unlocksGateId}`);
        }
      }
    }

    for (const g of lvl.relayGates) {
      if (g.permanentOnChronoId) {
        assert(chronoIds.has(g.permanentOnChronoId), `${g.id} references missing chrono ${g.permanentOnChronoId}`);
      }
    }
  }

  // Verify Level 2 Grand Symphonic Core unseals via onUpdate
  const lvl2 = levels[1];
  assert.strictEqual(lvl2.chronographs[4].isLocked(), true);
  for (let i = 0; i < 4; i++) {
    lvl2.chronographs[i].solved = true;
  }
  let announced = false;
  lvl2.onUpdate(0.016, { onFinalCoreUnlocked: () => { announced = true; } });
  assert.strictEqual(lvl2.chronographs[4].isLocked(), false);
  assert.strictEqual(announced, true);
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
