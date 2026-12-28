'use strict';
/* ============================================================
 * 旅遊筆記本 — 主程式
 * 純前端單頁 APP：hash 路由 + 事件委派 + IndexedDB 儲存
 * ============================================================ */

/* ---------- 工具 ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clone = o => JSON.parse(JSON.stringify(o));
const fmtNum = n => Number(n || 0).toLocaleString('zh-TW');
const fmtDate = s => (s ? s.replace(/-/g, '/') : '');
const fmtShort = s => { if (!s) return ''; const [, m, d] = s.split('-'); return `${Number(m)}/${Number(d)}`; };
const isVisited = p => p.status === 'visited';
const catOf = id => CATEGORY_MAP[id] || CATEGORY_MAP.other;
const RATING_WORDS = ['', '不推薦', '普通', '還不錯', '很推薦', '必去！'];
const MAX_PHOTOS = 12;

function normUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; }
}
function daysBetween(a, b) {
  if (!a || !b) return 0;
  const d = Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  return d >= 0 ? d + 1 : 0;
}
function daysUntil(a) {
  if (!a) return null;
  return Math.round((new Date(a + 'T00:00:00') - new Date(localDate() + 'T00:00:00')) / 864e5);
}
/* 時間＋幾天前，例如「2026/12/20 14:05（3 天前）」 */
function whenText(ts) {
  const d = new Date(ts), n = -daysUntil(localDate(d));
  return `${fmtDate(localDate(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}（${n <= 0 ? '今天' : n === 1 ? '昨天' : `${n} 天前`}）`;
}
function setPath(obj, path, val) {
  const ks = path.split('.');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { o = o[ks[i]]; if (o == null) return; }
  o[ks[ks.length - 1]] = val;
}
function readVal(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.type === 'number') return el.value === '' ? null : Number(el.value);
  return el.value;
}
function flagOf(code) {
  if (!/^[A-Z]{2}$/.test(code || '')) return '🏳️';
  return String.fromCodePoint(...[...code].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65));
}
function countryInfo(code) {
  if (!code) return { code: '', name: '未分類', en: '', continent: 'other', flag: '🏳️' };
  const c = COUNTRY_MAP[code];
  if (c) return { ...c, flag: flagOf(code) };
  const name = code.startsWith('X:') ? code.slice(2) : code;
  return { code, name, en: '', continent: 'other', flag: '🏳️' };
}
function resolveCountry(text) {
  const t = String(text || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').replace(/臺/g, '台').trim();
  if (!t) return '';
  const low = t.toLowerCase();
  const hit = COUNTRIES.find(c => c.name === t || c.en.toLowerCase() === low || c.code.toLowerCase() === low)
    || COUNTRIES.find(c => c.name.replace(/（.*）/, '') === t);
  return hit ? hit.code : 'X:' + t;
}
const countryText = code => (code ? countryInfo(code).name : '');
function regionOptions(code) {
  const set = new Set();
  if (code && REGION_SUGGEST[code]) REGION_SUGGEST[code].split(',').forEach(r => set.add(r));
  S.data.places.filter(p => p.country === code && p.region).forEach(p => set.add(p.region));
  return [...set].map(r => `<option value="${esc(r)}"></option>`).join('');
}

function districtOptions(code, region) {
  const r = String(region || '').trim();
  const set = new Set(S.data.places.filter(p => p.country === code && p.district && (!r || p.region === r)).map(p => p.district));
  return [...set].map(d => `<option value="${esc(d)}"></option>`).join('');
}
/* 從地址判斷「區」，例如「407台灣臺中市西屯區…」→「西屯區」。支援台灣、日本、韓國、中國的中文地址 */
function bareArea(s) {
  const full = String(s || '').replace(/臺/g, '台');
  const cut = full.replace(/(特別自治市|特別市|廣域市|都|府|縣|県|道|市|區|区|省|州|郡)$/, '');
  return cut.length >= 2 ? cut : full;   // 「京都」「東區」不能切成一個字
}
function sameArea(a, b) { return !!a && !!b && (a === b || bareArea(a) === bareArea(b)); }
function districtFromAddress(code, address, region) {
  const a = String(address || '').replace(/臺/g, '台').replace(/県/g, '縣').replace(/区/g, '區');
  let m = null;
  if (code === 'TW') {
    m = a.match(/(?:台北|新北|桃園|台中|台南|高雄|基隆|新竹|嘉義)市\s*([^\d\s,，區]{1,3}區)/)
      || a.match(/(?:新竹|苗栗|彰化|南投|雲林|嘉義|屏東|宜蘭|花蓮|台東|澎湖|金門|連江)縣\s*([^\d\s,，]{1,3}?[鄉鎮市])/);
  } else if (code === 'JP' || code === 'KR' || code === 'CN') {
    m = a.match(/(?:東京都|市)\s*([^市\d\s,，區]{1,5}區)/);
    if (!m && code === 'JP') m = a.match(/(?:東京都|北海道|府|縣)\s*([^\d\s,，]{1,6}?市市?)/);
    if (!m && code === 'KR') m = a.match(/道\s*([^\d\s,，]{1,6}?[市郡])/);
  }
  return m && !sameArea(m[1], region) ? m[1] : '';
}

/* ---------- 圖示（SVG） ---------- */
const svg = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  globe: svg('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'),
  pin: svg('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'),
  cup: svg('<path d="M6 8h12l-1.4 12.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z"/><path d="M5 8h14"/><path d="m12 8 1.5-6H16"/><path d="M10 18h.01M14 18h.01M12 15.5h.01"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  luggage: svg('<path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2"/><path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14"/><path d="M10 20h4"/><circle cx="16" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  gift: svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  chevR: svg('<path d="m9 18 6-6-6-6"/>'),
  chevD: svg('<path d="m6 9 6 6 6-6"/>'),
  up: svg('<path d="m18 15-6-6-6 6"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  ext: svg('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
  menu: svg('<path d="M3 6h18M3 12h18M3 18h18"/>'),
  more: svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  camera: svg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'),
  share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>'),
  eye: svg('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>'),
  download: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'),
  upload: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>'),
  refresh: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
  calendar: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  layers: svg('<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>'),
  map: svg('<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'),
};

/* ---------- 狀態與儲存 ---------- */
const S = {
  data: null,
  form: null,
  sheet: null,
  sheetResolve: null,
  lb: null,
  installEvt: null,
  scroll: {},
  ui: {
    countryQ: '',
    openDays: [],   // 足跡頁「哪天有開」選的星期（0＝星期日）
    dayBar: false,  // 國家、城市頁要不要顯示星期列（按「清除」或回首頁沒選星期時收起）
    pf: { q: '', status: 'all', cat: 'all', country: 'all', sort: 'recent', rec: false },
    cf: { status: 'all', cat: 'all', q: '', tags: [] },   // 城市頁的條件；tags：點選的關鍵字（plain 過的）
    cfCode: null,
    mode: 'travel',
    drinkQ: '',
    df: { q: '', v: 'all', sort: 'recent' },
    tripDay: {},        // 旅遊手冊：每趟旅程目前看的是哪一天
    spotScope: 'city',  // 打卡地點：只看這座城市或整個國家
    lastPayer: {},      // 記帳：上次選的付款人
    collapsed: {},
    dw: null,           // 抽獎頁的條件和結果（draw.js 的 drawState）
    subOpen: {},        // 城市頁：哪些大地點的子地點是展開的
    subQ: { sig: '', open: {} },   // 篩選中的展開、收合另外記；條件一變就重來，清除篩選後回到上面那份
    infoOpen: {},       // 地點頁：有子地點時，下面的資訊、評分、評論先收起來；這裡記哪些有打開
    hideDone: false,
    listEdit: null,
    focus: null,
  },
};

let saveTimer = null;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 250); }
async function flush() {
  clearTimeout(saveTimer);
  try { await DB.set('data', S.data); } catch (e) { console.error(e); toast('儲存失敗：' + e.message); }
  SYNC.schedule();
}
const touch = o => { if (o) o.updatedAt = Date.now(); save(); };

const placeById = id => S.data.places.find(p => p.id === id);
const listById = id => S.data.lists.find(l => l.id === id);
const tplById = id => S.data.templates.find(t => t.id === id);
const allPhotoIds = () => [...new Set([...S.data.places, ...S.data.drinks].flatMap(x => x.photos))];

/* ---------- 資料正規化 ---------- */
function normPlace(p) {
  if (!p || typeof p !== 'object' || !p.name) return null;
  const num = (v, lo, hi) => { const n = Math.round(Number(v) || 0); return Math.max(lo, Math.min(hi, n)); };
  return {
    id: String(p.id || uid()),
    name: String(p.name),
    status: p.status === 'visited' ? 'visited' : 'wishlist',
    category: CATEGORY_MAP[p.category] ? p.category : 'other',
    country: String(p.country || ''),
    region: String(p.region || ''),
    // 舊資料沒有「區」：依地址補上；使用者自己清空的（空字串）則保留
    district: p.district != null ? String(p.district)
      : districtFromAddress(p.country, p.address || (p.google && p.google.address), p.region),
    within: String(p.within || '').trim(),   // 子地點：在哪個大地點裡面（例如大慶夜市）
    address: String(p.address || ''),
    mapsUrl: normUrl(p.mapsUrl),
    rating: !p.recommend && p.notRec ? 0 : num(p.rating, 0, 5),   // 完全不推薦＝0 星
    recommend: !!p.recommend,
    notRec: !p.recommend && !!p.notRec,   // 👎 完全不推薦（跟推薦只能選一個）
    visitDate: String(p.visitDate || ''),
    notes: String(p.notes || ''),
    price: num(p.price, 0, 4),
    tags: Array.isArray(p.tags) ? p.tags.map(String).filter(Boolean) : [],
    extRatings: Array.isArray(p.extRatings) ? p.extRatings.filter(r => r && typeof r === 'object').map(r => ({
      platform: PLATFORM_MAP[r.platform] ? r.platform : 'other',
      label: String(r.label || ''),
      rating: r.rating === '' || r.rating == null || isNaN(Number(r.rating)) ? null : Number(r.rating),
      max: Number(r.max) || (PLATFORM_MAP[r.platform] || PLATFORM_MAP.other).max,
      count: Number(r.count) || 0,
      url: normUrl(r.url),
    })) : [],
    photos: Array.isArray(p.photos) ? p.photos.map(String) : [],
    lodging: p.lodging && typeof p.lodging === 'object' ? {
      price: String(p.lodging.price || ''), platform: String(p.lodging.platform || ''),
      checkIn: String(p.lodging.checkIn || ''), checkOut: String(p.lodging.checkOut || ''), room: String(p.lodging.room || ''),
    } : null,
    google: p.google && typeof p.google === 'object' ? p.google : null,
    createdAt: Number(p.createdAt) || Date.now(),
    updatedAt: Number(p.updatedAt) || Date.now(),
  };
}
function normItems(items, withCheck) {
  return (Array.isArray(items) ? items : []).filter(Boolean).map(it => {
    if (typeof it === 'string') it = { text: it };
    const o = { id: String(it.id || uid()), text: String(it.text ?? it.t ?? ''), qty: Math.max(1, Number(it.qty ?? it.q) || 1) };
    if (withCheck) o.checked = !!it.checked; else o.perDay = !!(it.perDay ?? it.d);
    return o;
  }).filter(i => i.text);
}
function normCats(cats, withCheck) {
  return (Array.isArray(cats) ? cats : []).filter(Boolean).map(c => ({
    id: String(c.id || uid()), name: String(c.name || '未命名分類'), items: normItems(c.items, withCheck),
  }));
}
function normList(l) {
  if (!l || typeof l !== 'object') return null;
  return {
    id: String(l.id || uid()), name: String(l.name || '我的旅行'), country: String(l.country || ''),
    startDate: String(l.startDate || ''), endDate: String(l.endDate || ''), notes: String(l.notes || ''),
    categories: normCats(l.categories, true),
    createdAt: Number(l.createdAt) || Date.now(), updatedAt: Number(l.updatedAt) || Date.now(),
  };
}
function normTpl(t) {
  if (!t || typeof t !== 'object') return null;
  return { id: String(t.id || uid()), name: String(t.name || '未命名範本'), icon: String(t.icon || '🧳'), categories: normCats(t.categories, false) };
}
const defaultTemplates = () => DEFAULT_TEMPLATES_RAW.map(normTpl);
function normalizeData(d) {
  d = d && typeof d === 'object' ? d : {};
  return {
    version: 1,
    places: (Array.isArray(d.places) ? d.places : []).map(normPlace).filter(Boolean),
    lists: (Array.isArray(d.lists) ? d.lists : []).map(normList).filter(Boolean),
    drinks: (Array.isArray(d.drinks) ? d.drinks : []).map(normDrink).filter(Boolean),
    trips: (Array.isArray(d.trips) ? d.trips : []).map(normTrip).filter(Boolean),
    stops: (Array.isArray(d.stops) ? d.stops : []).map(normStop).filter(Boolean),
    expenses: (Array.isArray(d.expenses) ? d.expenses : []).map(normExp).filter(Boolean),
    templates: Array.isArray(d.templates) ? d.templates.map(normTpl).filter(Boolean) : defaultTemplates(),
    settings: { googleKey: '', lastBackup: 0, ...(d.settings && typeof d.settings === 'object' ? d.settings : {}) },
  };
}

/* 備份裡編號（id）重複的地點：同一個地點留比較新的；不同地點就給後面那個新編號，旅遊手冊裡指到它的一起改。
 * 新編號是固定的，同一份備份再匯入一次也不會越來越多 */
function splitDupIds(d) {
  const by = new Map(), used = new Set(d.places.map(p => p.id)), res = { same: 0, split: 0 };
  const key = p => [spotKey(p.name), p.country, spotKey(p.region)].join('|');
  for (const p of d.places) {
    if (!by.has(p.id)) { by.set(p.id, [p]); continue; }
    const list = by.get(p.id), i = list.findIndex(q => key(q) === key(p));
    if (i < 0) list.push(p);
    else { res.same++; if (p.updatedAt > list[i].updatedAt) list[i] = p; }
  }
  d.places = [...by].flatMap(([id, list]) => {
    list.slice(1).forEach((p, i) => {
      let n = i + 2;
      while (used.has(`${id}-${n}`)) n++;
      p.id = `${id}-${n}`;
      used.add(p.id);
      res.split++;
      const mine = (ref, name) => ref === id && spotKey(name) === spotKey(p.name) && spotKey(name) !== spotKey(list[0].name);
      for (const s of d.stops) if (mine(s.placeId, s.title)) s.placeId = p.id;
      for (const t of d.trips) for (const s of t.stays) if (mine(s.placeId, s.name)) s.placeId = p.id;
    });
    return list;
  });
  return res;
}

/* ---------- 計算 ---------- */
function stats() {
  const ps = S.data.places;
  const visited = ps.filter(isVisited);
  const vc = [...new Set(visited.map(p => p.country).filter(Boolean))];
  return {
    total: ps.length, visited: visited.length, wish: ps.length - visited.length,
    rec: visited.filter(p => p.recommend).length, countries: vc.length, visitedCodes: vc,
    countriesAll: new Set(ps.map(p => p.country).filter(Boolean)).size,
  };
}
function bestExtRating(p) {
  if (p.google && p.google.rating) return { label: 'Google', text: String(p.google.rating) };
  const r = p.extRatings.find(x => x.rating != null);
  if (!r) return null;
  const pl = PLATFORM_MAP[r.platform] || PLATFORM_MAP.other;
  return { label: r.platform === 'other' && r.label ? r.label : pl.name, text: r.max === 5 ? String(r.rating) : `${r.rating}/${r.max}` };
}
function extScore(p) {
  if (p.google && p.google.rating) return p.google.rating / 5;
  const r = p.extRatings.find(x => x.rating != null);
  return r ? r.rating / (r.max || 5) : -1;
}
function sortPlaces(ps, mode) {
  const a = [...ps];
  switch (mode) {
    case 'name': return a.sort((x, y) => x.name.localeCompare(y.name, 'zh-Hant'));
    case 'rating': return a.sort((x, y) => (isVisited(y) - isVisited(x)) || (y.rating - x.rating) || (y.recommend - x.recommend) || (x.notRec - y.notRec) || (y.updatedAt - x.updatedAt));
    case 'ext': return a.sort((x, y) => extScore(y) - extScore(x) || (y.updatedAt - x.updatedAt));
    default: return a.sort((x, y) => y.updatedAt - x.updatedAt);
  }
}
/* ---------- 子地點（例如大慶夜市裡的攤位） ----------
 * 子地點也是一般的地點，只多記了 within＝所在大地點的「名稱」（跟城市、區一樣是文字）。
 * 所以大地點還沒建立也能先填，之後新增同名的地點就會自動接上。 */
const spotKeys = new Map();
function spotKey(s) {
  s = String(s || '');
  let k = spotKeys.get(s);
  if (k == null) { k = s.replace(/臺/g, '台').replace(/\s+/g, '').toLowerCase(); spotKeys.set(s, k); }
  return k;
}
const sameCity = (a, b) => !a || !b || sameArea(a, b);   // 有一邊沒填城市就不計較
/* 依名稱找大地點。沒填城市、又有好幾個城市都有同名的（例如百貨分店），就不亂猜 */
function findBig(name, country, region, selfId) {
  const k = spotKey(name);
  if (!k) return null;
  const hits = S.data.places.filter(x => x.id !== selfId && (!country || x.country === country) && spotKey(x.name) === k && sameCity(x.region, region));
  if (!region && new Set(hits.map(x => x.region)).size > 1) return null;
  return hits.find(x => !x.within) || hits[0] || null;
}
const parentOf = p => (p.within ? findBig(p.within, p.country, p.region, p.id) : null);
const subsOf = big => S.data.places.filter(p => p.within && parentOf(p) === big);
/* 子地點排在大地點的那一區（攤位沒填區、或地址剛好跨區也不會散掉）；大地點還沒建立時，跟著同組第一個有填區的 */
function areaOf(p) {
  if (!p.within) return p.district;
  const b = parentOf(p) || S.data.places.find(x => x.within && x.district && x.country === p.country && x.region === p.region && spotKey(x.within) === spotKey(p.within));
  return b ? b.district : p.district;
}
/* 把子地點收到大地點底下。大地點不在清單裡（還沒建立，或被篩選掉）時 big 是 null */
function nestPlaces(list) {
  const rows = [], by = new Map();
  const rowOf = (key, name) => {
    if (!by.has(key)) { const r = { key, name, big: null, subs: [] }; by.set(key, r); rows.push(r); }
    return by.get(key);
  };
  for (const p of list) {
    if (!p.within) { rowOf(p.id, p.name).big = p; continue; }
    const b = parentOf(p);
    rowOf(b ? b.id : 'w:' + spotKey(p.within), b ? b.name : p.within).subs.push(p);
  }
  return rows;
}
/* 從大地點新增子地點時，先猜類別：夜市、市場、餐廳裡面多半是吃的 */
const subCatOf = (name, cat) => (/夜市|市場|市集|老街|美食/.test(name) || ['food', 'cafe', 'nightlife', 'lodging'].includes(cat) ? 'food' : cat);
function listProgress(l) {
  let total = 0, done = 0;
  for (const c of l.categories) for (const i of c.items) { total++; if (i.checked) done++; }
  return { total, done, pct: total ? Math.round(done / total * 100) : 0 };
}
function buildCategories(tplIds, days) {
  const cats = [];
  for (const id of tplIds) {
    const t = tplById(id);
    if (!t) continue;
    for (const tc of t.categories) {
      let c = cats.find(x => x.name === tc.name);
      if (!c) { c = { id: uid(), name: tc.name, items: [] }; cats.push(c); }
      for (const ti of tc.items) {
        if (c.items.some(i => i.text === ti.text)) continue;
        const qty = ti.perDay && days ? Math.min(days, 7) : (ti.qty || 1);
        c.items.push({ id: uid(), text: ti.text, qty, checked: false });
      }
    }
  }
  return cats;
}
function mergeCategories(target, cats) {
  let added = 0;
  for (const sc of cats) {
    let c = target.find(x => x.name === sc.name);
    if (!c) { c = { id: uid(), name: sc.name, items: [] }; target.push(c); }
    for (const it of sc.items) {
      if (c.items.some(i => i.text === it.text)) continue;
      c.items.push({ ...it, id: uid() });
      added++;
    }
  }
  return added;
}

