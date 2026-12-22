'use strict';
/* ============================================================
 * 旅遊手冊：一趟旅行的航班住宿、每日行程、記帳、行李準備、打卡地點
 *  - 輸入同一組分享碼的旅伴可以一起編輯
 *  - 每個行程、每筆花費各自同步，兩個人同時新增也不會互相蓋掉
 * 共用 app.js 的工具、表單與對話框（在 app.js 之前載入，動作由 app.js 併入）
 * ============================================================ */
const tsvg = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TI = {
  book: tsvg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 7h7M9 11h5"/>'),
  plane: tsvg('<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'),
  route: tsvg('<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>'),
  wallet: tsvg('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),
  checkin: tsvg('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><path d="m9 10 2 2 4-4"/>'),
};

/* ---------- 選項 ---------- */
const TRANSPORTS = [
  { id: 'walk', ic: 'walk', icon: '🚶', name: '步行' },
  { id: 'metro', ic: 'metro', icon: '🚇', name: '地鐵' },
  { id: 'bus', ic: 'bus', icon: '🚌', name: '巴士' },
  { id: 'taxi', ic: 'taxi', icon: '🚕', name: '計程車' },
  { id: 'train', ic: 'train', icon: '🚆', name: '火車' },
  { id: 'hsr', ic: 'hsr', icon: '🚄', name: '高鐵／新幹線' },
  { id: 'car', ic: 'car', icon: '🚗', name: '開車' },
  { id: 'plane', ic: 'plane', icon: '✈️', name: '飛機' },
  { id: 'boat', ic: 'boat', icon: '⛴️', name: '船' },
  { id: 'bike', ic: 'bike', icon: '🚲', name: '單車' },
];
const TRANSPORT_MAP = Object.fromEntries(TRANSPORTS.map(t => [t.id, t]));
const transportOf = v => TRANSPORT_MAP[v] || { id: v, ic: 'arrow', icon: '➡️', name: v };
const EXP_CATS = [
  { id: 'food', ic: 'food', icon: '🍜', name: '餐飲' },
  { id: 'stay', ic: 'lodging', icon: '🏨', name: '住宿' },
  { id: 'ticket', ic: 'ticket', icon: '🎫', name: '門票' },
  { id: 'traffic', ic: 'train', icon: '🚃', name: '交通' },
  { id: 'shop', ic: 'shopping', icon: '🛍️', name: '購物' },
  { id: 'gift', ic: 'gift', icon: '🎁', name: '伴手禮' },
  { id: 'other', ic: 'coins', icon: '💸', name: '其他' },
];
const EXP_CAT_MAP = Object.fromEntries(EXP_CATS.map(c => [c.id, c]));
const expCatOf = c => EXP_CAT_MAP[c] || { id: c, ic: 'tag', icon: '🏷️', name: c };   // 自行輸入的分類
const STAY_MINS = [30, 60, 90, 120, 180, 240];
const fmtMins = m => (m < 60 ? `${m} 分鐘` : `${Number.isInteger(m / 60) ? m / 60 : (m / 60).toFixed(1)} 小時`);
const DIRS = { go: { name: '去程', ic: 'takeoff', icon: '🛫' }, back: { name: '回程', ic: 'landing', icon: '🛬' }, mid: { name: '轉機・其他', ic: 'cycle', icon: '🔁' } };

/* 幣別：代碼、符號、名稱 */
const CURRENCIES = [
  ['TWD', 'NT$', '新台幣'], ['JPY', '¥', '日圓'], ['KRW', '₩', '韓元'], ['USD', 'US$', '美元'], ['EUR', '€', '歐元'],
  ['HKD', 'HK$', '港幣'], ['MOP', 'MOP$', '澳門幣'], ['CNY', 'RMB ', '人民幣'], ['THB', '฿', '泰銖'], ['SGD', 'S$', '新加坡幣'],
  ['MYR', 'RM', '馬幣'], ['VND', '₫', '越南盾'], ['PHP', '₱', '菲律賓披索'], ['IDR', 'Rp', '印尼盾'], ['GBP', '£', '英鎊'],
  ['AUD', 'A$', '澳幣'], ['NZD', 'NZ$', '紐幣'], ['CAD', 'C$', '加幣'], ['CHF', 'CHF ', '瑞士法郎'], ['TRY', '₺', '土耳其里拉'],
  ['AED', 'AED ', '阿聯迪拉姆'],
].map(([code, sym, name]) => ({ code, sym, name }));
const CUR_MAP = Object.fromEntries(CURRENCIES.map(c => [c.code, c]));
const curInfo = c => CUR_MAP[c] || { code: c, sym: c + ' ', name: c };
const COUNTRY_CUR = {
  TW: 'TWD', JP: 'JPY', KR: 'KRW', US: 'USD', HK: 'HKD', MO: 'MOP', CN: 'CNY', TH: 'THB', SG: 'SGD', MY: 'MYR', VN: 'VND',
  PH: 'PHP', ID: 'IDR', GB: 'GBP', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', TR: 'TRY', AE: 'AED',
  ...Object.fromEntries('FR,DE,IT,ES,NL,AT,BE,PT,GR,FI,IE,LU,SK,SI,EE,LV,LT,MT,CY,HR'.split(',').map(c => [c, 'EUR'])),
};
const DEC0 = new Set(['TWD', 'JPY', 'KRW', 'VND', 'IDR']);   // 平常不用小數的幣別
function fmtMoney(n, cur, round) {
  const v = Number(n) || 0;
  const dec = DEC0.has(cur) || (round && Math.abs(v) >= 100) ? 0 : 2;
  return `${v < 0 ? '−' : ''}${curInfo(cur).sym}${Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: dec })}`;
}
const curOptions = (cur, allowEmpty) => (allowEmpty ? `<option value="" ${cur ? '' : 'selected'}>（未設定）</option>` : '')
  + (cur && !CUR_MAP[cur] ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : '')
  + CURRENCIES.map(c => `<option value="${c.code}" ${c.code === cur ? 'selected' : ''}>${c.code} ${c.name}</option>`).join('');

/* ---------- 資料 ---------- */
const tripById = id => S.data.trips.find(t => t.id === id);
const stopById = id => S.data.stops.find(s => s.id === id);
const expById = id => S.data.expenses.find(e => e.id === id);
const stopsOf = tid => S.data.stops.filter(s => s.tripId === tid);
const expsOf = tid => S.data.expenses.filter(e => e.tripId === tid);
const tstr = v => String(v ?? '').trim();
const okDate = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const okTime = v => (/^\d{2}:\d{2}$/.test(v) ? v : '');
const okCur = v => (/^[A-Z]{3}$/.test(v) ? v : '');
const tTime = o => Number(o) || Date.now();

function normFlight(f) {
  if (!f || typeof f !== 'object') return null;
  const o = {
    id: tstr(f.id) || uid(), dir: DIRS[f.dir] ? f.dir : 'go',
    date: okDate(tstr(f.date)), no: tstr(f.no).toUpperCase(), airline: tstr(f.airline),
    from: tstr(f.from), to: tstr(f.to), dep: okTime(tstr(f.dep)), arr: okTime(tstr(f.arr)), arrDate: okDate(tstr(f.arrDate)),
    terminal: tstr(f.terminal), seat: tstr(f.seat), ref: tstr(f.ref), notes: tstr(f.notes),
  };
  return o.no || o.from || o.to || o.airline ? o : null;
}
function normStay(s) {
  if (!s || typeof s !== 'object' || !tstr(s.name)) return null;
  return {
    id: tstr(s.id) || uid(), name: tstr(s.name), address: tstr(s.address),
    checkIn: okDate(tstr(s.checkIn)), inTime: okTime(tstr(s.inTime)), checkOut: okDate(tstr(s.checkOut)), outTime: okTime(tstr(s.outTime)),
    ref: tstr(s.ref), price: tstr(s.price), url: normUrl(s.url), notes: tstr(s.notes), placeId: tstr(s.placeId),
  };
}
function normTrip(t) {
  if (!t || typeof t !== 'object' || !tstr(t.name)) return null;
  const rates = {};
  if (t.rates && typeof t.rates === 'object') {
    for (const [k, v] of Object.entries(t.rates)) { const n = Number(v); if (okCur(k) && n > 0 && isFinite(n)) rates[k] = n; }
  }
  return {
    id: tstr(t.id) || uid(), name: tstr(t.name), country: tstr(t.country), city: tstr(t.city),
    startDate: okDate(tstr(t.startDate)), endDate: okDate(tstr(t.endDate)),
    people: Math.max(0, Math.min(99, Math.round(Number(t.people) || 0))),
    members: [...new Set((Array.isArray(t.members) ? t.members : []).map(tstr).filter(Boolean))],
    cur: okCur(t.cur), home: okCur(t.home) || 'TWD', rates,
    flights: (Array.isArray(t.flights) ? t.flights : []).map(normFlight).filter(Boolean),
    stays: (Array.isArray(t.stays) ? t.stays : []).map(normStay).filter(Boolean),
    info: tstr(t.info), listId: tstr(t.listId),
    createdAt: tTime(t.createdAt), updatedAt: tTime(t.updatedAt),
  };
}
function normStop(s) {
  if (!s || typeof s !== 'object' || !tstr(s.tripId) || !tstr(s.title)) return null;
  return {
    id: tstr(s.id) || uid(), tripId: tstr(s.tripId), date: okDate(tstr(s.date)), time: okTime(tstr(s.time)),
    title: tstr(s.title), transport: tstr(s.transport).slice(0, 20),
    mins: Math.max(0, Math.min(1440, Math.round(Number(s.mins) || 0))),
    placeId: tstr(s.placeId), address: tstr(s.address), notes: tstr(s.notes), done: !!s.done,
    createdAt: tTime(s.createdAt), updatedAt: tTime(s.updatedAt),
  };
}
function normExp(e) {
  if (!e || typeof e !== 'object' || !tstr(e.tripId)) return null;
  const amount = Number(e.amount);
  if (!isFinite(amount) || amount <= 0) return null;
  return {
    id: tstr(e.id) || uid(), tripId: tstr(e.tripId), date: okDate(tstr(e.date)), title: tstr(e.title),
    cat: tstr(e.cat).slice(0, 20) || 'other', amount: Math.round(amount * 100) / 100, cur: okCur(e.cur) || 'TWD',
    payer: tstr(e.payer), split: e.split !== false, notes: tstr(e.notes),
    createdAt: tTime(e.createdAt), updatedAt: tTime(e.updatedAt),
  };
}

/* ---------- 計算 ---------- */
const wk = s => `（${WEEK[new Date(s + 'T00:00:00').getDay()]}）`;
const fmtDay = s => (s ? `${fmtShort(s)}${wk(s)}` : '');
function addMins(t, m) {
  if (!t || !m) return '';
  const [h, mi] = t.split(':').map(Number);
  const x = (h * 60 + mi + m) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}
function tripDates(t) {
  if (!t.startDate) return [];
  const end = t.endDate && t.endDate >= t.startDate ? t.endDate : t.startDate;
  const out = [];
  const d = new Date(t.startDate + 'T00:00:00');
  while (out.length < 120) { const s = localDate(d); out.push(s); if (s >= end) break; d.setDate(d.getDate() + 1); }
  return out;
}
const nightsOf = (a, b) => (a && b && b > a ? daysBetween(a, b) - 1 : 0);
const tripEnd = t => (t.endDate && t.endDate >= t.startDate ? t.endDate : t.startDate);
function tripPhase(t) {
  if (!t.startDate) return { k: 'nodate', text: '未設定日期' };
  const today = localDate();
  if (today < t.startDate) { const n = daysUntil(t.startDate); return { k: 'soon', n, text: n === 1 ? '明天出發' : `還有 ${n} 天` }; }
  if (today <= tripEnd(t)) { const n = daysBetween(t.startDate, today); return { k: 'now', n, text: `旅行中・第 ${n} 天` }; }
  return { k: 'past', text: '已結束' };
}
function sortTrips(ts) {
  const rank = { now: 0, soon: 1, nodate: 2, past: 3 };
  return ts.map(t => ({ t, p: tripPhase(t) })).sort((a, b) => rank[a.p.k] - rank[b.p.k]
    || (a.p.k === 'soon' ? a.t.startDate.localeCompare(b.t.startDate) : a.p.k === 'past' ? b.t.startDate.localeCompare(a.t.startDate) : b.t.updatedAt - a.t.updatedAt))
    .map(x => x.t);
}
/* 今年的日期不寫年份，手機上才放得下 */
const thisYear = d => d.slice(0, 4) === localDate().slice(0, 4);
const fmtNear = d => (thisYear(d) ? fmtShort(d) : fmtDate(d));
function tripDatesText(t, { year = false, week = true } = {}) {
  if (!t.startDate) return '';
  const end = tripEnd(t), w = d => (week ? wk(d) : '');
  return `${year ? fmtDate(t.startDate) : fmtNear(t.startDate)}${w(t.startDate)}${end !== t.startDate ? ` – ${fmtShort(end)}${w(end)}` : ''}`;
}
const sortFlights = fs => [...fs].sort((a, b) => `${a.date || '9'}${a.dep}`.localeCompare(`${b.date || '9'}${b.dep}`));
const sortStays = ss => [...ss].sort((a, b) => (a.checkIn || '9').localeCompare(b.checkIn || '9'));
const placeMap = p => (p.mapsUrl ? p.mapsUrl : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name || p.title, p.address].filter(Boolean).join(' '))}`);
/* 文字裡的網址變成可以點的連結 */
function linkify(text) {
  return String(text || '').split(/(https?:\/\/[^\s"'<>，。、）」]+)/g).map((part, i) => {
    if (!(i % 2)) return esc(part);
    const tail = (part.match(/[.,!?;:)\]]+$/) || [''])[0];
    const url = tail ? part.slice(0, -tail.length) : part;
    return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>${esc(tail)}`;
  }).join('');
}

