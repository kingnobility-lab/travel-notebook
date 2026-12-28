/* 旅遊筆記本 — Service Worker：讓 APP 沒有網路也能開
 *
 * ★ 每次更新網站，一定要把下面 CACHE 的號碼加 1。
 *   APP 是直接從手機裡的快取打開的，號碼沒變，手機就會一直用舊版，看不到更新。
 */
const CACHE = 'travel-notebook-v35';
const EXT = 'travel-notebook-ext';   // 字型、Firebase 程式庫：跟版本無關，更新時留著不用重抓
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
  './js/draw.js',
  './js/sync.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const abs = u => new URL(u, self.registration.scope).href;
const DEV = self.location.port === '5178';   // 在自己電腦上改程式時：先抓新的，改了馬上看得到
const FONT_HOSTS = new Set(['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com']);   // 國旗字型、可愛圓體（網址含版本號）
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/';   // 共用功能的程式庫（網址含版本號，內容不會變）
const isExt = u => FONT_HOSTS.has(new URL(u).hostname) || u.startsWith(FIREBASE_SDK);

/* 新版要整套下載成功才算數，不會新舊檔案混在一起。網址加上版本號，免得拿到網站主機上還沒換掉的舊檔 */
async function install() {
  const c = await caches.open(CACHE);
  await Promise.all(ASSETS.map(async u => {
    const res = await fetch(`${abs(u)}?v=${CACHE}`, { cache: 'reload' });
    if (!res.ok) throw new Error(`${u} ${res.status}`);
    await c.put(abs(u), res);
  }));
  await self.skipWaiting();
}
async function activate() {
  for (const k of await caches.keys()) {
    if (k === CACHE || k === EXT) continue;
    try {   // v24 以前字型和程式庫放在同一個快取：搬過來再刪
      const old = await caches.open(k), ext = await caches.open(EXT);
      for (const r of await old.keys()) if (isExt(r.url)) await ext.put(r, await old.match(r));
    } catch (e) { console.warn(e); }
    await caches.delete(k);
  }
  await self.clients.claim();
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));

/* 讓 APP 知道目前是哪一版 */
self.addEventListener('message', e => { if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(CACHE); });

async function cacheFirst(name, key, req) {
  const c = await caches.open(name);
  const hit = await c.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(key, res.clone()).catch(() => {});
  return res;
}
async function networkFirst(key, req) {
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}); }
    return res;
  } catch (e) {
    const hit = await (await caches.open(CACHE)).match(key);
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    const key = url.origin + url.pathname;
    if (!ASSETS.some(u => abs(u) === key)) return;   // sw.js 和其他檔案：照平常走網路
    e.respondWith(DEV ? networkFirst(key, req) : cacheFirst(CACHE, key, req));
    return;
  }
  if (isExt(req.url)) e.respondWith(cacheFirst(EXT, req.url, req));
  // 其他（Google Maps 等）不攔截
});
