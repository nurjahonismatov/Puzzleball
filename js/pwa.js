/**
 * Ball Sort — PWA Service Worker Registration, Install Prompt & Offline Status
 */

class PWAManager {
  constructor() {
    this.deferredPrompt = null;
    this.isInstalled = false;
    this.isIOS = false;
    this.onUpdateUI = null;
  }

  init({ onUpdateUI, onShowIOSGuide, onToast }) {
    this.onUpdateUI = onUpdateUI;
    this.onShowIOSGuide = onShowIOSGuide;
    this.onToast = onToast;

    this.isInstalled =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    const ua = window.navigator.userAgent.toLowerCase();
    this.isIOS = /iphone|ipad|ipod/.test(ua);

    this._registerServiceWorker();
    this._bindInstallEvents();
    this._bindConnectivity();
    this.syncUI();
  }

  _registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    const cleanupOldCaches = async () => {
      let purged = false;
      if ('caches' in window) {
        try {
          const keys = await window.caches.keys();
          const oldKeys = keys.filter((k) => k.startsWith('ball-sort-v1'));
          if (oldKeys.length > 0) {
            await Promise.all(oldKeys.map((k) => window.caches.delete(k)));
            purged = true;
          }
        } catch {
          // Ignore storage restrictions
        }
      }
      return purged;
    };

    const hasBrokenStylesheets = () => {
      const links = document.querySelectorAll('link[rel="stylesheet"]');
      if (links.length === 0) return false;
      // Only treat local stylesheets missing from document.styleSheets as broken
      for (const link of links) {
        const href = link.getAttribute('href') || '';
        if (href.startsWith('./css/') || href.startsWith('/css/')) {
          if (!link.sheet) return true;
          try {
            if (link.sheet.cssRules.length === 0) return true;
          } catch {
            // Cross-origin sheet error doesn't apply to local CSS
          }
        }
      }
      return false;
    };

    const register = async () => {
      const purged = await cleanupOldCaches();
      const brokenCss = hasBrokenStylesheets();

      if ((purged || brokenCss) && !window.sessionStorage.getItem('ball_sort_cache_reloaded')) {
        window.sessionStorage.setItem('ball_sort_cache_reloaded', '1');
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        } catch {
          // Ignore unregister failure
        }
        window.location.reload();
        return;
      }

      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        reg.update().catch(() => {});
      } catch {
        // Silently fail if SW is blocked (e.g., restricted iframe)
      }
    };

    // Purge immediately, then finalize registration once loaded
    cleanupOldCaches();
    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }

  _bindInstallEvents() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.syncUI();
    });

    window.addEventListener('appinstalled', () => {
      this.isInstalled = true;
      this.deferredPrompt = null;
      this.syncUI();
      if (this.onToast) {
        this.onToast('Ball Sort installed for offline play.', 'success');
      }
    });
  }

  _bindConnectivity() {
    const offlineBanner = document.getElementById('offline-banner');
    const update = () => {
      if (!offlineBanner) return;
      offlineBanner.classList.toggle('hidden', navigator.onLine);
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
  }

  getInstallState() {
    if (this.isInstalled) return 'installed';
    if (this.deferredPrompt) return 'promptable';
    if (this.isIOS) return 'ios';
    return 'unavailable';
  }

  async promptInstall() {
    const state = this.getInstallState();
    if (state === 'promptable' && this.deferredPrompt) {
      try {
        await this.deferredPrompt.prompt();
        const choice = await this.deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          this.isInstalled = true;
        }
        this.deferredPrompt = null;
        this.syncUI();
      } catch {
        this.deferredPrompt = null;
        this.syncUI();
      }
      return;
    }
    if (state === 'ios' && this.onShowIOSGuide) {
      this.onShowIOSGuide();
    }
  }

  syncUI() {
    if (typeof this.onUpdateUI === 'function') {
      this.onUpdateUI(this.getInstallState());
    }
  }
}

export const pwaManager = new PWAManager();
