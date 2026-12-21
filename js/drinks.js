'use strict';
/* ============================================================
 * 手搖評價：記錄每家店喝過的品項、甜度冰量與好不好喝
 * 共用 app.js 的工具、表單與照片功能（在 app.js 之前載入，動作由 app.js 併入）
 * ============================================================ */
const DRINK_WORDS = ['', '踩雷', '不太好喝', '普通', '好喝', '超好喝！'];
const VERDICTS = {
  good: { name: '好喝', ic: 'yum', icon: '😋' },
  ok: { name: '普通', ic: 'meh', icon: '😐' },
  bad: { name: '不好喝', ic: 'yuck', icon: '😖' },
  none: { name: '未評分', ic: 'cafe', icon: '🧋' },
};
const DRINK_LIST_ROUTE = /^#\/(drinks|drinkshop\/)/;

/* ---------- 資料 ---------- */
const drinkById = id => S.data.drinks.find(d => d.id === id);
const verdictOf = d => (d.rating >= 4 ? 'good' : d.rating === 3 ? 'ok' : d.rating ? 'bad' : 'none');
/* 「50 嵐」「50嵐」視為同一家店 */
const drinkKey = s => String(s || '').normalize('NFKC').replace(/臺/g, '台').replace(/\s+/g, '').toLowerCase();
const sameDrinkName = (a, b) => drinkKey(a) === drinkKey(b);
const drinksOfShop = shop => S.data.drinks.filter(d => sameDrinkName(d.shop, shop));
const drinkShopHref = shop => `#/drinkshop/${encodeURIComponent(shop)}`;
const splitList = s => String(s || '').split(/[,，、;；\n]+/).map(x => x.trim()).filter(Boolean);

function normDrink(d) {
  if (!d || typeof d !== 'object') return null;
  const shop = String(d.shop || '').trim(), item = String(d.item || '').trim();
  if (!shop || !item) return null;
  const price = d.price === '' || d.price == null ? NaN : Number(d.price);
  return {
    id: String(d.id || uid()), shop, item,
    rating: Math.max(0, Math.min(5, Math.round(Number(d.rating) || 0))),
    size: String(d.size || ''), sugar: String(d.sugar || ''), ice: String(d.ice || ''),
    toppings: [...new Set((Array.isArray(d.toppings) ? d.toppings : []).map(x => String(x).trim()).filter(Boolean))],
    price: price >= 0 && isFinite(price) ? price : null,
    date: String(d.date || ''), notes: String(d.notes || ''),
    photos: Array.isArray(d.photos) ? d.photos.map(String) : [],
    createdAt: Number(d.createdAt) || Date.now(), updatedAt: Number(d.updatedAt) || Date.now(),
  };
}
function drinkAvg(ds) {
  const r = ds.filter(d => d.rating);
  return r.length ? r.reduce((s, d) => s + d.rating, 0) / r.length : 0;
}
function countVerdicts(ds) {
  const n = { good: 0, ok: 0, bad: 0, none: 0 };
  for (const d of ds) n[verdictOf(d)]++;
  return n;
}
function drinkShops() {
  const m = new Map();
  for (const d of S.data.drinks) {
    const k = drinkKey(d.shop);
    if (!m.has(k)) m.set(k, { name: d.shop, ds: [] });
    m.get(k).ds.push(d);
  }
  return [...m.values()].map(s => ({ ...s, avg: drinkAvg(s.ds), n: countVerdicts(s.ds) }))
    .sort((a, b) => b.ds.length - a.ds.length || b.avg - a.avg || a.name.localeCompare(b.name, 'zh-Hant'));
}
const drinkWhen = d => d.date || localDate(new Date(d.createdAt));
function sortDrinks(ds, mode) {
  const recent = (x, y) => drinkWhen(y).localeCompare(drinkWhen(x)) || y.createdAt - x.createdAt;
  const a = [...ds];
  switch (mode) {
    case 'rating': return a.sort((x, y) => y.rating - x.rating || recent(x, y));
    case 'price': return a.sort((x, y) => (x.price ?? Infinity) - (y.price ?? Infinity) || recent(x, y));   // 沒填價格的排最後
    case 'shop': return a.sort((x, y) => x.shop.localeCompare(y.shop, 'zh-Hant') || y.rating - x.rating || recent(x, y));
    default: return a.sort(recent);
  }
}
const drinkSpec = d => [d.size, d.sugar, d.ice, ...d.toppings.map(t => '加' + t)].filter(Boolean);
const drinkMatch = (d, q) => [d.shop, d.item, d.notes, ...drinkSpec(d)].some(x => x.toLowerCase().includes(q) || (drinkKey(q) && drinkKey(x).includes(drinkKey(q))));

