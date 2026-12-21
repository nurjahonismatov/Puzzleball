/**
 * Ball Sort — Move Validation, State Hashing & Real Puzzle Solver
 * Powers legal move checks, guaranteed solvability verification, and smart hints.
 */

export function canMove(tubes, fromIdx, toIdx, { multiBall = true } = {}) {
  if (fromIdx === toIdx) return { valid: false, reason: 'same-tube', count: 0 };
  const from = tubes[fromIdx];
  const to = tubes[toIdx];
  if (!from || !to) return { valid: false, reason: 'out-of-range', count: 0 };
  if (from.length === 0) return { valid: false, reason: 'source-empty', count: 0 };
  if (to.length >= to.capacity) return { valid: false, reason: 'target-full', count: 0 };

  const movingColor = from.topColor();
  if (to.length > 0 && to.topColor() !== movingColor) {
    return { valid: false, reason: 'color-mismatch', count: 0 };
  }

  const maxTake = multiBall ? from.topRunCount() : 1;
  const count = Math.min(maxTake, to.availableSpace());
  if (count <= 0) return { valid: false, reason: 'no-space', count: 0 };

  return { valid: true, reason: 'ok', count, color: movingColor };
}

export function isSolvedState(rawTubes, capacity = 4) {
  for (let i = 0; i < rawTubes.length; i++) {
    const t = rawTubes[i];
    if (t.length === 0) continue;
    if (t.length !== capacity) return false;
    const c = t[0];
    for (let j = 1; j < t.length; j++) {
      if (t[j] !== c) return false;
    }
  }
  return true;
}

export function getProgressRatio(tubes, capacity = 4) {
  let totalColors = 0;
  let completedTubes = 0;
  let matchingPairs = 0;
  let totalPairs = 0;

  const seen = new Set();
  for (const t of tubes) {
    if (t.isCompleted()) completedTubes++;
    for (let i = 0; i < t.balls.length; i++) {
      seen.add(t.balls[i]);
      if (i > 0) {
        totalPairs++;
        if (t.balls[i] === t.balls[i - 1]) matchingPairs++;
      }
    }
  }
  totalColors = seen.size;
  if (totalColors === 0) return 1;

  // Blend completed tubes (dominant) + matching vertical adjacency for smooth progress feel
  const tubeScore = completedTubes / totalColors;
  const pairTarget = totalColors * Math.max(1, capacity - 1);
  const pairScore = Math.min(1, matchingPairs / pairTarget);
  return tubeScore === 1 ? 1 : Math.min(0.99, tubeScore * 0.58 + pairScore * 0.42);
}

/**
 * Canonical order-independent hash of tube contents so transposed tube states collapse.
 */
function canonicalHash(rawTubes) {
  const parts = new Array(rawTubes.length);
  for (let i = 0; i < rawTubes.length; i++) {
    const t = rawTubes[i];
    parts[i] = t.length === 0 ? '' : t.join(',');
  }
  parts.sort();
  return parts.join('|');
}

function topRunLen(arr) {
  if (arr.length === 0) return 0;
  const top = arr[arr.length - 1];
  let n = 1;
  for (let i = arr.length - 2; i >= 0 && arr[i] === top; i--) n++;
  return n;
}

function isUniformArr(arr) {
  if (arr.length <= 1) return true;
  const c = arr[0];
  for (let i = 1; i < arr.length; i++) if (arr[i] !== c) return false;
  return true;
}

/**
 * Heuristic score (lower is closer to solved) for fast guided A* / best-first search.
 */
function heuristic(rawTubes, capacity) {
  let score = 0;
  for (let i = 0; i < rawTubes.length; i++) {
    const t = rawTubes[i];
    if (t.length === 0) {
      score -= 1.2;
      continue;
    }
    let breaks = 0;
    for (let j = 1; j < t.length; j++) {
      if (t[j] !== t[j - 1]) breaks++;
    }
    score += breaks * 2.4;
    if (breaks === 0 && t.length === capacity) {
      score -= 4.0; // Completed tube bonus
    } else if (breaks === 0) {
      score -= 0.4 * t.length;
    }
  }
  return score;
}

function generateSmartMoves(rawTubes, capacity) {
  const moves = [];
  let usedEmptyTarget = false;

  for (let i = 0; i < rawTubes.length; i++) {
    const src = rawTubes[i];
    if (src.length === 0) continue;
    const srcUniform = isUniformArr(src);
    if (srcUniform && src.length === capacity) continue; // Never unpack solved tube

    const color = src[src.length - 1];
    const run = topRunLen(src);

    for (let j = 0; j < rawTubes.length; j++) {
      if (i === j) continue;
      const dst = rawTubes[j];
      if (dst.length >= capacity) continue;

      if (dst.length === 0) {
        // Pointless to move a uniform tube into an empty tube
        if (srcUniform) continue;
        // Only explore one canonical empty target per source tube
        if (usedEmptyTarget && j > 0) {
          // Check if an earlier tube is also empty
          let hasEarlierEmpty = false;
          for (let k = 0; k < j; k++) {
            if (rawTubes[k].length === 0) { hasEarlierEmpty = true; break; }
          }
          if (hasEarlierEmpty) continue;
        }
        moves.push({ from: i, to: j, count: Math.min(run, capacity), priority: 2 });
        usedEmptyTarget = true;
        continue;
      }

      if (dst[dst.length - 1] !== color) continue;
      const space = capacity - dst.length;
      const count = Math.min(run, space);

      // Avoid pointless partial shuffle if source is uniform and won't finish
      const dstUniform = isUniformArr(dst);
      const completesDst = dstUniform && dst.length + count === capacity;
      const movesEntireRun = count === run;

      let priority = 5;
      if (completesDst) priority = 12;
      else if (dstUniform && movesEntireRun) priority = 9;
      else if (movesEntireRun) priority = 7;
      else if (srcUniform && !dstUniform) priority = 1;

      moves.push({ from: i, to: j, count, priority });
    }
  }

  moves.sort((a, b) => b.priority - a.priority);
  return moves;
}