/* ---------- 外部連結（查評論） ---------- */
function mapsUrlOf(p) {
  if (p.mapsUrl) return p.mapsUrl;
  if (p.google && p.google.uri) return p.google.uri;
  const c = countryInfo(p.country);
  const where = p.address || [p.within, p.district, p.region, c.code ? c.name : ''].filter(Boolean).join(' ');
  const q = [p.name, where].filter(Boolean).join(' ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
function searchLinks(p) {
  const c = countryInfo(p.country);
  const loc = [p.region, c.code ? c.name : ''].filter(Boolean).join(' ');
  const q = [p.name, loc].filter(Boolean).join(' ');
  const e = encodeURIComponent;
  const gsite = (site, extra = '') => `https://www.google.com/search?q=${e(`site:${site} ${p.name} ${extra}`.trim())}`;
  const L = [];
  const add = (name, short, color, url) => L.push({ name, short, color, url });
  add('Google 地圖', 'G', '#34A853', mapsUrlOf(p));
  add('Google 評論', 'G', '#4285F4', `https://www.google.com/search?q=${e(q + ' 評論')}`);
  add('Tripadvisor', 'T', '#00AA6C', `https://www.tripadvisor.com.tw/Search?q=${e(q)}`);
  if (p.category === 'lodging') {
    add('Booking.com', 'B', '#003580', `https://www.booking.com/searchresults.zh-tw.html?ss=${e(q)}`);
    add('Agoda', 'A', '#5542F6', gsite('agoda.com', p.region));
    add('Airbnb', 'A', '#FF385C', `https://www.airbnb.com.tw/s/${e(p.region || (c.code ? c.name : '') || p.name)}/homes`);
    add('Trip.com', 'T', '#287DFA', gsite('trip.com', p.region));
  }
  if (['food', 'cafe', 'nightlife'].includes(p.category) && p.country === 'JP') add('食べログ', '食', '#D98E04', `https://tabelog.com/rstLst/?sw=${e(p.name)}`);
  if (p.country === 'KR') add('Naver 地圖', 'N', '#03A94D', `https://map.naver.com/p/search/${e(p.name)}`);
  if (p.country === 'CN') add('大眾點評', '點', '#FF6633', gsite('dianping.com'));
  if (['attraction', 'activity', 'nature'].includes(p.category)) {
    add('Klook 門票', 'K', '#FF5B00', gsite('klook.com', loc));
    add('KKday 行程', 'K', '#1BA9B5', gsite('kkday.com', loc));
  }
  add('網誌心得', '✎', '#E8710A', `https://www.google.com/search?q=${e(q + ' 心得')}`);
  add('YouTube', '▶', '#E62117', `https://www.youtube.com/results?search_query=${e(q)}`);
  return L;
}

/* ---------- 共用元件 ---------- */
/* struck：完全不推薦，用一條紅線把星星全部劃掉 */
function starsHTML(r, size = '', struck = false) {
  r = Number(r) || 0;
  let s = '';
  for (let i = 1; i <= 5; i++) s += `<span class="${i <= r ? 'on' : ''}">★</span>`;
  return `<span class="stars ${size}${struck ? ' struck' : ''}" aria-label="${struck ? '完全不推薦' : `${r} 顆星`}">${s}</span>`;
}
function placeCard(p, o = {}) {
  const cat = catOf(p.category);
  const c = countryInfo(p.country);
  const thumb = p.photos.length
    ? `<img class="thumb" data-photo="${esc(p.photos[0])}" alt="">`
    : `<span class="thumb thumb-emoji cat-${esc(p.category)}">${iconOf(cat)}</span>`;
  const meta = [esc(cat.name), o.hideCountry ? '' : `${flagArt(c.code)} ${esc(c.name)}`, o.hideRegion ? '' : esc([p.region, p.district].filter(Boolean).join(' '))].filter(Boolean).join(' · ');
  const ext = bestExtRating(p);
  const status = isVisited(p)
    ? `${p.rating || p.notRec ? starsHTML(p.rating, 'sm', p.notRec) : '<span class="badge visited">✓ 去過</span>'}${p.recommend ? '<span class="badge rec">' + icon('thumbup') + ' 推薦</span>' : ''}${p.notRec ? '<span class="badge bad">' + icon('thumbdown') + ' 完全不推薦</span>' : ''}`
    : '<span class="badge wish">♡ 想去</span>';
  return `<a class="row place-row" href="#/place/${esc(p.id)}">${thumb}
    <span class="row-main"><b>${esc(p.name)}</b><small>${meta}</small>
      <span class="row-sub">${status}${ext ? `<span class="ext-chip">${esc(ext.label)} ★${esc(ext.text)}</span>` : ''}${p.within && !o.hideWithin ? `<span class="in-chip">${icon('pin')} ${esc(p.within)}</span>` : ''}</span>${o.sub ? `<span class="row-sub">${o.sub}</span>` : ''}
    </span>${I.chevR}</a>`;
}
/* 地點卡片，子地點收在大地點底下，按一下展開。sig：目前的篩選條件；有篩選時預設展開，才看得到符合的 */
function nestedCards(list, optOf, sig) {
  if (sig && S.ui.subQ.sig !== sig) S.ui.subQ = { sig, open: {} };
  const store = sig ? S.ui.subQ.open : S.ui.subOpen;
  return nestPlaces(list).map(r => {
    if (!r.subs.length) return placeCard(r.big, optOf(r.big));
    const open = store[r.key] ?? !!sig;
    const n = r.subs.length;
    const names = esc(r.subs.slice(0, 3).map(p => p.name).join('、') + (n > 3 ? '⋯' : ''));
    const attrs = `type="button" data-act="toggleSubs" data-k="${esc(r.key)}" ${sig ? 'data-q="1"' : ''} data-open="${open ? 1 : ''}" aria-expanded="${open}"`;
    const head = r.big
      ? `${placeCard(r.big, optOf(r.big))}<button class="sub-toggle" ${attrs}><b>${n} 個子地點</b><span>${names}</span>${I.chevD}</button>`
      : `<button class="row place-row sub-head" ${attrs}><span class="thumb thumb-emoji cat-other">${icon('pin')}</span>
        <span class="row-main"><b>${esc(r.name)}</b><small>${n} 個子地點 · ${names}</small></span>${I.chevD}</button>`;
    return `<div class="spot-group${open ? ' open' : ''}">${head}${open ? `<div class="sub-list">${r.subs.map(p => placeCard(p, { ...optOf(p), hideWithin: true })).join('')}</div>` : ''}</div>`;
  }).join('');
}
/* 評分旁的文字：完全不推薦時優先顯示 */
const rateTextHTML = (rating, notRec, empty) => notRec ? '<span class="rating-text bad">完全不推薦</span>' : `<span class="rating-text">${RATING_WORDS[rating] || empty}</span>`;
/* 可以點的星星（表單、「我去過了」視窗）；完全不推薦時劃掉 */
const starBtnsHTML = (rating, notRec, attrs) => `<span class="star-btns${notRec ? ' struck' : ''}">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= rating ? 'on' : ''}" ${attrs(i)} aria-label="${i} 星">★</button>`).join('')}</span>`;
/* 推薦：👍 推薦給朋友／👎 完全不推薦，只能選一個，再點一次取消 */
const recPickHTML = (cur, act) => `<div class="rec-pick" role="group" aria-label="推薦">
  <button type="button" class="rec-btn yes${cur === 'rec' ? ' on' : ''}" data-act="${act}" data-v="rec" aria-pressed="${cur === 'rec'}">${icon('thumbup')} 推薦給朋友</button>
  <button type="button" class="rec-btn no${cur === 'no' ? ' on' : ''}" data-act="${act}" data-v="no" aria-pressed="${cur === 'no'}">${icon('thumbdown')} 完全不推薦</button></div>`;
const mvStarsInner = () => starBtnsHTML(S.mv.rating, S.mv.rec === 'no', i => `data-act="mvStar" data-v="${i}"`) + rateTextHTML(S.mv.rating, S.mv.rec === 'no', '點星星評分');
/* ---------- 關鍵字（存在 p.tags） ---------- */
const parseTags = s => [...new Set(String(s || '').split(/[,，、;；#＃\s]+/).filter(Boolean))];
const plain = s => String(s || '').replace(/臺/g, '台').toLowerCase();
/* 地點裡有沒有這些字；打好幾個就要每個都有 */
const searchWords = q => parseTags(plain(q));
function hasWords(p, words) {
  if (!words.length) return true;
  const c = countryInfo(p.country);
  const text = plain([p.name, p.region, p.district, p.within, p.address, p.notes, c.name, c.en, catOf(p.category).name, ...p.tags, p.lodging && p.lodging.room].filter(Boolean).join('\n'));
  return words.every(w => text.includes(w));
}
/* 有沒有這個關鍵字：整個字一樣才算（「平價套餐」不算「平價」），大小寫、臺／台視為相同。k 要先用 plain 處理過 */
const hasTag = (p, k) => p.tags.some(t => plain(t) === k);
/* 用過的關鍵字，用得多的在前：[[顯示的字, 幾個地點, plain 過的字], …]；ABC 和 abc 算同一個，顯示比較常用的寫法 */
function tagCounts(ps) {
  const by = new Map();
  for (const p of ps) {
    const seen = new Set();
    for (const t of p.tags) {
      const k = plain(t);
      if (!by.has(k)) by.set(k, { n: 0, as: new Map() });
      const x = by.get(k);
      x.as.set(t, (x.as.get(t) || 0) + 1);
      if (!seen.has(k)) { seen.add(k); x.n++; }
    }
  }
  return [...by].map(([k, x]) => [[...x.as].sort((a, b) => b[1] - a[1])[0][0], x.n, k])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'));
}
/* 可以點的建議：同類別用過的 → 常用的 → 其他類別用過的 */
function tagIdeas(cat) {
  const used = ps => tagCounts(ps).map(x => x[0]), seen = new Set();
  return [...used(S.data.places.filter(p => p.category === cat)).slice(0, 6), ...(TAG_IDEAS[cat] || TAG_IDEAS.other), ...used(S.data.places)]
    .filter(t => !seen.has(plain(t)) && seen.add(plain(t))).slice(0, 8);
}
/* 關鍵字欄位（評價視窗、地點表單共用）：點建議或自己打 */
function tagFieldHTML(text, cat, attrs) {
  const on = parseTags(text).map(plain);
  return `<div class="field tag-field"><span>關鍵字（點一下加入，也可以自己打）</span>
    <div class="pick">${tagIdeas(cat).map(t => `<button type="button" class="chip${on.includes(plain(t)) ? ' on' : ''}" data-act="tagPick" data-v="${esc(t)}" aria-pressed="${on.includes(plain(t))}">${esc(t)}</button>`).join('')}</div>
    <input ${attrs} data-live="tags" value="${esc(text)}" placeholder="用逗號或頓號分隔，例：宵夜、平價" autocomplete="off" aria-label="關鍵字">
    <small class="muted">之後在城市頁輸入關鍵字，就能把它篩出來</small></div>`;
}
const fabHTML = (href, label = '新增地點') => `<a class="fab" href="${href}" aria-label="${label}">${I.plus}<span>${label}</span></a>`;
const segBtn = (key, val, cur, label, n) => `<button class="seg-btn ${cur === val ? 'on' : ''}" data-act="setFilter" data-k="${key}" data-v="${val}">${label}${n != null ? ` <span class="n">${n}</span>` : ''}</button>`;
const notFound = () => ({ title: '找不到', back: '#/countries', body: '<div class="empty">' + art('compass', 'empty-art') + '<h2>找不到這個頁面</h2><p>可能已經被刪除了。</p><a class="btn primary" href="#/countries">回首頁</a></div>' });

/* ============================================================
 * 頁面
 * ============================================================ */

/* ---------- 足跡（國家） ---------- */
function viewCountries() {
  if (!S.data.places.length) {
    return {
      title: '我的足跡', tab: 'countries',
      body: `<div class="empty">
        ${art('balloon', 'empty-art')}
        <h2>開始記錄你的旅遊足跡</h2>
        <p>把去過、想推薦的地方，和還沒去、想去的口袋名單都存起來，APP 會自動依「洲 → 國家 → 城市 → 區」幫你整理。</p>
        <a class="btn primary" href="#/place/new">${I.plus} 新增第一個地點</a>
        <button class="btn ghost" data-act="loadSample">載入範例資料看看</button>
      </div>`,
    };
  }
  if (!S.ui.openDays.length) S.ui.dayBar = false;
  const st = stats();
  const flags = st.visitedCodes.map(code => `<span title="${esc(countryInfo(code).name)}">${flagArt(code)}</span>`).join('');
  return {
    title: '我的足跡', tab: 'countries',
    body: `
      <section class="hero">
        <div class="hero-top">
          <div><div class="hero-label">已到訪</div><div class="hero-big">${st.countries}<small> 個國家／地區</small></div></div>
          ${art('balloon', 'hero-art')}
        </div>
        ${flags ? `<div class="hero-flags">${flags}</div>` : '<div class="hero-flags empty-flags">標記「已去過」的地點後，這裡會出現國旗</div>'}
        <div class="hero-stats">
          <button data-act="gotoPlaces" data-status="visited"><b>${st.visited}</b><span>去過的地點</span></button>
          <button data-act="gotoPlaces" data-rec="1"><b>${st.rec}</b><span>推薦</span></button>
          <button data-act="gotoPlaces" data-status="wishlist"><b>${st.wish}</b><span>想去・待評</span></button>
        </div>
      </section>
      <div class="searchbar">${I.search}<input id="countrySearch" data-live="countries" type="search" placeholder="搜尋國家或城市…" value="${esc(S.ui.countryQ)}" autocomplete="off"></div>
      ${dayFilterHTML()}
      <div id="countryResults">${countryResultsHTML()}</div>`,
    fab: fabHTML('#/place/new'),
  };
}
function countryResultsHTML() {
  const q = S.ui.countryQ.trim().toLowerCase();
  const filtering = S.ui.openDays.length > 0;
  const { hits, unknown } = splitByDays(S.data.places);
  const groups = {};
  for (const p of hits) (groups[p.country] ||= []).push(p);
  let rows = Object.entries(groups).map(([code, ps]) => ({
    c: countryInfo(code), ps,
    visited: ps.filter(isVisited).length, wish: ps.filter(p => !isVisited(p)).length,
    regions: [...new Set(ps.map(p => p.region).filter(Boolean))],
    districts: [...new Set(ps.map(p => p.district).filter(Boolean))],
  }));
  const matchQ = (c, areas) => c.name.toLowerCase().includes(q) || c.en.toLowerCase().includes(q) || areas.some(x => x.toLowerCase().includes(q));
  if (q) rows = rows.filter(r => matchQ(r.c, [...r.regions, ...r.districts]));
  const head = filtering ? dayCountHTML(rows.flatMap(r => r.ps)) : '';
  const tail = filtering ? noHoursHTML(q ? unknown.filter(p => matchQ(countryInfo(p.country), [p.region, p.district].filter(Boolean))) : unknown) : '';
  if (!rows.length) return `${head}<div class="empty small">${filtering ? `沒有${dayLabel()}確定有開的地點` : '找不到符合的國家或城市'}</div>${tail}`;
  let html = head;
  for (const ct of CONTINENTS) {
    const rs = rows.filter(r => r.c.continent === ct.id)
      .sort((a, b) => b.ps.length - a.ps.length || a.c.name.localeCompare(b.c.name, 'zh-Hant'));
    if (!rs.length) continue;
    html += `<section class="group"><h2 class="group-title">${iconOf(ct)} ${ct.name}<span class="count">${rs.length}</span></h2>
      <div class="card list">${rs.map(countryRow).join('')}</div></section>`;
  }
  return html + tail;
}
function countryRow(r) {
  const n = r.regions.length;
  const rt = n ? r.regions.slice(0, 4).join('、') + (n > 4 ? ` 等 ${n} 個城市` : '') : '尚未填城市';
  return `<a class="row country-row" href="#/country/${encodeURIComponent(r.c.code || '_')}">
    <span class="flag-lg">${flagArt(r.c.code)}</span>
    <span class="row-main"><b>${esc(r.c.name)}</b><small>${esc(rt)}</small></span>
    ${rowPills(r.visited, r.wish)}
    ${I.chevR}</a>`;
}

/* ---------- 單一國家（城市清單） ---------- */
/* 依欄位分組：數量多的在前，沒填的放最後 */
function groupPlaces(ps, key) {
  const groups = new Map();
  for (const p of ps) {
    const k = typeof key === 'function' ? key(p) : p[key];
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  return [...groups.entries()].sort((a, b) => (a[0] === '') - (b[0] === '') || b[1].length - a[1].length || a[0].localeCompare(b[0], 'zh-Hant'));
}
const countryHref = code => `#/country/${encodeURIComponent(code || '_')}`;
const cityHref = (code, region) => `${countryHref(code)}/${encodeURIComponent(region || '_')}`;
const rowPills = (v, w) => `<span class="row-pills">${v ? `<span class="pill visited">✓ ${v}</span>` : ''}${w ? `<span class="pill wish">♡ ${w}</span>` : ''}</span>`;
function cityRow(code, region, list) {
  const ds = groupPlaces(list, 'district').map(([d]) => d).filter(Boolean);
  const sub = ds.length ? ds.slice(0, 4).join('、') + (ds.length > 4 ? ` 等 ${ds.length} 區` : '') : `${list.length} 個地點`;
  const v = list.filter(isVisited).length;
  return `<a class="row country-row" href="${cityHref(code, region)}">
    <span class="flag-lg" aria-hidden="true">${region ? icon('city') : icon('pin')}</span>
    <span class="row-main"><b>${esc(region || '未填城市')}</b><small>${esc(sub)}</small></span>
    ${rowPills(v, list.length - v)}
    ${I.chevR}</a>`;
}
function viewCountry(code) {
  if (code === '_') code = '';
  const c = countryInfo(code);
  const filtering = S.ui.openDays.length > 0;
  const everyone = S.data.places.filter(p => p.country === code);
  const { hits: all, unknown } = splitByDays(everyone);   // 有選「哪天有開」時只算那幾天有開的
  const nV = all.filter(isVisited).length;
  const cities = groupPlaces(all, 'region');
  const lists = code ? S.data.lists.filter(l => l.country === code) : [];
  const continent = CONTINENTS.find(x => x.id === c.continent);
  const newHref = `#/place/new?country=${encodeURIComponent(code)}`;

  return {
    title: esc(c.name), back: '#/countries', tab: 'countries',
    body: `
      <section class="country-hero">
        <span class="flag-xl">${flagArt(c.code)}</span>
        <div><h2>${esc(c.name)}</h2><p>${[c.en, continent && continent.name].filter(Boolean).map(esc).join(' · ')}</p></div>
        <div class="country-hero-stats"><span><b>${nV}</b>去過</span><span><b>${all.length - nV}</b>想去</span><span><b>${cities.filter(([r]) => r).length}</b>城市</span></div>
      </section>
      ${filtering || S.ui.dayBar ? dayFilterHTML() : ''}${filtering ? dayCountHTML(all) : ''}
      ${cities.length ? `<section class="group">
        <h3 class="group-title">${icon('city')} 城市<span class="count">${cities.length}</span></h3>
        <div class="card list">${cities.map(([r, list]) => cityRow(code, r, list)).join('')}</div>
        <button class="btn ghost block" data-act="gotoPlaces" data-country="${esc(code || '_')}">查看${esc(c.name)}全部 ${everyone.length} 個地點</button>
      </section>` : filtering ? `<div class="empty small">沒有${dayLabel()}確定有開的地點</div>`
        : `<div class="empty small">還沒有地點<br><a class="btn ghost sm" href="${newHref}">${I.plus} 新增地點</a></div>`}
      ${filtering ? noHoursHTML(unknown) : ''}
      ${code ? `<section class="group">
        <h3 class="group-title">${icon('luggage')} ${esc(c.name)}的行李清單</h3>
        ${lists.length ? `<div class="card list">${lists.map(listRow).join('')}</div>` : ''}
        <button class="btn ghost block" data-act="newList" data-country="${esc(code)}">${I.plus} 建立${esc(c.name)}行李清單</button>
      </section>` : ''}`,
    fab: fabHTML(newHref),
  };
}

