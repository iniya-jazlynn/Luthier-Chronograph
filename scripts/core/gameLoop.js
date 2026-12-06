/**
 * GameLoop — Fixed-cap delta-time requestAnimationFrame loop with visibility handling.
 */
(function (global) {
  'use strict';

  class GameLoop {
    constructor(updateFn, renderFn, onFocusLost) {
      this.updateFn = updateFn;
      this.renderFn = renderFn;
      this.onFocusLost = onFocusLost;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.running = false;
      this.fps = 60;
      this._fpsFrames = 0;
      this._fpsTimer = 0;

      this._tick = this._tick.bind(this);
      this._onVisibilityChange = this._handleVisibilityChange.bind(this);
      global.document.addEventListener('visibilitychange', this._onVisibilityChange);
    }

    _handleVisibilityChange() {
      if (global.document.hidden) {
        this.lastTimestamp = 0;
        if (this.onFocusLost) this.onFocusLost();
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTimestamp = performance.now();
      this.rafId = global.requestAnimationFrame(this._tick);
    }

    stop() {
      this.running = false;
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    destroy() {
      this.stop();
      global.document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }

    _tick(timestamp) {
      if (!this.running) return;
      if (this.lastTimestamp === 0) this.lastTimestamp = timestamp;

      // Clamp delta time to 50ms to avoid physics tunneling on tab switch
      const rawDt = Math.max(0.0001, (timestamp - this.lastTimestamp) / 1000);
      const dt = Math.min(0.05, rawDt);
      this.lastTimestamp = timestamp;

      this._fpsFrames++;
      this._fpsTimer += rawDt;
      if (this._fpsTimer >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTimer);
        this._fpsFrames = 0;
        this._fpsTimer = 0;
      }

      this.updateFn(dt);
      this.renderFn();

      this.rafId = global.requestAnimationFrame(this._tick);
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.GameLoop = GameLoop;
})(window);