/* 記帳：全部同一種幣別就直接加總；有好幾種就用匯率換算成「換算成」的幣別 */
const rateOf = (t, cur) => (cur === t.home ? 1 : t.rates[cur] || 0);
function moneySummary(t) {
  const es = expsOf(t.id);
  const curs = [...new Set(es.map(e => e.cur))];
  const base = curs.length === 1 ? curs[0] : t.home;
  const conv = e => (e.cur === base ? e.amount : rateOf(t, e.cur) ? e.amount * rateOf(t, e.cur) : null);
  const people = [...new Set([...t.members, ...es.filter(e => e.split && e.payer).map(e => e.payer)])];
  const paid = new Map(people.map(p => [p, 0]));
  const byCat = new Map(), byCur = new Map(), missing = new Set();
  let total = 0, shared = 0;
  for (const e of es) {
    byCur.set(e.cur, (byCur.get(e.cur) || 0) + e.amount);
    const v = conv(e);
    if (v == null) { missing.add(e.cur); continue; }
    total += v;
    byCat.set(e.cat, (byCat.get(e.cat) || 0) + v);
    if (e.split && e.payer) { paid.set(e.payer, paid.get(e.payer) + v); shared += v; }
  }
  return { es, base, total, byCat, byCur, missing, people, paid, shared };
}
function settleUp(sum) {
  if (sum.people.length < 2 || !sum.shared) return null;
  const share = sum.shared / sum.people.length;
  const eps = DEC0.has(sum.base) ? 0.5 : 0.005;
  const bal = sum.people.map(p => ({ p, paid: sum.paid.get(p), bal: sum.paid.get(p) - share }));
  const cred = bal.filter(x => x.bal > eps).map(x => ({ ...x })).sort((a, b) => b.bal - a.bal);
  const debt = bal.filter(x => x.bal < -eps).map(x => ({ ...x, bal: -x.bal })).sort((a, b) => b.bal - a.bal);
  const moves = [];
  for (let i = 0, j = 0; i < debt.length && j < cred.length;) {
    const m = Math.min(debt[i].bal, cred[j].bal);
    if (m > eps) moves.push({ from: debt[i].p, to: cred[j].p, amt: m });
    debt[i].bal -= m; cred[j].bal -= m;
    if (debt[i].bal <= eps) i++;
    if (cred[j].bal <= eps) j++;
  }
  return { share, bal, moves };
}

/* ---------- 共用元件 ---------- */
function tripNavItems(tab) {
  const m = /^trip\/([^/]+)/.exec(tab || '');
  if (!m) return [['trips', '旅遊手冊', TI.book], ['settings', '設定', I.settings]];
  const b = `trip/${m[1]}`;
  return [[b, '航班住宿', TI.plane], [b + '/days', '每日行程', TI.route], [b + '/money', '記帳', TI.wallet], [b + '/pack', '行李', I.luggage], [b + '/spots', '打卡地點', TI.checkin]];
}
function tripMenuSub() {
  const ts = sortTrips(S.data.trips);
  const next = ts.find(t => ['now', 'soon'].includes(tripPhase(t).k));
  if (next) return `${tripPhase(next).text}・${next.name}`;
  return ts.length ? `${ts.length} 本手冊` : '航班、行程、記帳、行李一本搞定';
}
const tripMissing = () => ({
  title: '找不到', back: '#/trips', tab: 'trips',
  body: `<div class="empty">${art('compass', 'empty-art')}<h2>找不到這趟旅程</h2><p>可能已經被刪除了。</p><a class="btn primary" href="#/trips">回旅遊手冊</a></div>`,
});
const tripPage = (t, sub, extra) => ({
  title: esc(t.name), back: '#/trips', tab: `trip/${t.id}${sub ? '/' + sub : ''}`,
  actions: `<button class="icon-btn" data-act="tripMenu" data-id="${esc(t.id)}" aria-label="旅程選項" title="旅程選項">${I.more}</button>`,
  ...extra,
});
function tripRow(t) {
  const c = t.country ? countryInfo(t.country) : null;
  const ph = tripPhase(t);
  const days = t.startDate ? daysBetween(t.startDate, tripEnd(t)) : 0;
  const meta = [[t.city, c && c.name].filter(Boolean).join('・'), tripDatesText(t, { week: false }), days && `${days} 天`].filter(Boolean).join(' · ');
  const ns = stopsOf(t.id).length;
  return `<a class="row" href="#/trip/${esc(t.id)}${ph.k === 'now' ? '/days' : ''}">
    <span class="flag-lg">${c ? flagArt(c.code) : icon('plane')}</span>
    <span class="row-main"><b>${esc(t.name)}</b><small>${esc(meta || '還沒設定目的地和日期')}</small>
      <span class="row-sub"><span class="pill trip-${ph.k}">${ph.text}</span>${ns ? `<span class="muted small">${ns} 個行程</span>` : ''}</span></span>${I.chevR}</a>`;
}

/* ---------- 旅遊手冊首頁 ---------- */
function viewTrips() {
  const ts = sortTrips(S.data.trips);
  const tip = SYNC.on ? '' : '<p class="hint">' + icon('people') + ' 想跟旅伴一起編輯？到「<a href="#/settings">設定 → 共用筆記本</a>」建立分享碼傳給對方，行程、記帳、行李清單就會同步。</p>';
  if (!ts.length) {
    return {
      title: '旅遊手冊', tab: 'trips',
      body: `<div class="empty">
        ${art('plane', 'empty-art')}
        <h2>把下一趟旅行整理成一本手冊</h2>
        <p>航班住宿、每天的行程、一起記帳、行李準備、想去的打卡地點，通通放在一起，出門帶手機就好。</p>
        <a class="btn primary" href="#/trip/new">${I.plus} 建立旅遊手冊</a>
      </div>${tip}`,
    };
  }
  const next = ts.find(t => ['now', 'soon'].includes(tripPhase(t).k));
  let hero = '';
  if (next) {
    const ph = tripPhase(next);
    const c = next.country ? countryInfo(next.country) : null;
    const big = ph.k === 'now' ? `第 ${ph.n}<small> 天</small>` : `${ph.n}<small> 天後出發</small>`;
    hero = `<a class="hero trip trip-next" href="#/trip/${esc(next.id)}${ph.k === 'now' ? '/days' : ''}">
      <div class="hero-top">
        <div><div class="hero-label">${ph.k === 'now' ? '旅行中' : '下一趟旅行'}</div><div class="hero-big">${big}</div></div>
        ${art('suitcase', 'hero-art', c ? flagArt(c.code) : '')}
      </div>
      <div class="trip-next-name">${esc(next.name)}</div>
      <div class="trip-next-sub">${esc([tripDatesText(next), [next.city, c && c.name].filter(Boolean).join('・')].filter(Boolean).join(' · '))}</div>
    </a>`;
  }
  return {
    title: '旅遊手冊', tab: 'trips',
    body: `${hero}
      <section class="group"><h2 class="group-title">我的旅程<span class="count">${ts.length}</span></h2>
        <div class="card list">${ts.map(tripRow).join('')}</div></section>${tip}`,
    fab: fabHTML('#/trip/new', '新增旅程'),
  };
}

