/**
 * MainMenuController — Manages Main Menu, Level Selection, Instructions, Settings, and Credits screens.
 */
(function (global) {
  'use strict';

  class MainMenuController {
    constructor(saveSystem, audioSystem, callbacks) {
      this.save = saveSystem;
      this.audio = audioSystem;
      this.callbacks = callbacks || {};
      this.returnTarget = 'main'; // 'main' | 'pause'

      this.screens = {
        main: document.getElementById('screen-main-menu'),
        levels: document.getElementById('screen-level-select'),
        instructions: document.getElementById('screen-instructions'),
        settings: document.getElementById('screen-settings'),
        credits: document.getElementById('screen-credits')
      };

      this._bindButtons();
      this.refresh();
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

      bind('btn-play-game', () => {
        if (this.callbacks.onStartLevel) this.callbacks.onStartLevel(1);
      });
      bind('btn-continue', () => {
        const lvl = this.save.data.unlockedLevel >= 2 ? this.save.data.lastPlayedLevel : 1;
        if (this.callbacks.onStartLevel) this.callbacks.onStartLevel(lvl);
      });
      bind('btn-level-select', () => this.showScreen('levels'));
      bind('btn-instructions', () => this.showScreen('instructions'));
      bind('btn-settings', () => {
        this.returnTarget = 'main';
        this.showScreen('settings');
      });
      bind('btn-credits', () => this.showScreen('credits'));

      bind('btn-levels-back', () => this.showScreen('main'));
      bind('btn-instructions-back', () => this.showScreen('main'));
      bind('btn-credits-back', () => this.showScreen('main'));
      bind('btn-settings-back', () => {
        if (this.returnTarget === 'pause' && this.callbacks.onReturnToPause) {
          this.hideAll();
          this.callbacks.onReturnToPause();
        } else {
          this.showScreen('main');
        }
      });

      bind('btn-start-level-1', () => {
        if (this.callbacks.onStartLevel) this.callbacks.onStartLevel(1);
      });
      bind('btn-start-level-2', () => {
        if (this.save.isLevelUnlocked(2) && this.callbacks.onStartLevel) {
          this.callbacks.onStartLevel(2);
        }
      });

      // Settings Controls
      const musicSlider = document.getElementById('setting-music-vol');
      const sfxSlider = document.getElementById('setting-sfx-vol');
      const muteToggle = document.getElementById('setting-mute');
      const hintsToggle = document.getElementById('setting-hints');
      const resetBtn = document.getElementById('btn-reset-save');

      if (musicSlider) {
        musicSlider.addEventListener('input', (e) => {
          const v = Number(e.target.value) / 100;
          this.audio.setMusicVolume(v);
          document.getElementById('setting-music-val').textContent = `${e.target.value}%`;
        });
      }
      if (sfxSlider) {
        sfxSlider.addEventListener('input', (e) => {
          const v = Number(e.target.value) / 100;
          this.audio.setSfxVolume(v);
          document.getElementById('setting-sfx-val').textContent = `${e.target.value}%`;
        });
      }
      if (muteToggle) {
        muteToggle.addEventListener('change', (e) => {
          this.audio.setMuted(e.target.checked);
          if (this.callbacks.onMuteChanged) this.callbacks.onMuteChanged(e.target.checked);
        });
      }
      if (hintsToggle) {
        hintsToggle.addEventListener('change', (e) => {
          this.save.updateSettings({ showHints: e.target.checked });
        });
      }
      if (resetBtn) {
        this._resetArmed = false;
        this._resetTimer = null;
        resetBtn.addEventListener('click', () => {
          if (!this._resetArmed) {
            this._resetArmed = true;
            resetBtn.textContent = 'Click Again to Confirm Reset';
            resetBtn.classList.add('is-confirming');
            this.audio.playUiClick();
            this._resetTimer = global.setTimeout(() => {
              this._disarmResetButton(resetBtn);
            }, 3000);
            return;
          }
          this._disarmResetButton(resetBtn);
          this.save.resetAll();
          this.audio.setMusicVolume(this.save.getSettings().musicVolume);
          this.audio.setSfxVolume(this.save.getSettings().sfxVolume);
          this.audio.setMuted(this.save.getSettings().muted);
          this.refresh();
          this.audio.playUiClick();
        });
      }
    }

    _disarmResetButton(resetBtn) {
      this._resetArmed = false;
      if (this._resetTimer) {
        global.clearTimeout(this._resetTimer);
        this._resetTimer = null;
      }
      if (resetBtn) {
        resetBtn.textContent = 'Reset Saved Progress';
        resetBtn.classList.remove('is-confirming');
      }
    }

    openSettingsFromPause() {
      this.returnTarget = 'pause';
      this.refresh();
      this.showScreen('settings');
    }

    isSettingsOpen() {
      return !!(this.screens.settings && !this.screens.settings.classList.contains('hidden'));
    }

    handleEscape() {
      if (this.isSettingsOpen()) {
        if (this.returnTarget === 'pause' && this.callbacks.onReturnToPause) {
          this.hideAll();
          this.callbacks.onReturnToPause();
        } else {
          this.showScreen('main');
        }
        return true;
      }
      const subScreens = ['levels', 'instructions', 'credits'];
      for (let i = 0; i < subScreens.length; i++) {
        const scr = this.screens[subScreens[i]];
        if (scr && !scr.classList.contains('hidden')) {
          this.showScreen('main');
          return true;
        }
      }
      return false;
    }

    refresh() {
      const btnContinue = document.getElementById('btn-continue');
      if (btnContinue) {
        const hasData = this.save.hasContinueData();
        btnContinue.disabled = !hasData;
        btnContinue.textContent = hasData
          ? `Continue (Level ${this.save.data.unlockedLevel >= 2 ? this.save.data.lastPlayedLevel : 1})`
          : 'Continue (No Saved Progress)';
      }

      // Level cards stats
      const l1 = this.save.getLevelRecord(1);
      const l2 = this.save.getLevelRecord(2);
      const l2Unlocked = this.save.isLevelUnlocked(2);

      const l1Stats = document.getElementById('l1-card-stats');
      if (l1Stats && l1) {
        l1Stats.textContent = l1.completed
          ? `Best: ${l1.bestTime.toFixed(1)}s • ${l1.bestAccuracy}% Acc • Score ${l1.highScore}`
          : 'Not yet completed';
      }

      const l2Btn = document.getElementById('btn-start-level-2');
      const l2Stats = document.getElementById('l2-card-stats');
      const l2Card = document.getElementById('level-2-card');
      if (l2Btn && l2Stats && l2Card) {
        l2Btn.disabled = !l2Unlocked;
        l2Card.classList.toggle('is-locked', !l2Unlocked);
        l2Btn.textContent = l2Unlocked ? 'Play Level 2' : 'Locked (Complete Level 1)';
        l2Stats.textContent = !l2Unlocked
          ? 'Synchronize Level 1 to unlock'
          : l2.completed
          ? `Best: ${l2.bestTime.toFixed(1)}s • ${l2.bestAccuracy}% Acc • Score ${l2.highScore}`
          : 'Unlocked — Ready to play';
      }

      // Sync Settings Controls
      const settings = this.save.getSettings();
      const musicSlider = document.getElementById('setting-music-vol');
      const sfxSlider = document.getElementById('setting-sfx-vol');
      const muteToggle = document.getElementById('setting-mute');
      const hintsToggle = document.getElementById('setting-hints');
      if (musicSlider) {
        musicSlider.value = Math.round(settings.musicVolume * 100);
        document.getElementById('setting-music-val').textContent = `${musicSlider.value}%`;
      }
      if (sfxSlider) {
        sfxSlider.value = Math.round(settings.sfxVolume * 100);
        document.getElementById('setting-sfx-val').textContent = `${sfxSlider.value}%`;
      }
      if (muteToggle) muteToggle.checked = settings.muted;
      if (hintsToggle) hintsToggle.checked = settings.showHints;

      // Achievements badges
      const ach = this.save.getAchievements();
      const achList = document.getElementById('achievements-summary');
      if (achList) {
        const items = [
          { key: 'firstHarmony', label: 'First Harmonic Measure' },
          { key: 'perfectPrecision', label: 'Master Tuner (90%+ Acc)' },
          { key: 'energySaver', label: 'Dual-Cell Conservationist' },
          { key: 'splitLaneMaster', label: 'Split-Lane Symphonist' },
          { key: 'zeroDissonance', label: 'Flawless Resonance' }
        ];
        achList.innerHTML = items
          .map(
            (it) =>
              `<span class="ach-pill ${ach[it.key] ? 'unlocked' : ''}">${
                ach[it.key] ? '★ ' : '○ '
              }${it.label}</span>`
          )
          .join('');
      }
    }

    showScreen(name) {
      this.refresh();
      Object.keys(this.screens).forEach((k) => {
        if (this.screens[k]) {
          this.screens[k].classList.toggle('hidden', k !== name);
        }
      });
      const activeScreen = this.screens[name];
      if (activeScreen) {
        const focusTarget = activeScreen.querySelector('button:not(:disabled), input');
        if (focusTarget && typeof focusTarget.focus === 'function') {
          focusTarget.focus();
        }
      }
    }

    hideAll() {
      Object.keys(this.screens).forEach((k) => {
        if (this.screens[k]) this.screens[k].classList.add('hidden');
      });
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.MainMenuController = MainMenuController;
})(window);
