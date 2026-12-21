'use strict';
/* ============================================================
 * 共用筆記本：用 Firebase Firestore 雲端同步
 *  - 輸入同一組分享碼的人，共用「地點、行李清單、旅遊手冊、手搖評價」
 *    （旅遊手冊的行程、花費一筆一筆分開存，兩個人同時新增不會互相蓋掉）
 *  - 照片、行李清單範本、設定（Google 金鑰）只留在自己的裝置
 *  - 每一筆資料各自同步；兩邊都改了同一筆時，以比較晚修改的為準
 * 雲端結構：books/{分享碼}            → { app, v, createdAt }
 *          books/{分享碼}/items/{key} → { k: 種類, j: 內容 JSON, u: 修改時間, d: 已刪除 }
 * ============================================================ */

/* Firebase 網頁設定：這組值本來就會出現在網頁裡（不是密碼），資料安全靠 Firestore 規則（firestore.rules） */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyADWVzWx_TeNNeRFKlqcHefC-LRjE-ouoc',
  authDomain: 'travel-notebook-share.firebaseapp.com',
  projectId: 'travel-notebook-share',
  storageBucket: 'travel-notebook-share.firebasestorage.app',
  messagingSenderId: '558631317407',
  appId: '1:558631317407:web:6ddf6b0528ab19ff2ad7aa',
};
const FB_SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';

const SYNC_ARR = { place: 'places', list: 'lists', drink: 'drinks', trip: 'trips', stop: 'stops', exp: 'expenses' };
const SYNC_NORM = {
  place: x => normPlace(x), list: x => normList(x), drink: x => normDrink(x),
  trip: x => normTrip(x), stop: x => normStop(x), exp: x => normExp(x),
};
const NEW_KINDS = new Set(['trip', 'stop', 'exp']);   // 要更新雲端規則才能寫入的種類
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 去掉容易看錯的 I、O、0、1
const CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/;
const MASS_DELETE = 5;   // 一次要刪掉這麼多筆時，視為本機資料遺失，改從雲端補回

const SY = {
  code: '', acked: {}, base: {},   // acked：雲端確認過的版本（存在本機）；base：目前認定兩邊一致的版本
  fs: null, db: null, unsub: null, remote: new Map(),
  flying: new Map(),   // 已送出、雲端畫面還沒反映的寫入：key → 版本
  ready: false, status: 'off', err: '', pending: false, inflight: 0, lastOk: 0,
  gen: 0, timer: 0, saveTimer: 0, renderTimer: 0, shown: '',
  nh: new Map(),   // 雲端版本 → 用這版 APP 正規化後的版本（快取）
  echoed: new Set(),   // 這次開啟已經補傳過完整版本的項目（被舊版 APP 拿掉欄位的）
  echoWarned: false,
  okDel: new Set(),    // 使用者自己刪掉的（例如刪除整趟旅程），不受「一次刪很多筆」的保護限制
  denied: new Set(),   // 雲端規則還不允許寫入的種類（規則還沒更新）
};
/* Google 用量（同一本筆記本的裝置一起計算） */
const SU = { unsub: null, docs: new Map(), ok: false, err: '', timer: 0, gen: 0, retryAt: 0 };

