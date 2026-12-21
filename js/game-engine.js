/**
 * Ball Sort — Pure Game Engine
 * Manages tubes, selection, moves, undo stack, restart, extra tubes, hints,
 * completion detection, timer state, and serialization for Continue.
 */

import { Tube } from './tube.js';
import { canMove, findBestHint, getProgressRatio, isSolvedState, hasProductiveMove } from './move-validator.js';
import { calculateScore, calculateStars } from './level-manager.js';

export const MAX_EXTRA_TUBES = 2;

export class GameEngine {
  constructor() {
    this.mode = 'classic';
    this.level = 1;
    this.difficulty = 'Very Easy';
    this.dateKey = null;
    this.capacity = 4;
    this.parMoves = 10;
    this.colors = 2;

    this.initialTubes = [];
    this.tubes = [];
    this.history = [];

    this.selectedIndex = null;
    this.moves = 0;
    this.hintsUsed = 0;
    this.undosUsed = 0;
    this.extraTubesAdded = 0;
    this.completedTubeSet = new Set();

    this.elapsedSeconds = 0;
    this.status = 'idle'; // 'idle' | 'playing' | 'paused' | 'won'
    this.activeHint = null;
  }

  loadLevel(levelData) {
    this.mode = levelData.mode || 'classic';
    this.level = levelData.level || 1;
    this.difficulty = levelData.difficulty || 'Easy';
    this.dateKey = levelData.dateKey || null;
    this.capacity = levelData.capacity || 4;
    this.parMoves = levelData.parMoves || 12;
    this.colors = levelData.colors || 4;

    this.initialTubes = levelData.tubes.map((arr) => [...arr]);
    this.tubes = levelData.tubes.map((arr) => new Tube(arr, this.capacity));
    this.history = [];
    this.selectedIndex = null;
    this.moves = 0;
    this.hintsUsed = 0;
    this.undosUsed = 0;
    this.extraTubesAdded = 0;
    this.elapsedSeconds = 0;
    this.status = 'playing';
    this.activeHint = null;
    this._syncCompletedSet();
  }

  restoreSnapshot(snap) {
    if (!snap || !Array.isArray(snap.tubes) || snap.tubes.length < 3) return false;
    this.mode = snap.mode || 'classic';
    this.level = Number(snap.level) || 1;
    this.difficulty = snap.difficulty || 'Easy';
    this.dateKey = snap.dateKey || null;
    this.capacity = Number(snap.capacity) || 4;
    this.parMoves = Number(snap.parMoves) || 12;
    this.colors = Number(snap.colors) || 4;
    this.initialTubes = Array.isArray(snap.initialTubes)
      ? snap.initialTubes.map((arr) => [...arr])
      : snap.tubes.map((arr) => [...arr]);
    this.tubes = snap.tubes.map((arr) => new Tube(arr, this.capacity));
    this.history = Array.isArray(snap.history) ? snap.history.map((h) => ({ ...h })) : [];
    this.selectedIndex = null;
    this.moves = Number(snap.moves) || 0;
    this.hintsUsed = Number(snap.hintsUsed) || 0;
    this.undosUsed = Number(snap.undosUsed) || 0;
    this.extraTubesAdded = Number(snap.extraTubesAdded) || 0;
    this.elapsedSeconds = Number(snap.elapsedSeconds) || 0;
    this.status = 'playing';
    this.activeHint = null;
    this._syncCompletedSet();
    return !this.isWon();
  }

  serializeSnapshot() {
    if (this.status !== 'playing' && this.status !== 'paused') return null;
    return {
      mode: this.mode,
      level: this.level,
      difficulty: this.difficulty,
      dateKey: this.dateKey,
      capacity: this.capacity,
      parMoves: this.parMoves,
      colors: this.colors,
      initialTubes: this.initialTubes.map((arr) => [...arr]),
      tubes: this.tubes.map((t) => t.toArray()),
      history: this.history.slice(-120).map((h) => ({ ...h })),
      moves: this.moves,
      hintsUsed: this.hintsUsed,
      undosUsed: this.undosUsed,
      extraTubesAdded: this.extraTubesAdded,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
    };
  }

  _syncCompletedSet() {
    this.completedTubeSet = new Set();
    this.tubes.forEach((t, i) => {
      if (t.isCompleted()) this.completedTubeSet.add(i);
    });
  }

  getLiftCount(index, multiBall = true) {
    if (index === null || !this.tubes[index]) return 0;
    const t = this.tubes[index];
    if (t.isEmpty()) return 0;
    return multiBall ? t.topRunCount() : 1;
  }