/* ---------- 單一城市（依區） ---------- */
function newCF() { return { status: 'all', cat: 'all', q: '', tags: [] }; }
function viewCity(code, region) {
  if (code === '_') code = '';
  if (region === '_') region = '';
  const key = cityHref(code, region);
  if (S.ui.cfCode !== key) { S.ui.cf = newCF(); S.ui.cfCode = key; }
  const c = countryInfo(code);
  const newHref = `#/place/new?country=${encodeURIComponent(code)}&region=${encodeURIComponent(region)}`;
  const name = region || '未填城市';
  const any = S.data.places.some(p => p.country === code && p.region === region);

  return {
    title: esc(name), back: countryHref(code), tab: 'countries',
    body: `
      <p class="crumb"><a href="${countryHref(code)}">${flagArt(c.code)} ${esc(c.name)}</a> <span>›</span> ${esc(name)}</p>
      ${S.ui.openDays.length || S.ui.dayBar ? dayFilterHTML() : ''}
      ${any ? `<div class="searchbar">${I.search}<input id="citySearch" data-live="city" type="search" enterkeyhint="search" placeholder="輸入關鍵字，例：宵夜、平價" value="${esc(S.ui.cf.q)}" autocomplete="off" aria-label="用關鍵字篩選"></div>` : ''}
      <div id="cityResults">${cityResultsHTML(code, region, newHref)}</div>`,
    fab: fabHTML(newHref),
  };
}
/* 城市頁搜尋框下面的部分：打字時只換這一塊，輸入框不動 */
function cityResultsHTML(code, region, newHref) {
  const filtering = S.ui.openDays.length > 0;
  const scope = S.data.places.filter(p => p.country === code && p.region === region);
  const { hits, unknown } = splitByDays(scope);
  const f = S.ui.cf;
  const words = searchWords(f.q);
  const searching = words.length > 0 || f.tags.length > 0;
  /* 除了「已去過／想去」以外的條件都先套用，那三顆按鈕上的數字才會等於點下去的結果 */
  const found0 = p => hasWords(p, words) && f.tags.every(k => hasTag(p, k));
  const fits = p => (f.cat === 'all' || p.category === f.cat) && found0(p);
  const byStatus = p => f.status === 'all' || p.status === f.status;
  const all = hits.filter(fits), ps = all.filter(byStatus), maybe = unknown.filter(p => fits(p) && byStatus(p));
  const nV = all.filter(isVisited).length;
  const cats = CATEGORIES.filter(ct => ct.id === f.cat || hits.some(p => p.category === ct.id));   // 選到的類別就算 0 間也要留著，才按得到「全部類別」
  /* 關鍵字的數字＝點下去會列出幾個；選到的排最前面，0 個也留著才能取消 */
  const now = tagCounts(ps), names = f.tags.length ? new Map(tagCounts(scope).map(([t, , k]) => [k, t])) : null;
  const tags = [...f.tags.map(k => [names.get(k) || k, ps.length, k]), ...now.filter(x => !f.tags.includes(x[2]))].slice(0, Math.max(15, f.tags.length));
  let sorted = sortPlaces(ps, 'rating');
  if (filtering) sorted = sorted.map(p => [p, dayHits(p)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);   // 選的每天都有開的排前面，只開到凌晨的排後面
  const districts = groupPlaces(sorted, areaOf);
  const narrowed = filtering || searching || f.status !== 'all' || f.cat !== 'all';
  const sig = narrowed ? JSON.stringify([code, region, S.ui.openDays, words, f.tags, f.status, f.cat]) : '';
  const tagHit = t => f.tags.includes(plain(t)) || words.some(w => plain(t).includes(w));
  const cards = list => `<div class="card list">${nestedCards(list, p => ({ hideCountry: true, hideRegion: true, sub: daySubHTML(p) + p.tags.filter(tagHit).map(t => `<span class="tag">#${esc(t)}</span>`).join('') }), sig)}</div>`;

  const label = [...f.tags.map(k => '#' + (names.get(k) || k)), ...words.map(w => `「${w}」`)].map(esc).join('、').replace(/^#/, ' #');
  const clear = '<button class="day-clear" data-act="clearCity">清除全部條件</button>';
  const total = scope.filter(p => fits(p) && byStatus(p)).length;   // 不管哪天有開，符合其他條件的有幾個
  let found = `共 ${ps.length} 個地點`;
  if (searching && filtering) {
    const est = ps.filter(isBorrowed).length, off = total - ps.length - maybe.length;
    found = `${total} 個地點，${[`${dayLabel()}確定有開 ${ps.length - est} 個`, est && `依所在場館推估有開 ${est} 個`, maybe.length && `時間待確認 ${maybe.length} 個`, off && `沒開 ${off} 個`].filter(Boolean).join('、')}`;
  }
  const wider = f.cat !== 'all' || f.status !== 'all' ? hits.filter(found0).length : 0;   // 是被類別或「已去過／想去」擋掉的：講清楚，不要讓人以為沒有
  const none = (maybe.length ? `沒有${dayLabel()}確定有開的，下面 ${maybe.length} 個的營業時間還不確定`
    : filtering && total ? `符合的 ${total} 個${dayLabel()}都沒開`
      : searching && !wider ? `找不到符合${label}的地點` : filtering ? `沒有${dayLabel()}確定有開的地點` : '沒有符合條件的地點')
    + (!ps.length && wider ? `<span>其他類別或狀態有 ${wider} 個</span>` : '');

  return `
      ${tags.length ? `<div class="chips" role="group" aria-label="用過的關鍵字">${tags.map(([t, n, k]) => { const on = f.tags.includes(k); return `<button class="chip${on ? ' on' : ''}" data-act="cityTag" data-v="${esc(t)}" aria-pressed="${on}">#${esc(t)} <span class="n">${n}</span></button>`; }).join('')}</div>` : ''}
      <div class="seg">${segBtn('cf.status', 'all', f.status, '全部', all.length)}${segBtn('cf.status', 'visited', f.status, '✓ 已去過', nV)}${segBtn('cf.status', 'wishlist', f.status, '♡ 想去', all.length - nV)}</div>
      ${cats.length > 1 || f.cat !== 'all' ? `<div class="chips">
        <button class="chip ${f.cat === 'all' ? 'on' : ''}" data-act="setFilter" data-k="cf.cat" data-v="all">全部類別</button>
        ${cats.map(ct => `<button class="chip ${f.cat === ct.id ? 'on' : ''}" data-act="setFilter" data-k="cf.cat" data-v="${ct.id}">${iconOf(ct)} ${ct.name}</button>`).join('')}
      </div>` : ''}
      ${searching ? `<p class="result-count q-count"><span>符合${label}：${found}</span>${clear}</p>` : filtering ? dayCountHTML(ps, true) : ''}
      ${!ps.length ? `<div class="empty small">${none}<br>${narrowed && !searching ? `<button class="btn ghost sm" data-act="clearCity">清除全部條件</button>` : ''}${filtering || searching ? '' : `<a class="btn ghost sm" href="${newHref}">${I.plus} 新增地點</a>`}</div>`
        : districts.length === 1 && !districts[0][0] ? cards(sorted)
          : districts.map(([d, list]) => `<section class="group">
            <h3 class="group-title">${icon('pin')} ${esc(d || '其他')}<span class="count">${list.length}</span></h3>
            ${cards(list)}
          </section>`).join('')}
      ${filtering ? noHoursHTML(maybe, !ps.length) : ''}`;
}

/* ---------- 地點列表 ---------- */
function filteredPlaces() {
  const f = S.ui.pf;
  const words = searchWords(f.q);
  const ps = S.data.places.filter(p =>
    (f.status === 'all' || p.status === f.status) &&
    (f.cat === 'all' || p.category === f.cat) &&
    (f.country === 'all' || p.country === (f.country === '_' ? '' : f.country)) &&
    (!f.rec || (isVisited(p) && p.recommend)) && hasWords(p, words));
  return sortPlaces(ps, f.sort);
}
function placeResultsHTML() {
  if (!S.data.places.length) {
    return `<div class="empty">${art('pin', 'empty-art')}<h2>還沒有地點</h2><p>新增你去過或想去的地方吧！</p>
      <a class="btn primary" href="#/place/new">${I.plus} 新增地點</a>
      <button class="btn ghost" data-act="loadSample">載入範例資料</button></div>`;
  }
  const ps = filteredPlaces();
  if (!ps.length) return '<div class="empty small">沒有符合條件的地點</div>';
  return `<p class="result-count">共 ${ps.length} 個地點</p><div class="card list">${ps.map(p => placeCard(p)).join('')}</div>`;
}
function viewPlaces() {
  const f = S.ui.pf;
  const all = S.data.places;
  const nV = all.filter(isVisited).length;
  const codes = [...new Set(all.map(p => p.country))].map(countryInfo).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  return {
    title: '所有地點', tab: 'places',
    body: `
      <div class="searchbar">${I.search}<input id="placeSearch" data-live="places" type="search" placeholder="搜尋名稱、城市、關鍵字、心得…" value="${esc(f.q)}" autocomplete="off"></div>
      <div class="seg">${segBtn('pf.status', 'all', f.status, '全部', all.length)}${segBtn('pf.status', 'visited', f.status, '✓ 已去過', nV)}${segBtn('pf.status', 'wishlist', f.status, '♡ 想去', all.length - nV)}</div>
      <div class="filters">
        <select data-chg="pf" data-k="cat" aria-label="類別">
          <option value="all">全部類別</option>
          ${CATEGORIES.map(ct => `<option value="${ct.id}" ${f.cat === ct.id ? 'selected' : ''}>${ct.icon} ${ct.name}</option>`).join('')}
        </select>
        <select data-chg="pf" data-k="country" aria-label="國家">
          <option value="all">全部國家</option>
          ${codes.map(c => `<option value="${esc(c.code || '_')}" ${f.country === (c.code || '_') ? 'selected' : ''}>${c.flag} ${esc(c.name)}</option>`).join('')}
        </select>
        <select data-chg="pf" data-k="sort" aria-label="排序">
          <option value="recent" ${f.sort === 'recent' ? 'selected' : ''}>最近更新</option>
          <option value="rating" ${f.sort === 'rating' ? 'selected' : ''}>我的評分</option>
          <option value="ext" ${f.sort === 'ext' ? 'selected' : ''}>平台評分</option>
          <option value="name" ${f.sort === 'name' ? 'selected' : ''}>名稱</option>
        </select>
        <button class="chip ${f.rec ? 'on' : ''}" data-act="togglePfRec">${icon('thumbup')} 只看推薦</button>
      </div>
      <div id="placeResults">${placeResultsHTML()}</div>`,
    fab: fabHTML('#/place/new'),
  };
}

/* ---------- 地點詳情 ---------- */
function ratingRows(p) {
  const rows = [];
  if (p.google && p.google.rating) rows.push({ name: 'Google', color: '#4285F4', rating: p.google.rating, max: 5, count: p.google.count, url: p.google.uri, auto: true });
  p.extRatings.forEach((r, i) => {
    if (r.rating == null && !r.url) return;
    const pl = PLATFORM_MAP[r.platform] || PLATFORM_MAP.other;
    rows.push({ i, name: r.platform === 'other' && r.label ? r.label : pl.name, color: pl.color, rating: r.rating, max: r.max || pl.max, count: r.count, url: r.url });
  });
  return rows;
}
/* Google 價位區間，例如「NT$200–400」 */
function priceRangeText(r) {
  if (!r || r.lo == null) return '';
  let f;
  try { f = new Intl.NumberFormat('zh-TW', { style: 'currency', currency: r.cur, maximumFractionDigits: 0 }); } catch { return ''; }
  const sym = r.cur === 'TWD' ? 'NT$' : f.formatToParts(0).filter(x => x.type === 'currency').map(x => x.value).join('');
  const lo = sym + fmtNum(r.lo);
  return r.hi == null ? `${lo} 以上` : r.hi === r.lo ? lo : `${lo}–${fmtNum(r.hi)}`;
}
/* 營業時間：依當地時間算出目前是否營業、今天的時段 */
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const WEEK_MIN = 10080;   // 一週的分鐘數；時間都從星期日 00:00 算起
const dayTime = n => `${pad(Math.floor(n % 1440 / 60))}:${pad(n % 60)}`;
/* 現在是一週的第幾分鐘；有店家的時差就用當地時間 */
function weekMinute(utc, at = Date.now()) {
  if (utc == null) { const d = new Date(at); return d.getDay() * 1440 + d.getHours() * 60 + d.getMinutes(); }
  const d = new Date(at + utc * 60000);
  return d.getUTCDay() * 1440 + d.getUTCHours() * 60 + d.getUTCMinutes();
}
/* 店家跟世界標準時間差幾分鐘；資料壞掉就當作沒有 */
const utcOf = g => (g && Number.isFinite(g.utc) && Math.abs(g.utc) <= 900 ? g.utc : null);
/* 營業時段整理成一週裡的 [開始, 結束]（分鐘；跨週的，例如週六開到週日凌晨，結束會超過一週）。
 * 24 小時營業回傳 'always'；沒有資料、或有任何一筆看不懂就回傳 null，當作時間待確認，不亂猜 */
function weekSpans(periods) {
  if (!Array.isArray(periods) || !periods.length) return null;
  const min = t => (Array.isArray(t) && t.length === 3 && t.every(Number.isInteger) && t[0] >= 0 && t[0] <= 6 && t[2] >= 0 && t[2] <= 59
    && t[1] >= 0 && (t[1] <= 23 || (t[1] === 24 && !t[2])) ? t[0] * 1440 + t[1] * 60 + t[2] : null);
  if (periods.length === 1 && periods[0] && periods[0].c == null) return min(periods[0].o) === 0 ? 'always' : null;   // Google 的 24 小時營業：只有一筆，星期日 00:00 開、沒有關
  const out = [];
  for (const x of periods) {
    const a = min(x && x.o), b = min(x && x.c);
    if (a == null || b == null || (b <= a && x.o[0] === x.c[0])) return null;
    out.push([a, b <= a ? b + WEEK_MIN : b]);
  }
  return out;
}
/* 重疊和相連的時段合併，才不會重複計算 */
function mergeSpans(list) {
  const out = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
}
/* 每週重複的時段裡，碰得到 from～to（一週的第幾分鐘）的那幾段；保留完整的開關門時間，不裁切 */
const spansIn = (spans, from, to) => mergeSpans(spans.flatMap(([a, b]) => [-WEEK_MIN, 0, WEEK_MIN].map(k => [a + k, b + k]))).filter(([a, b]) => b > from && a < to);
function openState(periods, utc, at = Date.now()) {
  const spans = weekSpans(periods);
  if (!spans || utc == null) return null;
  if (spans === 'always') return { open: true, text: '24 小時營業' };
  const W = WEEK_MIN, now = weekMinute(utc, at);
  let next = null;
  for (const [a, b] of spans) {
    if ((now >= a && now < b) || (now + W >= a && now + W < b)) return { open: true, text: `營業中 · 到 ${dayTime(b)}` };
    const wait = (a - now + W) % W;
    if (!next || wait < next.wait) next = { wait, a };
  }
  const day = Math.floor(next.a / 1440), diff = (day - Math.floor(now / 1440) + 7) % 7;
  const when = diff === 0 && next.wait < 1440 ? '' : diff === 1 ? '明天 ' : `星期${WEEK[day]} `;
  return { open: false, text: `休息中 · ${when}${dayTime(next.a)} 開門` };
}
const hourLines = g => (Array.isArray(g.hours) ? g.hours : []).filter(h => typeof h === 'string');
function hoursHTML(g) {
  if (g.status === 'CLOSED_PERMANENTLY') return '<b class="shut">已永久停業</b>';
  if (g.status === 'CLOSED_TEMPORARILY') return '<b class="shut">暫停營業</b>';
  const hours = hourLines(g);
  if (!hours.length) return '';
  const st = openState(g.periods, utcOf(g));
  const local = Math.floor(weekMinute(utcOf(g)) / 1440);
  const isToday = h => h.startsWith('星期' + WEEK[local]);
  const today = hours.find(isToday);
  return `${st ? `<b class="${st.open ? 'open' : 'shut'}">${esc(st.text)}</b>` : ''}
    ${today ? `<span class="today">今天 ${esc(today.replace(/^星期.\s*[:：]\s*/, ''))}</span>` : ''}
    <details class="hours"><summary>看整週時間</summary><ul>${hours.map(h => `<li${isToday(h) ? ' class="on"' : ''}>${esc(h)}</li>`).join('')}</ul>
      <p>Google 上的一般時間，節日可能不同</p></details>`;
}

/* ---------- 足跡頁「哪天有開」 ---------- */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];   // 星期一排最前面
/* 某天的營業時間文字（Google 的「星期一: 11:00 – 20:00」去掉前綴） */
function dayHoursText(g, d) {
  const re = new RegExp(`^(星期|週|周)${WEEK[d]}\\s*[:：]?\\s*`);
  const h = hourLines(g).find(x => re.test(x));
  return h ? h.replace(re, '').trim() : '';
}
/* 只有文字的營業時間 → 時段（從那天 00:00 起算的分鐘）；公休是空的，看不懂就回傳 null */
function daySpansFromText(g, d) {
  const t = dayHoursText(g, d);
  if (!t) return null;
  if (/^(休息|公休|closed)$/i.test(t)) return [];
  if (/^(24\s*小時(營業)?|open 24 hours)$/i.test(t)) return [[0, 1440]];
  const out = [];
  for (const x of t.split(/[,，、;；]/)) {
    const m = x.trim().match(/^(\d{1,2}):([0-5]\d)\s*[–—~～至-]\s*(\d{1,2}):([0-5]\d)$/);
    if (!m) return null;
    const a = m[1] * 60 + Number(m[2]), b = m[3] * 60 + Number(m[4]);
    if (a >= 1440 || b > 1440 || a === b) return null;
    out.push([a, b < a ? b + 1440 : b]);
  }
  return out;
}
/* 這個地點一週哪幾天有開：星期 → 2（那天有開門）或 1（只有前一晚開到凌晨的那一段）。
 * 整週沒開或已停業是空的；沒有營業時間資料就回傳 null（不確定） */
const DAWN = 360;   // 06:00 以前算前一晚的延續
function openDaysOf(p) {
  const g = p.google;
  if (!g) return null;
  if (g.status === 'CLOSED_PERMANENTLY' || g.status === 'CLOSED_TEMPORARILY') return new Map();
  const spans = weekSpans(g.periods), out = new Map();
  if (spans === 'always') return new Map(DAY_ORDER.map(d => [d, 2]));
  if (spans) {
    for (const d of DAY_ORDER) {
      const hit = spansIn(spans, d * 1440, (d + 1) * 1440);
      if (hit.length) out.set(d, hit.every(([a, b]) => a < d * 1440 && b <= d * 1440 + DAWN) ? 1 : 2);
    }
    return out;
  }
  const days = DAY_ORDER.filter(d => dayHoursText(g, d));
  if (!days.length) return null;
  for (const d of days) {
    if (!/休息|公休|closed/i.test(dayHoursText(g, d))) out.set(d, 2);
    else if (dawnEnd(g, d)) out.set(d, 1);
  }
  return out;
}
/* 前一晚開到這天凌晨幾點（從 00:00 起算的分鐘）；沒有就是 0 */
function dawnEnd(g, d) {
  const spans = weekSpans(g.periods);
  if (Array.isArray(spans)) return Math.max(0, ...spansIn(spans, d * 1440, d * 1440 + 1).filter(([a]) => a < d * 1440).map(x => x[1] - d * 1440));
  return Math.max(0, ...(daySpansFromText(g, (d + 6) % 7) || []).map(x => x[1] - 1440));
}
const dayName = d => '週' + WEEK[d];
function dayFilterHTML() {
  const sel = S.ui.openDays, today = new Date().getDay();
  return `<div class="day-filter">
    <div class="day-filter-head"><b>${icon('calendar')} 哪天有開</b>${sel.length
      ? '<button class="day-clear" data-act="clearOpenDays">清除</button>'
      : '<small>選星期，列出那天有營業的地點</small>'}</div>
    <div class="day-chips" role="group" aria-label="選擇星期">${DAY_ORDER.map(d => `<button class="day-chip${sel.includes(d) ? ' on' : ''}${d === today ? ' today' : ''}" data-act="toggleOpenDay" data-d="${d}" aria-pressed="${sel.includes(d)}" aria-label="星期${WEEK[d]}${d === today ? '（今天）' : ''}">${WEEK[d]}</button>`).join('')}</div>
  </div>`;
}
/* 營業時間看誰的：攤位自己沒有資料時，看所在的大地點（夜市沒開，攤位也不會開） */
function hoursFrom(p) {
  if (!p.within || openDaysOf(p)) return p;
  const b = parentOf(p);
  return b && openDaysOf(b) ? b : p;
}
/* 營業時間是不是借用所在大地點的：場館有開，不代表這一攤一定有開 */
const isBorrowed = p => hoursFrom(p) !== p;
/* 選的星期有開幾天（排序用，只開到凌晨的只算一半）；沒有營業時間資料回傳 null */
function dayHits(p) { const od = openDaysOf(hoursFrom(p)); return od ? S.ui.openDays.reduce((n, d) => n + (od.get(d) || 0) / 2, 0) : null; }
/* 依「哪天有開」分成有開的、沒有營業時間資料的；沒選星期時全部算有開 */
function splitByDays(ps) {
  if (!S.ui.openDays.length) return { hits: ps, unknown: [] };
  const hits = [], unknown = [];
  for (const p of ps) { const n = dayHits(p); if (n == null) unknown.push(p); else if (n) hits.push(p); }
  return { hits, unknown };
}
function dayLabel() {
  const days = S.ui.openDays, names = days.map(dayName);
  return days.length === 7 ? '一週任一天' : names.length > 1 ? `${names.slice(0, -1).join('、')}或${names[names.length - 1]}` : names[0] || '';
}
/* 地點卡片下方：只選一天時顯示那天的時間；選好幾天時標出哪幾天有開 */
function daySubHTML(p) {
  const days = S.ui.openDays;
  if (!days.length) return '';
  const h = hoursFrom(p), od = openDaysOf(h);
  if (!od) return '';
  const dawn = d => `凌晨到 ${dayTime(dawnEnd(h.google, d))}`;
  return (days.length === 1
    ? `<span class="od on">${dayName(days[0])} ${od.get(days[0]) === 1 ? `只有${dawn(days[0])}` : esc(dayHoursText(h.google, days[0]) || '有營業')}</span>`
    : days.map(d => `<span class="od ${od.has(d) ? 'on' : 'off'}">${WEEK[d]}${od.get(d) === 1 ? ` ${dawn(d)}` : od.has(d) ? '' : ' 休'}</span>`).join(''))
    + (h !== p ? `<span class="muted small">依${esc(h.name)}推估</span>` : '');
}
/* 篩選中的說明列；withCards：這頁有地點卡片（會標「休」） */
function dayCountHTML(ps, withCards) {
  const est = ps.filter(isBorrowed).length;
  return `<p class="result-count">${dayLabel()}有開：共 ${ps.length} 個地點${est ? `，其中 ${est} 個是依所在場館推估` : ''}${withCards && S.ui.openDays.length > 1 ? '（標「休」的是那天公休）' : ''}</p>`;
}
/* 篩選中：沒有營業時間資料的地點（收合；只剩這些時直接打開） */
function noHoursHTML(list, open) {
  return `${list.length ? `<details class="no-hours"${open ? ' open' : ''}><summary>沒有營業時間資料的地點<span class="count">${list.length}</span></summary>
      <p class="no-hours-tip">營業時間來自 Google。打開地點按「從 Google 帶入資料」或「更新 Google 資料」就能補上。</p>
      <div class="card list">${list.map(p => placeCard(p)).join('')}</div></details>` : ''}
    <p class="no-hours-tip">依 Google 上的一般營業時間，國定假日可能不同。</p>`;
}

function viewPlace(id) {
  const p = placeById(id);
  if (!p) return notFound();
  const cat = catOf(p.category);
  const c = countryInfo(p.country);
  const visited = isVisited(p);
  const key = S.data.settings.googleKey;
  const rows = ratingRows(p);

  const gallery = p.photos.length
    ? `<div class="gallery ${p.photos.length === 1 ? 'single' : ''}">${p.photos.map(ph => `<img data-photo="${esc(ph)}" data-act="viewPhoto" data-pid="${esc(p.id)}" data-id="${esc(ph)}" alt="">`).join('')}</div>`
    : `<div class="place-cover cat-${esc(p.category)}">${iconOf(cat)}</div>`;

  const lod = p.category === 'lodging' && p.lodging ? p.lodging : null;
  const range = p.google ? priceRangeText(p.google.priceRange) : '';
  const hours = p.google ? hoursHTML(p.google) : '';
  const infoRows = [
    p.address && ['地址', `<a href="${esc(mapsUrlOf(p))}" target="_blank" rel="noopener">${esc(p.address)}</a>`],
    lod && lod.price && ['每晚價格', esc(lod.price)],
    lod && lod.platform && ['訂房平台', esc(lod.platform)],
    lod && (lod.checkIn || lod.checkOut) && ['入住／退房', `${fmtDate(lod.checkIn) || '—'} → ${fmtDate(lod.checkOut) || '—'}${daysBetween(lod.checkIn, lod.checkOut) > 1 ? `（${daysBetween(lod.checkIn, lod.checkOut) - 1} 晚）` : ''}`],
    lod && lod.room && ['房型／備註', esc(lod.room)],
    (range || p.price) && ['價位', [range && esc(range), p.price && (range ? `<span class="muted">${'$'.repeat(p.price)}</span>` : '$'.repeat(p.price))].filter(Boolean).join('　')],
    hours && ['營業時間', hours],
    p.google && p.google.phone && ['電話', `<a href="tel:${esc(p.google.phone.replace(/\s/g, ''))}">${esc(p.google.phone)}</a>`],
    p.google && p.google.website && ['官網', `<a href="${esc(normUrl(p.google.website))}" target="_blank" rel="noopener">${esc(p.google.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`],
  ].filter(Boolean);

  const g = p.google;
  const reviews = g && Array.isArray(g.reviews) ? g.reviews : [];

  const big = parentOf(p);
  const subs = sortPlaces(subsOf(p), 'rating');
  const infoOpen = !subs.length || !!S.ui.infoOpen[p.id];
  const newSub = `#/place/new?${new URLSearchParams({ within: p.name, country: p.country || '_', region: p.region, district: p.district, category: subCatOf(p.name, p.category) })}`;

  const pk = prevKey();
  const back = pk && (LIST_ROUTE.test(pk) || (big && pk === '#/place/' + big.id)) ? pk : cityHref(p.country, p.region);
  const tab = /^#\/(countries|country\/)/.test(back) ? 'countries' : /^#\/list/.test(back) ? 'lists' : 'places';
  const newHref = `#/place/new?country=${encodeURIComponent(p.country || '_')}&region=${encodeURIComponent(p.region)}`;   // 剛存好一個，接著加同一個城市的下一個
  return {
    title: '', back, tab, cls: 'no-top-pad',
    fab: fabHTML(newHref),
    actions: `<a class="icon-btn" href="#/place/${esc(p.id)}/edit" aria-label="編輯">${I.edit}</a>`,
    body: `
      ${gallery}
      <section class="place-head">
        <div class="badges">
          <span class="badge ${visited ? 'visited' : 'wish'}">${visited ? '✓ 已去過' : '♡ 想去・待評'}</span>
          ${visited && p.recommend ? '<span class="badge rec">' + icon('thumbup') + ' 推薦</span>' : ''}
          ${visited && p.notRec ? '<span class="badge bad">' + icon('thumbdown') + ' 完全不推薦</span>' : ''}
          <span class="badge neutral">${iconOf(cat)} ${cat.name}</span>
        </div>
        <h2 class="place-name">${esc(p.name)}</h2>
        <p class="place-loc"><a href="#/country/${encodeURIComponent(p.country || '_')}">${flagArt(c.code)} ${esc(c.name)}</a>${p.region ? ` <span class="sep">›</span> <a href="${cityHref(p.country, p.region)}">${esc(p.region)}</a>` : ''}${p.district ? ` <span class="sep">›</span> ${esc(p.district)}` : ''}${p.within ? ` <span class="sep">›</span> ${big ? `<a href="#/place/${esc(big.id)}">${esc(big.name)}</a>` : esc(p.within)}` : ''}</p>
        ${p.tags.length ? `<div class="tags">${p.tags.map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
      </section>

      ${visited ? `
      <section class="card pad">
        <h3 class="card-title">我的評價</h3>
        <div class="my-rating">${starsHTML(p.rating, 'lg', p.notRec)}${rateTextHTML(p.rating, p.notRec, '尚未評分')}</div>
        ${p.visitDate ? `<p class="muted small icon-line">${I.calendar} 造訪於 ${fmtDate(p.visitDate)}</p>` : ''}
        ${p.notes ? `<p class="notes">${esc(p.notes)}</p>` : '<p class="muted">還沒寫心得，點右上角「編輯」補上吧。</p>'}
      </section>` : `
      <section class="card pad wish-card">
        <h3 class="card-title">想去的原因／筆記</h3>
        ${p.notes ? `<p class="notes">${esc(p.notes)}</p>` : '<p class="muted">還沒有筆記</p>'}
        <button class="btn primary block" data-act="markVisited" data-id="${esc(p.id)}">${I.check} 我去過了！寫下評價</button>
      </section>`}

      ${subs.length ? `<section class="group">
        <h3 class="group-title">${icon('pin')} 子地點 <span class="n">${subs.length}</span><a class="group-add" href="${esc(newSub)}">${I.plus} 新增</a></h3>
        <div class="card list">${subs.map(x => placeCard(x, { hideCountry: true, hideRegion: true, hideWithin: true })).join('')}</div>
      </section>` : p.within ? '' : `<a class="btn ghost sm block sub-new" href="${esc(newSub)}">${I.plus} 新增子地點（裡面的攤位、店家）</a>`}

      ${subs.length ? `<button type="button" class="btn ghost block info-toggle${infoOpen ? ' open' : ''}" data-act="toggleInfo" data-id="${esc(p.id)}" aria-expanded="${infoOpen}">${infoOpen ? '收起' : '看'}地址、營業時間、評論 ${I.chevD}</button>` : ''}
      ${infoOpen ? `
      ${infoRows.length ? `<section class="card pad"><h3 class="card-title">${lod ? icon('lodging') + ' 住宿資訊' : '資訊'}</h3>
        <dl class="info">${infoRows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>` : ''}

      <section class="card pad">
        <div class="card-head"><h3 class="card-title">各平台評分</h3><button class="btn sm ghost" data-act="addExtRating" data-id="${esc(p.id)}">${I.plus} 記錄</button></div>
        ${rows.length ? `<div class="rate-list">${rows.map(r => `
          <div class="rate-row">
            <span class="plat-badge" style="--c:${r.color}">${esc(r.name)}</span>
            <span class="rate-val">${r.rating != null ? `<b>${esc(r.rating)}</b><small>/${r.max}</small>` : '<small>—</small>'}</span>
            <span class="rate-bar"><span style="width:${r.rating != null ? Math.min(100, r.rating / r.max * 100) : 0}%"></span></span>
            <span class="rate-count">${r.count ? fmtNum(r.count) + ' 則' : ''}</span>
            ${r.url ? `<a class="icon-btn sm" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="開啟 ${esc(r.name)}">${I.ext}</a>` : '<span class="icon-btn sm placeholder"></span>'}
            ${r.i != null ? `<button class="icon-btn sm" data-act="delExtRating" data-id="${esc(p.id)}" data-i="${r.i}" aria-label="刪除">${I.x}</button>` : '<span class="icon-btn sm placeholder"></span>'}
          </div>`).join('')}</div>` : '<p class="muted small">還沒有記錄。可以把 Google、Booking、Tripadvisor 等平台的分數記下來比較。</p>'}
        ${key
          ? `<button class="btn outline block" data-act="fetchGoogle" data-id="${esc(p.id)}">${I.refresh} ${g ? '更新 Google 資料' : '從 Google 帶入資料'}</button>`
          : '<p class="hint">想在這裡直接顯示 Google 評分與評論？到 <a href="#/settings">設定</a> 填入 Google API 金鑰（選用）。沒有金鑰也可以用下方按鈕直接開啟 Google 評論。</p>'}
        ${g && g.fetchedAt ? `<p class="muted small center g-updated">上次更新：${whenText(g.fetchedAt)}</p>` : ''}
      </section>

      ${g ? `
      <section class="card pad">
        <div class="card-head"><h3 class="card-title">Google 評論</h3><span class="muted small">${g.fetchedAt ? new Date(g.fetchedAt).toLocaleDateString('zh-TW') + ' 更新' : ''}</span></div>
        <div class="g-summary">
          <span class="g-big">${g.rating ? esc(g.rating) : '—'}</span>
          <div>${starsHTML(Math.round(g.rating || 0))}<div class="muted small">${g.count ? fmtNum(g.count) + ' 則評論' : '尚無評論'}${g.name && g.name !== p.name ? ` · ${esc(g.name)}` : ''}</div></div>
        </div>
        ${reviews.map(r => `
          <div class="review">
            <div class="review-head"><b>${r.authorUri ? `<a href="${esc(normUrl(r.authorUri))}" target="_blank" rel="noopener">${esc(r.author)}</a>` : esc(r.author)}</b>${starsHTML(r.rating, 'sm')}<span class="muted small">${esc(r.time)}</span></div>
            ${r.text ? `<p class="review-text" data-act="expand">${esc(r.text)}</p>` : ''}
          </div>`).join('')}
        <div class="btn-row">
          ${g.uri ? `<a class="btn ghost sm" href="${esc(normUrl(g.uri))}" target="_blank" rel="noopener">在 Google 地圖看全部評論 ${I.ext}</a>` : ''}
          ${key ? `<button class="btn ghost sm" data-act="fetchGoogle" data-id="${esc(p.id)}" data-research="1">不是這個地點？重新搜尋</button>` : ''}
        </div>
        <p class="attrib">評論內容來源：Google</p>
      </section>` : ''}

      <section class="card pad">
        <h3 class="card-title">查評論・找資訊</h3>
        <div class="link-grid">${searchLinks(p).map(l => `
          <a class="link-btn" href="${esc(l.url)}" target="_blank" rel="noopener">
            <span class="link-ic" style="background:${l.color}">${esc(l.short)}</span><span class="link-name">${esc(l.name)}</span>${I.ext}
          </a>`).join('')}</div>
      </section>` : ''}

      <div class="btn-row center detail-actions">
        <a class="btn ghost" href="#/place/${esc(p.id)}/edit">${I.edit} 編輯</a>
        <button class="btn ghost" data-act="sharePlace" data-id="${esc(p.id)}">${I.share} 分享</button>
        <button class="btn danger-ghost" data-act="delPlace" data-id="${esc(p.id)}">${I.trash} 刪除</button>
      </div>
      <p class="foot">建立於 ${new Date(p.createdAt).toLocaleDateString('zh-TW')} · 更新於 ${new Date(p.updatedAt).toLocaleDateString('zh-TW')}</p>`,
  };
}

/* ---------- 表單裡的子地點 ---------- */
const formBig = f => findBig(f.within, resolveCountry(f.countryText), String(f.region || '').trim(), f.id);
/* 「在哪個大地點裡面」的建議：已經有子地點的排前面 */
function withinOptions(f) {
  const code = resolveCountry(f.countryText), region = String(f.region || '').trim();
  const ps = S.data.places.filter(p => p.id !== f.id && (!code || p.country === code) && sameCity(p.region, region));
  return [...new Set([...ps.map(p => p.within), ...ps.filter(p => !p.within).map(p => p.name)])].filter(Boolean)
    .map(n => `<option value="${esc(n)}"></option>`).join('');
}
function withinTipHTML(f) {
  const w = String(f.within || '').trim();
  if (!w) return '夜市的攤位、商場裡的店才要填';
  if (spotKey(w) === spotKey(f.name)) return '這格跟名稱一樣了。這裡要填的是外面的大地點';
  const b = formBig(f);
  return b ? `✓ 會收在「${esc(b.name)}」底下` : `還沒有「${esc(w)}」這個大地點，會先用這個名稱放在一起。如果「${esc(w)}」是裡面的攤位，請清空這格，填在下面的「子地點」`;
}
/* 選了大地點：還沒填的國家、城市、區跟著它 */
function fillFromBig(f, big) {
  const set = (k, v) => {
    if (!v || String(f[k] || '').trim()) return;
    f[k] = v;
    const el = $(`.form [data-bind="${k}"]`);
    if (el) el.value = v;
  };
  set('countryText', countryText(big.country));
  set('region', big.region);
  set('district', big.district);
  const c = $('#fCountry');
  if (c) LIVE.countryInput(c);
}
const subCardHidden = f => !!String(f.within || '').trim() && !f.subs.length && !String(f.subText || '').trim();
function updateWithin(f) {
  const tip = $('#withinTip'), card = $('#subCard'), dl = $('#withinList');
  if (!f || !tip) return;
  tip.innerHTML = withinTipHTML(f);
  dl.innerHTML = withinOptions(f);
  card.hidden = subCardHidden(f);
}
const subRowsHTML = f => f.subs.map((s, i) => `<div class="sub-item"><b>${esc(s.name)}${s.google ? `<small>${s.google.rating ? `Google ★ ${esc(s.google.rating)}` : '已帶入 Google 資料'}</small>` : ''}</b>
    <select data-bind="subs.${i}.category" aria-label="${esc(s.name)}的類別">${CATEGORIES.map(c => `<option value="${c.id}" ${c.id === s.category ? 'selected' : ''}>${c.icon} ${c.name}</option>`).join('')}</select>
    <button type="button" class="icon-btn sm" data-act="subDel" data-i="${i}" aria-label="移除${esc(s.name)}">${I.x}</button></div>`).join('');
function subCardHTML(f) {
  const cur = f.isNew ? null : placeById(f.id);
  const had = cur ? subsOf(cur) : [];
  return `<section class="card pad" id="subCard" ${subCardHidden(f) ? 'hidden' : ''}>
        <h3 class="card-title">${icon('pin')} 子地點</h3>
        <p class="muted small sub-tip">這裡面的攤位、店家，可以先把名稱記下來，之後再各自補評價和照片。去過或想去會先跟這個地點一樣。${S.data.settings.googleKey ? '想連 Google 評分一起帶入，就用最上面的 Google 搜尋找那個攤位。' : ''}</p>
        ${had.length ? `<p class="muted small sub-tip">已經有 ${had.length} 個：${esc(had.map(x => x.name).join('、'))}</p>` : ''}
        <div id="subRows">${subRowsHTML(f)}</div>
        <div class="sub-add"><input id="subName" data-bind="subText" value="${esc(f.subText)}" placeholder="例：臭豆腐、木瓜牛奶" enterkeyhint="done" autocomplete="off" aria-label="子地點名稱"><button type="button" class="btn ghost" data-act="subAdd">${I.plus} 加入</button></div>
      </section>`;
}
/* 把輸入框裡的名稱加進清單；用頓號、逗號可以一次加好幾個 */
function addSubNames(f) {
  const cat = f.subs.length ? f.subs[f.subs.length - 1].category : subCatOf(f.name || '', f.category);
  for (const name of String(f.subText || '').split(/[、,，;；\n]+/).map(x => x.trim()).filter(Boolean)) {
    if (!f.subs.some(s => spotKey(s.name) === spotKey(name))) f.subs.push({ name, category: cat });
  }
  f.subText = '';
}
/* 存檔時把子地點各自建成一筆地點；狀態、日期跟大地點一樣。回傳新增了幾個 */
function createSubs(big, subs) {
  const have = new Set(subsOf(big).map(x => spotKey(x.name)));
  let n = 0;
  for (const s of subs) {
    const k = spotKey(s.name);
    if (have.has(k)) continue;
    have.add(k);
    const at = Date.now() + n++;
    S.data.places.push(normPlace({
      id: uid(), name: s.name, category: s.category, status: big.status, visitDate: big.visitDate,
      country: big.country, region: big.region, district: big.district, within: big.name, createdAt: at, updatedAt: at,
      google: s.google, address: s.address, mapsUrl: s.mapsUrl, price: s.price,   // 用 Google 找來的攤位才有
    }));
  }
  return n;
}
/* 這一頁已經填了一個地點，又用 Google 點了別的：多半是要加裡面的攤位。先問清楚，不要直接把原本的名稱換掉。
 * 回傳 form（帶入這一頁）、sub（收成子地點）、null（什麼都不做） */
async function gPickTarget(f, id, name) {
  const cur = String(f.name || '').trim(), k = spotKey(name), ck = spotKey(cur);
  const within = String(f.within || '').trim(), big = formBig(f);
  if (within && (k === spotKey(within) || (big && big.google && big.google.placeId === id))) {
    toast(`這是「${big ? big.name : within}」本身。請搜尋裡面的攤位，或直接在「名稱」輸入`, 5000);
    return null;
  }
  const old = f.google && f.google.placeId;
  const alike = k.includes(ck) || ck.includes(k);
  if (!cur || !name || k === ck || (old === id && (alike || within))) return 'form';
  const saved = f.isNew ? null : placeById(f.id);
  const nSub = saved ? subsOf(saved).length : 0;
  const hasSubs = !!(nSub || f.subs.length || String(f.subText || '').trim());
  if (!old && !hasSubs && (f.isNew || alike)) return 'form';   // 自己打的名稱，用 Google 補資料
  const v = await choiceDialog(`「${esc(name)}」要怎麼放？`, within ? '一頁只能填一個攤位。要再加一個，請先儲存這個，再按「新增」。' : `這一頁現在是「${esc(cur)}」。`, [
    ...(within ? [] : [{ v: 'sub', cls: 'primary', label: `收進「${esc(cur)}」當子地點<small>${old === id ? `Google 資料會移到子地點，「${esc(cur)}」的名稱不會變` : `「${esc(cur)}」的名稱和資料不會變`}</small>` }]),
    { v: 'form', label: `把這一頁換成「${esc(name)}」<small>「${esc(cur)}」的名稱、地址會被換掉${nSub ? `，裡面的 ${nSub} 個子地點也會跟著改` : ''}</small>` },
  ]);
  return v || null;
}
/* 把 Google 找到的攤位加進這一頁的子地點 */
function addGoogleSub(f, g, meta) {
  const k = spotKey(g.name), saved = f.isNew ? null : placeById(f.id);
  if (saved && subsOf(saved).some(x => spotKey(x.name) === k)) { toast(`「${g.name}」已經在裡面了`); return; }
  let s = f.subs.find(x => spotKey(x.name) === k);
  if (!s) f.subs.push(s = { name: g.name });
  Object.assign(s, { category: guessCategory(meta.types) || subCatOf(f.name || '', f.category), google: g, address: g.address, mapsUrl: g.uri, price: meta.price });
  if (f.google && f.google.placeId === g.placeId) f.google = null;   // 大地點之前誤連到這個攤位：評分、評論是攤位的，不留在大地點
  toast(`已把「${g.name}」放進子地點，按「儲存」才會存起來`, 4000);
}

/* ---------- 新增／編輯地點 ---------- */
const FORM_KEYS = ['name', 'status', 'category', 'countryText', 'region', 'district', 'within', 'address', 'mapsUrl', 'rating', 'recommend', 'notRec',
  'visitDate', 'notes', 'price', 'tagsText', 'extRatings', 'photos', 'google', 'lodging', 'subs', 'subText'];
const formSnap = f => JSON.stringify(FORM_KEYS.map(k => f[k]));
function initForm(id, q) {
  gResetSuggest(true);
  if (id) {
    const p = placeById(id);
    if (!p) return false;
    S.form = {
      ...clone(p), key: location.hash, isNew: false,
      countryText: countryText(p.country), tagsText: p.tags.join('、'),
      lodging: p.lodging || { price: '', platform: '', checkIn: '', checkOut: '', room: '' },
      origPhotos: [...p.photos], addedPhotos: [], subs: [], subText: '',
      gQuery: [p.name, p.region].filter(Boolean).join(' '), gResults: null, gSuggest: null, gBusy: false, gNear: null, gStage: '',
    };
  } else {
    const country = q.country != null ? (q.country === '_' ? '' : q.country) : '';
    S.form = {
      key: location.hash, isNew: true, id: uid(),
      name: '', status: q.status === 'visited' ? 'visited' : 'wishlist', category: CATEGORY_MAP[q.category] ? q.category : 'attraction',
      countryText: countryText(country), region: q.region || '', district: q.district || '', within: q.within || '', address: '', mapsUrl: '',
      rating: 0, recommend: false, notRec: false, visitDate: '', notes: '', price: 0, tagsText: '',
      extRatings: [], photos: [], google: null,
      lodging: { price: '', platform: '', checkIn: '', checkOut: '', room: '' },
      origPhotos: [], addedPhotos: [], subs: [], subText: '',
      gQuery: '', gResults: null, gSuggest: null, gBusy: false, gNear: null, gStage: '',
    };
  }
  S.form.snap = formSnap(S.form);   // 離開時用來看有沒有改過
  return true;
}
function googleBoxHTML(f) {
  if (!S.data.settings.googleKey) {
    return f.isNew ? '<p class="hint g-hint">' + icon('bulb') + ' 到「<a href="#/settings">設定</a>」填入 Google API 金鑰後，就能在這裡直接搜尋地點，自動帶入名稱、地址、國家城市、類別與 Google 評論。</p>' : '';
  }
  return `<section class="card pad g-search">
    <h3 class="card-title">${icon('search')} ${f.isNew ? '用 Google 搜尋，自動帶入資料' : '從 Google 重新帶入資料'}</h3>
    <form class="g-search-row" data-submit="gSearch">
      <input type="search" id="gQuery" data-bind="gQuery" data-live="gSuggest" value="${esc(f.gQuery)}" placeholder="例：一蘭拉麵 新宿、清水寺" enterkeyhint="search" autocomplete="off" aria-label="搜尋 Google 地點">
      <button class="btn primary" type="submit" ${f.gBusy ? 'disabled' : ''}>${f.gBusy ? '查詢中…' : '搜尋'}</button>
    </form>
    ${f.isNew ? `<button type="button" class="btn outline sm block g-near-btn" data-act="gNearby" ${f.gBusy ? 'disabled' : ''}>${icon('pin')} ${f.gStage || '找我附近的景點、餐廳'}</button>` : ''}
    ${gLowHTML()}
    <div id="gList">${gListHTML(f)}</div>
  </section>`;
}
/* Google 搜尋框下方：打字建議／搜尋結果／已連結狀態 */
function gListHTML(f) {
  const g = f.google;
  const dis = f.gBusy ? 'disabled' : '';
  const owned = r => r.exists ? '<span class="badge visited">已在你的清單中</span>' : '';
  const attr = '<span class="g-attr">Google Maps</span>';
  if (f.gSuggest && f.gSuggest.length) {
    return `<div class="g-results">${f.gSuggest.map(r => `
      <button type="button" class="g-result g-sugg" data-act="gPick" data-src="ac" data-id="${esc(r.id)}" ${dis}>
        <span class="g-pin" aria-hidden="true">${icon('pin')}</span>
        <span class="g-sugg-text"><b>${esc(r.main)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}${owned(r)}</span>
      </button>`).join('')}</div>
      <p class="muted small g-tip g-foot"><span>沒找到？按「搜尋」看更多結果</span>${attr}</p>`;
  }
  const rs = f.gResults;
  if (f.gNear) {
    const n = f.gNear;
    const cats = `<div class="chips g-near-cats">${NEAR_CATS.map(c => `<button type="button" class="chip ${n.cat === c.id ? 'on' : ''}" data-act="gNearCat" data-v="${c.id}" ${dis}>${iconOf(c)} ${c.name}</button>`).join('')}</div>`;
    const head = `<div class="g-near-head"><span>${icon('pin')} 離你 ${fmtDist(NEAR_RADIUS)}內，近的排前面</span><button type="button" data-act="gNearClose">關閉</button></div>`;
    if (!rs) return head + cats + (f.gBusy ? '<p class="muted small g-tip">搜尋中…</p>' : '');
    if (!rs.length) return `${head}${cats}<p class="muted small g-tip">附近找不到這類地點，換個分類，或直接輸入名稱搜尋。</p>`;
    return `${head}${cats}<div class="g-results">${rs.map(r => `
      <button type="button" class="g-result" data-act="gPick" data-id="${esc(r.id)}" ${dis}>
        <b>${esc(r.name)}</b><small>${esc(r.address)}</small>
        <span class="g-result-meta"><span class="g-dist">${fmtDist(r.dist)}</span>${r.rating ? `<span class="g-star">★ ${esc(r.rating)}</span><span>${fmtNum(r.count)} 則評論</span>` : '<span>尚無評分</span>'}${owned(r)}</span>
      </button>`).join('')}</div>
      <p class="muted small g-tip g-foot"><span>點一下就自動帶入資料</span>${attr}</p>`;
  }
  if (rs) {
    if (!rs.length) return '<p class="muted small g-tip">找不到符合的地點，換個關鍵字試試（可以加上城市名稱）。</p>';
    return `<div class="g-results">${rs.map(r => `
      <button type="button" class="g-result" data-act="gPick" data-id="${esc(r.id)}" ${dis}>
        <b>${esc(r.name)}</b><small>${esc(r.address)}</small>
        <span class="g-result-meta">${r.rating ? `<span class="g-star">★ ${esc(r.rating)}</span><span>${fmtNum(r.count)} 則評論</span>` : '<span>尚無評分</span>'}${owned(r)}</span>
      </button>`).join('')}</div>
      <p class="muted small g-tip g-foot"><span></span>${attr}</p>`;
  }
  if (g) {
    return `<div class="g-linked"><span>✓ 已連結 Google：<b>${esc(g.name)}</b>${g.rating ? ` ★ ${esc(g.rating)}（${fmtNum(g.count)} 則）` : ''}</span>
      <button type="button" class="btn sm ghost" data-act="gUnlink">取消連結</button></div>`;
  }
  return '<p class="muted small g-tip">輸入名稱會即時跳出 Google 建議，點一下就自動填好名稱、地址、國家、城市、區、類別，以及 Google 評分與評論。</p>';
}
function updateGList() {
  const el = $('#gList');
  if (el && S.form) el.innerHTML = gListHTML(S.form);
}
function discardForm(f = S.form) {
  if (S.form === f) S.form = null;
  if (!f) return;
  for (const ph of f.addedPhotos || []) DB.delPhoto(ph).catch(() => {});
}
/* 沒按儲存就離開地點表單：有填過東西的先問一下（子地點按了「加入」，還是要按「儲存」才會存） */
async function leaveForm(f) {
  if (!f.snap || f.dropped || formSnap(f) === f.snap) { discardForm(f); return; }
  S.leaving = f;   // 還沒回答又按上一頁的話，render 會再問一次
  const n = f.subs.length + (String(f.subText || '').trim() ? 1 : 0), name = String(f.name || '').trim();
  const v = await dialog(`<h3 class="sheet-title">還沒儲存</h3><p class="sheet-msg">剛才填的${name ? `「${esc(name)}」` : '內容'}${n ? `和 ${n} 個子地點` : ''}還沒存起來，離開就會不見。</p>
    <div class="sheet-actions"><button class="btn ghost" data-act="resolve" data-v="drop">不要了</button>
    <button class="btn primary" data-act="resolve" data-v="back">回去繼續填</button></div>`);
  S.leaving = null;
  if (v === 'drop') { discardForm(f); return; }
  S.form = f;
  go(f.key);
}
function extRowHTML(r, i) {
  const pl = PLATFORM_MAP[r.platform] || PLATFORM_MAP.other;
  return `<div class="ext-row">
    <select data-bind="extRatings.${i}.platform" data-rerender aria-label="平台">${PLATFORMS.map(x => `<option value="${x.id}" ${x.id === r.platform ? 'selected' : ''}>${x.name}</option>`).join('')}</select>
    ${r.platform === 'other' ? `<input class="ext-label" data-bind="extRatings.${i}.label" value="${esc(r.label)}" placeholder="平台名稱">` : ''}
    <span class="ext-score"><input type="number" step="0.1" min="0" max="${pl.max}" inputmode="decimal" data-bind="extRatings.${i}.rating" value="${r.rating ?? ''}" placeholder="分數" aria-label="分數"><small>/${pl.max}</small></span>
    <input type="number" min="0" inputmode="numeric" data-bind="extRatings.${i}.count" value="${r.count || ''}" placeholder="評論數" aria-label="評論數">
    <input class="ext-url" type="url" inputmode="url" data-bind="extRatings.${i}.url" value="${esc(r.url)}" placeholder="連結（選填）" aria-label="連結">
    <button type="button" class="icon-btn sm danger" data-act="formDelExt" data-i="${i}" aria-label="刪除">${I.trash}</button>
  </div>`;
}
const photoFieldHTML = f => `<section class="card pad">
        <div class="card-head"><h3 class="card-title">照片</h3><span class="muted small">${f.photos.length}/${MAX_PHOTOS}</span></div>
        <div class="photo-grid">
          ${f.photos.map(ph => `<div class="photo-item"><img data-photo="${esc(ph)}" alt=""><button type="button" class="photo-del" data-act="formDelPhoto" data-id="${esc(ph)}" aria-label="移除照片">${I.x}</button></div>`).join('')}
          ${f.photos.length < MAX_PHOTOS ? `<label class="photo-add">${I.camera}<span>加入照片</span><input type="file" accept="image/*" multiple data-chg="addPhotos" hidden></label>` : ''}
        </div>
      </section>`;
function viewPlaceForm(id, q) {
  if (!S.form || S.form.key !== location.hash) {
    if (!initForm(id, q)) return notFound();
  }
  const f = S.form;
  const visited = f.status === 'visited';
  const code = resolveCountry(f.countryText);
  const cur = f.isNew ? null : placeById(f.id);
  const noWithin = !String(f.within || '').trim() && !!cur && subsOf(cur).length > 0;   // 已經有子地點＝它就是大地點，不用再問在哪裡面，免得把攤位名稱填錯格
  const back = f.isNew ? (prevKey() || (q.country != null ? `#/country/${encodeURIComponent(q.country || '_')}` : '#/places')) : `#/place/${f.id}`;
  return {
    title: f.isNew ? '新增地點' : '編輯地點', back, hideNav: true, tab: 'places',
    body: `
    ${googleBoxHTML(f)}
    <form class="form" data-submit="savePlace" novalidate autocomplete="off">
      <div class="seg big">
        <button type="button" class="seg-btn ${!visited ? 'on wish' : ''}" data-act="formSet" data-k="status" data-v="wishlist">♡ 想去・待評</button>
        <button type="button" class="seg-btn ${visited ? 'on visited' : ''}" data-act="formSet" data-k="status" data-v="visited">✓ 已去過・推薦</button>
      </div>

      <section class="card pad">
        <label class="field"><span>名稱 <em>*</em></span><input id="fName" data-bind="name" value="${esc(f.name)}" placeholder="例：清水寺、一蘭拉麵、XX 飯店"></label>
        ${noWithin ? '' : `<label class="field"><span>在哪個大地點裡面（選填）</span><input data-bind="within" data-chg="within" list="withinList" value="${esc(f.within)}" placeholder="例：大慶夜市"><small class="muted" id="withinTip">${withinTipHTML(f)}</small></label>
        <datalist id="withinList">${withinOptions(f)}</datalist>`}
        <div class="field"><span>類別</span>
          <div class="cat-grid">${CATEGORIES.map(ct => `<button type="button" class="cat-btn ${f.category === ct.id ? 'on' : ''}" data-act="formSet" data-k="category" data-v="${ct.id}">${iconOf(ct)}${ct.name}</button>`).join('')}</div>
        </div>
        <div class="field-row">
          <label class="field"><span>國家／地區 <em>*</em></span>
            <span class="input-flag"><span id="countryFlag">${code ? flagArt(code) : icon('globe')}</span><input id="fCountry" data-bind="countryText" data-live="countryInput" list="allCountries" value="${esc(f.countryText)}" placeholder="輸入或選擇，例：日本"></span>
          </label>
          <label class="field"><span>區域／城市</span><input data-bind="region" data-live="regionInput" list="regionList" value="${esc(f.region)}" placeholder="例：東京、京都"></label>
        </div>
        <datalist id="regionList">${regionOptions(code)}</datalist>
        <label class="field"><span>區</span><input data-bind="district" list="districtList" value="${esc(f.district)}" placeholder="選填，例：西屯區、台東區"></label>
        <datalist id="districtList">${districtOptions(code, f.region)}</datalist>
        <label class="field"><span>地址</span><input data-bind="address" value="${esc(f.address)}" placeholder="選填"></label>
        <label class="field"><span>Google 地圖連結</span><input data-bind="mapsUrl" type="url" inputmode="url" value="${esc(f.mapsUrl)}" placeholder="選填：貼上 Google 地圖的分享連結"></label>
      </section>

      ${subCardHTML(f)}

      ${visited ? `
      <section class="card pad">
        <h3 class="card-title">我的評價</h3>
        <div class="star-input">${starBtnsHTML(f.rating, f.notRec, i => `data-act="formSet" data-k="rating" data-v="${i}"`)}
          ${rateTextHTML(f.rating, f.notRec, '點星星評分')}</div>
        ${recPickHTML(f.recommend ? 'rec' : f.notRec ? 'no' : '', 'formRec')}
        <label class="field"><span>造訪日期</span><input type="date" data-bind="visitDate" value="${esc(f.visitDate)}"></label>
        <label class="field"><span>心得評論</span><textarea data-bind="notes" rows="5" placeholder="好吃嗎？值得去嗎？有什麼小撇步？">${esc(f.notes)}</textarea></label>
      </section>` : `
      <section class="card pad">
        <h3 class="card-title">想去的原因／筆記</h3>
        <label class="field"><textarea data-bind="notes" rows="4" placeholder="在哪裡看到的？想吃什麼、想做什麼？">${esc(f.notes)}</textarea></label>
      </section>`}

      ${f.category === 'lodging' ? `
      <section class="card pad">
        <h3 class="card-title">${icon('lodging')} 住宿資訊</h3>
        <div class="field-row">
          <label class="field"><span>每晚價格</span><input data-bind="lodging.price" value="${esc(f.lodging.price)}" placeholder="例：NT$3,200"></label>
          <label class="field"><span>訂房平台</span><input data-bind="lodging.platform" list="bookingList" value="${esc(f.lodging.platform)}" placeholder="例：Booking.com"></label>
        </div>
        <div class="field-row">
          <label class="field"><span>入住日期</span><input type="date" data-bind="lodging.checkIn" value="${esc(f.lodging.checkIn)}"></label>
          <label class="field"><span>退房日期</span><input type="date" data-bind="lodging.checkOut" value="${esc(f.lodging.checkOut)}"></label>
        </div>
        <label class="field"><span>房型／備註</span><input data-bind="lodging.room" value="${esc(f.lodging.room)}" placeholder="例：雙人房含早餐、走路 3 分鐘到車站"></label>
        <datalist id="bookingList">${['Booking.com', 'Agoda', 'Airbnb', 'Hotels.com', 'Expedia', 'Trip.com', '官網直訂', '旅行社'].map(x => `<option value="${x}"></option>`).join('')}</datalist>
      </section>` : ''}

      <section class="card pad">
        <h3 class="card-title">其他資訊</h3>
        <div class="field"><span>價位</span>
          <div class="price-seg">${[1, 2, 3, 4].map(n => `<button type="button" class="${f.price === n ? 'on' : ''}" data-act="formSet" data-k="price" data-v="${n}">${'$'.repeat(n)}</button>`).join('')}</div>
        </div>
        ${tagFieldHTML(f.tagsText, f.category, 'data-bind="tagsText"')}
      </section>

      <section class="card pad">
        <div class="card-head"><h3 class="card-title">各平台評分</h3><button type="button" class="btn sm ghost" data-act="formAddExt">${I.plus} 新增平台</button></div>
        ${f.extRatings.length ? f.extRatings.map(extRowHTML).join('') : '<p class="muted small">記錄 Google、Booking、Agoda、Tripadvisor 等平台的分數，方便比較要住哪、吃哪家。</p>'}
      </section>

      ${photoFieldHTML(f)}

      <div class="form-actions">
        <a class="btn ghost" href="${back}" data-act="back" data-href="${back}" data-drop="1">取消</a>
        <button type="submit" class="btn primary">${I.check} 儲存</button>
      </div>
    </form>`,
  };
}

/* ---------- 行李清單 ---------- */
function listRow(l) {
  const { total, done, pct } = listProgress(l);
  const c = l.country ? countryInfo(l.country) : null;
  const days = daysBetween(l.startDate, l.endDate);
  const until = daysUntil(l.startDate);
  const dates = l.startDate ? `${fmtShort(l.startDate)}${l.endDate ? ' – ' + fmtShort(l.endDate) : ''}` : '';
  const meta = [c && c.name, dates, days && `${days} 天`].filter(Boolean).join(' · ');
  return `<a class="row list-row" href="#/list/${esc(l.id)}">
    <span class="flag-lg">${c ? flagArt(c.code) : icon('luggage')}</span>
    <span class="row-main"><b>${esc(l.name)}</b><small>${esc(meta || '未設定日期')}</small>
      <span class="progress sm"><span style="width:${pct}%"></span></span>
    </span>
    <span class="list-right"><b>${done}/${total}</b>${until != null && until > 0 ? `<small>還有 ${until} 天</small>` : until === 0 ? '<small class="today">今天出發</small>' : ''}</span>
  </a>`;
}
function viewLists() {
  const today = localDate();
  const ls = [...S.data.lists].sort((a, b) => {
    const ua = a.startDate && a.startDate >= today, ub = b.startDate && b.startDate >= today;
    if (ua !== ub) return ub - ua;
    if (ua && ub) return a.startDate.localeCompare(b.startDate);
    return b.updatedAt - a.updatedAt;
  });
  return {
    title: '行李清單', tab: 'lists',
    actions: `<a class="icon-btn" href="#/templates" aria-label="管理範本" title="管理範本">${I.layers}</a>`,
    body: ls.length ? `
      <div class="card list">${ls.map(listRow).join('')}</div>
      <p class="hint center">想調整預設項目？到 <a href="#/templates">範本管理</a> 修改。</p>` : `
      <div class="empty">
        ${art('suitcase', 'empty-art')}
        <h2>出發前，一項都不漏</h2>
        <p>從「證件、衣物、盥洗、電子產品、海島、滑雪…」等範本組合出你的行李清單，項目都可以自由編輯。</p>
        <button class="btn primary" data-act="newList">${I.plus} 建立行李清單</button>
        <a class="btn ghost" href="#/templates">${I.layers} 管理範本</a>
      </div>`,
    fab: `<button class="fab" data-act="newList" aria-label="新增清單">${I.plus}<span>新增清單</span></button>`,
  };
}
function checklistHTML(o, kind, edit, hide) {
  const isTpl = kind === 'tpl';
  const cats = o.categories.map((cat, ci) => {
    const items = cat.items;
    const done = items.filter(i => i.checked).length;
    const collapsed = !edit && S.ui.collapsed[cat.id];
    const shown = hide && !isTpl && !edit ? items.filter(i => !i.checked) : items;
    const head = edit ? `
        <input class="cl-cat-name" value="${esc(cat.name)}" data-chg="cl" data-f="catName" aria-label="分類名稱">
        <span class="cl-tools">
          <button class="icon-btn sm" data-act="clMoveCat" data-d="-1" ${ci === 0 ? 'disabled' : ''} aria-label="上移">${I.up}</button>
          <button class="icon-btn sm" data-act="clMoveCat" data-d="1" ${ci === o.categories.length - 1 ? 'disabled' : ''} aria-label="下移">${I.down}</button>
          <button class="icon-btn sm danger" data-act="clDelCat" aria-label="刪除分類">${I.trash}</button>
        </span>` : `
        <button class="cl-toggle" data-act="toggleCat">${I.chevD}<span class="cl-cat-title">${esc(cat.name)}</span></button>
        ${isTpl ? '' : `<span class="cl-count ${items.length && done === items.length ? 'full' : ''}">${done}/${items.length}</span>`}`;
    const rows = shown.map((it, ii) => edit ? `
        <li class="cl-item editing" data-item="${esc(it.id)}">
          <input class="cl-edit-text" value="${esc(it.text)}" data-chg="cl" data-f="itemText" aria-label="項目名稱">
          <label class="cl-qty-edit" title="數量">×<input type="number" min="1" inputmode="numeric" value="${it.qty || 1}" data-chg="cl" data-f="itemQty" aria-label="數量"></label>
          ${isTpl ? `<button class="icon-btn sm ${it.perDay ? 'on' : ''}" data-act="clPerDay" title="依旅行天數計算數量" aria-label="依天數計算">${icon('calendar')}</button>` : ''}
          <button class="icon-btn sm" data-act="clMoveItem" data-d="-1" ${ii === 0 ? 'disabled' : ''} aria-label="上移">${I.up}</button>
          <button class="icon-btn sm" data-act="clMoveItem" data-d="1" ${ii === shown.length - 1 ? 'disabled' : ''} aria-label="下移">${I.down}</button>
          <button class="icon-btn sm danger" data-act="clDelItem" aria-label="刪除">${I.trash}</button>
        </li>` : `
        <li class="cl-item ${it.checked ? 'done' : ''}" data-item="${esc(it.id)}" data-act="clToggle" role="checkbox" aria-checked="${it.checked}" tabindex="0">
          <span class="cl-check">${I.check}</span>
          <span class="cl-text">${esc(it.text)}</span>
          ${it.qty > 1 ? `<span class="cl-qty">×${it.qty}</span>` : ''}
        </li>`).join('');
    return `<section class="cl-cat card ${collapsed ? 'collapsed' : ''}" data-cat="${esc(cat.id)}">
      <header class="cl-head">${head}</header>
      <ul class="cl-items">${rows}${hide && !isTpl && !shown.length && items.length ? '<li class="cl-empty">這一類都準備好了 ✓</li>' : ''}${!items.length ? '<li class="cl-empty">還沒有項目</li>' : ''}</ul>
      <form class="cl-add" data-submit="clAddItem">
        ${I.plus}<input name="text" placeholder="新增項目…（可寫「襪子 x5」）" autocomplete="off" enterkeyhint="done" aria-label="新增項目">
        <button class="btn sm primary" type="submit">加入</button>
      </form>
    </section>`;
  }).join('');
  return `<div class="checklist" data-kind="${kind}" data-oid="${esc(o.id)}">
    ${cats || '<div class="empty small">還沒有任何分類</div>'}
    <button class="btn ghost block add-cat" data-act="clAddCat">${I.plus} 新增分類</button>
  </div>`;
}
function viewList(id) {
  const l = listById(id);
  if (!l) return notFound();
  const edit = S.ui.listEdit === id;
  const hide = S.ui.hideDone;
  const { total, done, pct } = listProgress(l);
  const c = l.country ? countryInfo(l.country) : null;
  const days = daysBetween(l.startDate, l.endDate);
  const until = daysUntil(l.startDate);
  const dates = l.startDate ? `${fmtDate(l.startDate)}${l.endDate ? ' – ' + fmtShort(l.endDate) : ''}` : '未設定日期';
  const wishes = l.country ? S.data.places.filter(p => p.country === l.country && !isVisited(p)) : [];
  return {
    title: esc(l.name), back: '#/lists', tab: 'lists',
    actions: `<button class="icon-btn" data-act="listMenu" data-id="${esc(l.id)}" aria-label="更多">${I.more}</button>`,
    body: `
      <section class="card pad list-head">
        <div class="list-meta">
          <span class="flag-lg">${c ? flagArt(c.code) : icon('luggage')}</span>
          <div><b>${c ? esc(c.name) : '未指定目的地'}</b>
            <small>${dates}${days ? ` · ${days} 天` : ''}${until > 0 ? ` · 還有 ${until} 天出發` : until === 0 ? ' · 今天出發！' : ''}</small></div>
        </div>
        <div class="progress lg"><span style="width:${pct}%"></span></div>
        <div class="progress-text"><span>已完成 <b>${done}</b> / ${total}</span><span>${total && pct === 100 ? '全部準備好了 ' + icon('party') : pct + '%'}</span></div>
        <div class="list-tools">
          <button class="chip ${hide ? 'on' : ''}" data-act="toggleHideDone">${hide ? I.eye : I.eyeOff} ${hide ? '顯示已完成' : '隱藏已完成'}</button>
          <button class="chip ${edit ? 'on' : ''}" data-act="toggleListEdit" data-id="${esc(l.id)}">${edit ? I.check : I.edit} ${edit ? '完成編輯' : '編輯項目'}</button>
        </div>
        ${l.notes ? `<p class="notes small">${esc(l.notes)}</p>` : ''}
      </section>
      ${wishes.length ? `<a class="card pad wish-link" href="#/places" data-act="gotoPlaces" data-status="wishlist" data-country="${esc(l.country)}">${icon('bookmark')} ${esc(c.name)}有 <b>${wishes.length}</b> 個想去的地點，出發前看一下 ${I.chevR}</a>` : ''}
      ${checklistHTML(l, 'list', edit, hide)}`,
  };
}

/* ---------- 範本 ---------- */
function viewTemplates() {
  return {
    title: '行李清單範本', back: '#/lists', tab: 'lists',
    body: `
      <p class="hint">範本是建立行李清單時的起點，可以自由新增、修改。修改範本不會影響已經建立的清單。</p>
      <div class="card list">${S.data.templates.map(t => {
        const n = t.categories.reduce((s, c) => s + c.items.length, 0);
        return `<a class="row" href="#/template/${esc(t.id)}"><span class="tpl-icon">${esc(t.icon)}</span>
          <span class="row-main"><b>${esc(t.name)}</b><small>${t.categories.length} 個分類 · ${n} 個項目</small></span>${I.chevR}</a>`;
      }).join('') || '<div class="empty small">沒有範本</div>'}</div>
      <div class="btn-row">
        <button class="btn primary" data-act="newTpl">${I.plus} 新增範本</button>
        <button class="btn ghost" data-act="restoreTpl">${I.refresh} 補回預設範本</button>
      </div>`,
  };
}
function viewTemplate(id) {
  const t = tplById(id);
  if (!t) return notFound();
  return {
    title: '編輯範本', back: '#/templates', tab: 'lists',
    body: `
      <section class="card pad">
        <div class="field-row tpl-fields">
          <label class="field icon-field"><span>圖示</span><input value="${esc(t.icon)}" data-chg="tplField" data-f="icon" data-id="${esc(t.id)}" maxlength="8"></label>
          <label class="field"><span>範本名稱</span><input value="${esc(t.name)}" data-chg="tplField" data-f="name" data-id="${esc(t.id)}"></label>
        </div>
      </section>
      ${checklistHTML(t, 'tpl', true, false)}
      <p class="hint">${icon('calendar')} 亮起的項目，建立清單時會依旅行天數自動計算數量（最多 7）。</p>
      <button class="btn danger-ghost block" data-act="delTpl" data-id="${esc(t.id)}">${I.trash} 刪除這個範本</button>`,
  };
}

/* ---------- 設定 ---------- */
function viewSettings() {
  SYNC.usageRetry();
  const st = stats();
  const key = S.data.settings.googleKey || '';
  const last = S.data.settings.lastBackup;
  return {
    title: '設定', tab: 'settings',
    body: `
      <section class="card pad">
        <h3 class="card-title">${icon('chart')} 我的資料</h3>
        <div class="mini-stats">
          <div><b>${st.total}</b><span>地點</span></div>
          <div><b>${st.countriesAll}</b><span>國家／地區</span></div>
          <div><b>${S.data.lists.length}</b><span>行李清單</span></div>
          <div><b>${S.data.drinks.length}</b><span>手搖飲（杯）</span></div>
          <div><b>${drinkShops().length}</b><span>手搖店</span></div>
          <div><b>${allPhotoIds().length}</b><span>照片</span></div>
          <div><b>${S.data.trips.length}</b><span>旅遊手冊</span></div>
          <div><b>${S.data.stops.length}</b><span>行程</span></div>
          <div><b>${S.data.expenses.length}</b><span>記帳（筆）</span></div>
        </div>
      </section>

      ${syncCardHTML()}

      ${S.installEvt ? `<section class="card pad install-card"><h3 class="card-title">${icon('phone')} 安裝成 APP</h3>
        <p class="muted small">安裝後可以從桌面／主畫面直接開啟，離線也能使用。</p>
        <button class="btn primary" data-act="install">安裝</button></section>` : ''}

      <section class="card pad">
        <h3 class="card-title">${icon('save')} 備份與還原</h3>
        <p class="muted small">${SYNC.on ? '共用的資料也會存在雲端，但照片只在這台裝置裡。' : '所有資料只儲存在「這台裝置的這個瀏覽器」裡。'}建議定期匯出備份；換手機、換電腦時用匯入還原。</p>
        <div class="btn-row">
          <button class="btn primary" data-act="exportData">${I.download} 匯出備份</button>
          <label class="btn ghost">${I.upload} 匯入備份<input type="file" accept=".json,application/json" data-chg="importData" hidden></label>
        </div>
        <p class="muted small">${last ? '上次備份：' + new Date(last).toLocaleString('zh-TW') : '還沒有備份過'}</p>
      </section>

      <section class="card pad">
        <h3 class="card-title">${icon('luggage')} 行李清單範本</h3>
        <a class="row plain" href="#/templates"><span class="row-main"><b>管理範本</b><small>目前有 ${S.data.templates.length} 個範本</small></span>${I.chevR}</a>
      </section>

      <section class="card pad">
        <h3 class="card-title">${icon('key')} Google 評論自動帶入（選用）</h3>
        <p class="muted small">不設定也能用：每個地點都有「查評論」按鈕，可一鍵開啟 Google 地圖、Google 評論、Tripadvisor、Booking、Agoda 等。
        若想在 APP 內直接顯示 Google 評分、營業時間與最新評論，可以填入你自己的 Google Maps Platform API 金鑰。</p>
        <label class="field"><span>API 金鑰</span><input id="gkey" type="password" value="${esc(key)}" placeholder="AIza…" autocomplete="off" spellcheck="false"></label>
        <div class="btn-row">
          <button class="btn primary" data-act="saveGKey">儲存金鑰</button>
          ${key ? '<button class="btn ghost" data-act="clearGKey">移除金鑰</button>' : ''}
        </div>
        ${key ? gUsageHTML() : ''}
        <details class="help"><summary>如何取得金鑰？</summary>
          <ol>
            <li>到 Google Cloud Console 建立專案並設定帳單（每月有免費額度，個人使用通常不會超過）。</li>
            <li>在「API 和服務」中啟用 <b>Maps JavaScript API</b> 與 <b>Places API (New)</b>。</li>
            <li>建立 API 金鑰，並在「應用程式限制」選「網站」，填入你開啟這個 APP 的網址，避免被盜用。</li>
            <li>把金鑰貼到上方並儲存，接著到任一地點按「從 Google 帶入評分與評論」。</li>
          </ol>
        </details>
      </section>

      <section class="card pad">
        <h3 class="card-title">${icon('phone')} 加到手機主畫面</h3>
        <p class="muted small"><b>iPhone</b>：用 Safari 開啟這個網址 → 分享按鈕 → 「加入主畫面」。<br><b>Android</b>：用 Chrome 開啟 → 右上選單 → 「安裝應用程式」或「加到主畫面」。</p>
      </section>

      <section class="card pad">
        <h3 class="card-title">${icon('flask')} 其他</h3>
        <div class="btn-row">
          <button class="btn ghost" data-act="loadSample">載入範例資料</button>
          <button class="btn danger-ghost" data-act="clearAll">${I.trash} 清除所有資料</button>
        </div>
      </section>
      <p class="foot">旅遊筆記本 v1.0${DB.isFallback ? ' · ' + icon('warn') + ' 目前瀏覽器不支援本機資料庫，關閉後資料可能遺失，請記得匯出備份' : ''}</p>`,
  };
}

/* ============================================================
 * 版面與路由
 * ============================================================ */
function navHTML(tab) {
  const items = S.ui.mode === 'drink'
    ? [['drinks', '店家', I.cup], ['drinks/all', '品項', I.list], ['settings', '設定', I.settings]]
    : S.ui.mode === 'trip' ? tripNavItems(tab)
    : [['countries', '足跡', I.globe], ['places', '地點', I.pin], ['draw', '抽獎', I.gift], ['lists', '行李清單', I.luggage], ['settings', '設定', I.settings]];
  return `<nav class="tabbar" aria-label="主選單">
    <div class="nav-brand">${art('compass')}旅遊筆記本</div>
    ${items.map(([id, label, ic]) => `<a href="#/${id}" class="tab ${tab === id ? 'active' : ''}" ${tab === id ? 'aria-current="page"' : ''}>${ic}<span>${label}</span></a>`).join('')}
  </nav>`;
}
/* 右上角選單：切換「旅遊足跡」「旅遊手冊」「手搖評價」 */
function menuHTML() {
  const st = stats();
  const mode = S.ui.mode;
  const card = (id, href, icon, name, sub) => `<a class="mode-card ${id} ${mode === id ? 'on' : ''}" href="${href}" data-act="menuGo" ${mode === id ? 'aria-current="true"' : ''}>
    <span class="mode-ic">${icon}</span><span class="mode-text"><b>${name}</b><small>${sub}</small></span>${mode === id ? `<span class="mode-now">${I.check}</span>` : I.chevR}</a>`;
  const nd = S.data.drinks.length;
  return `<div class="drawer-head"><h2>選單</h2><button class="icon-btn" data-act="closeSheet" aria-label="關閉選單">${I.x}</button></div>
    ${card('travel', '#/countries', art('balloon'), '旅遊足跡', st.total ? `去過 ${st.visited}・想去 ${st.wish}` : '去過的、想去的地方')}
    ${card('trip', '#/trips', art('plane'), '旅遊手冊', tripMenuSub())}
    ${card('drink', '#/drinks', art('boba'), '手搖評價', nd ? `${nd} 杯・${drinkShops().length} 家店` : '記錄喝過的品項好不好喝')}
    <a class="drawer-link" href="#/settings" data-act="menuGo">${I.settings}<span>設定與備份</span></a>
    ${SYNC.on ? `<a class="drawer-link" href="#/settings" data-act="menuGo"><span class="drawer-emoji">${icon('people')}</span><span>共用筆記本</span><span class="sync-state ${syncState().cls}">${syncState().text}</span></a>` : ''}`;
}
function layout(v) {
  if (/^drinks/.test(v.tab)) S.ui.mode = 'drink';
  else if (/^trip/.test(v.tab)) S.ui.mode = 'trip';
  else if (v.tab && v.tab !== 'settings') S.ui.mode = 'travel';
  document.body.dataset.mode = S.ui.mode;   // 旅遊手冊用藍色系
  return `
    <header class="appbar ${v.back ? '' : 'root'}">
      ${v.back ? `<a class="icon-btn" href="${v.back}" data-act="back" data-href="${v.back}" aria-label="返回">${I.back}</a>` : ''}
      <h1 class="appbar-title">${v.title}</h1>
      <div class="appbar-actions">${v.actions || ''}${v.back ? '' : `<button class="icon-btn menu-btn" data-act="openMenu" aria-label="開啟選單" aria-haspopup="dialog">${I.menu}</button>`}</div>
    </header>
    <main class="content ${v.cls || ''} ${v.hideNav ? 'no-nav' : ''}">${v.body}</main>
    ${v.fab || ''}
    ${v.hideNav ? '' : navHTML(v.tab)}`;
}
function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  return { parts, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}
function route(parts, q) {
  switch (parts[0]) {
    case undefined: case 'countries': return viewCountries();
    case 'country': return parts[2] ? viewCity(parts[1], parts[2]) : viewCountry(parts[1] || '_');
    case 'places': return viewPlaces();
    case 'place':
      if (parts[1] === 'new') return viewPlaceForm(null, q);
      if (parts[2] === 'edit') return viewPlaceForm(parts[1], q);
      return viewPlace(parts[1]);
    case 'draw': return viewDraw();
    case 'lists': return viewLists();
    case 'list': return viewList(parts[1]);
    case 'templates': return viewTemplates();
    case 'template': return viewTemplate(parts[1]);
    case 'drinks': return parts[1] === 'all' ? viewDrinkItems() : viewDrinkShops();
    case 'drinkshop': return parts[1] ? viewDrinkShop(parts[1]) : viewDrinkShops();
    case 'drink':
      if (parts[1] === 'new') return viewDrinkForm(null, q);
      if (parts[2] === 'edit') return viewDrinkForm(parts[1], q);
      return viewDrink(parts[1]);
    case 'trips': return viewTrips();
    case 'trip': return routeTrip(parts, q);
    case 'settings': return viewSettings();
    case 'join': return viewJoin(parts[1]);
    default: return notFound();
  }
}
/* 簡易導覽堆疊：讓「返回」盡量用瀏覽器上一頁（保留捲動位置、不重複堆疊歷史） */
const NAV = { stack: [], pending: null };
const prevKey = () => NAV.stack[NAV.stack.length - 2] || null;
const LIST_ROUTE = /^#\/(places|countries|country\/|draw|list\/|lists)/;
function navBack() { NAV.pending = 'pop'; history.back(); }
function navReplace(h) { NAV.pending = 'replace'; location.replace(h); }

let currentKey = null;
function render() {
  const key = location.hash || '#/countries';
  const changed = key !== currentKey;
  const y = window.scrollY;
  let isPop = false;
  if (changed) {
    if (currentKey) S.scroll[currentKey] = y;
    const st = NAV.stack;
    if (NAV.pending === 'replace' && st.length) st[st.length - 1] = key;
    else if (NAV.pending === 'pop' || (st.length > 1 && st[st.length - 2] === key)) { st.pop(); isPop = true; if (st.length) st[st.length - 1] = key; else st.push(key); }
    else st.push(key);
    NAV.pending = null;
    if (st.length > 60) st.splice(0, st.length - 60);
  }
  let left = S.form && S.form.key !== key ? S.form : null;   // 離開中的表單，畫面換好後再問要不要留
  if (left) S.form = null;
  else if (changed && S.leaving) {
    if (S.leaving.key === key) S.form = S.leaving; else left = S.leaving;
    S.leaving = null;
  }
  if (changed) { closeSheet(true); closeLightbox(); S.ui.listEdit = null; }   // 離開清單就結束編輯，不然 APP 會以為還在編輯、一直不更新
  const { parts, query } = parseRoute();
  let v;
  try { v = route(parts, query); } catch (e) {
    console.error(e);
    v = { title: '發生錯誤', back: '#/countries', body: `<div class="empty"><div class="empty-icon">${icon('warn')}</div><p>${esc(e.message)}</p></div>` };
  }
  $('#app').innerHTML = layout(v);
  currentKey = key;
  window.scrollTo(0, changed ? (isPop ? S.scroll[key] || 0 : 0) : y);
  hydratePhotos();
  if (S.ui.focus) { const el = $(S.ui.focus); S.ui.focus = null; if (el) el.focus({ preventScroll: true }); }
  if (left) leaveForm(left);
}
const rerender = () => render();
const go = h => { location.hash = h; };

/* ============================================================
 * 對話框、提示、燈箱
 * ============================================================ */
function toast(msg, ms = 2600) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.tm);
  toast.tm = setTimeout(() => t.classList.remove('show'), ms);
}
function openSheet(html, onDismiss, cls = '') {
  closeSheet(true);
  const wrap = document.createElement('div');
  wrap.className = `sheet-wrap ${cls}`;
  wrap.innerHTML = `<div class="sheet-backdrop" data-act="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-grip"></div>${html}</div>`;
  document.body.append(wrap);
  document.body.classList.add('no-scroll');
  S.sheet = { el: wrap, onDismiss };
  requestAnimationFrame(() => wrap.classList.add('open'));
  const af = wrap.querySelector('[autofocus]');
  if (af) setTimeout(() => af.focus(), 60);
}
function closeSheet(silent) {
  if (!S.sheet) return;
  const { el, onDismiss } = S.sheet;
  S.sheet = null;
  el.classList.remove('open');
  setTimeout(() => el.remove(), 250);
  document.body.classList.remove('no-scroll');
  if (!silent && onDismiss) onDismiss();
}
function dialog(html) {
  return new Promise(resolve => {
    S.sheetResolve = resolve;
    openSheet(html, () => { S.sheetResolve = null; resolve(null); });
  });
}
function resolveDialog(v) {
  const r = S.sheetResolve;
  S.sheetResolve = null;
  closeSheet(true);
  if (r) r(v);
}
async function confirmDialog(msg, { title = '確認', ok = '確定', danger = false } = {}) {
  const v = await dialog(`<h3 class="sheet-title">${title}</h3><p class="sheet-msg">${msg}</p>
    <div class="sheet-actions"><button class="btn ghost" data-act="resolve" data-v="">取消</button>
    <button class="btn ${danger ? 'danger' : 'primary'}" data-act="resolve" data-v="1">${ok}</button></div>`);
  return v === '1';
}
function promptDialog(title, value = '', placeholder = '') {
  return dialog(`<h3 class="sheet-title">${title}</h3>
    <form data-submit="promptOk"><label class="field"><input id="promptInput" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" autofocus></label>
    <div class="sheet-actions"><button type="button" class="btn ghost" data-act="resolve" data-v="">取消</button><button type="submit" class="btn primary">確定</button></div></form>`)
    .then(v => (v == null ? null : String(v).trim()));
}
function choiceDialog(title, msg, choices) {
  return dialog(`<h3 class="sheet-title">${title}</h3><p class="sheet-msg">${msg}</p>
    <div class="menu">${choices.map(c => `<button class="menu-item ${c.cls || ''}" data-act="resolve" data-v="${esc(c.v)}">${c.label}</button>`).join('')}
    <button class="menu-item" data-act="resolve" data-v="">取消</button></div>`);
}
function openLightbox(ids, i) {
  closeLightbox();
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = `<img alt="">
    <button class="lb-btn lb-close" data-act="lbClose" aria-label="關閉">${I.x}</button>
    ${ids.length > 1 ? `<button class="lb-btn lb-prev" data-act="lbNav" data-d="-1" aria-label="上一張">${I.back}</button>
    <button class="lb-btn lb-next" data-act="lbNav" data-d="1" aria-label="下一張">${I.chevR}</button><div class="lb-count"></div>` : ''}`;
  lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });
  document.body.append(lb);
  S.lb = { el: lb, ids, i };
  showLb();
}
async function showLb() {
  if (!S.lb) return;
  const { el, ids, i } = S.lb;
  const img = $('img', el);
  img.src = await photoURL(ids[i]) || '';
  const cnt = $('.lb-count', el);
  if (cnt) cnt.textContent = `${i + 1} / ${ids.length}`;
}
function closeLightbox() { if (S.lb) { S.lb.el.remove(); S.lb = null; } }
async function shareText(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); toast('已複製到剪貼簿，可以貼到 LINE 或訊息'); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.append(ta); ta.select();
    try { document.execCommand('copy'); toast('已複製到剪貼簿'); } catch { toast('無法複製'); }
    ta.remove();
  }
}

