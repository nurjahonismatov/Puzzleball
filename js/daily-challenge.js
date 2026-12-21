/**
 * Ball Sort — Daily Challenge Manager
 * Deterministic seeded puzzle per calendar date with local streak persistence.
 */

import { generatePuzzle, hashString } from './puzzle-generator.js';
import { storage } from './storage.js';

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

function getPreviousDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getTodayKey(dt);
}

export function loadDailyChallenge(dateKey = getTodayKey()) {
  const seed = hashString(`ball-sort-daily:${dateKey}`);
  const dayOfWeek = new Date(dateKey + 'T12:00:00').getDay();
  // Gently vary daily challenge complexity across the week (7–10 colors)
  const colors = dayOfWeek === 0 || dayOfWeek === 6 ? 9 : 7 + (dayOfWeek % 3);
  const shuffleSteps = 58 + colors * 6;
  const difficulty = colors >= 9 ? 'Hard' : 'Medium';

  const puzzle = generatePuzzle({
    colors,
    capacity: 4,
    emptyTubes: 2,
    shuffleSteps,
    seed,
    verifyWithSolver: colors <= 7,
  });

  return {
    mode: 'daily',
    level: 1,
    dateKey,
    difficulty,
    ...puzzle,
  };
}

export function isDailyCompleted(dateKey = getTodayKey()) {
  return Boolean(storage.data.daily.completedDates[dateKey]);
}

export function recordDailyCompletion(dateKey, summary) {
  const daily = storage.data.daily;
  const alreadyDone = Boolean(daily.completedDates[dateKey]);

  const prev = daily.completedDates[dateKey];
  daily.completedDates[dateKey] = {
    stars: prev ? Math.max(prev.stars, summary.stars) : summary.stars,
    moves: prev ? Math.min(prev.moves, summary.moves) : summary.moves,
    time: prev ? Math.min(prev.time, summary.elapsedSeconds) : summary.elapsedSeconds,
    score: prev ? Math.max(prev.score, summary.score) : summary.score,
  };

  if (!alreadyDone) {
    const yesterday = getPreviousDateKey(dateKey);
    if (daily.lastCompletedDate === yesterday) {
      daily.currentStreak += 1;
    } else if (daily.lastCompletedDate !== dateKey) {
      daily.currentStreak = 1;
    }
    daily.bestStreak = Math.max(daily.bestStreak, daily.currentStreak);
    daily.lastCompletedDate = dateKey;
    storage.data.stats.dailyWon += 1;
  }

  storage.save();
}

export function getRecentCalendarDays(count = 14) {
  const todayKey = getTodayKey();
  const [y, m, d] = todayKey.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const days = [];

  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    const key = getTodayKey(dt);
    days.push({
      key,
      dayNum: dt.getDate(),
      isToday: key === todayKey,
      completed: Boolean(storage.data.daily.completedDates[key]),
    });
  }
  return days;
}
