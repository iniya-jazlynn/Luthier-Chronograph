/**
 * Level 2 — THE SPLIT-LANE SYMPHONY
 * Complex dual-lane acoustic workshop challenge: tighter Master Beat (108 BPM),
 * split upper/lower puzzle lanes, phase-vault dashing, multiple staggered relays,
 * and final symphonic synchronization sequence.
 */
(function (global) {
  'use strict';

  const ChronographUnit = global.LuthierGame.ChronographUnit;
  const StringTensionBarrier = global.LuthierGame.StringTensionBarrier;
  const TimedRelayGate = global.LuthierGame.TimedRelayGate;
  const ChargingCoil = global.LuthierGame.ChargingCoil;
  const LaneBridge = global.LuthierGame.LaneBridge;
  const ExitArch = global.LuthierGame.ExitArch;

  function createLevel2() {
    const upperY = 335;
    const lowerY = 575;

    const chronographs = [
      // Lower Lane — Unit 1
      new ChronographUnit({
        id: 'L2_L1',
        name: 'Alto Bridge',
        x: 345,
        y: lowerY,
        lane: 1,
        leftDir: 1,
        leftSpeed: 1,
        rightDir: -1,
        rightSpeed: 2,
        holdMeasures: 1.5,
        releasesStringIds: ['L2_S_LOW'],
        relays: [
          {
            id: 'L2_L1_R1',
            label: 'I',
            x: 415,
            y: 485,
            leftBeat: 0,
            rightBeat: 1,
            syncBeat: 3,
            strictOrder: false
          },
          {
            id: 'L2_L1_R2',
            label: 'II',
            x: 455,
            y: 505,
            leftBeat: 1,
            rightBeat: 3,
            syncBeat: 0,
            strictOrder: true
          }
        ]
      }),
      // Upper Lane — Unit 1
      new ChronographUnit({
        id: 'L2_U1',
        name: 'Treble Spire',
        x: 365,
        y: upperY,
        lane: 0,
        leftDir: -1,
        leftSpeed: 1,
        rightDir: 1,
        rightSpeed: 1,
        holdMeasures: 1.5,
        releasesStringIds: ['L2_S_UP'],
        relays: [
          {
            id: 'L2_U1_R1',
            label: 'I',
            x: 435,
            y: 250,
            leftBeat: 1,
            rightBeat: 2,
            syncBeat: 3,
            strictOrder: false
          },
          {
            id: 'L2_U1_R2',
            label: 'II',
            x: 475,
            y: 270,
            leftBeat: 0,
            rightBeat: 2,
            syncBeat: 1,
            strictOrder: true,
            unlocksGateId: 'L2_G1',
            gateDuration: 5.5
          }
        ]
      }),
      // Lower Lane — Unit 2
      new ChronographUnit({
        id: 'L2_L2',
        name: 'Contra-Bass Anchor',
        x: 750,
        y: lowerY,
        lane: 1,
        leftDir: 1,
        leftSpeed: 1,
        rightDir: -1,
        rightSpeed: 1,
        holdMeasures: 1.4,
        relays: [
          {
            id: 'L2_L2_R1',
            label: 'I',
            x: 820,
            y: 490,
            leftBeat: 0,
            rightBeat: 2,
            syncBeat: 3,
            strictOrder: true
          },
          {
            id: 'L2_L2_R2',
            label: 'II',
            x: 865,
            y: 508,
            leftBeat: 2,
            rightBeat: 0,
            syncBeat: 1,
            strictOrder: true
          }
        ]
      }),
      // Upper Lane — Unit 2 (behind Timed Dash Gate)
      new ChronographUnit({
        id: 'L2_U2',
        name: 'Harmonic Crown',
        x: 855,
        y: upperY,
        lane: 0,
        leftDir: 1,
        leftSpeed: 2,
        rightDir: -1,
        rightSpeed: 1,
        holdMeasures: 1.4,
        relays: [
          {
            id: 'L2_U2_R1',
            label: 'I',
            x: 920,
            y: 255,
            leftBeat: 0,
            rightBeat: 1,
            syncBeat: 2,
            strictOrder: true
          },
          {
            id: 'L2_U2_R2',
            label: 'II',
            x: 955,
            y: 275,
            leftBeat: 1,
            rightBeat: 3,
            syncBeat: 0,
            strictOrder: true
          }
        ]
      }),
      // Final Grand Chronograph (unlocks after all 4 lane rigs are harmonized)
      new ChronographUnit({
        id: 'L2_FINAL',
        name: 'Grand Symphonic Core',
        x: 1075,
        y: lowerY,
        lane: 1,
        leftDir: 1,
        leftSpeed: 1,
        rightDir: -1,
        rightSpeed: 2,
        holdMeasures: 1.35,
        requiresUnlockedBy: 'split_lanes',
        relays: [
          {
            id: 'L2_F_R1',
            label: 'I',
            x: 1030,
            y: 465,
            leftBeat: 0,
            rightBeat: 2,
            syncBeat: 3,
            strictOrder: true
          },
          {
            id: 'L2_F_R2',
            label: 'II',
            x: 1075,
            y: 448,
            leftBeat: 1,
            rightBeat: 2,
            syncBeat: 0,
            strictOrder: true
          },
          {
            id: 'L2_F_R3',
            label: 'III',
            x: 1120,
            y: 465,
            leftBeat: 0,
            rightBeat: 3,
            syncBeat: 1,
            strictOrder: true
          }
        ]
      })
    ];

    const stringBarriers = [
      new StringTensionBarrier({
        id: 'L2_S_LOW',
        x: 515,
        topY: 425,
        bottomY: lowerY,
        label: 'Lower String Tension',
        linkedChronoIds: ['L2_L1']
      }),
      new StringTensionBarrier({
        id: 'L2_S_UP',
        x: 540,
        topY: 195,
        bottomY: upperY,
        label: 'Upper String Tension',
        linkedChronoIds: ['L2_U1']
      }),
      new StringTensionBarrier({
        id: 'L2_S_FINAL',
        x: 1005,
        topY: 425,
        bottomY: lowerY,
        label: 'Master Symphonic Seal',
        linkedChronoIds: ['L2_L1', 'L2_U1', 'L2_L2', 'L2_U2']
      })
    ];

    const relayGates = [
      new TimedRelayGate({
        id: 'L2_G1',
        x: 725,
        topY: 205,
        bottomY: upperY,
        label: 'Upper Dash Gate',
        permanentOnChronoId: 'L2_U2'
      })
    ];

    const chargingCoils = [
      new ChargingCoil({ x: 115, y: lowerY, label: 'West Charge Coil' }),
      new ChargingCoil({ x: 635, y: upperY, label: 'Mezzanine Coil' }),
      new ChargingCoil({ x: 915, y: lowerY, label: 'East Charge Coil' })
    ];

    const laneBridges = [
      new LaneBridge({ x: 200, upperY: upperY, lowerY: lowerY, requiresDash: false }),
      new LaneBridge({ x: 595, upperY: upperY, lowerY: lowerY, requiresDash: true }),
      new LaneBridge({ x: 965, upperY: upperY, lowerY: lowerY, requiresDash: false })
    ];

    const exitArch = new ExitArch({
      x: 1185,
      y: lowerY
    });

    return {
      id: 2,
      title: 'Level 2: The Split-Lane Symphony',
      subtitle: 'Dual-Lane Synchronization & Energy Management',
      storyIntro:
        'The Grand Conservatory operates on two parallel soundboard lanes running at a brisk 108 BPM. Coordinate tighter staggered relays across both the Upper Mezzanine and Lower Bench, conserve Dual-Battery reserves for Timed Dash Gates and Phase Vaults, and complete the Grand Symphonic Core.',
      bpm: 108,
      beatsPerMeasure: 4,
      perfectWindowSec: 0.115,
      goodWindowSec: 0.205,
      batteryDrainMult: 1.25,
      targetTime: 165,
      dissonancePenalty: 15,
      bounds: { minX: 60, maxX: 1220 },
      spawn: { x: 105, y: lowerY, lane: 1 },
      lanes: [
        { y: upperY, x1: 50, x2: 1030, label: 'UPPER FRET MEZZANINE' },
        { y: lowerY, x1: 45, x2: 1235, label: 'LOWER SOUNDBOARD BENCH' }
      ],
      laneBridges: laneBridges,
      chronographs: chronographs,
      stringBarriers: stringBarriers,
      relayGates: relayGates,
      chargingCoils: chargingCoils,
      exitArch: exitArch,
      onUpdate: function (dt, hooks) {
        // Unlock Final Grand Chronograph once all 4 split-lane units are solved
        const finalUnit = chronographs[4];
        if (finalUnit.isLocked()) {
          const splitSolved =
            chronographs[0].solved &&
            chronographs[1].solved &&
            chronographs[2].solved &&
            chronographs[3].solved;
          if (splitSolved) {
            finalUnit.unlock();
            if (hooks && hooks.onFinalCoreUnlocked) {
              hooks.onFinalCoreUnlocked(finalUnit);
            }
          }
        }
      },
      getTutorialHint: function (player) {
        const laneSolvedCount = [0, 1, 2, 3].filter((i) => chronographs[i].solved).length;
        const nearPhaseBridge = laneBridges.some((b) => b.requiresDash && b.isPlayerNearby(player));
        if (laneSolvedCount < 4) {
          if (player.lane === 0 && !chronographs[3].solved && relayGates[0].isBlocking() && player.x > 550 && player.x < 720) {
            return 'Upper Dash Gate closed! Go left to Treble Spire, press [SPACE] to pulse gate, recharge at Mezzanine Coil, and [SHIFT] dash right!';
          }
          if (nearPhaseBridge) {
            return 'Phase Vault Lift! Hold [SHIFT] + [W/S] to vault across lanes (or recharge at Mezzanine Coil).';
          }
          return `SPLIT LANES (${laneSolvedCount}/4 Harmonized): Use Resonance Lifts [W/S] or Phase Vault [SHIFT+W/S] to synchronize both lanes!`;
        }
        if (!chronographs[4].solved) {
          if (player.lane === 0) {
            return 'SPLIT LANES RESTORED! Descend via Resonance Lift [S] to reach the Grand Symphonic Core!';
          }
          return 'SPLIT LANES RESTORED! Approach the Grand Symphonic Core on the Lower Bench for the 3-Relay Finale!';
        }
        return 'SYMPHONY RESTORED! Enter the Harmonic Exit Arch!';
      }
    };
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.createLevel2 = createLevel2;
})(window);
