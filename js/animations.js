/**
 * Ball Sort — GPU-Composited Ball Flight Animations & Canvas Confetti
 * Respects both system prefers-reduced-motion and manual reducedMotion setting.
 */

import { createBallElement } from './ball.js';
import { storage } from './storage.js';

export function isReducedMotion() {
  if (storage.data.settings.reducedMotion) return true;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  return false;
}

/**
 * Computes screen-space coordinates for a ball resting inside a tube at `slotIndex` (0 = bottom).
 */
export function getSlotCenter(tubeSlotEl, slotIndex) {
  const glass = tubeSlotEl.querySelector('.tube');
  if (!glass) return null;
  const rect = glass.getBoundingClientRect();
  const styles = window.getComputedStyle(document.documentElement);
  const ballSize = parseFloat(styles.getPropertyValue('--ball-size')) || 46;
  const ballGap = parseFloat(styles.getPropertyValue('--ball-gap')) || 5;
  const tubeW = rect.width;
  const bottomPad = (tubeW - ballSize) / 2 + 2;

  const left = rect.left + (rect.width - ballSize) / 2;
  const top = rect.bottom - bottomPad - ballSize - slotIndex * (ballSize + ballGap);
  const rimTop = rect.top - ballSize - 10;

  return { left, top, rimTop, size: ballSize };
}

/**
 * Animates a ball arcing out of source tube, across to target tube, and dropping into slot.
 */
export function animateBallFlight({
  fxLayer,
  fromTubeEl,
  toTubeEl,
  fromSlot,
  toSlot,
  colorId,
  delay = 0,
  wasLifted = false,
  onStart = null,
  onLand = null,
}) {
  return new Promise((resolve) => {
    if (isReducedMotion() || !fxLayer || !fromTubeEl || !toTubeEl) {
      if (onStart) onStart();
      if (onLand) onLand();
      resolve();
      return;
    }

    const startGeo = getSlotCenter(fromTubeEl, fromSlot);
    const endGeo = getSlotCenter(toTubeEl, toSlot);
    if (!startGeo || !endGeo) {
      if (onStart) onStart();
      if (onLand) onLand();
      resolve();
      return;
    }

    const run = () => {
      if (onStart) onStart();

      const flyer = createBallElement(colorId, { lifted: true });
      flyer.classList.add('is-flying');
      flyer.style.width = `${startGeo.size}px`;
      flyer.style.height = `${startGeo.size}px`;
      flyer.style.left = '0px';
      flyer.style.top = '0px';

      const startY = wasLifted ? startGeo.rimTop : startGeo.top;
      const apexY = Math.min(startGeo.rimTop, endGeo.rimTop) - 10;
      const dx = endGeo.left - startGeo.left;

      const keyframes = [
        { transform: `translate3d(${startGeo.left}px, ${startY}px, 0) scale(1)`, offset: 0 },
        { transform: `translate3d(${startGeo.left}px, ${apexY}px, 0) scale(1.04)`, offset: wasLifted ? 0.14 : 0.28 },
        { transform: `translate3d(${startGeo.left + dx}px, ${apexY}px, 0) scale(1.04)`, offset: 0.68 },
        { transform: `translate3d(${endGeo.left}px, ${endGeo.top}px, 0) scale(0.98, 1.03)`, offset: 0.94 },
        { transform: `translate3d(${endGeo.left}px, ${endGeo.top}px, 0) scale(1)`, offset: 1 },
      ];

      flyer.style.transform = keyframes[0].transform;
      fxLayer.appendChild(flyer);

      const duration = Math.min(340, Math.max(210, 190 + Math.abs(dx) * 0.28));
      const anim = flyer.animate(keyframes, {
        duration,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      });

      anim.onfinish = () => {
        flyer.remove();
        if (onLand) onLand();
        resolve();
      };
      anim.oncancel = () => {
        flyer.remove();
        if (onLand) onLand();
        resolve();
      };
    };

    if (delay > 0) {
      window.setTimeout(run, delay);
    } else {
      run();
    }
  });
}

export function triggerShake(tubeSlotEl) {
  if (!tubeSlotEl) return;
  tubeSlotEl.classList.remove('is-invalid');
  // Force reflow to restart animation cleanly
  void tubeSlotEl.offsetWidth;
  tubeSlotEl.classList.add('is-invalid');
  window.setTimeout(() => tubeSlotEl.classList.remove('is-invalid'), 360);
}

export function triggerTubeCompletePulse(tubeSlotEl) {
  if (!tubeSlotEl) return;
  tubeSlotEl.classList.remove('is-just-completed');
  void tubeSlotEl.offsetWidth;
  tubeSlotEl.classList.add('is-just-completed');
  window.setTimeout(() => tubeSlotEl.classList.remove('is-just-completed'), 520);
}

/**
 * Lightweight GPU canvas confetti burst for level completion.
 */
class ConfettiController {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.rafId = null;
    this.particles = [];
  }

  attach(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.particles = [];
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  burst() {
    if (!this.canvas || !this.ctx || isReducedMotion()) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#38bdf8', '#f43f5e', '#fbbf24', '#34d399', '#a78bfa', '#f97316', '#f472b6'];
    const count = w < 600 ? 64 : 110;
    this.particles = [];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * Math.random()) - Math.PI / 2;
      const speed = 5 + Math.random() * 11;
      this.particles.push({
        x: w * (0.28 + Math.random() * 0.44),
        y: h * (0.34 + Math.random() * 0.12),
        vx: Math.cos(angle) * speed * (0.8 + Math.random() * 0.6),
        vy: Math.sin(angle) * speed - (3 + Math.random() * 4),
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        alpha: 1,
        gravity: 0.26 + Math.random() * 0.1,
      });
    }

    if (this.rafId !== null) cancelAnimationFrame(this.rafId);

    const step = () => {
      if (!this.ctx || !this.canvas) return;
      this.ctx.clearRect(0, 0, w, h);

      let alive = 0;
      for (const p of this.particles) {
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y > h * 0.72) p.alpha -= 0.025;

        if (p.alpha > 0.02 && p.y < h + 30) {
          alive++;
          this.ctx.save();
          this.ctx.globalAlpha = Math.max(0, p.alpha);
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate(p.rot);
          this.ctx.fillStyle = p.color;
          this.ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
          this.ctx.restore();
        }
      }

      if (alive > 0) {
        this.rafId = requestAnimationFrame(step);
      } else {
        this.stop();
      }
    };

    this.rafId = requestAnimationFrame(step);
  }
}

export const confetti = new ConfettiController();