/* ============================================================
 * 照片
 * ============================================================ */
const photoCache = new Map();   // 原圖（最長邊 1600）
const thumbCache = new Map();   // 縮圖（列表、表單用）
const THUMB_MAX = 400;
async function photoURL(id) {
  if (photoCache.has(id)) return photoCache.get(id);
  const blob = await DB.getPhoto(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  photoCache.set(id, url);
  return url;
}
/* 縮圖：第一次用到時從原圖做一張小的存起來。一次只做一張，免得同時解開很多大圖把手機記憶體用光 */
let thumbQueue = Promise.resolve();
async function thumbURL(id) {
  if (thumbCache.has(id)) return thumbCache.get(id);
  let blob = await DB.getThumb(id);
  if (!blob) {
    const job = thumbQueue.then(async () => {
      const full = await DB.getPhoto(id);
      if (!full) return null;
      const small = await compressImage(full, THUMB_MAX, 0.8);
      await DB.putThumb(id, small).catch(e => console.warn('縮圖沒存成', e));
      return small;
    });
    thumbQueue = job.catch(() => {});
    blob = await job;
  }
  if (!blob) return null;
  if (!thumbCache.has(id)) thumbCache.set(id, URL.createObjectURL(blob));
  return thumbCache.get(id);
}
function forgetPhoto(id) {
  for (const m of [photoCache, thumbCache]) if (m.has(id)) { URL.revokeObjectURL(m.get(id)); m.delete(id); }
}
/* 大圖（地點、手搖的照片區）用原圖，其他都用縮圖 */
const isFullPhoto = img => !!img.closest('.gallery');
async function loadPhoto(img) {
  const id = img.dataset.photo;
  let url = null;
  try { url = isFullPhoto(img) ? await photoURL(id) : await thumbURL(id).catch(() => photoURL(id)); } catch (e) { console.error(e); }
  if (url) img.src = url; else img.classList.add('missing');
}
/* 快捲到時才載入 */
const photoIO = 'IntersectionObserver' in window
  ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { photoIO.unobserve(e.target); loadPhoto(e.target); } }, { rootMargin: '400px 0px' })
  : null;
