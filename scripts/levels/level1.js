/**
 * Level 1 — THE FIRST MEASURE
 * Guided starter stage teaching movement, split lap-hands (Q/E), master-beat sync (SPACE),
 * staggered relays, dual-battery dashing (SHIFT), charging coils, and dissonant strings.
 */
(function (global) {
  'use strict';

  const ChronographUnit = global.LuthierGame.ChronographUnit;
  const StringTensionBarrier = global.LuthierGame.StringTensionBarrier;
  const TimedRelayGate = global.LuthierGame.TimedRelayGate;
  const ChargingCoil = global.LuthierGame.ChargingCoil;
  const ExitArch = global.LuthierGame.ExitArch;

  function createLevel1() {
    const benchY = 545;

    const chronographs = [
      new ChronographUnit({
        id: 'L1_C1',
        name: 'Treble Soundboard',
        x: 280,
        y: benchY,
        lane: 0,
        leftDir: 1,
        leftSpeed: 1,
        rightDir: -1,
        rightSpeed: 1,
        holdMeasures: 2.2,
        releasesStringIds: ['L1_S1'],
        relays: [
          {
            id: 'L1_C1_R1',
            label: 'I',
            x: 375,
            y: 445,
            leftBeat: 0,  // Beat 1
            rightBeat: 2, // Beat 3
            syncBeat: 3,  // Beat 4
            strictOrder: false
          }
        ]
      }),
      new ChronographUnit({
        id: 'L1_C2',
        name: 'Bass Fret Rig',
        x: 720,
        y: benchY,
        lane: 0,
        leftDir: 1,
        leftSpeed: 1,
        rightDir: -1,
        rightSpeed: 1,
        holdMeasures: 2.0,
        releasesStringIds: ['L1_S2'],
        relays: [
          {
            id: 'L1_C2_R1',
            label: 'I',
            x: 805,
            y: 440,
            leftBeat: 0,  // Beat 1
            rightBeat: 1, // Beat 2
            syncBeat: 2,  // Beat 3
            strictOrder: false
          },
          {
            id: 'L1_C2_R2',
            label: 'II',
            x: 870,
            y: 460,
            leftBeat: 1,  // Beat 2
            rightBeat: 3, // Beat 4
            syncBeat: 0,  // Beat 1
            strictOrder: false,
            unlocksGateId: 'L1_G1',
            gateDuration: 8.5
          }
        ]
      })
    ];

    const stringBarriers = [
      new StringTensionBarrier({
        id: 'L1_S1',
        x: 455,
        topY: 395,
        bottomY: benchY,
        label: 'Dissonant Barrier I',
        linkedChronoIds: ['L1_C1']
      }),
      new StringTensionBarrier({
        id: 'L1_S2',
        x: 940,
        topY: 395,
        bottomY: benchY,
        label: 'Dissonant Barrier II',
        linkedChronoIds: ['L1_C2']
      })
    ];

    const relayGates = [
      new TimedRelayGate({
        id: 'L1_G1',
        x: 1045,
        topY: 405,
        bottomY: benchY,
        label: 'Timed Exit Gate'
      })
    ];

    const chargingCoils = [
      new ChargingCoil({
        x: 560,
        y: benchY,
        label: 'Tuning Charge Coil'
      })
    ];

    const exitArch = new ExitArch({
      x: 1175,
      y: benchY
    });

    return {
      id: 1,
      title: 'Level 1: The First Measure',
      subtitle: 'Guided Acoustic Workshop Synchronization',
      storyIntro:
        'As an apprentice luthier-technician, your first evening shift begins in the Quiet Soundboard Wing. Dissonant string tension has sealed the eastern corridor. Synchronize the split lap-hands on each brass chronograph to the Master Beat, manage your dual battery cells during dashes, and restore harmony.',
      bpm: 84,
      beatsPerMeasure: 4,
      perfectWindowSec: 0.16,
      goodWindowSec: 0.28,
      batteryDrainMult: 1.0,
      targetTime: 95,
      dissonancePenalty: 10,
      bounds: { minX: 60, maxX: 1220 },
      spawn: { x: 105, y: benchY, lane: 0 },
      lanes: [{ y: benchY, x1: 45, x2: 1235, label: 'MAIN SOUNDBOARD BENCH' }],
      laneBridges: [],
      chronographs: chronographs,
      stringBarriers: stringBarriers,
      relayGates: relayGates,
      chargingCoils: chargingCoils,
      exitArch: exitArch,
      getTutorialHint: function (player, levelState) {
        const c1 = chronographs[0];
        const c2 = chronographs[1];
        if (!c1.solved) {
          if (!c1.playerNearby) {
            return 'STEP 1: Use [A / D] or [Arrows] to walk to the Treble Soundboard Chronograph.';
          }
          if (c1.hands.left.state !== 'locked') {
            return 'STEP 2: Watch the Cyan arc — press [Q] (or click L) on Beat 1 to lock the Left Lap-Hand!';
          }
          if (c1.hands.right.state !== 'locked') {
            return 'STEP 3: Staggered! Press [E] (or click R) on Beat 3 to lock the Right Lap-Hand!';
          }
          return 'STEP 4: Both hands locked! Press [SPACE] (or click Center) on Beat 4 to synchronize Relay I!';
        }
        if (player.x < 500) {
          return 'GREAT! Dissonant Barrier I released. Walk right toward the Charging Coil and press [SHIFT] to test High-Speed Dash!';
        }
        if (!c2.solved) {
          if (player.batteries.isAnyLow()) {
            return 'TIP: Stand on the brass Charging Coil to recharge both Battery 1 & Battery 2 before dashing!';
          }
          return 'STEP 5: Harmonize both staggered relays (I & II) on the Bass Fret Rig to release Barrier II & open the Timed Gate!';
        }
        if (relayGates[0].isBlocking()) {
          return 'Timed Gate closed! Press [SPACE] near Bass Fret Rig to re-pulse the gate, then [SHIFT] dash through!';
        }
        return 'FINAL STEP: Dash [SHIFT] through the open Timed Gate into the glowing Harmonic Exit Arch!';
      }
    };
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.createLevel1 = createLevel1;
})(window);
