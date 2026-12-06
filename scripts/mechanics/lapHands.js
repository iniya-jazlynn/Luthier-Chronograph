/**
 * LapHands — Independent Left (Q) and Right (E) chronograph hand state & angular geometry.
 * Ensures visual hand angles mathematically align with MasterBeat target zones.
 */
(function (global) {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const TOP_ANGLE = -Math.PI / 2;

  class LapHand {
    constructor(side, direction, speedRatio) {
      this.side = side; // 'left' | 'right'
      this.direction = direction || 1; // 1 = CW, -1 = CCW
      this.speedRatio = speedRatio || 1; // revolutions per measure
      this.angle = TOP_ANGLE;
      this.state = 'sweeping'; // 'sweeping' | 'locked' | 'cooldown'
      this.lockedAngle = TOP_ANGLE;
      this.lockHoldTimer = 0;
      this.maxHoldTime = 6.0;
      this.cooldownTimer = 0;
      this.flashTimer = 0;
      this.lastQuality = null;
    }

    getAngleAtBeat(beatFloat, beatsPerMeasure) {
      const norm = (beatFloat / beatsPerMeasure) * this.speedRatio;
      return TOP_ANGLE + this.direction * norm * TWO_PI;
    }

    update(dt, masterBeat, onLockExpired) {
      if (this.flashTimer > 0) {
        this.flashTimer = Math.max(0, this.flashTimer - dt);
      }

      if (this.state === 'cooldown') {
        this.cooldownTimer -= dt;
        if (this.cooldownTimer <= 0) {
          this.cooldownTimer = 0;
          this.state = 'sweeping';
        }
      }

      if (this.state === 'locked') {
        this.lockHoldTimer -= dt;
        this.angle = this.lockedAngle;
        if (this.lockHoldTimer <= 0) {
          this.state = 'sweeping';
          this.lastQuality = null;
          if (onLockExpired) onLockExpired(this.side);
        }
      } else {
        this.angle = this.getAngleAtBeat(
          masterBeat.beatFloat,
          masterBeat.beatsPerMeasure
        );
      }
    }

    lock(targetBeat, beatsPerMeasure, holdDuration, quality) {
      this.state = 'locked';
      this.lockedAngle = this.getAngleAtBeat(targetBeat, beatsPerMeasure);
      this.angle = this.lockedAngle;
      this.maxHoldTime = holdDuration;
      this.lockHoldTimer = holdDuration;
      this.flashTimer = 0.45;
      this.lastQuality = quality;
    }

    triggerMissCooldown() {
      this.state = 'cooldown';
      this.cooldownTimer = 0.35;
      this.flashTimer = 0.4;
      this.lastQuality = 'missed';
    }

    reset() {
      this.state = 'sweeping';
      this.lockHoldTimer = 0;
      this.cooldownTimer = 0;
      this.flashTimer = 0;
      this.lastQuality = null;
    }

    getHoldRatio() {
      if (this.state !== 'locked' || this.maxHoldTime <= 0) return 0;
      return Math.max(0, Math.min(1, this.lockHoldTimer / this.maxHoldTime));
    }
  }

  class SplitLapHands {
    constructor(config) {
      const cfg = config || {};
      this.left = new LapHand('left', cfg.leftDir || 1, cfg.leftSpeed || 1);
      this.right = new LapHand('right', cfg.rightDir || -1, cfg.rightSpeed || 1);
      this.holdMeasures = cfg.holdMeasures || 1.85;
    }

    update(dt, masterBeat, onExpired) {
      this.left.update(dt, masterBeat, onExpired);
      this.right.update(dt, masterBeat, onExpired);
    }

    bothLocked() {
      return this.left.state === 'locked' && this.right.state === 'locked';
    }

    reset() {
      this.left.reset();
      this.right.reset();
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.SplitLapHands = SplitLapHands;
})(window);