function hydratePhotos(root = document) {
  if (photoIO && root === document) photoIO.disconnect();
  for (const img of $$('img[data-photo]', root)) {
    if (img.src) continue;
    const hit = (isFullPhoto(img) ? photoCache : thumbCache).get(img.dataset.photo);
    if (hit) img.src = hit;   // 載過的直接放上去，重畫時不會閃
    else if (photoIO) photoIO.observe(img);
    else loadPhoto(img);
  }
}
function decodeImage(file) {
  if ('createImageBitmap' in window) {
    return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => imgFromFile(file));
  }
  return imgFromFile(file);
}
function imgFromFile(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('無法讀取這張照片的格式')); };
    im.src = url;
  });
}
async function compressImage(file, max = 1600, quality = 0.82) {
  const bmp = await decodeImage(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('照片壓縮失敗'))), 'image/jpeg', quality));
}
const blobToDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
async function dataURLToBlob(u) { return (await fetch(u)).blob(); }

/* ============================================================
 * Google 地點（選用，需要使用者自己的 API 金鑰）
 * ============================================================ */
let gmapsPromise = null;
let gmapsAuthFailed = false;
function loadGoogleMaps(key) {
  if (window.google && google.maps && google.maps.importLibrary) return Promise.resolve();
  if (gmapsPromise) return gmapsPromise;
  gmapsPromise = new Promise((resolve, reject) => {
    window.__gmapsReady = () => resolve();
    window.gm_authFailure = () => { gmapsAuthFailed = true; };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=zh-TW&callback=__gmapsReady`;
    s.async = true;
    s.onerror = () => { gmapsPromise = null; s.remove(); reject(new Error('無法載入 Google Maps，請檢查網路連線')); };
    document.head.append(s);
  });
  return gmapsPromise;
}
const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error(gmapsAuthFailed ? 'AuthFailure' : '逾時，請稍後再試')), ms))]);
async function gSearch(query) {
  await withTimeout(loadGoogleMaps(S.data.settings.googleKey), 15000);
  const { Place } = await google.maps.importLibrary('places');
  const { places } = await withTimeout(Place.searchByText({
    textQuery: query,
    fields: ['id', 'displayName', 'formattedAddress', 'rating', 'userRatingCount'],
    language: 'zh-TW',
    maxResultCount: 5,
  }), 15000);
  gCount('text');
  return places || [];
}
/* ---------- Google 本月用量（這支手機自己算的） ----------
 * Google 每個計費項目每月各有免費次數，美西時間每月 1 號午夜歸零。
 * 打字建議：最後有選建議就不收費，沒選的那幾次才算 */
const GQ = [
  { id: 'text', ic: 'search', icon: '🔍', name: '按「搜尋」', short: '搜尋', free: 1000 },
  { id: 'near', ic: 'pin', icon: '📍', name: '找附近', short: '找附近', free: 1000 },
  { id: 'details', ic: 'download', icon: '📥', name: '帶入／更新 Google 資料', short: '帶入資料', free: 1000 },
  { id: 'ac', ic: 'keyboard', icon: '⌨️', name: '打字建議（沒選的才算）', short: '打字建議', free: 10000 },
];
const gMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
let GU = null, guTimer = 0;
async function gUsageLoad() {
  try { const u = await DB.get('gusage'); if (!GU && u && typeof u === 'object' && u.m) GU = u; } catch (e) { console.error(e); }
}
function gUsageSave() { clearTimeout(guTimer); guTimer = setTimeout(() => DB.set('gusage', GU).catch(e => console.error(e)), 300); }
function gUsage() {
  const m = gMonth();
  if (!GU) { GU = { m, since: Date.now(), full: false, dev: uid() }; gUsageSave(); }   // 剛開始計算：這個月之前用的沒算到
  else if (GU.m !== m) { GU = { m, since: Date.now(), full: true, dev: GU.dev || uid() }; gUsageSave(); }
  else if (!GU.dev) { GU.dev = uid(); gUsageSave(); }
  return GU;
}
function gCount(kind, n = 1) {
  if (!n) return;
  const u = gUsage();
  u[kind] = Math.max(0, (Number(u[kind]) || 0) + n);
  gUsageSave();
  SYNC.usagePush();
}
/* 金鑰的指紋（不是金鑰本身）：只把用同一把金鑰的裝置加在一起，因為免費額度跟著金鑰所屬的帳單走 */
const gKeyHash = () => S.data.settings.googleKey ? hash53('gkey:' + S.data.settings.googleKey) : '';
/* 要寫到共用筆記本的這台用量 */
function gUsageDoc() {
  if (!S.data.settings.googleKey) return null;
  const u = gUsage();
  const o = { dev: u.dev, m: u.m, kh: gKeyHash(), since: Number(u.since) || 0, full: !!u.full, u: Date.now() };
  for (const q of GQ) o[q.id] = Number(u[q.id]) || 0;
  return o;
}
/* 本月用量：自己＋同一個分享碼、用同一把金鑰的其他裝置 */
function gTotals() {
  const me = gUsage(), kh = gKeyHash(), st = SYNC.usageState;
  const sum = {}, mine = {}, starts = me.full ? [] : [me.since];
  for (const q of GQ) sum[q.id] = mine[q.id] = Number(me[q.id]) || 0;
  let devs = 1, diffKey = 0;
  for (const [id, d] of SYNC.usageDocs()) {
    if (id === me.dev || !d || d.m !== me.m) continue;
    if (d.kh !== kh) { diffKey++; continue; }
    devs++;
    for (const q of GQ) sum[q.id] += Number(d[q.id]) || 0;
    if (!d.full && d.since) starts.push(d.since);
  }
  return { sum, mine, devs, diffKey, st, since: starts.length ? Math.max(...starts) : 0 };
}
function gUsageHTML() {
  const t = gTotals();
  const shared = t.st === 'ok';
  const d = t.since ? new Date(t.since) : null;
  const note = shared
    ? `同一個分享碼、用同一把金鑰的裝置會一起算（每台都要更新到新版、用過 Google 才會出現）。${t.diffKey ? `另有 ${t.diffKey} 台用不同的金鑰，免費額度分開算，沒有加進來。` : ''}`
    : t.st === 'rules' ? icon('warn') + ' 要跟共用筆記本的裝置一起算，需要先更新 Firebase 的規則；目前只算這支手機。'
      : t.st === 'loading' ? '正在讀取共用裝置的用量…目前先顯示這支手機。'
        : t.st === 'other' ? '暫時讀不到共用裝置的用量，目前只算這支手機。'
          : '只算這支手機；別的裝置也用同一把金鑰的話要加起來。';
  return `<div class="g-usage">
    <div class="g-usage-head"><b>${icon('trend')} 本月免費額度</b><span>${shared ? `共用 ${t.devs} 台合計` : '這支手機'}</span></div>
    ${GQ.map(q => {
      const used = t.sum[q.id], left = q.free - used;
      return `<div class="g-usage-row ${left <= 0 ? 'over' : left <= q.free / 10 ? 'low' : ''}">
        <div class="g-usage-top"><span>${iconOf(q)} ${q.name}</span><b>${left > 0 ? `剩 ${fmtNum(left)} 次` : `超過 ${fmtNum(-left)} 次`}</b></div>
        <div class="g-usage-bar"><i style="width:${Math.min(100, used / q.free * 100).toFixed(1)}%"></i></div>
        <small>已用 ${fmtNum(used)}${t.devs > 1 ? `（這支 ${fmtNum(t.mine[q.id])}）` : ''}／免費 ${fmtNum(q.free)}</small>
      </div>`;
    }).join('')}
    <p class="muted small">${note}</p>
    <p class="muted small">${d ? `從 ${d.getMonth() + 1}/${d.getDate()} 開始計算，之前用的沒算到。` : ''}每月 1 號台灣時間下午 3～4 點歸零。最準的數字在 Google Cloud 主控台的「Google Maps Platform → 指標」。</p>
  </div>`;
}
/* 搜尋框上的提醒：免費次數剩不到一成時才出現 */
function gLowHTML() {
  const { sum } = gTotals();
  const low = GQ.filter(q => q.free - sum[q.id] <= q.free / 10);
  if (!low.length) return '';
  return `<p class="g-low small">${icon('warn')} 本月免費次數快用完：${low.map(q => `${q.short}剩 ${fmtNum(Math.max(0, q.free - sum[q.id]))} 次`).join('、')}（<a href="#/settings">看用量</a>）</p>`;
}

/* ---------- 定位：找附近的地點 ---------- */
const NEAR_RADIUS = 1500;   // 公尺
const NEAR_FOOD = ['restaurant', 'meal_takeaway', 'food_court'];
const NEAR_SIGHT = ['tourist_attraction', 'museum', 'park', 'art_gallery', 'amusement_park', 'zoo', 'aquarium', 'historical_landmark', 'national_park', 'hiking_area'];
/* core：較早就有的類型；新類型如果 Google 不接受，就改用 core 再查一次 */
const NEAR_CATS = [
  { id: 'all', ic: 'spark', icon: '✨', name: '景點餐廳', types: [...NEAR_SIGHT, ...NEAR_FOOD, 'cafe'] },
  { id: 'food', ic: 'food', icon: '🍜', name: '美食', types: NEAR_FOOD },
  { id: 'sight', ic: 'attraction', icon: '🏛️', name: '景點', types: NEAR_SIGHT },
  { id: 'drink', ic: 'cafe', icon: '🧋', name: '飲料甜點', types: ['cafe', 'coffee_shop', 'tea_house', 'bakery', 'ice_cream_shop', 'dessert_shop'], core: ['cafe', 'coffee_shop', 'bakery', 'ice_cream_shop'] },
  { id: 'shop', ic: 'shopping', icon: '🛍️', name: '購物', types: ['shopping_mall', 'department_store', 'market'], core: ['shopping_mall', 'department_store'] },
  { id: 'stay', ic: 'lodging', icon: '🏨', name: '住宿', types: ['lodging'] },
];
const fmtDist = m => m == null ? '' : m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} 公尺` : `${(m / 1000).toFixed(1)} 公里`;
function distM(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(Object.assign(new Error('NoGeo'), { geo: 0 })); return; }
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, at: Date.now() }),
      e => reject(Object.assign(new Error('Geo'), { geo: e.code })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
}
function geoErrMsg(e) {
  return e.geo === 1 ? '沒有定位權限：請到手機的「設定」允許這個網頁（或 APP）使用位置，再試一次'
    : e.geo === 2 ? '目前抓不到位置，請確認已開啟定位服務，或到室外再試'
      : e.geo === 3 ? '定位逾時，請再試一次'
        : '這個瀏覽器不支援定位';
}
async function gNearbySearch(center, cat) {
  await withTimeout(loadGoogleMaps(S.data.settings.googleKey), 15000);
  const lib = await google.maps.importLibrary('places');
  const run = types => withTimeout(lib.Place.searchNearby({
    fields: ['id', 'displayName', 'formattedAddress', 'rating', 'userRatingCount', 'location'],
    locationRestriction: { center, radius: NEAR_RADIUS },
    includedTypes: types,
    maxResultCount: 20,
    rankPreference: (lib.SearchNearbyRankPreference && lib.SearchNearbyRankPreference.DISTANCE) || 'DISTANCE',
    language: 'zh-TW',
  }), 15000).then(r => { gCount('near'); return r; });
  let res;
  try { res = await run(cat.types); } catch (err) {
    if (!cat.core || gmapsAuthFailed || /逾時/.test(String(err && err.message))) throw err;
    console.warn('附近搜尋：改用基本類型再查一次', err);
    res = await run(cat.core);
  }
  return (res.places || []).map(r => {
    const loc = r.location ? { lat: r.location.lat(), lng: r.location.lng() } : null;
    return { r, dist: loc ? distM(center, loc) : null };
  }).sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9));
}
async function runNearby(f) {
  const cat = NEAR_CATS.find(c => c.id === f.gNear.cat) || NEAR_CATS[0];
  f.gResults = null;
  f.gStage = '搜尋附近中…';
  rerender();
  const list = await gNearbySearch({ lat: f.gNear.lat, lng: f.gNear.lng }, cat);
  if (S.form !== f || !f.gNear) return;
  f.gResults = list.map(({ r, dist }) => ({
    id: r.id, name: r.displayName || '', address: r.formattedAddress || '',
    rating: r.rating || null, count: r.userRatingCount || 0, dist,
    exists: S.data.places.some(p => p.id !== f.id && p.google && p.google.placeId === r.id),
  }));
}

