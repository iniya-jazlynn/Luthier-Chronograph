/**
 * GameScreensController — Manages Intro Briefing, Pause Menu, Level Completion, and Game Over screens.
 */
(function (global) {
  'use strict';

  class GameScreensController {
    constructor(audioSystem, callbacks) {
      this.audio = audioSystem;
      this.callbacks = callbacks || {};

      this.screens = {
        intro: document.getElementById('screen-intro-story'),
        pause: document.getElementById('screen-pause'),
        victory: document.getElementById('screen-victory'),
        failure: document.getElementById('screen-failure')
      };

      this._bindButtons();
    }

    _bindButtons() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', () => {
            this.audio.playUiClick();
            fn();
          });
        }
      };

      bind('btn-intro-begin', () => {
        this.hideAll();
        if (this.callbacks.onBeginPlay) this.callbacks.onBeginPlay();
      });

      // Pause Menu
      bind('btn-pause-resume', () => {
        if (this.callbacks.onResume) this.callbacks.onResume();
      });
      bind('btn-pause-restart', () => {
        if (this.callbacks.onRestart) this.callbacks.onRestart();
      });
      bind('btn-pause-settings', () => {
        this.hideAll();
        if (this.callbacks.onOpenSettings) this.callbacks.onOpenSettings();
      });
      bind('btn-pause-menu', () => {
        if (this.callbacks.onMainMenu) this.callbacks.onMainMenu();
      });

      // Victory Screen
      bind('btn-victory-next', () => {
        if (this.callbacks.onNextLevel) this.callbacks.onNextLevel();
      });
      bind('btn-victory-replay', () => {
        if (this.callbacks.onRestart) this.callbacks.onRestart();
      });
      bind('btn-victory-menu', () => {
        if (this.callbacks.onMainMenu) this.callbacks.onMainMenu();
      });

      // Failure Screen
      bind('btn-failure-retry', () => {
        if (this.callbacks.onRestart) this.callbacks.onRestart();
      });
      bind('btn-failure-restart', () => {
        if (this.callbacks.onRestart) this.callbacks.onRestart();
      });
      bind('btn-failure-menu', () => {
        if (this.callbacks.onMainMenu) this.callbacks.onMainMenu();
      });
    }

    showIntro(levelData) {
      this.hideAll();
      document.getElementById('intro-level-title').textContent = levelData.title;
      document.getElementById('intro-level-subtitle').textContent = levelData.subtitle;
      document.getElementById('intro-level-story').textContent = levelData.storyIntro;
      this.screens.intro.classList.remove('hidden');
      this._focusPrimary(this.screens.intro);
    }

    showPause() {
      this.hideAll();
      this.screens.pause.classList.remove('hidden');
      this._focusPrimary(this.screens.pause);
    }

    showVictory(levelId, report, newlyUnlocked, records) {
      this.hideAll();
      document.getElementById('victory-level-label').textContent =
        levelId === 1 ? 'LEVEL 1 COMPLETE — THE FIRST MEASURE' : 'LEVEL 2 COMPLETE — WORKSHOP SYMPHONY RESTORED!';
      document.getElementById('victory-grade').textContent = report.grade;
      document.getElementById('victory-accuracy').textContent = `${report.accuracy}% (${report.perfectCount} Perfect / ${report.goodCount} Good / ${report.missedCount} Missed)`;
      document.getElementById('victory-relays').textContent = `${report.relaysCompleted} / ${report.totalRelays}`;
      document.getElementById('victory-battery').textContent = `${report.batteryRemaining} / 200`;
      document.getElementById('victory-time').textContent = `${report.time.toFixed(1)}s`;
      const streakEl = document.getElementById('victory-streak');
      if (streakEl) streakEl.textContent = `${report.bestStreak}x`;
      const recordEl = document.getElementById('victory-record-tag');
      if (recordEl) {
        const badges = [];
        if (records && records.isNewHigh) badges.push('NEW HIGH SCORE!');
        if (records && records.isBestTime) badges.push('BEST TIME!');
        recordEl.textContent = badges.length > 0 ? badges.join(' • ') : 'MEASURE COMPLETE';
      }
      document.getElementById('victory-score').textContent = report.score.toLocaleString();

      const achBox = document.getElementById('victory-achievements');
      if (newlyUnlocked && newlyUnlocked.length > 0) {
        achBox.textContent = `Unlocked Achievements: ${newlyUnlocked.join(' • ')}`;
        achBox.classList.remove('hidden');
      } else {
        achBox.classList.add('hidden');
      }

      const nextBtn = document.getElementById('btn-victory-next');
      if (levelId === 1) {
        nextBtn.textContent = 'Next Level: Split-Lane Symphony';
        nextBtn.classList.remove('hidden');
      } else {
        nextBtn.classList.add('hidden');
      }

      this.screens.victory.classList.remove('hidden');
      this._focusPrimary(this.screens.victory);
    }

    showFailure(reason) {
      this.hideAll();
      document.getElementById('failure-reason').textContent =
        reason || 'Harmonic resonance collapsed under dissonant string tension.';
      this.screens.failure.classList.remove('hidden');
      this._focusPrimary(this.screens.failure);
    }

    _focusPrimary(screenEl) {
      if (!screenEl) return;
      const target = screenEl.querySelector('.primary-btn:not(.hidden), button:not(:disabled)');
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    }

    hideAll() {
      Object.keys(this.screens).forEach((k) => {
        if (this.screens[k]) this.screens[k].classList.add('hidden');
      });
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.GameScreensController = GameScreensController;
})(window);
