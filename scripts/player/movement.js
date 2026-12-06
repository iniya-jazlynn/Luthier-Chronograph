/**
 * PlayerMovement — Smooth horizontal acceleration, high-speed horizontal dash,
 * and Level 2 split-lane vertical phase switching.
 */
(function (global) {
  'use strict';

  const Collision = global.LuthierGame.CollisionSystem;

  class PlayerMovement {
    constructor() {
      this.maxSpeed = 265;
      this.accel = 1700;
      this.friction = 1550;
      this.dashSpeed = 690;
      this.dashDuration = 0.22;
      this.dashCooldown = 0.28;

      this.dashTimer = 0;
      this.dashCooldownTimer = 0;
      this.dashDir = 1;
      this.afterimageAccum = 0;

      // Vertical lane transition for Level 2 split lanes
      this.laneTransitioning = false;
      this.targetY = 0;
    }

    reset() {
      this.dashTimer = 0;
      this.dashCooldownTimer = 0;
      this.afterimageAccum = 0;
      this.laneTransitioning = false;
    }

    update(dt, player, input, levelData, audio, spawnSparkFn) {
      if (this.dashCooldownTimer > 0) {
        this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
      }

      const moveLeft = input.isAnyHeld(['KeyA', 'ArrowLeft']);
      const moveRight = input.isAnyHeld(['KeyD', 'ArrowRight']);
      const wantUp = input.consumeAnyPress(['KeyW', 'ArrowUp']);
      const wantDown = input.consumeAnyPress(['KeyS', 'ArrowDown']);
      const wantDash = input.consumeAnyPress(['ShiftLeft', 'ShiftRight']);
      const shiftHeld = input.isAnyHeld(['ShiftLeft', 'ShiftRight']);

      let dir = 0;
      if (moveLeft) dir -= 1;
      if (moveRight) dir += 1;
      if (dir !== 0 && this.dashTimer <= 0) {
        player.facing = dir;
      }

      // Check split-lane switching (Level 2)
      if (levelData.lanes && levelData.lanes.length > 1 && !this.laneTransitioning) {
        if (wantUp || wantDown) {
          const nextLane = wantUp ? player.lane - 1 : player.lane + 1;
          if (nextLane >= 0 && nextLane < levelData.lanes.length) {
            const targetLaneObj = levelData.lanes[nextLane];
            if (player.x < targetLaneObj.x1 + 20 || player.x > targetLaneObj.x2 - 20) {
              player.showStatus('MOVE UNDER MEZZANINE TO SWITCH LANES!', '#f6b94e');
            } else {
              // Check nearby LaneBridge
            const nearBridge = (levelData.laneBridges || []).find((b) =>
              b.isPlayerNearby(player)
            );
            const isPhaseDash = shiftHeld || (nearBridge && nearBridge.requiresDash);
            if (nearBridge) {
              if (nearBridge.requiresDash && !shiftHeld) {
                player.showStatus('Hold [SHIFT] + W/S for Phase Vault!', '#f6b94e');
              } else if (isPhaseDash) {
                if (player.batteries.consumeDash('phase')) {
                  this._startLaneSwitch(player, levelData.lanes[nextLane], nextLane, audio, spawnSparkFn);
                } else {
                  audio.playBatteryWarning();
                  player.showStatus('INSUFFICIENT ENERGY FOR PHASE VAULT!', '#ff4e5b');
                }
              } else {
                this._startLaneSwitch(player, levelData.lanes[nextLane], nextLane, audio, spawnSparkFn);
              }
            } else if (shiftHeld) {
              // Allow emergency harmonic phase-dash anywhere between aligned benches if battery allows!
              if (player.batteries.consumeDash('phase')) {
                this._startLaneSwitch(player, levelData.lanes[nextLane], nextLane, audio, spawnSparkFn);
              } else {
                audio.playBatteryWarning();
                player.showStatus('LOW BATTERY — NEED CHARGE COIL!', '#ff4e5b');
              }
            }
            }
          }
        }
      }

      // Smooth vertical interpolation during lane switch
      if (this.laneTransitioning) {
        const dy = this.targetY - player.y;
        const step = Math.sign(dy) * Math.min(Math.abs(dy), 980 * dt);
        player.y += step;
        player.anim.addAfterimage(player.x, player.y, player.facing, player.y);
        if (Math.abs(this.targetY - player.y) < 1.5) {
          player.y = this.targetY;
          this.laneTransitioning = false;
        }
      }

      // Initiate High-Speed Horizontal Dash
      if (wantDash && this.dashTimer <= 0 && this.dashCooldownTimer <= 0 && !this.laneTransitioning) {
        if (player.batteries.consumeDash('quick')) {
          this.dashTimer = this.dashDuration;
          this.dashCooldownTimer = this.dashCooldown;
          this.dashDir = dir !== 0 ? dir : player.facing;
          player.facing = this.dashDir;
          player.anim.setState('dash', this.dashDuration);
          audio.playDash(false);
          if (spawnSparkFn) spawnSparkFn(player.x, player.y - 26, '#38e8d4', 10);
        } else {
          audio.playBatteryWarning();
          player.showStatus('LOW BATTERY — DASH BLOCKED!', '#ff4e5b');
        }
      }

      const prevX = player.x;

      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        player.vx = this.dashDir * this.dashSpeed;
        this.afterimageAccum += dt;
        if (this.afterimageAccum >= 0.032) {
          this.afterimageAccum = 0;
          player.anim.addAfterimage(player.x, player.y, player.facing, player.y);
        }
      } else {
        if (dir !== 0) {
          player.vx += dir * this.accel * dt;
          if (Math.abs(player.vx) > this.maxSpeed) {
            player.vx = dir * this.maxSpeed;
          }
        } else {
          const decel = this.friction * dt;
          if (Math.abs(player.vx) <= decel) {
            player.vx = 0;
          } else {
            player.vx -= Math.sign(player.vx) * decel;
          }
        }
      }

      player.x += player.vx * dt;

      // Clamp to current lane bench limits
      const bounds = this.getLaneBounds(player, levelData);
      if (player.x < bounds.minX) {
        player.x = bounds.minX;
        player.vx = 0;
      } else if (player.x > bounds.maxX) {
        player.x = bounds.maxX;
        player.vx = 0;
      }

      // Resolve collisions with Dissonant String Barriers and Closed Timed Relay Gates
      const blockers = [];
      (levelData.stringBarriers || []).forEach((s) => blockers.push(s));
      (levelData.relayGates || []).forEach((g) => blockers.push(g));

      const box = player.getBounds();
      const res = Collision.resolveHorizontalBlocking(box, prevX, blockers);
      if (res.blockedBy) {
        player.x = res.x + player.width / 2;
        player.vx = 0;
        this.dashTimer = 0;
        if (typeof res.blockedBy.triggerImpact === 'function') {
          player.onTouchDissonantString(res.blockedBy, audio, spawnSparkFn, levelData);
        } else {
          player.showStatus('TIMED GATE LOCKED — SYNC LINKED RELAY!', '#f6b94e');
        }
      }
    }

    getLaneBounds(player, levelData) {
      const activeLane =
        levelData && levelData.lanes && levelData.lanes[player.lane]
          ? levelData.lanes[player.lane]
          : null;
      const minX = activeLane
        ? activeLane.x1 + 18
        : levelData && levelData.bounds
        ? levelData.bounds.minX
        : 54;
      const maxX = activeLane
        ? activeLane.x2 - 18
        : levelData && levelData.bounds
        ? levelData.bounds.maxX
        : 1226;
      return { minX: minX, maxX: maxX };
    }

    _startLaneSwitch(player, laneInfo, nextLaneIdx, audio, spawnSparkFn) {
      player.lane = nextLaneIdx;
      this.laneTransitioning = true;
      this.targetY = laneInfo.y;
      player.x = Math.max(laneInfo.x1 + 18, Math.min(laneInfo.x2 - 18, player.x));
      player.anim.setState('vault', 0.28);
      audio.playDash(true);
      if (spawnSparkFn) spawnSparkFn(player.x, player.y - 26, '#f6b94e', 12);
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.PlayerMovement = PlayerMovement;
})(window);
