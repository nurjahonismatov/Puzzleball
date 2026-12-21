/**
 * Ball Sort — Theme & Settings Manager
 */

import { storage } from './storage.js';

export const THEMES = [
  { id: 'wood', name: 'Sunny Wood', metaColor: '#f3d9ab' },
  { id: 'light', name: 'Daylight', metaColor: '#eef3fb' },
  { id: 'dark', name: 'Midnight', metaColor: '#070c1a' },
  { id: 'aurora', name: 'Aurora', metaColor: '#061418' },
  { id: 'twilight', name: 'Twilight', metaColor: '#10091e' },
  { id: 'high-contrast', name: 'High Contrast', metaColor: '#000000' },
];

export function getSettings() {
  return storage.data.settings;
}

export function applySettings(settings = storage.data.settings) {
  const root = document.documentElement;
  root.setAttribute('data-theme', settings.theme || 'wood');
  root.setAttribute('data-colorblind', settings.colorBlindMode ? 'true' : 'false');
  root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'true' : 'false');

  const themeInfo = THEMES.find((t) => t.id === settings.theme) || THEMES[0];
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', themeInfo.metaColor);
  }
}

export function updateSetting(key, value) {
  if (!(key in storage.data.settings)) return;
  storage.data.settings[key] = value;
  storage.save();
  applySettings(storage.data.settings);
}

export function toggleLightDark() {
  const current = storage.data.settings.theme;
  const isBright = current === 'wood' || current === 'light';
  const next = isBright ? 'dark' : 'wood';
  updateSetting('theme', next);
  return next;
}
