/**
 * Ball Sort — Procedural Web Audio Sound & Ambient Music Manager
 * Zero external audio dependencies; works 100% offline.
 */

import { storage } from './storage.js';

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.isMusicPlaying = false;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.14;
      this.musicGain.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    this._ensureContext();
    if (storage.data.settings.musicEnabled && !this.isMusicPlaying) {
      this.startMusic();
    }
  }

  _playTone({
    freq = 440,
    endFreq = null,
    duration = 0.12,
    type = 'sine',
    volume = 0.25,
    delay = 0,
    attack = 0.008,
  }) {
    if (!storage.data.settings.soundEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this._playTone({ freq: 620, endFreq: 480, duration: 0.055, type: 'triangle', volume: 0.12 });
  }

  playSelect() {
    this._playTone({ freq: 440, endFreq: 660, duration: 0.09, type: 'sine', volume: 0.18 });
    this.vibrate(10);
  }

  playDeselect() {
    this._playTone({ freq: 500, endFreq: 340, duration: 0.075, type: 'sine', volume: 0.12 });
  }

  playMove(comboIndex = 0) {
    const base = 360 + Math.min(comboIndex, 5) * 58;
    this._playTone({
      freq: base,
      endFreq: base * 1.18,
      duration: 0.11,
      type: 'sine',
      volume: 0.22,
      delay: 0,
    });
    this._playTone({
      freq: base * 2,
      duration: 0.06,
      type: 'triangle',
      volume: 0.06,
      delay: 0.01,
    });
    this.vibrate(12);
  }

  playInvalid() {
    this._playTone({ freq: 185, endFreq: 130, duration: 0.11, type: 'sawtooth', volume: 0.1 });
    this._playTone({ freq: 145, endFreq: 105, duration: 0.13, type: 'triangle', volume: 0.12, delay: 0.08 });
    this.vibrate([22, 35, 22]);
  }

  playUndo() {
    this._playTone({ freq: 520, endFreq: 340, duration: 0.1, type: 'triangle', volume: 0.14 });
    this.vibrate(10);
  }

  playHint() {
    this._playTone({ freq: 784, duration: 0.14, type: 'sine', volume: 0.16 });
    this._playTone({ freq: 1175, duration: 0.22, type: 'sine', volume: 0.13, delay: 0.08 });
    this.vibrate(15);
  }

  playExtraTube() {
    this._playTone({ freq: 392, endFreq: 523.25, duration: 0.18, type: 'triangle', volume: 0.18 });
    this._playTone({ freq: 659.25, duration: 0.24, type: 'sine', volume: 0.14, delay: 0.07 });
    this.vibrate(18);
  }

  playTubeComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._playTone({ freq: f, duration: 0.26, type: 'sine', volume: 0.16, delay: i * 0.055 });
    });
    this.vibrate([16, 28, 22]);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this._playTone({
        freq: f,
        duration: i === notes.length - 1 ? 0.55 : 0.24,
        type: i % 2 === 0 ? 'sine' : 'triangle',
        volume: 0.17,
        delay: i * 0.075,
      });
    });
    this.vibrate([25, 40, 25, 40, 50]);
  }

  vibrate(pattern = 12) {
    if (!storage.data.settings.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Silently ignore restricted vibration calls
      }
    }
  }

  startMusic() {
    if (this.isMusicPlaying || !storage.data.settings.musicEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx || !this.musicGain) return;

    this.isMusicPlaying = true;
    const chords = [
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ];

    const playChord = () => {
      if (!this.isMusicPlaying || !storage.data.settings.musicEnabled || !this.ctx) return;
      const chord = chords[this.musicStep % chords.length];
      this.musicStep++;
      const now = this.ctx.currentTime;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 640;
      filter.connect(this.musicGain);

      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11 / chord.length, now + 0.9);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 4.6);
      });
    };

    playChord();
    this.musicTimer = window.setInterval(playChord, 4200);
  }

  stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  syncMusicPreference() {
    if (storage.data.settings.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }
}

export const soundManager = new SoundManager();