/* ---------- 共用元件 ---------- */
const verdictBadge = d => { const k = verdictOf(d); return `<span class="badge v-${k}">${k === 'none' ? '' : iconOf(VERDICTS[k]) + ' '}${VERDICTS[k].name}</span>`; };
function drinkRow(d, o = {}) {
  const thumb = d.photos.length
    ? `<img class="thumb" data-photo="${esc(d.photos[0])}" alt="">`
    : `<span class="thumb thumb-emoji v-bg-${verdictOf(d)}">${iconOf(VERDICTS[verdictOf(d)])}</span>`;
  const meta = [o.hideShop ? '' : d.shop, ...drinkSpec(d)].filter(Boolean).map(esc).join(' · ');
  return `<a class="row drink-row" href="#/drink/${esc(d.id)}">${thumb}
    <span class="row-main"><b>${esc(d.item)}</b>${meta ? `<small>${meta}</small>` : ''}
      <span class="row-sub">${d.rating ? starsHTML(d.rating, 'sm') : ''}${verdictBadge(d)}${d.price != null ? `<span class="muted small">$${fmtNum(d.price)}</span>` : ''}</span>
    </span>${I.chevR}</a>`;
}
function drinkShopRow(s) {
  const best = [...new Set(sortDrinks(s.ds.filter(d => d.rating >= 4), 'rating').map(d => d.item))];
  const sub = best.length ? best.slice(0, 3).join('、') : `喝過 ${[...new Set(s.ds.map(d => d.item))].slice(0, 3).join('、')}`;
  const pill = k => (s.n[k] ? `<span class="badge v-${k}">${iconOf(VERDICTS[k])} ${s.n[k]}</span>` : '');
  return `<a class="row" href="${esc(drinkShopHref(s.name))}">
    <span class="thumb thumb-emoji cat-cafe">${icon('cafe')}</span>
    <span class="row-main"><b>${esc(s.name)}</b><small>${best.length ? icon('thumbup') + ' ' : ''}${esc(sub)}</small>
      <span class="row-sub">${s.avg ? `<span class="avg">★ ${s.avg.toFixed(1)}</span>` : ''}${pill('good')}${pill('ok')}${pill('bad')}</span>
    </span>
    <span class="list-right"><b>${s.ds.length} 杯</b></span>${I.chevR}</a>`;
}
const drinkFab = shop => fabHTML(`#/drink/new${shop ? `?shop=${encodeURIComponent(shop)}` : ''}`, '記一杯');
const drinkEmpty = () => `<div class="empty">
    ${art('boba', 'empty-art')}
    <h2>今天喝哪一杯？</h2>
    <p>把喝過的手搖飲記下來：哪家店、什麼品項、甜度冰量、好不好喝。下次點餐就不會再踩雷。</p>
    <a class="btn primary" href="#/drink/new">${I.plus} 記第一杯</a>
  </div>`;

/* ---------- 店家（手搖首頁） ---------- */
function viewDrinkShops() {
  const ds = S.data.drinks;
  if (!ds.length) return { title: '手搖評價', tab: 'drinks', body: drinkEmpty() };
  const n = countVerdicts(ds);
  const stat = k => `<button data-act="gotoDrinks" data-v="${k}"><b>${n[k]}</b><span>${iconOf(VERDICTS[k])} ${VERDICTS[k].name}</span></button>`;
  return {
    title: '手搖評價', tab: 'drinks',
    body: `
      <section class="hero drink">
        <div class="hero-top">
          <div><div class="hero-label">已喝過 ${drinkShops().length} 家店</div><div class="hero-big">${ds.length}<small> 杯</small></div></div>
          ${art('boba', 'hero-art')}
        </div>
        <div class="hero-stats">${stat('good')}${stat('ok')}${stat('bad')}</div>
      </section>
      <div class="searchbar">${I.search}<input id="drinkShopSearch" data-live="drinkShops" type="search" placeholder="搜尋店家或品項…" value="${esc(S.ui.drinkQ)}" autocomplete="off"></div>
      <div id="drinkShopResults">${drinkShopResultsHTML()}</div>`,
    fab: drinkFab(),
  };
}
function drinkShopResultsHTML() {
  const q = S.ui.drinkQ.trim().toLowerCase();
  const shops = drinkShops();
  const hit = q ? shops.filter(s => s.ds.some(d => drinkMatch(d, q))) : shops;
  if (!hit.length) return '<div class="empty small">找不到符合的店家或品項</div>';
  return `<div class="card list">${hit.map(drinkShopRow).join('')}</div>`;
}

