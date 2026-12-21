/**
 * Ball Sort — UI Renderer & Adaptive Board Layout Manager
 * Strictly separates DOM rendering from puzzle engine rules.
 */

import { storage } from './storage.js';
import { THEMES, getSettings } from './settings.js';
import { DIFFICULTY_TIERS, TOTAL_CLASSIC_LEVELS } from './level-manager.js';
import { getAchievementSummary } from './achievements.js';
import {
  formatReadableDate,
  getRecentCalendarDays,
  getTodayKey,
  isDailyCompleted,
} from './daily-challenge.js';
import { createTubeSlotElement } from './tube.js';

const ICONS = {
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  crown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg>`,
  target: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
  zap: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  infinity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  starSolid: `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  lock: `<svg class="level-lock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
};

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export class UIManager {
  constructor() {
    this.currentScreen = 'menu';
    this.activeTier = 'all';
    this.liveRegion = document.getElementById('live-region');
    this.toastStack = document.getElementById('toast-stack');
  }

  announce(message) {
    if (!this.liveRegion) return;
    this.liveRegion.textContent = '';
    window.requestAnimationFrame(() => {
      if (this.liveRegion) this.liveRegion.textContent = message;
    });
  }

  showToast(message, variant = 'default', duration = 2600) {
    if (!this.toastStack) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    if (variant !== 'default') toast.classList.add(`toast--${variant}`);
    toast.textContent = message;
    this.toastStack.appendChild(toast);

    // Keep max 3 stacked toasts
    while (this.toastStack.children.length > 3) {
      this.toastStack.firstChild.remove();
    }

    window.requestAnimationFrame(() => toast.classList.add('is-visible'));
    window.setTimeout(() => {
      toast.classList.remove('is-visible');
      window.setTimeout(() => toast.remove(), 260);
    }, duration);
  }

  showScreen(screenId) {
    this.currentScreen = screenId;
    const screens = document.querySelectorAll('.screen');
    screens.forEach((el) => {
      const active = el.dataset.screen === screenId;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
  }

  openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    const focusTarget = el.querySelector('button');
    if (focusTarget) window.setTimeout(() => focusTarget.focus({ preventScroll: true }), 60);
  }

  closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  }

  closeAllModals() {
    document.querySelectorAll('.modal-overlay.is-open').forEach((el) => {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    });
  }

  hasOpenModal() {
    return Boolean(document.querySelector('.modal-overlay.is-open'));
  }

  updateThemeIcon() {
    const btn = document.getElementById('menu-theme-toggle');
    if (!btn) return;
    const current = getSettings().theme;
    const isLight = current === 'wood' || current === 'light';
    btn.innerHTML = isLight ? ICONS.moon : ICONS.sun;
    btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to bright wood theme');
  }

  updateInstallButtons(state) {
    const btns = document.querySelectorAll('[data-pwa-install]');
    btns.forEach((btn) => {
      if (state === 'promptable') {
        btn.classList.remove('hidden');
        btn.querySelector('span').textContent = 'Install App';
      } else if (state === 'ios') {
        btn.classList.remove('hidden');
        btn.querySelector('span').textContent = 'Install on iOS';
      } else {
        btn.classList.add('hidden');
      }
    });
  }

  renderMenu() {
    const data = storage.data;
    const continueBtn = document.getElementById('btn-continue');
    const continueMeta = document.getElementById('continue-meta');
    const menuProgress = document.getElementById('menu-progress-text');
    const dailySub = document.getElementById('menu-daily-sub');
    const endlessSub = document.getElementById('menu-endless-sub');
    const achSub = document.getElementById('menu-ach-sub');
    const playLabel = document.getElementById('btn-play-label');

    const completed = storage.getCompletedLevelCount();
    const totalStars = storage.getTotalStars();
    if (menuProgress) {
      menuProgress.textContent = `${completed} / ${TOTAL_CLASSIC_LEVELS} completed · ${totalStars} stars`;
    }

    if (playLabel) {
      playLabel.textContent = completed === 0 ? 'Play' : `Play Level ${data.currentLevel}`;
    }

    if (continueBtn && continueMeta) {
      if (data.activeSession && Array.isArray(data.activeSession.tubes)) {
        const s = data.activeSession;
        const label =
          s.mode === 'daily'
            ? 'Daily Challenge'
            : s.mode === 'endless'
            ? `Endless ${s.level}`
            : `Level ${s.level}`;
        continueMeta.textContent = `${label} · ${s.moves || 0} moves`;
        continueBtn.classList.remove('hidden');
      } else {
        continueBtn.classList.add('hidden');
      }
    }

    if (dailySub) {
      dailySub.textContent = isDailyCompleted()
        ? `Done · ${data.daily.currentStreak}d streak`
        : data.daily.currentStreak > 0
        ? `${data.daily.currentStreak}d streak active`
        : "Today's puzzle";
    }

    if (endlessSub) {
      endlessSub.textContent = `Stage ${data.endlessStage}`;
    }

    if (achSub) {
      const ach = getAchievementSummary();
      achSub.textContent = `${ach.count} / ${ach.total} unlocked`;
    }

    this.updateThemeIcon();
  }

  renderLevels(onSelectLevel) {
    const tabsContainer = document.getElementById('tier-tabs');
    const grid = document.getElementById('levels-grid');
    const summary = document.getElementById('levels-summary');
    if (!tabsContainer || !grid || !summary) return;

    tabsContainer.innerHTML = '';
    DIFFICULTY_TIERS.forEach((tier) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'tier-tab';
      tab.setAttribute('role', 'tab');
      const active = tier.id === this.activeTier;
      if (active) tab.classList.add('is-active');
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.textContent = tier.label;
      tab.addEventListener('click', () => {
        this.activeTier = tier.id;
        this.renderLevels(onSelectLevel);
      });
      tabsContainer.appendChild(tab);
    });

    const tierObj = DIFFICULTY_TIERS.find((t) => t.id === this.activeTier) || DIFFICULTY_TIERS[0];
    const [start, end] = tierObj.range;
    const completedLevels = storage.data.completedLevels;
    const highest = storage.data.highestUnlockedLevel;
    const current = storage.data.currentLevel;

    let tierDone = 0;
    let tierStars = 0;
    for (let i = start; i <= end; i++) {
      if (completedLevels[i]) {
        tierDone++;
        tierStars += completedLevels[i].stars || 0;
      }
    }
    const maxStars = (end - start + 1) * 3;
    summary.innerHTML = `<span>${tierDone} of ${end - start + 1} completed</span><span class="tabular">${tierStars} / ${maxStars} stars</span>`;

    const frag = document.createDocumentFragment();
    for (let lvl = start; lvl <= end; lvl++) {
      const done = completedLevels[lvl];
      const unlocked = lvl <= highest || Boolean(done);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      if (done) card.classList.add('is-completed');
      if (lvl === current && unlocked) card.classList.add('is-current');
      if (!unlocked) {
        card.classList.add('is-locked');
        card.disabled = true;
      }
      card.setAttribute(
        'aria-label',
        unlocked
          ? `Level ${lvl}${done ? `, completed with ${done.stars} stars` : ''}`
          : `Level ${lvl}, locked`
      );

      const numEl = document.createElement('span');
      numEl.className = 'level-num tabular';
      numEl.textContent = String(lvl);
      card.appendChild(numEl);

      if (unlocked) {
        const starsRow = document.createElement('div');
        starsRow.className = 'level-stars';
        const filled = done ? done.stars : 0;
        for (let s = 1; s <= 3; s++) {
          const star = document.createElement('span');
          star.className = 'level-star' + (s <= filled ? ' is-filled' : '');
          star.innerHTML = ICONS.starSolid;
          // Ensure svg adopts sizing/fill cleanly
          const svg = star.firstElementChild;
          if (svg) {
            svg.classList.add('level-star');
            if (s <= filled) svg.classList.add('is-filled');
            starsRow.appendChild(svg);
          }
        }
        card.appendChild(starsRow);
        card.addEventListener('click', () => onSelectLevel(lvl));
      } else {
        card.insertAdjacentHTML('beforeend', ICONS.lock);
      }

      frag.appendChild(card);
    }

    grid.innerHTML = '';
    grid.appendChild(frag);
  }

  renderDaily() {
    const todayKey = getTodayKey();
    const completed = isDailyCompleted(todayKey);
    const entry = storage.data.daily.completedDates[todayKey];
    const daily = storage.data.daily;

    const dateEl = document.getElementById('daily-date');
    const titleEl = document.getElementById('daily-title');
    const streakEl = document.getElementById('daily-streak');
    const bestEl = document.getElementById('daily-best-streak');
    const totalEl = document.getElementById('daily-total');
    const statusText = document.getElementById('daily-status-text');
    const playBtn = document.getElementById('btn-daily-play');
    const cal = document.getElementById('daily-calendar');

    if (dateEl) dateEl.textContent = formatReadableDate(todayKey);
    if (titleEl) titleEl.textContent = completed ? 'Challenge Complete' : "Today's Puzzle";
    if (streakEl) streakEl.textContent = String(daily.currentStreak);
    if (bestEl) bestEl.textContent = String(daily.bestStreak);
    if (totalEl) totalEl.textContent = String(storage.data.stats.dailyWon);
    if (statusText) {
      statusText.textContent = completed && entry
        ? `Best today: ${entry.moves} moves · ${formatTime(entry.time)} · ${entry.stars} stars`
        : 'A unique puzzle generated for today. Complete it to build your streak.';
    }
    if (playBtn) {
      playBtn.textContent = completed ? 'Replay Challenge' : 'Start Challenge';
    }

    if (cal) {
      const days = getRecentCalendarDays(14);
      cal.innerHTML = '';
      days.forEach((d) => {
        const cell = document.createElement('div');
        cell.className = 'cal-cell tabular';
        if (d.isToday) cell.classList.add('is-today');
        if (d.completed) cell.classList.add('is-done');
        cell.textContent = String(d.dayNum);
        cell.setAttribute(
          'aria-label',
          `${d.key}${d.isToday ? ' (today)' : ''}${d.completed ? ', completed' : ''}`
        );
        cal.appendChild(cell);
      });
    }
  }

  renderStats() {
    const stats = storage.data.stats;
    const grid = document.getElementById('stats-grid');
    if (!grid) return;

    const totalCompleted = storage.getCompletedLevelCount();
    const totalStars = storage.getTotalStars();
    const fastest = stats.fastestWinSeconds !== null ? formatTime(stats.fastestWinSeconds) : '—';
    const avgMoves = stats.gamesWon > 0 ? Math.round(stats.totalMoves / stats.gamesWon) : 0;

    const items = [
      { value: `${totalCompleted}/${TOTAL_CLASSIC_LEVELS}`, label: 'Classic Levels' },
      { value: `${totalStars}`, label: 'Stars Earned' },
      { value: `${stats.gamesWon}`, label: 'Total Wins' },
      { value: `${stats.bestStreak}`, label: 'Best Win Streak' },
      { value: fastest, label: 'Fastest Win' },
      { value: `${avgMoves}`, label: 'Avg Moves / Win' },
      { value: `${stats.totalScore.toLocaleString()}`, label: 'Lifetime Score' },
      { value: `${stats.endlessWon}`, label: 'Endless Cleared' },
    ];

    grid.innerHTML = items
      .map(
        (item) => `
      <div class="stat-card">
        <span class="stat-value tabular">${item.value}</span>
        <span class="stat-label">${item.label}</span>
      </div>`
      )
      .join('');
  }

  renderAchievements() {
    const summary = getAchievementSummary();
    const countEl = document.getElementById('ach-count');
    const barEl = document.getElementById('ach-progress-fill');
    const listEl = document.getElementById('achievements-list');
    if (!listEl) return;

    if (countEl) countEl.textContent = `${summary.count} / ${summary.total}`;
    if (barEl) barEl.style.width = `${Math.round((summary.count / summary.total) * 100)}%`;

    listEl.innerHTML = summary.items
      .map(
        (ach) => `
      <div class="ach-item ${ach.unlocked ? 'is-unlocked' : ''}">
        <div class="ach-icon-box">${ICONS[ach.icon] || ICONS.trophy}</div>
        <div class="ach-info">
          <div class="ach-title">${ach.title}</div>
          <div class="ach-desc">${ach.desc}</div>
        </div>
        <span class="ach-status">${ach.unlocked ? 'Unlocked' : 'Locked'}</span>
      </div>`
      )
      .join('');
  }

  renderSettings(handlers) {
    const settings = getSettings();
    const toggles = document.querySelectorAll('[data-setting-toggle]');
    toggles.forEach((btn) => {
      const key = btn.dataset.settingToggle;
      btn.setAttribute('aria-checked', settings[key] ? 'true' : 'false');
    });

    const themeContainers = document.querySelectorAll('[data-theme-grid]');
    themeContainers.forEach((container) => {
      container.innerHTML = '';
      THEMES.forEach((theme) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'theme-card' + (settings.theme === theme.id ? ' is-active' : '');
        card.setAttribute('aria-pressed', settings.theme === theme.id ? 'true' : 'false');
        card.innerHTML = `
          <span class="theme-swatch theme-swatch--${theme.id}" aria-hidden="true"></span>
          <span class="theme-name">${theme.name}</span>
        `;
        card.addEventListener('click', () => {
          handlers.onThemeChange(theme.id);
        });
        container.appendChild(card);
      });
    });
  }

  /**
   * Computes optimal tube width, ball size, row split, and gap dynamically
   * so any tube count (4 to 14) fits gracefully on every phone, tablet, and desktop.
   */
  computeBoardLayout(tubeCount, capacity = 4) {
    const stage = document.getElementById('board-stage');
    const stageRect = stage ? stage.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight - 180 };
    const availW = Math.max(280, stageRect.width - 28);
    const availH = Math.max(220, stageRect.height - 28);

    const isLandscape = window.innerWidth > window.innerHeight;
    let rows;
    if (tubeCount <= 5) {
      rows = 1;
    } else if (tubeCount <= 7 && (availW >= 540 || isLandscape)) {
      rows = 1;
    } else if (tubeCount <= 9 && availW >= 780) {
      rows = 1;
    } else {
      rows = 2;
    }

    const perRow = Math.ceil(tubeCount / rows);
    const gapX = perRow >= 7 ? 12 : availW < 420 ? 12 : 18;
    const gapY = rows === 2 ? Math.max(12, Math.min(26, availH * 0.04)) : 0;

    // Max width per tube based on horizontal space
    const maxTubeWByWidth = Math.floor((availW - gapX * (perRow - 1)) / perRow);

    // Max height per tube slot (includes lift headroom above tube = ~1.18 * ballSize)
    const perRowHeightBudget = (availH - gapY * (rows - 1)) / rows;
    // slotHeight = tubeH + ballSize + 24 ≈ tubeW * 4.45
    const maxTubeWByHeight = Math.floor(perRowHeightBudget / 4.55);

    const maxCap = window.innerWidth >= 1024 ? 68 : 62;
    const tubeW = Math.max(40, Math.min(maxCap, maxTubeWByWidth, maxTubeWByHeight));
    const ballSize = Math.floor(tubeW * 0.76);
    const ballGap = Math.max(3, Math.floor(tubeW * 0.08));
    const bottomPad = Math.floor((tubeW - ballSize) / 2 + 2);
    const tubeH = capacity * ballSize + (capacity - 1) * ballGap + bottomPad + Math.floor(ballSize * 0.36);

    const root = document.documentElement;
    root.style.setProperty('--tube-w', `${tubeW}px`);
    root.style.setProperty('--tube-h', `${tubeH}px`);
    root.style.setProperty('--ball-size', `${ballSize}px`);
    root.style.setProperty('--ball-gap', `${ballGap}px`);
    root.style.setProperty('--tube-gap-x', `${gapX}px`);
    root.style.setProperty('--tube-gap-y', `${gapY}px`);

    return { rows, perRow };
  }

  renderBoard(engine, { multiBall = true } = {}) {
    const grid = document.getElementById('tubes-grid');
    if (!grid) return;

    const total = engine.tubes.length;
    const { rows, perRow } = this.computeBoardLayout(total, engine.capacity);

    const topCount = rows === 2 ? Math.ceil(total / 2) : total;
    const rowArrays = rows === 2 ? [engine.tubes.slice(0, topCount), engine.tubes.slice(topCount)] : [engine.tubes];

    grid.innerHTML = '';
    let globalIndex = 0;

    rowArrays.forEach((rowTubes) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'tubes-row';
      rowTubes.forEach((tube) => {
        const isSelected = engine.selectedIndex === globalIndex;
        const liftCount = isSelected ? engine.getLiftCount(globalIndex, multiBall) : 0;
        const slotEl = createTubeSlotElement(tube, globalIndex, total, {
          selected: isSelected,
          liftCount,
        });

        // Apply active hint indicator
        if (engine.activeHint) {
          const hintTag = slotEl.querySelector('.tube-hint-tag');
          if (engine.activeHint.from === globalIndex) {
            slotEl.classList.add('is-hint-from');
            if (hintTag) hintTag.textContent = 'Move';
          } else if (engine.activeHint.to === globalIndex) {
            slotEl.classList.add('is-hint-to');
            if (hintTag) hintTag.textContent = 'Here';
          }
        }

        rowEl.appendChild(slotEl);
        globalIndex++;
      });
      grid.appendChild(rowEl);
    });

    // Keep row count symmetry clean
    if (perRow === 0) grid.innerHTML = '';
    this.updateGameHUD(engine);
  }

  updateGameHUD(engine) {
    const titleEl = document.getElementById('game-level-heading');
    const modeEl = document.getElementById('game-mode-meta');
    const movesEl = document.getElementById('hud-moves');
    const timeEl = document.getElementById('hud-time');
    const sortedEl = document.getElementById('hud-sorted');
    const progressEl = document.getElementById('game-progress-fill');
    const undoBtn = document.getElementById('btn-undo');
    const undoCount = document.getElementById('undo-count');
    const extraBtn = document.getElementById('btn-add-tube');
    const extraCount = document.getElementById('extra-tube-count');
    const hintBanner = document.getElementById('hint-banner');

    if (titleEl) {
      if (engine.mode === 'daily') titleEl.textContent = 'Daily Challenge';
      else if (engine.mode === 'endless') titleEl.textContent = `Endless ${engine.level}`;
      else titleEl.textContent = `Level ${engine.level}`;
    }

    if (modeEl) modeEl.textContent = `· ${engine.difficulty}`;
    if (movesEl) movesEl.textContent = `${engine.moves} moves`;
    if (timeEl) timeEl.textContent = formatTime(engine.elapsedSeconds);
    if (sortedEl) sortedEl.textContent = `${engine.getCompletedTubeCount()}/${engine.colors} sorted`;
    if (progressEl) progressEl.style.width = `${Math.round(engine.getProgress() * 100)}%`;

    if (undoBtn) undoBtn.disabled = engine.history.length === 0;
    if (undoCount) undoCount.textContent = engine.history.length > 0 ? String(engine.history.length) : '';

    const remainingExtra = 2 - engine.extraTubesAdded;
    if (extraBtn) extraBtn.disabled = remainingExtra <= 0;
    if (extraCount) extraCount.textContent = remainingExtra > 0 ? `+${remainingExtra}` : '';

    if (hintBanner) {
      if (engine.activeHint) {
        hintBanner.textContent = `Move from Tube ${engine.activeHint.from + 1} to Tube ${engine.activeHint.to + 1}`;
        hintBanner.classList.remove('hidden');
      } else {
        hintBanner.classList.add('hidden');
      }
    }
  }

  renderVictoryModal(summary, { hasNextLevel = true } = {}) {
    const titleEl = document.getElementById('victory-title');
    const subEl = document.getElementById('victory-subtitle');
    const movesEl = document.getElementById('victory-moves');
    const timeEl = document.getElementById('victory-time');
    const scoreEl = document.getElementById('victory-score');
    const starsContainer = document.getElementById('victory-stars');
    const nextBtn = document.getElementById('btn-victory-next');

    if (titleEl) {
      titleEl.textContent =
        summary.mode === 'daily'
          ? 'Daily Complete!'
          : summary.mode === 'classic' && summary.level >= TOTAL_CLASSIC_LEVELS
          ? 'All Levels Mastered!'
          : `Level ${summary.level} Complete!`;
    }
    if (subEl) {
      subEl.textContent =
        summary.stars === 3
          ? 'Clean, efficient sorting.'
          : summary.stars === 2
          ? 'Well sorted!'
          : 'Puzzle solved.';
    }
    if (movesEl) movesEl.textContent = `${summary.moves} / ${summary.parMoves}`;
    if (timeEl) timeEl.textContent = formatTime(summary.elapsedSeconds);
    if (scoreEl) scoreEl.textContent = `+${summary.score}`;

    if (starsContainer) {
      starsContainer.innerHTML = '';
      for (let i = 1; i <= 3; i++) {
        const wrap = document.createElement('span');
        wrap.innerHTML = ICONS.starSolid;
        const svg = wrap.firstElementChild;
        svg.classList.add('victory-star');
        if (i <= summary.stars) {
          svg.classList.add('is-earned', 'is-popping');
        }
        starsContainer.appendChild(svg);
      }
    }

    if (nextBtn) {
      if (summary.mode === 'daily') {
        nextBtn.textContent = 'Back to Menu';
        nextBtn.dataset.action = 'menu';
      } else if (hasNextLevel) {
        nextBtn.textContent = summary.mode === 'endless' ? 'Next Puzzle' : 'Next Level';
        nextBtn.dataset.action = 'next';
      } else {
        nextBtn.textContent = 'Play Endless';
        nextBtn.dataset.action = 'endless';
      }
    }

    this.openModal('modal-victory');
  }
}