/**
 * Bounded greedy best-first / A* solver returning a move sequence or null.
 */
export function solvePuzzle(tubes, { maxNodes = 6500, capacity = null } = {}) {
  const raw = tubes.map((t) => (Array.isArray(t) ? [...t] : [...t.balls]));
  const cap = capacity ?? (tubes[0]?.capacity || 4);

  if (isSolvedState(raw, cap)) return [];

  const startHash = canonicalHash(raw);
  const visited = new Set([startHash]);

  // Min-priority queue (binary heap) ordered by f = g * 0.45 + h
  const heap = [];
  const push = (node) => {
    heap.push(node);
    let idx = heap.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (heap[parent].f <= heap[idx].f) break;
      const tmp = heap[parent]; heap[parent] = heap[idx]; heap[idx] = tmp;
      idx = parent;
    }
  };
  const pop = () => {
    if (heap.length === 0) return null;
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let idx = 0;
      const len = heap.length;
      while (true) {
        let smallest = idx;
        const l = idx * 2 + 1;
        const r = l + 1;
        if (l < len && heap[l].f < heap[smallest].f) smallest = l;
        if (r < len && heap[r].f < heap[smallest].f) smallest = r;
        if (smallest === idx) break;
        const tmp = heap[idx]; heap[idx] = heap[smallest]; heap[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  };

  push({ state: raw, path: [], g: 0, f: heuristic(raw, cap) });

  let expanded = 0;
  while (heap.length > 0 && expanded < maxNodes) {
    const cur = pop();
    expanded++;

    const moves = generateSmartMoves(cur.state, cap);
    for (let m = 0; m < moves.length; m++) {
      const mv = moves[m];
      const next = cur.state.map((t) => (t.length === 0 ? [] : t.slice()));
      const src = next[mv.from];
      const dst = next[mv.to];
      for (let k = 0; k < mv.count; k++) dst.push(src.pop());

      if (isSolvedState(next, cap)) {
        return [...cur.path, { from: mv.from, to: mv.to, count: mv.count }];
      }

      const hKey = canonicalHash(next);
      if (visited.has(hKey)) continue;
      visited.add(hKey);

      const g = cur.g + 1;
      const f = g * 0.42 + heuristic(next, cap);
      push({ state: next, path: [...cur.path, { from: mv.from, to: mv.to, count: mv.count }], g, f });
    }
  }

  return null;
}

/**
 * Computes the best hint move from the current board state.
 * Falls back to a high-priority local legal move if the bounded search hits its budget.
 */
export function findBestHint(tubes, { multiBall = true } = {}) {
  const cap = tubes[0]?.capacity || 4;
  const solution = solvePuzzle(tubes, { maxNodes: 7000, capacity: cap });
  if (solution && solution.length > 0) {
    const step = solution[0];
    const check = canMove(tubes, step.from, step.to, { multiBall });
    if (check.valid) {
      return {
        from: step.from,
        to: step.to,
        count: check.count,
        color: check.color,
        source: 'solver',
      };
    }
  }

  // Smart heuristic fallback
  const raw = tubes.map((t) => [...t.balls]);
  const candidates = generateSmartMoves(raw, cap);
  for (const mv of candidates) {
    const check = canMove(tubes, mv.from, mv.to, { multiBall });
    if (check.valid) {
      return {
        from: mv.from,
        to: mv.to,
        count: check.count,
        color: check.color,
        source: 'heuristic',
      };
    }
  }

  return null;
}

/**
 * Checks whether any legal move exists (useful for notifying stuck players).
 */
export function hasAnyLegalMove(tubes, { multiBall = true } = {}) {
  for (let i = 0; i < tubes.length; i++) {
    for (let j = 0; j < tubes.length; j++) {
      if (canMove(tubes, i, j, { multiBall }).valid) return true;
    }
  }
  return false;
}

/**
 * Checks if a board has at least one meaningful non-trivial move (not just swapping uniform tubes into empty).
 */
export function hasProductiveMove(tubes, { multiBall = true } = {}) {
  for (let i = 0; i < tubes.length; i++) {
    const src = tubes[i];
    if (src.isEmpty() || src.isCompleted()) continue;
    for (let j = 0; j < tubes.length; j++) {
      const res = canMove(tubes, i, j, { multiBall });
      if (!res.valid) continue;
      if (tubes[j].isEmpty() && src.isUniform()) continue;
      return true;
    }
  }
  return false;
}
