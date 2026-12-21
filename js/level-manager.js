/**
 * Ball Sort — Level Progression Manager (100 Levels + Endless Mode)
 *
 * Difficulty Progression:
 *  Levels 1–10:   Very Easy
 *  Levels 11–25:  Easy
 *  Levels 26–50:  Medium
 *  Levels 51–75:  Hard
 *  Levels 76–100: Expert
 */

import { generatePuzzle } from './puzzle-generator.js';

export const TOTAL_CLASSIC_LEVELS = 100;

export const DIFFICULTY_TIERS = [
  { id: 'all', label: 'All Levels', range: [1, 100] },
  { id: 'very-easy', label: 'Very Easy', range: [1, 10] },
  { id: 'easy', label: 'Easy', range: [11, 25] },
  { id: 'medium', label: 'Medium', range: [26, 50] },
  { id: 'hard', label: 'Hard', range: [51, 75] },
  { id: 'expert', label: 'Expert', range: [76, 100] },
];

export function getLevelConfig(levelNumber) {
  const level = Math.max(1, Math.min(TOTAL_CLASSIC_LEVELS, Math.floor(levelNumber)));

  let colors;
  let shuffleSteps;
  let difficulty;

  if (level <= 10) {
    difficulty = 'Very Easy';
    if (level === 1) colors = 2;
    else if (level <= 3) colors = 3;
    else if (level <= 7) colors = 4;
    else colors = 5;
    shuffleSteps = 10 + level * 2;
  } else if (level <= 25) {
    difficulty = 'Easy';
    colors = level <= 16 ? 5 : 6;
    shuffleSteps = 26 + (level - 10) * 2;
  } else if (level <= 50) {
    difficulty = 'Medium';
    if (level <= 33) colors = 6;
    else if (level <= 42) colors = 7;
    else colors = 8;
    shuffleSteps = 44 + (level - 25) * 2;
  } else if (level <= 75) {
    difficulty = 'Hard';
    if (level <= 59) colors = 8;
    else if (level <= 67) colors = 9;
    else colors = 10;
    shuffleSteps = 66 + (level - 50) * 2;
  } else {
    difficulty = 'Expert';
    if (level <= 84) colors = 10;
    else if (level <= 92) colors = 11;
    else colors = 12;
    shuffleSteps = 92 + (level - 75) * 3;
  }

  return {
    level,
    colors,
    capacity: 4,
    emptyTubes: 2,
    shuffleSteps,
    difficulty,
    seed: 104729 + level * 7919,
  };
}

export function loadClassicLevel(levelNumber) {
  const cfg = getLevelConfig(levelNumber);
  const puzzle = generatePuzzle({
    colors: cfg.colors,
    capacity: cfg.capacity,
    emptyTubes: cfg.emptyTubes,
    shuffleSteps: cfg.shuffleSteps,
    seed: cfg.seed,
    verifyWithSolver: cfg.colors <= 7,
  });

  return {
    mode: 'classic',
    level: cfg.level,
    difficulty: cfg.difficulty,
    ...puzzle,
  };
}

export function loadEndlessLevel(stageNumber) {
  const stage = Math.max(1, Math.floor(stageNumber));
  const colors = Math.min(12, 4 + Math.floor((stage - 1) / 2));
  const shuffleSteps = Math.min(180, 28 + stage * 5);
  const seed = 799999 + stage * 13331;
  const difficulty = colors <= 5 ? 'Easy' : colors <= 7 ? 'Medium' : colors <= 9 ? 'Hard' : 'Expert';

  const puzzle = generatePuzzle({
    colors,
    capacity: 4,
    emptyTubes: 2,
    shuffleSteps,
    seed,
    verifyWithSolver: colors <= 7,
  });

  return {
    mode: 'endless',
    level: stage,
    difficulty,
    ...puzzle,
  };
}

/**
 * Calculates 1–3 star rating based on player moves vs par and whether extra tube/hints were used.
 */
export function calculateStars(moves, parMoves, { usedExtraTube = false, usedHint = false } = {}) {
  const target = Math.max(4, parMoves || 10);
  if (moves <= Math.ceil(target * 1.25) && !usedExtraTube && !usedHint) return 3;
  if (moves <= Math.ceil(target * 1.65) && !usedExtraTube) return 2;
  return 1;
}

export function calculateScore({ colors, moves, parMoves, elapsedSeconds, stars, mode }) {
  const base = colors * 150;
  const efficiencyBonus = Math.max(0, (Math.ceil(parMoves * 1.6) - moves) * 20);
  const speedBonus = Math.max(0, Math.round(240 - elapsedSeconds * 1.5));
  const starBonus = stars * 100;
  const modeBonus = mode === 'daily' ? 300 : mode === 'endless' ? 100 : 0;
  return Math.max(100, base + efficiencyBonus + speedBonus + starBonus + modeBonus);
}
