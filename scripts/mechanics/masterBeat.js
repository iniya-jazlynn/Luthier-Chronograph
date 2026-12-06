/**
 * MasterBeat — Central rhythmic metronome & timing window evaluator.
 * Drives visual beat pulses, audio ticks, and split-hand synchronization windows.
 */
(function (global) {
  'use strict';

  class MasterBeat {
    constructor(config) {
      this.bpm = (config && config.bpm) || 84;
      this.beatsPerMeasure = (config && config.beatsPerMeasure) || 4;
      this.perfectWindowSec = (config && config.perfectWindowSec) || 0.16;
      this.goodWindowSec = (config && config.goodWindowSec) || 0.28;

      this.beatDuration = 60 / this.bpm;
      this.measureDuration = this.beatDuration * this.beatsPerMeasure;

      this.elapsed = 0;
      this.beatFloat = 0; // 0 .. beatsPerMeasure
      this.currentBeat = 0; // integer 0 .. beatsPerMeasure - 1
      this.measureCount = 0;
      this.pulse = 0; // 1.0 on beat hit, decays to 0
      this._lastTriggeredBeat = -1;
      this.onBeat = null;
      this.paused = false;
    }

    configure(config) {
      this.bpm = config.bpm || 84;
      this.beatsPerMeasure = config.beatsPerMeasure || 4;
      this.perfectWindowSec = config.perfectWindowSec || 0.16;
      this.goodWindowSec = config.goodWindowSec || 0.28;
      this.beatDuration = 60 / this.bpm;
      this.measureDuration = this.beatDuration * this.beatsPerMeasure;
      this.reset();
    }

    reset() {
      this.elapsed = 0;
      this.beatFloat = 0;
      this.currentBeat = 0;
      this.measureCount = 0;
      this.pulse = 1.0;
      this._lastTriggeredBeat = -1;
    }

    update(dt) {
      if (this.paused || !Number.isFinite(dt) || dt <= 0) return;

      if (this._lastTriggeredBeat < 0) {
        this._lastTriggeredBeat = 0;
        this.pulse = 1.0;
        if (this.onBeat) {
          this.onBeat(0, true);
        }
      }

      this.elapsed += dt;
      const nextTotalBeats = Math.floor(this.elapsed / this.beatDuration);

      const measurePos = (this.elapsed % this.measureDuration) / this.beatDuration;
      this.beatFloat = measurePos;
      this.currentBeat = Math.floor(measurePos) % this.beatsPerMeasure;
      this.measureCount = Math.floor(this.elapsed / this.measureDuration);

      this.pulse = Math.max(0, this.pulse - dt * 3.4);

      if (nextTotalBeats > this._lastTriggeredBeat) {
        this._lastTriggeredBeat = nextTotalBeats;
        this.pulse = 1.0;
        const beatIdx = nextTotalBeats % this.beatsPerMeasure;
        if (this.onBeat) {
          this.onBeat(beatIdx, beatIdx === 0);
        }
      }
    }

    /**
     * Evaluate timing precision relative to a target beat index (0 .. beatsPerMeasure-1).
     * Returns { quality: 'perfect'|'good'|'missed', direction: 'on'|'early'|'late', diffSec: number }
     */
    evaluateBeat(targetBeat) {
      const half = this.beatsPerMeasure / 2;
      let diffBeats = this.beatFloat - targetBeat;
      while (diffBeats > half) diffBeats -= this.beatsPerMeasure;
      while (diffBeats < -half) diffBeats += this.beatsPerMeasure;

      const diffSec = diffBeats * this.beatDuration;
      const absSec = Math.abs(diffSec);

      if (absSec <= this.perfectWindowSec) {
        return { quality: 'perfect', direction: 'on', diffSec: diffSec };
      }
      if (absSec <= this.goodWindowSec) {
        return {
          quality: 'good',
          direction: diffSec < 0 ? 'early' : 'late',
          diffSec: diffSec
        };
      }
      return {
        quality: 'missed',
        direction: diffSec < 0 ? 'early' : 'late',
        diffSec: diffSec
      };
    }

    getBeatProgress() {
      return this.beatFloat - Math.floor(this.beatFloat);
    }

    getMeasureRatio() {
      return this.beatFloat / this.beatsPerMeasure;
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.MasterBeat = MasterBeat;
})(window);
