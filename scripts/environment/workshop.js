/**
 * WorkshopEnvironment — Renders the atmospheric acoustic luthier workshop:
 * warm wooden shelves, hanging instruments, rotating brass gears, amber lamps,
 * floating dust motes, soundboard workbenches, and harmonic wave pulses.
 */
(function (global) {
  'use strict';

  class WorkshopEnvironment {
    constructor() {
      this.dust = [];
      for (let i = 0; i < 48; i++) {
        this.dust.push({
          x: Math.random() * 1280,
          y: 70 + Math.random() * 540,
          r: 1 + Math.random() * 2.1,
          vx: (Math.random() - 0.5) * 10,
          vy: -4 - Math.random() * 10,
          alpha: 0.15 + Math.random() * 0.45
        });
      }

      this.waves = [];
      this._bgGradCache = {};
      this._benchGradCache = {};
      this.gears = [
        { x: 140, y: 170, r: 44, teeth: 12, speed: 0.35 },
        { x: 205, y: 215, r: 28, teeth: 8, speed: -0.55 },
        { x: 1120, y: 165, r: 50, teeth: 14, speed: -0.28 },
        { x: 1050, y: 218, r: 30, teeth: 9, speed: 0.46 },
        { x: 640, y: 135, r: 38, teeth: 10, speed: 0.3 }
      ];
    }

    spawnWave(x, y, color) {
      this.waves.push({
        x: x,
        y: y,
        r: 10,
        maxR: 130,
        alpha: 0.85,
        color: color || '#38e8d4'
      });
    }

    update(dt) {
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < 60) {
          d.y = 630;
          d.x = Math.random() * 1280;
        }
        if (d.x < 0) d.x = 1280;
        if (d.x > 1280) d.x = 0;
      }

      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.r += dt * 165;
        w.alpha -= dt * 1.1;
        if (w.alpha <= 0 || w.r >= w.maxR) {
          this.waves.splice(i, 1);
        }
      }
    }

    renderBackground(ctx, time, levelId, playerX, masterBeat) {
      ctx.save();
      const parallax = ((playerX || 640) - 640) * -0.025;

      // Deep navy-to-walnut workshop wall gradient (cached per levelId)
      const cacheKey = levelId === 2 ? 2 : 1;
      if (!this._bgGradCache[cacheKey]) {
        const bg = ctx.createLinearGradient(0, 0, 0, 720);
        if (cacheKey === 2) {
          bg.addColorStop(0, '#09111d');
          bg.addColorStop(0.5, '#161728');
          bg.addColorStop(1, '#261710');
        } else {
          bg.addColorStop(0, '#0d1522');
          bg.addColorStop(0.55, '#1a1923');
          bg.addColorStop(1, '#2c1c12');
        }
        this._bgGradCache[cacheKey] = bg;
      }
      ctx.fillStyle = this._bgGradCache[cacheKey];
      ctx.fillRect(0, 0, 1280, 720);

      // Subtle vertical acoustic wood paneling
      ctx.strokeStyle = 'rgba(130, 82, 42, 0.12)';
      ctx.lineWidth = 2;
      for (let x = (parallax % 80); x < 1280; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 60);
        ctx.lineTo(x, 660);
        ctx.stroke();
      }

      // Rotating brass gears in background
      for (let i = 0; i < this.gears.length; i++) {
        const g = this.gears[i];
        this._drawGear(ctx, g.x + parallax * 0.7, g.y, g.r, g.teeth, time * g.speed);
      }

      // Decorative instrument shelves & hanging acoustic guitars/violins
      this._drawInstrumentShelf(ctx, 290 + parallax * 0.9, 130);
      this._drawInstrumentShelf(ctx, 840 + parallax * 0.9, 130);
      this._drawHangingViolin(ctx, 430 + parallax * 0.5, 165, 1.0);
      this._drawHangingViolin(ctx, 790 + parallax * 0.5, 175, 0.9);
      if (levelId === 2) {
        this._drawHangingViolin(ctx, 640 + parallax * 0.5, 145, 1.15);
      }

      // Warm amber overhead workshop lamps (subtle beat-reactive glow)
      const beatGlow = masterBeat ? masterBeat.pulse * 0.05 : 0;
      const isDownbeat = masterBeat && masterBeat.currentBeat === 0;
      const lampPositions = [260, 640, 1020];
      for (let i = 0; i < lampPositions.length; i++) {
        const lx = lampPositions[i];
        const rad = ctx.createRadialGradient(lx, 95, 10, lx, 220, 260);
        rad.addColorStop(0, `rgba(246, 185, 78, ${0.18 + beatGlow})`);
        rad.addColorStop(1, 'rgba(246, 185, 78, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(lx - 260, 50, 520, 440);

        // Lamp shade
        ctx.fillStyle = '#3b2412';
        ctx.beginPath();
        ctx.moveTo(lx - 26, 76);
        ctx.lineTo(lx + 26, 76);
        ctx.lineTo(lx + 14, 60);
        ctx.lineTo(lx - 14, 60);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe18c';
        ctx.beginPath();
        ctx.arc(lx, 78, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beat-synced brass resonance frieze rail
      if (masterBeat && !masterBeat.paused) {
        const sweepX = 120 + masterBeat.getMeasureRatio() * 1040;
        ctx.strokeStyle = 'rgba(207, 160, 76, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(120, 62);
        ctx.lineTo(1160, 62);
        ctx.stroke();

        ctx.fillStyle = isDownbeat
          ? `rgba(56, 232, 212, ${0.35 + masterBeat.pulse * 0.5})`
          : `rgba(246, 213, 117, ${0.28 + masterBeat.pulse * 0.45})`;
        ctx.beginPath();
        ctx.arc(sweepX, 62, 3.2 + masterBeat.pulse * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating dust motes
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 226, 155, ${d.alpha})`;
        ctx.fill();
      }

      // Harmonic wave ripples
      for (let i = 0; i < this.waves.length; i++) {
        const w = this.waves[i];
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.strokeStyle = w.color;
        ctx.globalAlpha = Math.max(0, w.alpha);
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      ctx.restore();
    }

    renderBench(ctx, x1, x2, y, label) {
      ctx.save();
      const w = x2 - x1;

      // Support legs
      ctx.fillStyle = '#2b190d';
      ctx.fillRect(x1 + 24, y + 18, 18, 720 - y);
      ctx.fillRect(x2 - 42, y + 18, 18, 720 - y);

      // Soundboard spruce & walnut tabletop (cached by y)
      if (!this._benchGradCache[y]) {
        const topGrad = ctx.createLinearGradient(0, y, 0, y + 22);
        topGrad.addColorStop(0, '#9c6234');
        topGrad.addColorStop(0.35, '#73421e');
        topGrad.addColorStop(1, '#41230f');
        this._benchGradCache[y] = topGrad;
      }
      ctx.fillStyle = this._benchGradCache[y];
      ctx.fillRect(x1, y, w, 22);

      // Brass edge trim & fret inlays
      ctx.fillStyle = '#c8943c';
      ctx.fillRect(x1, y, w, 3);
      ctx.fillStyle = '#331c0d';
      ctx.fillRect(x1, y + 22, w, 5);

      for (let fx = x1 + 60; fx < x2 - 40; fx += 80) {
        ctx.fillStyle = 'rgba(220, 175, 95, 0.3)';
        ctx.fillRect(fx, y + 4, 2, 16);
      }

      if (label) {
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(235, 205, 155, 0.55)';
        ctx.textAlign = 'left';
        ctx.fillText(label, x1 + 14, y + 16);
      }

      ctx.restore();
    }

    _drawGear(ctx, cx, cy, r, teeth, angle) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = 'rgba(185, 134, 54, 0.25)';
      ctx.fillStyle = 'rgba(95, 65, 28, 0.18)';
      ctx.lineWidth = 3;

      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a1 = (i / teeth) * Math.PI * 2;
        const a2 = ((i + 0.45) / teeth) * Math.PI * 2;
        const a3 = ((i + 0.55) / teeth) * Math.PI * 2;
        const a4 = ((i + 0.95) / teeth) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
        ctx.lineTo(Math.cos(a2) * (r + 7), Math.sin(a2) * (r + 7));
        ctx.lineTo(Math.cos(a3) * (r + 7), Math.sin(a3) * (r + 7));
        ctx.lineTo(Math.cos(a4) * r, Math.sin(a4) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawInstrumentShelf(ctx, x, y) {
      ctx.save();
      ctx.fillStyle = '#382010';
      ctx.fillRect(x, y, 160, 9);
      ctx.fillStyle = '#8b572d';
      ctx.fillRect(x, y, 160, 3);

      // Small brass tools, tuning forks, metronome silhouette on shelf
      ctx.fillStyle = '#b47b2b';
      ctx.fillRect(x + 18, y - 22, 10, 22);
      ctx.fillStyle = '#4e311a';
      ctx.beginPath();
      ctx.moveTo(x + 56, y);
      ctx.lineTo(x + 68, y - 30);
      ctx.lineTo(x + 80, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38e8d4';
      ctx.fillRect(x + 110, y - 16, 16, 16);
      ctx.restore();
    }

    _drawHangingViolin(ctx, x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = 0.35;

      // Neck & headstock
      ctx.fillStyle = '#5c3318';
      ctx.fillRect(-3, -46, 6, 36);
      // Body
      ctx.fillStyle = '#8d4c22';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 20, 20, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Strings
      ctx.strokeStyle = '#e5c98a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-2, -44);
      ctx.lineTo(-2, 34);
      ctx.moveTo(2, -44);
      ctx.lineTo(2, 34);
      ctx.stroke();

      ctx.restore();
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.WorkshopEnvironment = WorkshopEnvironment;
})(window);