  selectTube(index) {
    if (this.status !== 'playing') return { action: 'ignored' };
    const tube = this.tubes[index];
    if (!tube || tube.isEmpty()) {
      return { action: 'invalid', index, reason: 'empty' };
    }
    if (this.selectedIndex === index) {
      this.selectedIndex = null;
      return { action: 'deselect', index };
    }
    this.selectedIndex = index;
    return { action: 'select', index };
  }

  deselect() {
    const prev = this.selectedIndex;
    this.selectedIndex = null;
    return prev;
  }

  canPerformMove(fromIdx, toIdx, { multiBall = true } = {}) {
    return canMove(this.tubes, fromIdx, toIdx, { multiBall });
  }

  performMove(fromIdx, toIdx, { multiBall = true } = {}) {
    if (this.status !== 'playing') return { valid: false, reason: 'not-playing' };
    const check = canMove(this.tubes, fromIdx, toIdx, { multiBall });
    if (!check.valid) return check;

    const fromTube = this.tubes[fromIdx];
    const toTube = this.tubes[toIdx];
    const fromSlots = [];
    const toSlots = [];

    for (let i = 0; i < check.count; i++) {
      fromSlots.push(fromTube.length - 1 - i);
      toSlots.push(toTube.length + i);
    }

    const movedBalls = [];
    for (let i = 0; i < check.count; i++) {
      movedBalls.push(fromTube.balls.pop());
    }
    for (let i = 0; i < check.count; i++) {
      toTube.balls.push(movedBalls[i]);
    }

    this.history.push({
      from: fromIdx,
      to: toIdx,
      count: check.count,
      color: check.color,
    });
    this.moves++;
    this.selectedIndex = null;
    this.activeHint = null;

    const justCompleted = toTube.isCompleted() && !this.completedTubeSet.has(toIdx);
    this._syncCompletedSet();

    const won = this.isWon();
    if (won) {
      this.status = 'won';
    }

    return {
      valid: true,
      from: fromIdx,
      to: toIdx,
      count: check.count,
      color: check.color,
      fromSlots,
      toSlots,
      justCompleted,
      won,
      noProductiveMoves: !won && !hasProductiveMove(this.tubes, { multiBall }),
    };
  }

  undo() {
    if (this.status !== 'playing' || this.history.length === 0) return null;
    const last = this.history.pop();
    const fromTube = this.tubes[last.from];
    const toTube = this.tubes[last.to];
    for (let i = 0; i < last.count; i++) {
      fromTube.balls.push(toTube.balls.pop());
    }
    this.moves = Math.max(0, this.moves - 1);
    this.undosUsed++;
    this.selectedIndex = null;
    this.activeHint = null;
    this._syncCompletedSet();
    return last;
  }

  restart() {
    this.tubes = this.initialTubes.map((arr) => new Tube(arr, this.capacity));
    this.history = [];
    this.selectedIndex = null;
    this.moves = 0;
    this.hintsUsed = 0;
    this.undosUsed = 0;
    this.extraTubesAdded = 0;
    this.elapsedSeconds = 0;
    this.status = 'playing';
    this.activeHint = null;
    this._syncCompletedSet();
  }

  canAddExtraTube() {
    return this.status === 'playing' && this.extraTubesAdded < MAX_EXTRA_TUBES;
  }

  addExtraTube() {
    if (!this.canAddExtraTube()) return false;
    this.tubes.push(new Tube([], this.capacity));
    this.extraTubesAdded++;
    this.activeHint = null;
    return this.tubes.length - 1;
  }

  requestHint({ multiBall = true } = {}) {
    if (this.status !== 'playing') return null;
    const hint = findBestHint(this.tubes, { multiBall });
    if (hint) {
      this.hintsUsed++;
      this.activeHint = hint;
    }
    return hint;
  }

  isWon() {
    return isSolvedState(
      this.tubes.map((t) => t.balls),
      this.capacity
    );
  }

  getProgress() {
    return getProgressRatio(this.tubes, this.capacity);
  }

  getCompletedTubeCount() {
    let n = 0;
    for (const t of this.tubes) if (t.isCompleted()) n++;
    return n;
  }

  getVictorySummary() {
    const stars = calculateStars(this.moves, this.parMoves, {
      usedExtraTube: this.extraTubesAdded > 0,
      usedHint: this.hintsUsed > 0,
    });
    const score = calculateScore({
      colors: this.colors,
      moves: this.moves,
      parMoves: this.parMoves,
      elapsedSeconds: this.elapsedSeconds,
      stars,
      mode: this.mode,
    });
    return {
      mode: this.mode,
      level: this.level,
      difficulty: this.difficulty,
      moves: this.moves,
      parMoves: this.parMoves,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      stars,
      score,
      hintsUsed: this.hintsUsed,
      undosUsed: this.undosUsed,
      extraTubesAdded: this.extraTubesAdded,
    };
  }
}