/* ---------- 第一頁：航班住宿 ---------- */
function tripHeroHTML(t) {
  const c = t.country ? countryInfo(t.country) : null;
  const ph = tripPhase(t);
  const days = t.startDate ? daysBetween(t.startDate, tripEnd(t)) : 0;
  const nights = days > 1 ? days - 1 : 0;
  const ppl = Math.max(t.people, t.members.length);
  const where = [t.city, c && c.name].filter(Boolean).join('・');
  return `<section class="hero trip trip-head">
    <div class="hero-top">
      <div class="trip-head-text">
        <div class="hero-label">${ph.text}</div>
        <h2 class="trip-title">${esc(t.name)}</h2>
        ${where ? `<p>${icon('pin')} ${esc(where)}</p>` : ''}
        ${t.startDate ? `<p>${icon('calendar')} ${tripDatesText(t)}</p>` : ''}
      </div>
      ${art('suitcase', 'hero-art', c ? flagArt(c.code) : '')}
    </div>
    <div class="trip-facts">
      <div><small>天數</small><b>${days ? `${days} 天${nights ? ` ${nights} 夜` : ''}` : '—'}</b></div>
      <div><small>人數</small><b>${ppl ? `${ppl} 人` : '—'}</b></div>
      <div><small>行程</small><b>${stopsOf(t.id).length} 個</b></div>
    </div>
    ${t.members.length ? `<div class="trip-members">${t.members.map(m => `<span>${esc(m)}</span>`).join('')}</div>` : ''}
  </section>`;
}
function flightCard(t, f) {
  const plus = f.arrDate && f.date && f.arrDate > f.date ? daysBetween(f.date, f.arrDate) - 1 : 0;
  const meta = [['航廈', f.terminal], ['座位', f.seat], ['訂位代號', f.ref]].filter(([, v]) => v);
  return `<a class="card flight" href="#/trip/${esc(t.id)}/flight/${esc(f.id)}">
    <div class="flight-top"><span class="badge dir-${f.dir}">${iconOf(DIRS[f.dir])} ${DIRS[f.dir].name}</span>
      ${f.date ? `<span class="muted">${fmtNear(f.date)}${wk(f.date)}</span>` : ''}
      <span class="flight-no">${esc([f.no, f.airline].filter(Boolean).join(' · '))}</span></div>
    <div class="flight-main">
      <div class="ap"><b>${f.dep || '--:--'}</b><span>${esc(f.from || '出發地')}</span></div>
      <div class="flight-line">${TI.plane}</div>
      <div class="ap r"><b>${f.arr || '--:--'}${plus ? `<sup>+${plus}</sup>` : ''}</b><span>${esc(f.to || '目的地')}</span></div>
    </div>
    ${meta.length ? `<div class="flight-meta">${meta.map(([k, v]) => `<span>${k} <b>${esc(v)}</b></span>`).join('')}</div>` : ''}
    ${f.notes ? `<p class="notes small">${esc(f.notes)}</p>` : ''}
  </a>`;
}
function stayCard(t, s) {
  const n = nightsOf(s.checkIn, s.checkOut);
  const meta = [['訂位代號', s.ref], ['價格', s.price]].filter(([, v]) => v);
  const side = (label, d, tm) => `<div><small>${label}</small><b>${d ? fmtDay(d) : '—'}</b>${tm ? `<span>${tm}</span>` : ''}</div>`;
  return `<div class="card stay">
    <a class="stay-main" href="#/trip/${esc(t.id)}/stay/${esc(s.id)}">
      <div class="stay-head"><span class="stay-ic">${icon('lodging')}</span><span class="row-main"><b>${esc(s.name)}</b>${s.address ? `<small>${esc(s.address)}</small>` : ''}</span>${n ? `<span class="badge neutral">${n} 晚</span>` : ''}</div>
      <div class="stay-dates">${side('Check-in', s.checkIn, s.inTime)}<span class="stay-arrow">→</span>${side('Check-out', s.checkOut, s.outTime)}</div>
      ${meta.length ? `<div class="flight-meta">${meta.map(([k, v]) => `<span>${k} <b>${esc(v)}</b></span>`).join('')}</div>` : ''}
      ${s.notes ? `<p class="notes small">${esc(s.notes)}</p>` : ''}
    </a>
    <div class="stay-links">
      <a href="${esc(placeMap(s))}" target="_blank" rel="noopener">${I.map} 地圖</a>
      ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${I.ext} 訂房頁面</a>` : ''}
      <a href="#/trip/${esc(t.id)}/stay/${esc(s.id)}">${I.edit} 編輯</a>
    </div>
  </div>`;
}
function viewTripInfo(t) {
  const fl = sortFlights(t.flights);
  const st = sortStays(t.stays);
  const head = (title, n, href) => `<h2 class="group-title">${title}${n ? ` <span class="n">${n}</span>` : ''}<a class="group-add" href="${href}">${I.plus} 新增</a></h2>`;
  return tripPage(t, '', {
    body: `${tripHeroHTML(t)}
      <section class="group">${head(icon('plane') + ' 航班', fl.length, `#/trip/${esc(t.id)}/flight/new`)}
        ${fl.length ? fl.map(f => flightCard(t, f)).join('') : `<a class="add-card" href="#/trip/${esc(t.id)}/flight/new">${TI.plane} 新增去程、回程航班</a>`}
      </section>
      <section class="group">${head(icon('lodging') + ' 住宿', st.length, `#/trip/${esc(t.id)}/stay/new`)}
        ${st.length ? st.map(s => stayCard(t, s)).join('') : `<a class="add-card" href="#/trip/${esc(t.id)}/stay/new">${icon('lodging')} 新增飯店、check in／check out 時間</a>`}
      </section>
      <section class="group">
        <h2 class="group-title">${icon('note')} 其他旅遊資訊<a class="group-add" href="#/trip/${esc(t.id)}/edit">${I.edit} 編輯</a></h2>
        <div class="card pad">${t.info ? `<p class="notes trip-info">${linkify(t.info)}</p>` : '<p class="muted small">簽證、網卡、交通票券、緊急聯絡電話、注意事項⋯都可以記在這裡，網址會變成可以點的連結。</p>'}</div>
      </section>`,
  });
}

/* ---------- 第二頁：每日行程 ---------- */
function dayEntries(t, d) {
  const out = [];
  if (d) {
    for (const f of t.flights) {
      if (f.date === d) out.push({ type: 'flight', time: f.dep, f, sort: f.dep || '00:00' });
      else if (f.arrDate === d) out.push({ type: 'arrive', time: f.arr, f, sort: f.arr || '00:00' });
    }
    for (const s of t.stays) {
      if (s.checkOut === d) out.push({ type: 'out', time: s.outTime, s, sort: s.outTime || '00:00' });
      if (s.checkIn === d) out.push({ type: 'in', time: s.inTime, s, sort: s.inTime || '99:99~' });
    }
  }
  for (const st of stopsOf(t.id)) if (st.date === d) out.push({ type: 'stop', time: st.time, st, sort: st.time || '99:99', c: st.createdAt });
  return out.sort((a, b) => a.sort.localeCompare(b.sort) || (a.c || 0) - (b.c || 0));
}
function entryHTML(t, e) {
  if (e.type === 'stop') {
    const st = e.st;
    const end = addMins(st.time, st.mins);
    const tr = st.transport ? transportOf(st.transport) : null;
    const meta = [st.mins ? `${icon('clock')} 停留 ${fmtMins(st.mins)}` : '', st.address ? `${icon('pin')} ${esc(st.address)}` : ''].filter(Boolean);
    return `${tr ? `<div class="tl-item tl-move"><span></span><span class="tl-rail"></span><span class="tl-move-text">${iconOf(tr)} ${esc(tr.name)}</span></div>` : ''}
    <div class="tl-item ${st.done ? 'done' : ''}">
      <div class="tl-time">${st.time}${end ? `<small>${end}</small>` : ''}</div>
      <div class="tl-rail"><button class="tl-dot" data-act="stopDone" data-id="${esc(st.id)}" aria-pressed="${st.done}" aria-label="${st.done ? '取消打卡' : '打卡：去過了'}">${I.check}</button></div>
      <button class="card tl-card" data-act="stopMenu" data-id="${esc(st.id)}">
        <b>${esc(st.title)}</b>
        ${meta.length ? `<span class="tl-meta">${meta.join('　')}</span>` : ''}
        ${st.notes ? `<span class="tl-notes">${esc(st.notes)}</span>` : ''}
      </button>
    </div>`;
  }
  const fixed = (icon, title, sub, href) => `<div class="tl-item fixed">
      <div class="tl-time">${e.time || ''}</div>
      <div class="tl-rail"><span class="tl-dot fixed" aria-hidden="true">${icon}</span></div>
      <a class="card tl-card fixed" href="${href}"><b>${title}</b>${sub ? `<span class="tl-meta">${sub}</span>` : ''}</a></div>`;
  const tid = esc(t.id);
  if (e.type === 'flight' || e.type === 'arrive') {
    const f = e.f;
    const route = [f.from, f.to].filter(Boolean).map(esc).join(' → ');
    return e.type === 'flight'
      ? fixed(icon('plane'), `${DIRS[f.dir].name}航班 ${esc(f.no)}`, [route, f.arr ? `${f.arr} 抵達` : ''].filter(Boolean).join('，'), `#/trip/${tid}/flight/${esc(f.id)}`)
      : fixed(icon('landing'), `抵達 ${esc(f.to || '')}`, `${esc(f.no)} 航班`, `#/trip/${tid}/flight/${esc(f.id)}`);
  }
  const s = e.s;
  return e.type === 'in'
    ? fixed(icon('lodging'), `Check-in ${esc(s.name)}`, s.address ? `${icon('pin')} ${esc(s.address)}` : '', `#/trip/${tid}/stay/${esc(s.id)}`)
    : fixed(icon('luggage'), `Check-out ${esc(s.name)}`, '', `#/trip/${tid}/stay/${esc(s.id)}`);
}
function viewTripDays(t) {
  const base = tripDates(t);
  const ss = stopsOf(t.id);
  const extra = [...new Set(ss.map(s => s.date).filter(d => d && !base.includes(d)))];
  const days = [...base, ...extra].sort();
  if (ss.some(s => !s.date)) days.push('');
  if (!days.length) {
    return tripPage(t, 'days', {
      body: `<div class="empty">${art('calendar', 'empty-art')}<h2>先設定旅行日期</h2>
        <p>填好出發和回程日期，就會排出每一天，上方可以左右切換日期。</p>
        <a class="btn primary" href="#/trip/${esc(t.id)}/edit">${I.calendar} 設定日期</a></div>`,
      fab: fabHTML(`#/trip/${esc(t.id)}/stop/new`, '新增行程'),
    });
  }
  const today = localDate();
  let sel = S.ui.tripDay[t.id];
  if (sel == null || !days.includes(sel)) sel = days.includes(today) ? today : days[0];
  S.ui.tripDay[t.id] = sel;
  const count = d => ss.filter(s => s.date === d).length;
  const strip = `<div class="day-strip" role="tablist" aria-label="切換日期">${days.map(d => {
    const i = base.indexOf(d);
    const label = !d ? '未定' : i >= 0 ? `D${i + 1}` : '額外';
    const n = count(d);
    return `<button class="day-chip ${d === sel ? 'on' : ''} ${d && d === today ? 'today' : ''}" role="tab" aria-selected="${d === sel}" data-act="tripDay" data-id="${esc(t.id)}" data-d="${d}">
      <small>${label}</small><b>${d ? fmtShort(d) : '—'}</b><span>${d ? '週' + WEEK[new Date(d + 'T00:00:00').getDay()] : '日期'}</span>${n ? `<i>${n}</i>` : ''}</button>`;
  }).join('')}</div>`;
  const idx = base.indexOf(sel);
  const entries = dayEntries(t, sel);
  const dayStops = ss.filter(s => s.date === sel);
  const done = dayStops.filter(s => s.done).length;
  const tonight = sel ? sortStays(t.stays).filter(s => s.checkIn && s.checkOut && s.checkIn <= sel && sel < s.checkOut) : [];
  const head = sel
    ? `<div class="day-head"><h2>${idx >= 0 ? `第 ${idx + 1} 天` : '旅行日期以外'}</h2><span>${fmtDate(sel)}${wk(sel)}${sel === today ? '・今天' : ''}</span>${dayStops.length ? `<span class="day-done">${done}/${dayStops.length} 打卡</span>` : ''}</div>`
    : '<div class="day-head"><h2>還沒排日期</h2><span>編輯行程填上日期，就會排進那一天</span></div>';
  const addHref = `#/trip/${esc(t.id)}/stop/new${sel ? `?date=${sel}` : ''}`;
  return tripPage(t, 'days', {
    body: `${strip}${head}
      ${entries.length ? `<div class="tl">${entries.map(e => entryHTML(t, e)).join('')}</div>` : `<div class="empty small">這天還沒有安排<br><a class="btn ghost sm" href="${addHref}">${I.plus} 新增行程</a></div>`}
      ${tonight.map(s => `<a class="tonight" href="#/trip/${esc(t.id)}">${icon('moon')} 今晚住 <b>${esc(s.name)}</b>${I.chevR}</a>`).join('')}
      ${t.country ? `<p class="hint">${icon('bulb')} 在「打卡地點」可以把收藏的想去地點直接排進某一天。點圓圈可以打卡。</p>` : ''}`,
    fab: fabHTML(addHref, '新增行程'),
  });
}

