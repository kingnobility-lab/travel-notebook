'use strict';
/* ============================================================
 * 抽獎：選地區、選哪一餐，從記錄的地點裡隨機抽幾間有開的
 * 共用 app.js 的工具（在 app.js 之前載入，動作由 app.js 併入）
 *
 * 表單、名單、抽籤都看同一份 drawPlan()：時間、地區、候選名單只在那裡算一次
 * ============================================================ */
/* from／to：用餐時段，當天 00:00 起算的分鐘（宵夜到隔天凌晨 2 點）；cat：抽哪一類的地點 */
const MEALS = [
  { id: 'breakfast', name: '早餐', from: 360, to: 630, cat: 'food' },
  { id: 'lunch', name: '午餐', from: 660, to: 840, cat: 'food' },
  { id: 'tea', name: '下午茶', from: 840, to: 1050, cat: 'cafe' },
  { id: 'dinner', name: '晚餐', from: 1050, to: 1260, cat: 'food' },
  { id: 'late', name: '宵夜', from: 1290, to: 1560, cat: 'food' },
];
const DRAW_MIN = 60;          // 用餐時段裡至少要連續開幾分鐘，才坐得下來吃完
const DRAW_MAX = 10;
const DRAW_KEY = 'tn-draw';   // 上次選的地區、抽幾間、要不要抽時間不確定的（只記在這支手機）
const DRAW_MS = 1500;         // 名字滾動多久

/* meal、date 是 null 時由 APP 依現在時間決定；date 是第幾天（見 dayOf），不是星期幾 */
function drawState() {
  if (S.ui.dw) return S.ui.dw;
  let o = {};
  try { o = JSON.parse(lsGet(DRAW_KEY)) || {}; } catch (e) { /* 壞掉就用預設 */ }
  return S.ui.dw = {
    area: typeof o.area === 'string' ? o.area : null,
    ds: Array.isArray(o.ds) ? o.ds.map(String) : [],
    n: Math.max(1, Math.min(DRAW_MAX, Math.round(Number(o.n)) || 1)),
    unsure: o.unsure === true,
    meal: null, date: null, hits: null, seen: new Set(), spin: 0, sig: '',
  };
}
const drawSave = w => lsSet(DRAW_KEY, JSON.stringify({ area: w.area, ds: w.ds, n: w.n, unsure: w.unsure }));
/* 條件改了：之前抽到的不算數，也停掉還在滾動的 */
function drawReset(w) { w.hits = null; w.spin = 0; w.seen.clear(); }

/* ---------- 日期與時間 ----------
 * 「當地分鐘」：當地時間從 1970-01-01 00:00 起算的分鐘。除以 1440 就是第幾天，各地時差不同也能一起比 */
