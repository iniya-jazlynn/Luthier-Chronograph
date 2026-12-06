/**
 * SaveSystem — Persistent browser localStorage manager for Luthier Chronograph (G1047).
 * Tracks level unlocks, best times, best accuracy, high scores, battery records,
 * achievements, and audio/gameplay settings.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'luthier_chronograph_g1047_save_v1';

  const DEFAULT_DATA = {
    version: 1,
    unlockedLevel: 1,
    lastPlayedLevel: 1,
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.75,
      muted: false,
      showHints: true
    },
    levels: {
      1: {
        completed: false,
        bestTime: null,
        bestAccuracy: 0,
        highScore: 0,
        bestBatteryRemaining: 0
      },
      2: {
        completed: false,
        bestTime: null,
        bestAccuracy: 0,
        highScore: 0,
        bestBatteryRemaining: 0
      }
    },
    achievements: {
      firstHarmony: false,
      perfectPrecision: false,
      energySaver: false,
      splitLaneMaster: false,
      zeroDissonance: false
    }
  };

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function mergeDeep(target, source) {
    if (!source || typeof source !== 'object') return target;
    Object.keys(target).forEach(function (key) {
      if (source[key] !== undefined) {
        if (
          target[key] &&
          typeof target[key] === 'object' &&
          !Array.isArray(target[key])
        ) {
          mergeDeep(target[key], source[key]);
        } else {
          target[key] = source[key];
        }
      }
    });
    return target;
  }

  class SaveSystem {
    constructor() {
      this.data = this.load();
    }

    load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return cloneDefault();
        const parsed = JSON.parse(raw);
        return this._sanitizeData(mergeDeep(cloneDefault(), parsed));
      } catch (err) {
        return cloneDefault();
      }
    }

    _sanitizeData(data) {
      const clamp01 = (v, fallback) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
      const nonNeg = (v, fallback) =>
        typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;

      data.unlockedLevel = data.unlockedLevel === 2 ? 2 : 1;
      data.lastPlayedLevel =
        data.lastPlayedLevel === 2 && data.unlockedLevel >= 2 ? 2 : 1;

      data.settings.musicVolume = clamp01(data.settings.musicVolume, 0.45);
      data.settings.sfxVolume = clamp01(data.settings.sfxVolume, 0.75);
      data.settings.muted = Boolean(data.settings.muted);
      data.settings.showHints = Boolean(data.settings.showHints);

      [1, 2].forEach((id) => {
        const rec = data.levels[id];
        rec.completed = Boolean(rec.completed);
        rec.bestTime =
          typeof rec.bestTime === 'number' && Number.isFinite(rec.bestTime) && rec.bestTime > 0
            ? rec.bestTime
            : null;
        rec.bestAccuracy = Math.max(0, Math.min(100, nonNeg(rec.bestAccuracy, 0)));
        rec.highScore = Math.round(nonNeg(rec.highScore, 0));
        rec.bestBatteryRemaining = Math.max(0, Math.min(200, nonNeg(rec.bestBatteryRemaining, 0)));
      });

      Object.keys(data.achievements).forEach((k) => {
        data.achievements[k] = Boolean(data.achievements[k]);
      });
      return data;
    }

    save() {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        return true;
      } catch (err) {
        return false;
      }
    }

    getSettings() {
      return this.data.settings;
    }

    updateSettings(partial) {
      Object.assign(this.data.settings, partial);
      this.save();
    }

    isLevelUnlocked(levelId) {
      return levelId <= this.data.unlockedLevel;
    }

    hasContinueData() {
      return (
        this.data.levels[1].completed ||
        this.data.unlockedLevel > 1 ||
        this.data.lastPlayedLevel > 1
      );
    }

    setLastPlayedLevel(levelId) {
      this.data.lastPlayedLevel = levelId;
      this.save();
    }

    recordLevelCompletion(levelId, stats) {
      const rec = this.data.levels[levelId];
      if (!rec) return [];

      rec.completed = true;
      if (rec.bestTime === null || stats.time < rec.bestTime) {
        rec.bestTime = stats.time;
      }
      if (stats.accuracy > rec.bestAccuracy) {
        rec.bestAccuracy = stats.accuracy;
      }
      if (stats.score > rec.highScore) {
        rec.highScore = stats.score;
      }
      if (stats.batteryRemaining > rec.bestBatteryRemaining) {
        rec.bestBatteryRemaining = stats.batteryRemaining;
      }

      if (levelId === 1 && this.data.unlockedLevel < 2) {
        this.data.unlockedLevel = 2;
      }
      this.data.lastPlayedLevel = levelId;

      const newlyUnlocked = [];
      const ach = this.data.achievements;

      if (!ach.firstHarmony && levelId >= 1) {
        ach.firstHarmony = true;
        newlyUnlocked.push('First Harmonic Measure');
      }
      if (!ach.perfectPrecision && stats.accuracy >= 90) {
        ach.perfectPrecision = true;
        newlyUnlocked.push('Master Tuner (90%+ Accuracy)');
      }
      if (!ach.energySaver && stats.batteryRemaining >= 130) {
        ach.energySaver = true;
        newlyUnlocked.push('Dual-Cell Conservationist');
      }
      if (!ach.splitLaneMaster && levelId === 2) {
        ach.splitLaneMaster = true;
        newlyUnlocked.push('Split-Lane Symphonist');
      }
      if (!ach.zeroDissonance && stats.missedCount === 0) {
        ach.zeroDissonance = true;
        newlyUnlocked.push('Flawless Resonance');
      }

      this.save();
      return newlyUnlocked;
    }

    getLevelRecord(levelId) {
      return this.data.levels[levelId] || null;
    }

    getAchievements() {
      return this.data.achievements;
    }

    resetAll() {
      this.data = cloneDefault();
      this.save();
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.SaveSystem = SaveSystem;
})(window);
