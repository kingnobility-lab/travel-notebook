'use strict';
/* ============================================================
 * 抽獎：選地區、選哪一餐，從記錄的地點裡隨機抽幾間有開的
 * 共用 app.js 的工具（在 app.js 之前載入，動作由 app.js 併入）
 * ============================================================ */
/* from／to：用餐時段，當天 00:00 起算的分鐘（宵夜到隔天凌晨 2 點）；cat：抽哪一類的地點 */
const MEALS = [
  { id: 'breakfast', name: '早餐', from: 360, to: 630, cat: 'food' },
  { id: 'lunch', name: '午餐', from: 660, to: 840, cat: 'food' },
  { id: 'tea', name: '下午茶', from: 840, to: 1050, cat: 'cafe' },
  { id: 'dinner', name: '晚餐', from: 1050, to: 1260, cat: 'food' },
  { id: 'late', name: '宵夜', from: 1290, to: 1560, cat: 'food' },
];
const DRAW_MAX = 10;
const DRAW_KEY = 'tn-draw';   // 上次選的地區、抽幾間（只記在這支手機）
const DRAW_MS = 1500;         // 名字滾動多久

/* meal、day 是 null 時由 APP 依現在時間決定 */
function drawState() {
  if (S.ui.dw) return S.ui.dw;
  let o = {};
  try { o = JSON.parse(lsGet(DRAW_KEY)) || {}; } catch (e) { /* 壞掉就用預設 */ }
  return S.ui.dw = {
    area: typeof o.area === 'string' ? o.area : null,
    ds: Array.isArray(o.ds) ? o.ds.map(String) : [],
    n: Math.max(1, Math.min(DRAW_MAX, Math.round(Number(o.n)) || 1)),
    meal: null, day: null, unsure: false, hits: null, seen: new Set(), spin: 0,
  };
}
const drawSave = w => lsSet(DRAW_KEY, JSON.stringify({ area: w.area, ds: w.ds, n: w.n }));
/* 條件改了：之前抽到的不算數，也停掉還在滾動的 */
function drawReset(w) { w.hits = null; w.spin = 0; w.seen.clear(); }

/* ---------- 判斷時間 ---------- */
const mealById = id => MEALS.find(m => m.id === id);
function drawMeal(w) {
  if (w.meal) return mealById(w.meal);
  const t = weekMinute() % 1440;
  return mealById(t < 120 ? 'late' : t < 630 ? 'breakfast' : t < 840 ? 'lunch' : t < 1260 ? 'dinner' : 'late');
}
/* 沒選星期時：最近的那一餐。今天的已經過了就算明天；半夜抽宵夜算前一天晚上的 */
function drawDay(w, m) {
  if (w.day != null) return w.day;
  const now = weekMinute(), dow = Math.floor(now / 1440);
  return (dow + [-1, 0, 1].find(k => (dow + k) * 1440 + m.to > now) + 7) % 7;
}
function drawWhen(m, day) {
  const now = weekMinute(), k = (day - Math.floor(now / 1440) + 7) % 7;
  const word = k === 0 ? '今天' : k === 1 ? '明天' : k === 6 && m.to - 1440 > now % 1440 ? '今晚' : '';
  return `${word ? `${word}（${dayName(day)}）` : dayName(day)}${m.name}`;
}
/* 這一餐來不來得及去吃：用餐時段裡至少開 1 小時，正在用餐時段就從現在開始算。
 * 回傳 true／false；沒有詳細營業時間就回傳 null（不確定） */
function openForMeal(p, m, day) {
  const h = hoursFrom(p), od = openDaysOf(h);
  if (!od) return null;
  if (!od.size) return false;   // 已停業，或整週都沒開
  const g = h.google, periods = Array.isArray(g.periods) ? g.periods : [];
  if (!periods.length) return od.has(day) ? null : false;
  if (periods.some(x => !x.c)) return true;   // 24 小時營業
  let from = day * 1440 + m.from, to = day * 1440 + m.to;
  const now = weekMinute(g.utc), at = [now, now + WEEK_MIN].find(t => t >= from && t < to);
  if (at != null) { from = at; to = Math.max(to, at + 30); }
  let min = 0;
  for (const x of periods) {
    const [a, b] = periodSpan(x);
    for (const k of [-WEEK_MIN, 0, WEEK_MIN]) min += Math.max(0, Math.min(b + k, to) - Math.max(a + k, from));
  }
  return min >= Math.min(60, to - from);
}

