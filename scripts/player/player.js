/**
 * Player — Apprentice Chronograph Technician entity tying physics, dual-batteries,
 * stability integrity, charging recovery, and 8-state character animation together.
 */
(function (global) {
  'use strict';

  const BatterySystem = global.LuthierGame.BatterySystem;
  const PlayerMovement = global.LuthierGame.PlayerMovement;
  const PlayerAnimation = global.LuthierGame.PlayerAnimation;

  class Player {
    constructor() {
      this.width = 28;
      this.height = 66;
      this.x = 110;
      this.y = 530;
      this.vx = 0;
      this.lane = 0;
      this.facing = 1;

      this.stability = 100; // Workshop Harmonic Stability (reaches 0 => failure)
      this.invulnTimer = 0;
      this.statusMessage = '';
      this.statusColor = '#f6d575';
      this.statusTimer = 0;
      this.chargeSoundTimer = 0;

      this.batteries = new BatterySystem();
      this.movement = new PlayerMovement();
      this.anim = new PlayerAnimation();
    }

    spawn(x, y, lane, batteryDrainMult) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.lane = lane || 0;
      this.facing = 1;
      this.stability = 100;
      this.invulnTimer = 0;
      this.statusMessage = '';
      this.statusTimer = 0;
      this.batteries.reset();
      this.batteries.setDrainMultiplier(batteryDrainMult || 1.0);
      this.movement.reset();
      this.anim.setState('idle');
    }

    getBounds() {
      return {
        x: this.x - this.width / 2,
        y: this.y - this.height,
        w: this.width,
        h: this.height
      };
    }

    showStatus(msg, color) {
      this.statusMessage = msg;
      this.statusColor = color || '#f6d575';
      this.statusTimer = 1.7;
    }

    onTouchDissonantString(barrier, audio, spawnSparkFn, levelData) {
      barrier.triggerImpact();
      if (this.invulnTimer > 0) return;

      this.invulnTimer = 0.9;
      this.anim.setState('hurt', 0.45);
      // Knockback away from barrier, clamped within active lane bounds
      const pushDir = this.x < barrier.x ? -1 : 1;
      this.x += pushDir * 24;
      if (levelData) {
        const bounds = this.movement.getLaneBounds(this, levelData);
        this.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.x));
      }
      this.vx = pushDir * 140;

      const drain = barrier.isUnstable ? 22 : 14;
      this.stability = Math.max(0, this.stability - drain);
      this.batteries.applyDissonanceDrain(8, 8);
      audio.playDissonance();
      if (spawnSparkFn) spawnSparkFn(barrier.x, this.y - 36, '#ff4e5b', 14);
      this.showStatus(
        barrier.isUnstable
          ? 'DISSONANCE SURGE HIT! (-22% Stability)'
          : 'STRING TENSION BLOCKED ROUTE!',
        '#ff4e5b'
      );
    }

    applyChronoDissonance(amount) {
      this.stability = Math.max(0, this.stability - amount);
      this.batteries.applyDissonanceDrain(6, 6);
      this.anim.setState('hurt', 0.35);
    }

    restoreStability(amount) {
      this.stability = Math.min(100, this.stability + amount);
    }

    update(dt, input, levelData, audio, spawnSparkFn, isOperatingChrono, isVictory) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.statusTimer > 0) this.statusTimer = Math.max(0, this.statusTimer - dt);

      this.batteries.isCharging = false;
      this.batteries.update(dt);

      if (isVictory) {
        this.anim.setState('victory');
        this.anim.update(dt);
        return;
      }

      this.movement.update(dt, this, input, levelData, audio, spawnSparkFn);

      // Check safe charging stations
      const coils = levelData.chargingCoils || [];
      for (let i = 0; i < coils.length; i++) {
        if (coils[i].isPlayerInZone(this)) {
          const needed = !this.batteries.isFull();
          if (needed) {
            this.batteries.recharge(dt, 48);
            this.chargeSoundTimer -= dt;
            if (this.chargeSoundTimer <= 0) {
              this.chargeSoundTimer = 0.25;
              audio.playChargeTick();
              if (spawnSparkFn) {
                spawnSparkFn(coils[i].x, coils[i].y - 24, '#38e8d4', 4);
              }
            }
          }
          break;
        }
      }

      // Low battery audio warning when attempting or critically low
      if (this.batteries.isAnyLow() && this.batteries.insufficientFlash > 0.5) {
        audio.playBatteryWarning();
      }

      // Determine animation state
      if (this.anim.stateTimer <= 0) {
        const speed = Math.abs(this.vx);
        if (speed > 180) {
          this.anim.setState('run');
        } else if (speed > 20) {
          this.anim.setState('walk');
        } else if (isOperatingChrono) {
          this.anim.setState('operate');
        } else {
          this.anim.setState('idle');
        }
      }

      this.anim.update(dt);
    }

    render(ctx) {
      this.anim.render(ctx, this);

      if (this.statusTimer > 0 && this.statusMessage) {
        ctx.save();
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10, 16, 24, 0.85)';
        const w = ctx.measureText(this.statusMessage).width + 18;
        ctx.fillRect(this.x - w / 2, this.y - 98, w, 20);
        ctx.fillStyle = this.statusColor;
        ctx.fillText(this.statusMessage, this.x, this.y - 84);
        ctx.restore();
      }
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.Player = Player;
})(window);
