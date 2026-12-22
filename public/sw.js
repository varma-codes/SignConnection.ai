/* AI GestureTalk Privacy-First Service Worker
 * Caches ONLY static application shell, icons, and local MediaPipe model/WASM assets.
 * Supports both root hosting (/) and GitHub Pages subpath hosting (/SignConnection.ai/).
 * NEVER caches Supabase API responses, user authentication tokens, communication history,
 * or camera/media streams.
 */

const CACHE_VERSION = 'aigesturetalk-static-v2';

function getBasePath() {
  try {
    const scopePath = new URL(self.registration.scope).pathname;
    return scopePath.endsWith('/') ? scopePath : `${scopePath}/`;
  } catch {
    return '/';
  }
}

function withBase(relPath) {
  const base = getBasePath();
  return `${base}${relPath.replace(/^\/+/, '')}`;
}

self.addEventListener('install', (event) => {
  const appShellAssets = [
    getBasePath(),
    withBase('index.html'),
    withBase('manifest.webmanifest'),
    withBase('favicon.svg'),
    withBase('icons/icon-192.png'),
    withBase('icons/icon-512.png'),
  ];

  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          appShellAssets.map((asset) => cache.add(asset)),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isStaticAssetPath(pathname) {
  return (
    pathname.startsWith(withBase('assets/')) ||
    pathname.startsWith(withBase('mediapipe/')) ||
    pathname.startsWith(withBase('models/')) ||
    pathname.startsWith(withBase('icons/')) ||
    pathname === withBase('favicon.svg') ||
    pathname === withBase('manifest.webmanifest')
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept or cache cross-origin APIs (Supabase, CDN fallbacks, etc.)
  if (url.origin !== self.location.origin) return;

  // Never cache dynamic/sensitive API or auth paths
  if (
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  // SPA navigation: network-first with cached app shell fallback
  if (req.mode === 'navigate') {
    const indexKey = withBase('index.html');
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(indexKey, copy));
          }
          return response;
        })
        .catch(() => caches.match(indexKey)),
    );
    return;
  }

  // Static assets & local MediaPipe WASM/model files: cache-first for fast mobile startup
  if (isStaticAssetPath(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return response;
        });
      }),
    );
  }
});