/* ---------- 可以抽的地點 ---------- */
const drawFits = (p, m) => p.category === m.cat || (m.cat === 'food' && /夜市|美食街/.test(p.name));
const drawAreaOf = p => `${p.country || '_'}|${p.region}`;
/* 有吃喝地點的城市，地點多的在前 */
function drawCities() {
  const n = new Map();
  for (const p of S.data.places) if (MEALS.some(m => drawFits(p, m))) n.set(drawAreaOf(p), (n.get(drawAreaOf(p)) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant')).map(([key]) => {
    const i = key.indexOf('|'), code = key.slice(0, i);
    return { key, country: code, region: key.slice(i + 1) };
  });
}
/* 新增地點時先填好選的國家和城市 */
function drawNewHref(area) {
  const [code, region = ''] = area.split('|');
  return `#/place/new?country=${encodeURIComponent(code === '_' ? '' : code)}&region=${encodeURIComponent(region)}`;
}
const drawInArea = (p, area) => !area || (area.includes('|') ? drawAreaOf(p) === area : (p.country || '_') === area);
function drawPool(w) {
  const m = drawMeal(w), day = drawDay(w, m), sure = [], unsure = [];
  let bad = 0;
  const base = S.data.places.filter(p => drawFits(p, m) && drawInArea(p, w.area) && (!w.ds.length || w.ds.includes(areaOf(p))));
  for (const p of base) {
    if (p.notRec) { bad++; continue; }
    const ok = openForMeal(p, m, day);
    if (ok == null) unsure.push(p); else if (ok) sure.push(p);
  }
  return { m, day, base, bad, sure, unsure, all: w.unsure ? [...sure, ...unsure] : sure };
}
function drawShuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/* 抽 n 間不重複的；再抽的時候，還沒出現過的先抽，上一次才抽到的排最後 */
function drawPick(w, pool) {
  const last = w.hits ? w.hits.ids : [];
  const fresh = drawShuffle(pool.filter(p => !w.seen.has(p.id))), old = drawShuffle(pool.filter(p => w.seen.has(p.id)));
  const picks = [...fresh, ...old.filter(p => !last.includes(p.id)), ...old.filter(p => last.includes(p.id))].slice(0, w.n);
  if (fresh.length < w.n) w.seen.clear();   // 都抽過了，重新開始
  picks.forEach(p => w.seen.add(p.id));
  return picks;
}

