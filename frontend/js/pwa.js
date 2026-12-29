/* ═══════════════════════════════════════════════════════════
   PWA.JS — Service Worker registration + Android Install Banner
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const DISMISS_KEY = 'agrigani.pwa.dismissed';
  let deferredPrompt = null;
  let bannerEl = null;

  function t(key) {
    return window.AgriI18n ? window.AgriI18n.t(key) : key;
  }

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  function renderBanner() {
    if (bannerEl || isStandalone()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch (_) {}

    bannerEl = document.createElement('div');
    bannerEl.className = 'pwa-banner';
    bannerEl.setAttribute('role', 'region');
    bannerEl.setAttribute('aria-label', 'Install AgriGani app');
    bannerEl.innerHTML =
      '<img class="pwa-banner__ico" src="icons/icon-192.png" alt="" width="36" height="36">' +
      '<div class="pwa-banner__text">' +
        '<div class="pwa-banner__title" data-i18n="pwa_title">Install AgriGani App</div>' +
        '<div class="pwa-banner__sub" data-i18n="pwa_sub">Open from your home screen like a native phone app</div>' +
      '</div>' +
      '<button type="button" class="btn btn--primary btn--sm pwa-banner__install" id="pwa-install-btn" data-i18n="pwa_install">Install</button>' +
      '<button type="button" class="pwa-banner__close" id="pwa-close-btn" aria-label="Dismiss">✕</button>';

    document.body.appendChild(bannerEl);
    if (window.AgriI18n) window.AgriI18n.apply(bannerEl);

    const installBtn = document.getElementById('pwa-install-btn');
    const closeBtn = document.getElementById('pwa-close-btn');

    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      installBtn.disabled = true;
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      } finally {
        deferredPrompt = null;
        if (bannerEl) { bannerEl.remove(); bannerEl = null; }
      }
    });

    closeBtn.addEventListener('click', () => {
      try { localStorage.setItem(DISMISS_KEY, '1'); } catch (_) {}
      if (bannerEl) { bannerEl.remove(); bannerEl = null; }
    });
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    renderBanner();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (bannerEl) { bannerEl.remove(); bannerEl = null; }
  });
})();