/* ---------- 第三頁：記帳 ---------- */
function expRow(t, e) {
  const ci = expCatOf(e.cat);
  const sub = [ci.name, e.payer && `${e.payer} 付`, !e.split && '個人'].filter(Boolean).join(' · ');
  const r = rateOf(t, e.cur);
  const approx = e.cur !== t.home && r ? `≈ ${fmtMoney(e.amount * r, t.home, true)}` : '';
  return `<a class="row exp-row" href="#/trip/${esc(t.id)}/exp/${esc(e.id)}"><span class="exp-ic">${iconOf(ci)}</span>
    <span class="row-main"><b>${esc(e.title || ci.name)}</b><small>${esc(sub)}</small></span>
    <span class="list-right"><b>${fmtMoney(e.amount, e.cur)}</b>${approx ? `<small>${approx}</small>` : ''}</span></a>`;
}
function viewTripMoney(t) {
  const sum = moneySummary(t);
  const tid = esc(t.id);
  const fab = fabHTML(`#/trip/${tid}/exp/new`, '記一筆');
  const memberTip = t.members.length < 2 ? `<p class="hint">${icon('people')} 在<a href="#/trip/${tid}/edit">旅程資訊</a>填上旅伴名字，記帳時選「誰付款」，就會自動算出誰該給誰多少。</p>` : '';
  if (!sum.es.length) {
    return tripPage(t, 'money', {
      body: `<div class="empty">${art('wallet', 'empty-art')}<h2>一起記帳，回來不用算</h2>
        <p>每筆花費記下日期、項目、分類、金額、幣別和誰付款，會自動加總；資料會存起來，旅伴也能一起記。</p>
        <a class="btn primary" href="#/trip/${tid}/exp/new">${I.plus} 記第一筆</a></div>${memberTip}`,
      fab,
    });
  }
  const ppl = Math.max(t.people, t.members.length, sum.people.length);
  const homeRate = sum.base !== t.home ? rateOf(t, sum.base) : 0;
  const hero = `<section class="hero trip money-hero">
    <div class="hero-top"><div><div class="hero-label">總花費</div>
    <div class="hero-big">${fmtMoney(sum.total, sum.base, true)}</div></div>${art('wallet', 'hero-art')}</div>
    ${homeRate ? `<div class="money-sub">≈ ${fmtMoney(sum.total * homeRate, t.home, true)}</div>` : ''}
    <div class="money-sub">${sum.es.length} 筆${ppl > 1 ? `・平均每人 ${fmtMoney(sum.total / ppl, sum.base, true)}` : ''}</div>
    ${sum.byCur.size > 1 ? `<div class="money-curs">${[...sum.byCur].map(([c, v]) => `<span>${fmtMoney(v, c)}</span>`).join('')}</div>` : ''}
  </section>`;
  const warn = sum.missing.size ? `<p class="hint warn">${icon('warn')} 還沒設定 ${[...sum.missing].join('、')} 的匯率，總花費還沒算進這些幣別的花費。到下方「匯率」填上就會換算。</p>` : '';
  const cats = [...sum.byCat].sort((a, b) => b[1] - a[1]);
  const catCard = cats.length ? `<section class="card pad"><h3 class="card-title">${icon('chart')} 分類</h3><div class="cat-bars">${cats.map(([c, v]) => {
    const ci = expCatOf(c);
    const pct = sum.total ? v / sum.total * 100 : 0;
    return `<div class="cat-bar"><span class="cb-name">${iconOf(ci)} ${esc(ci.name)}</span><span class="cb-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="cb-val">${fmtMoney(v, sum.base, true)}</span></div>`;
  }).join('')}</div></section>` : '';
  const st = settleUp(sum);
  const settle = st && sum.missing.size ? `<section class="card pad"><h3 class="card-title">${icon('people')} 分帳</h3>
    <p class="muted small">還有 ${[...sum.missing].join('、')} 的花費沒有匯率，填好匯率才算得出誰該給誰多少。</p></section>`
    : st ? `<section class="card pad"><h3 class="card-title">${icon('people')} 分帳</h3>
    <p class="muted small">大家平分的花費共 ${fmtMoney(sum.shared, sum.base, true)}，${sum.people.length} 人每人 ${fmtMoney(st.share, sum.base, true)}（標「個人」的不算）。</p>
    <div class="settle-list">${st.bal.map(b => `<div class="settle-row"><b>${esc(b.p)}</b><span class="muted">已付 ${fmtMoney(b.paid, sum.base, true)}</span><span class="${b.bal >= 0 ? 'plus' : 'minus'}">${b.bal >= 0 ? '多付 ' : '少付 '}${fmtMoney(Math.abs(b.bal), sum.base, true)}</span></div>`).join('')}</div>
    ${st.moves.length ? `<div class="settle-moves">${st.moves.map(m => `<div class="settle-move"><b>${esc(m.from)}</b><span>要給</span><b>${esc(m.to)}</b><span class="settle-amt">${fmtMoney(m.amt, sum.base, true)}</span></div>`).join('')}</div>` : '<p class="settle-ok">已經打平了 ✓</p>'}
  </section>` : '';
  const foreign = [...new Set([...sum.byCur.keys(), t.cur].filter(c => c && c !== t.home))];
  const rates = foreign.length ? `<section class="card pad"><h3 class="card-title">${icon('exchange')} 匯率</h3>
    ${foreign.map(c => `<div class="rate-input"><span>1 ${c} =</span><input type="number" step="any" min="0" inputmode="decimal" value="${t.rates[c] || ''}" data-chg="tripRate" data-id="${tid}" data-cur="${c}" placeholder="匯率" aria-label="1 ${c} 等於多少 ${t.home}"><span>${t.home}</span>
      <a class="small" href="https://www.google.com/search?q=${encodeURIComponent(`1 ${c} to ${t.home}`)}" target="_blank" rel="noopener">查匯率</a></div>`).join('')}
    <p class="muted small">匯率自己填（可以用換匯或刷卡的實際匯率），填了就會換算成 ${curInfo(t.home).name}，旅伴也看得到。</p></section>` : '';
  const byDate = new Map();
  for (const e of [...sum.es].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt)) {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  }
  const base = tripDates(t);
  const list = [...byDate].map(([d, es]) => {
    const i = base.indexOf(d);
    return `<section class="group"><h2 class="group-title">${d ? `${i >= 0 ? `D${i + 1}・` : ''}${fmtDate(d)}${wk(d)}` : '沒填日期'}<span class="count">${es.length} 筆</span></h2>
      <div class="card list">${es.map(e => expRow(t, e)).join('')}</div></section>`;
  }).join('');
  return tripPage(t, 'money', { body: `${hero}${warn}${catCard}${settle}${memberTip}${rates}${list}`, fab });
}

/* ---------- 第四頁：行李準備（沿用行李清單） ---------- */
function viewTripPack(t) {
  const l = listById(t.listId);
  const tid = esc(t.id);
  if (!l) {
    const others = S.data.lists.length;
    return tripPage(t, 'pack', {
      body: `<div class="empty">${art('suitcase', 'empty-art')}<h2>這趟要帶什麼？</h2>
        <p>從範本（證件、衣物、盥洗、電子產品⋯）建立這趟的行李清單，可以新增、編輯、勾選、刪除，共用時旅伴也能一起勾。</p>
        <button class="btn primary" data-act="tripNewList" data-id="${tid}">${I.plus} 建立行李清單</button>
        ${others ? `<button class="btn ghost" data-act="tripLinkList" data-id="${tid}">${I.luggage} 用已經建立的清單</button>` : ''}
      </div>`,
    });
  }
  const edit = S.ui.listEdit === l.id;
  const hide = S.ui.hideDone;
  const { total, done, pct } = listProgress(l);
  return tripPage(t, 'pack', {
    body: `<section class="card pad list-head">
        <div class="list-meta"><span class="flag-lg">${icon('luggage')}</span><div><b>${esc(l.name)}</b><small>${total ? `${total} 個項目` : '還沒有項目'}</small></div>
          <button class="icon-btn" data-act="tripListMenu" data-id="${tid}" aria-label="清單選項" title="清單選項">${I.more}</button></div>
        <div class="progress lg"><span style="width:${pct}%"></span></div>
        <div class="progress-text"><span>已完成 <b>${done}</b> / ${total}</span><span>${total && pct === 100 ? '全部準備好了 ' + icon('party') : pct + '%'}</span></div>
        <div class="list-tools">
          <button class="chip ${hide ? 'on' : ''}" data-act="toggleHideDone">${hide ? I.eye : I.eyeOff} ${hide ? '顯示已完成' : '隱藏已完成'}</button>
          <button class="chip ${edit ? 'on' : ''}" data-act="toggleListEdit" data-id="${esc(l.id)}">${edit ? I.check : I.edit} ${edit ? '完成編輯' : '編輯項目'}</button>
        </div>
      </section>
      ${checklistHTML(l, 'list', edit, hide)}`,
  });
}

/* ---------- 第五頁：打卡地點（筆記本裡這個國家／城市的地點） ---------- */
function viewTripSpots(t) {
  const tid = esc(t.id);
  if (!t.country) {
    return tripPage(t, 'spots', {
      body: `<div class="empty">${art('pin', 'empty-art')}<h2>先設定目的地</h2>
        <p>設定國家和城市後，這裡會列出你收藏的想去、去過的地點，可以直接排進行程、到了就打卡。</p>
        <a class="btn primary" href="#/trip/${tid}/edit">${I.edit} 設定目的地</a></div>`,
    });
  }
  const c = countryInfo(t.country);
  const inCity = p => !t.city || sameArea(p.region, t.city) || sameArea(p.district, t.city);
  const all = S.data.places.filter(p => p.country === t.country);
  const cityN = all.filter(inCity).length;
  const scope = t.city && S.ui.spotScope !== 'all' ? 'city' : 'all';
  const ps = scope === 'city' ? all.filter(inCity) : all;
  const newHref = `#/place/new?country=${encodeURIComponent(t.country)}${t.city ? `&region=${encodeURIComponent(t.city)}` : ''}`;
  const base = tripDates(t);
  const planned = new Map();
  for (const s of stopsOf(t.id)) if (s.placeId && !planned.has(s.placeId)) planned.set(s.placeId, s);
  const row = p => {
    const s = planned.get(p.id);
    const sub = s ? `<span class="badge plan">${icon('calendar')} ${s.date && base.includes(s.date) ? `D${base.indexOf(s.date) + 1} ` : ''}已排進行程</span>` : '';
    return `<div class="spot-item">${placeCard(p, { hideCountry: true, sub })}
      <div class="spot-btns">
        <button class="btn sm ghost" data-act="spotPlan" data-trip="${tid}" data-id="${esc(p.id)}">${I.plus} 行程</button>
        ${isVisited(p) ? '' : `<button class="btn sm primary" data-act="markVisited" data-id="${esc(p.id)}">${I.check} 打卡</button>`}
      </div></div>`;
  };
  const wish = sortPlaces(ps.filter(p => !isVisited(p)), 'recent');
  const been = sortPlaces(ps.filter(isVisited), 'recent');
  const seg = t.city ? `<div class="seg">${segBtn('spotScope', 'city', scope, esc(t.city), cityN)}${segBtn('spotScope', 'all', scope, `整個${esc(c.name)}`, all.length)}</div>` : '';
  const sec = (title, list) => (list.length ? `<section class="group"><h2 class="group-title">${title}<span class="count">${list.length}</span></h2><div class="card list">${list.map(row).join('')}</div></section>` : '');
  return tripPage(t, 'spots', {
    body: `${seg}
      ${ps.length ? `${sec('♡ 想去・還沒打卡', wish)}${sec('✓ 去過・已打卡', been)}` : `<div class="empty small">${art('camera', 'empty-art')}${scope === 'city' ? esc(t.city) : esc(c.name)}還沒有收藏的地點<br>
        <a class="btn ghost sm" href="${newHref}">${I.plus} 新增想去的地點</a></div>`}
      <p class="hint">${icon('bulb')} 這裡是旅遊足跡裡 ${flagArt(c.code)} ${esc(c.name)}${scope === 'city' ? `・${esc(t.city)}` : ''}的地點。按「行程」排進某一天，到了按「打卡」記下評價。</p>`,
    fab: fabHTML(newHref, '新增地點'),
  });
}

