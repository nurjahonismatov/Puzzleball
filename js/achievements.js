/**
 * Ball Sort — Achievements System (14 Tracked Milestones)
 */

import { storage } from './storage.js';

export const ACHIEVEMENTS = [
  {
    id: 'first_win',
    title: 'First Sort',
    desc: 'Complete your first Ball Sort puzzle.',
    icon: 'trophy',
    check: (s) => s.stats.gamesWon >= 1,
  },
  {
    id: 'levels_5',
    title: 'Getting Started',
    desc: 'Complete 5 classic levels.',
    icon: 'layers',
    check: (s) => Object.keys(s.completedLevels).length >= 5,
  },
  {
    id: 'levels_10',
    title: 'Rising Star',
    desc: 'Complete 10 classic levels.',
    icon: 'star',
    check: (s) => Object.keys(s.completedLevels).length >= 10,
  },
  {
    id: 'levels_25',
    title: 'Quarter Century',
    desc: 'Complete 25 classic levels.',
    icon: 'award',
    check: (s) => Object.keys(s.completedLevels).length >= 25,
  },
  {
    id: 'levels_50',
    title: 'Halfway Hero',
    desc: 'Complete 50 classic levels.',
    icon: 'shield',
    check: (s) => Object.keys(s.completedLevels).length >= 50,
  },
  {
    id: 'levels_100',
    title: 'Grandmaster',
    desc: 'Master all 100 classic levels.',
    icon: 'crown',
    check: (s) => Object.keys(s.completedLevels).length >= 100,
  },
  {
    id: 'perfectionist',
    title: 'Perfectionist',
    desc: 'Earn a 3-star rating on any level.',
    icon: 'spark',
    check: (s) => s.stats.perfectWins >= 1,
  },
  {
    id: 'ten_perfect',
    title: 'Precision Sorter',
    desc: 'Earn 3 stars on 10 different wins.',
    icon: 'target',
    check: (s) => s.stats.perfectWins >= 10,
  },
  {
    id: 'speed_runner',
    title: 'Quick Hands',
    desc: 'Finish a puzzle in under 30 seconds.',
    icon: 'zap',
    check: (s) => s.stats.fastestWinSeconds !== null && s.stats.fastestWinSeconds < 30,
  },
  {
    id: 'streak_5',
    title: 'Hot Streak',
    desc: 'Win 5 puzzles in a row.',
    icon: 'flame',
    check: (s) => s.stats.bestStreak >= 5,
  },
  {
    id: 'daily_first',
    title: 'Daily Victor',
    desc: 'Complete a Daily Challenge.',
    icon: 'calendar',
    check: (s) => s.stats.dailyWon >= 1,
  },
  {
    id: 'daily_streak_3',
    title: 'Dedicated',
    desc: 'Reach a 3-day Daily Challenge streak.',
    icon: 'clock',
    check: (s) => s.daily.bestStreak >= 3,
  },
  {
    id: 'endless_5',
    title: 'Endless Explorer',
    desc: 'Clear 5 Endless Mode puzzles.',
    icon: 'infinity',
    check: (s) => s.stats.endlessWon >= 5,
  },
  {
    id: 'extra_tube',
    title: 'Room to Breathe',
    desc: 'Add an extra glass tube during a game.',
    icon: 'plus',
    check: (s) => s.stats.extraTubesUsed >= 1,
  },
];

export function evaluateAchievements() {
  const data = storage.data;
  const newlyUnlocked = [];
  const now = Date.now();

  for (const ach of ACHIEVEMENTS) {
    if (data.achievements[ach.id]) continue;
    if (ach.check(data)) {
      data.achievements[ach.id] = now;
      newlyUnlocked.push(ach);
    }
  }

  if (newlyUnlocked.length > 0) {
    storage.save();
  }
  return newlyUnlocked;
}

export function getAchievementSummary() {
  const unlocked = storage.data.achievements;
  const items = ACHIEVEMENTS.map((ach) => ({
    ...ach,
    unlocked: Boolean(unlocked[ach.id]),
    unlockedAt: unlocked[ach.id] || null,
  }));
  const count = items.filter((a) => a.unlocked).length;
  return { items, count, total: ACHIEVEMENTS.length };
}