/* 打字即時建議（Autocomplete）。同一次「打字→選取」共用一個 session token，
   Google 只收最後取得地點資料的費用，打字過程的建議不另外計費。 */
const gAC = { token: null, tokenAt: 0, n: 0, preds: new Map(), seq: 0, timer: 0, lastQ: '', errAt: 0 };
function gResetSuggest(newSession) {
  clearTimeout(gAC.timer);
  gAC.seq++;
  gAC.lastQ = '';
  gAC.preds = new Map();
  if (newSession) gAC.token = null;
}
async function gAutocomplete(input) {
  await withTimeout(loadGoogleMaps(S.data.settings.googleKey), 15000);
  const { AutocompleteSuggestion, AutocompleteSessionToken } = await google.maps.importLibrary('places');
  if (!gAC.token || Date.now() - gAC.tokenAt > 150000) { gAC.token = new AutocompleteSessionToken(); gAC.tokenAt = Date.now(); gAC.n = 0; }
  const { suggestions } = await withTimeout(AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input, sessionToken: gAC.token, language: 'zh-TW',
  }), 10000);
  gCount('ac');   // 先算進去；最後有選建議的話，這次的打字建議免費，再扣回來
  gAC.n++;
  return (suggestions || []).map(s => s.placePrediction).filter(p => p && p.placeId);
}
const ftext = t => (t && (t.text || String(t))) || '';
async function gSuggestFetch(f, q) {
  const seq = ++gAC.seq;
  try {
    const preds = await gAutocomplete(q);
    if (seq !== gAC.seq || S.form !== f || f.gBusy) return;
    gAC.lastQ = q;
    gAC.preds = new Map(preds.map(p => [p.placeId, p]));
    f.gSuggest = preds.map(p => ({
      id: p.placeId,
      main: ftext(p.mainText) || ftext(p.text),
      sub: ftext(p.secondaryText),
      exists: S.data.places.some(x => x.id !== f.id && x.google && x.google.placeId === p.placeId),
    }));
    updateGList();
  } catch (err) {
    if (seq !== gAC.seq) return;
    console.error(err);
    if (Date.now() - gAC.errAt > 8000) { gAC.errAt = Date.now(); toast(googleErrMsg(err), 6000); }
  }
}
const PRICE_MAP = { INEXPENSIVE: 1, MODERATE: 2, EXPENSIVE: 3, VERY_EXPENSIVE: 4 };
async function gFetchPlace(id, pred) {
  await withTimeout(loadGoogleMaps(S.data.settings.googleKey), 15000);
  const { Place } = await google.maps.importLibrary('places');
  // 從建議清單選的要用 toPlace()，才會帶上 session token
  const place = pred ? pred.toPlace() : new Place({ id, requestedLanguage: 'zh-TW' });
  await withTimeout(place.fetchFields({
    fields: ['id', 'displayName', 'formattedAddress', 'rating', 'userRatingCount', 'googleMapsURI', 'websiteURI',
      'internationalPhoneNumber', 'location', 'regularOpeningHours', 'reviews',
      'addressComponents', 'types', 'primaryType', 'priceLevel', 'priceRange', 'utcOffsetMinutes', 'businessStatus'],
  }), 15000);
  gCount('details');
  if (pred) { gCount('ac', -gAC.n); gAC.n = 0; }   // 選了建議：這一輪的打字建議不收費
  const comp = t => (place.addressComponents || []).find(c => (c.types || []).includes(t));
  const text = t => { const c = comp(t); return c ? c.longText || c.shortText || '' : ''; };
  const cc = comp('country');
  const country = cc ? (COUNTRY_MAP[cc.shortText] ? cc.shortText : 'X:' + (cc.longText || cc.shortText)) : '';
  const meta = {
    country,
    comps: { locality: text('locality') || text('postal_town'), admin2: text('administrative_area_level_2'), admin1: text('administrative_area_level_1'),
      admin3: text('administrative_area_level_3'), sub: text('sublocality_level_1') || text('sublocality'), hood: text('neighborhood') },
    types: [place.primaryType, ...(place.types || [])].filter(Boolean),
    price: PRICE_MAP[String(place.priceLevel || '').toUpperCase()] || 0,
  };
  return { google: googleSnapshot(place), meta };
}
function googleSnapshot(place) {
  const pr = place.priceRange;
  const oh = place.regularOpeningHours;
  const pt = x => (x ? [x.day, x.hour, x.minute] : null);
  return {
    placeId: place.id,
    name: place.displayName || '',
    address: place.formattedAddress || '',
    rating: place.rating ?? null,
    count: place.userRatingCount ?? 0,
    uri: place.googleMapsURI || '',
    website: place.websiteURI || '',
    phone: place.internationalPhoneNumber || '',
    lat: place.location ? place.location.lat() : null,
    lng: place.location ? place.location.lng() : null,
    hours: (oh && oh.weekdayDescriptions) || [],
    periods: ((oh && oh.periods) || []).filter(x => x && x.open).map(x => ({ o: pt(x.open), c: pt(x.close) })),
    utc: place.utcOffsetMinutes ?? null,
    status: place.businessStatus || '',
    priceRange: pr && pr.startPrice ? { cur: pr.startPrice.currencyCode, lo: pr.startPrice.units || 0, hi: pr.endPrice ? pr.endPrice.units || 0 : null } : null,
    reviews: (place.reviews || []).map(r => ({
      author: (r.authorAttribution && r.authorAttribution.displayName) || 'Google 使用者',
      authorUri: (r.authorAttribution && r.authorAttribution.uri) || '',
      rating: r.rating || 0,
      text: r.text || '',
      time: r.relativePublishTimeDescription || '',
    })),
    fetchedAt: Date.now(),
  };
}
/* 從 Google 地點類型猜 APP 的類別 */
const TYPE_RULES = [
  ['lodging', /lodging|hotel|motel|hostel|resort_hotel|bed_and_breakfast|guest_house|inn$|campground|camping_cabin|cottage|farmstay|private_guest_room/],
  ['cafe', /cafe|coffee|bakery|dessert|ice_cream|tea_house|tea_shop|bubble_tea|confectionery|donut|juice|chocolate|candy|cake|acai|bagel/],
  ['nightlife', /^bar$|night_club|(^|_)pub$|wine_bar|cocktail|karaoke|lounge|beer|brewery|izakaya/],
  ['food', /restaurant|food|meal_|diner|steak|ramen|noodle|sushi|barbecue|buffet|deli|bistro|brunch|breakfast|bar_and_grill|sandwich|pizza|burger|hot_pot|dumpling|snack|eatery|canteen/],
  ['activity', /amusement|theme_park|water_park|aquarium|zoo|(^|_)spa$|ski_resort|bowling|golf|tour_agency|tour_operator|event_venue|stadium|arena|casino|movie_theater|cinema|performing_arts|concert|adventure|wildlife|marina|sports|onsen|hot_spring/],
  ['nature', /(^|_)park$|national_park|beach|hiking|garden|natural_feature|mountain|lake|river|waterfall|island|woods|scenic|botanical|nature/],
  ['shopping', /store|shop|mall|market|outlet|supermarket|department/],
  ['attraction', /tourist_attraction|museum|gallery|temple|shrine|church|mosque|synagogue|place_of_worship|historical|monument|landmark|castle|palace|cultural|observation_deck|plaza|visitor_center|memorial|sculpture|fountain|bridge|tower|point_of_interest/],
];
function guessCategory(types) {
  for (const t of types || []) for (const [cat, re] of TYPE_RULES) if (re.test(t)) return cat;
  return '';
}
/* 從 Google 地址挑出最接近 APP 區域建議的名稱，例如「東京都」→「東京」 */
function pickRegion(code, comps) {
  const norm = s => String(s || '').replace(/臺/g, '台').replace(/県/g, '縣').trim();
  const strip = s => s.replace(/(特別自治市|特別市|廣域市|都|府|縣|道|市|區|区|省|州|郡)$/, '');
  const cands = [comps.locality, comps.admin2, comps.admin1].map(norm).filter(Boolean);
  const sugg = new Set();
  if (REGION_SUGGEST[code]) REGION_SUGGEST[code].split(',').forEach(s => sugg.add(s));
  S.data.places.filter(p => p.country === code && p.region).forEach(p => sugg.add(p.region));
  const alts = s => [s, s.replace(/（.*?）/g, '').trim(), ...((s.match(/（(.*?)）/) || [, ''])[1].split('・'))].filter(Boolean);
  for (const c of cands) for (const s of sugg) if (alts(s).includes(c)) return s;   // 完全相同優先
  for (const c of cands) {
    for (const s of sugg) {
      for (const a of alts(s)) {
        if (a.length >= 2 && (strip(c) === a || c.startsWith(a) || (strip(a).length >= 2 && strip(c) === strip(a)))) return s;
      }
    }
  }
  if (code === 'TW' && comps.admin1) return norm(comps.admin1);
  return cands[0] || '';
}
/* 城市底下的「區」：先看地址，再看 Google 的行政區欄位 */
function pickDistrict(code, region, comps, address) {
  const hit = districtFromAddress(code, address, region);
  if (hit) return hit;
  const c = comps || {};
  const cands = code === 'TW' ? [c.admin3, c.admin2, c.locality, c.sub].filter(x => /[區鄉鎮市]$/.test(x || ''))
    : code === 'HK' || code === 'MO' || code === 'SG' ? [c.hood, c.sub, c.locality]
      : [c.sub, c.locality, c.hood];
  const country = countryText(code);
  return cands.map(x => String(x || '').replace(/臺/g, '台').trim())
    .find(x => x && !sameArea(x, region) && !sameArea(x, country)) || '';
}
function applyGoogleToForm(f, g, meta) {
  if (g.name) f.name = g.name;
  if (g.address) f.address = g.address;
  if (g.uri) f.mapsUrl = g.uri;
  f.google = g;
  if (meta.country) f.countryText = countryText(meta.country);
  const region = pickRegion(meta.country, meta.comps);
  if (region) f.region = region;
  f.district = pickDistrict(meta.country, f.region, meta.comps, g.address);
  const cat = guessCategory(meta.types);
  if (cat) f.category = cat;
  if (meta.price && !f.price) f.price = meta.price;
}
function googleErrMsg(e) {
  const m = String((e && e.message) || e);
  if (gmapsAuthFailed || /AuthFailure|InvalidKey|API key|ApiNotActivated|RefererNotAllowed|PERMISSION_DENIED|403/i.test(m)) {
    return 'Google 金鑰無法使用：請確認金鑰正確、已啟用 Maps JavaScript API 與 Places API (New)，且網址限制包含目前網址';
  }
  return 'Google 查詢失敗：' + m;
}

/* ============================================================
 * 範例資料
 * ============================================================ */
function addSampleData() {
  const now = Date.now();
  const raw = [
    { name: '淺草寺', status: 'visited', category: 'attraction', country: 'JP', region: '東京', district: '台東區', rating: 5, recommend: true, visitDate: '2025-04-03', notes: '（範例）清晨 7 點前去人很少，雷門和五重塔都很好拍。', tags: ['寺廟', '拍照'], price: 1 },
    { name: '伏見稻荷大社', status: 'visited', category: 'attraction', country: 'JP', region: '京都', district: '伏見區', rating: 5, recommend: true, visitDate: '2025-04-06', notes: '（範例）千本鳥居一路往上爬，越上面人越少，記得穿好走的鞋。', tags: ['神社', '健行'] },
    { name: '黑門市場', status: 'wishlist', category: 'food', country: 'JP', region: '大阪', district: '中央區', notes: '（範例）想去吃海鮮，早上去比較新鮮。', tags: ['市場', '海鮮'], price: 2 },
    { name: '札幌雪祭', status: 'wishlist', category: 'activity', country: 'JP', region: '北海道（札幌・小樽）', district: '中央區', notes: '（範例）每年 2 月初舉辦，要提早訂住宿。', tags: ['冬季', '祭典'] },
    { name: '太魯閣國家公園', status: 'visited', category: 'nature', country: 'TW', region: '花蓮縣', district: '秀林鄉', rating: 5, recommend: true, visitDate: '2024-10-12', notes: '（範例）峽谷很壯觀，出發前記得查步道開放狀況。', tags: ['步道', '峽谷'] },
    { name: '赤崁樓', status: 'visited', category: 'attraction', country: 'TW', region: '台南市', district: '中西區', rating: 4, recommend: true, visitDate: '2024-06-01', notes: '（範例）晚上點燈很有氣氛，附近小吃很多。', tags: ['古蹟'] },
    { name: '恰圖恰週末市集', status: 'wishlist', category: 'shopping', country: 'TH', region: '曼谷', notes: '（範例）只有週末開，很大，記得穿輕便、帶水。', tags: ['市集'], price: 1 },
    { name: '清邁古城住宿（範例，可改成你訂的飯店）', status: 'wishlist', category: 'lodging', country: 'TH', region: '清邁', notes: '（範例）住古城內，走路就能逛週日夜市。', lodging: { price: 'NT$1,500', platform: 'Agoda', checkIn: '', checkOut: '', room: '雙人房含早餐' } },
    { name: '景福宮', status: 'wishlist', category: 'attraction', country: 'KR', region: '首爾', district: '鍾路區', notes: '（範例）穿韓服可以免費入場。', tags: ['宮殿', '韓服'] },
    { name: '羅浮宮', status: 'wishlist', category: 'attraction', country: 'FR', region: '巴黎', notes: '（範例）先上官網預約入場時段。', tags: ['博物館'] },
  ];
  raw.forEach((o, i) => S.data.places.push(normPlace({ ...o, id: uid(), createdAt: now - i * 1000, updatedAt: now - i * 1000 })));
  const start = new Date(); start.setDate(start.getDate() + 30);
  const end = new Date(start); end.setDate(end.getDate() + 4);
  const sd = localDate(start), ed = localDate(end);
  const list = normList({ id: uid(), name: '（範例）東京五日遊', country: 'JP', startDate: sd, endDate: ed, categories: buildCategories(DEFAULT_TEMPLATE_PICK, daysBetween(sd, ed)) });
  list.categories.forEach(c => c.items.slice(0, 2).forEach(i => { i.checked = true; }));
  S.data.lists.push(list);
  save();
}

