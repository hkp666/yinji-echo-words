/* 《四季庭院》Service Worker
 * 在线时优先获取最新文件并写入缓存；断网时用缓存兜底。
 * 页面导航在断网时会回到缓存的 index.html。
 * 每次发布新版本时，记得把 CACHE_NAME 的版本号加一。
 */
const CACHE_NAME = 'siji-courtyard-v1.0.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './src/styles.css',
  './src/app.js',
  './src/art.js',
  './src/audio.js',
  './src/engine.js',
  './src/game-data.js',
  './src/storage.js',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icon-32.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheResponse(request, response) {
  if (!response || !response.ok) return response;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：优先拿最新的 html，断网时用缓存里的封面。
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => cacheResponse(request, response))
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match('./index.html')) ||
            Response.error()
          );
        }),
    );
    return;
  }

  // 其它静态资源：在线时优先拿最新版本并写回缓存，断网时用缓存兜底。
  event.respondWith(
    fetch(request)
      .then((response) => cacheResponse(request, response))
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        return cached || Response.error();
      }),
  );
});
