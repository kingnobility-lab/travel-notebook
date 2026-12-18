'use strict';
/* ============================================================
 * 本機儲存：IndexedDB（主要資料 + 照片）
 * 若瀏覽器不支援（例如部分無痕模式），退回 localStorage + 記憶體
 * ============================================================ */
const DB = (() => {
  const NAME = 'travel-notebook';
  let db = null;
  let fallback = false;
  const memPhotos = new Map();

  function open() {
    return new Promise(resolve => {
      try {
        const r = indexedDB.open(NAME, 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
          if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
        };
        r.onsuccess = () => { db = r.result; resolve(true); };
        r.onerror = () => { fallback = true; resolve(false); };
        r.onblocked = () => { fallback = true; resolve(false); };
      } catch (e) {
        fallback = true;
        resolve(false);
      }
    });
  }

  function req(store, mode, op) {
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const r = op(t.objectStore(store));
      t.oncomplete = () => resolve(r ? r.result : undefined);
      t.onerror = t.onabort = () => reject(t.error);
    });
  }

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
      if (fallback) { memPhotos.set(id, blob); return; }
      return req('photos', 'readwrite', s => s.put(blob, id));
    },
    async delPhoto(id) {
      if (fallback) { memPhotos.delete(id); return; }
      return req('photos', 'readwrite', s => s.delete(id));
    },
    async photoKeys() {
      if (fallback) return [...memPhotos.keys()];
      return req('photos', 'readonly', s => s.getAllKeys());
    },
    async clearAll() {
      if (fallback) { localStorage.removeItem(NAME + ':data'); memPhotos.clear(); return; }
      await req('kv', 'readwrite', s => s.clear());
      await req('photos', 'readwrite', s => s.clear());
    },
  };
})();
