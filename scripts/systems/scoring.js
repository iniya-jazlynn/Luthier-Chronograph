/**
 * ScoringSystem — Tracks synchronization accuracy, streaks, timing grades, and final score.
 */
(function (global) {
  'use strict';

  class ScoringSystem {
    constructor() {
      this.reset();
    }

    reset() {
      this.perfectCount = 0;
      this.goodCount = 0;
      this.missedCount = 0;
      this.relaysCompleted = 0;
      this.totalRelays = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.score = 0;
    }

    setTotalRelays(total) {
      this.totalRelays = total;
    }

    recordTiming(quality) {
      if (quality === 'perfect') {
        this.perfectCount++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        this.score += 250 + Math.min(200, this.streak * 25);
      } else if (quality === 'good') {
        this.goodCount++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        this.score += 140 + Math.min(100, this.streak * 15);
      } else {
        this.missedCount++;
        this.streak = 0;
        this.score = Math.max(0, this.score - 60);
      }
    }

    recordRelayComplete() {
      this.relaysCompleted++;
      this.score += 500;
    }

    getAccuracy() {
      const totalAttempts = this.perfectCount + this.goodCount + this.missedCount;
      if (totalAttempts === 0) return 100;
      const weighted = this.perfectCount * 1.0 + this.goodCount * 0.72;
      return Math.round((weighted / totalAttempts) * 100);
    }

    computeFinalReport(elapsedTime, totalBatteryRemaining, targetTime) {
      const safeTime = Math.max(0, Number.isFinite(elapsedTime) ? elapsedTime : 0);
      const safeBattery = Math.max(0, Math.min(200, Number.isFinite(totalBatteryRemaining) ? totalBatteryRemaining : 0));
      const safeTarget = Math.max(0, Number.isFinite(targetTime) ? targetTime : 0);

      const accuracy = this.getAccuracy();
      const batteryBonus = Math.round(safeBattery * 4);
      const timeBonus = Math.max(0, Math.round((safeTarget - safeTime) * 18));
      const accuracyBonus = accuracy * 15;
      const finalScore = this.score + batteryBonus + timeBonus + accuracyBonus;
      const totalAttempts = this.perfectCount + this.goodCount + this.missedCount;

      let grade = 'B';
      if (accuracy >= 92 && this.missedCount === 0) grade = 'S';
      else if (accuracy >= 82) grade = 'A';
      else if (accuracy < 65) grade = 'C';

      return {
        time: safeTime,
        accuracy: accuracy,
        relaysCompleted: this.relaysCompleted,
        totalRelays: this.totalRelays,
        batteryRemaining: Math.round(safeBattery),
        perfectCount: this.perfectCount,
        goodCount: this.goodCount,
        missedCount: this.missedCount,
        totalAttempts: totalAttempts,
        bestStreak: this.bestStreak,
        score: finalScore,
        grade: grade
      };
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.ScoringSystem = ScoringSystem;
})(window);
