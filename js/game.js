/**
 * Ball Sort — Game Controller
 * Connects GameEngine, UIManager, SoundManager, Animations, Input (Tap, Drag & Drop, Keyboard),
 * Storage, Daily Challenges, and Achievements.
 */

import { GameEngine } from './game-engine.js';
import {
  TOTAL_CLASSIC_LEVELS,
  loadClassicLevel,
  loadEndlessLevel,
} from './level-manager.js';
import {
  loadDailyChallenge,
  recordDailyCompletion,
} from './daily-challenge.js';
import { evaluateAchievements } from './achievements.js';
import { soundManager } from './sound-manager.js';
import { storage } from './storage.js';
import { applySettings, getSettings, toggleLightDark, updateSetting } from './settings.js';
import {
  animateBallFlight,
  confetti,
  getSlotCenter,
  triggerShake,
  triggerTubeCompletePulse,
} from './animations.js';
import { createBallElement } from './ball.js';

export class BallSortGame {
  constructor(ui) {
    this.ui = ui;
    this.engine = new GameEngine();
    this.fxLayer = document.getElementById('fx-layer');
    this.boardStage = document.getElementById('board-stage');
    this.isAnimating = false;
    this.timerId = null;
    this.resizeRaf = null;

    // Unified Pointer / Drag state
    this.dragState = null;
    this.suppressNextClick = false;
  }

  init() {
    applySettings(getSettings());
    confetti.attach(document.getElementById('confetti-canvas'));

    this._bindGlobalUnlock();
    this._bindNavigation();
    this._bindGameControls();
    this._bindBoardPointerEvents();
    this._bindKeyboardShortcuts();
    this._bindResize();
    this._bindModals();
    this._bindSettings();

    this.ui.renderMenu();
    this.ui.showScreen('menu');
  }

  _bindGlobalUnlock() {
    const unlock = () => {
      soundManager.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  _bindNavigation() {
    const click = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', () => {
        soundManager.playClick();
        fn();
      });
    };

    click('btn-play', () => this.startClassicLevel(storage.data.currentLevel));
    click('btn-continue', () => this.continueSavedSession());
    click('btn-open-levels', () => this.openLevelsScreen());
    click('btn-open-daily', () => this.openDailyScreen());
    click('btn-open-endless', () => this.startEndlessLevel(storage.data.endlessStage));
    click('btn-open-stats', () => this.openStatsScreen());
    click('btn-open-achievements', () => this.openAchievementsScreen());
    click('btn-open-settings', () => this.openSettingsScreen());
    click('btn-open-themes', () => {
      this.ui.renderSettings({ onThemeChange: (id) => this._handleThemeChange(id) });
      this.ui.openModal('modal-themes');
    });

    click('menu-theme-toggle', () => {
      toggleLightDark();
      this.ui.updateThemeIcon();
    });

    click('btn-daily-play', () => this.startDailyChallenge());