/* ============================================================
 * 動作（點擊）
 * ============================================================ */
function clCtx(el) {
  const w = el.closest('[data-oid]');
  const kind = w.dataset.kind;
  const o = kind === 'tpl' ? tplById(w.dataset.oid) : listById(w.dataset.oid);
  const catEl = el.closest('[data-cat]');
  const cat = catEl && o ? o.categories.find(c => c.id === catEl.dataset.cat) : null;
  const itEl = el.closest('[data-item]');
  const item = itEl && cat ? cat.items.find(i => i.id === itEl.dataset.item) : null;
  return { kind, o, cat, item };
}
function swap(arr, i, j) { if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
function parseItemText(t) {
  const m = t.match(/^(.*?)\s*[x×＊*]\s*(\d{1,3})$/i);
  return m && m[1] ? { text: m[1].trim(), qty: Math.max(1, Number(m[2])) } : { text: t.trim(), qty: 1 };
}

const ACT = {
  back(el) { const h = el.dataset.href; if (el.dataset.drop && S.form) S.form.dropped = true; if (prevKey() === h) navBack(); else go(h); },
  closeSheet: () => closeSheet(false),
  openMenu: () => openSheet(menuHTML(), null, 'side'),
  menuGo(el) { closeSheet(true); go(el.getAttribute('href')); },
  resolve: el => resolveDialog(el.dataset.v),
  lbClose: () => closeLightbox(),
  lbNav: el => { if (!S.lb) return; S.lb.i = (S.lb.i + Number(el.dataset.d) + S.lb.ids.length) % S.lb.ids.length; showLb(); },
  expand: el => el.classList.toggle('expanded'),

  /* 關鍵字欄位：點建議＝加進輸入框，再點一次拿掉 */
  tagPick(el) {
    const input = el.closest('.tag-field').querySelector('input'), v = el.dataset.v, ts = parseTags(input.value);
    const same = t => plain(t) === plain(v);
    input.value = (ts.some(same) ? ts.filter(t => !same(t)) : [...ts, v]).join('、');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },
  /* 城市頁：點用過的關鍵字來篩選（整個字一樣才算），再點一次取消 */
  cityTag(el) {
    const f = S.ui.cf, k = plain(el.dataset.v);
    if (f.tags.includes(k)) f.tags = f.tags.filter(t => t !== k);
    else { f.tags = [...f.tags, k]; f.q = searchWords(f.q).filter(w => !k.includes(w)).join('、'); }   // 打到一半的「宵」換成點選的「宵夜」
    rerender();
  },
  clearCity() { S.ui.cf = newCF(); S.ui.openDays = []; S.ui.dayBar = false; rerender(); },
  setFilter: el => { setPath(S.ui, el.dataset.k, el.dataset.v); rerender(); },
  toggleInfo: el => { const o = S.ui.infoOpen, id = el.dataset.id; o[id] = !o[id]; rerender(); },
  toggleSubs: el => { (el.dataset.q ? S.ui.subQ.open : S.ui.subOpen)[el.dataset.k] = !el.dataset.open; rerender(); },
  togglePfRec: () => { S.ui.pf.rec = !S.ui.pf.rec; rerender(); },
  toggleOpenDay: el => {
    const d = Number(el.dataset.d), a = S.ui.openDays;
    S.ui.openDays = (a.includes(d) ? a.filter(x => x !== d) : [...a, d]).sort((x, y) => DAY_ORDER.indexOf(x) - DAY_ORDER.indexOf(y));
    S.ui.dayBar = true;
    rerender();
  },
  clearOpenDays: () => { S.ui.openDays = []; S.ui.dayBar = false; rerender(); },
  gotoPlaces: el => {
    S.ui.pf = { q: '', status: el.dataset.status || 'all', cat: 'all', country: el.dataset.country || 'all', sort: el.dataset.rec ? 'rating' : 'recent', rec: !!el.dataset.rec };
    go('#/places');
  },

  async loadSample() {
    if (S.data.places.length && !(await confirmDialog('會加入 10 個範例地點和 1 份範例清單，不會刪除你現有的資料。', { title: '載入範例資料', ok: '載入' }))) return;
    addSampleData();
    toast('已載入範例資料 🎉');
    if (location.hash === '#/countries' || !location.hash) rerender(); else go('#/countries');
  },

  /* 地點 */
  viewPhoto: el => { const p = placeById(el.dataset.pid) || drinkById(el.dataset.pid); if (p) openLightbox(p.photos, Math.max(0, p.photos.indexOf(el.dataset.id))); },
  markVisited(el) {
    const p = placeById(el.dataset.id);
    if (!p) return;
    S.mv = { rating: 0, rec: '' };
    openSheet(`<h3 class="sheet-title">去過「${esc(p.name)}」了！</h3>
      <div class="star-input" id="mvStars">${mvStarsInner()}</div>
      <div id="mvRec">${recPickHTML('', 'mvRec')}</div>
      <label class="field"><span>造訪日期</span><input type="date" id="mvDate" value="${localDate()}"></label>
      <label class="field"><span>心得評論</span><textarea id="mvNotes" rows="4" placeholder="好吃嗎？值得去嗎？">${esc(p.notes)}</textarea></label>
      ${tagFieldHTML(p.tags.join('、'), p.category, 'id="mvTags"')}
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="mvSave" data-id="${esc(p.id)}">儲存</button></div>`);
  },
  mvStar(el) {
    const v = Number(el.dataset.v);
    S.mv.rating = S.mv.rating === v ? 0 : v;
    if (S.mv.rating && S.mv.rec === 'no') { S.mv.rec = ''; $('#mvRec').innerHTML = recPickHTML('', 'mvRec'); }   // 點了星星就取消完全不推薦
    $('#mvStars').innerHTML = mvStarsInner();
  },
  mvRec(el) { S.mv.rec = S.mv.rec === el.dataset.v ? '' : el.dataset.v; if (S.mv.rec === 'no') S.mv.rating = 0; $('#mvRec').innerHTML = recPickHTML(S.mv.rec, 'mvRec'); $('#mvStars').innerHTML = mvStarsInner(); },
  mvSave(el) {
    const p = placeById(el.dataset.id);
    if (!p) return;
    Object.assign(p, { status: 'visited', rating: S.mv.rating, recommend: S.mv.rec === 'rec', notRec: S.mv.rec === 'no', visitDate: $('#mvDate').value, notes: $('#mvNotes').value.trim(), tags: parseTags($('#mvTags').value) });
    touch(p);
    closeSheet(true);
    toast('已移到「去過」🎉');
    rerender();
  },
  addExtRating(el) {
    const p = placeById(el.dataset.id);
    if (!p) return;
    const used = new Set(p.extRatings.map(r => r.platform));
    if (p.google) used.add('google');
    const def = p.category === 'lodging' ? ['booking', 'agoda', 'google'].find(x => !used.has(x)) || 'other' : ['google', 'tripadvisor'].find(x => !used.has(x)) || 'other';
    openSheet(`<h3 class="sheet-title">記錄平台評分</h3>
      <label class="field"><span>平台</span><select id="erPlat">${PLATFORMS.map(pl => `<option value="${pl.id}" ${pl.id === def ? 'selected' : ''}>${pl.name}（滿分 ${pl.max}）</option>`).join('')}</select></label>
      <div class="field-row">
        <label class="field"><span>分數</span><input id="erRating" type="number" step="0.1" min="0" inputmode="decimal" placeholder="例：4.5" autofocus></label>
        <label class="field"><span>評論數（選填）</span><input id="erCount" type="number" min="0" inputmode="numeric" placeholder="例：1200"></label>
      </div>
      <label class="field"><span>連結（選填）</span><input id="erUrl" type="url" inputmode="url" placeholder="貼上該平台的頁面網址"></label>
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="saveExtRating" data-id="${esc(p.id)}">儲存</button></div>`);
  },
  saveExtRating(el) {
    const p = placeById(el.dataset.id);
    const plat = $('#erPlat').value;
    const max = PLATFORM_MAP[plat].max;
    const rating = parseFloat($('#erRating').value);
    if (isNaN(rating) || rating < 0) { toast('請輸入分數'); return; }
    if (rating > max) { toast(`${PLATFORM_MAP[plat].name} 滿分是 ${max}`); return; }
    p.extRatings.push({ platform: plat, label: '', rating, max, count: parseInt($('#erCount').value, 10) || 0, url: normUrl($('#erUrl').value) });
    touch(p);
    closeSheet(true);
    rerender();
  },
  async delExtRating(el) {
    const p = placeById(el.dataset.id);
    const i = Number(el.dataset.i);
    if (!p || !p.extRatings[i]) return;
    if (!(await confirmDialog('刪除這筆平台評分？', { ok: '刪除', danger: true }))) return;
    p.extRatings.splice(i, 1);
    touch(p);
    rerender();
  },
  async fetchGoogle(el) {
    const p = placeById(el.dataset.id);
    if (!p) return;
    if (!S.data.settings.googleKey) { go('#/settings'); return; }
    const label = el.innerHTML;
    el.disabled = true;
    el.textContent = '向 Google 查詢中…';
    try {
      let placeId = el.dataset.research ? null : p.google && p.google.placeId;
      if (!placeId) {
        const c = countryInfo(p.country);
        const query = [p.name, p.address || [p.district, p.region, c.code ? c.name : ''].filter(Boolean).join(' ')].filter(Boolean).join(' ');
        const results = await gSearch(query);
        if (!results.length) { toast('Google 找不到這個地點，試著把名稱或地址寫完整一點'); return; }
        if (results.length === 1 && !el.dataset.research) placeId = results[0].id;
        else {
          placeId = await dialog(`<h3 class="sheet-title">是哪一個地點？</h3>
            <div class="menu">${results.map(r => `<button class="menu-item g-pick" data-act="resolve" data-v="${esc(r.id)}">
              <b>${esc(r.displayName)}</b><small>${esc(r.formattedAddress || '')}</small>
              ${r.rating ? `<small>★ ${esc(r.rating)}（${fmtNum(r.userRatingCount)} 則評論）</small>` : ''}</button>`).join('')}
            <button class="menu-item" data-act="resolve" data-v="">取消</button></div>`);
          if (!placeId) return;
        }
      }
      const { google: g, meta } = await gFetchPlace(placeId);
      p.google = g;
      if (!p.address && g.address) p.address = g.address;
      if (!p.price && meta.price) p.price = meta.price;
      if (!p.district && meta.country === p.country) p.district = pickDistrict(p.country, p.region, meta.comps, g.address);
      touch(p);
      toast('已更新 Google 資料');
    } catch (err) {
      console.error(err);
      toast(googleErrMsg(err), 6000);
    } finally {
      if (el.isConnected) { el.disabled = false; el.innerHTML = label; }
      rerender();
    }
  },
  async sharePlace(el) {
    const p = placeById(el.dataset.id);
    if (!p) return;
    const c = countryInfo(p.country);
    const lines = [`📍 ${p.name}`, `${c.flag} ${c.name}${[p.region, p.district, p.within].filter(Boolean).map(x => ' · ' + x).join('')}`];
    if (isVisited(p)) {
      const r = [p.rating ? `我的評分：${'★'.repeat(p.rating)}${'☆'.repeat(5 - p.rating)}` : '', p.recommend ? '👍 推薦' : p.notRec ? '👎 完全不推薦' : ''].filter(Boolean).join('  ');
      if (r) lines.push(r);
    }
    if (p.notes) lines.push('', p.notes);
    lines.push('', mapsUrlOf(p));
    await shareText(p.name, lines.join('\n'));
  },
  async delPlace(el) {
    const p = placeById(el.dataset.id);
    if (!p) return;
    const big = parentOf(p), nSub = subsOf(p).length;
    if (!(await confirmDialog(`確定要刪除「${esc(p.name)}」嗎？照片也會一起刪除，無法復原。${nSub ? `<br>裡面的 ${nSub} 個子地點會保留。` : ''}`, { title: '刪除地點', ok: '刪除', danger: true }))) return;
    for (const ph of p.photos) DB.delPhoto(ph).catch(() => {});
    S.data.places = S.data.places.filter(x => x.id !== p.id);
    save();
    toast('已刪除');
    const pk = prevKey();
    if (pk && (LIST_ROUTE.test(pk) || (big && pk === '#/place/' + big.id))) navBack();
    else navReplace(S.data.places.some(x => x.country === p.country) ? countryHref(p.country) : '#/countries');
  },

  /* 表單 */
  subAdd() {
    const f = S.form;
    if (!f) return;
    addSubNames(f);
    $('#subRows').innerHTML = subRowsHTML(f);
    const el = $('#subName');
    el.value = '';
    el.focus();
  },
  subDel(el) { S.form.subs.splice(Number(el.dataset.i), 1); $('#subRows').innerHTML = subRowsHTML(S.form); },
  formRec(el) {
    const f = S.form, cur = f.recommend ? 'rec' : f.notRec ? 'no' : '';
    const v = cur === el.dataset.v ? '' : el.dataset.v;
    f.recommend = v === 'rec'; f.notRec = v === 'no';
    if (f.notRec) f.rating = 0;   // 完全不推薦強制 0 星
    rerender();
  },
  formSet(el) {
    const k = el.dataset.k;
    let v = el.dataset.v;
    if (k === 'rating' || k === 'price') { v = Number(v); if (S.form[k] === v) v = 0; }
    S.form[k] = v;
    if (k === 'rating' && v) S.form.notRec = false;   // 點了星星就取消完全不推薦
    rerender();
  },
  formAddExt() {
    const f = S.form;
    const used = new Set(f.extRatings.map(r => r.platform));
    const order = f.category === 'lodging' ? ['booking', 'agoda', 'google', 'airbnb', 'trip', 'hotels'] : ['google', 'tripadvisor', 'tabelog', 'klook', 'kkday'];
    const plat = order.find(x => !used.has(x)) || 'other';
    f.extRatings.push({ platform: plat, label: '', rating: null, max: PLATFORM_MAP[plat].max, count: 0, url: '' });
    rerender();
  },
  formDelExt(el) { S.form.extRatings.splice(Number(el.dataset.i), 1); rerender(); },
  async gPick(el) {
    const f = S.form;
    if (!f || f.gBusy) return;
    const id = el.dataset.id;
    const pred = el.dataset.src === 'ac' ? gAC.preds.get(id) : null;
    clearTimeout(gAC.timer);
    gAC.seq++;                      // 丟掉還在路上的建議
    const hit = ((el.dataset.src === 'ac' ? f.gSuggest : f.gResults) || []).find(r => r.id === id);
    const to = await gPickTarget(f, id, hit ? hit.main || hit.name : '');   // 先問再查，取消就不會用到 Google 次數
    if (!to || S.form !== f || f.gBusy) return;
    f.gBusy = true;
    let toSubs = false;
    rerender();
    try {
      const { google: g, meta } = await gFetchPlace(id, pred);
      gResetSuggest(!!pred);        // 從建議選的：這次 session 結束，下次打字重新開始
      if (S.form !== f) return;
      f.gResults = null;
      f.gSuggest = null;
      f.gNear = null;
      if (to === 'sub') { addGoogleSub(f, g, meta); f.gQuery = ''; toSubs = true; return; }
      const big = formBig(f);
      applyGoogleToForm(f, g, meta);
      if (big && formBig(f) !== big) {   // 總店在別的城市之類的：還是跟著大地點，不然會跑到別的城市去
        f.countryText = countryText(big.country); f.region = big.region; f.district = big.district;
        toast(`已帶入 Google 資料。Google 上的地址在別的城市，一樣會收在「${big.name}」底下`, 5000);
      } else toast('已帶入 Google 資料，確認後按「儲存」', 3500);
    } catch (err) {
      console.error(err);
      toast(googleErrMsg(err), 6000);
    } finally {
      if (S.form === f) {
        f.gBusy = false;
        rerender();
        if (toSubs) $('#subCard').scrollIntoView({ block: 'center' });
      }
    }
  },
  gUnlink() { S.form.google = null; rerender(); },
  /* 📍 找附近：先定位（一分鐘內定位過就沿用），再查 Google */
  async gNearby() {
    const f = S.form;
    if (!f || f.gBusy) return;
    gResetSuggest(false);
    f.gSuggest = null;
    f.gBusy = true;
    try {
      let pos = f.gNear && Date.now() - f.gNear.at < 60000 ? f.gNear : null;
      if (!pos) {
        f.gStage = '定位中…';
        rerender();
        pos = await getPosition();
      }
      if (S.form !== f) return;
      f.gNear = { ...pos, cat: (f.gNear && f.gNear.cat) || 'all' };
      await runNearby(f);
    } catch (err) {
      console.error(err);
      if (S.form === f && !f.gResults) f.gNear = null;
      toast(err && err.geo != null ? geoErrMsg(err) : googleErrMsg(err), 6000);
    } finally {
      if (S.form === f) { f.gBusy = false; f.gStage = ''; rerender(); }
    }
  },
  async gNearCat(el) {
    const f = S.form;
    if (!f || f.gBusy || !f.gNear || f.gNear.cat === el.dataset.v) return;
    f.gNear.cat = el.dataset.v;
    f.gBusy = true;
    try { await runNearby(f); } catch (err) {
      console.error(err);
      toast(googleErrMsg(err), 6000);
      if (S.form === f && !f.gResults) f.gResults = [];
    } finally {
      if (S.form === f) { f.gBusy = false; f.gStage = ''; rerender(); }
    }
  },
  gNearClose() { const f = S.form; if (!f || f.gBusy) return; f.gNear = null; f.gResults = null; rerender(); },
  formDelPhoto(el) {
    const f = S.form;
    const id = el.dataset.id;
    f.photos = f.photos.filter(x => x !== id);
    if (f.addedPhotos.includes(id)) { f.addedPhotos = f.addedPhotos.filter(x => x !== id); DB.delPhoto(id).catch(() => {}); }
    rerender();
  },

  /* 行李清單 */
  newList(el) {
    const country = (el && el.dataset.country) || '';
    openSheet(`<h3 class="sheet-title">新增行李清單</h3>
      <label class="field"><span>清單名稱</span><input id="nlName" value="${country ? esc(countryInfo(country).name) + '之旅' : ''}" placeholder="例：2027 東京五日遊"></label>
      <label class="field"><span>目的地（選填）</span><input id="nlCountry" list="allCountries" value="${esc(countryText(country))}" placeholder="例：日本"></label>
      <div class="field-row">
        <label class="field"><span>出發日</span><input type="date" id="nlStart"></label>
        <label class="field"><span>回程日</span><input type="date" id="nlEnd"></label>
      </div>
      <div class="field"><span>套用範本（可複選）</span>
        <div class="tpl-grid">${S.data.templates.map(t => `<button type="button" class="tpl-chip ${DEFAULT_TEMPLATE_PICK.includes(t.id) ? 'on' : ''}" data-act="toggleOn" data-tpl="${esc(t.id)}">${esc(t.icon)} ${esc(t.name)}</button>`).join('')}</div>
      </div>
      <p class="hint">有填日期的話，上衣、內衣褲、襪子等會依天數自動算好數量。</p>
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="createList">建立清單</button></div>`);
  },
  toggleOn: el => el.classList.toggle('on'),
  createList() {
    const start = $('#nlStart').value, end = $('#nlEnd').value;
    if (start && end && end < start) { toast('回程日不能早於出發日'); return; }
    const country = resolveCountry($('#nlCountry').value);
    const name = $('#nlName').value.trim() || (country ? countryInfo(country).name + '之旅' : '我的旅行');
    const tplIds = $$('.sheet .tpl-chip.on').map(b => b.dataset.tpl);
    const l = { id: uid(), name, country, startDate: start, endDate: end, notes: '', categories: buildCategories(tplIds, daysBetween(start, end)), createdAt: Date.now(), updatedAt: Date.now() };
    S.data.lists.push(l);
    save();
    closeSheet(true);
    go('#/list/' + l.id);
  },
  toggleHideDone() { S.ui.hideDone = !S.ui.hideDone; rerender(); },
  toggleListEdit(el) { S.ui.listEdit = S.ui.listEdit === el.dataset.id ? null : el.dataset.id; rerender(); },
  toggleCat(el) { const id = el.closest('[data-cat]').dataset.cat; S.ui.collapsed[id] = !S.ui.collapsed[id]; rerender(); },
  clToggle(el) {
    const { o, item } = clCtx(el);
    if (!item) return;
    item.checked = !item.checked;
    touch(o);
    const prog = listProgress(o);
    rerender();
    if (item.checked && prog.total && prog.done === prog.total) toast('全部準備好了，出發吧！🎉');
  },
  clPerDay(el) { const { o, item } = clCtx(el); if (!item) return; item.perDay = !item.perDay; touch(o); rerender(); },
  clMoveItem(el) {
    const { o, cat, item } = clCtx(el);
    if (!item) return;
    const i = cat.items.indexOf(item);
    swap(cat.items, i, i + Number(el.dataset.d));
    touch(o); rerender();
  },
  clDelItem(el) {
    const { o, cat, item } = clCtx(el);
    if (!item) return;
    cat.items = cat.items.filter(x => x !== item);
    touch(o); rerender();
  },
  clMoveCat(el) {
    const { o, cat } = clCtx(el);
    const i = o.categories.indexOf(cat);
    swap(o.categories, i, i + Number(el.dataset.d));
    touch(o); rerender();
  },
  async clDelCat(el) {
    const { o, cat } = clCtx(el);
    if (!cat) return;
    if (cat.items.length && !(await confirmDialog(`刪除分類「${esc(cat.name)}」和裡面的 ${cat.items.length} 個項目？`, { ok: '刪除', danger: true }))) return;
    o.categories = o.categories.filter(c => c !== cat);
    touch(o); rerender();
  },
  async clAddCat(el) {
    const { o } = clCtx(el);
    const name = await promptDialog('新增分類', '', '例：伴手禮清單、攝影器材');
    if (!name) return;
    const cat = { id: uid(), name, items: [] };
    o.categories.push(cat);
    touch(o);
    S.ui.collapsed[cat.id] = false;
    S.ui.focus = `[data-cat="${cat.id}"] .cl-add input`;
    rerender();
  },
  listMenu(el) {
    const l = listById(el.dataset.id);
    if (!l) return;
    const id = esc(l.id);
    openSheet(`<h3 class="sheet-title">${esc(l.name)}</h3>
      <div class="menu">
        <button class="menu-item" data-act="editListInfo" data-id="${id}">${icon('pencil')} 編輯名稱、目的地、日期</button>
        <button class="menu-item" data-act="addFromTpl" data-id="${id}">${icon('puzzle')} 從範本加入項目</button>
        <button class="menu-item" data-act="uncheckAll" data-id="${id}">${icon('undo')} 全部取消勾選（下次再用）</button>
        <button class="menu-item" data-act="shareList" data-id="${id}">${icon('share')} 分享／複製成文字</button>
        <button class="menu-item" data-act="dupList" data-id="${id}">⧉ 複製這份清單</button>
        <button class="menu-item" data-act="saveAsTpl" data-id="${id}">${icon('save')} 另存為範本</button>
        <button class="menu-item danger" data-act="delList" data-id="${id}">${icon('trash')} 刪除清單</button>
      </div>`);
  },
  editListInfo(el) {
    const l = listById(el.dataset.id);
    openSheet(`<h3 class="sheet-title">編輯清單資訊</h3>
      <label class="field"><span>清單名稱</span><input id="elName" value="${esc(l.name)}"></label>
      <label class="field"><span>目的地</span><input id="elCountry" list="allCountries" value="${esc(countryText(l.country))}" placeholder="選填"></label>
      <div class="field-row">
        <label class="field"><span>出發日</span><input type="date" id="elStart" value="${esc(l.startDate)}"></label>
        <label class="field"><span>回程日</span><input type="date" id="elEnd" value="${esc(l.endDate)}"></label>
      </div>
      <label class="field"><span>備註</span><textarea id="elNotes" rows="3" placeholder="例：行李限重 23kg、記得帶伴手禮">${esc(l.notes)}</textarea></label>
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="saveListInfo" data-id="${esc(l.id)}">儲存</button></div>`);
  },
  saveListInfo(el) {
    const l = listById(el.dataset.id);
    const start = $('#elStart').value, end = $('#elEnd').value;
    if (start && end && end < start) { toast('回程日不能早於出發日'); return; }
    Object.assign(l, { name: $('#elName').value.trim() || l.name, country: resolveCountry($('#elCountry').value), startDate: start, endDate: end, notes: $('#elNotes').value.trim() });
    touch(l); closeSheet(true); rerender();
  },
  addFromTpl(el) {
    const l = listById(el.dataset.id);
    openSheet(`<h3 class="sheet-title">從範本加入項目</h3>
      <p class="sheet-msg">已經有的項目不會重複加入。</p>
      <div class="tpl-grid">${S.data.templates.map(t => `<button type="button" class="tpl-chip" data-act="toggleOn" data-tpl="${esc(t.id)}">${esc(t.icon)} ${esc(t.name)}</button>`).join('')}</div>
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="applyTpl" data-id="${esc(l.id)}">加入</button></div>`);
  },
  applyTpl(el) {
    const l = listById(el.dataset.id);
    const ids = $$('.sheet .tpl-chip.on').map(b => b.dataset.tpl);
    if (!ids.length) { toast('請至少選一個範本'); return; }
    const n = mergeCategories(l.categories, buildCategories(ids, daysBetween(l.startDate, l.endDate)));
    touch(l); closeSheet(true); rerender();
    toast(n ? `已加入 ${n} 個項目` : '這些項目都已經在清單裡了');
  },
  async uncheckAll(el) {
    const l = listById(el.dataset.id);
    closeSheet(true);
    if (!(await confirmDialog('把所有項目都改回「未完成」？', { ok: '全部取消勾選' }))) return;
    l.categories.forEach(c => c.items.forEach(i => { i.checked = false; }));
    touch(l); rerender();
  },
  async shareList(el) {
    const l = listById(el.dataset.id);
    closeSheet(true);
    const c = l.country ? countryInfo(l.country) : null;
    const lines = [`🧳 ${l.name}`];
    if (c || l.startDate) lines.push([c && `${c.flag} ${c.name}`, l.startDate && `${fmtDate(l.startDate)}${l.endDate ? ' – ' + fmtDate(l.endDate) : ''}`].filter(Boolean).join('  '));
    for (const cat of l.categories) {
      lines.push('', `【${cat.name}】`);
      cat.items.forEach(i => lines.push(`${i.checked ? '☑' : '☐'} ${i.text}${i.qty > 1 ? ' ×' + i.qty : ''}`));
    }
    await shareText(l.name, lines.join('\n'));
  },
  dupList(el) {
    const l = listById(el.dataset.id);
    const n = normList({ ...clone(l), id: uid(), name: l.name + '（複製）', createdAt: Date.now(), updatedAt: Date.now() });
    n.categories.forEach(c => { c.id = uid(); c.items.forEach(i => { i.id = uid(); i.checked = false; }); });
    S.data.lists.push(n);
    save(); closeSheet(true);
    toast('已複製清單');
    go('#/list/' + n.id);
  },
  async saveAsTpl(el) {
    const l = listById(el.dataset.id);
    closeSheet(true);
    const name = await promptDialog('另存為範本', l.name.replace(/（複製）$/, ''), '範本名稱');
    if (!name) return;
    const t = normTpl({ id: uid(), name, icon: '⭐', categories: l.categories.map(c => ({ name: c.name, items: c.items.map(i => ({ text: i.text, qty: i.qty })) })) });
    S.data.templates.push(t);
    save();
    toast(`已存成範本「${name}」`);
  },
  async delList(el) {
    const l = listById(el.dataset.id);
    closeSheet(true);
    if (!(await confirmDialog(`確定刪除「${esc(l.name)}」？無法復原。`, { title: '刪除清單', ok: '刪除', danger: true }))) return;
    S.data.lists = S.data.lists.filter(x => x.id !== l.id);
    save();
    if (prevKey() === '#/lists') navBack(); else navReplace('#/lists');
  },

  /* 範本 */
  async newTpl() {
    const name = await promptDialog('新增範本', '', '例：日本自由行、潛水旅行');
    if (!name) return;
    const t = { id: uid(), name, icon: '🧳', categories: [{ id: uid(), name, items: [] }] };
    S.data.templates.push(t);
    save();
    go('#/template/' + t.id);
  },
  async restoreTpl() {
    const missing = defaultTemplates().filter(d => !tplById(d.id));
    if (!missing.length) { toast('預設範本都還在喔'); return; }
    S.data.templates.push(...missing);
    save(); rerender();
    toast(`已補回 ${missing.length} 個預設範本`);
  },
  async delTpl(el) {
    const t = tplById(el.dataset.id);
    if (!(await confirmDialog(`刪除範本「${esc(t.name)}」？已建立的清單不受影響。`, { ok: '刪除', danger: true }))) return;
    S.data.templates = S.data.templates.filter(x => x.id !== t.id);
    save();
    if (prevKey() === '#/templates') navBack(); else navReplace('#/templates');
  },

  /* 設定 */
  async install() {
    if (!S.installEvt) return;
    S.installEvt.prompt();
    await S.installEvt.userChoice.catch(() => {});
    S.installEvt = null;
    rerender();
  },
  saveGKey() {
    const v = $('#gkey').value.trim();
    const changed = v !== S.data.settings.googleKey;
    S.data.settings.googleKey = v;
    save(); rerender();
    if (changed && window.google && window.google.maps) toast('已儲存。更換金鑰後請重新整理頁面才會生效', 4000);
    else toast(v ? '已儲存金鑰，到地點頁按「從 Google 帶入」試試看' : '已清除金鑰');
  },
  clearGKey() { S.data.settings.googleKey = ''; save(); rerender(); toast('已移除金鑰'); },
  async exportData() {
    toast('正在準備備份檔…');
    const photos = {};
    for (const id of allPhotoIds()) {
      const b = await DB.getPhoto(id);
      if (b) photos[id] = await blobToDataURL(b);
    }
    const data = clone(S.data);
    data.settings = { ...data.settings, googleKey: '' };
    const payload = { app: 'travel-notebook', version: 1, exportedAt: new Date().toISOString(), data, photos };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `旅遊筆記本備份-${localDate().replace(/-/g, '')}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    S.data.settings.lastBackup = Date.now();
    save(); rerender();
    toast('備份檔已下載，請妥善保存（金鑰不會包含在備份中）', 4000);
  },
  async clearAll() {
    const shared = SYNC.on ? '<br>這支手機會先停止共用，雲端的共用筆記本和對方的資料不受影響。' : '';
    if (!(await confirmDialog(`這支手機上所有地點、行李清單、旅遊手冊、手搖評價、照片都會被刪除，<b>無法復原</b>。建議先匯出備份。${shared}`, { title: '清除所有資料', ok: '全部刪除', danger: true }))) return;
    if (SYNC.on) await SYNC.stop();
    await DB.clearAll();
    [...photoCache.keys(), ...thumbCache.keys()].forEach(forgetPhoto);
    S.data = normalizeData(null);
    await flush();
    toast('已清除所有資料');
    go('#/countries');
  },
};

/* ---------- 即時輸入 ---------- */
/* 搜尋：打字停一下（0.12 秒）再重畫結果，地點多時打字才不會卡 */
let liveTimer = null;
function liveResults(sel, html) {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => { const r = $(sel); if (r) { r.innerHTML = html(); hydratePhotos(r); } }, 120);
}
const SEARCH_LIVE = new Set(['countries', 'city', 'places', 'drinkShops', 'drinks']);   // 邊打邊篩的搜尋框
const ZHUYIN = /[\u3100-\u312F\u31A0-\u31BF\u02C7\u02CA\u02CB\u02D9]/;
const LIVE = {
  countries(el) { S.ui.countryQ = el.value; liveResults('#countryResults', countryResultsHTML); },
  city(el) {
    S.ui.cf.q = el.value;
    liveResults('#cityResults', () => {
      const { parts: [, c, r] } = parseRoute();
      const code = c === '_' ? '' : c, region = r === '_' ? '' : r;
      return cityResultsHTML(code, region, `#/place/new?country=${encodeURIComponent(code)}&region=${encodeURIComponent(region)}`);
    });
  },
  tags(el) {
    const ts = parseTags(el.value).map(plain);
    el.closest('.tag-field').querySelectorAll('.chip').forEach(b => { const on = ts.includes(plain(b.dataset.v)); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  },
  places(el) { S.ui.pf.q = el.value; liveResults('#placeResults', placeResultsHTML); },
  countryInput(el) {
    const code = resolveCountry(el.value);
    $('#countryFlag').innerHTML = code ? flagArt(code) : icon('globe');
    $('#regionList').innerHTML = regionOptions(code);
    $('#districtList').innerHTML = districtOptions(code, S.form && S.form.region);
    updateWithin(S.form);
  },
  regionInput(el) { $('#districtList').innerHTML = districtOptions(resolveCountry(S.form && S.form.countryText), el.value); updateWithin(S.form); },
  gSuggest(el) {
    const f = S.form;
    if (!f || !S.data.settings.googleKey) return;
    clearTimeout(gAC.timer);
    const q = el.value.trim();
    const hadResults = !!f.gResults;
    f.gResults = null;                      // 重新打字就收起舊的搜尋結果
    if (q.length < 2) {
      gResetSuggest(false);
      f.gSuggest = null;
      updateGList();
      return;
    }
    if (hadResults) updateGList();
    if (ZHUYIN.test(q)) return;   // 注音還在組字，等選完字再查
    if (q === gAC.lastQ && f.gSuggest) return;
    gAC.timer = setTimeout(() => gSuggestFetch(f, q), 350);
  },
};

/* ---------- 變更事件 ---------- */
const CHG = {
  within() {
    const f = S.form, big = f && formBig(f);
    if (big) fillFromBig(f, big);
    updateWithin(f);
  },
  pf(el) { S.ui.pf[el.dataset.k] = el.value; rerender(); },
  cl(el) {
    const { o, cat, item } = clCtx(el);
    const f = el.dataset.f;
    if (f === 'catName' && cat) cat.name = el.value.trim() || cat.name;
    if (f === 'itemText' && item) { const t = el.value.trim(); if (t) item.text = t; else el.value = item.text; }
    if (f === 'itemQty' && item) { item.qty = Math.max(1, parseInt(el.value, 10) || 1); el.value = item.qty; }
    touch(o);
  },
  tplField(el) {
    const t = tplById(el.dataset.id);
    if (!t) return;
    const v = el.value.trim();
    if (v) t[el.dataset.f] = v; else el.value = t[el.dataset.f];
    save();
  },
  async addPhotos(el) {
    const f = S.form;
    const files = [...el.files].slice(0, MAX_PHOTOS - f.photos.length);
    el.value = '';
    if (!files.length) return;
    toast(`處理 ${files.length} 張照片中…`);
    let ok = 0;
    for (const file of files) {
      try {
        const blob = await compressImage(file);
        const id = 'ph-' + uid();
        await DB.putPhoto(id, blob);
        if (S.form !== f) { DB.delPhoto(id).catch(() => {}); return; }
        f.photos.push(id); f.addedPhotos.push(id); ok++;
      } catch (e) { console.error(e); toast(e.message || '有照片無法讀取'); }
    }
    if (S.form === f) rerender();
    if (ok) toast(`已加入 ${ok} 張照片`);
  },
  async importData(el) {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    let payload;
    try { payload = JSON.parse(await file.text()); } catch { toast('讀取失敗：檔案不是正確的 JSON'); return; }
    const d = payload && payload.data;
    if (!payload || payload.app !== 'travel-notebook' || !d || !Array.isArray(d.places)) { toast('這不是旅遊筆記本的備份檔'); return; }
    const hasDrinks = Array.isArray(d.drinks);   // 舊版備份沒有這個欄位
    const hasTrips = Array.isArray(d.trips);
    const mode = await choiceDialog('匯入備份', `備份檔內有 ${d.places.length} 個地點、${(d.lists || []).length} 份行李清單${hasTrips ? `、${d.trips.length} 本旅遊手冊` : ''}${hasDrinks ? `、${d.drinks.length} 杯手搖評價` : ''}。要怎麼匯入？${!hasDrinks && S.data.drinks.length ? '<br>這份備份沒有手搖評價，目前的手搖紀錄會保留。' : ''}${SYNC.on ? '<br>目前正在共用，匯入的內容也會同步給對方；共用中只能用「合併」，要完全還原請先停止共用。' : ''}`, [
      { v: 'merge', label: icon('merge') + ' 合併：保留目前資料，加入備份內容', cls: 'primary' },
      ...(SYNC.on ? [] : [{ v: 'replace', label: icon('cycle') + ' 取代：刪除目前資料，完全還原成備份', cls: 'danger' }]),
    ]);
    if (!mode) return;
    const incoming = normalizeData(d);
    const fixed = splitDupIds(incoming);
    const odd = incoming.places.filter(p => p.google && Array.isArray(p.google.periods) && p.google.periods.length && !weekSpans(p.google.periods)).length;
    const photos = payload.photos && typeof payload.photos === 'object' ? payload.photos : {};
    if (mode === 'replace') {
      if (!hasDrinks) incoming.drinks = S.data.drinks;
      if (!hasTrips) Object.assign(incoming, { trips: S.data.trips, stops: S.data.stops, expenses: S.data.expenses });
      const keep = new Set(hasDrinks ? [] : incoming.drinks.flatMap(x => x.photos));
      for (const ph of allPhotoIds()) if (!keep.has(ph)) await DB.delPhoto(ph).catch(() => {});
      incoming.settings.googleKey = S.data.settings.googleKey;
      S.data = incoming;
    } else {
      const mergeArr = (cur, inc) => {
        for (const x of inc) {
          const i = cur.findIndex(y => y.id === x.id);
          if (i < 0) cur.push(x);
          else if ((x.updatedAt || 0) > (cur[i].updatedAt || 0)) cur[i] = x;
        }
      };
      mergeArr(S.data.places, incoming.places);
      mergeArr(S.data.lists, incoming.lists);
      mergeArr(S.data.drinks, incoming.drinks);
      mergeArr(S.data.trips, incoming.trips);
      mergeArr(S.data.stops, incoming.stops);
      mergeArr(S.data.expenses, incoming.expenses);
      for (const t of incoming.templates) if (!tplById(t.id)) S.data.templates.push(t);
    }
    for (const [id, u] of Object.entries(photos)) {
      if (typeof u !== 'string' || !u.startsWith('data:image/')) continue;
      try { await DB.putPhoto(id, await dataURLToBlob(u)); forgetPhoto(id); } catch (e) { console.error(e); }
    }
    await flush();
    const notes = [fixed.same && `${fixed.same} 個重複的地點只留比較新的`, fixed.split && `${fixed.split} 個地點和別的地點編號一樣，已分開`, odd && `${odd} 個地點的營業時間不完整，先當作待確認`].filter(Boolean);
    toast(`匯入完成 ✓${notes.length ? `　${notes.join('；')}` : ''}`, notes.length ? 7000 : undefined);
    go('#/countries');
  },
};

/* ---------- 送出表單 ---------- */
const SUBMIT = {
  promptOk() { resolveDialog($('#promptInput').value); },
  async gSearch() {
    const f = S.form;
    if (!f || f.gBusy) return;
    const q = (f.gQuery || '').trim();
    if (!q) { toast('請輸入要搜尋的地點名稱'); $('#gQuery').focus(); return; }
    if (document.activeElement) document.activeElement.blur();
    gResetSuggest(false);
    f.gSuggest = null;
    f.gNear = null;
    f.gBusy = true;
    rerender();
    try {
      const rs = await gSearch(q);
      if (S.form !== f) return;
      f.gResults = rs.map(r => ({
        id: r.id, name: r.displayName || '', address: r.formattedAddress || '',
        rating: r.rating || null, count: r.userRatingCount || 0,
        exists: S.data.places.some(p => p.id !== f.id && p.google && p.google.placeId === r.id),
      }));
    } catch (err) {
      console.error(err);
      toast(googleErrMsg(err), 6000);
    } finally {
      if (S.form === f) { f.gBusy = false; rerender(); }
    }
  },
  clAddItem(form) {
    const input = form.elements.text;
    const raw = input.value.trim();
    if (!raw) return;
    const { kind, o, cat } = clCtx(form);
    if (!cat) return;
    const { text, qty } = parseItemText(raw);
    const item = { id: uid(), text, qty };
    if (kind === 'tpl') item.perDay = false; else item.checked = false;
    cat.items.push(item);
    touch(o);
    S.ui.focus = `[data-cat="${cat.id}"] .cl-add input`;
    rerender();
  },
  async savePlace() {
    const f = S.form;
    const name = (f.name || '').trim();
    if (!name) { toast('請輸入名稱'); $('#fName').focus(); return; }
    if (spotKey(f.within) === spotKey(name)) {   // spotKey(name) 一定有字，沒填大地點時不會成立
      toast('「名稱」和「在哪個大地點裡面」一樣了。名稱請填攤位或店家；如果這就是大地點，把下面那格清空', 6000);
      $('#fName').focus();
      return;
    }
    const big = formBig(f);
    if (big) fillFromBig(f, big);
    const country = resolveCountry(f.countryText);
    if (!country) { toast('請選擇國家／地區'); $('#fCountry').focus(); return; }
    addSubNames(f);   // 打了名稱但忘了按「加入」的也算
    const dup = f.isNew && f.subs.length ? findBig(name, country, (f.region || '').trim(), f.id) : null;
    if (dup) {   // 已經有這個大地點了：子地點加進原本的，不要變成兩個同名的
      if (!(await confirmDialog(`清單裡已經有「${esc(dup.name)}」了，要把這 ${f.subs.length} 個子地點加進原本的「${esc(dup.name)}」嗎？<br>這一頁填的其他內容不會存。`, { title: '已經有這個地點', ok: '加進去' }))) { if (S.form === f) rerender(); return; }
      if (S.form !== f) return;
      const n = createSubs(dup, f.subs);
      discardForm();
      save();
      toast(n ? `已在${dup.name}加入 ${n} 個子地點 ✓` : '這些子地點都已經有了');
      navReplace('#/place/' + dup.id);
      return;
    }
    const visited = f.status === 'visited';
    const p = normPlace({
      id: f.id, name, status: f.status, category: f.category, country,
      region: (big && big.region) || (f.region || '').trim(),   // 「台中」和「台中市」這種寫法不同的，跟著大地點
      district: (f.district || '').trim() || (f.isNew ? undefined : ''),   // 新地點沒填時，依地址自動判斷
      within: big ? big.name : f.within,
      address: (f.address || '').trim(), mapsUrl: f.mapsUrl,
      rating: visited ? f.rating : 0, recommend: visited && f.recommend, notRec: visited && !f.recommend && !!f.notRec, visitDate: visited ? f.visitDate : '',
      notes: (f.notes || '').trim(), price: f.price,
      tags: parseTags(f.tagsText),
      extRatings: f.extRatings.filter(r => (r.rating != null && r.rating !== '') || r.url),
      photos: f.photos,
      lodging: f.category === 'lodging' ? f.lodging : null,
      google: f.google, createdAt: f.createdAt || Date.now(), updatedAt: Date.now(),
    });
    for (const ph of f.origPhotos) if (!p.photos.includes(ph)) DB.delPhoto(ph).catch(() => {});
    const i = S.data.places.findIndex(x => x.id === p.id);
    const old = i >= 0 ? S.data.places[i] : null;
    const kids = old && ['name', 'country', 'region', 'district'].some(k => old[k] !== p[k]) ? subsOf(old) : [];
    if (old) S.data.places[i] = p; else S.data.places.push(p);
    for (const k of kids) {   // 大地點改名、換城市：子地點跟著改，才不會散掉
      Object.assign(k, { within: p.name, country: p.country, region: p.region, district: k.district === old.district ? p.district : k.district, updatedAt: Date.now() });
    }
    const n = createSubs(p, f.subs);
    S.form = null;
    save();
    toast(`${f.isNew ? `已新增${n ? p.name : '地點'}` : '已儲存'}${n ? `${f.isNew ? '和' : '，加入'} ${n} 個子地點` : big && f.isNew ? `，收在${big.name}底下` : ''} ✓`);
    if (prevKey() === '#/place/' + (f.isNew && big ? big.id : p.id)) navBack();   // 從大地點按「新增」的，存完回到大地點，方便接著加
    else navReplace('#/place/' + p.id);
  },
};

/* 手搖評價的動作（js/drinks.js） */
Object.assign(ACT, DRINK_ACT);
Object.assign(LIVE, DRINK_LIVE);
Object.assign(CHG, DRINK_CHG);
Object.assign(SUBMIT, DRINK_SUBMIT);
/* 旅遊手冊的動作（js/trips.js） */
Object.assign(ACT, TRIP_ACT);
Object.assign(LIVE, TRIP_LIVE);
Object.assign(CHG, TRIP_CHG);
Object.assign(SUBMIT, TRIP_SUBMIT);
/* 共用筆記本的動作（js/sync.js） */
Object.assign(ACT, DRAW_ACT);
Object.assign(CHG, DRAW_CHG);

Object.assign(ACT, SYNC_ACT);

/* ============================================================
 * 事件委派
 * ============================================================ */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  try { await fn(el, e); } catch (err) { console.error(err); toast('發生錯誤：' + err.message); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (S.lb) closeLightbox(); else if (S.sheet) closeSheet(false); return; }
  if (S.lb && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    S.lb.i = (S.lb.i + (e.key === 'ArrowRight' ? 1 : -1) + S.lb.ids.length) % S.lb.ids.length; showLb(); return;
  }
  const el = e.target;
  if (e.key === 'Enter' && el.id === 'subName') { if (!e.isComposing && e.keyCode !== 229) { e.preventDefault(); ACT.subAdd(); } return; }   // 選注音字的 Enter 不算；也不要送出整張表單
  if ((e.key === 'Enter' || e.key === ' ') && el.matches && el.matches('li[data-act="clToggle"]')) { e.preventDefault(); ACT.clToggle(el); }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind && S.form) setPath(S.form, el.dataset.bind, readVal(el));
  if (e.isComposing && SEARCH_LIVE.has(el.dataset.live) && ZHUYIN.test(el.value)) return;   // 注音還在組字，選完字（compositionend）再篩
  if (el.dataset.live && LIVE[el.dataset.live]) LIVE[el.dataset.live](el);
});
document.addEventListener('compositionend', e => {
  const k = e.target.dataset && e.target.dataset.live;
  if (SEARCH_LIVE.has(k)) LIVE[k](e.target);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.bind && S.form) {
    setPath(S.form, el.dataset.bind, readVal(el));
    const m = el.dataset.bind.match(/^extRatings\.(\d+)\.platform$/);
    if (m) { const r = S.form.extRatings[Number(m[1])]; r.max = (PLATFORM_MAP[r.platform] || PLATFORM_MAP.other).max; }
    if (el.hasAttribute('data-rerender')) rerender();
  }
  if (el.dataset.chg && CHG[el.dataset.chg]) {
    Promise.resolve(CHG[el.dataset.chg](el, e)).catch(err => { console.error(err); toast('發生錯誤：' + err.message); });
  }
});
document.addEventListener('touchstart', () => {}, { passive: true });   // iPhone 要有這一行，按下去的樣式（:active）才會出現
document.addEventListener('submit', e => {
  const f = e.target;
  if (!f.dataset.submit) return;
  e.preventDefault();
  Promise.resolve().then(() => SUBMIT[f.dataset.submit](f)).catch(err => { console.error(err); toast('發生錯誤：' + err.message); });
});

