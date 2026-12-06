/**
 * BatterySystem — Dual-battery energy management for high-speed dashes & harmonic vaults.
 * Battery 1: Primary Kinetic Cell (Cyan)
 * Battery 2: Harmonic Capacitor Cell (Amber)
 */
(function (global) {
  'use strict';

  class BatterySystem {
    constructor() {
      this.maxEnergy = 100;
      this.reset();
    }

    reset() {
      this.battery1 = 100; // Primary Kinetic Cell
      this.battery2 = 100; // Harmonic Capacitor Cell
      this.lowWarningThreshold = 30;
      this.isCharging = false;
      this.insufficientFlash = 0;
      this.lastInsufficientCells = { b1: false, b2: false };
      this.drainRateMultiplier = 1.0;
    }

    setDrainMultiplier(mult) {
      this.drainRateMultiplier = mult || 1.0;
    }

    /**
     * Quick Horizontal Dash uses primarily Battery 1 (20) + Battery 2 (8).
     * Phase / Lane-Switch Dash uses primarily Battery 2 (32) + Battery 1 (12).
     */
    getDashCost(dashType) {
      const m = this.drainRateMultiplier;
      if (dashType === 'phase') {
        return { b1: Math.round(12 * m), b2: Math.round(30 * m) };
      }
      return { b1: Math.round(20 * m), b2: Math.round(8 * m) };
    }

    canDash(dashType) {
      const cost = this.getDashCost(dashType);
      return this.battery1 >= cost.b1 && this.battery2 >= cost.b2;
    }

    consumeDash(dashType) {
      const cost = this.getDashCost(dashType);
      if (this.battery1 < cost.b1 || this.battery2 < cost.b2) {
        this.insufficientFlash = 0.7;
        this.lastInsufficientCells = {
          b1: this.battery1 < cost.b1,
          b2: this.battery2 < cost.b2
        };
        return false;
      }
      this.battery1 = Math.max(0, this.battery1 - cost.b1);
      this.battery2 = Math.max(0, this.battery2 - cost.b2);
      this.lastInsufficientCells = { b1: false, b2: false };
      return true;
    }

    applyDissonanceDrain(b1Loss, b2Loss) {
      this.battery1 = Math.max(0, this.battery1 - (b1Loss || 8));
      this.battery2 = Math.max(0, this.battery2 - (b2Loss || 8));
    }

    recharge(dt, ratePerSec) {
      const rate = ratePerSec || 46;
      this.isCharging = true;
      this.battery1 = Math.min(this.maxEnergy, this.battery1 + rate * dt);
      this.battery2 = Math.min(this.maxEnergy, this.battery2 + rate * dt);
    }

    update(dt) {
      if (this.insufficientFlash > 0) {
        this.insufficientFlash = Math.max(0, this.insufficientFlash - dt * 1.8);
        if (this.insufficientFlash === 0) {
          this.lastInsufficientCells = { b1: false, b2: false };
        }
      }
    }

    isFull() {
      return this.battery1 >= this.maxEnergy && this.battery2 >= this.maxEnergy;
    }

    isBattery1Low() {
      return this.battery1 <= this.lowWarningThreshold;
    }

    isBattery2Low() {
      return this.battery2 <= this.lowWarningThreshold;
    }

    isAnyLow() {
      return this.isBattery1Low() || this.isBattery2Low();
    }

    getTotalEnergy() {
      return this.battery1 + this.battery2;
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.BatterySystem = BatterySystem;
})(window);
