/**
 * Ball Sort — Application Entry Point
 */

import { UIManager } from './ui.js';
import { BallSortGame } from './game.js';
import { pwaManager } from './pwa.js';
import { soundManager } from './sound-manager.js';

function boot() {
  if (window.__ballSortInitialized) return;
  window.__ballSortInitialized = true;

  const ui = new UIManager();
  const game = new BallSortGame(ui);
  game.init();

  // Initialize PWA service worker, install button, iOS instructions, and offline status
  pwaManager.init({
    onUpdateUI: (state) => ui.updateInstallButtons(state),
    onShowIOSGuide: () => ui.openModal('modal-ios-install'),
    onToast: (msg, variant) => ui.showToast(msg, variant),
  });

  document.querySelectorAll('[data-pwa-install]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      pwaManager.promptInstall();
    });
  });

  window.__ballSort = { game, ui };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
