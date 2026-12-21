/**
 * Ball Sort — Ball Definitions, Color-Blind Symbols & DOM Factory
 * Pure ES6+ module. Zero external dependencies.
 */

export const BALL_PALETTE = [
  { id: 0, name: 'Cyan',      hi: '#cffafe', mid: '#06b6d4', lo: '#0e7490', symbol: '●' },
  { id: 1, name: 'Coral',     hi: '#ffe4e6', mid: '#f43f5e', lo: '#9f1239', symbol: '▲' },
  { id: 2, name: 'Amber',     hi: '#fef9c3', mid: '#f59e0b', lo: '#b45309', symbol: '■' },
  { id: 3, name: 'Emerald',   hi: '#d1fae5', mid: '#10b981', lo: '#047857', symbol: '◆' },
  { id: 4, name: 'Violet',    hi: '#ede9fe', mid: '#8b5cf6', lo: '#4c1d95', symbol: '★' },
  { id: 5, name: 'Cobalt',    hi: '#dbeafe', mid: '#3b82f6', lo: '#1d4ed8', symbol: '✚' },
  { id: 6, name: 'Magenta',   hi: '#fce7f3', mid: '#ec4899', lo: '#9d174d', symbol: '♥' },
  { id: 7, name: 'Lime',      hi: '#ecfccb', mid: '#84cc16', lo: '#3f6212', symbol: '⬟' },
  { id: 8, name: 'Tangerine', hi: '#ffedd5', mid: '#f97316', lo: '#c2410c', symbol: '✖' },
  { id: 9, name: 'Teal',      hi: '#ccfbf1', mid: '#14b8a6', lo: '#115e59', symbol: '◈' },
  { id: 10, name: 'Indigo',   hi: '#e0e7ff', mid: '#6366f1', lo: '#3730a3', symbol: '☾' },
  { id: 11, name: 'Pearl',    hi: '#ffffff', mid: '#cbd5e1', lo: '#475569', symbol: '◎' },
];

export function getBallInfo(colorId) {
  return BALL_PALETTE[colorId] || BALL_PALETTE[0];
}

export function createBallElement(colorId, { lifted = false } = {}) {
  const info = getBallInfo(colorId);
  const el = document.createElement('div');
  el.className = 'ball';
  el.dataset.color = String(colorId);
  el.style.setProperty('--ball-hi', info.hi);
  el.style.setProperty('--ball-mid', info.mid);
  el.style.setProperty('--ball-lo', info.lo);

  const sym = document.createElement('span');
  sym.className = 'ball-symbol';
  sym.setAttribute('aria-hidden', 'true');
  sym.textContent = info.symbol;
  el.appendChild(sym);

  if (lifted) {
    el.classList.add('is-lifted');
  }
  return el;
}
