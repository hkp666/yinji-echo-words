/* 《音记》Service Worker
 * 在线优先、断网兜底：先请求最新文件并顺手放进缓存，断网时回到最近一次成功缓存的版本。
 * 发布新版本时把 CACHE_NAME 的版本号加一，即可清掉旧缓存。
 */
const CACHE_NAME = "yinji-v1.6.0-20261221T045054Z";
const CORE_ASSETS = [
  './',
  './index.html',
  './yinji/style.css',
  './yinji/app.js',
  './yinji/engine.js',
  './yinji/words.js',
  './yinji/store.js',
  './yinji/audio.js',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icon-32.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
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

async function store(request, response) {
  if (!response || !response.ok) return response;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response.clone());
  return response;
}

async function offlineFallback(request) {
  const cache = await caches.open(CACHE_NAME);
  return (
    (await cache.match(request, { ignoreSearch: true })) ||
    (await cache.match('./index.html')) ||
    Response.error()
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 发音文件有 5491 个，不能全部预缓存（会拖垮安装）；改成缓存优先，
  // 第一次播放时写入离线缓存，之后断网也能听。
  if (url.pathname.toLowerCase().endsWith('.wav')) {
    event.respondWith(
      caches.match(request).then(
        (cached) => cached || fetch(request).then((response) => store(request, response)),
      ),
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => store(request, response))
        .catch(() => offlineFallback(request)),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => store(request, response))
      .catch(() => offlineFallback(request)),
  );
});