/* ---------- 表單 ---------- */
const formBack = (f, fallback) => (f.isNew ? (prevKey() || fallback) : fallback);
const formActions = back => `<div class="form-actions">
    <a class="btn ghost" href="${esc(back)}" data-act="back" data-href="${esc(back)}">取消</a>
    <button type="submit" class="btn primary">${I.check} 儲存</button></div>`;
const tPicks = (k, list, cur, toggle) => `<div class="pick">${list.map(o => `<button type="button" class="chip ${cur === o.v ? 'on' : ''}" data-act="tPick" data-k="${k}" data-v="${esc(o.v)}" ${toggle ? 'data-toggle="1"' : ''} aria-pressed="${cur === o.v}">${o.label}</button>`).join('')}</div>`;
const newForm = extra => ({ key: location.hash, isNew: true, id: uid(), addedPhotos: [], ...extra });
const editForm = (o, extra) => ({ key: location.hash, isNew: false, addedPhotos: [], ...clone(o), ...extra });

/* 旅程資訊 */
function viewTripForm(t) {
  if (!S.form || S.form.key !== location.hash) {
    S.form = t
      ? editForm(t, { countryText: countryText(t.country), membersText: t.members.join('、'), people: t.people || null })
      : newForm({ name: '', countryText: '', city: '', startDate: '', endDate: '', people: null, membersText: '', cur: '', home: 'TWD', info: '' });
  }
  const f = S.form;
  const back = f.isNew ? (prevKey() || '#/trips') : `#/trip/${f.id}`;
  const code = resolveCountry(f.countryText);
  return {
    title: f.isNew ? '新增旅程' : '編輯旅程資訊', back, hideNav: true, tab: f.isNew ? 'trips' : `trip/${f.id}`,
    body: `<form class="form" data-submit="saveTrip" novalidate autocomplete="off">
      <section class="card pad">
        <h3 class="card-title">${icon('compass')} 基本旅遊資訊</h3>
        <label class="field"><span>旅程名稱 <em>*</em></span><input id="tName" data-bind="name" value="${esc(f.name)}" placeholder="例：東京跨年五日遊"></label>
        <div class="field"><span>國家／地區</span><div class="input-flag"><span id="tFlag">${code ? flagArt(code) : icon('globe')}</span>
          <input data-bind="countryText" data-live="tripCountry" list="allCountries" value="${esc(f.countryText)}" placeholder="例：日本" aria-label="國家／地區"></div></div>
        <label class="field"><span>城市</span><input data-bind="city" list="tCityList" value="${esc(f.city)}" placeholder="例：東京"></label>
        <datalist id="tCityList">${regionOptions(code)}</datalist>
        <div class="field-row">
          <label class="field"><span>出發日期</span><input type="date" data-bind="startDate" value="${esc(f.startDate)}"></label>
          <label class="field"><span>回程日期</span><input type="date" data-bind="endDate" value="${esc(f.endDate)}"></label>
        </div>
      </section>
      <section class="card pad">
        <h3 class="card-title">${icon('people')} 旅遊人數</h3>
        <label class="field"><span>人數</span><input type="number" min="1" max="99" inputmode="numeric" data-bind="people" value="${f.people ?? ''}" placeholder="例：2"></label>
        <label class="field"><span>旅伴名字（用頓號分隔）</span><input data-bind="membersText" value="${esc(f.membersText)}" placeholder="例：我、小美、阿明"></label>
        <p class="hint">填了名字，記帳時就能選「誰付款」，自動算出誰該給誰多少。</p>
      </section>
      <section class="card pad">
        <h3 class="card-title">${icon('coins')} 幣別</h3>
        <div class="field-row">
          <label class="field"><span>當地貨幣</span><select id="tCur" data-bind="cur">${curOptions(f.cur || COUNTRY_CUR[code] || '', true)}</select></label>
          <label class="field"><span>換算成</span><select data-bind="home">${curOptions(f.home || 'TWD')}</select></label>
        </div>
      </section>
      <section class="card pad">
        <h3 class="card-title">${icon('note')} 其他旅遊資訊</h3>
        <label class="field"><textarea data-bind="info" rows="6" placeholder="簽證、網卡、交通票券、緊急聯絡電話、注意事項⋯網址會變成可以點的連結" aria-label="其他旅遊資訊">${esc(f.info)}</textarea></label>
      </section>
      ${f.isNew ? '' : `<button type="button" class="btn danger-ghost block" data-act="delTrip" data-id="${esc(f.id)}">${I.trash} 刪除這趟旅程</button>`}
      ${formActions(back)}
    </form>`,
  };
}