    // Back buttons
    document.querySelectorAll('[data-back="menu"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playClick();
        this.returnToMenu();
      });
    });

    click('btn-game-back', () => {
      this._saveActiveSession();
      this.returnToMenu();
    });

    click('btn-game-pause', () => this.pauseGame());
  }

  _bindGameControls() {
    document.getElementById('btn-undo')?.addEventListener('click', () => this.undoMove());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.restartLevel());
    document.getElementById('btn-hint')?.addEventListener('click', () => this.showHint());
    document.getElementById('btn-add-tube')?.addEventListener('click', () => this.addExtraTube());
  }

  _bindModals() {
    // Pause modal
    document.getElementById('btn-pause-resume')?.addEventListener('click', () => {
      soundManager.playClick();
      this.resumeGame();
    });
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      soundManager.playClick();
      this.ui.closeModal('modal-pause');
      this.restartLevel();
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      soundManager.playClick();
      this.ui.closeModal('modal-pause');
      this.openSettingsScreen();
    });
    document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
      soundManager.playClick();
      this.ui.closeModal('modal-pause');
      this._saveActiveSession();
      this.returnToMenu();
    });

    // Victory modal
    document.getElementById('btn-victory-next')?.addEventListener('click', (e) => {
      soundManager.playClick();
      confetti.stop();
      this.ui.closeModal('modal-victory');
      const action = e.currentTarget.dataset.action;
      if (action === 'menu') {
        this.returnToMenu();
      } else if (action === 'endless') {
        this.startEndlessLevel(storage.data.endlessStage);
      } else if (this.engine.mode === 'endless') {
        this.startEndlessLevel(storage.data.endlessStage);
      } else {
        this.startClassicLevel(Math.min(TOTAL_CLASSIC_LEVELS, this.engine.level + 1));
      }
    });
    document.getElementById('btn-victory-replay')?.addEventListener('click', () => {
      soundManager.playClick();
      confetti.stop();
      this.ui.closeModal('modal-victory');
      this.restartLevel();
    });
    document.getElementById('btn-victory-menu')?.addEventListener('click', () => {
      soundManager.playClick();
      confetti.stop();
      this.ui.closeModal('modal-victory');
      this.returnToMenu();
    });

    // Reset progress confirmation modal
    document.getElementById('btn-open-reset')?.addEventListener('click', () => {
      soundManager.playClick();
      this.ui.openModal('modal-confirm-reset');
    });
    document.getElementById('btn-cancel-reset')?.addEventListener('click', () => {
      soundManager.playClick();
      this.ui.closeModal('modal-confirm-reset');
    });
    document.getElementById('btn-confirm-reset')?.addEventListener('click', () => {
      soundManager.playClick();
      storage.resetProgress();
      this.ui.closeModal('modal-confirm-reset');
      this.ui.renderMenu();
      this.ui.renderStats();
      this.ui.renderAchievements();
      this.ui.showToast('All game progress has been reset.');
    });

    // Close modal buttons
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playClick();
        this.ui.closeModal(btn.dataset.closeModal);
        if (this.ui.currentScreen === 'game' && this.engine.status === 'paused') {
          this.resumeGame();
        }
      });
    });

    // Backdrop click dismissal
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target !== overlay) return;
        if (overlay.id === 'modal-victory') return; // explicit action on victory
        soundManager.playClick();
        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
        if (overlay.id === 'modal-pause') this.resumeGame();
      });
    });
  }

  _bindSettings() {
    document.querySelectorAll('[data-setting-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.settingToggle;
        const nextVal = !getSettings()[key];
        updateSetting(key, nextVal);
        btn.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        soundManager.playClick();

        if (key === 'musicEnabled') {
          soundManager.syncMusicPreference();
        }
        if (key === 'multiBallMove' && this.ui.currentScreen === 'game') {
          this.ui.renderBoard(this.engine, { multiBall: nextVal });
        }
      });
    });
  }

  _handleThemeChange(themeId) {
    updateSetting('theme', themeId);
    this.ui.updateThemeIcon();
    this.ui.renderSettings({ onThemeChange: (id) => this._handleThemeChange(id) });
  }

  /* ======================================================================
     Unified Pointer Input (Tap/Click + Optional Drag-and-Drop)
     ====================================================================== */

  _bindBoardPointerEvents() {
    const grid = document.getElementById('tubes-grid');
    if (!grid) return;

    grid.addEventListener('pointerdown', (e) => {
      if (this.isAnimating || this.engine.status !== 'playing') return;
      if (e.button && e.button !== 0) return;

      const slotEl = e.target && e.target.closest ? e.target.closest('.tube-slot') : null;
      if (!slotEl) return;

      const index = Number(slotEl.dataset.tubeIndex);
      if (!Number.isInteger(index)) return;

      document.body.classList.remove('is-keyboard-nav');

      const tube = this.engine.tubes[index];
      const canDrag =
        getSettings().dragDropEnabled &&
        tube &&
        !tube.isEmpty() &&
        !tube.isCompleted();

      this.dragState = {
        pointerId: e.pointerId,
        fromIndex: index,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        canDrag,
        ghostEl: null,
        hoverIndex: null,
      };
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
      if (!this.dragState.canDrag) return;

      const dx = e.clientX - this.dragState.startX;
      const dy = e.clientY - this.dragState.startY;
      if (!this.dragState.active && Math.hypot(dx, dy) > 10) {
        this._beginDrag(this.dragState, e);
      }

      if (this.dragState.active && this.dragState.ghostEl) {
        const size = this.dragState.ghostSize || 46;
        this.dragState.ghostEl.style.transform = `translate3d(${e.clientX - size / 2}px, ${e.clientY - size / 2}px, 0) scale(1.08)`;
        this._updateDragHover(e.clientX, e.clientY);
      }
    });

    const endPointer = (e, cancelled = false) => {
      if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
      const ds = this.dragState;
      this.dragState = null;

      if (ds.active) {
        this._clearDragHighlights();
        if (ds.ghostEl) ds.ghostEl.remove();

        const targetEl = this._getTubeElementAt(e.clientX, e.clientY);
        const toIndex = targetEl ? Number(targetEl.dataset.tubeIndex) : null;

        // Restore source top ball visibility
        this._setTopBallHidden(ds.fromIndex, false);
        this.suppressNextClick = true;
        window.setTimeout(() => { this.suppressNextClick = false; }, 120);

        if (!cancelled && toIndex !== null && toIndex !== ds.fromIndex) {
          this._attemptMove(ds.fromIndex, toIndex, false);
        } else {
          this.ui.renderBoard(this.engine, { multiBall: getSettings().multiBallMove });
        }
        return;
      }

      // Standard tap/click interaction
      if (!cancelled) {
        this.suppressNextClick = true;
        window.setTimeout(() => { this.suppressNextClick = false; }, 120);
        this._handleTubeTap(ds.fromIndex);
      }
    };

    window.addEventListener('pointerup', (e) => endPointer(e, false));
    window.addEventListener('pointercancel', (e) => endPointer(e, true));

    // Support accessible keyboard activation on focused <button class="tube-slot">
    grid.addEventListener('click', (e) => {
      if (this.suppressNextClick) return;
      const slotEl = e.target && e.target.closest ? e.target.closest('.tube-slot') : null;
      if (!slotEl) return;
      const index = Number(slotEl.dataset.tubeIndex);
      if (Number.isInteger(index)) this._handleTubeTap(index);
    });
  }

  _beginDrag(ds, e) {
    const tube = this.engine.tubes[ds.fromIndex];
    if (!tube || tube.isEmpty()) return;

    ds.active = true;
    const colorId = tube.topColor();
    const styles = window.getComputedStyle(document.documentElement);
    const size = parseFloat(styles.getPropertyValue('--ball-size')) || 46;
    ds.ghostSize = size;

    const ghost = createBallElement(colorId, { lifted: true });
    ghost.classList.add('is-flying');
    ghost.style.width = `${size}px`;
    ghost.style.height = `${size}px`;
    ghost.style.left = '0px';
    ghost.style.top = '0px';
    ghost.style.transform = `translate3d(${e.clientX - size / 2}px, ${e.clientY - size / 2}px, 0) scale(1.08)`;
    this.fxLayer?.appendChild(ghost);
    ds.ghostEl = ghost;

    this.engine.selectedIndex = null;
    this.ui.renderBoard(this.engine, { multiBall: getSettings().multiBallMove });
    this._setTopBallHidden(ds.fromIndex, true);
    soundManager.playSelect();
  }

  _setTopBallHidden(tubeIndex, hidden) {
    const slotEl = document.querySelector(`.tube-slot[data-tube-index="${tubeIndex}"]`);
    if (!slotEl) return;
    const balls = slotEl.querySelectorAll('.ball');
    if (balls.length === 0) return;
    const topBall = balls[balls.length - 1];
    topBall.classList.toggle('is-ghost-hidden', hidden);
  }

  _getTubeElementAt(x, y) {
    const slots = document.querySelectorAll('.tube-slot');
    for (const slot of slots) {
      const rect = slot.getBoundingClientRect();
      if (x >= rect.left - 8 && x <= rect.right + 8 && y >= rect.top - 10 && y <= rect.bottom + 12) {
        return slot;
      }
    }
    return null;
  }

  _updateDragHover(x, y) {
    if (!this.dragState) return;
    this._clearDragHighlights();
    const targetEl = this._getTubeElementAt(x, y);
    if (!targetEl) return;
    const toIndex = Number(targetEl.dataset.tubeIndex);
    if (toIndex === this.dragState.fromIndex) return;

    const check = this.engine.canPerformMove(this.dragState.fromIndex, toIndex, {
      multiBall: getSettings().multiBallMove,
    });
    targetEl.classList.add(check.valid ? 'is-drop-valid' : 'is-drop-invalid');
  }

  _clearDragHighlights() {
    document
      .querySelectorAll('.tube-slot.is-drop-valid, .tube-slot.is-drop-invalid')
      .forEach((el) => el.classList.remove('is-drop-valid', 'is-drop-invalid'));
  }

  /* ======================================================================
     Keyboard Controls (U: Undo, R: Restart, H: Hint, Esc: Pause/Back, 1-9)
     ====================================================================== */

  _bindKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (this.ui.hasOpenModal()) {
          const isPauseOpen = document.getElementById('modal-pause')?.classList.contains('is-open');
          this.ui.closeAllModals();
          if (isPauseOpen) this.resumeGame();
          return;
        }
        if (this.ui.currentScreen === 'game') {
          this.pauseGame();
        } else if (this.ui.currentScreen !== 'menu') {
          this.returnToMenu();
        }
        return;
      }

      if (this.ui.currentScreen !== 'game' || this.ui.hasOpenModal()) return;

      if (key === 'u') {
        e.preventDefault();
        this.undoMove();
      } else if (key === 'r') {
        e.preventDefault();
        this.restartLevel();
      } else if (key === 'h') {
        e.preventDefault();
        this.showHint();
      } else if (/^[1-9]$/.test(key)) {
        const idx = Number(key) - 1;
        if (idx < this.engine.tubes.length) {
          document.body.classList.add('is-keyboard-nav');
          this._handleTubeTap(idx);
        }
      } else if (key === 'arrowright' || key === 'arrowleft') {
        document.body.classList.add('is-keyboard-nav');
        const slots = Array.from(document.querySelectorAll('.tube-slot'));
        if (slots.length === 0) return;
        const cur = slots.indexOf(document.activeElement);
        const dir = key === 'arrowright' ? 1 : -1;
        const next = cur === -1 ? 0 : (cur + dir + slots.length) % slots.length;
        slots[next].focus();
        e.preventDefault();
      }
    });
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      if (this.ui.currentScreen !== 'game') return;
      if (this.resizeRaf !== null) cancelAnimationFrame(this.resizeRaf);
      this.resizeRaf = requestAnimationFrame(() => {
        this.ui.computeBoardLayout(this.engine.tubes.length, this.engine.capacity);
        this.resizeRaf = null;
      });
    });
  }

  /* ======================================================================
     Screen Transitions & Mode Starters
     ====================================================================== */

  _stopTimer() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  _startTimer() {
    this._stopTimer();
    this.timerId = window.setInterval(() => {
      if (this.engine.status !== 'playing') return;
      this.engine.elapsedSeconds += 1;
      const timeEl = document.getElementById('hud-time');
      if (timeEl) {
        const s = this.engine.elapsedSeconds;
        timeEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      }
    }, 1000);
  }

  returnToMenu() {
    this._stopTimer();
    confetti.stop();
    this.ui.closeAllModals();
    this.ui.renderMenu();
    this.ui.showScreen('menu');
  }

  openLevelsScreen() {
    this.ui.renderLevels((lvl) => {
      soundManager.playClick();
      this.startClassicLevel(lvl);
    });
    this.ui.showScreen('levels');
  }

  openDailyScreen() {
    this.ui.renderDaily();
    this.ui.showScreen('daily');
  }

  openStatsScreen() {
    this.ui.renderStats();
    this.ui.showScreen('stats');
  }

  openAchievementsScreen() {
    this.ui.renderAchievements();
    this.ui.showScreen('achievements');
  }

  openSettingsScreen() {
    this.ui.renderSettings({ onThemeChange: (id) => this._handleThemeChange(id) });
    this.ui.showScreen('settings');
  }

  _enterGame() {
    this.isAnimating = false;
    this.ui.closeAllModals();
    this.ui.showScreen('game');
    this.ui.renderBoard(this.engine, { multiBall: getSettings().multiBallMove });
    this._startTimer();
    window.requestAnimationFrame(() => {
      this.ui.computeBoardLayout(this.engine.tubes.length, this.engine.capacity);
    });
  }

  startClassicLevel(levelNum) {
    const safeLvl = Math.max(1, Math.min(TOTAL_CLASSIC_LEVELS, Math.floor(levelNum)));
    storage.data.currentLevel = safeLvl;
    storage.data.stats.gamesStarted += 1;
    storage.save();

    const levelData = loadClassicLevel(safeLvl);
    this.engine.loadLevel(levelData);
    this._saveActiveSession();
    this._enterGame();
  }

  startEndlessLevel(stage) {
    storage.data.stats.gamesStarted += 1;
    storage.save();

    const levelData = loadEndlessLevel(stage);
    this.engine.loadLevel(levelData);
    this._saveActiveSession();
    this._enterGame();
  }

  startDailyChallenge() {
    storage.data.stats.gamesStarted += 1;
    storage.save();

    const levelData = loadDailyChallenge();
    this.engine.loadLevel(levelData);
    this._saveActiveSession();
    this._enterGame();
  }

  continueSavedSession() {
    const snap = storage.data.activeSession;
    if (!snap || !this.engine.restoreSnapshot(snap)) {
      this.startClassicLevel(storage.data.currentLevel);
      return;
    }
    this._enterGame();
  }

  _saveActiveSession() {
    const snap = this.engine.serializeSnapshot();
    storage.data.activeSession = snap;
    storage.save();
  }

  pauseGame() {
    if (this.engine.status !== 'playing') return;
    this.engine.status = 'paused';
    this._saveActiveSession();
    this.ui.openModal('modal-pause');
  }

  resumeGame() {
    if (this.engine.status === 'paused') {
      this.engine.status = 'playing';
    }
    this.ui.closeModal('modal-pause');
  }

  /* ======================================================================
     Gameplay Actions
     ====================================================================== */

  _handleTubeTap(index) {
    if (this.isAnimating || this.engine.status !== 'playing') return;
    const multiBall = getSettings().multiBallMove;

    if (this.engine.selectedIndex === null) {
      const res = this.engine.selectTube(index);
      if (res.action === 'select') {
        soundManager.playSelect();
        this.ui.renderBoard(this.engine, { multiBall });
      } else {
        const el = document.querySelector(`.tube-slot[data-tube-index="${index}"]`);
        triggerShake(el);
        soundManager.playInvalid();
      }
      return;
    }

    if (this.engine.selectedIndex === index) {
      this.engine.deselect();
      soundManager.playDeselect();
      this.ui.renderBoard(this.engine, { multiBall });
      return;
    }

    const fromIndex = this.engine.selectedIndex;
    const check = this.engine.canPerformMove(fromIndex, index, { multiBall });
    if (check.valid) {
      this._attemptMove(fromIndex, index, true);
    } else {
      // Friendly UX: if player taps another non-empty tube, switch selection only if target is empty?
      // Wait — shake invalid feedback first, unless target tube is non-empty and top doesn't match:
      // switching selection to a non-empty tube makes mobile Ball Sort feel super snappy!
      const targetTube = this.engine.tubes[index];
      if (targetTube && targetTube.isFull() && check.reason === 'target-full') {
        const el = document.querySelector(`.tube-slot[data-tube-index="${index}"]`);
        triggerShake(el);
        soundManager.playInvalid();
        this.ui.announce(`Tube ${index + 1} is full.`);
      } else if (check.reason === 'color-mismatch') {
        const el = document.querySelector(`.tube-slot[data-tube-index="${index}"]`);
        triggerShake(el);
        soundManager.playInvalid();
        this.ui.announce('Colors must match to move.');
        // Switch selection cleanly to the tapped tube? Keep selected for clarity on mismatch.
      } else {
        const el = document.querySelector(`.tube-slot[data-tube-index="${index}"]`);
        triggerShake(el);
        soundManager.playInvalid();
      }
    }
  }

  async _attemptMove(fromIdx, toIdx, fromWasLifted) {
    if (this.isAnimating) return;
    const multiBall = getSettings().multiBallMove;

    const fromEl = document.querySelector(`.tube-slot[data-tube-index="${fromIdx}"]`);
    const toEl = document.querySelector(`.tube-slot[data-tube-index="${toIdx}"]`);

    // Capture top ball DOM refs before mutating engine state
    const sourceBalls = fromEl ? Array.from(fromEl.querySelectorAll('.ball')) : [];

    const result = this.engine.performMove(fromIdx, toIdx, { multiBall });
    if (!result.valid) {
      triggerShake(toEl);
      soundManager.playInvalid();
      return;
    }

    this.isAnimating = true;
    const flights = [];

    for (let i = 0; i < result.count; i++) {
      const fromSlot = result.fromSlots[i];
      const toSlot = result.toSlots[i];
      const movingDom = sourceBalls[fromSlot];
      if (movingDom) movingDom.classList.add('is-ghost-hidden');

      flights.push(
        animateBallFlight({
          fxLayer: this.fxLayer,
          fromTubeEl: fromEl,
          toTubeEl: toEl,
          fromSlot,
          toSlot,
          colorId: result.color,
          delay: i * 55,
          wasLifted: fromWasLifted && i === 0,
          onStart: () => {
            if (i > 0 && sourceBalls[fromSlot]) {
              sourceBalls[fromSlot].classList.add('is-ghost-hidden');
            }
          },
          onLand: () => {
            soundManager.playMove(i);
          },
        })
      );
    }

    // Track move stat
    storage.data.stats.totalMoves += 1;

    try {
      await Promise.all(flights);
    } finally {
      this.isAnimating = false;
    }

    this.ui.renderBoard(this.engine, { multiBall });

    // Subtle landing bounce on newly landed balls
    const updatedToEl = document.querySelector(`.tube-slot[data-tube-index="${toIdx}"]`);
    if (updatedToEl) {
      const landedBalls = Array.from(updatedToEl.querySelectorAll('.ball'));
      for (let i = 0; i < result.count; i++) {
        const b = landedBalls[landedBalls.length - 1 - i];
        if (b) {
          b.classList.add('is-landing');
        }
      }
      if (result.justCompleted) {
        triggerTubeCompletePulse(updatedToEl);
        soundManager.playTubeComplete();
        this.ui.announce(`Tube ${toIdx + 1} completed!`);
      }
    }

    if (result.won) {
      this._handleVictory();
    } else {
      this._saveActiveSession();
      if (result.noProductiveMoves) {
        this.ui.showToast('No direct moves left — try Undo or + Tube.', 'warning', 3200);
      }
    }
  }

  undoMove() {
    if (this.isAnimating || this.engine.status !== 'playing') return;
    const undone = this.engine.undo();
    if (!undone) return;
    storage.data.stats.undosUsed += 1;
    soundManager.playUndo();
    this.ui.renderBoard(this.engine, { multiBall: getSettings().multiBallMove });
    this._saveActiveSession();
    this.ui.announce('Move undone.');
  }

  restartLevel() {
    if (this.isAnimating) return;
    this.engine.restart();
    soundManager.playClick();
    this.ui.renderBoard(this.engine, { multiBall: getSettings().multiBallMove });
    this._saveActiveSession();
    this.ui.announce('Level restarted.');
  }

  showHint() {
    if (this.isAnimating || this.engine.status !== 'playing') return;
    const multiBall = getSettings().multiBallMove;
    const hint = this.engine.requestHint({ multiBall });
    if (!hint) {
      soundManager.playInvalid();
      this.ui.showToast('Try Undo or add an extra tube to continue.', 'warning', 2800);
      return;
    }
    storage.data.stats.hintsUsed += 1;
    storage.save();
    soundManager.playHint();
    this.ui.renderBoard(this.engine, { multiBall });
    this.ui.announce(`Hint: move from tube ${hint.from + 1} to tube ${hint.to + 1}`);
  }

  addExtraTube() {
    if (this.isAnimating || this.engine.status !== 'playing') return;
    const newIndex = this.engine.addExtraTube();
    if (newIndex === false) {
      this.ui.showToast('Maximum extra tubes added for this level.');
      return;
    }
    storage.data.stats.extraTubesUsed += 1;
    storage.save();
    soundManager.playExtraTube();
    this.ui.renderBoard(this.engine, { multiBall: getSettings().multiBallMove });
    const newEl = document.querySelector(`.tube-slot[data-tube-index="${newIndex}"]`);
    if (newEl) newEl.classList.add('is-entering');
    this._saveActiveSession();
    this.ui.showToast('Extra glass tube added.', 'success');
    this._checkAchievements();
  }

  _handleVictory() {
    this._stopTimer();
    const summary = this.engine.getVictorySummary();
    const data = storage.data;

    // Clear saved in-progress session since level is won
    data.activeSession = null;

    // Update global stats
    data.stats.gamesWon += 1;
    data.stats.totalTimeSeconds += summary.elapsedSeconds;
    data.stats.totalScore += summary.score;
    data.stats.currentStreak += 1;
    data.stats.bestStreak = Math.max(data.stats.bestStreak, data.stats.currentStreak);
    if (summary.stars === 3) data.stats.perfectWins += 1;
    if (
      data.stats.fastestWinSeconds === null ||
      summary.elapsedSeconds < data.stats.fastestWinSeconds
    ) {
      data.stats.fastestWinSeconds = summary.elapsedSeconds;
    }

    if (summary.mode === 'classic') {
      const prev = data.completedLevels[summary.level];
      data.completedLevels[summary.level] = {
        stars: prev ? Math.max(prev.stars, summary.stars) : summary.stars,
        bestMoves: prev ? Math.min(prev.bestMoves, summary.moves) : summary.moves,
        bestTime: prev ? Math.min(prev.bestTime, summary.elapsedSeconds) : summary.elapsedSeconds,
        bestScore: prev ? Math.max(prev.bestScore, summary.score) : summary.score,
      };
      if (summary.level < TOTAL_CLASSIC_LEVELS) {
        data.highestUnlockedLevel = Math.max(data.highestUnlockedLevel, summary.level + 1);
        data.currentLevel = summary.level + 1;
      }
    } else if (summary.mode === 'endless') {
      data.stats.endlessWon += 1;
      data.endlessStage = summary.level + 1;
      data.stats.endlessBestStage = Math.max(data.stats.endlessBestStage, data.endlessStage);
    } else if (summary.mode === 'daily' && this.engine.dateKey) {
      recordDailyCompletion(this.engine.dateKey, summary);
    }

    storage.save();
    this._checkAchievements();

    soundManager.playVictory();
    confetti.burst();

    const hasNextLevel =
      summary.mode === 'endless' ||
      (summary.mode === 'classic' && summary.level < TOTAL_CLASSIC_LEVELS);

    window.setTimeout(() => {
      this.ui.renderVictoryModal(summary, { hasNextLevel });
    }, 340);
  }

  _checkAchievements() {
    const unlocked = evaluateAchievements();
    unlocked.forEach((ach, i) => {
      window.setTimeout(() => {
        this.ui.showToast(`Achievement unlocked: ${ach.title}`, 'success', 3400);
      }, i * 650);
    });
  }
}