/* ---------- 畫面 ---------- */
function drawCard(p, day) {
  const h = hoursFrom(p), text = h.google ? dayHoursText(h.google, day) : '';
  const known = openDaysOf(h);
  return placeCard(p, {
    sub: known ? `<span class="od on">${dayName(day)} ${esc(text || '有營業')}</span>${h !== p ? `<span class="muted small">依${esc(h.name)}</span>` : ''}`
      : '<span class="od off">沒有營業時間資料，出發前先確認</span>',
  });
}
function drawStageHTML() {
  const w = drawState(), { m, day, base, bad, sure, unsure, all } = drawPool(w);
  const kind = catOf(m.cat).name;
  const when = drawWhen(m, day);
  if (w.spin) return `<div class="draw-box rolling" aria-hidden="true">${icon('gift')}<b id="drawName">⋯</b></div>`;

  const hits = w.hits ? w.hits.ids.map(placeById).filter(Boolean) : [];
  const more = unsure.length ? `<button class="chip draw-unsure${w.unsure ? ' on' : ''}" data-act="drawUnsure" aria-pressed="${w.unsure}">${w.unsure ? '✓ ' : ''}沒有營業時間資料的 ${unsure.length} 間也一起抽</button>` : '';
  const btn = `<button class="btn primary" id="drawBtn" data-act="drawGo" ${all.length ? '' : 'disabled'}>${I.gift} ${hits.length ? '再抽' : '抽'} ${w.n} 間</button>`;
  const list = all.length ? `<details class="no-hours draw-list"><summary>可以抽的名單<span class="count">${all.length}</span></summary>
      <div class="card list">${sortPlaces(all, 'rating').map(p => drawCard(p, day)).join('')}</div></details>` : '';
  const tips = `<p class="no-hours-tip">依 Google 上的一般營業時間判斷，國定假日可能不同。${bad ? `「完全不推薦」的 ${bad} 間不會抽到。` : ''}</p>`;

  if (hits.length) {
    return `<h2 class="draw-win">${icon('party')} ${w.hits.when}抽到</h2>
      <div class="card list draw-hits">${hits.map(p => drawCard(p, w.hits.day)).join('')}</div>
      ${hits.length < w.hits.n ? `<p class="no-hours-tip">符合的只有 ${hits.length} 間，全部列出來了。</p>` : ''}
      <div class="draw-btns">${hits.length === 1 ? `<a class="btn ghost" href="${esc(mapsUrlOf(hits[0]))}" target="_blank" rel="noopener">${icon('map')} Google 地圖</a>` : ''}${btn}</div>
      ${more}${list}${tips}`;
  }
  const msg = all.length ? `<b class="draw-n">${all.length}</b> 間可以抽<small>${when}（${dayTime(m.from)}–${dayTime(m.to)}）有開</small>`
    : !base.length ? `這個地區還沒有「${kind}」的地點<small>先新增幾間，再回來抽</small>`
      : unsure.length ? `沒有確定${when}有開的<small>可以把沒有營業時間資料的也加進來抽</small>`
        : `${when}都沒有開<small>換一天、換一餐或換地區試試</small>`;
  return `<div class="draw-box">${icon('gift')}<p>${msg}</p>${base.length ? btn : `<a class="btn primary" href="${drawNewHref(w.area)}">${I.plus} 新增地點</a>`}</div>
    ${more}${list}${base.length ? tips : ''}`;
}
function drawRefresh() {
  const el = $('#drawStage');
  if (!el) return;
  el.innerHTML = drawStageHTML();
  hydratePhotos(el);
}
function drawShow() {
  const el = $('#drawStage');
  if (el) el.scrollIntoView({ block: el.offsetHeight > window.innerHeight - 180 ? 'start' : 'nearest', behavior: 'smooth' });
}
function viewDraw() {
  const w = drawState(), cities = drawCities();
  if (!cities.length) {
    return {
      title: '抽獎：今天吃什麼', tab: 'draw',
      body: `<div class="empty">${art('boba', 'empty-art')}<h2>還沒有可以抽的店</h2><p>先新增幾間「美食」或「飲料甜點」，就能在這裡隨機抽。</p>
        <a class="btn primary" href="#/place/new">${I.plus} 新增地點</a></div>`,
    };
  }
  const codes = [...new Set(cities.map(c => c.country))];
  // 還沒選過，或選的地區已經沒有地點了：用地點最多的城市
  if (w.area == null || !(w.area === '' || codes.includes(w.area) || cities.some(c => c.key === w.area))) { w.area = cities[0].key; w.ds = []; }
  const m = drawMeal(w), day = drawDay(w, m), today = new Date().getDay();
  const districts = w.area.includes('|')
    ? groupPlaces(S.data.places.filter(p => drawFits(p, m) && drawInArea(p, w.area)), areaOf).map(([d]) => d) : [];
  w.ds = w.ds.filter(d => districts.includes(d));
  const count = area => S.data.places.filter(p => drawFits(p, m) && drawInArea(p, area)).length;
  const opt = (v, label) => `<option value="${esc(v)}" ${w.area === v ? 'selected' : ''}>${esc(label)}（${count(v)}）</option>`;
  const nameOf = code => countryInfo(code === '_' ? '' : code).name;
  const cityOpts = code => cities.filter(c => c.country === code).map(c => opt(c.key, c.region || '未填城市')).join('');
  return {
    title: '抽獎：今天吃什麼', tab: 'draw',
    body: `
      <section class="card pad draw-form">
        <label class="field"><span>地區</span><select data-chg="drawArea">${codes.length > 1
          ? opt('', '全部地區') + codes.map(code => `<optgroup label="${esc(nameOf(code))}">${opt(code, `${nameOf(code)}全部`)}${cityOpts(code)}</optgroup>`).join('')
          : opt('', '全部地區') + cityOpts(codes[0])}</select></label>
        ${districts.length > 1 ? `<div class="field"><span>區（可以選好幾個，沒選就是全部）</span><div class="pick" role="group" aria-label="區">${districts.map(d => `<button class="chip${w.ds.includes(d) ? ' on' : ''}" data-act="drawDistrict" data-v="${esc(d)}" aria-pressed="${w.ds.includes(d)}">${esc(d || '沒填區')}</button>`).join('')}</div></div>` : ''}
        <div class="field"><span>抽哪一餐</span><div class="pick draw-meals" role="group" aria-label="抽哪一餐">${MEALS.map(x => `<button class="chip${x === m ? ' on' : ''}" data-act="drawMeal" data-v="${x.id}" aria-pressed="${x === m}">${x.name}</button>`).join('')}</div></div>
        <div class="field"><span>哪一天</span><div class="day-chips" role="group" aria-label="哪一天">${DAY_ORDER.map(d => `<button class="day-chip${d === day ? ' on' : ''}${d === today ? ' today' : ''}" data-act="drawDay" data-d="${d}" aria-pressed="${d === day}" aria-label="星期${WEEK[d]}${d === today ? '（今天）' : ''}">${WEEK[d]}</button>`).join('')}</div></div>
        <div class="field draw-count"><span>抽幾間</span><div class="stepper">
          <button class="icon-btn" data-act="drawN" data-d="-1" aria-label="少抽一間" ${w.n <= 1 ? 'disabled' : ''}>−</button><b aria-live="polite">${w.n}</b><button class="icon-btn" data-act="drawN" data-d="1" aria-label="多抽一間" ${w.n >= DRAW_MAX ? 'disabled' : ''}>＋</button></div></div>
      </section>
      <section id="drawStage" aria-live="polite">${drawStageHTML()}</section>`,
  };
}