/* ============================================================
 * 啟動
 * ============================================================ */
/* 這支手機存過筆記本的記號。資料庫打不開時，靠它分辨「第一次用」和「資料其實還在，只是讀不到」 */
const HAS_BOOK = 'tn-has-book';
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 不能用就算了 */ } };

/* 讀出筆記本。讀不到就丟出錯誤，絕對不能當成空的（後面會存檔，會把原本的資料蓋掉） */
async function loadBook() {
  await DB.open();
  let err;
  for (const ms of [0, 300, 1000]) {
    if (ms) await new Promise(r => setTimeout(r, ms));
    try {
      if (DB.isFallback && lsGet(HAS_BOOK)) throw new Error('資料庫暫時打不開');
      return await DB.get('data');
    } catch (e) { err = e; console.error(e); if (DB.isFallback) break; }
  }
  throw err;
}
function showLoadError(e) {
  $('#app').innerHTML = `<main class="content no-nav"><div class="empty"><div class="empty-icon">${icon('warn')}</div>
    <h2>暫時讀不到筆記本</h2>
    <p>手機的資料庫現在沒有回應。APP 先停在這裡，不會動到你原本的資料。</p>
    <p>請按「再試一次」。還是不行的話，把 APP 完全關掉再打開，或重新開機。</p>
    <div class="btn-row center"><button class="btn primary" data-act="bootRetry">${I.refresh} 再試一次</button></div>
    <p class="hint center">${esc((e && e.message) || '')}</p></div></main>`;
}
ACT.bootRetry = () => location.reload();

async function init() {
  VER.boot = swVersion();
  let raw;
  try { raw = await loadBook(); } catch (e) { showLoadError(e); return; }
  S.data = normalizeData(raw);
  if (!raw) await flush();
  if (DB.isFallback) setTimeout(() => toast('這個瀏覽器不能長期保存資料（可能是無痕模式），關掉後紀錄可能會不見', 8000), 600);
  else lsSet(HAS_BOOK, '1');

  const dl = document.createElement('datalist');
  dl.id = 'allCountries';
  dl.innerHTML = COUNTRIES.map(c => `<option value="${esc(c.name)}">${esc(c.en)}</option>`).join('');
  document.body.append(dl);

  await gUsageLoad();
  if (!location.hash) history.replaceState(null, '', '#/countries');
  window.addEventListener('hashchange', render);
  render();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush().then(() => SYNC.now());
    else { reloadIfIdle(); checkUpdate(); }
  });
  window.addEventListener('hashchange', reloadIfIdle);
  if (sessionStorage.getItem('tn-updated')) { sessionStorage.removeItem('tn-updated'); setTimeout(() => toast('已自動更新到最新版 ✓'), 400); }
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if (location.hash === '#/settings') rerender(); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  SYNC.init();
  startSW();
}
/* ---------- 有新版就自動更新 ----------
 * 程式直接從手機裡的快取打開（sw.js），所以沒訊號也能馬上用。
 * 開啟時、從背景切回來時，請瀏覽器在背後檢查有沒有新版；新版整套下載好、接手之後，
 * 在沒有編輯東西的時候重新載入（一直用舊程式的話，新欄位可能會被弄丟） */
const VER = { boot: null, reg: null, at: 0, stale: false };
/* 問目前負責的 sw.js 是哪一版（第一次開、或還是 v24 以前的舊版時沒有答案） */
function swVersion() {
  const c = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
  if (!c) return Promise.resolve('');
  return new Promise(res => {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => res(String(e.data || ''));
    setTimeout(() => res(''), 3000);
    c.postMessage('version', [ch.port2]);
  });
}
function startSW() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    const boot = await VER.boot, now = await swVersion();
    if (!boot) { VER.boot = Promise.resolve(now); return; }   // 剛安裝：畫面上的就是最新的，不用重新載入
    if (now && now !== boot) { VER.stale = true; reloadIfIdle(); }
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then(reg => { VER.reg = reg; VER.at = Date.now(); })
    .catch(err => console.warn('SW 註冊失敗', err));
}
function checkUpdate() {
  if (!VER.reg || VER.stale || Date.now() - VER.at < 60000) return;
  VER.at = Date.now();
  VER.reg.update().catch(() => { /* 離線就下次再查 */ });
}
function reloadIfIdle() {
  if (!VER.stale || document.visibilityState !== 'visible') return;
  const a = document.activeElement;
  if (S.form || S.sheet || S.lb || S.ui.listEdit || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;   // 正在編輯就等離開再更新
  VER.stale = false;
  flush().then(() => { sessionStorage.setItem('tn-updated', '1'); location.reload(); });
}

init();