/* ---------- 單一店家 ---------- */
function viewDrinkShop(shop) {
  const ds = drinksOfShop(shop);
  if (!ds.length) {
    return {
      title: esc(shop), back: '#/drinks', tab: 'drinks',
      body: `<div class="empty">${art('boba', 'empty-art')}<h2>這家店還沒有紀錄</h2>
        <a class="btn primary" href="#/drink/new?shop=${encodeURIComponent(shop)}">${I.plus} 記一杯</a></div>`,
    };
  }
  const name = ds[0].shop;
  const avg = drinkAvg(ds);
  const groups = ['good', 'ok', 'bad', 'none'].map(k => [k, sortDrinks(ds.filter(d => verdictOf(d) === k), 'rating')]).filter(([, a]) => a.length);
  return {
    title: esc(name), back: '#/drinks', tab: 'drinks',
    actions: `<button class="icon-btn" data-act="renameDrinkShop" data-shop="${esc(name)}" aria-label="修改店名" title="修改店名">${I.edit}</button>`,
    body: `
      <div class="country-hero"><div class="country-hero-stats">
        <span><b>${ds.length}</b>喝過幾杯</span>
        <span><b>${avg ? '★ ' + avg.toFixed(1) : '—'}</b>平均評分</span>
        <span><b>${countVerdicts(ds).good}</b><span>${icon('yum')} 好喝</span></span>
      </div></div>
      ${groups.map(([k, a]) => `<section class="group"><h2 class="group-title">${iconOf(VERDICTS[k])} ${VERDICTS[k].name}<span class="count">${a.length}</span></h2>
        <div class="card list">${a.map(d => drinkRow(d, { hideShop: true })).join('')}</div></section>`).join('')}`,
    fab: drinkFab(name),
  };
}

/* ---------- 所有品項 ---------- */
function drinkResultsHTML() {
  const f = S.ui.df;
  const q = f.q.trim().toLowerCase();
  const ds = sortDrinks(S.data.drinks.filter(d => (f.v === 'all' || verdictOf(d) === f.v) && (!q || drinkMatch(d, q))), f.sort);
  if (!ds.length) return '<div class="empty small">沒有符合條件的品項</div>';
  return `<p class="result-count">共 ${ds.length} 杯</p><div class="card list">${ds.map(d => drinkRow(d)).join('')}</div>`;
}
function viewDrinkItems() {
  if (!S.data.drinks.length) return { title: '所有品項', tab: 'drinks/all', body: drinkEmpty() };
  const f = S.ui.df;
  const n = countVerdicts(S.data.drinks);
  const opt = (v, t) => `<option value="${v}" ${f.sort === v ? 'selected' : ''}>${t}</option>`;
  return {
    title: '所有品項', tab: 'drinks/all',
    body: `
      <div class="searchbar">${I.search}<input id="drinkSearch" data-live="drinks" type="search" placeholder="搜尋品項、店家、加料、心得…" value="${esc(f.q)}" autocomplete="off"></div>
      <div class="seg">${segBtn('df.v', 'all', f.v, '全部', S.data.drinks.length)}${['good', 'ok', 'bad'].map(k => segBtn('df.v', k, f.v, VERDICTS[k].name, n[k])).join('')}</div>
      <div class="filters"><select data-chg="df" data-k="sort" aria-label="排序">
        ${opt('recent', '最近喝的')}${opt('rating', '評分高到低')}${opt('price', '價格低到高')}${opt('shop', '依店家')}
      </select></div>
      <div id="drinkResults">${drinkResultsHTML()}</div>`,
    fab: drinkFab(),
  };
}