const deviceUtc = at => -new Date(at).getTimezoneOffset();
const localMinute = (utc, at) => Math.floor(at / 60000) + utc;
const dayOf = t => Math.floor(t / 1440);
const dowOf = D => (D + 4) % 7;   // 1970-01-01 是星期四
const dateText = D => { const d = new Date(D * 86400000); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
const dayText = D => `${dayName(dowOf(D))} ${dateText(D)}`;

const mealById = id => MEALS.find(m => m.id === id);
/* 最近的那一餐是哪一天：今天的已經過了就是明天；半夜抽宵夜算前一天晚上的 */
const mealDay = (m, now) => [-1, 0, 1].map(k => dayOf(now) + k).find(D => D * 1440 + m.to > now);
/* 沒選哪一餐時：正在吃的、或接下來最快到的那一餐 */
function drawMeal(w, now) {
  if (w.meal) return mealById(w.meal);
  const end = m => mealDay(m, now) * 1440 + m.to;
  return MEALS.reduce((a, b) => (end(b) < end(a) ? b : a));
}
function drawWhen(m, D, now) {
  const k = D - dayOf(now), late = m.id === 'late';
  const word = k < 0 ? '今晚' : k === 0 ? (late ? '今晚' : '今天') : k === 1 ? '明天' : k >= 7 ? '下週' : '';
  return `${word ? `${word}（${dayText(D)}）` : `${dayText(D)} `}${m.name}`;
}

/* ---------- 可以抽的地點 ---------- */
/* 夜市、美食街本身也算吃的；名字裡只是提到的（夜市旁旅館、美食街停車場）不算 */
const FOOD_SPOT = /(夜市|美食街|美食廣場)(商圈|觀光區)?\s*([（(][^（）()]*[）)])?$/;
const drawFits = (p, m) => p.category === m.cat || (m.cat === 'food' && !['cafe', 'lodging'].includes(p.category) && FOOD_SPOT.test(p.name.trim()));
const drawAny = p => MEALS.some(m => drawFits(p, m));
const drawAreaOf = p => `${p.country || '_'}|${p.region}`;
const drawInArea = (p, area) => !area || (area.includes('|') ? drawAreaOf(p) === area : (p.country || '_') === area);
/* 有吃喝地點的城市，地點多的在前 */
function drawCities() {
  const n = new Map();
  for (const p of S.data.places) if (drawAny(p)) n.set(drawAreaOf(p), (n.get(drawAreaOf(p)) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant')).map(([key]) => {
    const i = key.indexOf('|'), code = key.slice(0, i);
    return { key, country: code, region: key.slice(i + 1) };
  });
}
const drawCountryName = code => countryInfo(code === '_' ? '' : code).name;
/* 地區的名稱，例如「高雄」「台灣」；全部地區是空字串 */
function drawAreaName(area) {
  if (!area) return '';
  const [code, region] = area.split('|');
  return region === undefined ? drawCountryName(code) : region || '未填城市';
}
/* 新增地點時先填好選的國家、城市、區和類別 */
function drawNewHref(w, m) {
  const [code, region = ''] = (w.area || '').split('|');
  const q = { country: code === '_' ? '' : code, region, category: m.cat };
  if (w.ds.length === 1) q.district = w.ds[0];
  return `#/place/new?${new URLSearchParams(q)}`;
}
/* 每個地點的時差：同一個城市用最近一次從 Google 抓到的，沒有的話看同一個國家是不是只有一種 */
function drawZones() {
  const city = new Map(), land = new Map();
  for (const p of S.data.places) {
    const u = utcOf(p.google);
    if (u == null) continue;
    const at = Number(p.google.fetchedAt) || 0, k = drawAreaOf(p), old = city.get(k);
    if (p.region && (!old || at > old.at)) city.set(k, { u, at });
    if (!land.has(p.country)) land.set(p.country, new Set());
    land.get(p.country).add(u);
  }
  return p => {
    const c = city.get(drawAreaOf(p)), l = land.get(p.country);
    return c ? c.u : utcOf(p.google) ?? (l && l.size === 1 ? [...l][0] : null);
  };
}

/* 一個地點來不來得及去吃。st：
 *   sure 時段符合　est 依所在場館推估　ask 時間待確認
 *   short 開不滿 1 小時　shut 那時沒開　over 這一餐已經結束　gone 停業　bad 完全不推薦
 * tail：這一餐剩不到 1 小時，改看從現在起會不會再開滿 1 小時（店開得比用餐時段晚也算）
 * date 是 null 就用當地最近的那一餐；segs 是碰得到這一餐的營業時段（當地分鐘） */
function drawCheck(p, m, date, utc, at) {
  const now = localMinute(utc, at), D = date ?? mealDay(m, now), day0 = D * 1440;
  const from = Math.max(now, day0 + m.from), end = day0 + m.to, to = Math.max(end, from + DRAW_MIN);
  const h = hoursFrom(p), g = h.google, r = { p, h, D, st: '', segs: null, always: false, text: '', tail: end > now && to > end };
  const is = st => { r.st = st; return r; };
  if (p.notRec) return is('bad');
  if ([p, h].some(x => x.google && /^CLOSED_/.test(x.google.status))) return is('gone');
  if (end <= now) return is('over');
  const spans = g ? weekSpans(g.periods) : null, dow = dowOf(D);
  if (spans === 'always') { r.always = true; r.segs = [[from, to]]; }
  else if (spans) {
    const k = day0 - dow * 1440;   // 一週的第幾分鐘 → 當地分鐘
    r.segs = spansIn(spans, from - k, to - k).map(([a, b]) => [a + k, b + k]);
  } else if (g) {   // 只有文字：看得懂、又確定沒開的才排除，其他都當作待確認
    r.text = dayHoursText(g, dow);
    const days = [-1, 0, 1].map(i => daySpansFromText(g, (dow + i + 7) % 7));
    if (days[1] && (m.to <= 1440 || days[2])) {
      r.segs = mergeSpans(days.flatMap((x, i) => (x || []).map(([a, b]) => [day0 + (i - 1) * 1440 + a, day0 + (i - 1) * 1440 + b])))
        .filter(([a, b]) => b > from && a < to);
    }
  }
  const best = r.segs ? Math.max(0, ...r.segs.map(([a, b]) => Math.min(b, to) - Math.max(a, from))) : null;   // 最長連續開多久
  if (best === 0) return is('shut');
  if (best != null && best < DRAW_MIN) return is('short');
  return is(!spans ? 'ask' : h === p ? 'sure' : 'est');
}

/* 目前條件下的一切：哪一餐、哪一天、每個地點能不能抽。sig 變了就表示畫面上的已經過時 */
function drawPlan(w, at = Date.now()) {
  const zone = drawZones(), dev = deviceUtc(at), ids = new Set();
  const area = S.data.places.filter(p => drawAny(p) && drawInArea(p, w.area) && !ids.has(p.id) && ids.add(p.id));   // 編號重複的只算一次
  const timed = area.filter(p => zone(p) != null || openDaysOf(hoursFrom(p)));
  const utcs = [...new Set(timed.map(p => zone(p) ?? dev))];
  const mixed = utcs.length > 1, utc = utcs.length === 1 ? utcs[0] : dev, now = localMinute(utc, at);
  const m = drawMeal(w, now);
  if (w.date != null) while (w.date < dayOf(now) && w.date * 1440 + m.to <= now) w.date += 7;   // 選的那天已經過去：同一個星期幾的下一次
  const D = w.date ?? mealDay(m, now);
  const rows = area.filter(p => drawFits(p, m)).map(p => drawCheck(p, m, w.date, zone(p) ?? utc, at));
  const base = rows.filter(r => !w.ds.length || w.ds.includes(areaOf(r.p)));
  const by = st => base.filter(r => r.st === st);
  const ok = r => r.st === 'sure' || (w.unsure && (r.st === 'est' || r.st === 'ask'));
  const all = ['sure', 'est', 'ask'].flatMap(by).filter(ok);
  const end = D * 1440 + m.to;
  return {
    at, m, D, now, utc, mixed, area, rows, base, by, ok, all,
    wide: rows.filter(ok).length,                                     // 不管選了哪幾區，整個地區有幾間可以抽
    noZone: base.filter(r => zone(r.p) == null && openDaysOf(r.h)).length,
    away: !mixed && utc !== dev,
    over: !mixed && end <= now,
    left: mixed ? Infinity : end - Math.max(now, D * 1440 + m.from),   // 這一餐還剩幾分鐘
    when: mixed ? `${w.date == null ? '最近的' : `${dayText(D)} `}${m.name}（各地時間）` : drawWhen(m, D, now),
    key: `${m.id}@${D}${mixed ? '*' : ''}`,
    sig: JSON.stringify([m.id, D, mixed, all.map(r => [r.p.id, r.D])]),
  };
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
/* 實際營業的那幾段，例如「週六 18:00–02:00」「週日 00:30–01:30」 */
function drawSegText(r, withDate) {
  const name = D => (withDate ? dayText(D) : dayName(dowOf(D)));
  if (r.always) return `${name(r.D)} 24 小時營業`;
  let last = null;
  return r.segs.map(([a, b]) => {
    const D = dayOf(a), head = D === last ? '' : `${name(D)} `;
    last = D;
    return head + (b - a >= 1440 ? '整天' : `${dayTime(a)}–${dayTime(b)}`);
  }).join('、') + ' 營業';
}
const DRAW_WHY = { short: '這一餐開不滿 1 小時', shut: '這一餐的時間沒開', over: '這一餐已經結束', gone: '已停業或暫停營業', bad: '你標了「完全不推薦」' };
const DRAW_WHY_TAIL = { short: '接下來 1 小時不會一直開著', shut: '接下來 1 小時沒開' };
const drawWhy = r => (r.tail && DRAW_WHY_TAIL[r.st]) || DRAW_WHY[r.st];
function drawCard(r, pl) {
  const known = r.segs && r.segs.length && ['sure', 'est', 'short'].includes(r.st);
  const time = known ? `<span class="od ${pl.ok(r) ? 'on' : 'off'}">${esc(drawSegText(r, pl.mixed))}</span>` : '';
  const why = drawWhy(r) ? `<span class="od off">${drawWhy(r)}</span>` : '';
  const ask = r.st === 'ask' ? `<span class="od off">${r.text ? `${dayName(dowOf(r.D))} ${esc(r.text)}，出發前先確認` : '沒有營業時間資料，出發前先確認'}</span>` : '';
  const est = r.h !== r.p && (known || r.st === 'ask') ? `<span class="muted small">依${esc(r.h.name)}推估，不一定有開</span>` : '';
  return placeCard(r.p, { sub: time + why + ask + est });
}
const drawCards = (rows, pl) => sortPlaces(rows.map(r => r.p), 'rating').map(p => drawCard(rows.find(r => r.p === p), pl)).join('');
const drawFold = (title, rows, pl, tip = '') => (rows.length ? `<details class="no-hours draw-list"><summary>${title}<span class="count">${rows.length}</span></summary>${tip ? `<p class="no-hours-tip">${tip}</p>` : ''}
    <div class="card list">${drawCards(rows, pl)}</div></details>` : '');

/* 沒有東西可以抽：說清楚原因，並給下一步的按鈕 */
function drawEmptyHTML(w, pl) {
  const { m, D, base, by, rows } = pl, kind = catOf(m.cat).name, name = drawAreaName(w.area) || '全部地區';
  const btn = (act, v, label, cls = 'ghost') => `<button class="btn ${cls}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
  const add = `<a class="btn ghost" href="${esc(drawNewHref(w, m))}">${I.plus} 新增地點</a>`;
  const widen = w.ds.length && rows.length > base.length ? btn('drawWide', '', `改看${esc(name)}全部（${pl.wide} 間可以抽）`, 'primary') : '';
  const picked = w.ds.length ? `${w.ds.map(d => esc(d || '沒填區')).join('、')}・` : '';
  const n = st => by(st).length, unsure = n('est') + n('ask');
  let head, why = '', btns = '';
  if (!base.length) {
    head = picked ? `${picked}${pl.when} 0 間` : `這個地區還沒有「${kind}」的地點`;
    why = picked ? `這裡還沒有「${kind}」的地點` : '先新增幾間，再回來抽';
    btns = widen + add;
  } else if (n('bad') + n('gone') === base.length) {
    head = !n('gone') ? `這裡的 ${base.length} 間都標了「完全不推薦」` : !n('bad') ? `這裡的 ${base.length} 間都停業了` : `這裡的 ${base.length} 間都是停業或「完全不推薦」`;
    btns = widen + add;
  } else if (pl.over) {
    head = `${pl.when}已經結束了`;
    btns = btn('drawDate', D + 1, `改抽${drawWhen(m, D + 1, pl.now)}`, 'primary') + btn('drawDate', D + 7, `改抽下${dayText(D + 7)}`);
  } else {
    const next = MEALS[(MEALS.indexOf(m) + 1) % MEALS.length], tail = pl.left < DRAW_MIN;
    head = tail ? `${picked}${pl.when}剩 ${pl.left} 分鐘，沒有確定會再開滿 1 小時的店` : `${picked}${pl.when} 0 間`;
    why = [['shut', tail ? '沒開' : '那時沒開'], ['short', '開不滿 1 小時'], ['over', '已經結束'], ['est', '依場館推估'], ['ask', '時間待確認'], ['gone', '停業'], ['bad', '完全不推薦']]
      .filter(([st]) => n(st)).map(([st, t]) => `${t} ${n(st)} 間`).join('、') + (unsure ? '。時間不確定的可以按下面一起抽' : '');
    btns = widen + (tail ? btn('drawDate', D + 1, `改抽${drawWhen(m, D + 1, pl.now)}`) + btn('drawNext', next.id, `改抽${next.name}`)
      : n('over') || base.some(r => r.tail) ? btn('drawDate', D + 1, `改抽${dayText(D + 1)} ${m.name}`) : '');
  }
  return `<div class="draw-box">${icon('gift')}<p>${head}${why ? `<small>${why}</small>` : ''}</p>${btns ? `<div class="draw-btns">${btns}</div>` : ''}</div>`;
}
function drawStageHTML(w, pl) {
  if (w.spin) return `<div class="draw-box rolling" aria-hidden="true">${icon('gift')}<b id="drawName">⋯</b></div>`;
  const { m, by, all } = pl, sure = by('sure'), est = by('est'), ask = by('ask'), unsure = [...est, ...ask];
  const cur = w.hits && w.hits.key === pl.key ? w.hits : null;
  const parts = [est.length && `依場館推估 ${est.length}`, ask.length && `待確認 ${ask.length}`].filter(Boolean).join('、');
  const more = unsure.length || w.unsure ? `<button class="chip draw-unsure${w.unsure ? ' on' : ''}" data-act="drawUnsure" aria-pressed="${w.unsure}">${w.unsure ? '✓ ' : ''}時間不確定的 ${unsure.length} 間也一起抽${parts ? `（${parts}）` : ''}</button>` : '';
  const btn = `<button class="btn primary" id="drawBtn" data-act="drawGo">${I.gift} ${cur ? '再抽' : '抽'} ${w.n} 間</button>`;
  let top;
  if (cur) {
    const row = id => pl.rows.find(r => r.p.id === id);
    const rows = cur.ids.map(row), here = rows.filter(Boolean), lost = rows.length - here.length;
    const go = here.length === 1 && cur.ids.length === 1 && (pl.ok(here[0]) || here[0].st === 'short') ? here[0].p : null;   // 後來停業、改成不推薦的，就不再帶你去
    top = `<h2 class="draw-win">${icon('party')} <span>${pl.when}抽到 ${cur.ids.length} 間</span></h2>
      ${here.length ? `<div class="card list draw-hits">${here.map(r => drawCard(r, pl)).join('')}</div>` : ''}
      ${lost ? `<p class="no-hours-tip">有 ${lost} 間後來刪除或改了類別、地區，不列在這裡。</p>` : ''}
      ${cur.ids.length < cur.n ? `<p class="no-hours-tip">那時符合的只有 ${cur.ids.length} 間，全部列出來了。</p>` : ''}
      ${go || all.length ? `<div class="draw-btns">${go ? `<a class="btn ghost" href="${esc(mapsUrlOf(go))}" target="_blank" rel="noopener">${icon('map')} Google 地圖</a>` : ''}${all.length ? btn : ''}</div>` : ''}
      ${all.length ? '' : drawEmptyHTML(w, pl)}`;
  } else if (all.length) {
    const split = w.unsure && unsure.length ? `<small>確定 ${sure.length}${parts ? `、${parts}` : ''}</small>` : '';
    top = `<div class="draw-box">${icon('gift')}<p><b class="draw-n">${all.length}</b> 間可以抽${split}<small>${pl.when} ${dayTime(m.from)}–${dayTime(m.to)}</small>${pl.left < DRAW_MIN ? '<small>這一餐快結束了，<br>只算從現在起還會開滿 1 小時的店</small>' : ''}</p>${btn}</div>`;
  } else top = drawEmptyHTML(w, pl);
  /* 時間過了、換到下一餐：上次抽到的還看得到，但分開放，也不再帶地圖連結 */
  const old = !cur && w.hits ? w.hits.ids.map(placeById).filter(Boolean) : [];
  const state = p => (p.notRec ? DRAW_WHY.bad : p.google && /^CLOSED_/.test(p.google.status) ? DRAW_WHY.gone : '');
  const past = old.length ? `<section class="draw-old"><h3 class="group-title">上次抽到的（${w.hits.label}）</h3><div class="card list">${old.map(p => placeCard(p, { sub: state(p) ? `<span class="od off">${state(p)}</span>` : '' })).join('')}</div></section>` : '';
  const no = ['short', 'shut', 'over', 'gone', 'bad'].flatMap(by);
  return `${top}${more}${past}
    ${drawFold('可以抽的名單', all, pl)}
    ${w.unsure ? '' : drawFold('時間不確定的', unsure, pl, '場館有開，不代表裡面每一攤都有開；沒有營業時間資料的，打開地點按「更新 Google 資料」就能補上。')}
    ${drawFold('這次抽不到的', no, pl)}
    <p class="no-hours-tip">用餐時段裡要連續開滿 1 小時才會抽到；這一餐剩不到 1 小時的時候，改看從現在起會不會再開滿 1 小時。依 Google 上的一般營業時間判斷，國定假日可能不同。</p>`;
}
function drawFormHTML(w, pl) {
  const { m, D, now } = pl, cities = drawCities(), codes = [...new Set(cities.map(c => c.country))], today = dayOf(now);
  const kind = pl.area.filter(p => drawFits(p, m));
  /* 區的選單列出這個城市所有吃喝的區，換一餐只會改數字，不會把選好的弄不見 */
  const districts = (w.area || '').includes('|') ? groupPlaces(pl.area, areaOf).map(([d]) => d) : [];
  const count = area => S.data.places.filter(p => drawFits(p, m) && drawInArea(p, area)).length;
  const opt = (v, label) => `<option value="${esc(v)}" ${w.area === v ? 'selected' : ''}>${esc(label)}（${count(v)}）</option>`;
  const cityOpts = code => cities.filter(c => c.country === code).map(c => opt(c.key, c.region || '未填城市')).join('');
  /* 每顆星期對應到最近的那一天；半夜的宵夜還沒結束時，從昨天算起 */
  const start = mealDay(m, now) < today ? today - 1 : today;
  const dateFor = d => start + (d - dowOf(start) + 7) % 7;
  const clock = `${dayName(dowOf(today))} ${dayTime(now % 1440)}`;
  const zone = pl.mixed ? '這些地方的時差不同，各自用當地的日期和時間算。' : pl.away ? `用當地時間算，當地現在是${clock}。` : '';
  const noZone = pl.noZone ? `有 ${pl.noZone} 間沒有時差資料，先用${pl.mixed || !pl.away ? '手機' : '同地區'}的時間算。` : '';
  return `
        <label class="field"><span>地區</span><select data-chg="drawArea">${codes.length > 1
          ? opt('', '全部地區') + codes.map(code => `<optgroup label="${esc(drawCountryName(code))}">${opt(code, `${drawCountryName(code)}全部`)}${cityOpts(code)}</optgroup>`).join('')
          : opt('', '全部地區') + cityOpts(codes[0])}</select></label>
        ${districts.length > 1 ? `<div class="field"><span>區（可以選好幾個，沒選就是全部）</span><div class="pick" role="group" aria-label="區">${districts.map(d => `<button class="chip${w.ds.includes(d) ? ' on' : ''}" data-act="drawDistrict" data-v="${esc(d)}" aria-pressed="${w.ds.includes(d)}">${esc(d || '沒填區')} <span class="n">${kind.filter(p => areaOf(p) === d).length}</span></button>`).join('')}</div></div>` : ''}
        <div class="field"><span>抽哪一餐</span><div class="pick draw-meals" role="group" aria-label="抽哪一餐">${MEALS.map(x => `<button class="chip${x === m ? ' on' : ''}" data-act="drawMeal" data-v="${x.id}" aria-pressed="${x === m}">${x.name}</button>`).join('')}</div></div>
        <div class="field"><span class="draw-day-head">哪一天${w.date == null ? '<small>自動選最近的一餐</small>' : '<button class="day-clear" data-act="drawAuto">自動選日期</button>'}</span><div class="day-chips" role="group" aria-label="哪一天">${DAY_ORDER.map(d => { const x = dateFor(d), on = dowOf(D) === d; return `<button class="day-chip${on ? ' on' : ''}${d === dowOf(today) ? ' today' : ''}" data-act="drawDate" data-v="${x}" aria-pressed="${on}" aria-label="星期${WEEK[d]} ${dateText(x)}${x === today ? '（今天）' : ''}">${WEEK[d]}</button>`; }).join('')}</div>${zone || noZone ? `<small class="muted">${zone}${noZone}</small>` : ''}</div>
        <div class="field draw-count"><span>抽幾間</span><div class="stepper">
          <button class="icon-btn" data-act="drawN" data-d="-1" aria-label="少抽一間" ${w.spin || w.n <= 1 ? 'disabled' : ''}>−</button><b aria-live="polite">${w.n}</b><button class="icon-btn" data-act="drawN" data-d="1" aria-label="多抽一間" ${w.spin || w.n >= DRAW_MAX ? 'disabled' : ''}>＋</button></div></div>`;
}
/* 選的地區、區已經沒有地點了（刪掉或改地區）：換成地點最多的城市 */
function drawFixArea(w) {
  const cities = drawCities();
  if (!cities.length) return false;
  if (w.area == null || !(w.area === '' || cities.some(c => c.key === w.area || c.country === w.area))) { w.area = cities[0].key; w.ds = []; }
  const has = new Set(S.data.places.filter(p => drawAny(p) && drawInArea(p, w.area)).map(areaOf));
  w.ds = w.area.includes('|') ? w.ds.filter(d => has.has(d)) : [];
  return true;
}
const drawShown = { form: '', stage: '' };   // 畫面上現在的內容
/* 表單和結果一起依現在的狀況更新；沒變的那塊不動，免得打斷正在點的選單 */
function drawPaint() {
  const f = $('#drawForm'), s = $('#drawStage'), w = drawState();
  if (!f || !s) return;
  if (!drawFixArea(w)) { rerender(); return; }
  const pl = drawPlan(w), form = drawFormHTML(w, pl), stage = drawStageHTML(w, pl);
  if (form !== drawShown.form) f.innerHTML = drawShown.form = form;
  if (stage !== drawShown.stage) { s.innerHTML = drawShown.stage = stage; hydratePhotos(s); }
  w.sig = pl.sig;
}
function drawShow() {
  const el = $('#drawStage');
  if (el) el.scrollIntoView({ block: el.offsetHeight > window.innerHeight - 180 ? 'start' : 'nearest', behavior: 'smooth' });
}
function viewDraw() {
  const w = drawState();
  if (!drawFixArea(w)) {
    return {
      title: '抽獎：今天吃什麼', tab: 'draw',
      body: `<div class="empty">${art('boba', 'empty-art')}<h2>還沒有可以抽的店</h2><p>先新增幾間「美食」或「飲料甜點」，就能在這裡隨機抽。</p>
        <a class="btn primary" href="#/place/new?category=food">${I.plus} 新增地點</a></div>`,
    };
  }
  const pl = drawPlan(w);
  drawShown.form = drawFormHTML(w, pl);
  drawShown.stage = drawStageHTML(w, pl);
  w.sig = pl.sig;
  return {
    title: '抽獎：今天吃什麼', tab: 'draw',
    body: `
      <section class="card pad draw-form" id="drawForm">${drawShown.form}</section>
      <section id="drawStage" aria-live="polite">${drawShown.stage}</section>`,
  };
}
/* 從背景切回來：時間可能已經到下一餐了 */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !S.data || !$('#drawStage')) return;
  const w = drawState(), old = w.sig;
  drawPaint();
  if (!w.spin && w.sig !== old) toast('時間或名單有變，已經更新');
});

/* ---------- 動作 ---------- */
/* 改條件：清掉之前抽到的，記住設定，重畫 */
function drawSet(change) {
  const w = drawState();
  Object.assign(w, change);
  drawReset(w); drawSave(w); drawPaint();
}
const drawMealNow = w => drawPlan(w).m.id;   // 自己選日期時，把現在這一餐也固定下來，才不會過一會兒自己跳掉
const DRAW_ACT = {
  drawDistrict(el) { const { ds } = drawState(), d = el.dataset.v; drawSet({ ds: ds.includes(d) ? ds.filter(x => x !== d) : [...ds, d] }); },
  drawWide() { drawSet({ ds: [] }); },
  drawMeal(el) { drawSet({ meal: el.dataset.v }); },
  drawDate(el) { drawSet({ meal: drawMealNow(drawState()), date: Number(el.dataset.v) }); },
  drawNext(el) { drawSet({ meal: el.dataset.v, date: null }); },
  drawAuto() { drawSet({ date: null }); },
  drawUnsure() { drawSet({ unsure: !drawState().unsure }); },
  drawN(el) { const w = drawState(); if (w.spin) return; w.n = Math.max(1, Math.min(DRAW_MAX, w.n + Number(el.dataset.d))); drawSave(w); drawPaint(); },
  drawGo() {
    const w = drawState();
    if (w.spin) return;
    const pl = drawPlan(w);
    if (pl.sig !== w.sig) { drawPaint(); toast('時間或名單剛剛有變，條件已更新，請再按一次'); return; }   // 不要默默抽成另一餐
    if (!pl.all.length) { drawPaint(); return; }
    const done = () => {
      w.spin = 0;
      const now = drawPlan(w);
      if (now.sig !== pl.sig) { drawPaint(); toast('抽的時候名單有變，請再抽一次'); return; }
      w.hits = { ids: drawPick(w, now.all.map(r => r.p)).map(p => p.id), n: w.n, key: now.key, label: now.mixed ? now.m.name : `${dayText(now.D)} ${now.m.name}` };
      drawPaint();
      if (!$('#drawStage') || document.visibilityState !== 'visible') return;   // 已經離開這一頁：不捲動，也不搶焦點
      drawShow();
      const b = $('#drawBtn'), a = document.activeElement;
      if (b && (!a || a === document.body)) b.focus({ preventScroll: true });
    };
    if (pl.all.length === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    const names = drawShuffle(pl.all).map(r => r.p.name), id = w.spin = Date.now();
    let i = 0;
    const roll = () => {
      if (w.spin !== id) return;   // 中途改了條件
      const t = (Date.now() - id) / DRAW_MS;
      if (t >= 1) { done(); return; }
      const el = $('#drawName');
      if (el) el.textContent = names[i++ % names.length];
      setTimeout(roll, 60 + 190 * t * t);   // 越滾越慢
    };
    drawPaint(); drawShow(); roll();
  },
};
const DRAW_CHG = {
  drawArea(el) { drawSet({ area: el.value, ds: [] }); },
};
