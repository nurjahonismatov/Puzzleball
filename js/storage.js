/**
 * Ball Sort — LocalStorage Persistence & Corruption-Safe Recovery
 */

const STORAGE_KEY = 'ball_sort_save_v1';

export const DEFAULT_SETTINGS = {
  theme: 'wood',
  soundEnabled: true,
  musicEnabled: false,
  hapticsEnabled: true,
  colorBlindMode: false,
  reducedMotion: false,
  multiBallMove: true,
  dragDropEnabled: true,
};

export const DEFAULT_STATS = {
  gamesStarted: 0,
  gamesWon: 0,
  totalMoves: 0,
  totalTimeSeconds: 0,
  fastestWinSeconds: null,
  currentStreak: 0,
  bestStreak: 0,
  hintsUsed: 0,
  undosUsed: 0,
  extraTubesUsed: 0,
  totalScore: 0,
  perfectWins: 0,
  endlessWon: 0,
  endlessBestStage: 1,
  dailyWon: 0,
};

export function createDefaultSave() {
  return {
    version: 2,
    woodThemeApplied: true,
    currentLevel: 1,
    highestUnlockedLevel: 1,
    endlessStage: 1,
    completedLevels: {}, // { [levelNum]: { stars, bestMoves, bestTime, bestScore } }
    achievements: {},    // { [id]: timestamp }
    daily: {
      completedDates: {}, // { 'YYYY-MM-DD': { stars, moves, time, score } }
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
    },
    stats: { ...DEFAULT_STATS },
    settings: { ...DEFAULT_SETTINGS },
    activeSession: null, // serialized GameEngine snapshot for Continue
  };
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function sanitizeSave(raw) {
  const base = createDefaultSave();
  if (!isPlainObject(raw)) return base;

  const num = (v, fallback, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min ? v : fallback;

  base.currentLevel = Math.min(100, Math.max(1, Math.floor(num(raw.currentLevel, 1, 1))));
  base.highestUnlockedLevel = Math.min(100, Math.max(1, Math.floor(num(raw.highestUnlockedLevel, 1, 1))));
  base.endlessStage = Math.max(1, Math.floor(num(raw.endlessStage, 1, 1)));

  if (isPlainObject(raw.completedLevels)) {
    for (const [k, v] of Object.entries(raw.completedLevels)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 1 && idx <= 100 && isPlainObject(v)) {
        base.completedLevels[idx] = {
          stars: Math.min(3, Math.max(1, Math.floor(num(v.stars, 1, 1)))),
          bestMoves: Math.floor(num(v.bestMoves, 0, 0)),
          bestTime: Math.floor(num(v.bestTime, 0, 0)),
          bestScore: Math.floor(num(v.bestScore, 0, 0)),
        };
      }
    }
  }

  if (isPlainObject(raw.achievements)) {
    for (const [id, ts] of Object.entries(raw.achievements)) {
      if (typeof id === 'string' && typeof ts === 'number' && Number.isFinite(ts)) {
        base.achievements[id] = ts;
      }
    }
  }

  if (isPlainObject(raw.daily)) {
    if (isPlainObject(raw.daily.completedDates)) {
      for (const [dKey, entry] of Object.entries(raw.daily.completedDates)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dKey) && isPlainObject(entry)) {
          base.daily.completedDates[dKey] = {
            stars: Math.min(3, Math.max(1, Math.floor(num(entry.stars, 1, 1)))),
            moves: Math.floor(num(entry.moves, 0, 0)),
            time: Math.floor(num(entry.time, 0, 0)),
            score: Math.floor(num(entry.score, 0, 0)),
          };
        }
      }
    }
    base.daily.currentStreak = Math.floor(num(raw.daily.currentStreak, 0, 0));
    base.daily.bestStreak = Math.floor(num(raw.daily.bestStreak, 0, 0));
    base.daily.lastCompletedDate =
      typeof raw.daily.lastCompletedDate === 'string' ? raw.daily.lastCompletedDate : null;
  }

  if (isPlainObject(raw.stats)) {
    for (const key of Object.keys(DEFAULT_STATS)) {
      if (key === 'fastestWinSeconds') {
        const v = raw.stats[key];
        base.stats[key] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
      } else {
        base.stats[key] = Math.floor(num(raw.stats[key], DEFAULT_STATS[key], 0));
      }
    }
  }

  if (isPlainObject(raw.settings)) {
    const validThemes = new Set(['wood', 'dark', 'light', 'aurora', 'twilight', 'high-contrast']);
    base.settings.theme = validThemes.has(raw.settings.theme) ? raw.settings.theme : 'wood';
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (key === 'theme') continue;
      base.settings[key] =
        typeof raw.settings[key] === 'boolean' ? raw.settings[key] : DEFAULT_SETTINGS[key];
    }
  }

  // One-time upgrade so returning players immediately enjoy the bright sunlit wood background
  if (!raw.woodThemeApplied) {
    base.settings.theme = 'wood';
    base.woodThemeApplied = true;
  }

  if (isPlainObject(raw.activeSession) && Array.isArray(raw.activeSession.tubes)) {
    base.activeSession = raw.activeSession;
  }

  return base;
}

class StorageManager {
  constructor() {
    this.available = this._checkAvailability();
    this.data = this.load();
  }

  _checkAvailability() {
    try {
      const test = '__ball_sort_test__';
      window.localStorage.setItem(test, '1');
      window.localStorage.removeItem(test);
      return true;
    } catch {
      return false;
    }
  }

  load() {
    if (!this.available) return createDefaultSave();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      return sanitizeSave(parsed);
    } catch {
      return createDefaultSave();
    }
  }

  save() {
    if (!this.available) return false;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      return true;
    } catch {
      return false;
    }
  }

  resetProgress() {
    const keepSettings = { ...this.data.settings };
    this.data = createDefaultSave();
    this.data.settings = keepSettings;
    this.save();
    return this.data;
  }

  getTotalStars() {
    return Object.values(this.data.completedLevels).reduce((sum, l) => sum + (l.stars || 0), 0);
  }

  getCompletedLevelCount() {
    return Object.keys(this.data.completedLevels).length;
  }
}

export const storage = new StorageManager();