/* ---------- 單杯紀錄 ---------- */
function viewDrink(id) {
  const d = drinkById(id);
  if (!d) return { ...notFound(), back: '#/drinks', tab: 'drinks' };
  const k = verdictOf(d);
  const gallery = d.photos.length
    ? `<div class="gallery ${d.photos.length === 1 ? 'single' : ''}">${d.photos.map(ph => `<img data-photo="${esc(ph)}" data-act="viewPhoto" data-pid="${esc(d.id)}" data-id="${esc(ph)}" alt="">`).join('')}</div>`
    : '<div class="place-cover cat-cafe">' + icon('cafe') + '</div>';
  const info = [
    ['大小', d.size], ['甜度', d.sugar], ['冰量', d.ice], ['加料', d.toppings.join('、')],
    ['價格', d.price != null ? `NT$${fmtNum(d.price)}` : ''],
  ].filter(([, v]) => v);
  const others = sortDrinks(drinksOfShop(d.shop).filter(x => x.id !== d.id && sameDrinkName(x.item, d.item)), 'recent');
  const pk = prevKey();
  const back = pk && DRINK_LIST_ROUTE.test(pk) ? pk : drinkShopHref(d.shop);
  return {
    title: '', back, tab: back === '#/drinks/all' ? 'drinks/all' : 'drinks', cls: 'no-top-pad',
    actions: `<a class="icon-btn" href="#/drink/${esc(d.id)}/edit" aria-label="編輯">${I.edit}</a>`,
    body: `
      ${gallery}
      <section class="place-head">
        <div class="badges">${verdictBadge(d)}</div>
        <h2 class="place-name">${esc(d.item)}</h2>
        <p class="place-loc"><a href="${esc(drinkShopHref(d.shop))}">${icon('cafe')} ${esc(d.shop)}</a></p>
      </section>
      <section class="card pad">
        <h3 class="card-title">我的評價</h3>
        <div class="my-rating">${starsHTML(d.rating, 'lg')}<span class="rating-text">${DRINK_WORDS[d.rating] || '尚未評分'}</span></div>
        ${d.date ? `<p class="muted small icon-line">${I.calendar} ${fmtDate(d.date)} 喝的</p>` : ''}
        ${d.notes ? `<p class="notes">${esc(d.notes)}</p>` : ''}
      </section>
      ${info.length ? `<section class="card pad"><h3 class="card-title">點法</h3>
        <dl class="info">${info.map(([t, v]) => `<dt>${t}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>` : ''}
      ${others.length ? `<section class="group"><h2 class="group-title">這個品項的其他紀錄<span class="count">${others.length}</span></h2>
        <div class="card list">${others.map(x => drinkRow(x, { hideShop: true })).join('')}</div></section>` : ''}
      <a class="btn primary block again" href="#/drink/new?from=${esc(d.id)}">${I.plus} 又喝了一次，再記一杯</a>
      <div class="btn-row center detail-actions">
        <a class="btn ghost" href="#/drink/${esc(d.id)}/edit">${I.edit} 編輯</a>
        <button class="btn ghost" data-act="shareDrink" data-id="${esc(d.id)}">${I.share} 分享</button>
        <button class="btn danger-ghost" data-act="delDrink" data-id="${esc(d.id)}">${I.trash} 刪除</button>
      </div>`,
  };
}

/* ---------- 新增／編輯 ---------- */
function drinkShopOptions() {
  const mine = drinkShops().map(s => s.name);
  const keys = new Set(mine.map(drinkKey));
  return [...mine, ...DRINK_SHOPS.filter(s => !keys.has(drinkKey(s)))].map(s => `<option value="${esc(s)}"></option>`).join('');
}
function drinkItemOptions(shop) {
  return [...new Set(drinksOfShop(shop).map(d => d.item))].map(s => `<option value="${esc(s)}"></option>`).join('');
}
function initDrinkForm(id, q) {
  const base = {
    key: location.hash, shop: '', item: '', rating: 0, size: '', sugar: '', ice: '',
    tops: [], topsText: '', price: null, date: localDate(), notes: '', photos: [], origPhotos: [], addedPhotos: [],
  };
  const src = drinkById(id || q.from);
  if (id && !src) return false;
  const order = src ? {
    shop: src.shop, item: src.item, size: src.size, sugar: src.sugar, ice: src.ice, price: src.price,
    tops: src.toppings.filter(t => DRINK_TOPPINGS.includes(t)), topsText: src.toppings.filter(t => !DRINK_TOPPINGS.includes(t)).join('、'),
  } : { shop: q.shop || '' };
  S.form = id
    ? { ...base, ...order, id, isNew: false, rating: src.rating, date: src.date, notes: src.notes, photos: [...src.photos], origPhotos: [...src.photos], createdAt: src.createdAt }
    : { ...base, ...order, id: uid(), isNew: true };
  return true;
}
function viewDrinkForm(id, q) {
  if (!S.form || S.form.key !== location.hash) {
    if (!initDrinkForm(id, q)) return { ...notFound(), back: '#/drinks', tab: 'drinks' };
  }
  const f = S.form;
  const back = f.isNew ? (prevKey() || '#/drinks') : `#/drink/${f.id}`;
  // 自己匯入或舊資料的選項若不在清單內，也要顯示出來
  const pick = (k, list) => `<div class="pick">${(f[k] && !list.includes(f[k]) ? [...list, f[k]] : list)
    .map(v => `<button type="button" class="chip ${f[k] === v ? 'on' : ''}" data-act="drinkPick" data-k="${k}" data-v="${esc(v)}" aria-pressed="${f[k] === v}">${esc(v)}</button>`).join('')}</div>`;
  return {
    title: f.isNew ? '記一杯' : '編輯紀錄', back, hideNav: true, tab: 'drinks',
    body: `
    <form class="form" data-submit="saveDrink" novalidate autocomplete="off">
      <section class="card pad">
        <label class="field"><span>店家 <em>*</em></span><input id="dShop" data-bind="shop" data-live="drinkShopInput" list="drinkShopList" value="${esc(f.shop)}" placeholder="例：50嵐、可不可、迷客夏"></label>
        <datalist id="drinkShopList">${drinkShopOptions()}</datalist>
        <label class="field"><span>品項 <em>*</em></span><input id="dItem" data-bind="item" list="drinkItemList" value="${esc(f.item)}" placeholder="例：珍珠奶茶、四季春青茶"></label>
        <datalist id="drinkItemList">${drinkItemOptions(f.shop)}</datalist>
      </section>
      <section class="card pad">
        <h3 class="card-title">好喝嗎？</h3>
        <div class="star-input">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= f.rating ? 'on' : ''}" data-act="formSet" data-k="rating" data-v="${i}" aria-label="${i} 星 ${DRINK_WORDS[i]}">★</button>`).join('')}
          <span class="rating-text">${DRINK_WORDS[f.rating] || '點星星評分'}</span></div>
        <label class="field"><span>心得</span><textarea data-bind="notes" rows="3" placeholder="茶味夠嗎？會太甜嗎？下次還會點嗎？">${esc(f.notes)}</textarea></label>
      </section>
      <section class="card pad">
        <h3 class="card-title">點法</h3>
        <div class="field"><span>甜度</span>${pick('sugar', DRINK_SUGAR)}</div>
        <div class="field"><span>冰量</span>${pick('ice', DRINK_ICE)}</div>
        <div class="field"><span>大小</span>${pick('size', DRINK_SIZES)}</div>
        <div class="field"><span>加料（可複選）</span>
          <div class="pick">${DRINK_TOPPINGS.map(t => `<button type="button" class="chip ${f.tops.includes(t) ? 'on' : ''}" data-act="drinkTop" data-v="${esc(t)}" aria-pressed="${f.tops.includes(t)}">${esc(t)}</button>`).join('')}</div>
          <input data-bind="topsText" value="${esc(f.topsText)}" placeholder="其他加料，用頓號分隔" aria-label="其他加料">
        </div>
        <div class="field-row">
          <label class="field"><span>價格（NT$）</span><input type="number" min="0" inputmode="numeric" data-bind="price" value="${f.price ?? ''}" placeholder="例：55"></label>
          <label class="field"><span>日期</span><input type="date" data-bind="date" value="${esc(f.date)}"></label>
        </div>
      </section>
      ${photoFieldHTML(f)}
      <div class="form-actions">
        <a class="btn ghost" href="${esc(back)}" data-act="back" data-href="${esc(back)}">取消</a>
        <button type="submit" class="btn primary">${I.check} 儲存</button>
      </div>
    </form>`,
  };
}

/* ---------- 動作 ---------- */
const DRINK_ACT = {
  gotoDrinks(el) { S.ui.df = { q: '', v: el.dataset.v, sort: 'rating' }; go('#/drinks/all'); },
  drinkPick(el) { const { k, v } = el.dataset; S.form[k] = S.form[k] === v ? '' : v; rerender(); },
  drinkTop(el) {
    const f = S.form, v = el.dataset.v;
    f.tops = f.tops.includes(v) ? f.tops.filter(x => x !== v) : [...f.tops, v];
    rerender();
  },
  async renameDrinkShop(el) {
    const old = el.dataset.shop;
    const name = await promptDialog('修改店名', old, '店名');
    if (!name || name === old) return;
    const ds = drinksOfShop(old);
    const target = S.data.drinks.find(d => sameDrinkName(d.shop, name) && !ds.includes(d));
    if (target && !(await confirmDialog(`已經有「${esc(target.shop)}」了，要把「${esc(old)}」的 ${ds.length} 杯併進去嗎？`, { title: '合併店家', ok: '合併' }))) return;
    for (const d of ds) { d.shop = target ? target.shop : name; d.updatedAt = Date.now(); }
    save();
    toast(target ? '已合併店家 ✓' : '已修改店名 ✓');
    navReplace(drinkShopHref(target ? target.shop : name));
  },
  async shareDrink(el) {
    const d = drinkById(el.dataset.id);
    if (!d) return;
    const lines = [`🧋 ${d.shop}｜${d.item}`];
    if (d.rating) lines.push(`${'★'.repeat(d.rating)}${'☆'.repeat(5 - d.rating)} ${DRINK_WORDS[d.rating]}`);
    const spec = [...drinkSpec(d), d.price != null ? `$${fmtNum(d.price)}` : ''].filter(Boolean);
    if (spec.length) lines.push(spec.join('・'));
    if (d.notes) lines.push('', d.notes);
    await shareText(`${d.shop} ${d.item}`, lines.join('\n'));
  },
  async delDrink(el) {
    const d = drinkById(el.dataset.id);
    if (!d) return;
    if (!(await confirmDialog(`確定要刪除「${esc(d.shop)}｜${esc(d.item)}」這筆紀錄嗎？照片也會一起刪除，無法復原。`, { title: '刪除紀錄', ok: '刪除', danger: true }))) return;
    for (const ph of d.photos) DB.delPhoto(ph).catch(() => {});
    S.data.drinks = S.data.drinks.filter(x => x.id !== d.id);
    save();
    toast('已刪除');
    const left = drinksOfShop(d.shop).length;
    const pk = prevKey();
    if (pk && DRINK_LIST_ROUTE.test(pk) && (left || !pk.startsWith('#/drinkshop/'))) navBack();
    else navReplace(left ? drinkShopHref(d.shop) : '#/drinks');
  },
};
const DRINK_LIVE = {
  drinkShops(el) { S.ui.drinkQ = el.value; $('#drinkShopResults').innerHTML = drinkShopResultsHTML(); },
  drinks(el) { S.ui.df.q = el.value; const r = $('#drinkResults'); r.innerHTML = drinkResultsHTML(); hydratePhotos(r); },
  drinkShopInput(el) { $('#drinkItemList').innerHTML = drinkItemOptions(el.value); },
};
const DRINK_CHG = {
  df(el) { S.ui.df[el.dataset.k] = el.value; rerender(); },
};
const DRINK_SUBMIT = {
  saveDrink() {
    const f = S.form;
    const shop = (f.shop || '').trim(), item = (f.item || '').trim();
    if (!shop) { toast('請輸入店家'); $('#dShop').focus(); return; }
    if (!item) { toast('請輸入品項'); $('#dItem').focus(); return; }
    const known = S.data.drinks.find(d => d.id !== f.id && sameDrinkName(d.shop, shop));   // 沿用已有的店名寫法，避免同一家分成兩家
    const d = normDrink({
      id: f.id, shop: known ? known.shop : shop, item, rating: f.rating, size: f.size, sugar: f.sugar, ice: f.ice,
      toppings: [...f.tops, ...splitList(f.topsText)], price: f.price, date: f.date, notes: (f.notes || '').trim(),
      photos: f.photos, createdAt: f.createdAt, updatedAt: Date.now(),
    });
    for (const ph of f.origPhotos) if (!d.photos.includes(ph)) DB.delPhoto(ph).catch(() => {});
    const i = S.data.drinks.findIndex(x => x.id === d.id);
    if (i >= 0) S.data.drinks[i] = d; else S.data.drinks.push(d);
    S.form = null;
    save();
    toast(f.isNew ? '已記下這一杯 🧋' : '已儲存 ✓');
    if (!f.isNew && prevKey() === '#/drink/' + d.id) navBack();
    else navReplace('#/drink/' + d.id);
  },
};
