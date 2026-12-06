/**
 * StringTensionBarrier — Dissonant vibrating musical strings stretched across workshop routes.
 * Blocks player movement until the linked Chronograph(s) are harmonized.
 */
(function (global) {
  'use strict';

  class StringTensionBarrier {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x;
      this.topY = cfg.topY;
      this.bottomY = cfg.bottomY;
      this.width = cfg.width || 24;
      this.label = cfg.label || 'Dissonant Tension';
      this.linkedChronoIds = cfg.linkedChronoIds || [];

      this.active = true;
      this.unstablePhase = 0;
      this.isUnstable = false;
      this.releaseAnim = 0; // > 0 during harmonic snap animation
      this.impactFlash = 0;
      this.stringCount = 4;
    }

    isBlocking() {
      return this.active;
    }

    getBounds() {
      return {
        x: this.x - this.width / 2,
        y: this.topY,
        w: this.width,
        h: this.bottomY - this.topY
      };
    }

    release() {
      if (!this.active) return false;
      this.active = false;
      this.releaseAnim = 1.0;
      return true;
    }

    triggerImpact() {
      this.impactFlash = 1.0;
    }

    update(dt, chronographs) {
      this.unstablePhase += dt * 2.2;
      this.isUnstable = Math.sin(this.unstablePhase) > 0.45;

      if (this.impactFlash > 0) {
        this.impactFlash = Math.max(0, this.impactFlash - dt * 2.5);
      }
      if (this.releaseAnim > 0) {
        this.releaseAnim = Math.max(0, this.releaseAnim - dt * 1.6);
      }

      if (this.active && this.linkedChronoIds.length > 0 && chronographs) {
        const allSolved = this.linkedChronoIds.every(function (cid) {
          const c = chronographs.find(function (u) {
            return u.id === cid;
          });
          return c && c.solved;
        });
        if (allSolved) {
          return this.release();
        }
      }
      return false;
    }

    render(ctx, time) {
      ctx.save();
      const midX = this.x;

      // Top and bottom brass tuning pegs / anchors
      ctx.fillStyle = '#3b2211';
      ctx.strokeStyle = '#c8943c';
      ctx.lineWidth = 2;
      ctx.fillRect(midX - 18, this.topY - 8, 36, 12);
      ctx.strokeRect(midX - 18, this.topY - 8, 36, 12);
      ctx.fillRect(midX - 18, this.bottomY - 4, 36, 12);
      ctx.strokeRect(midX - 18, this.bottomY - 4, 36, 12);

      if (!this.active) {
        // Harmonically released faint golden resonance
        if (this.releaseAnim > 0) {
          ctx.globalAlpha = this.releaseAnim;
          ctx.strokeStyle = '#38e8d4';
          ctx.lineWidth = 3;
          for (let i = 0; i < this.stringCount; i++) {
            const sx = midX - 9 + i * 6;
            ctx.beginPath();
            ctx.moveTo(sx, this.topY + 4);
            ctx.lineTo(sx + Math.sin(time * 30 + i) * 18 * this.releaseAnim, (this.topY + this.bottomY) / 2);
            ctx.lineTo(sx, this.bottomY - 4);
            ctx.stroke();
          }
        }
        ctx.restore();
        return;
      }

      // Red warning aura when unstable or struck
      const warningAlpha = this.isUnstable ? 0.28 : 0.12;
      const auraGrad = ctx.createLinearGradient(midX - 24, 0, midX + 24, 0);
      auraGrad.addColorStop(0, 'rgba(255, 65, 85, 0)');
      auraGrad.addColorStop(0.5, `rgba(255, 65, 85, ${warningAlpha + this.impactFlash * 0.35})`);
      auraGrad.addColorStop(1, 'rgba(255, 65, 85, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(midX - 26, this.topY, 52, this.bottomY - this.topY);

      // Vibrating dissonant strings
      const height = this.bottomY - this.topY;
      for (let i = 0; i < this.stringCount; i++) {
        const sx = midX - 9 + i * 6;
        const amp = (this.isUnstable ? 8.5 : 4.0) + this.impactFlash * 7;
        const freq = 0.08 + i * 0.025;
        const speed = 22 + i * 5;

        ctx.beginPath();
        ctx.moveTo(sx, this.topY + 4);
        const steps = 14;
        for (let s = 1; s < steps; s++) {
          const py = this.topY + 4 + ((height - 8) * s) / steps;
          const env = Math.sin((s / steps) * Math.PI);
          const wave = Math.sin(time * speed + s * freq * 20 + i * 1.7) * amp * env;
          ctx.lineTo(sx + wave, py);
        }
        ctx.lineTo(sx, this.bottomY - 4);
        ctx.strokeStyle = this.isUnstable
          ? i % 2 === 0
            ? '#ff4e5b'
            : '#ff9a52'
          : i % 2 === 0
          ? '#e05363'
          : '#d98845';
        ctx.lineWidth = this.isUnstable ? 2.6 : 2.0;
        ctx.stroke();
      }

      // Warning badge above string barrier
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.isUnstable ? '#ff6f7b' : '#f2aa6b';
      ctx.fillText(this.isUnstable ? 'DISSONANCE SURGE!' : this.label, midX, this.topY - 14);

      ctx.restore();
    }

    reset() {
      this.active = true;
      this.releaseAnim = 0;
      this.impactFlash = 0;
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.StringTensionBarrier = StringTensionBarrier;
})(window);
