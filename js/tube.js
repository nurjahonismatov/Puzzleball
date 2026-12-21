/**
 * Ball Sort — Tube Model & DOM Factory
 */

import { getBallInfo, createBallElement } from './ball.js';

export const DEFAULT_CAPACITY = 4;

export class Tube {
  constructor(balls = [], capacity = DEFAULT_CAPACITY) {
    this.balls = [...balls];
    this.capacity = capacity;
  }

  get length() {
    return this.balls.length;
  }

  isEmpty() {
    return this.balls.length === 0;
  }

  isFull() {
    return this.balls.length >= this.capacity;
  }

  availableSpace() {
    return Math.max(0, this.capacity - this.balls.length);
  }

  topColor() {
    return this.balls.length > 0 ? this.balls[this.balls.length - 1] : null;
  }

  /**
   * Number of contiguous balls of the same color sitting at the top.
   */
  topRunCount() {
    if (this.balls.length === 0) return 0;
    const color = this.topColor();
    let count = 0;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      if (this.balls[i] === color) count++;
      else break;
    }
    return count;
  }

  isUniform() {
    if (this.balls.length === 0) return true;
    const first = this.balls[0];
    return this.balls.every((b) => b === first);
  }

  isCompleted() {
    return this.balls.length === this.capacity && this.isUniform();
  }

  clone() {
    return new Tube(this.balls, this.capacity);
  }

  toArray() {
    return [...this.balls];
  }

  /**
   * Human-readable accessible label describing tube contents from top to bottom.
   */
  describe(index, total) {
    if (this.isEmpty()) {
      return `Tube ${index + 1} of ${total}: empty, space for ${this.capacity} balls`;
    }
    const colors = [...this.balls]
      .reverse()
      .map((c) => getBallInfo(c).name)
      .join(', ');
    if (this.isCompleted()) {
      return `Tube ${index + 1} of ${total}: completed with ${this.capacity} ${getBallInfo(this.topColor()).name} balls`;
    }
    return `Tube ${index + 1} of ${total}: ${this.length} of ${this.capacity} balls, from top: ${colors}`;
  }
}

const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

export function createTubeSlotElement(tube, index, total, { selected = false, liftCount = 0 } = {}) {
  const slot = document.createElement('button');
  slot.type = 'button';
  slot.className = 'tube-slot';
  slot.dataset.tubeIndex = String(index);
  slot.setAttribute('aria-label', tube.describe(index, total));
  slot.setAttribute('aria-pressed', selected ? 'true' : 'false');

  if (selected) slot.classList.add('is-selected');
  if (tube.isCompleted()) slot.classList.add('is-completed');

  const hintTag = document.createElement('span');
  hintTag.className = 'tube-hint-tag';
  hintTag.setAttribute('aria-hidden', 'true');
  slot.appendChild(hintTag);

  const badge = document.createElement('span');
  badge.className = 'tube-complete-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = CHECK_SVG;
  slot.appendChild(badge);

  const glass = document.createElement('div');
  glass.className = 'tube';

  const refL = document.createElement('span');
  refL.className = 'tube-reflection';
  refL.setAttribute('aria-hidden', 'true');
  glass.appendChild(refL);

  const refR = document.createElement('span');
  refR.className = 'tube-reflection-right';
  refR.setAttribute('aria-hidden', 'true');
  glass.appendChild(refR);

  const liftStart = selected && liftCount > 0 ? tube.length - liftCount : tube.length;
  tube.balls.forEach((colorId, bIdx) => {
    const isLifted = bIdx >= liftStart;
    const ballEl = createBallElement(colorId, { lifted: isLifted });
    if (isLifted) {
      ballEl.classList.add('is-bobbing');
      // Lift smoothly above the flared tube rim
      const ballOffsetIndex = bIdx - liftStart;
      ballEl.style.transform = `translate3d(0, calc(-1 * (var(--tube-h) - ${bIdx} * (var(--ball-size) + var(--ball-gap)) - var(--ball-size) * 0.45 + ${ballOffsetIndex} * 4px)), 0)`;
    }
    glass.appendChild(ballEl);
  });

  slot.appendChild(glass);

  const keyLabel = document.createElement('span');
  keyLabel.className = 'tube-key-label tabular';
  keyLabel.setAttribute('aria-hidden', 'true');
  keyLabel.textContent = index < 9 ? String(index + 1) : '';
  slot.appendChild(keyLabel);

  return slot;
}
