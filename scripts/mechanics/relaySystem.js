/**
 * RelaySystem — Manages staggered relays linked to a chronograph unit and timed gates.
 */
(function (global) {
  'use strict';

  class RelayNode {
    constructor(cfg) {
      this.id = cfg.id;
      this.label = cfg.label || 'I';
      this.x = cfg.x;
      this.y = cfg.y;
      this.leftBeat = cfg.leftBeat; // 0..3
      this.rightBeat = cfg.rightBeat; // 0..3
      this.syncBeat = cfg.syncBeat; // 0..3
      this.strictOrder = !!cfg.strictOrder;
      this.unlocksGateId = cfg.unlocksGateId || null;
      this.gateDuration = cfg.gateDuration || 6.0;
      this.synced = false;
      this.pulseAnim = 0;
    }

    reset() {
      this.synced = false;
      this.pulseAnim = 0;
    }
  }

  class RelaySystem {
    constructor(relayConfigs) {
      this.relays = (relayConfigs || []).map(function (c) {
        return new RelayNode(c);
      });
      this.activeIndex = 0;
    }

    getCurrentRelay() {
      if (this.activeIndex >= this.relays.length) return null;
      return this.relays[this.activeIndex];
    }

    isComplete() {
      return this.relays.every(function (r) {
        return r.synced;
      });
    }

    completeCurrentRelay() {
      const relay = this.getCurrentRelay();
      if (!relay) return null;
      relay.synced = true;
      relay.pulseAnim = 1.0;
      if (this.activeIndex < this.relays.length - 1) {
        this.activeIndex++;
      }
      return relay;
    }

    getCompletedCount() {
      let count = 0;
      for (let i = 0; i < this.relays.length; i++) {
        if (this.relays[i].synced) count++;
      }
      return count;
    }

    update(dt) {
      for (let i = 0; i < this.relays.length; i++) {
        if (this.relays[i].pulseAnim > 0) {
          this.relays[i].pulseAnim = Math.max(0, this.relays[i].pulseAnim - dt * 1.4);
        }
      }
    }

    reset() {
      this.activeIndex = 0;
      for (let i = 0; i < this.relays.length; i++) {
        this.relays[i].reset();
      }
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.RelaySystem = RelaySystem;
})(window);
