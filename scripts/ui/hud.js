/**
 * HudController — Updates the live HTML HUD overlay and renders canvas tutorial/beat bar.
 */
(function (global) {
  'use strict';

  class HudController {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.els = {
        root: document.getElementById('hud-overlay'),
        levelName: document.getElementById('hud-level-name'),
        playerStatus: document.getElementById('hud-player-status'),
        stabilityVal: document.getElementById('hud-stability-val'),
        stabilityFill: document.getElementById('hud-stability-fill'),
        beatPips: document.querySelectorAll('.beat-pip'),
        leftStatus: document.getElementById('hud-left-hand'),
        rightStatus: document.getElementById('hud-right-hand'),
        relayProgress: document.getElementById('hud-relay-progress'),
        bat1Fill: document.getElementById('hud-bat1-fill'),
        bat1Val: document.getElementById('hud-bat1-val'),
        bat2Fill: document.getElementById('hud-bat2-fill'),
        bat2Val: document.getElementById('hud-bat2-val'),
        bat1Box: document.getElementById('hud-bat1-box'),
        bat2Box: document.getElementById('hud-bat2-box'),
        dashStatus: document.getElementById('hud-dash-status'),
        timer: document.getElementById('hud-timer'),
        hintBar: document.getElementById('hud-hint-bar'),
        btnPause: document.getElementById('hud-btn-pause'),
        btnRestart: document.getElementById('hud-btn-restart'),
        btnMute: document.getElementById('hud-btn-mute'),
        btnLeftHand: document.getElementById('hud-left-btn'),
        btnRightHand: document.getElementById('hud-right-btn')
      };

      this._bindEvents();
    }

    _bindEvents() {
      if (this.els.btnPause) {
        this.els.btnPause.addEventListener('click', () => {
          if (this.callbacks.onPause) this.callbacks.onPause();
        });
      }
      if (this.els.btnRestart) {
        this.els.btnRestart.addEventListener('click', () => {
          if (this.callbacks.onRestart) this.callbacks.onRestart();
        });
      }
      if (this.els.btnMute) {
        this.els.btnMute.addEventListener('click', () => {
          if (this.callbacks.onToggleMute) this.callbacks.onToggleMute();
        });
      }
      if (this.els.btnLeftHand) {
        this.els.btnLeftHand.addEventListener('click', () => {
          if (this.callbacks.onTriggerLeft) this.callbacks.onTriggerLeft();
        });
      }
      if (this.els.btnRightHand) {
        this.els.btnRightHand.addEventListener('click', () => {
          if (this.callbacks.onTriggerRight) this.callbacks.onTriggerRight();
        });
      }
    }

    setVisible(visible) {
      if (!this.els.root) return;
      this.els.root.classList.toggle('hidden', !visible);
    }

    updateMuteIcon(muted) {
      if (this.els.btnMute) {
        this.els.btnMute.textContent = muted ? 'MUTED' : 'AUDIO ON';
        this.els.btnMute.classList.toggle('is-muted', muted);
      }
    }

    update(state) {
      const { levelData, player, masterBeat, activeChrono, elapsedTime, showHints } = state;
      if (!levelData || !player) return;

      this.els.levelName.textContent =
        levelData.id === 1 ? 'L1: First Measure' : 'L2: Split-Lane';
      this.els.stabilityVal.textContent = `${Math.round(player.stability)}%`;
      this.els.stabilityFill.style.width = `${Math.max(0, Math.min(100, player.stability))}%`;

      let pStatus = 'READY';
      if (player.batteries.isCharging) pStatus = 'CHARGE';
      else if (player.movement.dashTimer > 0) pStatus = 'DASH';
      else if (activeChrono && !activeChrono.solved) pStatus = 'TUNING';
      this.els.playerStatus.textContent = pStatus;

      // Master Beat Pips
      for (let i = 0; i < this.els.beatPips.length; i++) {
        const pip = this.els.beatPips[i];
        pip.classList.toggle('active', i === masterBeat.currentBeat);
        pip.classList.toggle('downbeat', i === 0 && i === masterBeat.currentBeat);
      }

      // Left / Right Lap-Hand Status
      if (activeChrono && !activeChrono.solved && !activeChrono.isLocked()) {
        const ls = activeChrono.hands.left.state;
        const rs = activeChrono.hands.right.state;
        this.els.leftStatus.textContent =
          ls === 'locked' ? 'LOCKED ✓' : ls === 'cooldown' ? 'MISS' : 'ACTIVE';
        this.els.rightStatus.textContent =
          rs === 'locked' ? 'LOCKED ✓' : rs === 'cooldown' ? 'MISS' : 'ACTIVE';
        this.els.btnLeftHand.classList.toggle('is-locked', ls === 'locked');
        this.els.btnRightHand.classList.toggle('is-locked', rs === 'locked');
      } else {
        this.els.leftStatus.textContent = 'IDLE';
        this.els.rightStatus.textContent = 'IDLE';
        this.els.btnLeftHand.classList.remove('is-locked');
        this.els.btnRightHand.classList.remove('is-locked');
      }

      // Total Relays Completed
      let doneRelays = 0;
      let totalRelays = 0;
      for (let i = 0; i < levelData.chronographs.length; i++) {
        const c = levelData.chronographs[i];
        doneRelays += c.relaySystem.getCompletedCount();
        totalRelays += c.relaySystem.relays.length;
      }
      this.els.relayProgress.textContent = `${doneRelays} / ${totalRelays}`;

      // Dual-Battery Gauges
      const b1 = Math.round(player.batteries.battery1);
      const b2 = Math.round(player.batteries.battery2);
      this.els.bat1Fill.style.width = `${b1}%`;
      this.els.bat1Val.textContent = `${b1}%`;
      this.els.bat2Fill.style.width = `${b2}%`;
      this.els.bat2Val.textContent = `${b2}%`;

      this.els.bat1Box.classList.toggle('low-warn', player.batteries.isBattery1Low());
      this.els.bat2Box.classList.toggle('low-warn', player.batteries.isBattery2Low());

      const canQuick = player.batteries.canDash('quick');
      this.els.dashStatus.textContent = canQuick ? 'DASH READY [SHIFT]' : 'LOW ENERGY!';
      this.els.dashStatus.classList.toggle('dash-blocked', !canQuick);

      // Timer
      const mins = Math.floor(elapsedTime / 60);
      const secs = (elapsedTime % 60).toFixed(1).padStart(4, '0');
      this.els.timer.textContent = `${String(mins).padStart(2, '0')}:${secs}`;

      // Tutorial / Contextual Hint Bar
      if (showHints && levelData.getTutorialHint) {
        this.els.hintBar.textContent = levelData.getTutorialHint(player);
        this.els.hintBar.classList.remove('hidden');
      } else {
        this.els.hintBar.classList.add('hidden');
      }
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.HudController = HudController;
})(window);