/* 航班 */
function viewFlightForm(t, fid) {
  if (!S.form || S.form.key !== location.hash) {
    const f0 = fid !== 'new' ? t.flights.find(x => x.id === fid) : null;
    if (fid !== 'new' && !f0) return tripMissing();
    const hasGo = t.flights.some(x => x.dir === 'go');
    S.form = f0 ? editForm(f0, { tripId: t.id })
      : newForm({ tripId: t.id, dir: hasGo ? 'back' : 'go', date: (hasGo ? t.endDate : t.startDate) || '', no: '', airline: '', from: '', to: '', dep: '', arr: '', arrDate: '', terminal: '', seat: '', ref: '', notes: '' });
  }
  const f = S.form;
  const back = `#/trip/${t.id}`;
  const inp = (k, label, ph, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input type="${type}" data-bind="${k}" value="${esc(f[k])}" ${ph ? `placeholder="${esc(ph)}"` : ''} ${extra}></label>`;
  return {
    title: f.isNew ? '新增航班' : '編輯航班', back, hideNav: true, tab: `trip/${t.id}`,
    body: `<form class="form" data-submit="saveFlight" novalidate autocomplete="off">
      <section class="card pad">
        <div class="field"><span>類型</span>${tPicks('dir', Object.entries(DIRS).map(([v, d]) => ({ v, label: `${iconOf(d)} ${d.name}` })), f.dir)}</div>
        <div class="field-row">${inp('date', '起飛日期', '', 'date')}${inp('no', '航班編號', '例：BR198', 'text', 'id="fNo" autocapitalize="characters"')}</div>
        ${inp('airline', '航空公司', '例：長榮航空')}
      </section>
      <section class="card pad">
        <div class="field-row">${inp('from', '出發地／機場', '例：桃園 TPE')}${inp('to', '抵達地／機場', '例：成田 NRT')}</div>
        <div class="field-row">${inp('dep', '起飛時間', '', 'time')}${inp('arr', '抵達時間', '', 'time')}</div>
        ${inp('arrDate', '抵達日期（跨日才要填）', '', 'date')}
      </section>
      <section class="card pad">
        <div class="field-row">${inp('terminal', '航廈', '例：第二航廈')}${inp('seat', '座位', '例：32A')}</div>
        ${inp('ref', '訂位代號', '例：ABC123', 'text', 'autocapitalize="characters"')}
        <label class="field"><span>備註</span><textarea data-bind="notes" rows="3" placeholder="行李額度、報到櫃台、轉機資訊⋯">${esc(f.notes)}</textarea></label>
      </section>
      ${f.isNew ? '' : `<button type="button" class="btn danger-ghost block" data-act="delFlight" data-trip="${esc(t.id)}" data-id="${esc(f.id)}">${I.trash} 刪除這個航班</button>`}
      ${formActions(back)}
    </form>`,
  };
}

/* 住宿 */
const lodgingPlaces = t => S.data.places.filter(p => p.category === 'lodging' && (!t.country || p.country === t.country));
function viewStayForm(t, sid) {
  if (!S.form || S.form.key !== location.hash) {
    const s0 = sid !== 'new' ? t.stays.find(x => x.id === sid) : null;
    if (sid !== 'new' && !s0) return tripMissing();
    const last = sortStays(t.stays).filter(s => s.checkOut).pop();
    S.form = s0 ? editForm(s0, { tripId: t.id })
      : newForm({ tripId: t.id, name: '', address: '', checkIn: (last && last.checkOut) || t.startDate || '', inTime: '', checkOut: t.endDate || '', outTime: '', ref: '', price: '', url: '', notes: '', placeId: '' });
  }
  const f = S.form;
  const back = `#/trip/${t.id}`;
  const inp = (k, label, ph, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input type="${type}" data-bind="${k}" value="${esc(f[k])}" ${ph ? `placeholder="${esc(ph)}"` : ''} ${extra}></label>`;
  return {
    title: f.isNew ? '新增住宿' : '編輯住宿', back, hideNav: true, tab: `trip/${t.id}`,
    body: `<form class="form" data-submit="saveStay" novalidate autocomplete="off">
      <section class="card pad">
        ${inp('name', '飯店名稱 <em>*</em>', '例：新宿華盛頓酒店', 'text', 'id="sName" list="stayPlaceList"')}
        <datalist id="stayPlaceList">${lodgingPlaces(t).map(p => `<option value="${esc(p.name)}"></option>`).join('')}</datalist>
        ${inp('address', '地址', '用來開地圖導航；從住宿收藏選的會自動帶入')}
      </section>
      <section class="card pad">
        <div class="field-row">${inp('checkIn', 'Check-in 日期', '', 'date')}${inp('inTime', 'Check-in 時間', '', 'time')}</div>
        <div class="field-row">${inp('checkOut', 'Check-out 日期', '', 'date')}${inp('outTime', 'Check-out 時間', '', 'time')}</div>
      </section>
      <section class="card pad">
        <div class="field-row">${inp('ref', '訂位代號', '例：1234567890')}${inp('price', '價格', '例：NT$12,000')}</div>
        ${inp('url', '訂房或飯店網址', '貼上 Booking、Agoda 或飯店官網的網址', 'url', 'inputmode="url"')}
        <label class="field"><span>備註</span><textarea data-bind="notes" rows="3" placeholder="房型、早餐、寄放行李、門禁時間⋯">${esc(f.notes)}</textarea></label>
      </section>
      ${f.isNew ? '' : `<button type="button" class="btn danger-ghost block" data-act="delStay" data-trip="${esc(t.id)}" data-id="${esc(f.id)}">${I.trash} 刪除這個住宿</button>`}
      ${formActions(back)}
    </form>`,
  };
}

/* 每日行程的一站 */
function viewStopForm(t, sid, q) {
  if (!S.form || S.form.key !== location.hash) {
    const s0 = sid !== 'new' ? stopById(sid) : null;
    if (sid !== 'new' && (!s0 || s0.tripId !== t.id)) return tripMissing();
    S.form = s0 ? editForm(s0, {})
      : newForm({ tripId: t.id, date: okDate(q.date || '') , time: '', title: '', transport: '', mins: null, placeId: '', address: '', notes: '', done: false });
  }
  const f = S.form;
  const back = `#/trip/${t.id}/days`;
  const base = tripDates(t);
  const di = base.indexOf(f.date);
  const known = TRANSPORT_MAP[f.transport];
  return {
    title: f.isNew ? '新增行程' : '編輯行程', back, hideNav: true, tab: `trip/${t.id}`,
    body: `<form class="form" data-submit="saveStop" novalidate autocomplete="off">
      <section class="card pad">
        <label class="field"><span>景點／活動 <em>*</em></span><input id="stTitle" data-bind="title" list="stopPlaceList" value="${esc(f.title)}" placeholder="例：淺草寺、築地市場吃早餐"></label>
        <datalist id="stopPlaceList">${S.data.places.filter(p => !t.country || p.country === t.country).map(p => `<option value="${esc(p.name)}"></option>`).join('')}</datalist>
        <div class="field-row">
          <label class="field"><span>日期${di >= 0 ? `（第 ${di + 1} 天）` : ''}</span><input type="date" data-bind="date" value="${esc(f.date)}" ${t.startDate ? `min="${t.startDate}"` : ''} ${t.endDate ? `max="${tripEnd(t)}"` : ''} data-rerender></label>
          <label class="field"><span>時間</span><input type="time" data-bind="time" value="${esc(f.time)}"></label>
        </div>
      </section>
      <section class="card pad">
        <div class="field"><span>怎麼過去（交通方式）</span>
          ${tPicks('transport', TRANSPORTS.map(x => ({ v: x.id, label: `${iconOf(x)} ${x.name}` })), f.transport, true)}
          <input data-bind="transport" value="${known ? '' : esc(f.transport)}" placeholder="其他：例如纜車、包車" aria-label="其他交通方式"></div>
        <div class="field"><span>預計停留</span>
          ${tPicks('mins', STAY_MINS.map(m => ({ v: String(m), label: fmtMins(m) })), f.mins ? String(f.mins) : '', true)}
          <input type="number" min="0" max="1440" inputmode="numeric" data-bind="mins" value="${f.mins || ''}" placeholder="或自己填幾分鐘" aria-label="停留分鐘數"></div>
      </section>
      <section class="card pad">
        <label class="field"><span>地址</span><input data-bind="address" value="${esc(f.address)}" placeholder="用來開地圖導航；從收藏選的地點會自動帶入"></label>
        <label class="field"><span>備註</span><textarea data-bind="notes" rows="3" placeholder="要買的票、必點、注意事項、網址⋯">${esc(f.notes)}</textarea></label>
      </section>
      ${f.isNew ? '' : `<button type="button" class="btn danger-ghost block" data-act="delStop" data-id="${esc(f.id)}">${I.trash} 刪除這個行程</button>`}
      ${formActions(back)}
    </form>`,
  };
}

/* 一筆花費 */
function payerOptions(t) {
  return [...new Set([...t.members, ...expsOf(t.id).map(e => e.payer).filter(Boolean)])];
}
function viewExpForm(t, eid, q) {
  if (!S.form || S.form.key !== location.hash) {
    const e0 = eid !== 'new' ? expById(eid) : null;
    if (eid !== 'new' && (!e0 || e0.tripId !== t.id)) return tripMissing();
    const today = localDate();
    const inTrip = t.startDate && today >= t.startDate && today <= tripEnd(t);
    S.form = e0 ? editForm(e0, {})
      : newForm({ tripId: t.id, date: okDate(q.date || '') || (inTrip ? today : t.startDate || today), title: '', cat: 'food', amount: null, cur: t.cur || t.home, payer: (S.ui.lastPayer || {})[t.id] || '', split: true, notes: '' });
    if (!e0) S.ui.focus = '#eAmt';
  }
  const f = S.form;
  const back = `#/trip/${t.id}/money`;
  const payers = payerOptions(t);
  const curList = [...new Set([t.cur, t.home, f.cur].filter(Boolean))];
  return {
    title: f.isNew ? '記一筆' : '編輯花費', back, hideNav: true, tab: `trip/${t.id}`,
    body: `<form class="form" data-submit="saveExp" novalidate autocomplete="off">
      <section class="card pad">
        <div class="field-row amt-row">
          <label class="field"><span>金額 <em>*</em></span><input id="eAmt" type="number" step="any" min="0" inputmode="decimal" data-bind="amount" value="${f.amount ?? ''}" placeholder="0"></label>
          <label class="field"><span>幣別</span><select data-bind="cur">${curList.map(c => `<option value="${c}" ${c === f.cur ? 'selected' : ''}>${c} ${curInfo(c).name}</option>`).join('')}
            <optgroup label="其他幣別">${CURRENCIES.filter(c => !curList.includes(c.code)).map(c => `<option value="${c.code}">${c.code} ${c.name}</option>`).join('')}</optgroup></select></label>
        </div>
        <label class="field"><span>項目</span><input data-bind="title" value="${esc(f.title)}" placeholder="例：一蘭拉麵、地鐵一日券"></label>
        <div class="field-row">
          <label class="field"><span>日期</span><input type="date" data-bind="date" value="${esc(f.date)}"></label>
        </div>
      </section>
      <section class="card pad">
        <div class="field"><span>分類</span>
          ${tPicks('cat', EXP_CATS.map(c => ({ v: c.id, label: `${iconOf(c)} ${c.name}` })), f.cat)}
          <input data-bind="cat" value="${EXP_CAT_MAP[f.cat] ? '' : esc(f.cat)}" placeholder="自行輸入分類，例如：藥妝、按摩" aria-label="自行輸入分類"></div>
      </section>
      <section class="card pad">
        <div class="field"><span>誰付款</span>
          ${payers.length ? tPicks('payer', payers.map(p => ({ v: p, label: esc(p) })), f.payer, true) : ''}
          <input data-bind="payer" value="${payers.includes(f.payer) ? '' : esc(f.payer)}" placeholder="${payers.length ? '其他人：輸入名字' : '輸入名字，例如：我、小美'}" aria-label="誰付款"></div>
        <label class="switch-row"><input type="checkbox" data-bind="split" ${f.split ? 'checked' : ''}><span class="switch"></span>大家平分（關掉＝個人花費，不算進分帳）</label>
        <label class="field"><span>備註</span><textarea data-bind="notes" rows="2" placeholder="刷哪張卡、退稅⋯">${esc(f.notes)}</textarea></label>
      </section>
      ${f.isNew ? '' : `<button type="button" class="btn danger-ghost block" data-act="delExp" data-id="${esc(f.id)}">${I.trash} 刪除這筆</button>`}
      ${formActions(back)}
    </form>`,
  };
}

function routeTrip(parts, q) {
  if (parts[1] === 'new') return viewTripForm(null);
  const t = tripById(parts[1]);
  if (!t) return tripMissing();
  switch (parts[2]) {
    case undefined: return viewTripInfo(t);
    case 'edit': return viewTripForm(t);
    case 'days': return viewTripDays(t);
    case 'money': return viewTripMoney(t);
    case 'pack': return viewTripPack(t);
    case 'spots': return viewTripSpots(t);
    case 'flight': return viewFlightForm(t, parts[3] || 'new');
    case 'stay': return viewStayForm(t, parts[3] || 'new');
    case 'stop': return viewStopForm(t, parts[3] || 'new', q);
    case 'exp': return viewExpForm(t, parts[3] || 'new', q);
    default: return tripMissing();
  }
}

/* ---------- 分享成文字 ---------- */
function tripText(t) {
  const c = t.country ? countryInfo(t.country) : null;
  const L = [`✈️ ${t.name}`];
  if (t.startDate) L.push(`📅 ${tripDatesText(t, { year: true })}`);
  const where = [t.city, c && c.name].filter(Boolean).join('・');
  if (where) L.push(`📍 ${where}`);
  const fl = sortFlights(t.flights);
  if (fl.length) {
    L.push('', '【航班】');
    for (const f of fl) L.push(`${DIRS[f.dir].name} ${f.date ? fmtDay(f.date) : ''} ${f.no} ${[f.from, f.dep].filter(Boolean).join(' ')} → ${[f.to, f.arr].filter(Boolean).join(' ')}`.replace(/\s+/g, ' ').trim());
  }
  const st = sortStays(t.stays);
  if (st.length) {
    L.push('', '【住宿】');
    for (const s of st) L.push(`${s.name}　${fmtDay(s.checkIn)}${s.inTime ? ' ' + s.inTime : ''} – ${fmtDay(s.checkOut)}${s.outTime ? ' ' + s.outTime : ''}`.trim());
  }
  const base = tripDates(t);
  const ss = stopsOf(t.id);
  if (ss.length) {
    L.push('', '【每日行程】');
    const days = [...new Set([...base, ...ss.map(s => s.date).filter(Boolean)])].sort();
    for (const d of days) {
      const list = dayEntries(t, d).filter(e => e.type === 'stop');
      if (!list.length) continue;
      const i = base.indexOf(d);
      L.push(`${i >= 0 ? `D${i + 1} ` : ''}${fmtDay(d)}`);
      for (const { st: s } of list) L.push(`  ${s.time ? s.time + ' ' : ''}${s.title}${s.transport ? `（${transportOf(s.transport).name}）` : ''}`);
    }
  }
  return L.join('\n');
}

/* ---------- 動作 ---------- */
function tripGoBack(h) { if (prevKey() === h) navBack(); else navReplace(h); }
const TRIP_ACT = {
  async tripMenu(el) {
    const t = tripById(el.dataset.id);
    if (!t) return;
    const v = await choiceDialog(esc(t.name), esc(tripDatesText(t) || '還沒設定日期'), [
      { v: 'edit', label: icon('pencil') + ' 編輯旅程資訊（日期、人數、幣別⋯）' },
      { v: 'share', label: icon('share') + ' 分享行程（文字）' },
      { v: 'del', label: icon('trash') + ' 刪除這趟旅程', cls: 'danger' },
    ]);
    if (v === 'edit') go(`#/trip/${t.id}/edit`);
    else if (v === 'share') await shareText(t.name, tripText(t));
    else if (v === 'del') await TRIP_ACT.delTrip({ dataset: { id: t.id } });
  },
  async delTrip(el) {
    const t = tripById(el.dataset.id);
    if (!t) return;
    const ss = stopsOf(t.id), es = expsOf(t.id);
    const what = [ss.length && `${ss.length} 個行程`, es.length && `${es.length} 筆花費`].filter(Boolean).join('、');
    if (!(await confirmDialog(`確定要刪除「${esc(t.name)}」嗎？航班、住宿${what ? '、' + what : ''}會一起刪除${SYNC.on ? '，共用的旅伴那邊也會刪除' : ''}，無法復原。<br>行李清單會保留。`, { title: '刪除旅程', ok: '刪除', danger: true }))) return;
    SYNC.allowDelete([syncKey('trip', t.id), ...ss.map(s => syncKey('stop', s.id)), ...es.map(e => syncKey('exp', e.id))]);
    S.data.trips = S.data.trips.filter(x => x !== t);
    S.data.stops = S.data.stops.filter(s => s.tripId !== t.id);
    S.data.expenses = S.data.expenses.filter(e => e.tripId !== t.id);
    S.form = null;
    save();
    toast('已刪除旅程');
    navReplace('#/trips');
  },
  tripDay(el) { S.ui.tripDay[el.dataset.id] = el.dataset.d; rerender(); },
  tPick(el) {
    const { k, v } = el.dataset;
    S.form[k] = el.dataset.toggle && String(S.form[k] ?? '') === v ? '' : (k === 'mins' ? Number(v) : v);
    if (k === 'mins' && !S.form.mins) S.form.mins = null;
    rerender();
  },
  stopMenu(el) {
    const st = stopById(el.dataset.id);
    if (!st) return;
    const p = st.placeId ? placeById(st.placeId) : null;
    const map = p ? mapsUrlOf(p) : placeMap(st);
    const tr = st.transport ? transportOf(st.transport) : null;
    const info = [st.date ? fmtDay(st.date) : '', st.time && `${st.time}${st.mins ? '–' + addMins(st.time, st.mins) : ''}`, !st.time && st.mins && `停留 ${fmtMins(st.mins)}`].filter(Boolean).map(esc).concat(tr ? [`${iconOf(tr)} ${esc(tr.name)}`] : []).join('・');
    openSheet(`<h3 class="sheet-title">${esc(st.title)}</h3>
      ${info ? `<p class="sheet-msg">${info}</p>` : ''}
      ${st.address ? `<p class="small">${icon('pin')} ${esc(st.address)}</p>` : ''}
      ${st.notes ? `<p class="notes small sheet-notes">${linkify(st.notes)}</p>` : ''}
      <div class="menu">
        <a class="menu-item" href="${esc(map)}" target="_blank" rel="noopener">${icon('map')} 用 Google 地圖開啟</a>
        ${p ? `<a class="menu-item" href="#/place/${esc(p.id)}" data-act="menuGo">${icon('book')} 看「${esc(p.name)}」的筆記</a>` : ''}
        <button class="menu-item" data-act="stopDone" data-id="${esc(st.id)}" data-close="1">${st.done ? icon('undo') + ' 取消打卡' : icon('check') + ' 打卡：去過了'}</button>
        <a class="menu-item primary" href="#/trip/${esc(st.tripId)}/stop/${esc(st.id)}" data-act="menuGo">${icon('pencil')} 編輯</a>
        <button class="menu-item" data-act="closeSheet">關閉</button>
      </div>`);
  },
  stopDone(el) {
    const st = stopById(el.dataset.id);
    if (!st) return;
    st.done = !st.done;
    touch(st);
    if (el.dataset.close) closeSheet(true);
    rerender();
    const p = st.placeId ? placeById(st.placeId) : null;
    if (st.done && p && !isVisited(p)) ACT.markVisited({ dataset: { id: p.id } });   // 順便在足跡記下評價
    else if (st.done) toast(`✅ 已打卡：${st.title}`);
  },
  async delFlight(el) {
    const t = tripById(el.dataset.trip);
    if (!t || !(await confirmDialog('刪除這個航班？', { ok: '刪除', danger: true }))) return;
    t.flights = t.flights.filter(f => f.id !== el.dataset.id);
    touch(t);
    S.form = null;
    tripGoBack(`#/trip/${t.id}`);
  },
  async delStay(el) {
    const t = tripById(el.dataset.trip);
    if (!t || !(await confirmDialog('刪除這個住宿？', { ok: '刪除', danger: true }))) return;
    t.stays = t.stays.filter(s => s.id !== el.dataset.id);
    touch(t);
    S.form = null;
    tripGoBack(`#/trip/${t.id}`);
  },
  async delStop(el) {
    const st = stopById(el.dataset.id);
    if (!st || !(await confirmDialog(`刪除「${esc(st.title)}」這個行程？`, { ok: '刪除', danger: true }))) return;
    S.data.stops = S.data.stops.filter(s => s !== st);
    save();
    S.form = null;
    tripGoBack(`#/trip/${st.tripId}/days`);
  },
  async delExp(el) {
    const e = expById(el.dataset.id);
    if (!e || !(await confirmDialog('刪除這筆花費？', { ok: '刪除', danger: true }))) return;
    S.data.expenses = S.data.expenses.filter(x => x !== e);
    save();
    S.form = null;
    tripGoBack(`#/trip/${e.tripId}/money`);
  },
  tripNewList(el) {
    const t = tripById(el.dataset.id);
    if (!t) return;
    const days = t.startDate ? daysBetween(t.startDate, tripEnd(t)) : 0;
    openSheet(`<h3 class="sheet-title">建立這趟的行李清單</h3>
      <p class="sheet-msg">${esc(t.name)}${days ? `・${days} 天` : ''}</p>
      <div class="field"><span>套用範本（可複選）</span>
        <div class="tpl-grid">${S.data.templates.map(tp => `<button type="button" class="tpl-chip ${DEFAULT_TEMPLATE_PICK.includes(tp.id) ? 'on' : ''}" data-act="toggleOn" data-tpl="${esc(tp.id)}">${esc(tp.icon)} ${esc(tp.name)}</button>`).join('')}</div>
      </div>
      <p class="hint">${days ? '上衣、內衣褲、襪子等會依旅行天數自動算好數量。' : '在旅程資訊填好日期，上衣、內衣褲、襪子等會依天數自動算數量。'}</p>
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="tripCreateList" data-id="${esc(t.id)}">建立清單</button></div>`);
  },
  tripCreateList(el) {
    const t = tripById(el.dataset.id);
    if (!t) return;
    const tplIds = $$('.sheet .tpl-chip.on').map(b => b.dataset.tpl);
    const end = t.startDate ? tripEnd(t) : '';
    const l = { id: uid(), name: t.name, country: t.country, startDate: t.startDate, endDate: end, notes: '', categories: buildCategories(tplIds, daysBetween(t.startDate, end)), createdAt: Date.now(), updatedAt: Date.now() };
    S.data.lists.push(l);
    t.listId = l.id;
    touch(t);
    closeSheet(true);
    toast('已建立行李清單 🧳');
    rerender();
  },
  async tripLinkList(el) {
    const t = tripById(el.dataset.id);
    if (!t || !S.data.lists.length) return;
    const used = new Set(S.data.trips.filter(x => x !== t).map(x => x.listId));
    const ls = [...S.data.lists].sort((a, b) => used.has(a.id) - used.has(b.id) || b.updatedAt - a.updatedAt);
    const v = await choiceDialog('選一份行李清單', '這份清單會顯示在這趟旅程的「行李」頁，在「行李清單」也看得到。', ls.map(l => {
      const { done, total } = listProgress(l);
      return { v: l.id, label: `${icon('luggage')} ${esc(l.name)} <small>${done}/${total}${used.has(l.id) ? '・已用在別的旅程' : ''}</small>` };
    }));
    if (!v) return;
    t.listId = v;
    touch(t);
    rerender();
  },
  async tripListMenu(el) {
    const t = tripById(el.dataset.id);
    if (!t) return;
    const v = await choiceDialog('行李清單', '', [
      { v: 'open', label: icon('clipboard') + ' 在「行李清單」頁開啟' },
      { v: 'swap', label: icon('cycle') + ' 換成另一份清單' },
      { v: 'unlink', label: icon('scissors') + ' 不跟這趟旅程連在一起（清單會保留）' },
    ]);
    if (v === 'open') go('#/list/' + t.listId);
    else if (v === 'swap') await TRIP_ACT.tripLinkList(el);
    else if (v === 'unlink') { t.listId = ''; touch(t); rerender(); }
  },
  spotPlan(el) {
    const t = tripById(el.dataset.trip), p = placeById(el.dataset.id);
    if (!t || !p) return;
    const days = tripDates(t);
    if (!days.length) { toast('先到旅程資訊設定出發和回程日期'); return; }
    const today = localDate();
    const def = days.includes(S.ui.tripDay[t.id]) ? S.ui.tripDay[t.id] : days.includes(today) ? today : days[0];
    openSheet(`<h3 class="sheet-title">把「${esc(p.name)}」排進行程</h3>
      <div class="field"><span>哪一天</span><div class="pick day-pick">${days.map((d, i) => `<button type="button" class="chip ${d === def ? 'on' : ''}" data-act="pickOne" data-v="${d}">D${i + 1} ${fmtDay(d)}</button>`).join('')}</div></div>
      <label class="field"><span>時間（選填）</span><input type="time" id="spTime"></label>
      <div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">取消</button><button class="btn primary" data-act="spotPlanSave" data-trip="${esc(t.id)}" data-id="${esc(p.id)}">排進去</button></div>`);
  },
  pickOne(el) { for (const b of el.parentElement.querySelectorAll('.chip')) b.classList.toggle('on', b === el); },
  spotPlanSave(el) {
    const t = tripById(el.dataset.trip), p = placeById(el.dataset.id);
    const on = $('.sheet .day-pick .chip.on');
    if (!t || !p || !on) return;
    const date = on.dataset.v;
    const st = normStop({ id: uid(), tripId: t.id, date, time: $('#spTime').value, title: p.name, placeId: p.id, address: p.address });
    S.data.stops.push(st);
    save();
    closeSheet(true);
    S.ui.tripDay[t.id] = date;
    toast(`已排進 D${tripDates(t).indexOf(date) + 1} 的行程 ✓`);
    rerender();
  },
};
const TRIP_LIVE = {
  tripCountry(el) {
    const code = resolveCountry(el.value);
    $('#tFlag').innerHTML = code ? flagArt(code) : icon('globe');
    $('#tCityList').innerHTML = regionOptions(code);
    const sel = $('#tCur');
    if (sel && S.form && !S.form.cur) sel.value = COUNTRY_CUR[code] || '';
  },
};
const TRIP_CHG = {
  tripRate(el) {
    const t = tripById(el.dataset.id);
    if (!t) return;
    const n = Number(el.value);
    if (el.value !== '' && n > 0 && isFinite(n)) t.rates[el.dataset.cur] = n; else delete t.rates[el.dataset.cur];
    touch(t);
    rerender();
  },
};
const TRIP_SUBMIT = {
  saveTrip() {
    const f = S.form;
    const name = (f.name || '').trim();
    if (!name) { toast('請輸入旅程名稱'); $('#tName').focus(); return; }
    if (f.startDate && f.endDate && f.endDate < f.startDate) { toast('回程日期不能早於出發日期'); return; }
    const country = resolveCountry(f.countryText);
    const old = tripById(f.id);   // 用最新的資料（旅伴可能剛改了航班住宿），只換表單上的欄位
    const t = normTrip({
      ...(old || {}), id: f.id, name, country, city: f.city, startDate: f.startDate, endDate: f.endDate,
      people: f.people, members: splitList(f.membersText), cur: f.cur || COUNTRY_CUR[country] || '', home: f.home || 'TWD', info: f.info,
      createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now(),
    });
    if (old) Object.assign(old, t); else S.data.trips.push(t);
    S.form = null;
    save();
    toast(f.isNew ? '旅遊手冊建立好了 ✈️' : '已儲存 ✓');
    if (f.isNew) navReplace(`#/trip/${t.id}`); else tripGoBack(`#/trip/${t.id}`);
  },
  saveFlight() {
    const f = S.form;
    const t = tripById(f.tripId);
    if (!t) { toast('找不到這趟旅程'); return; }
    const fl = normFlight(f);
    if (!fl) { toast('請至少填航班編號或出發、抵達地'); $('#fNo').focus(); return; }
    if (fl.arrDate && fl.date && fl.arrDate < fl.date) { toast('抵達日期不能早於起飛日期'); return; }
    const i = t.flights.findIndex(x => x.id === fl.id);
    if (i >= 0) t.flights[i] = fl; else t.flights.push(fl);
    touch(t);
    S.form = null;
    toast('已儲存航班 ✈️');
    tripGoBack(`#/trip/${t.id}`);
  },
  saveStay() {
    const f = S.form;
    const t = tripById(f.tripId);
    if (!t) { toast('找不到這趟旅程'); return; }
    if (!(f.name || '').trim()) { toast('請輸入飯店名稱'); $('#sName').focus(); return; }
    if (f.checkIn && f.checkOut && f.checkOut < f.checkIn) { toast('Check-out 不能早於 Check-in'); return; }
    const p = lodgingPlaces(t).find(x => x.name === f.name.trim());
    const s = normStay({ ...f, placeId: p ? p.id : '', address: f.address || (p ? p.address : '') });
    const i = t.stays.findIndex(x => x.id === s.id);
    if (i >= 0) t.stays[i] = s; else t.stays.push(s);
    touch(t);
    S.form = null;
    toast('已儲存住宿 🏨');
    tripGoBack(`#/trip/${t.id}`);
  },
  saveStop() {
    const f = S.form;
    const t = tripById(f.tripId);
    if (!t) { toast('找不到這趟旅程'); return; }
    const title = (f.title || '').trim();
    if (!title) { toast('請輸入景點或活動'); $('#stTitle').focus(); return; }
    const p = S.data.places.find(x => x.name === title && (!t.country || x.country === t.country));
    const st = normStop({ ...stopById(f.id), ...f, title, placeId: p ? p.id : '', address: f.address || (p ? p.address : ''), createdAt: f.isNew ? Date.now() : f.createdAt, updatedAt: Date.now() });
    const i = S.data.stops.findIndex(x => x.id === st.id);
    if (i >= 0) S.data.stops[i] = st; else S.data.stops.push(st);
    S.ui.tripDay[t.id] = st.date;
    S.form = null;
    save();
    toast(f.isNew ? '已加進行程 ✓' : '已儲存 ✓');
    tripGoBack(`#/trip/${t.id}/days`);
  },
  saveExp() {
    const f = S.form;
    const t = tripById(f.tripId);
    if (!t) { toast('找不到這趟旅程'); return; }
    if (!(Number(f.amount) > 0)) { toast('請輸入金額'); $('#eAmt').focus(); return; }
    const payer = (f.payer || '').trim();
    const e = normExp({ ...f, payer, cat: (f.cat || '').trim() || 'other', createdAt: f.isNew ? Date.now() : f.createdAt, updatedAt: Date.now() });
    const i = S.data.expenses.findIndex(x => x.id === e.id);
    if (i >= 0) S.data.expenses[i] = e; else S.data.expenses.push(e);
    if (payer && !t.members.includes(payer)) { t.members.push(payer); touch(t); }   // 新名字記進旅伴，下次直接點選
    S.ui.lastPayer = { ...(S.ui.lastPayer || {}), [t.id]: payer };
    S.form = null;
    save();
    toast(f.isNew ? `已記下 ${fmtMoney(e.amount, e.cur)} 💰` : '已儲存 ✓');
    tripGoBack(`#/trip/${t.id}/money`);
  },
};