/* ---------- 小工具 ---------- */
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtCode = c => `${c.slice(0, 4)}-${c.slice(4)}`;
function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return [...b].map(x => CODE_ABC[x % 32]).join('');
}
/* 物件的 key 排序後再轉字串，內容相同就一定得到同一個字串 */
function canon(v) {
  if (Array.isArray(v)) return `[${v.map(x => (x === undefined ? 'null' : canon(x))).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}
function hash53(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
const syncKey = (kind, id) => `${kind}_${encodeURIComponent(id)}`;
/* 要上傳的內容：照片只在自己的裝置，不上傳 */
function syncJSON(it) { const { photos, ...rest } = it; return canon(rest); }

function syncErrText(e) {
  const c = e && e.code;
  if (c === 'permission-denied') return '雲端拒絕存取，請確認 Firestore 規則已發布';
  if (c === 'unavailable' || !navigator.onLine) return '目前連不上網路';
  if (c === 'resource-exhausted') return '今天的免費額度用完了，明天會自動恢復';
  return (e && e.message) || '未知的錯誤';
}

/* ---------- 載入 Firebase（只有開啟共用時才下載） ---------- */
let fbPromise = null;
function loadFB() {
  if (SY.fs) return Promise.resolve();
  if (!FIREBASE_CONFIG) return Promise.reject(new Error('雲端資料庫尚未設定'));
  if (!fbPromise) {
    fbPromise = (async () => {
      const [app, fs] = await Promise.all([import(FB_SDK + 'firebase-app.js'), import(FB_SDK + 'firebase-firestore.js')]);
      const fapp = app.initializeApp(FIREBASE_CONFIG);
      SY.db = fs.initializeFirestore(fapp, { localCache: fs.memoryLocalCache() });
      SY.fs = fs;
    })().catch(e => { fbPromise = null; throw e; });
  }
  return fbPromise;
}

/* ---------- 狀態 ---------- */
function saveSyncState(now) {
  clearTimeout(SY.saveTimer);
  const run = () => DB.set('sync', { code: SY.code, acked: SY.acked }).catch(e => console.error(e));
  if (now) return run();
  SY.saveTimer = setTimeout(run, 600);
}
function syncState() {
  if (!SY.code) return { cls: 'off', text: '未共用' };
  if (SY.status === 'error') return { cls: 'err', text: '同步失敗' };
  if (SY.status === 'offline') return { cls: 'off', text: '離線中' };
  if (!SY.ready) return { cls: 'busy', text: '連線中…' };
  if (SY.inflight || SY.pending) return { cls: 'busy', text: '同步中…' };
  return { cls: 'ok', text: '已同步' };
}
function setSyncStatus(st, err = '') {
  SY.status = st;
  SY.err = err;
  refreshSyncView();
}
/* 設定頁上的狀態有變才重畫 */
function refreshSyncView() {
  const s = syncState();
  const sig = s.text + SY.err;
  if (sig === SY.shown) return;
  SY.shown = sig;
  if (/^#\/(settings|join)/.test(location.hash)) softRender();
}
/* 對方的修改進來時重畫畫面，但不打斷正在輸入的內容 */
function softRender() {
  clearTimeout(SY.renderTimer);
  if (S.form) return;   // 編輯中的表單用自己的暫存，離開表單時就會重畫
  const a = document.activeElement;
  if (S.lb || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { SY.renderTimer = setTimeout(softRender, 1500); return; }
  render();
}

/* ---------- 連線與監聽 ---------- */
async function startSync() {
  if (!SY.code) return;
  stopListen();
  const g = SY.gen;
  SY.ready = false;
  SY.pending = false;
  SY.remote.clear();
  SY.flying.clear();
  SY.echoed.clear();
  SY.denied.clear();
  SY.base = { ...SY.acked };
  setSyncStatus('loading');
  try { await loadFB(); } catch (e) {
    if (g === SY.gen) setSyncStatus(navigator.onLine ? 'error' : 'offline', syncErrText(e));
    return;
  }
  if (g !== SY.gen) return;
  const { fs, db } = SY;
  SY.unsub = fs.onSnapshot(fs.collection(db, 'books', SY.code, 'items'), { includeMetadataChanges: true },
    snap => onSnap(snap, g),
    err => { if (g !== SY.gen) return; console.error(err); SY.unsub = null; setSyncStatus('error', syncErrText(err)); });
  startUsage();
}
function stopListen() {
  stopUsage();
  SY.gen++;
  if (SY.unsub) { try { SY.unsub(); } catch (e) { console.error(e); } }
  SY.unsub = null;
}
function onSnap(snap, g) {
  if (g !== SY.gen) return;
  for (const ch of snap.docChanges()) {
    const id = ch.doc.id;
    if (ch.type === 'removed') { SY.remote.delete(id); continue; }
    const d = ch.doc.data() || {};
    if (!SYNC_ARR[d.k]) continue;
    const j = d.d ? '' : String(d.j || '');
    const h = d.d ? null : hash53(j);
    SY.remote.set(id, { k: d.k, u: Number(d.u) || 0, j, h, local: !!(ch.doc.metadata && ch.doc.metadata.hasPendingWrites) });
    if (SY.flying.has(id) && SY.flying.get(id) === h) SY.flying.delete(id);
  }
  SY.pending = !!snap.metadata.hasPendingWrites;
  if (snap.metadata.fromCache) { setSyncStatus(SY.ready || !navigator.onLine ? 'offline' : 'loading'); return; }
  SY.ready = true;
  SY.lastOk = Date.now();
  setSyncStatus('ok');
  reconcile();
}

/* ---------- 比對本機與雲端 ---------- */
/* 雲端這筆用這版 APP 正規化後的版本。舊版 APP 不認得新欄位，會在正規化時拿掉；
 * 只差在這些欄位時當作一致，免得舊版把新版加的欄位蓋掉 */
function normHash(R) {
  if (SY.nh.has(R.h)) return SY.nh.get(R.h);
  let h = null;
  try { const it = SYNC_NORM[R.k] && SYNC_NORM[R.k]({ ...JSON.parse(R.j), photos: [] }); h = it ? hash53(syncJSON(it)) : null; } catch (e) { /* 壞掉的資料就當作不同 */ }
  SY.nh.set(R.h, h);
  return h;
}
/* 雲端這筆是不是舊版 APP 的「回音」：舊版收到新版的資料時，會拿掉不認得的欄位（例如完全不推薦）
 * 再傳回雲端。這種版本的內容、修改時間都跟本機一樣，只是少了欄位，不該拿來蓋掉本機 */
function isSubset(r, l) {
  if (Array.isArray(r)) return Array.isArray(l) && r.length === l.length && r.every((x, i) => isSubset(x, l[i]));
  if (r && typeof r === 'object') return !!l && typeof l === 'object' && !Array.isArray(l) && Object.keys(r).every(k => isSubset(r[k], l[k]));
  return r === l;
}
function isLossyEcho(R, lj) {
  try {
    const r = JSON.parse(R.j), l = JSON.parse(lj);
    return !!r && typeof r === 'object' && !!r.updatedAt && r.updatedAt === l.updatedAt && isSubset(r, l);
  } catch (e) { return false; }
}
function reconcile() {
  clearTimeout(SY.timer);
  if (!SY.code || !SY.ready || !S.data) return;
  const loc = new Map();
  for (const [kind, arr] of Object.entries(SYNC_ARR)) for (const it of S.data[arr]) loc.set(syncKey(kind, it.id), { kind, it });
  let pushes = [];
  const pulls = [];
  let ackDirty = false;
  for (const k of new Set([...loc.keys(), ...SY.remote.keys()])) {
    if (SY.flying.has(k)) continue;   // 等雲端反映剛送出的版本再比對，免得重複送出或被舊版蓋回
    const L = loc.get(k), R = SY.remote.get(k);
    if (SY.denied.has(L ? L.kind : R.k)) continue;   // 規則還沒更新：先不送，免得一直被拒絕
    const lj = L ? syncJSON(L.it) : '';
    const lv = L ? hash53(lj) : null;
    if (!R) { if (L) pushes.push({ k, kind: L.kind, lj, lv, u: L.it.updatedAt }); continue; }
    if (lv === R.h || (lv !== null && R.h !== null && lv === normHash(R))) {
      SY.base[k] = R.h;
      if (!R.local && SY.acked[k] !== R.h) { SY.acked[k] = R.h; ackDirty = true; }
      continue;
    }
    if (lv !== null && R.h !== null && isLossyEcho(R, lj)) {
      // 保留本機的完整版本。每次開啟最多補傳一次，免得跟還開著的舊版 APP 來回互蓋
      SY.base[k] = lv;
      if (!SY.echoed.has(k)) { SY.echoed.add(k); pushes.push({ k, kind: L.kind, lj, lv, u: L.it.updatedAt }); }
      else if (!SY.echoWarned) { SY.echoWarned = true; toast('共用的另一台裝置還在用舊版 APP，會把新欄位（例如完全不推薦）拿掉。已保留你這邊的資料；請對方把 APP 完全關掉再打開', 9000); }
      continue;
    }
    let act;
    if (!(k in SY.base)) act = lv === null ? 'pull' : 'both';   // 第一次比對（剛加入）：兩邊都有就比修改時間
    else {
      const lc = lv !== SY.base[k], rc = R.h !== SY.base[k];
      act = lc && !rc ? 'push' : !lc && rc ? 'pull' : 'both';
    }
    if (act === 'both') act = L && (Number(L.it.updatedAt) || 0) > R.u ? 'push' : 'pull';
    if (act === 'push') pushes.push({ k, kind: L ? L.kind : R.k, lj, lv, u: L ? L.it.updatedAt : 0 });
    else pulls.push({ k, L, R });
  }
  // 保護：一次要刪很多筆，多半是本機資料不見了，不把刪除傳上去，改從雲端補回
  const dels = pushes.filter(p => p.lv === null && !SY.okDel.has(p.k));
  if (dels.length >= MASS_DELETE) {
    console.warn('共用：略過大量刪除', dels.length);
    for (const p of dels) pulls.push({ k: p.k, L: null, R: SY.remote.get(p.k) });
    pushes = pushes.filter(p => p.lv !== null || SY.okDel.has(p.k));
  }
  if (pulls.length) applyPulls(pulls);
  for (const p of pushes) writeItem(p);
  if (ackDirty) saveSyncState();
}
function writeItem({ k, kind, lj, lv, u }) {
  const { fs, db, code } = SY;
  SY.base[k] = lv;
  SY.flying.set(k, lv);
  const data = lv === null ? { k: kind, j: '', u: Date.now(), d: true } : { k: kind, j: lj, u: Number(u) || Date.now(), d: false };
  SY.inflight++;
  refreshSyncView();
  Promise.resolve().then(() => fs.setDoc(fs.doc(db, 'books', code, 'items', k), data))
    .then(() => { if (SY.code === code) { SY.acked[k] = lv; saveSyncState(); if (lv === null) SY.okDel.delete(k); } })
    .catch(e => {
      console.error(e);
      if (SY.code !== code) return;
      if (SY.flying.get(k) === lv) SY.flying.delete(k);
      if (SY.base[k] === lv) { if (k in SY.acked) SY.base[k] = SY.acked[k]; else delete SY.base[k]; }
      if (e && e.code === 'permission-denied' && NEW_KINDS.has(kind)) {
        // 地點等其他資料照常同步，只有旅遊手冊先停下來，等規則更新
        if (!SY.denied.size) toast('旅遊手冊還沒辦法共用：Firebase 的雲端規則要更新（設定 → 共用筆記本有說明）', 6000);
        SY.denied.add(kind);
        SY.shown = '';
        refreshSyncView();
        return;
      }
      setSyncStatus('error', syncErrText(e));
    })
    .finally(() => { if (SY.code === code && SY.flying.get(k) === lv) SY.flying.delete(k); SY.inflight = Math.max(0, SY.inflight - 1); refreshSyncView(); });
}
function applyPulls(pulls) {
  let n = 0;
  for (const { k, L, R } of pulls) {
    if (!R) continue;
    const arr = S.data[SYNC_ARR[R.k]];
    const idx = L ? arr.indexOf(L.it) : -1;
    if (R.h === null) {
      if (idx >= 0) { arr.splice(idx, 1); for (const ph of L.it.photos || []) DB.delPhoto(ph).catch(() => {}); n++; }
    } else {
      let obj = null;
      try { obj = JSON.parse(R.j); } catch (e) { console.error(e); }
      const it = obj && typeof obj === 'object' ? SYNC_NORM[R.k]({ ...obj, photos: L ? L.it.photos : [] }) : null;
      if (!it) continue;
      if (idx >= 0) arr[idx] = it; else arr.push(it);
      n++;
    }
    SY.base[k] = R.h;
    if (!R.local) SY.acked[k] = R.h;
  }
  saveSyncState();
  if (!n) return;
  save();
  toast(`🔄 已同步 ${n} 筆共用的更新`);
  softRender();
}

/* ---------- Google 用量：同一本筆記本的裝置一起計算 ----------
 * 每台裝置只寫自己那一筆（books/{分享碼}/usage/{裝置代號}），不會互相蓋掉；大家的加起來就是總用量。
 * 雲端規則還沒更新時讀寫都會被拒絕，這時只算自己這台，不影響地點的同步 */
function startUsage() {
  stopUsage();
  if (!SY.code || !SY.fs) return;
  const { fs, db, code } = SY;
  const g = SU.gen;
  SU.retryAt = Date.now();
  SU.unsub = fs.onSnapshot(fs.collection(db, 'books', code, 'usage'),
    snap => {
      if (g !== SU.gen) return;
      const first = !SU.ok;
      SU.ok = true;
      SU.err = '';
      SU.docs = new Map(snap.docs.map(d => [d.id, d.data() || {}]));
      if (first) pushUsage(0);
      usageChanged();
    },
    err => {
      if (g !== SU.gen) return;
      console.warn('共用用量：', err && err.code, err);
      SU.unsub = null;
      SU.ok = false;
      SU.err = err && err.code === 'permission-denied' ? 'rules' : 'other';
      usageChanged();
    });
}
function stopUsage() {
  SU.gen++;
  clearTimeout(SU.timer);
  if (SU.unsub) { try { SU.unsub(); } catch (e) { console.error(e); } }
  SU.unsub = null;
  SU.ok = false;
  SU.err = '';
  SU.docs = new Map();
}
/* 把這台的本月用量寫上去（連續查詢時合併成一次） */
function pushUsage(delay = 3000) {
  clearTimeout(SU.timer);
  if (!SY.code || !SY.fs || !SU.ok) return;
  const code = SY.code;
  SU.timer = setTimeout(() => {
    if (SY.code !== code || !SU.ok) return;
    const doc = gUsageDoc();
    if (!doc) return;
    const { dev, ...data } = doc;
    const prev = SU.docs.get(dev);
    if (!prev && !['text', 'near', 'details', 'ac'].some(f => data[f] > 0)) return;   // 還沒用過就不用建
    SY.fs.setDoc(SY.fs.doc(SY.db, 'books', code, 'usage', dev), data)
      .catch(e => console.warn('共用用量上傳失敗', e && e.code, e));
  }, delay);
}
function usageChanged() { if (location.hash === '#/settings') softRender(); }

/* ---------- 對外介面 ---------- */
const SYNC = {
  get on() { return !!SY.code; },
  /* 共用用量：off（沒共用）、loading、ok、rules（雲端規則還沒更新）、other（暫時讀不到） */
  get usageState() { return !SY.code ? 'off' : SU.ok ? 'ok' : SU.err || 'loading'; },
  usageDocs() { return SU.ok ? SU.docs : new Map(); },
  usagePush() { pushUsage(); },
  /* 設定頁打開時：之前被拒絕或讀不到，過 30 秒以上就再試一次（例如剛更新完規則） */
  usageRetry() { if (SY.code && SY.fs && SU.err && Date.now() - SU.retryAt > 30000) startUsage(); },
  get available() { return !!(FIREBASE_CONFIG || SY.fs); },
  get code() { return SY.code; },
  async init() {
    let st = null;
    try { st = await DB.get('sync'); } catch (e) { console.error(e); }
    if (st && CODE_RE.test(st.code)) {
      SY.code = st.code;
      SY.acked = st.acked && typeof st.acked === 'object' ? st.acked : {};
      startSync();
    }
    window.addEventListener('online', () => { if (SY.code && SY.status === 'error') startSync(); });
  },
  /* 本機資料存檔後呼叫：稍等一下再一起上傳 */
  schedule() { if (!SY.code) return; clearTimeout(SY.timer); SY.timer = setTimeout(reconcile, 800); },
  now() { if (SY.code) reconcile(); },
  async exists(code) {
    await loadFB();
    const { fs, db } = SY;
    return (await fs.getDocFromServer(fs.doc(db, 'books', code))).exists();
  },
  async create() {
    await loadFB();
    const { fs, db } = SY;
    for (let i = 0; i < 4; i++) {
      const code = newCode();
      const ref = fs.doc(db, 'books', code);
      if ((await fs.getDocFromServer(ref)).exists()) continue;
      await fs.setDoc(ref, { app: 'travel-notebook', v: 1, createdAt: Date.now() });
      await SYNC.join(code);
      return code;
    }
    throw new Error('無法產生分享碼，請再試一次');
  },
  async join(code) {
    stopListen();
    SY.code = code;
    SY.acked = {};
    SY.lastOk = 0;
    await saveSyncState(true);
    startSync();
  },
  async stop() {
    stopListen();
    clearTimeout(SY.timer);
    SY.code = '';
    SY.acked = {};
    SY.base = {};
    SY.remote.clear();
    SY.flying.clear();
    SY.ready = false;
    SY.inflight = 0;
    setSyncStatus('off');
    await saveSyncState(true);
  },
  retry() { startSync(); },
  /* 使用者自己刪掉的項目（例如刪除整趟旅程時一起刪的行程、花費）：照常把刪除同步出去 */
  allowDelete(keys) { for (const k of keys) SY.okDel.add(k); },
};

/* ---------- 畫面 ---------- */
function syncCardHTML() {
  if (!SYNC.available) return '';
  const note = '<p class="muted small">照片、行李清單範本和 Google 金鑰只留在自己的手機，不會共用。</p>';
  if (!SY.code) {
    return `<section class="card pad sync-card">
      <h3 class="card-title">${icon('people')} 共用筆記本</h3>
      <p class="muted small">跟另一個人用同一組分享碼，就能一起新增、修改地點、行李清單、旅遊手冊（行程、記帳）和手搖評價，兩邊的手機會自動同步。</p>
      <div class="btn-row">
        <button class="btn primary" data-act="syncCreate">建立分享碼</button>
        <button class="btn ghost" data-act="syncJoin">輸入分享碼</button>
      </div>${note}</section>`;
  }
  const s = syncState();
  const last = SY.lastOk ? new Date(SY.lastOk).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) : '';
  return `<section class="card pad sync-card">
    <h3 class="card-title">${icon('people')} 共用筆記本 <span class="sync-state ${s.cls}">${s.text}</span></h3>
    <button class="share-code" data-act="syncShare" aria-label="分享碼 ${fmtCode(SY.code)}，點一下傳給對方">${fmtCode(SY.code)}</button>
    <p class="muted small">請對方在「設定 → 共用筆記本 → 輸入分享碼」輸入這組碼。拿到分享碼的人都能看到、修改共用的資料，請只傳給信任的人。</p>
    ${SY.status === 'error' ? `<p class="sync-err">${icon('warn')} ${esc(SY.err)}</p>` : ''}
    ${SY.status === 'offline' ? '<p class="sync-err off">目前離線，連上網路後會自動同步。</p>' : ''}
    ${SY.denied.size ? '<p class="sync-err">' + icon('warn') + ' 旅遊手冊還沒辦法共用：Firebase 的 Firestore 規則要更新成新版（專案裡的 firestore.rules），發布後按「重試」。其他資料照常同步。</p>' : ''}
    <div class="btn-row">
      <button class="btn primary" data-act="syncShare">${I.share} 傳給對方</button>
      ${SY.status === 'error' || SY.denied.size ? `<button class="btn ghost" data-act="syncRetry">${I.refresh} 重試</button>` : ''}
      <button class="btn ghost" data-act="syncStop">停止共用</button>
    </div>
    ${last ? `<p class="muted small">最後同步：${last}</p>` : ''}${note}</section>`;
}
function viewJoin(raw) {
  const code = normCode(raw);
  const base = { title: '加入共用筆記本', back: '#/settings', tab: 'settings' };
  if (!SYNC.available) return { ...base, body: '<div class="empty">' + art('cloud', 'empty-art') + '<h2>共用功能還沒開放</h2><a class="btn primary" href="#/settings">回設定</a></div>' };
  if (!CODE_RE.test(code)) return { ...base, body: '<div class="empty">' + art('compass', 'empty-art') + '<h2>分享碼不太對</h2><p>分享碼是 8 個英文字母或數字，請再確認一次。</p><a class="btn primary" href="#/settings">回設定</a></div>' };
  const same = SY.code === code;
  return { ...base, body: `<section class="card pad sync-card center">
    ${art('notebook', 'empty-art')}
    <p>${same ? '你已經在共用這本筆記本了' : '有人邀請你一起使用旅遊筆記本'}</p>
    <div class="share-code">${fmtCode(code)}</div>
    ${same ? '<div class="btn-row center"><a class="btn primary" href="#/settings">回設定</a></div>' : `
    <p class="muted small">加入後，你們可以一起新增、修改地點、行李清單、旅遊手冊和手搖評價。</p>
    <div class="btn-row center"><button class="btn primary" data-act="syncJoinGo" data-code="${code}">加入</button></div>
    <p class="muted small">iPhone 如果已經把 APP 加到主畫面，請改從主畫面打開 APP，在「設定 → 共用筆記本」輸入分享碼（Safari 和主畫面 APP 的資料是分開的）。</p>`}
  </section>` };
}
function dataSummary() {
  const d = S.data;
  return [[d.places.length, '個地點'], [d.lists.length, '份行李清單'], [d.trips.length, '本旅遊手冊'], [d.drinks.length, '杯手搖']].filter(x => x[0]).map(x => x.join(' ')).join('、');
}
async function joinFlow(code) {
  if (SY.code === code) { toast('已經在共用這本筆記本了'); go('#/settings'); return; }
  toast('確認分享碼中…');
  let ok = false;
  try { ok = await SYNC.exists(code); } catch (e) { console.error(e); toast('無法確認分享碼：' + syncErrText(e), 4000); return; }
  if (!ok) { toast('找不到這組分享碼，請確認有沒有打錯', 4000); return; }
  const sum = dataSummary();
  const msg = `加入後會跟對方共用地點、行李清單、旅遊手冊和手搖評價。${sum ? `<br>你手機上的 ${sum}也會加進去，對方看得到。` : ''}${SY.code ? `<br>目前的共用（${fmtCode(SY.code)}）會停止。` : ''}`;
  if (!(await confirmDialog(msg, { title: `加入 ${fmtCode(code)}`, ok: '加入' }))) return;
  await SYNC.join(code);
  toast('已加入，正在同步…');
  if (location.hash === '#/settings') rerender(); else go('#/settings');
}

const SYNC_ACT = {
  async syncCreate() {
    const sum = dataSummary();
    if (!(await confirmDialog(`會產生一組分享碼${sum ? `，並把這支手機的 ${sum}上傳到雲端` : ''}。<br>把分享碼傳給對方，對方輸入後就能一起看、一起改。`, { title: '建立分享碼', ok: '建立' }))) return;
    toast('建立中…');
    try { await SYNC.create(); } catch (e) { console.error(e); toast('建立失敗：' + syncErrText(e), 4000); return; }
    toast('分享碼建立好了，按「傳給對方」寄給要一起用的人', 4000);
    rerender();
  },
  async syncJoin() {
    const raw = await promptDialog('輸入分享碼', '', '例：K7QM-4XPA');
    if (raw == null || !raw) return;
    const code = normCode(raw);
    if (!CODE_RE.test(code)) { toast('分享碼是 8 個英文字母或數字，請再確認一次', 4000); return; }
    await joinFlow(code);
  },
  syncJoinGo: el => joinFlow(el.dataset.code),
  async syncShare() {
    if (!SY.code) return;
    const url = `${location.origin}${location.pathname}#/join/${SY.code}`;
    await shareText('旅遊筆記本分享碼', `一起用「旅遊筆記本」記錄想去的地方吧！\n分享碼：${fmtCode(SY.code)}\n\n點這個連結加入：\n${url}\n\n或在 APP 的「設定 → 共用筆記本 → 輸入分享碼」輸入。`);
  },
  async syncStop() {
    if (!(await confirmDialog('這支手機會保留目前的資料，但之後兩邊的修改不會再同步。<br>分享碼還是有效，之後可以再輸入加入。', { title: '停止共用', ok: '停止共用', danger: true }))) return;
    await SYNC.stop();
    toast('已停止共用');
    rerender();
  },
  syncRetry() { SYNC.retry(); toast('重新連線中…'); },
};
