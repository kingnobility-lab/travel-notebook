/* 旅遊筆記本 — Service Worker：讓 APP 可以離線開啟 */
const CACHE = 'travel-notebook-v24';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/data.js',
  './js/art.js',
  './js/flags.js',
  './js/db.js',
  './js/drinks.js',
  './js/trips.js',
  './js/sync.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const FONT_HOST = 'cdn.jsdelivr.net';
const FONT_HOSTS = new Set([FONT_HOST, 'fonts.googleapis.com', 'fonts.gstatic.com']);   // 國旗字型、可愛圓體（網址含版本號）
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/';   // 共用功能的程式庫（網址含版本號，內容不會變）

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 自己的檔案：先抓網路（no-cache：每次都向伺服器確認有沒有新版），失敗再用快取（離線）
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // 字型、Firebase 程式庫：快取優先
  if (FONT_HOSTS.has(url.hostname) || req.url.startsWith(FIREBASE_SDK)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
  // 其他（Google Maps 等）不攔截
});
