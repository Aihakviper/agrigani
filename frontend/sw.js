/* AgriGani PWA Service Worker — Network-First App Shell Cache */
const CACHE_NAME = 'agrigani-shell-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/diagnose.html',
  '/history.html',
  '/diseases.html',
  '/vendors.html',
  '/login.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/css/design.css',
  '/css/cursor.css',
  '/css/home.css',
  '/css/diagnose.css',
  '/css/pages.css',
  '/css/integration.css',
  '/js/config.js',
  '/js/api.js',
  '/js/i18n.js',
  '/js/pwa.js',
  '/js/cursor.js',
  '/js/field.js',
  '/js/nav-tilt.js',
  '/js/home.js',
  '/js/diagnose.js',
  '/js/history.js',
  '/js/diseases.js',
  '/js/vendors.js',
  '/js/session.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept cross-origin requests (Render API, Supabase Storage, Google Fonts) or /api/
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then(response => {
        if (response && response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(req).then(cached => cached || caches.match('/index.html')))
  );
});
