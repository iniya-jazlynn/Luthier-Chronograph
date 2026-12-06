/**
 * ChronographUnit — Soundboard-Fret Chronograph station with split lap-hands,
 * staggered relay targets, visual dial rendering, and interactive mouse/keyboard input.
 */
(function (global) {
  'use strict';

  const SplitLapHands = global.LuthierGame.SplitLapHands;
  const RelaySystem = global.LuthierGame.RelaySystem;

  class ChronographUnit {
    constructor(cfg) {
      this.id = cfg.id;
      this.name = cfg.name || 'Chronograph Rig';
      this.x = cfg.x;
      this.y = cfg.y; // bench floor y
      this.lane = cfg.lane || 0;
      this.radius = 44;
      this.interactRadius = 98;
      this.releasesStringIds = cfg.releasesStringIds || [];
      this.requiresUnlockedBy = cfg.requiresUnlockedBy || null;

      this.hands = new SplitLapHands({
        leftDir: cfg.leftDir || 1,
        leftSpeed: cfg.leftSpeed || 1,
        rightDir: cfg.rightDir || -1,
        rightSpeed: cfg.rightSpeed || 1,
        holdMeasures: cfg.holdMeasures || 1.9
      });
      this.relaySystem = new RelaySystem(cfg.relays || []);

      this.solved = false;
      this.engaged = false;
      this.playerNearby = false;
      this.dialOpenAnim = 0;
      this.feedbackText = '';
      this.feedbackColor = '#f6d575';
      this.feedbackTimer = 0;
      this.dissonanceFlash = 0;
      this.harmonyFlash = 0;

      // Dynamic UI hitboxes in canvas coordinates when dial is open
      this.hitboxes = {
        station: { x: this.x, y: this.y - 48, r: 46 },
        leftBtn: { x: 0, y: 0, w: 0, h: 0 },
        rightBtn: { x: 0, y: 0, w: 0, h: 0 },
        syncBtn: { x: 0, y: 0, r: 0 }
      };
    }

    isLocked() {
      return !!this.requiresUnlockedBy;
    }

    unlock() {
      this.requiresUnlockedBy = null;
    }

    setFeedback(text, color) {
      this.feedbackText = text;
      this.feedbackColor = color;
      this.feedbackTimer = 1.15;
    }

    update(dt, masterBeat, playerPos, onDissonance) {
      const dx = Math.abs(playerPos.x - this.x);
      const sameLane = Math.abs(playerPos.y - this.y) < 60;
      this.playerNearby = dx <= this.interactRadius && sameLane;

      if (!this.playerNearby && this.engaged) {
        this.engaged = false;
      }

      const showDial = (this.playerNearby || this.engaged) && !this.solved && !this.isLocked();
      if (showDial) {
        this.dialOpenAnim = Math.min(1, this.dialOpenAnim + dt * 7);
      } else {
        this.dialOpenAnim = Math.max(0, this.dialOpenAnim - dt * 7);
      }

      if (this.feedbackTimer > 0) this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.dissonanceFlash > 0) this.dissonanceFlash = Math.max(0, this.dissonanceFlash - dt * 2.5);
      if (this.harmonyFlash > 0) this.harmonyFlash = Math.max(0, this.harmonyFlash - dt * 1.8);

      this.relaySystem.update(dt);

      if (!this.solved && !this.isLocked()) {
        this.hands.update(dt, masterBeat, (expiredSide) => {
          this.setFeedback(expiredSide.toUpperCase() + ' SLIPPED!', '#ff9a52');
          if (onDissonance) onDissonance(this, 'hold_expired');
        });
      }
    }

    triggerLeftHand(masterBeat, callbacks) {
      if (this.solved || this.isLocked()) return false;
      const relay = this.relaySystem.getCurrentRelay();
      if (!relay) return false;
      if (this.hands.left.state === 'cooldown') return false;
      if (this.hands.left.state === 'locked') {
        this.setFeedback('LEFT ALREADY LOCKED', '#38e8d4');
        return false;
      }

      const res = masterBeat.evaluateBeat(relay.leftBeat);
      if (res.quality === 'perfect' || res.quality === 'good') {
        const holdSec = masterBeat.measureDuration * this.hands.holdMeasures;
        this.hands.left.lock(
          relay.leftBeat,
          masterBeat.beatsPerMeasure,
          holdSec,
          res.quality
        );
        const label =
          res.quality === 'perfect'
            ? 'L PERFECT!'
            : `L GOOD (${res.direction === 'early' ? 'EARLY' : 'LATE'})`;
        this.setFeedback(label, res.quality === 'perfect' ? '#ffe27a' : '#38e8d4');
        if (callbacks && callbacks.onHit) callbacks.onHit('left', res.quality, this);
        return true;
      } else {
        this.hands.left.triggerMissCooldown();
        this.dissonanceFlash = 1.0;
        const dirText = res.direction === 'early' ? 'L EARLY!' : 'L LATE!';
        this.setFeedback(dirText, '#ff4e5b');
        if (callbacks && callbacks.onMiss) callbacks.onMiss('left', res.direction, this);
        return false;
      }
    }

    triggerRightHand(masterBeat, callbacks) {
      if (this.solved || this.isLocked()) return false;
      const relay = this.relaySystem.getCurrentRelay();
      if (!relay) return false;
      if (this.hands.right.state === 'cooldown') return false;
      if (this.hands.right.state === 'locked') {
        this.setFeedback('RIGHT ALREADY LOCKED', '#f6b94e');
        return false;
      }

      if (relay.strictOrder && this.hands.left.state !== 'locked') {
        this.hands.right.triggerMissCooldown();
        this.dissonanceFlash = 0.85;
        this.setFeedback('LOCK LEFT [Q] FIRST!', '#ff9a52');
        if (callbacks && callbacks.onMiss) callbacks.onMiss('right', 'order', this);
        return false;
      }

      const res = masterBeat.evaluateBeat(relay.rightBeat);
      if (res.quality === 'perfect' || res.quality === 'good') {
        const holdSec = masterBeat.measureDuration * this.hands.holdMeasures;
        this.hands.right.lock(
          relay.rightBeat,
          masterBeat.beatsPerMeasure,
          holdSec,
          res.quality
        );
        const label =
          res.quality === 'perfect'
            ? 'R PERFECT!'
            : `R GOOD (${res.direction === 'early' ? 'EARLY' : 'LATE'})`;
        this.setFeedback(label, res.quality === 'perfect' ? '#ffe27a' : '#f6b94e');
        if (callbacks && callbacks.onHit) callbacks.onHit('right', res.quality, this);
        return true;
      } else {
        this.hands.right.triggerMissCooldown();
        this.dissonanceFlash = 1.0;
        const dirText = res.direction === 'early' ? 'R EARLY!' : 'R LATE!';
        this.setFeedback(dirText, '#ff4e5b');
        if (callbacks && callbacks.onMiss) callbacks.onMiss('right', res.direction, this);
        return false;
      }
    }

    triggerSync(masterBeat, callbacks) {
      if (this.solved || this.isLocked()) return false;
      const relay = this.relaySystem.getCurrentRelay();
      if (!relay) return false;

      if (!this.engaged) {
        this.engaged = true;
      }

      if (!this.hands.bothLocked()) {
        if (this.hands.left.state !== 'locked' && this.hands.right.state !== 'locked') {
          this.setFeedback('TUNE L [Q] & R [E] FIRST', '#f6d575');
        } else if (this.hands.left.state !== 'locked') {
          this.setFeedback('LOCK LEFT [Q]!', '#38e8d4');
        } else {
          this.setFeedback('LOCK RIGHT [E]!', '#f6b94e');
        }
        return false;
      }

      const res = masterBeat.evaluateBeat(relay.syncBeat);
      if (res.quality === 'perfect' || res.quality === 'good') {
        this.relaySystem.completeCurrentRelay();
        this.hands.reset();
        this.harmonyFlash = 1.0;
        const done = this.relaySystem.isComplete();
        if (done) {
          this.solved = true;
          this.engaged = false;
          this.setFeedback('CHRONOGRAPH HARMONIZED!', '#ffe27a');
        } else {
          this.setFeedback(
            res.quality === 'perfect' ? 'PERFECT RELAY SYNC!' : 'RELAY SYNCED!',
            '#ffe27a'
          );
        }
        if (callbacks && callbacks.onRelaySynced) {
          callbacks.onRelaySynced(this, relay, res.quality, done);
        }
        return true;
      } else {
        this.dissonanceFlash = 1.0;
        this.hands.reset();
        const dirText = res.direction === 'early' ? 'SYNC EARLY!' : 'SYNC LATE!';
        this.setFeedback(dirText, '#ff4e5b');
        if (callbacks && callbacks.onMiss) callbacks.onMiss('sync', res.direction, this);
        return false;
      }
    }

    renderStation(ctx, masterBeat) {
      const cx = this.x;
      const cy = this.y - 46;

      // Pedestal stand on bench
      ctx.save();
      ctx.fillStyle = '#3c2212';
      ctx.strokeStyle = '#a47028';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 22, this.y - 16, 44, 16);
      ctx.strokeRect(cx - 22, this.y - 16, 44, 16);
      ctx.fillStyle = '#6c421d';
      ctx.fillRect(cx - 8, this.y - 36, 16, 22);

      // Halo when player nearby or solved
      if (this.solved) {
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 232, 212, 0.14)';
        ctx.fill();
      } else if (this.playerNearby && !this.isLocked()) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
        ctx.beginPath();
        ctx.arc(cx, cy, 42 + pulse * 5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(246, 213, 117, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Brass rim & spruce soundboard dial
      const grad = ctx.createRadialGradient(cx - 8, cy - 8, 6, cx, cy, 34);
      grad.addColorStop(0, '#c88c4b');
      grad.addColorStop(0.75, '#7c4b23');
      grad.addColorStop(1, '#3c220f');
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = this.solved
        ? '#38e8d4'
        : this.isLocked()
        ? '#5b5663'
        : '#dfb15b';
      ctx.stroke();

      // Soundboard F-holes
      ctx.strokeStyle = '#241207';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 12);
      ctx.quadraticCurveTo(cx - 19, cy, cx - 12, cy + 12);
      ctx.moveTo(cx + 14, cy - 12);
      ctx.quadraticCurveTo(cx + 19, cy, cx + 12, cy + 12);
      ctx.stroke();

      // Mini rotating hands on station
      if (!this.isLocked()) {
        this._drawHand(ctx, cx, cy, this.hands.left.angle, 24, '#38e8d4', 2.5);
        this._drawHand(ctx, cx, cy, this.hands.right.angle, 21, '#f6b94e', 2.5);
      }

      // Center cap
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.solved ? '#38e8d4' : '#f6d575';
      ctx.fill();

      // Relay pips beneath dial
      const relays = this.relaySystem.relays;
      const startX = cx - ((relays.length - 1) * 14) / 2;
      for (let i = 0; i < relays.length; i++) {
        const rx = startX + i * 14;
        const ry = cy + 22;
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = relays[i].synced
          ? '#38e8d4'
          : i === this.relaySystem.activeIndex && !this.solved
          ? '#f6d575'
          : '#2c1e16';
        ctx.fill();
        ctx.strokeStyle = '#c4913f';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Station name plaque
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.isLocked() ? '#888a99' : '#f2dfba';
      ctx.fillText(this.name, cx, this.y + 16);

      if (this.isLocked()) {
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.fillStyle = '#ff8070';
        ctx.fillText('SEALED', cx, cy + 4);
      } else if (this.solved) {
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.fillStyle = '#38e8d4';
        ctx.fillText('HARMONIZED', cx, cy - 38);
      } else if (this.playerNearby && this.dialOpenAnim < 0.25) {
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('[SPACE] Tune', cx, cy - 42);
      }

      // Draw relay fret wires & relay nodes in world
      this._renderRelays(ctx, cx, cy, masterBeat);

      ctx.restore();
    }

    _renderRelays(ctx, cx, cy, masterBeat) {
      const relays = this.relaySystem.relays;
      for (let i = 0; i < relays.length; i++) {
        const r = relays[i];
        // Brass conduit wire from chronograph to relay node
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26);
        ctx.quadraticCurveTo((cx + r.x) * 0.5, Math.min(cy, r.y) - 36, r.x, r.y);
        ctx.strokeStyle = r.synced
          ? 'rgba(56, 232, 212, 0.85)'
          : i === this.relaySystem.activeIndex && !this.solved
          ? 'rgba(246, 185, 78, 0.6)'
          : 'rgba(130, 96, 54, 0.45)';
        ctx.lineWidth = r.synced ? 3 : 2;
        ctx.stroke();

        // Relay resonator node
        const radius = 14 + r.pulseAnim * 8;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = r.synced ? '#134e4d' : '#291a10';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = r.synced
          ? '#38e8d4'
          : i === this.relaySystem.activeIndex && !this.solved
          ? '#f6b94e'
          : '#7d5b2d';
        ctx.stroke();

        if (!r.synced && i === this.relaySystem.activeIndex && !this.solved) {
          const glow = 0.2 + masterBeat.pulse * 0.45;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 19, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(246, 213, 117, ${glow})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.font = 'bold 11px "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = r.synced ? '#a6fff4' : '#f6d575';
        ctx.fillText(r.label, r.x, r.y);
        ctx.restore();
      }
    }

    /**
     * Renders the large interactive Chronograph Tuning Dial above the station when active.
     */
    renderInteractiveDial(ctx, masterBeat) {
      if (this.dialOpenAnim <= 0.02 || this.solved || this.isLocked()) return;
      const relay = this.relaySystem.getCurrentRelay();
      if (!relay) return;

      const scale = Math.max(0.05, this.dialOpenAnim);
      // Keep dial well inside screen bounds (1280x720)
      const dialX = Math.max(175, Math.min(1105, this.x));
      const dialY = this.y > 380 ? this.y - 185 : this.y + 138;
      const R = 74;

      ctx.save();
      ctx.globalAlpha = Math.min(1, scale * 1.1);
      ctx.translate(dialX, dialY);
      ctx.scale(scale, scale);
      ctx.translate(-dialX, -dialY);

      // Backing panel with walnut & brass frame
      const panelW = 286;
      const panelH = 202;
      const px = dialX - panelW / 2;
      const py = dialY - 96;

      ctx.fillStyle = 'rgba(13, 20, 30, 0.92)';
      ctx.strokeStyle = this.dissonanceFlash > 0.1
        ? '#ff4e5b'
        : this.harmonyFlash > 0.1
        ? '#38e8d4'
        : '#cfa04c';
      ctx.lineWidth = 2.5;
      this._roundRect(ctx, px, py, panelW, panelH, 14);
      ctx.fill();
      ctx.stroke();

      // Header instruction line
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f6d575';
      const orderTag = relay.strictOrder ? 'ORDERED • ' : '';
      ctx.fillText(
        `${this.name.toUpperCase()} — RELAY ${relay.label} (${orderTag}L:B${relay.leftBeat + 1} · R:B${relay.rightBeat + 1} · SYNC:B${relay.syncBeat + 1})`,
        dialX,
        py + 16
      );

      const cy = dialY + 2;

      // Outer Master-Beat Ring
      ctx.beginPath();
      ctx.arc(dialX, cy, R + 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(207, 160, 76, 0.25)';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Sweeping Master Beat Progress Arc
      const beatStart = -Math.PI / 2;
      const beatEnd = beatStart + masterBeat.getMeasureRatio() * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(dialX, cy, R + 10, beatStart, beatEnd);
      ctx.strokeStyle = `rgba(246, 213, 117, ${0.5 + masterBeat.pulse * 0.5})`;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Beat markers (1..beatsPerMeasure) around outer ring
      for (let b = 0; b < masterBeat.beatsPerMeasure; b++) {
        const ang = -Math.PI / 2 + (b / masterBeat.beatsPerMeasure) * Math.PI * 2;
        const bx = dialX + Math.cos(ang) * (R + 10);
        const by = cy + Math.sin(ang) * (R + 10);
        const isSyncBeat = b === relay.syncBeat;
        const isCurrent = b === masterBeat.currentBeat;
        const syncReadyPulse = isSyncBeat && this.hands.bothLocked() ? masterBeat.pulse * 3 : 0;

        ctx.beginPath();
        ctx.arc(bx, by, (isSyncBeat ? 7 : 4.5) + syncReadyPulse, 0, Math.PI * 2);
        ctx.fillStyle = isSyncBeat
          ? this.hands.bothLocked()
            ? '#ffe27a'
            : '#b98332'
          : isCurrent
          ? '#ffffff'
          : '#323a48';
        ctx.fill();
        if (isSyncBeat) {
          ctx.strokeStyle = this.hands.bothLocked() && isCurrent ? '#38e8d4' : '#ffffff';
          ctx.lineWidth = this.hands.bothLocked() ? 2 : 1.4;
          ctx.stroke();
        }
      }

      // Main Soundboard Dial Face
      const dialGrad = ctx.createRadialGradient(dialX, cy, 10, dialX, cy, R);
      dialGrad.addColorStop(0, '#5a3519');
      dialGrad.addColorStop(1, '#261409');
      ctx.beginPath();
      ctx.arc(dialX, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = dialGrad;
      ctx.fill();
      ctx.strokeStyle = '#cfa04c';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Target Timing Zones on Dial (Outer Good Band + Inner Perfect Sweet Spot)
      const baseWindowArc = (masterBeat.goodWindowSec / masterBeat.measureDuration) * Math.PI * 2;
      const basePerfectArc = (masterBeat.perfectWindowSec / masterBeat.measureDuration) * Math.PI * 2;
      const leftWindowArc = baseWindowArc * this.hands.left.speedRatio;
      const rightWindowArc = baseWindowArc * this.hands.right.speedRatio;
      const leftPerfectArc = basePerfectArc * this.hands.left.speedRatio;
      const rightPerfectArc = basePerfectArc * this.hands.right.speedRatio;
      const leftTargetAng = this.hands.left.getAngleAtBeat(
        relay.leftBeat,
        masterBeat.beatsPerMeasure
      );
      const rightTargetAng = this.hands.right.getAngleAtBeat(
        relay.rightBeat,
        masterBeat.beatsPerMeasure
      );
      const rightOrderBlocked = relay.strictOrder && this.hands.left.state !== 'locked';

      // Left Target Arc (Cyan)
      this._drawTargetArc(
        ctx,
        dialX,
        cy,
        R - 8,
        leftTargetAng,
        leftWindowArc,
        leftPerfectArc,
        this.hands.left.state === 'locked' ? '#38e8d4' : 'rgba(56, 232, 212, 0.45)',
        'Q',
        false
      );

      // Right Target Arc (Amber)
      this._drawTargetArc(
        ctx,
        dialX,
        cy,
        R - 19,
        rightTargetAng,
        rightWindowArc,
        rightPerfectArc,
        rightOrderBlocked
          ? 'rgba(155, 130, 95, 0.35)'
          : this.hands.right.state === 'locked'
          ? '#f6b94e'
          : 'rgba(246, 185, 78, 0.45)',
        rightOrderBlocked ? '·' : 'E',
        rightOrderBlocked
      );

      // Hold decay arc if a hand is locked
      if (this.hands.left.state === 'locked') {
        const ratio = this.hands.left.getHoldRatio();
        ctx.beginPath();
        ctx.arc(dialX, cy, R - 28, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 232, 212, 0.75)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      if (this.hands.right.state === 'locked') {
        const ratio = this.hands.right.getHoldRatio();
        ctx.beginPath();
        ctx.arc(dialX, cy, R - 32, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
        ctx.strokeStyle = 'rgba(246, 185, 78, 0.75)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Rotating Hands
      this._drawHand(
        ctx,
        dialX,
        cy,
        this.hands.left.angle,
        R - 9,
        this.hands.left.state === 'cooldown' ? '#ff4e5b' : '#38e8d4',
        4
      );
      this._drawHand(
        ctx,
        dialX,
        cy,
        this.hands.right.angle,
        R - 20,
        this.hands.right.state === 'cooldown' ? '#ff4e5b' : '#f6b94e',
        4
      );

      // Center Sync Hub (Clickable!)
      const bothReady = this.hands.bothLocked();
      ctx.beginPath();
      ctx.arc(dialX, cy, 17, 0, Math.PI * 2);
      ctx.fillStyle = bothReady ? '#f6d575' : '#2a221b';
      ctx.fill();
      ctx.strokeStyle = bothReady ? '#ffffff' : '#b88635';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = 'bold 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bothReady ? '#141a22' : '#d6b67d';
      ctx.fillText(bothReady ? 'SYNC' : `B${relay.syncBeat + 1}`, dialX, cy);

      // Interactive Clickable Left [Q] and Right [E] Side Pads
      const btnW = 54;
      const btnH = 44;
      const leftBx = px + 10;
      const rightBx = px + panelW - btnW - 10;
      const btnY = cy - btnH / 2;

      this._drawPadButton(
        ctx,
        leftBx,
        btnY,
        btnW,
        btnH,
        'L [Q]',
        this.hands.left.state === 'locked' ? 'LOCKED' : `B${relay.leftBeat + 1}`,
        '#38e8d4',
        this.hands.left.state === 'locked'
      );
      this._drawPadButton(
        ctx,
        rightBx,
        btnY,
        btnW,
        btnH,
        'R [E]',
        this.hands.right.state === 'locked'
          ? 'LOCKED'
          : rightOrderBlocked
          ? 'WAIT L'
          : `B${relay.rightBeat + 1}`,
        rightOrderBlocked ? '#8c7a5b' : '#f6b94e',
        this.hands.right.state === 'locked'
      );

      // Sync Prompt Footer
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      if (bothReady) {
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(`PRESS [SPACE] ON BEAT ${relay.syncBeat + 1}!`, dialX, py + panelH - 8);
      } else {
        ctx.fillStyle = '#9db3c2';
        ctx.fillText('Click L / R / Center or Press [Q] [E] [SPACE]', dialX, py + panelH - 8);
      }

      // Feedback banner
      if (this.feedbackTimer > 0 && this.feedbackText) {
        ctx.font = 'bold 14px "Segoe UI", sans-serif';
        ctx.fillStyle = this.feedbackColor;
        ctx.fillText(this.feedbackText, dialX, py - 10);
      }

      // Store live hitboxes for mouse clicks
      this.hitboxes.leftBtn = { x: leftBx, y: btnY, w: btnW, h: btnH };
      this.hitboxes.rightBtn = { x: rightBx, y: btnY, w: btnW, h: btnH };
      this.hitboxes.syncBtn = { x: dialX, y: cy, r: 24 };

      ctx.restore();
    }

    _drawTargetArc(ctx, cx, cy, r, angle, halfArc, perfectHalfArc, color, tag, isOrderLocked) {
      const safeR = Math.max(4, r);
      ctx.save();
      if (isOrderLocked) {
        ctx.setLineDash([4, 4]);
      }
      ctx.beginPath();
      ctx.arc(cx, cy, safeR, angle - halfArc, angle + halfArc);
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();

      if (!isOrderLocked && perfectHalfArc > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, safeR, angle - perfectHalfArc, angle + perfectHalfArc);
        ctx.strokeStyle = 'rgba(255, 245, 204, 0.78)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.setLineDash([]);

      const tx = cx + Math.cos(angle) * safeR;
      const ty = cy + Math.sin(angle) * safeR;
      ctx.beginPath();
      ctx.arc(tx, ty, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#0f1620';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 9px "Consolas", monospace';
      ctx.fillStyle = isOrderLocked ? '#9ea8b3' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, tx, ty);
      ctx.restore();
    }

    _drawHand(ctx, cx, cy, angle, len, color, width) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len, width * 0.9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    _drawPadButton(ctx, x, y, w, h, title, sub, color, isLocked) {
      ctx.save();
      ctx.fillStyle = isLocked ? 'rgba(56, 232, 212, 0.22)' : 'rgba(28, 36, 48, 0.9)';
      ctx.strokeStyle = color;
      ctx.lineWidth = isLocked ? 2.5 : 1.5;
      this._roundRect(ctx, x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(title, x + w / 2, y + 17);

      ctx.font = 'bold 10px "Consolas", monospace';
      ctx.fillStyle = isLocked ? '#ffffff' : '#b7c7d4';
      ctx.fillText(sub, x + w / 2, y + 33);
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    reset() {
      this.hands.reset();
      this.relaySystem.reset();
      this.solved = false;
      this.engaged = false;
      this.feedbackText = '';
      this.feedbackTimer = 0;
      this.dissonanceFlash = 0;
      this.harmonyFlash = 0;
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.ChronographUnit = ChronographUnit;
})(window);
