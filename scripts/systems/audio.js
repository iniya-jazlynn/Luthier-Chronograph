/**
 * AudioSystem — Procedural Web Audio API synthesizer for Luthier Chronograph (G1047).
 * Generates warm acoustic wood/brass workshop music, metronome beats, lap-hand chimes,
 * harmonic relay chords, dissonant string twangs, dash whooshes, and UI feedback.
 */
(function (global) {
  'use strict';

  class AudioSystem {
    constructor(saveSystem) {
      this.saveSystem = saveSystem;
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;

      const s = saveSystem.getSettings();
      this.musicVolume = s.musicVolume;
      this.sfxVolume = s.sfxVolume;
      this.muted = s.muted;

      this.musicTimer = null;
      this.musicStep = 0;
      this.musicPlaying = false;
      this.musicPaused = false;
      this.musicBpm = 84;
      this.currentIntensity = 1;
      this.lastBatteryWarnTime = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return true;
    }

    applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.45, now, 0.04);
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.85, now, 0.02);
    }

    setMusicVolume(val) {
      this.musicVolume = Math.max(0, Math.min(1, val));
      this.saveSystem.updateSettings({ musicVolume: this.musicVolume });
      this.applyVolumes();
    }

    setSfxVolume(val) {
      this.sfxVolume = Math.max(0, Math.min(1, val));
      this.saveSystem.updateSettings({ sfxVolume: this.sfxVolume });
      this.applyVolumes();
    }

    setMuted(muted) {
      this.muted = !!muted;
      this.saveSystem.updateSettings({ muted: this.muted });
      this.applyVolumes();
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    playTone(freq, type, duration, gainVal, targetGain, delay, slideFreq) {
      if (!this.ensureContext() || this.muted) return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();

      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (slideFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(30, slideFreq),
          now + duration
        );
      }

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.015, duration * 0.2));
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(targetGain || this.sfxGain);

      osc.onended = () => {
        try {
          osc.disconnect();
          env.disconnect();
        } catch (err) {
          // Ignore disconnect errors if context closed
        }
      };

      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    playNoiseBurst(duration, filterFreq, gainVal, qVal) {
      if (!this.ensureContext() || this.muted) return;
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 900;
      filter.Q.value = qVal || 1.4;

      const env = this.ctx.createGain();
      const now = this.ctx.currentTime;
      env.gain.setValueAtTime(gainVal || 0.18, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);

      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          env.disconnect();
        } catch (err) {
          // Ignore disconnect errors if context closed
        }
      };

      src.start(now);
    }

    playMasterBeat(isDownbeat) {
      if (isDownbeat) {
        // Warm brass + spruce downbeat pulse
        this.playTone(523.25, 'triangle', 0.18, 0.22, this.sfxGain, 0);
        this.playTone(261.63, 'sine', 0.2, 0.16, this.sfxGain, 0);
      } else {
        // Soft mechanical clockwork tick
        this.playTone(880, 'triangle', 0.045, 0.1, this.sfxGain, 0, 540);
      }
    }

    playChronoTick() {
      this.playTone(1240, 'sine', 0.025, 0.035, this.sfxGain, 0, 900);
    }

    playGearClick() {
      this.playNoiseBurst(0.04, 1500, 0.06, 3.0);
    }

    playLapHand(side, quality) {
      const base = side === 'left' ? 440 : 587.33; // A4 / D5
      if (quality === 'perfect') {
        this.playTone(base, 'triangle', 0.28, 0.28, this.sfxGain, 0);
        this.playTone(base * 1.5, 'sine', 0.32, 0.18, this.sfxGain, 0.02);
      } else if (quality === 'good') {
        this.playTone(base, 'triangle', 0.2, 0.2, this.sfxGain, 0);
      } else {
        this.playDissonance();
      }
    }

    playRelaySync(relayIndex) {
      const roots = [261.63, 293.66, 329.63, 392.0];
      const r = roots[relayIndex % roots.length];
      this.playTone(r, 'triangle', 0.45, 0.22, this.sfxGain, 0);
      this.playTone(r * 1.25, 'sine', 0.45, 0.18, this.sfxGain, 0.04);
      this.playTone(r * 1.5, 'triangle', 0.5, 0.2, this.sfxGain, 0.08);
      this.playTone(r * 2.0, 'sine', 0.55, 0.14, this.sfxGain, 0.12);
    }

    playDissonance() {
      // Dissonant tritone string buzz
      this.playTone(155.56, 'sawtooth', 0.28, 0.14, this.sfxGain, 0, 142);
      this.playTone(220.0, 'sawtooth', 0.26, 0.11, this.sfxGain, 0, 207);
      this.playNoiseBurst(0.14, 620, 0.14, 1.2);
    }

    playStringSnap() {
      // Harmonic arpeggio release
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((n, idx) => {
        this.playTone(n, 'triangle', 0.42, 0.18, this.sfxGain, idx * 0.05);
      });
    }

    playDash(isVertical) {
      this.playNoiseBurst(0.18, isVertical ? 1200 : 850, 0.22, 1.1);
      this.playTone(isVertical ? 540 : 420, 'sine', 0.16, 0.16, this.sfxGain, 0, 180);
    }

    playBatteryWarning() {
      const now = performance.now();
      if (now - this.lastBatteryWarnTime < 700) return;
      this.lastBatteryWarnTime = now;
      this.playTone(310, 'square', 0.09, 0.08, this.sfxGain, 0);
      this.playTone(260, 'square', 0.11, 0.08, this.sfxGain, 0.11);
    }

    playChargeTick() {
      this.playTone(680, 'sine', 0.08, 0.06, this.sfxGain, 0, 820);
    }

    playGateTick(urgent) {
      this.playTone(urgent ? 980 : 760, 'triangle', 0.05, 0.09, this.sfxGain, 0, urgent ? 660 : 520);
    }

    playVictory() {
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      chord.forEach((f, i) => {
        this.playTone(f, 'triangle', 0.85, 0.18, this.sfxGain, i * 0.07);
      });
    }

    playFailure() {
      const desc = [293.66, 261.63, 220.0, 164.81];
      desc.forEach((f, i) => {
        this.playTone(f, 'sawtooth', 0.32, 0.11, this.sfxGain, i * 0.12, f * 0.92);
      });
    }

    playUiClick() {
      this.playTone(740, 'triangle', 0.055, 0.12, this.sfxGain, 0, 920);
    }

    startMusic(levelId, bpm) {
      this.currentIntensity = levelId === 2 ? 2 : 1;
      this.musicBpm = bpm || (levelId === 2 ? 108 : 84);
      this.musicPaused = false;
      if (this.musicPlaying) return;
      this.musicPlaying = true;
      this.musicStep = 0;

      // Ambient acoustic plucked pattern inspired by hammered dulcimer & lute
      const scaleL1 = [220, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
      const scaleL2 = [220, 293.66, 329.63, 440.0, 523.25, 440.0, 349.23, 329.63];

      const tick = () => {
        if (!this.musicPlaying) return;
        const interval = Math.max(180, Math.round((60 / this.musicBpm) * 500));
        if (!this.musicPaused) {
          const step = this.musicStep++;
          const scale = this.currentIntensity === 2 ? scaleL2 : scaleL1;
          const note = scale[step % scale.length];

          if (this.ctx && !this.muted) {
            this.playTone(note, 'sine', 0.55, 0.08, this.musicGain, 0);
            if (step % 4 === 0) {
              this.playTone(note * 0.5, 'triangle', 1.0, 0.075, this.musicGain, 0);
            }
            if (this.currentIntensity === 2 && step % 2 === 1) {
              this.playTone(note * 1.5, 'sine', 0.28, 0.035, this.musicGain, 0.04);
            }
          }
        }
        this.musicTimer = global.setTimeout(tick, interval);
      };

      tick();
    }

    setMusicPaused(paused) {
      this.musicPaused = !!paused;
      if (this.ctx && this.musicGain) {
        const now = this.ctx.currentTime;
        const target = this.musicPaused ? this.musicVolume * 0.12 : this.musicVolume * 0.45;
        this.musicGain.gain.setTargetAtTime(target, now, 0.06);
      }
    }

    stopMusic() {
      this.musicPlaying = false;
      this.musicPaused = false;
      if (this.musicTimer) {
        global.clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.AudioSystem = AudioSystem;
})(window);
