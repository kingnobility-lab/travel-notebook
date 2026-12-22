'use strict';
/* ============================================================
 * 本機儲存：IndexedDB（主要資料 + 照片）
 * 若瀏覽器不支援（例如部分無痕模式），退回 localStorage + 記憶體
 *
 * 原則：讀不到 ≠ 沒有資料。讀取失敗一定要丟出錯誤，由啟動流程停下來，
 * 不可以當成空的筆記本繼續用（存檔時會把原本的資料蓋掉）
 * ============================================================ */
const DB = (() => {
  const NAME = 'travel-notebook';
  let db = null;
  let fallback = false;
  const memPhotos = new Map();
  const memThumbs = new Map();
  const TH = 'th:';   // 縮圖放在 kv，鍵是 th:照片代號
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* 開一次資料庫。iPhone 偶爾會卡住不回應，超過時間就當失敗，讓外面再試 */
  function connect(ms = 4000) {
    return new Promise((resolve, reject) => {
      let over = false;
      const fail = e => { if (!over) { over = true; clearTimeout(tm); reject(e || new Error('資料庫打不開')); } };
      const tm = setTimeout(() => fail(new Error('資料庫沒有回應')), ms);
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
      };
      r.onsuccess = () => {
        const d = r.result;
        if (over) { d.close(); return; }
        over = true;
        clearTimeout(tm);
        d.onclose = () => { if (db === d) db = null; };            // 系統把連線收走：下次要用時重開
        d.onversionchange = () => { d.close(); if (db === d) db = null; };
        db = d;
        resolve(d);
      };
      r.onerror = () => fail(r.error);
      r.onblocked = () => fail(new Error('資料庫被其他分頁占用'));
    });
  }
  let connecting = null;
  const ready = () => (db ? Promise.resolve(db) : connecting || (connecting = connect().finally(() => { connecting = null; })));

  async function open() {
    for (const ms of [0, 300, 1000]) {
      if (ms) await wait(ms);
      try { await ready(); return true; } catch (e) { console.warn('開啟資料庫失敗', e); }
    }
    fallback = true;
    return false;
  }

  function run(d, stores, mode, op) {
    return new Promise((resolve, reject) => {
      const t = d.transaction(stores, mode);
      const r = op(t);
      t.oncomplete = () => resolve(r ? r.result : undefined);
      t.onerror = t.onabort = () => reject(t.error || new Error('資料庫讀寫失敗'));
    });
  }
  /* 手機從背景切回來時，連線可能已經斷了：重新連線再做一次（每個動作重做都不影響結果） */
  async function tx(stores, mode, op) {
    const d = await ready();
    try { return await run(d, stores, mode, op); } catch (e) {
      if (e && e.name === 'QuotaExceededError') throw e;
      console.warn('資料庫重新連線', e);
      if (db === d) { db = null; try { d.close(); } catch (_) { /* 已經關了 */ } }
      return run(await ready(), stores, mode, op);
    }
  }
  const req = (store, mode, op) => tx(store, mode, t => op(t.objectStore(store)));

  return {
    open,
    get isFallback() { return fallback; },
    async get(key) {
      if (fallback) { const v = localStorage.getItem(NAME + ':' + key); return v ? JSON.parse(v) : undefined; }
      return req('kv', 'readonly', s => s.get(key));
    },
    async set(key, value) {
      if (fallback) { localStorage.setItem(NAME + ':' + key, JSON.stringify(value)); return; }
      return req('kv', 'readwrite', s => s.put(value, key));
    },
    async getPhoto(id) {
      if (fallback) return memPhotos.get(id);
      return req('photos', 'readonly', s => s.get(id));
    },
    async putPhoto(id, blob) {
      memThumbs.delete(id);
      if (fallback) { memPhotos.set(id, blob); return; }
      await tx(['photos', 'kv'], 'readwrite', t => { t.objectStore('photos').put(blob, id); t.objectStore('kv').delete(TH + id); });
    },
    async delPhoto(id) {
      memThumbs.delete(id);
      if (fallback) { memPhotos.delete(id); return; }
      await tx(['photos', 'kv'], 'readwrite', t => { t.objectStore('photos').delete(id); t.objectStore('kv').delete(TH + id); });
    },
    /* 縮圖：列表用的小張照片，第一次看到時才做，跟著原圖一起刪除 */
    async getThumb(id) {
      if (fallback) return memThumbs.get(id);
      return req('kv', 'readonly', s => s.get(TH + id));
    },
    async putThumb(id, blob) {
      if (fallback) { memThumbs.set(id, blob); return; }
      await tx(['photos', 'kv'], 'readwrite', t => {   // 原圖還在才存，免得留下沒人用的縮圖
        const k = t.objectStore('photos').getKey(id);
        k.onsuccess = () => { if (k.result !== undefined) t.objectStore('kv').put(blob, TH + id); };
      });
    },
    async photoKeys() {
      if (fallback) return [...memPhotos.keys()];
      return req('photos', 'readonly', s => s.getAllKeys());
    },
    async clearAll() {
      if (fallback) { localStorage.removeItem(NAME + ':data'); memPhotos.clear(); memThumbs.clear(); return; }
      await req('kv', 'readwrite', s => s.clear());
      await req('photos', 'readwrite', s => s.clear());
    },
  };
})();
