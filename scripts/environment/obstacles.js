/**
 * Obstacles & Workshop Interactive Props:
 * - TimedRelayGate: opens temporarily when linked relay activates; encourages strategic high-speed dash
 * - ChargingCoil: safe workshop station that restores both Battery 1 & Battery 2
 * - LaneBridge: resonance lift connecting Level 2 split lanes (Upper & Lower)
 * - ExitArch: harmonic portal unlocked when all level puzzles are harmonized
 */
(function (global) {
  'use strict';

  class TimedRelayGate {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x;
      this.topY = cfg.topY;
      this.bottomY = cfg.bottomY;
      this.width = cfg.width || 22;
      this.label = cfg.label || 'Timed Relay Gate';
      this.permanentOnChronoId = cfg.permanentOnChronoId || null;

      this.openTimer = 0;
      this.maxOpenTime = 6.0;
      this.permanentlyOpen = false;
      this._warnTickTimer = 0;
      this._pulsePhase = 0;
    }

    openFor(seconds) {
      if (this.permanentlyOpen) return;
      this.maxOpenTime = seconds;
      this.openTimer = seconds;
      this._warnTickTimer = 0;
    }

    isBlocking() {
      return !this.permanentlyOpen && this.openTimer <= 0;
    }

    getBounds() {
      return {
        x: this.x - this.width / 2,
        y: this.topY,
        w: this.width,
        h: this.bottomY - this.topY
      };
    }

    update(dt, chronographs, onWarnTick) {
      if (this.openTimer > 0) {
        this.openTimer = Math.max(0, this.openTimer - dt);
        this._pulsePhase += dt * 12;
        if (!this.permanentlyOpen && this.openTimer > 0 && this.openTimer <= 2.0) {
          this._warnTickTimer -= dt;
          if (this._warnTickTimer <= 0) {
            this._warnTickTimer = this.openTimer <= 1.0 ? 0.3 : 0.5;
            if (onWarnTick) onWarnTick(this);
          }
        }
      }
      if (!this.permanentlyOpen && this.permanentOnChronoId && chronographs) {
        const c = chronographs.find((u) => u.id === this.permanentOnChronoId);
        if (c && c.solved) {
          this.permanentlyOpen = true;
        }
      }
    }

    render(ctx) {
      ctx.save();
      const x = this.x;
      const openRatio = this.permanentlyOpen
        ? 1
        : this.openTimer > 0
        ? Math.min(1, this.openTimer / this.maxOpenTime)
        : 0;

      // Top & bottom brass gate housings
      ctx.fillStyle = '#2d231a';
      ctx.strokeStyle = '#c8943c';
      ctx.lineWidth = 2;
      ctx.fillRect(x - 16, this.topY - 8, 32, 12);
      ctx.strokeRect(x - 16, this.topY - 8, 32, 12);
      ctx.fillRect(x - 16, this.bottomY - 4, 32, 12);
      ctx.strokeRect(x - 16, this.bottomY - 4, 32, 12);

      if (this.isBlocking()) {
        // Closed acoustic shutter bars
        ctx.fillStyle = 'rgba(246, 185, 78, 0.22)';
        ctx.fillRect(x - 9, this.topY + 4, 18, this.bottomY - this.topY - 8);

        ctx.strokeStyle = '#f6b94e';
        ctx.lineWidth = 3;
        for (let y = this.topY + 14; y < this.bottomY - 8; y += 18) {
          ctx.beginPath();
          ctx.moveTo(x - 10, y);
          ctx.lineTo(x + 10, y);
          ctx.stroke();
        }
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f6b94e';
        ctx.fillText('RELAY GATE', x, this.topY - 14);
      } else if (!this.permanentlyOpen) {
        // Open countdown indicator (urgent closing telegraph under 2.0s)
        const urgent = this.openTimer <= 2.0;
        const flash = urgent && Math.sin(this._pulsePhase) > 0;
        const accentColor = urgent ? (flash ? '#ff4e5b' : '#ff9a52') : '#38e8d4';

        ctx.strokeStyle = urgent ? 'rgba(255, 110, 90, 0.7)' : 'rgba(56, 232, 212, 0.5)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = urgent ? 2.5 : 2;
        ctx.beginPath();
        ctx.moveTo(x, this.topY + 4);
        ctx.lineTo(x, this.bottomY - 4);
        ctx.stroke();
        ctx.setLineDash([]);

        if (urgent) {
          const closeProgress = 1 - Math.min(1, this.openTimer / 2.0);
          const shutterDepth = closeProgress * 22;
          ctx.fillStyle = 'rgba(255, 78, 91, 0.42)';
          ctx.fillRect(x - 8, this.topY + 4, 16, shutterDepth);
          ctx.fillRect(x - 8, this.bottomY - 4 - shutterDepth, 16, shutterDepth);
        }

        ctx.font = 'bold 11px "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = accentColor;
        ctx.fillText(
          urgent ? `CLOSING ${this.openTimer.toFixed(1)}s!` : `OPEN ${this.openTimer.toFixed(1)}s`,
          x,
          this.topY - 14
        );

        // Countdown bar
        ctx.fillStyle = '#1b2836';
        ctx.fillRect(x - 20, this.topY - 10, 40, 4);
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 20, this.topY - 10, 40 * openRatio, 4);
      } else {
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38e8d4';
        ctx.fillText('OPEN', x, this.topY - 14);
      }
      ctx.restore();
    }

    reset() {
      this.openTimer = 0;
      this.permanentlyOpen = false;
    }
  }

  class ChargingCoil {
    constructor(cfg) {
      this.x = cfg.x;
      this.y = cfg.y;
      this.radius = 42;
      this.label = cfg.label || 'Charging Coil';
      this.activeGlow = 0;
    }

    isPlayerInZone(player) {
      return (
        Math.abs(player.x - this.x) <= this.radius &&
        Math.abs(player.y - this.y) < 50
      );
    }

    render(ctx, time, isInZone, isFull) {
      ctx.save();
      const x = this.x;
      const y = this.y;
      const isCharging = isInZone && !isFull;

      // Brass copper base plate
      ctx.fillStyle = '#2d1c10';
      ctx.strokeStyle = isCharging ? '#38e8d4' : isInZone ? '#ffe27a' : '#c8943c';
      ctx.lineWidth = 2.5;
      ctx.fillRect(x - 34, y - 8, 68, 10);
      ctx.strokeRect(x - 34, y - 8, 68, 10);

      // Tuning-fork prongs
      ctx.strokeStyle = '#dfb15b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 8);
      ctx.lineTo(x - 14, y - 34);
      ctx.moveTo(x + 14, y - 8);
      ctx.lineTo(x + 14, y - 34);
      ctx.stroke();

      // Harmonic induction arc
      const pulse = 0.5 + 0.5 * Math.sin(time * (isCharging ? 12 : 4));
      ctx.beginPath();
      ctx.arc(x, y - 28, 18 + pulse * 4, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isCharging
        ? 'rgba(56, 232, 212, 0.9)'
        : isInZone
        ? 'rgba(255, 226, 122, 0.85)'
        : 'rgba(246, 213, 117, 0.45)';
      ctx.lineWidth = isCharging ? 3 : 2;
      ctx.stroke();

      // Floating label
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isCharging ? '#38e8d4' : isInZone ? '#ffe27a' : '#e6c687';
      ctx.fillText(
        isCharging ? 'RECHARGING CELLS...' : isInZone ? 'CELLS AT 100%' : 'CHARGE COIL',
        x,
        y + 16
      );
      ctx.restore();
    }
  }

  class LaneBridge {
    constructor(cfg) {
      this.x = cfg.x;
      this.lowerY = cfg.lowerY;
      this.upperY = cfg.upperY;
      this.radius = 44;
      this.requiresDash = !!cfg.requiresDash;
    }

    isPlayerNearby(player) {
      return Math.abs(player.x - this.x) <= this.radius;
    }

    render(ctx, time, playerNear) {
      ctx.save();
      const x = this.x;

      // Vertical brass resonance column
      const grad = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
      grad.addColorStop(0, 'rgba(56, 232, 212, 0)');
      grad.addColorStop(0.5, playerNear ? 'rgba(56, 232, 212, 0.25)' : 'rgba(246, 185, 78, 0.14)');
      grad.addColorStop(1, 'rgba(56, 232, 212, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 18, this.upperY, 36, this.lowerY - this.upperY);

      // Guide chevrons
      ctx.strokeStyle = playerNear ? '#38e8d4' : '#c8943c';
      ctx.lineWidth = 2;
      const offset = (time * 30) % 28;
      for (let y = this.upperY + 24; y < this.lowerY - 18; y += 28) {
        const cy = y - offset * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - 8, cy + 5);
        ctx.lineTo(x, cy);
        ctx.lineTo(x + 8, cy + 5);
        ctx.stroke();
      }

      if (playerNear) {
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38e8d4';
        ctx.fillText(
          this.requiresDash ? '[SHIFT + W/S] Phase Vault' : '[W/S] Switch Lane',
          x,
          this.upperY - 12
        );
      }
      ctx.restore();
    }
  }

  class ExitArch {
    constructor(cfg) {
      this.x = cfg.x;
      this.y = cfg.y;
      this.width = 76;
      this.height = 104;
      this.unlocked = false;
    }

    isPlayerInside(player) {
      return (
        this.unlocked &&
        Math.abs(player.x - this.x) < 36 &&
        Math.abs(player.y - this.y) < 40
      );
    }

    render(ctx, time) {
      ctx.save();
      const x = this.x;
      const y = this.y;

      // Ornate acoustic arch frame
      ctx.beginPath();
      ctx.moveTo(x - 34, y);
      ctx.lineTo(x - 34, y - 64);
      ctx.arc(x, y - 64, 34, Math.PI, 0, false);
      ctx.lineTo(x + 34, y);
      ctx.closePath();

      ctx.fillStyle = this.unlocked
        ? 'rgba(56, 232, 212, 0.22)'
        : 'rgba(18, 22, 30, 0.85)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = this.unlocked ? '#38e8d4' : '#855c28';
      ctx.stroke();

      if (this.unlocked) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 5);
        ctx.beginPath();
        ctx.arc(x, y - 48, 16 + pulse * 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#a6fff4';
        ctx.fillText('HARMONIC EXIT', x, y - 108);
      } else {
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#c49b5a';
        ctx.fillText('LOCKED EXIT', x, y - 108);
      }
      ctx.restore();
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.TimedRelayGate = TimedRelayGate;
  global.LuthierGame.ChargingCoil = ChargingCoil;
  global.LuthierGame.LaneBridge = LaneBridge;
  global.LuthierGame.ExitArch = ExitArch;
})(window);
