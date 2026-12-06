/**
 * Game — Central state machine & scene orchestrator for LUTHIER CHRONOGRAPH (G1047).
 */
(function (global) {
  'use strict';

  const LG = global.LuthierGame;

  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.logicalW = 1280;
      this.logicalH = 720;

      this.save = new LG.SaveSystem();
      this.audio = new LG.AudioSystem(this.save);
      this.scoring = new LG.ScoringSystem();
      this.masterBeat = new LG.MasterBeat();
      this.workshop = new LG.WorkshopEnvironment();
      this.player = new LG.Player();
      this.input = new LG.InputHandler(this.canvas);

      // Pooled particle array (avoids garbage collection during 60fps gameplay)
      this.particles = [];
      for (let i = 0; i < 120; i++) {
        this.particles.push({
          active: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r: 3,
          life: 0,
          maxLife: 1,
          color: '#ffe27a'
        });
      }

      this.floatingTexts = [];

      this.state = 'MENU'; // MENU | INTRO | PLAYING | PAUSED | VICTORY_ANIM | VICTORY | FAILURE
      this.currentLevelId = 1;
      this.levelData = null;
      this.activeChrono = null;
      this.elapsedTime = 0;
      this.totalTime = 0;
      this.victoryTimer = 0;
      this.lastFailureReason = '';
      this.shakeTimer = 0;
      this.shakeDuration = 0.25;
      this.shakeIntensity = 0;

      this._setupControllers();
      this._setupCanvas();

      this.masterBeat.onBeat = (beatIdx, isDownbeat) => {
        if (this.state === 'PLAYING') {
          this.audio.playMasterBeat(isDownbeat);
        }
      };

      this.loop = new LG.GameLoop(
        (dt) => this.update(dt),
        () => this.render(),
        () => {
          if (this.state === 'PLAYING') {
            this.pauseGame();
          }
        }
      );

      this.loop.start();
    }

    _setupCanvas() {
      this._onResize = () => {
        const dpr = Math.min(2, global.devicePixelRatio || 1);
        this.canvas.width = this.logicalW * dpr;
        this.canvas.height = this.logicalH * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      this._onResize();
      global.addEventListener('resize', this._onResize);
    }

    destroy() {
      if (this.loop) this.loop.destroy();
      if (this.input) this.input.destroy();
      if (this.audio) this.audio.stopMusic();
      if (this._onResize) global.removeEventListener('resize', this._onResize);
    }

    _setupControllers() {
      this.hud = new LG.HudController({
        onPause: () => this.pauseGame(),
        onRestart: () => this.startLevel(this.currentLevelId, true),
        onToggleMute: () => {
          const muted = this.audio.toggleMute();
          this.hud.updateMuteIcon(muted);
          this.mainMenu.refresh();
        },
        onTriggerLeft: () => this._handleLeftHandInput(),
        onTriggerRight: () => this._handleRightHandInput(),
        onTriggerSync: () => this._handleSyncInput()
      });

      this.mainMenu = new LG.MainMenuController(this.save, this.audio, {
        onStartLevel: (lvlId) => this.startLevel(lvlId, false),
        onReturnToPause: () => this.screens.showPause(),
        onMuteChanged: (m) => this.hud.updateMuteIcon(m)
      });

      this.screens = new LG.GameScreensController(this.audio, {
        onBeginPlay: () => {
          this.state = 'PLAYING';
          this.masterBeat.paused = false;
          this.audio.ensureContext();
          this.audio.startMusic(this.currentLevelId, this.levelData ? this.levelData.bpm : 84);
        },
        onResume: () => this.resumeGame(),
        onRestart: () => this.startLevel(this.currentLevelId, true),
        onOpenSettings: () => this.mainMenu.openSettingsFromPause(),
        onMainMenu: () => this.returnToMainMenu(),
        onNextLevel: () => {
          if (this.currentLevelId === 1 && this.save.isLevelUnlocked(2)) {
            this.startLevel(2, false);
          } else {
            this.returnToMainMenu();
          }
        }
      });

      this.hud.setVisible(false);
      this.hud.updateMuteIcon(this.audio.muted);
      this.mainMenu.showScreen('main');
    }

    startLevel(levelId, skipIntro) {
      this.currentLevelId = levelId;
      this.save.setLastPlayedLevel(levelId);
      this.levelData = levelId === 2 ? LG.createLevel2() : LG.createLevel1();

      this.masterBeat.configure({
        bpm: this.levelData.bpm,
        beatsPerMeasure: this.levelData.beatsPerMeasure,
        perfectWindowSec: this.levelData.perfectWindowSec,
        goodWindowSec: this.levelData.goodWindowSec
      });

      this.scoring.reset();
      let totalRelays = 0;
      this.levelData.chronographs.forEach((c) => {
        totalRelays += c.relaySystem.relays.length;
      });
      this.scoring.setTotalRelays(totalRelays);

      this.player.spawn(
        this.levelData.spawn.x,
        this.levelData.spawn.y,
        this.levelData.spawn.lane,
        this.levelData.batteryDrainMult
      );

      this.activeChrono = null;
      this.elapsedTime = 0;
      this.victoryTimer = 0;
      this.lastFailureReason = '';
      this.shakeTimer = 0;
      this.shakeDuration = 0.25;
      this.shakeIntensity = 0;
      this.floatingTexts.length = 0;
      this._clearParticles();

      this.mainMenu.hideAll();
      this.hud.setVisible(true);
      this.hud.updateMuteIcon(this.audio.muted);
      this.input.clearFrameQueues();

      if (skipIntro) {
        this.screens.hideAll();
        this.state = 'PLAYING';
        this.masterBeat.paused = false;
        this.audio.ensureContext();
        this.audio.startMusic(levelId, this.levelData.bpm);
      } else {
        this.state = 'INTRO';
        this.masterBeat.paused = true;
        this.audio.stopMusic();
        this.screens.showIntro(this.levelData);
      }
    }

    pauseGame() {
      if (this.state !== 'PLAYING') return;
      this.state = 'PAUSED';
      this.masterBeat.paused = true;
      this.audio.setMusicPaused(true);
      this.screens.showPause();
    }

    resumeGame() {
      if (this.state !== 'PAUSED') return;
      this.screens.hideAll();
      this.state = 'PLAYING';
      this.masterBeat.paused = false;
      this.audio.setMusicPaused(false);
      this.input.clearFrameQueues();
    }

    returnToMainMenu() {
      this.state = 'MENU';
      this.masterBeat.paused = true;
      this.audio.stopMusic();
      this.screens.hideAll();
      this.hud.setVisible(false);
      this.mainMenu.showScreen('main');
    }

    spawnSparks(x, y, color, count) {
      let spawned = 0;
      for (let i = 0; i < this.particles.length && spawned < (count || 10); i++) {
        const p = this.particles[i];
        if (!p.active) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 190;
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = Math.cos(ang) * spd;
          p.vy = Math.sin(ang) * spd - 40;
          p.r = 2 + Math.random() * 3;
          p.maxLife = 0.4 + Math.random() * 0.45;
          p.life = p.maxLife;
          p.color = color || '#ffe27a';
          spawned++;
        }
      }
    }

    spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x: x,
        y: y,
        text: text,
        color: color || '#ffe27a',
        life: 1.05
      });
    }

    triggerShake(intensity, duration) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity || 5);
      this.shakeDuration = duration || 0.22;
      this.shakeTimer = Math.max(this.shakeTimer, this.shakeDuration);
    }

    _clearParticles() {
      for (let i = 0; i < this.particles.length; i++) {
        this.particles[i].active = false;
      }
    }

    update(dt) {
      this.totalTime += dt;
      this.workshop.update(dt);
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) this.shakeIntensity = 0;
      }

      // Handle global hotkeys
      if (this.input.consumePress('Escape')) {
        if (this.state === 'PLAYING') {
          this.pauseGame();
          return;
        } else if (this.state === 'PAUSED') {
          if (this.mainMenu.isSettingsOpen()) {
            this.mainMenu.handleEscape();
          } else {
            this.resumeGame();
          }
          return;
        } else if (this.state === 'MENU') {
          this.mainMenu.handleEscape();
          return;
        }
      }

      if (this.state === 'INTRO' && this.input.consumeAnyPress(['Enter', 'Space'])) {
        this.screens.hideAll();
        this.state = 'PLAYING';
        this.masterBeat.paused = false;
        this.audio.ensureContext();
        this.audio.startMusic(this.currentLevelId, this.levelData ? this.levelData.bpm : 84);
        this.input.clearFrameQueues();
        return;
      }

      if (this.input.consumePress('KeyR')) {
        if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'FAILURE') {
          this.startLevel(this.currentLevelId, true);
          return;
        }
      }

      if (this.state === 'VICTORY_ANIM') {
        this.victoryTimer -= dt;
        this.player.update(dt, this.input, this.levelData, this.audio, null, false, true);
        this._updateParticles(dt);
        if (this.victoryTimer <= 0) {
          this._finishVictory();
        }
        this.input.clearFrameQueues();
        return;
      }

      if (this.state !== 'PLAYING' || !this.levelData) {
        this.input.clearFrameQueues();
        return;
      }

      this.elapsedTime += dt;
      this.masterBeat.update(dt);

      if (this.levelData.onUpdate) {
        this.levelData.onUpdate(dt, {
          onFinalCoreUnlocked: (unit) => {
            this.audio.playStringSnap();
            this.workshop.spawnWave(unit.x, unit.y - 46, '#ffe27a');
            this.spawnSparks(unit.x, unit.y - 46, '#ffe27a', 26);
            this.spawnFloatingText(unit.x, unit.y - 108, 'GRAND SYMPHONIC CORE UNSEALED!', '#ffe27a');
            this.player.showStatus('GRAND SYMPHONIC CORE UNSEALED!', '#ffe27a');
          }
        });
      }

      // Find nearest Chronograph on player's lane (also track nearby sealed rig for feedback)
      let nearest = null;
      let nearestDist = Infinity;
      let nearbySealed = null;
      for (let i = 0; i < this.levelData.chronographs.length; i++) {
        const c = this.levelData.chronographs[i];
        c.update(dt, this.masterBeat, this.player, (unit, reason) => {
          this._onChronoDissonance(unit, reason);
        });
        if (c.playerNearby) {
          if (c.isLocked()) {
            nearbySealed = c;
          } else {
            const d = Math.abs(c.x - this.player.x);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = c;
            }
          }
        }
      }
      this.activeChrono = nearest;
      this.nearbySealedChrono = nearbySealed;

      // Update String Tension Barriers
      for (let i = 0; i < this.levelData.stringBarriers.length; i++) {
        const sb = this.levelData.stringBarriers[i];
        const released = sb.update(dt, this.levelData.chronographs);
        if (released) {
          this.audio.playStringSnap();
          this.triggerShake(4.5, 0.2);
          this.workshop.spawnWave(sb.x, (sb.topY + sb.bottomY) / 2, '#38e8d4');
          this.spawnSparks(sb.x, (sb.topY + sb.bottomY) / 2, '#ffe27a', 20);
          this.spawnFloatingText(sb.x, sb.topY - 12, 'TENSION HARMONIZED!', '#38e8d4');
        }
      }

      // Update Timed Relay Gates
      for (let i = 0; i < this.levelData.relayGates.length; i++) {
        this.levelData.relayGates[i].update(dt, this.levelData.chronographs, (gate) => {
          this.audio.playGateTick(gate.openTimer <= 1.0);
        });
      }

      // Check Exit Arch Unlock
      const allSolved = this.levelData.chronographs.every((c) => c.solved);
      this.levelData.exitArch.unlocked = allSolved;

      // Handle Mouse Clicks on Canvas (Chronograph Dial pads, stations)
      const click = this.input.consumeClick();
      if (click) {
        this._handleCanvasClick(click.x, click.y);
      }

      // Handle Keyboard Chronograph Inputs
      if (this.input.consumePress('KeyQ')) {
        this._handleLeftHandInput();
      }
      if (this.input.consumePress('KeyE')) {
        this._handleRightHandInput();
      }
      if (this.input.consumePress('Space')) {
        this._handleSyncInput();
      }

      // Update Player Movement & Physics
      const operating = !!(this.activeChrono && !this.activeChrono.solved);
      this.player.update(
        dt,
        this.input,
        this.levelData,
        this.audio,
        (x, y, col, n) => this.spawnSparks(x, y, col, n),
        operating,
        false
      );

      this._updateParticles(dt);

      // Check Victory Condition
      if (this.levelData.exitArch.isPlayerInside(this.player)) {
        this.state = 'VICTORY_ANIM';
        this.victoryTimer = 1.1;
        this.masterBeat.paused = true;
        this.audio.playVictory();
        this.spawnSparks(this.player.x, this.player.y - 40, '#ffe27a', 28);
        this.workshop.spawnWave(this.levelData.exitArch.x, this.levelData.exitArch.y - 50, '#ffe27a');
        return;
      }

      // Check Failure Condition
      if (this.player.stability <= 0) {
        this.state = 'FAILURE';
        this.masterBeat.paused = true;
        this.audio.stopMusic();
        this.audio.playFailure();
        this.screens.showFailure(
          this.lastFailureReason ||
            'Dissonant string tension overwhelmed the workshop resonance.'
        );
        return;
      }

      this.hud.update({
        levelData: this.levelData,
        player: this.player,
        masterBeat: this.masterBeat,
        activeChrono: this.activeChrono,
        elapsedTime: this.elapsedTime,
        showHints: this.save.getSettings().showHints,
        scoring: this.scoring
      });

      this.input.clearFrameQueues();
    }

    _handleCanvasClick(mx, my) {
      this.audio.ensureContext();
      const Collision = LG.CollisionSystem;

      // 1. Check active chronograph's open dial hitboxes
      if (this.activeChrono && this.activeChrono.dialOpenAnim > 0.5 && !this.activeChrono.solved) {
        const hb = this.activeChrono.hitboxes;
        if (Collision.pointInRect(mx, my, hb.leftBtn.x, hb.leftBtn.y, hb.leftBtn.w, hb.leftBtn.h)) {
          this._handleLeftHandInput();
          return;
        }
        if (Collision.pointInRect(mx, my, hb.rightBtn.x, hb.rightBtn.y, hb.rightBtn.w, hb.rightBtn.h)) {
          this._handleRightHandInput();
          return;
        }
        if (Collision.pointInCircle(mx, my, hb.syncBtn.x, hb.syncBtn.y, hb.syncBtn.r)) {
          this._handleSyncInput();
          return;
        }
      }

      // 2. Check clicking directly on any chronograph station
      for (let i = 0; i < this.levelData.chronographs.length; i++) {
        const c = this.levelData.chronographs[i];
        if (Collision.pointInCircle(mx, my, c.x, c.y - 46, 48)) {
          if (c.isLocked()) {
            this.player.showStatus('Harmonize all 4 Split-Lane Rigs to unseal!', '#ff8070');
          } else if (c.playerNearby) {
            this._handleSyncInput();
          } else {
            this.player.showStatus('Move closer to tune this Chronograph!', '#f6d575');
          }
          return;
        }
      }
    }

    _handleLeftHandInput() {
      if (this.state !== 'PLAYING' || !this.activeChrono) return;
      this.audio.ensureContext();
      this.player.anim.setState('interact', 0.25);
      this.activeChrono.triggerLeftHand(this.masterBeat, {
        onHit: (side, quality, unit) => this._onHandHit(side, quality, unit),
        onMiss: (side, dir, unit) => this._onChronoDissonance(unit, `Missed ${side} hand (${dir})`)
      });
    }

    _handleRightHandInput() {
      if (this.state !== 'PLAYING' || !this.activeChrono) return;
      this.audio.ensureContext();
      this.player.anim.setState('interact', 0.25);
      this.activeChrono.triggerRightHand(this.masterBeat, {
        onHit: (side, quality, unit) => this._onHandHit(side, quality, unit),
        onMiss: (side, dir, unit) => this._onChronoDissonance(unit, `Missed ${side} hand (${dir})`)
      });
    }

    _handleSyncInput() {
      if (this.state !== 'PLAYING') return;
      if (!this.activeChrono) {
        if (this.nearbySealedChrono) {
          this.player.showStatus('Harmonize all 4 Split-Lane Rigs to unseal!', '#ff8070');
        }
        return;
      }
      this.audio.ensureContext();

      // If chronograph is already solved, pressing SPACE re-pulses any linked Timed Gate!
      if (this.activeChrono.solved) {
        let pulsedGate = false;
        this.activeChrono.relaySystem.relays.forEach((r) => {
          if (r.unlocksGateId) {
            const gate = this.levelData.relayGates.find((g) => g.id === r.unlocksGateId);
            if (gate && !gate.permanentlyOpen) {
              gate.openFor(r.gateDuration);
              pulsedGate = true;
            }
          }
        });
        if (pulsedGate) {
          this.audio.playRelaySync(0);
          this.workshop.spawnWave(this.activeChrono.x, this.activeChrono.y - 46, '#38e8d4');
          this.spawnFloatingText(this.activeChrono.x, this.activeChrono.y - 95, 'GATE RE-PULSED!', '#38e8d4');
        }
        return;
      }

      this.player.anim.setState('interact', 0.3);
      this.activeChrono.triggerSync(this.masterBeat, {
        onRelaySynced: (unit, relay, quality, unitComplete) => {
          this.scoring.recordTiming(quality);
          this.scoring.recordRelayComplete();
          this.player.restoreStability(10);
          this.audio.playRelaySync(unit.relaySystem.getCompletedCount());
          const burstColor = quality === 'perfect' ? '#ffe27a' : '#38e8d4';
          this.workshop.spawnWave(relay.x, relay.y, burstColor);
          this.spawnSparks(relay.x, relay.y, burstColor, quality === 'perfect' ? 24 : 14);
          const syncPrefix = quality === 'perfect' ? 'PERFECT ' : '';
          this.spawnFloatingText(
            unit.x,
            unit.y - 100,
            unitComplete ? 'CHRONOGRAPH HARMONIZED!' : `${syncPrefix}RELAY ${relay.label} SYNCED!`,
            burstColor
          );
          if (this.scoring.streak >= 3) {
            this.spawnFloatingText(unit.x, unit.y - 120, `STREAK x${this.scoring.streak}!`, '#ffe27a');
          }

          if (relay.unlocksGateId) {
            const gate = this.levelData.relayGates.find((g) => g.id === relay.unlocksGateId);
            if (gate) {
              gate.openFor(relay.gateDuration);
              this.spawnFloatingText(gate.x, gate.topY - 24, `GATE OPEN ${relay.gateDuration.toFixed(0)}s!`, '#38e8d4');
            }
          }
        },
        onMiss: (side, dir, unit) => this._onChronoDissonance(unit, `Sync beat ${dir}`)
      });
    }

    _onHandHit(side, quality, unit) {
      this.scoring.recordTiming(quality);
      this.audio.playLapHand(side, quality);
      const color = quality === 'perfect' ? '#ffe27a' : side === 'left' ? '#38e8d4' : '#f6b94e';
      this.spawnSparks(unit.x, unit.y - 50, color, quality === 'perfect' ? 14 : 7);
      this.workshop.spawnWave(unit.x, unit.y - 46, color);
      if (this.scoring.streak >= 3 && quality === 'perfect') {
        this.spawnFloatingText(unit.x, unit.y - 115, `STREAK x${this.scoring.streak}!`, '#ffe27a');
      }
    }

    _onChronoDissonance(unit, reason) {
      this.scoring.recordTiming('missed');
      this.audio.playDissonance();
      this.triggerShake(6, 0.24);
      this.player.applyChronoDissonance(this.levelData.dissonancePenalty || 10);
      this.spawnSparks(unit.x, unit.y - 48, '#ff4e5b', 12);
      this.lastFailureReason = `Chronograph timing dissonance (${reason}) exceeded workshop tolerance.`;
    }

    _finishVictory() {
      this.state = 'VICTORY';
      this.audio.stopMusic();
      const report = this.scoring.computeFinalReport(
        this.elapsedTime,
        this.player.batteries.getTotalEnergy(),
        this.levelData.targetTime
      );
      const prevRec = this.save.getLevelRecord(this.currentLevelId);
      const records = {
        isNewHigh: !prevRec || report.score > prevRec.highScore,
        isBestTime: !prevRec || prevRec.bestTime === null || report.time < prevRec.bestTime
      };
      const unlockedAch = this.save.recordLevelCompletion(this.currentLevelId, report);
      this.mainMenu.refresh();
      this.screens.showVictory(this.currentLevelId, report, unlockedAch, records);
    }

    _updateParticles(dt) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 220 * dt;
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 26 * dt;
        ft.life -= dt;
        if (ft.life <= 0) {
          this.floatingTexts.splice(i, 1);
        }
      }
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.logicalW, this.logicalH);

      ctx.save();
      if (this.shakeTimer > 0 && this.shakeIntensity > 0) {
        const decay = this.shakeTimer / Math.max(0.01, this.shakeDuration);
        const mag = this.shakeIntensity * decay;
        const ox = (Math.random() * 2 - 1) * mag;
        const oy = (Math.random() * 2 - 1) * mag;
        ctx.translate(ox, oy);
      }

      // Background Workshop Atmosphere
      this.workshop.renderBackground(
        ctx,
        this.totalTime,
        this.currentLevelId,
        this.player.x,
        this.masterBeat
      );

      if (!this.levelData) {
        ctx.restore();
        return;
      }

      // Render Benches / Lanes
      for (let i = 0; i < this.levelData.lanes.length; i++) {
        const lane = this.levelData.lanes[i];
        this.workshop.renderBench(ctx, lane.x1, lane.x2, lane.y, lane.label);
      }

      // Render Lane Bridges (Level 2)
      for (let i = 0; i < this.levelData.laneBridges.length; i++) {
        const b = this.levelData.laneBridges[i];
        b.render(ctx, this.totalTime, b.isPlayerNearby(this.player));
      }

      // Render Charging Coils
      const batteriesFull = this.player.batteries.isFull();
      for (let i = 0; i < this.levelData.chargingCoils.length; i++) {
        const coil = this.levelData.chargingCoils[i];
        coil.render(ctx, this.totalTime, coil.isPlayerInZone(this.player), batteriesFull);
      }

      // Render Exit Arch
      this.levelData.exitArch.render(ctx, this.totalTime);

      // Render Chronograph Stations
      for (let i = 0; i < this.levelData.chronographs.length; i++) {
        this.levelData.chronographs[i].renderStation(ctx, this.masterBeat);
      }

      // Render Dissonant String Tension Barriers & Timed Gates
      for (let i = 0; i < this.levelData.stringBarriers.length; i++) {
        this.levelData.stringBarriers[i].render(ctx, this.totalTime);
      }
      for (let i = 0; i < this.levelData.relayGates.length; i++) {
        this.levelData.relayGates[i].render(ctx);
      }

      // Render Player Technician
      this.player.render(ctx);

      // Render Active Interactive Chronograph Dial on top of world
      for (let i = 0; i < this.levelData.chronographs.length; i++) {
        this.levelData.chronographs[i].renderInteractiveDial(ctx, this.masterBeat);
      }

      // Render Pooled Particles
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Render Floating Feedback Texts
      ctx.save();
      ctx.font = 'bold 14px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
      ctx.restore();
    }
  }

  global.addEventListener('DOMContentLoaded', function () {
    global.LuthierGame.instance = new Game();
  });
})(window);