/* ---------- 動作 ---------- */
const DRAW_ACT = {
  drawDistrict(el) {
    const w = drawState(), d = el.dataset.v;
    w.ds = w.ds.includes(d) ? w.ds.filter(x => x !== d) : [...w.ds, d];
    drawReset(w); drawSave(w); rerender();
  },
  drawMeal(el) { const w = drawState(); w.meal = el.dataset.v; w.day = null; drawReset(w); rerender(); },
  drawDay(el) { const w = drawState(); w.meal = drawMeal(w).id; w.day = Number(el.dataset.d); drawReset(w); rerender(); },
  drawN(el) { const w = drawState(); if (w.spin) return; w.n = Math.max(1, Math.min(DRAW_MAX, w.n + Number(el.dataset.d))); drawSave(w); rerender(); },
  drawUnsure() { const w = drawState(); w.unsure = !w.unsure; drawReset(w); drawRefresh(); },
  drawGo() {
    const w = drawState();
    if (w.spin) return;
    const { m, day, all } = drawPool(w);
    if (!all.length) { drawRefresh(); return; }
    const hits = { ids: drawPick(w, all).map(p => p.id), n: w.n, day, when: drawWhen(m, day) };
    const done = () => { w.spin = 0; w.hits = hits; drawRefresh(); drawShow(); const b = $('#drawBtn'); if (b) b.focus({ preventScroll: true }); };
    if (all.length === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    const names = drawShuffle(all).map(p => p.name), id = w.spin = Date.now();
    let i = 0;
    const roll = () => {
      if (w.spin !== id) return;   // 中途改了條件
      const t = (Date.now() - id) / DRAW_MS;
      if (t >= 1) { done(); return; }
      const el = $('#drawName');
      if (el) el.textContent = names[i++ % names.length];
      setTimeout(roll, 60 + 190 * t * t);   // 越滾越慢
    };
    drawRefresh(); drawShow(); roll();
  },
};
const DRAW_CHG = {
  drawArea(el) { const w = drawState(); w.area = el.value; w.ds = []; drawReset(w); drawSave(w); rerender(); },
};
