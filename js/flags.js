'use strict';
/* ============================================================
 * 手繪國旗：每個國家一面小旗子（簡化圖案＋咖啡色手繪框＋貼紙陰影）
 * 用法：flagArt('JP') → <span class="hflag">…svg…</span>
 * 下拉選單、分享文字、跳出的提示仍用 emoji 國旗（那些地方只能放文字）。
 * 旗面畫在 60×40 的格子裡；複雜的國徽都簡化成小圖案。
 * ============================================================ */
const { flagArt, FLAG_CODES } = (() => {
  const INK = '#5C4838';
  const R = '#E0473F', DR = '#A3343C', B = '#2F69B3', NB = '#26407A', LB = '#6CB4E6', CY = '#2BAFD8', TQ = '#22A3B5',
    G = '#2E9655', DG = '#1F6B45', Y = '#F7CB45', GD = '#E5A532', O = '#F08A2E', K = '#3B3431',
    W = '#FFFDF6', BR = '#9A6A3F', GR = '#B4ADA4';

  const f = n => +n.toFixed(2);
  const rect = (x, y, w, h, c) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}"/>`;
  const bg = c => rect(-4, -4, 68, 48, c);
  const P = (d, c, more = '') => `<path d="${d}" fill="${c}"${more}/>`;
  const ln = (d, c, w, cap = 'butt') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;
  const ci = (x, y, r, c, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${more}/>`;
  const ring = (x, y, r, c, w, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"${more}/>`;
  const inkS = (w = .7) => ` stroke="${INK}" stroke-width="${w}"`;

  /* 條紋：hs(R, W, R) 等寬；[顏色, 比例] 可調寬度。後畫的蓋住前面的，接縫不會露白 */
  const parts = a => a.map(x => (Array.isArray(x) ? x : [x, 1]));
  const stripes = (a, vertical) => {
    const p = parts(a), sum = p.reduce((s, x) => s + x[1], 0), len = vertical ? 60 : 40;
    let acc = 0;
    return p.map(([c, w]) => {
      const s = acc ? f(acc * len / sum) : -4; acc += w;
      return vertical ? rect(s, -4, len + 4 - s, 48, c) : rect(-4, s, 68, len + 4 - s, c);
    }).join('');
  };
  const hs = (...a) => stripes(a, false);
  const vs = (...a) => stripes(a, true);

  /* 星星：n 角、r 外半徑、rot 旋轉角度 */
  const star = (x, y, r, c, n = 5, rot = 0, ir) => {
    ir = ir ?? r * (n === 5 ? .4 : .5);
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const a = (rot - 90 + i * 180 / n) * Math.PI / 180, rr = i % 2 ? ir : r;
      d += (i ? 'L' : 'M') + f(x + rr * Math.cos(a)) + ' ' + f(y + rr * Math.sin(a));
    }
    return P(d + 'Z', c);
  };
  /* 空心五芒星（摩洛哥、衣索比亞） */
  const pent = (x, y, r, c, w) => {
    const p = [0, 2, 4, 1, 3].map(i => { const a = (-90 + i * 72) * Math.PI / 180; return f(x + r * Math.cos(a)) + ' ' + f(y + r * Math.sin(a)); });
    return ln(`M${p.join('L')}Z`, c, w);
  };
  /* 新月：外圓半徑 r0，挖掉往 rot 方向偏 d、半徑 r1 的圓；開口朝 rot（0 = 朝右） */
  const moon = (x, y, r0, d, r1, c, rot = 0) => {
    const ix = (d * d + r0 * r0 - r1 * r1) / (2 * d), iy = Math.sqrt(Math.max(0, r0 * r0 - ix * ix));
    return `<path transform="translate(${x} ${y}) rotate(${rot})" fill="${c}" d="M${f(ix)} ${f(-iy)}A${r0} ${r0} 0 ${ix > 0 ? 1 : 0} 0 ${f(ix)} ${f(iy)}A${r1} ${r1} 0 ${ix - d > 0 ? 1 : 0} 1 ${f(ix)} ${f(-iy)}Z"/>`;
  };
  /* 沿著圓弧排一排東西（星星圈、太陽光芒） */
  const along = (x, y, rad, a0, a1, n, fn) => Array.from({ length: n }, (_, i) => {
    const a = (a0 + (n > 1 ? (a1 - a0) * i / (n - 1) : 0)) * Math.PI / 180;
    return fn(f(x + rad * Math.cos(a)), f(y + rad * Math.sin(a)), i);
  }).join('');
  const around = (x, y, rad, n, a0, fn) => along(x, y, rad, a0, a0 + 360 - 360 / n, n, fn);
  const rays = (x, y, r0, r1, a0, a1, n, c, w) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180;
      d += `M${f(x + r0 * Math.cos(a))} ${f(y + r0 * Math.sin(a))}L${f(x + r1 * Math.cos(a))} ${f(y + r1 * Math.sin(a))}`;
    }
    return ln(d, c, w, 'round');
  };
  /* 靠旗桿的三角形（深度 d） */
  const tri = (c, d) => P(`M-4 ${f(-80 / d)}L${d} 20L-4 ${f(40 + 80 / d)}Z`, c);
  /* 斜帶：dd 左上到右下、du 左下到右上 */
  const dd = (c, w) => ln('M-6 -4L66 44', c, w);
  const du = (c, w) => ln('M-6 44L66 -4', c, w);
  /* 北歐十字：直條在 x、寬 w；橫條寬 hw */
  const nx = (c, x, w, hw = w) => rect(x, -4, w, 48, c) + rect(-4, 20 - hw / 2, 68, hw, c);
  /* 鋸齒（卡達、巴林） */
  const serr = (x, n, dep) => {
    const h = 40 / n; let d = `M-4 -4H${x}V0`;
    for (let i = 0; i < n; i++) d += `L${x + dep} ${f(i * h + h / 2)}L${x} ${f((i + 1) * h)}`;
    return d + 'V44H-4Z';
  };
  const plus = (x, y, s, c) => rect(x - s / 2, y - s * .16, s, s * .32, c) + rect(x - s * .16, y - s / 2, s * .32, s, c);
  const shield = (x, y, w, h, c, more = '') => P(`M${f(x - w / 2)} ${f(y - h / 2)}H${f(x + w / 2)}V${f(y + h * .1)}Q${f(x + w / 2)} ${f(y + h * .42)} ${x} ${f(y + h / 2)}Q${f(x - w / 2)} ${f(y + h * .42)} ${f(x - w / 2)} ${f(y + h * .1)}Z`, c, more);
  const wave = (y, c, w) => ln(`M-6 ${y}q3 -2.2 6 0t6 0t6 0t6 0t6 0t6 0t6 0t6 0t6 0t6 0t6 0t6 0`, c, w);
  const crown = (x, y, s, c) => P(`M${f(x - 3 * s)} ${f(y + 1.6 * s)}L${f(x - 3.4 * s)} ${f(y - 1.6 * s)}L${f(x - 1.5 * s)} ${f(y - .2 * s)}L${x} ${f(y - 2.2 * s)}L${f(x + 1.5 * s)} ${f(y - .2 * s)}L${f(x + 3.4 * s)} ${f(y - 1.6 * s)}L${f(x + 3 * s)} ${f(y + 1.6 * s)}Z`, c);

  /* 米字旗：full = 整面旗（線條延伸到邊外，給裁切）；否則畫在 60×40 裡當角落小旗 */
  const uj = full => {
    const e = full ? 4 : 0;
    const band = (t, flip, c) => {
      const dv = t / .832, a = 1.5 * dv;
      const pts = [[0, 0], [a, 0], [60, 40 - dv], [60, 40], [60 - a, 40], [0, dv]].map(([x, y]) => `${f(x)} ${f(flip ? 40 - y : y)}`);
      return P(`M${pts.join('L')}Z`, c);
    };
    return (full ? bg(NB) : rect(0, 0, 60, 40, NB)) + band(4.2, false, W) + band(4.2, true, W) + band(1.5, false, R) + band(1.5, true, R)
      + rect(25, -e, 10, 40 + 2 * e, W) + rect(-e, 15, 60 + 2 * e, 10, W) + rect(27, -e, 6, 40 + 2 * e, R) + rect(-e, 17, 60 + 2 * e, 6, R);
  };
  const canton = (w = 30, h = 20) => `<g transform="scale(${f(w / 60)} ${f(h / 40)})">${uj(false)}</g>`;

  /* 楓葉（加拿大） */
  const maple = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="M0 -10L2 -6L4.5 -7L3.8 -1L7.5 -4L8.6 -2L11 -2.6L9.6 2L10.8 3L4.8 7.2L5.3 8.8L0.6 8.2V11.5H-0.6V8.2L-5.3 8.8L-4.8 7.2L-10.8 3L-9.6 2L-11 -2.6L-8.6 -2L-7.5 -4L-3.8 -1L-4.5 -7L-2 -6Z"/>`;
  /* 太極（韓國） */
  const trigram = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})">${rect(-4, -3.4, 8, 1.6, K)}${rect(-4, -.8, 8, 1.6, K)}${rect(-4, 1.8, 8, 1.6, K)}</g>`;

  /* 外框：歪歪的圓角長方形（手繪感）；瑞士、梵蒂岡是正方形；尼泊爾是兩個三角旗 */
  const wob = (x0, y0, x1, y1, r = 4) => {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return `M${x0 + r} ${y0 + .5}Q${mx} ${y0 - .7} ${x1 - r} ${y0 + .3}Q${x1 + .2} ${y0 + .3} ${x1} ${y0 + r}`
      + `Q${x1 + .6} ${my} ${x1 - .3} ${y1 - r}Q${x1 - .4} ${y1 - .2} ${x1 - r} ${y1 - .2}`
      + `Q${mx} ${y1 + .9} ${x0 + r} ${y1 - .5}Q${x0 + .1} ${y1 - .6} ${x0 + .1} ${y1 - r}`
      + `Q${x0 - .5} ${my} ${x0 + .3} ${y0 + r}Q${x0 + .3} ${y0 + .6} ${x0 + r} ${y0 + .5}Z`;
  };
  const RECT = wob(0, 0, 60, 40), SQ = wob(10, 0, 50, 40);
  const NPS = 'M17 1.2L45 19.5H25.5L45 38.8H17Z';
  const SHAPE = { CH: SQ, VA: SQ, NP: NPS };

  const FL = {
    /* ---------- 亞洲 ---------- */
    TW: bg(R) + rect(-4, -4, 34, 24, NB) + star(15, 10, 7.4, W, 12, 0, 4.6) + ci(15, 10, 4, NB) + ci(15, 10, 3.2, W),
    JP: bg(W) + ci(30, 20, 11.5, R),
    KR: bg(W) + `<g transform="translate(30 20) rotate(33.7)">${ci(0, 0, 10, R)}${P('M-10 0A10 10 0 0 0 10 0A5 5 0 0 0 0 0A5 5 0 0 1 -10 0Z', B)}</g>`
      + trigram(17.9, 11.9, -56.3) + trigram(42.1, 28.1, -56.3) + trigram(42.1, 11.9, 56.3) + trigram(17.9, 28.1, 56.3),
    HK: bg(R) + `<g transform="translate(30 20)">${[0, 1, 2, 3, 4].map(i => `<g transform="rotate(${i * 72 + 8})"><ellipse cx="0" cy="-5.8" rx="3.3" ry="5.8" fill="${W}"/>${ln('M0 -2.5Q1.4 -6 0 -9.4', R, .8)}</g>`).join('')}</g>`,
    MO: bg(G) + star(30, 7, 3, Y) + star(23.5, 9, 1.8, Y, 5, -20) + star(36.5, 9, 1.8, Y, 5, 20) + star(19.5, 13, 1.6, Y, 5, -40) + star(40.5, 13, 1.6, Y, 5, 40)
      + P('M30 13C33 16 33 22 30 25C27 22 27 16 30 13ZM29 25C25 24 22 21 21 17C25 17 28 20 29 25ZM31 25C35 24 38 21 39 17C35 17 32 20 31 25Z', W)
      + ln('M21 28.5Q30 26 39 28.5M22.5 31.5Q30 29.5 37.5 31.5', W, 1.5),
    CN: bg(R) + star(10, 10, 6, Y) + star(20, 4, 2, Y, 5, 23) + star(24, 8, 2, Y, 5, 45) + star(24, 14, 2, Y, 5, 70) + star(20, 18, 2, Y, 5, 20),
    TH: hs(R, W, [NB, 2], W, R),
    VN: bg(R) + star(30, 20.5, 10.5, Y),
    SG: hs(R, W) + moon(10.5, 10, 6.5, 2.3, 5.8, W) + around(16.4, 10, 3, 5, -90, (x, y) => star(x, y, 1.25, W)),
    MY: hs(R, W, R, W, R, W, R) + rect(-4, -4, 34, 26.86, NB) + moon(10.5, 11.4, 7.3, 2.4, 6.3, Y) + star(21.5, 11.4, 5.6, Y, 14, 0, 2.6),
    ID: hs(R, W),
    PH: hs(B, R) + tri(W, 34.6) + star(11.5, 20, 6.4, Y, 8, 0, 3) + ci(11.5, 20, 3, Y) + star(3.8, 5, 1.7, Y) + star(3.8, 35, 1.7, Y) + star(28.5, 20, 1.7, Y, 5, 90),
    KH: hs(B, [R, 2], B) + P('M17.5 29.5H42.5V26.5H17.5ZM20 26.5V22.5H40V26.5ZM23 22.5V17.5H37V22.5ZM28 17.5V11.5L30 8L32 11.5V17.5ZM22.5 22.5V16.5L24 14.5L25.5 16.5V22.5ZM34.5 22.5V16.5L36 14.5L37.5 16.5V22.5Z', W, ` stroke="${K}" stroke-width=".7"`),
    LA: hs(R, [B, 2], R) + ci(30, 20, 8, W),
    MM: hs(Y, G, R) + star(30, 21.5, 13.5, W),
    BN: bg(Y) + ln('M-6 2L66 36', W, 7) + ln('M-6 9.5L66 43.5', K, 7)
      + `<g fill="${R}">${P('M23.5 20.5A6.5 6.5 0 0 0 36.5 20.5A6 4.6 0 0 1 23.5 20.5Z', R)}${rect(29.3, 10, 1.4, 12, R)}${P('M26 11.5Q30 8 34 11.5Z', R)}${P('M22 14Q21 19 24.5 21L25 19.5Q23.5 17.5 23.5 14ZM38 14Q39 19 35.5 21L35 19.5Q36.5 17.5 36.5 14Z', R)}${rect(25, 28.5, 10, 1.6, R)}</g>`,
    TL: bg(R) + tri(Y, 30) + tri(K, 20) + star(7, 20, 4.2, W, 5, -30),
    IN: hs(O, W, G) + ring(30, 20, 5, NB, 1.1) + rays(30, 20, 0, 5, 0, 345, 24, NB, .45) + ci(30, 20, 1, NB),
    NP: P(NPS, R) + ln(NPS, NB, 5) + moon(24, 14.2, 3.8, 1.7, 3.3, W, -90) + star(24, 12.6, 2.4, W, 8, 0, 1.5) + star(23.5, 30.5, 4.6, W, 12, 0, 3),
    LK: bg(GD) + rect(2.5, 2.5, 7, 35, G) + rect(9.5, 2.5, 7, 35, O) + rect(18.5, 2.5, 39, 35, DR)
      + `<g fill="${GD}"><ellipse cx="40" cy="22" rx="9" ry="5.5"/>${ci(32, 15.5, 4.6, GD)}${P('M33 25v7h2.4v-6zM44 25v7h2.4v-6zM48 19q5 -4 3 -9q-1 3 -4 5z', GD)}${P('M30 17q-4 -1 -5 -6l2 0q1 3 4 3z', GD)}</g>`
      + [[21.5, 5.6], [54.5, 5.6], [21.5, 34.4], [54.5, 34.4]].map(([x, y]) => ci(x, y, 1.6, GD)).join(''),
    MV: bg(R) + rect(12, 8, 36, 24, G) + moon(30.5, 20, 7, 2.5, 6.2, W),
    BT: bg(O) + P('M-4 -4H66L-4 42.7Z', Y) + ln('M13 29Q20 21 27 24T41 15T48 12', INK, 8.4, 'round') + ln('M13 29Q20 21 27 24T41 15T48 12', W, 6.2, 'round') + ci(49.5, 11.5, 3.6, W, inkS(.9)),
    BD: bg(DG) + ci(27, 20, 12, R),
    PK: bg(DG) + rect(-4, -4, 19, 48, W) + moon(38, 21, 10.5, 3.2, 9, W, -45) + star(44, 14.5, 3.4, W, 5, -10),
    AF: vs(K, R, G) + ring(30, 20, 7.2, W, 1.4) + P('M27 22.5V18.5H33V22.5ZM28.6 18.5Q30 15.5 31.4 18.5Z', W),
    MN: vs(R, B, R) + P('M10 4.5Q12 7 10 9Q8 7 10 4.5Z', Y) + ci(10, 12, 2.2, Y) + rect(6.5, 15.5, 7, 1.4, Y) + rect(6.5, 30.5, 7, 1.4, Y) + rect(5, 17.5, 1.6, 12.5, Y) + rect(13.4, 17.5, 1.6, 12.5, Y) + ci(10, 23.8, 2.6, Y),
    KP: hs([B, 4], [W, 1], [R, 12], [W, 1], [B, 4]) + ci(20, 20, 7.5, W) + star(20, 20.5, 7, R),
    KZ: bg(CY) + star(31, 16, 9, Y, 24, 0, 7.2) + P('M19 26Q25 21 31 25Q37 21 43 26Q37 25 31 28Q25 25 19 26Z', Y) + [6, 12, 18, 24, 30].map(y => P(`M5 ${y}l2 3l-2 3l-2 -3z`, Y)).join(''),
    UZ: hs([CY, 10], [R, 1], [W, 10], [R, 1], [G, 10]) + moon(8.5, 7.2, 4.6, 1.8, 4, W)
      + [[19, 3.6], [22, 3.6], [25, 3.6], [16, 7], [19, 7], [22, 7], [25, 7], [13, 10.4], [16, 10.4], [19, 10.4], [22, 10.4], [25, 10.4]].map(([x, y]) => ci(x, y, .85, W)).join(''),
    KG: bg(R) + star(30, 20, 11, Y, 20, 0, 8) + ci(30, 20, 6.6, R) + ci(30, 20, 5.6, Y) + ln('M25 17.5Q30 15 35 17.5M25 22.5Q30 25 35 22.5M27.5 15Q25 20 27.5 25M32.5 15Q35 20 32.5 25', R, 1),
    TJ: hs([R, 2], [W, 3], [G, 2]) + crown(30, 22, 1.3, Y) + along(30, 22, 8, 205, 335, 7, (x, y) => star(x, y, 1.3, Y)),
    TM: bg(G) + rect(8, -4, 11, 48, DR) + [3, 11, 19, 27, 35].map(y => P(`M13.5 ${y - 3}l4 3.5l-4 3.5l-4 -3.5z`, GD)).join('')
      + moon(25.5, 9.5, 5, 1.8, 4.3, W) + [[31.5, 4.5], [34.5, 7.5], [31.5, 10], [34.5, 12.5], [31.5, 15]].map(([x, y]) => star(x, y, 1.2, W)).join(''),
    AE: hs(G, W, K) + rect(-4, -4, 19, 48, R),
    QA: bg(DR) + P(serr(17, 9, 5), W),
    SA: bg(DG) + ln('M17 13Q19 10 21 13T25 13T29 13T33 13T37 13T41 13M20 17.5Q23.5 15.5 27 17.5T34 17.5T41 17.5', W, 1.3, 'round') + P('M16.5 25.5H41l2.5 1l-2.5 1H16.5z', W) + rect(37, 24.2, 1.2, 4.6, W),
    OM: bg(R) + rect(15, -4, 49, 17.33, W) + rect(15, 26.67, 49, 17.33, G) + ln('M4 3.5L11 10.5M11 3.5L4 10.5M7.5 2.5V12', W, 1.1, 'round') + ci(7.5, 7, 1.5, W),
    BH: bg(R) + P(serr(15, 5, 6), W),
    KW: hs(G, W, R) + P('M-4 -3.6L15 13.3V26.7L-4 43.6Z', K),
    JO: hs(K, W, G) + tri(R, 30) + star(10, 20, 3.4, W, 7, 0, 1.6),
    IL: bg(W) + rect(-4, 4, 68, 5, B) + rect(-4, 31, 68, 5, B) + ln('M30 12.5L36.5 23.75H23.5ZM30 27.5L36.5 16.25H23.5Z', B, 1.8),
    PS: hs(K, W, G) + tri(R, 26),
    LB: hs(R, [W, 2], R) + P('M30 9L35 15H32.5L37.5 21H33.5L39 27H21L26.5 21H22.5L27.5 15H25Z', G) + rect(29, 26.5, 2, 4, G),
    SY: hs(G, W, K) + star(18, 20, 3.6, R) + star(30, 20, 3.6, R) + star(42, 20, 3.6, R),
    IQ: hs(R, W, K) + ln('M19 21.5Q21 17.5 23 21.5M25.5 22V17M28 22Q30.5 18 33 22H36V17.5M38.5 22V18M40.5 21.5Q41.5 19 41 17.5', G, 1.4, 'round'),
    IR: hs(G, W, R) + ln('M30 15.5V25M27.2 16.5Q24.8 20 27.5 24.5M32.8 16.5Q35.2 20 32.5 24.5M25 16Q21.8 20.5 25.6 25.2M35 16Q38.2 20.5 34.4 25.2', R, 1.3, 'round'),
    YE: hs(R, W, K),
    TR: bg(R) + moon(21, 20, 10, 2.5, 8, W) + star(32, 20, 4.6, W, 5, -90),
    GE: bg(W) + rect(26, -4, 8, 48, R) + rect(-4, 16, 68, 8, R) + plus(13, 8, 7, R) + plus(47, 8, 7, R) + plus(13, 32, 7, R) + plus(47, 32, 7, R),
    AM: hs(R, B, GD),
    AZ: hs(CY, R, G) + moon(28.5, 20, 5.2, 1.5, 4.4, W) + star(33.5, 20, 2.6, W, 8, 0, 1.3),

    /* ---------- 歐洲 ---------- */
    GB: uj(true),
    IE: vs(G, W, O),
    FR: vs(B, W, R),
    DE: hs(K, R, Y),
    IT: vs(G, W, R),
    ES: hs(R, [Y, 2], R) + rect(11.3, 14.5, 1.4, 11, GR) + rect(21.3, 14.5, 1.4, 11, GR) + shield(17, 20, 6.4, 9, R, inkS(.6)) + rect(15.6, 17.5, 2.8, 3, Y) + crown(17, 13.6, .7, GD),
    PT: vs([G, 2], [R, 3]) + ring(24, 20, 7, Y, 2.2) + shield(24, 20.3, 7.4, 10, R) + shield(24, 20.2, 4.4, 6.8, W) + ci(24, 18.6, .8, B) + ci(24, 21, .8, B) + ci(22.6, 19.8, .8, B) + ci(25.4, 19.8, .8, B),
    NL: hs(R, W, B),
    BE: vs(K, Y, R),
    LU: hs(R, W, LB),
    CH: bg(R) + rect(26.25, 11, 7.5, 18, W) + rect(21, 16.25, 18, 7.5, W),
    AT: hs(R, W, R),
    CZ: hs(W, R) + tri(B, 30),
    PL: hs(W, R),
    HU: hs(R, W, G),
    SK: hs(W, B, R) + P('M12.5 10.5H25.5V20Q25.5 28 19 31Q12.5 28 12.5 20Z', R, ` stroke="${W}" stroke-width="1.3"`) + rect(18.2, 13, 1.6, 12, W) + rect(15.5, 15.5, 7, 1.4, W) + rect(14.8, 19, 8.4, 1.5, W) + P('M14 27Q16.5 23.5 19 26Q21.5 23.5 24 27Q22 29.8 19 30.8Q16 29.8 14 27Z', B),
    SI: hs(W, B, R) + shield(16, 14, 9, 13, B, ` stroke="${R}" stroke-width="1"`) + P('M12.4 16L14.5 12.8L16 14.8L17.5 11.8L19.6 16Q18 18.8 16 19.6Q14 18.8 12.4 16Z', W) + star(14, 9.6, .9, Y) + star(18, 9.6, .9, Y) + star(16, 11.2, .9, Y),
    HR: hs(R, W, B) + [0, 1, 2, 3, 4].map(i => P(`M${f(23.5 + i * 2.6)} 13Q${f(24.8 + i * 2.6)} 9.6 ${f(26.1 + i * 2.6)} 13Z`, i % 2 ? B : LB)).join('')
      + rect(23.5, 13, 13, 13, W) + [0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => ((r + c) % 2 ? '' : rect(23.5 + c * 2.6, 13 + r * 2.6, 2.6, 2.6, R))).join('')).join('') + `<rect x="23.5" y="13" width="13" height="13" fill="none" stroke="${R}" stroke-width=".8"/>`,
    BA: bg(NB) + P('M12.6 -4H44.5V40Z', Y) + Array.from({ length: 9 }, (_, i) => { const y = 1 + i * 4.75; return star(f(15.5 + y * 29 / 40 - 5.6), f(y), 1.7, W); }).join(''),
    RS: hs(R, B, W) + shield(19, 20.5, 10, 15, R, ` stroke="${GD}" stroke-width=".7"`) + P('M19 15.5L21.5 17.5L23 16.5L22 21L19 25L16 21L15 16.5L16.5 17.5Z', W) + crown(19, 11.4, .9, GD),
    ME: bg(GD) + rect(2.6, 2.6, 54.8, 34.8, R) + P('M30 13.5L32 15.5L35 13L38 14.5L36.5 19.5L39 21L35 23L33.5 27.5H26.5L25 23L21 21L23.5 19.5L22 14.5L25 13L28 15.5Z', GD) + crown(30, 11, .7, GD),
    XK: bg(B) + P('M24 16L28.5 14L33 15L36 17.5L37.5 22L35.5 26.5L31.5 30L27.5 29.5L24.5 26.5L23 21.5Z', GD) + along(30, 31, 22, 242, 298, 6, (x, y) => star(x, y, 1.7, W)),
    AL: bg(R) + P('M30 12L27.5 9.5L25.5 10L26.5 12L25 13L19 11L15 13L18.5 14.5L14.5 16.5L19 17.5L16 20L21 20.5L19 23.5L24 22.5L25.5 25L27 27.5L25.5 31L30 29.5L34.5 31L33 27.5L34.5 25L36 22.5L41 23.5L39 20.5L44 20L41 17.5L45.5 16.5L41.5 14.5L45 13L41 11L35 13L33.5 12L34.5 10L32.5 9.5Z', K),
    MK: bg(R) + P('M30 20L64 15V25ZM30 20L-4 15V25ZM30 20L25 -4H35ZM30 20L25 44H35ZM30 20L-4 1L4 -4ZM30 20L64 1L56 -4ZM30 20L-4 39L4 44ZM30 20L64 39L56 44Z', Y) + ci(30, 20, 6.2, R) + ci(30, 20, 5, Y),
    GR: hs(B, W, B, W, B, W, B, W, B) + rect(-4, -4, 26.2, 26.2, B) + rect(8.9, -4, 4.4, 26.2, W) + rect(-4, 8.9, 26.2, 4.4, W),
    BG: hs(W, G, R),
    RO: vs(B, Y, R),
    MD: vs(B, Y, R) + P('M25 14.5Q30 11 35 14.5L33.8 22Q30 26.5 26.2 22Z', BR) + shield(30, 20.4, 4.8, 6.6, R),
    UA: hs(B, Y),
    BY: hs([R, 2], G) + rect(-4, -4, 11, 48, W) + [2.5, 7.5, 12.5, 17.5, 22.5, 27.5, 32.5, 37.5].map(y => P(`M3.5 ${y - 2.2}L5.8 ${y}L3.5 ${y + 2.2}L1.2 ${y}Z`, R)).join(''),
    RU: hs(W, B, R),
    LT: hs(Y, G, R),
    LV: hs([DR, 2], W, [DR, 2]),
    EE: hs(B, K, W),
    FI: bg(W) + nx(NB, 16, 10, 10),
    SE: bg(B) + nx(Y, 18.75, 7.5, 8),
    NO: bg(R) + nx(W, 16.4, 10.9, 10) + nx(NB, 19.1, 5.45, 5),
    DK: bg(R) + nx(W, 19.5, 6.5, 5.7),
    IS: bg(B) + nx(W, 16.4, 10.9, 10) + nx(R, 19.1, 5.45, 5),
    MT: vs(W, R) + `<g stroke="${R}" stroke-width=".5">${plus(7.5, 7.5, 7, GR)}</g>`,
    CY: bg(W) + P('M17 20Q16 16.5 20 16Q24 15.5 27 17L33 16.5Q37 15 41 13L45 11.5Q42 15 38.5 17.5Q38 21 34 22.5Q30 24 25 23Q19 23.5 17 20Z', '#D9822B')
      + ln('M21 27.5Q26 31.5 29.5 31M39 27.5Q34 31.5 30.5 31', G, 1.2, 'round') + [[23, 29.3], [26, 30.8], [37, 29.3], [34, 30.8]].map(([x, y]) => `<ellipse cx="${x}" cy="${y - 1}" rx=".9" ry="1.7" fill="${G}"/>`).join(''),
    MC: hs(R, W),
    VA: vs(Y, W) + `<g transform="translate(40 22)">${ln('M-5 6L5 -6M5 6L-5 -6', GD, 1.6, 'round')}${ln('M5 6L-5 -6', GR, 1.6, 'round')}${ci(-5, 6, 1.6, GD)}${ci(5, 6, 1.6, GR)}</g>` + P('M37.5 13.5H42.5L41.8 9Q40 7 38.2 9Z', GD),
    SM: hs(W, LB) + ln('M24.5 17Q24 25 30 28.5Q36 25 35.5 17', G, 1.3, 'round') + shield(30, 19.6, 8, 12, LB, ` stroke="${GD}" stroke-width=".7"`) + rect(27, 16.5, 1.6, 4, W) + rect(29.2, 15.5, 1.6, 5, W) + rect(31.4, 16.5, 1.6, 4, W) + crown(30, 12, .7, GD),
    AD: vs(B, Y, R) + shield(30, 20.5, 7.2, 11, Y, ` stroke="${R}" stroke-width=".8"`) + ln('M30 15V25.8M26.4 20H33.6', R, .6),
    LI: hs(NB, R) + crown(13, 9.5, 1.3, GD) + ci(13, 5.8, .9, GD),

    /* ---------- 北美洲 ---------- */
    US: hs(R, W, R, W, R, W, R) + rect(-4, -4, 30, 26.86, NB)
      + [3.6, 7.5, 11.4, 15.3, 19.2].map((y, r) => (r % 2 ? [6, 11, 16, 21] : [3.5, 8.5, 13.5, 18.5, 23.5]).map(x => star(x, y, 1.45, W)).join('')).join(''),
    CA: vs(R, [W, 2], R) + maple(30, 19.5, .9, R),
    MX: vs(DG, W, R) + ln('M24.5 21Q25 27 30 27.5Q35 27 35.5 21', G, 1.4, 'round') + P('M27 22Q26 16 30 14.5Q34 15.5 33 19Q35 20 33.5 23Q30 25 27 22Z', BR),
    GL: hs(W, R) + P('M13 20A10 10 0 0 1 33 20Z', R) + P('M13 20A10 10 0 0 0 33 20Z', W),
    CU: hs(B, W, B, W, B) + tri(R, 26) + star(8.5, 20, 4.6, W),
    JM: bg(G) + P('M-4 -2.7L30 20L-4 42.7Z', K) + P('M64 -2.7L30 20L64 42.7Z', K) + dd(Y, 6) + du(Y, 6),
    BS: hs(TQ, Y, TQ) + tri(K, 26),
    DO: bg(W) + rect(-4, -4, 31, 21, NB) + rect(33, -4, 31, 21, R) + rect(-4, 23, 31, 21, R) + rect(33, 23, 31, 21, NB) + ring(30, 20, 2, G, .9),
    HT: hs(NB, R) + rect(22, 14, 16, 12, W) + rect(29.4, 17, 1.2, 6, BR) + P('M30 17.5Q26 15.5 25 17.5Q27 16 30 17.5Q29 14.5 27.5 14Q30 14.5 30 17.5Q31 14.5 32.5 14Q31 15 30 17.5Q34 16 35 17.5Q34 15.5 30 17.5Z', G) + rect(24.5, 23, 11, 1.5, G),
    PR: hs(R, W, R, W, R) + tri(B, 26) + star(8.5, 20, 4.6, W),
    GT: vs(LB, W, LB) + ring(30, 20, 5.2, G, 1.4, ' stroke-dasharray="2 1"') + rect(27, 18.5, 6, 3, '#F3E6C4') + P('M28 17Q30 15 32 17L31 18H29Z', G),
    BZ: bg(B) + rect(-4, -4, 68, 7.4, R) + rect(-4, 36.6, 68, 7.4, R) + ci(30, 20, 11, W) + ring(30, 20, 9.6, G, 1.8, ' stroke-dasharray="2.2 1.2"') + shield(30, 20, 6, 8.5, LB, inkS(.5)),
    HN: hs(CY, W, CY) + star(30, 20, 1.9, CY) + star(23, 17.6, 1.9, CY) + star(23, 22.4, 1.9, CY) + star(37, 17.6, 1.9, CY) + star(37, 22.4, 1.9, CY),
    SV: hs(B, W, B) + ln('M25.5 21Q26 25.5 30 25.8Q34 25.5 34.5 21', G, 1.2, 'round') + P('M30 15.6L33.6 22H26.4Z', LB, ` stroke="${GD}" stroke-width=".7"`),
    NI: hs(B, W, B) + ring(30, 20, 4.8, GD, .9) + P('M30 16.6L33.3 22.2H26.7Z', '#5DAEDB') + ln('M27.6 20.6Q30 18.2 32.4 20.6', R, .7),
    CR: hs(NB, W, [R, 2], W, NB) + `<ellipse cx="16" cy="20" rx="3" ry="3.6" fill="${W}" stroke="${GD}" stroke-width=".7"/>` + ci(16, 20.6, 1.4, G),
    PA: bg(W) + rect(30, -4, 34, 24, R) + rect(-4, 20, 34, 24, NB) + star(15, 10, 4.4, NB) + star(45, 30, 4.4, R),
    TT: bg(R) + dd(W, 13) + dd(K, 9.5),
    BB: vs(NB, Y, NB) + P('M29.2 31V19H26.5Q25.6 15 26 11.5L26.9 12.7L27.4 17.6H29.2V10.5L28.2 11.6L30 8.5L31.8 11.6L30.8 10.5V17.6H32.6L33.1 12.7L34 11.5Q34.4 15 33.5 19H30.8V31Z', K),
    LC: bg('#66C6EE') + P('M30 5L42.5 35H17.5Z', W) + P('M30 8.3L40.5 35H19.5Z', K) + P('M30 20.5L36.2 35H23.8Z', Y),
    KN: bg(R) + P('M-4 -4H66L-4 42.7Z', G) + du(Y, 13) + du(K, 8.5) + star(22, 25.3, 2.6, W, 5, -34) + star(38, 14.7, 2.6, W, 5, -34),
    VC: vs(B, [Y, 2], G) + P('M24 11.5L26.6 16L24 20.5L21.4 16Z', G) + P('M36 11.5L38.6 16L36 20.5L33.4 16Z', G) + P('M30 19.5L32.6 24L30 28.5L27.4 24Z', G),

    /* ---------- 南美洲 ---------- */
    BR: bg(G) + P('M30 4.5L55 20L30 35.5L5 20Z', Y) + ci(30, 20, 8.6, NB) + ln('M21.6 18.6Q30 15.6 38.4 21.6', W, 1.6)
      + [[26, 23, .6], [30, 25, .7], [34, 23.5, .6], [28, 27, .5], [32, 27.5, .5], [30, 21.8, .5]].map(([x, y, r]) => ci(x, y, r, W)).join(''),
    AR: hs(LB, W, LB) + star(30, 20, 5.6, Y, 16, 0, 3.6) + ci(30, 20, 3.1, Y, ` stroke="${BR}" stroke-width=".5"`),
    CL: hs(W, R) + rect(-4, -4, 24, 24, B) + star(10, 10, 4.6, W),
    PE: vs(R, W, R),
    BO: hs(R, Y, G),
    EC: hs([Y, 2], B, R) + P('M23 15.5Q27 13.5 30 16Q33 13.5 37 15.5Q34 16.2 30 17.6Q26 16.2 23 15.5Z', BR) + `<ellipse cx="30" cy="22" rx="3.4" ry="4.4" fill="#7FC0E8" stroke="${GD}" stroke-width=".8"/>` + ci(30, 23.4, 1.3, G),
    CO: hs([Y, 2], B, R),
    VE: hs(Y, B, R) + along(30, 27, 9.5, 200, 340, 8, (x, y) => star(x, y, 1.25, W)),
    UY: hs(W, '#3D72C4', W, '#3D72C4', W, '#3D72C4', W, '#3D72C4', W) + rect(-4, -4, 26.2, 26.2, W) + star(11.1, 11.1, 7.2, Y, 16, 0, 4.6) + ci(11.1, 11.1, 3.9, Y, ` stroke="${BR}" stroke-width=".5"`),
    PY: hs(R, W, B) + ci(30, 20, 4.4, W, ` stroke="${G}" stroke-width="1.2"`) + star(30, 20, 1.8, Y),
    GY: bg(G) + P('M-4 -2L64 20L-4 42Z', W) + P('M-4 .8L59 20L-4 39.2Z', Y) + tri(K, 31) + tri(R, 27),
    SR: hs([G, 2], W, [R, 4], W, [G, 2]) + star(30, 20.5, 7, Y),

    /* ---------- 非洲 ---------- */
    EG: hs(R, W, K) + P('M30 14.5Q31.8 14.5 31.6 16.6L34.5 16L36 18.5L33 19.5L32.5 25H27.5L27 19.5L24 18.5L25.5 16L28.4 16.6Q28.2 14.5 30 14.5Z', GD),
    MA: bg(R) + pent(30, 20.5, 8.8, G, 1.7),
    TN: bg(R) + ci(30, 20, 10, W) + moon(29.5, 20, 7.6, 1.9, 6.1, R) + star(32.4, 20, 4.4, R),
    DZ: vs(G, W) + moon(31, 20, 9, 2.8, 7.6, R) + star(35.4, 20, 4, R),
    LY: hs(R, [K, 2], G) + moon(28.5, 20, 6.4, 2, 5.4, W) + star(34, 20, 2.8, W),
    SD: hs(R, W, K) + tri(G, 22),
    ZA: hs(R, B) + ln('M-6 -6L24 20L66 20M-6 46L24 20', W, 15) + P('M-4 -1L19 20L-4 41Z', Y) + ln('M-6 -6L24 20L66 20M-6 46L24 20', G, 9) + P('M-4 5.7L12.5 20L-4 34.3Z', K),
    KE: hs([K, 6], [W, 1], [R, 6], [W, 1], [G, 6]) + ln('M22 31L38 9M38 31L22 9', W, 1.2) + `<ellipse cx="30" cy="20" rx="4.6" ry="9.5" fill="${R}"/>` + P('M30 10.5Q24.2 20 30 29.5Q26.6 20 30 10.5ZM30 10.5Q35.8 20 30 29.5Q33.4 20 30 10.5Z', K) + `<ellipse cx="30" cy="20" rx="1" ry="2.8" fill="${W}"/>`,
    TZ: bg(B) + P('M-4 -4H66L-4 42.7Z', G) + du(Y, 13) + du(K, 8.5),
    ET: hs(G, Y, R) + ci(30, 20, 8.4, B) + pent(30, 20.4, 6.2, Y, 1.1),
    NA: bg(G) + P('M-4 -4H66L-4 42.7Z', B) + du(W, 14) + du(R, 9.5) + star(11, 10, 5.4, Y, 12, 0, 3.4) + ci(11, 10, 2.8, B) + ci(11, 10, 2.2, Y),
    BW: hs([LB, 9], [W, 1], [K, 4], [W, 1], [LB, 9]),
    ZW: hs(G, Y, R, K, R, Y, G) + tri(K, 24) + tri(W, 21) + star(8, 20, 4.4, R) + P('M7.2 23.5V17.5Q8 16.5 9 17.4L9.6 19L8.8 19.4V23.5Z', Y),
    ZM: bg(G) + rect(40, 14, 6.7, 30, R) + rect(46.7, 14, 6.7, 30, K) + rect(53.4, 14, 10.6, 30, O) + P('M44 8.5Q48 5 51.5 8Q55 5 59 8.5Q55.5 9.8 52.5 11.5L51.5 13L50.5 11.5Q47.5 9.8 44 8.5Z', O),
    MZ: hs([G, 6], [W, 1], [K, 6], [W, 1], [Y, 6]) + tri(R, 24) + star(9, 20, 5, Y) + rect(6.8, 19.6, 4.4, 2.8, W),
    MW: hs(K, R, G) + rays(30, 13.33, 5.6, 9, 190, 350, 15, R, 1.4) + P('M24.4 13.33A5.6 5.6 0 0 1 35.6 13.33Z', R),
    MG: bg(W) + rect(20, -4, 44, 24, R) + rect(20, 20, 44, 24, G),
    MU: hs(R, B, Y, G),
    SC: bg(G) + P('M0 40L-4 40V-4H22Z', B) + P('M0 40L22 -4H44Z', Y) + P('M0 40L44 -4H64V11.6Z', R) + P('M0 40L64 11.6V25.8Z', W) + P('M0 40L-4 40V44H4Z', G),
    RW: hs([LB, 2], Y, G) + star(51, 9, 6, Y, 24, 0, 4.4) + ci(51, 9, 3.6, LB) + ci(51, 9, 2.9, Y),
    UG: hs(K, Y, R, K, Y, R) + ci(30, 20, 7.6, W) + P('M28 15.5Q30.5 14 31.5 16L32.5 21.5L30.5 24.5H28.5L28 21Q27 18 28 15.5Z', '#8F8A84') + ci(29.4, 14.6, 1, R) + ln('M29 24.5V27M31 24.5V27', K, .6),
    GH: hs(R, Y, G) + star(30, 20.5, 6.4, K),
    NG: vs(G, W, G),
    SN: vs(G, Y, R) + star(30, 20.5, 5.4, G),
    CV: hs([NB, 6], [W, 1], [R, 1], [W, 1], [NB, 3]) + around(22.5, 25, 8.5, 10, -90, (x, y) => star(x, y, 1.3, Y)),
    CI: vs(O, W, G),
    CM: vs(G, R, Y) + star(30, 20.5, 5, Y),
    SZ: hs([B, 3], [Y, 1], [R, 8], [Y, 1], [B, 3]) + ln('M14 20H46', '#F3E6C4', 1.4) + `<ellipse cx="30" cy="20" rx="11" ry="5.4" fill="${W}" stroke="${K}" stroke-width=".7"/>` + P('M19 20A11 5.4 0 0 1 30 14.6V25.4A11 5.4 0 0 1 19 20Z', K),
    LS: hs([B, 3], [W, 4], [G, 3]) + P('M30 13.5L31.4 15.3L30.6 16.1L33.6 21L36 22.8Q30 24.2 24 22.8L26.4 21L29.4 16.1L28.6 15.3Z', K),

    /* ---------- 大洋洲 ---------- */
    AU: bg(NB) + canton() + star(15, 30, 5.2, W, 7, 0, 2.4) + star(45, 32.5, 2.6, W, 7, 0, 1.2) + star(37.5, 18, 2.4, W, 7, 0, 1.1) + star(45, 7, 2.4, W, 7, 0, 1.1) + star(52, 15.5, 2.4, W, 7, 0, 1.1) + star(48.5, 21.5, 1.4, W),
    NZ: bg(NB) + canton() + [[45, 8.5, 2.8], [51.5, 16, 2.6], [38.5, 17.5, 2.6], [45, 31.5, 3]].map(([x, y, r]) => star(x, y, r + .9, W) + star(x, y, r, R)).join(''),
    FJ: bg('#6EC1E8') + canton() + P('M39 13H52V23Q52 30 45.5 32.5Q39 30 39 23Z', W, inkS(.6)) + rect(44.6, 13, 1.8, 19.5, R) + rect(39, 20.5, 13, 1.8, R) + rect(39, 13, 13, 4.2, R) + `<ellipse cx="45.5" cy="15.1" rx="2.6" ry="1.3" fill="${Y}"/>`,
    PW: bg('#4AAEDF') + ci(25, 20, 10.5, Y),
    GU: bg(R) + rect(2.4, 2.4, 55.2, 35.2, NB) + `<ellipse cx="30" cy="20" rx="7.4" ry="11" fill="${LB}" stroke="${R}" stroke-width="1"/>` + P('M22.8 22.5H37.2Q36.6 29 30 31Q23.4 29 22.8 22.5Z', B) + rect(32, 13, 1, 9.5, BR) + P('M32.5 13.5Q29 11.5 28 13.5Q30 12.5 32.5 13.5Q34 10.5 36 11.5Q34 11.5 32.5 13.5Z', G),
    MP: bg(B) + ring(30, 20, 11.5, GD, 2.2, ' stroke-dasharray="2.4 1.4"') + P('M27 27H33L32 15.5H28Z', GR) + P('M25.5 15.5Q30 12.5 34.5 15.5Z', GR) + star(30, 20.5, 6, W),
    PF: hs(R, [W, 2], R) + P('M24.6 19.5A5.4 5.4 0 0 1 35.4 19.5Z', Y) + P('M25 19.2H35L33.5 21H26.5Z', R) + ln('M24.8 22.6H35.2M25.8 24.6H34.2', B, 1.1),
    NC: hs(B, R, G) + ci(23, 20, 11, K) + ci(23, 20, 9.8, Y) + rect(22.3, 11.5, 1.4, 17, K) + P('M19.5 15.5H26.5L25.5 17.5H20.5Z', K) + ci(23, 21.5, 2.4, K) + P('M20.5 25H25.5L24.5 27H21.5Z', K),
    VU: hs(R, G) + ln('M-6 -6L24 20L66 20M-6 46L24 20', K, 10) + P('M-4 -4L24 20L-4 44Z', K) + ln('M-6 -6L24 20L66 20M-6 46L24 20', Y, 4.5) + ln('M5.5 20a3.6 3.6 0 1 0 3.6 -3.6', Y, 1.3, 'round'),
    WS: bg(R) + rect(-4, -4, 34, 24, NB) + star(15, 4.8, 2.1, W) + star(21.5, 9.5, 2.1, W) + star(8.5, 9.8, 1.9, W) + star(15, 15.8, 2.4, W) + star(18.4, 12, 1.2, W),
    TO: bg(R) + rect(-4, -4, 28, 21, W) + rect(10.2, 3, 3.6, 11, R) + rect(6.5, 6.7, 11, 3.6, R),
    PG: bg(K) + P('M-4 -2.7V-4H64V42.7Z', R) + star(10, 22, 2, W) + star(15, 28, 2, W) + star(9, 33.5, 2, W) + star(16, 35.5, 1.6, W) + star(12.5, 29.5, 1, W)
      + P('M36 10Q40 7 45 9Q49 8 51 10Q48 11 46 13Q44 17 38 21Q42 16 41 13Q38 13 36 10Z', Y),
    SB: bg(G) + P('M-4 -4H66L-4 42.7Z', B) + du(Y, 4) + [[7, 6], [15, 6], [11, 10], [7, 14], [15, 14]].map(([x, y]) => star(x, y, 1.7, W)).join(''),
    MH: bg(NB) + P('M-2 41L64 -2V7Z', O) + P('M-2 41L64 7V16Z', W) + star(12, 10, 6.6, W, 4, 0, 1.6) + star(12, 10, 4.4, W, 24, 0, 2.6),
    FM: bg(LB) + star(30, 9.5, 3, W) + star(20.5, 20, 3, W) + star(39.5, 20, 3, W) + star(30, 30.5, 3, W),
    KI: bg(B) + rect(-4, -4, 68, 26, R) + rays(30, 22, 7.6, 11.5, 190, 350, 9, Y, 1.5) + P('M23.5 22A6.5 6.5 0 0 1 36.5 22Z', Y) + P('M22 9.5Q27 6 31 9L36 7.5L33 10.5Q30 12 24 11Z', Y) + wave(26.5, W, 1.8) + wave(31.5, W, 1.8) + wave(36.5, W, 1.8),
    TV: bg('#5EB0E5') + canton() + [[38, 8], [48, 6], [55, 12], [44, 16], [52, 22], [40, 25], [48, 30], [56, 33], [42, 35]].map(([x, y]) => star(x, y, 1.9, Y)).join(''),
    NR: bg(NB) + rect(-4, 18.6, 68, 2.8, Y) + star(15, 29, 4.6, W, 12, 0, 2.7),
  };
  /* 沒有對應國旗（未分類、自己輸入的國家）：米色小旗＋粉紅愛心 */
  const GENERIC = bg('#FFF1D6') + `<path transform="translate(30 20.5) scale(1.35)" fill="#FFB8C6" stroke="${INK}" stroke-width=".9" d="M0 -3C0 -7 -7 -8 -7 -3.5C-7 1 -2 4 0 6.5C2 4 7 1 7 -3.5C7 -8 0 -7 0 -3z"/>`;

  const build = (body, shape = RECT) => `<svg viewBox="-3 -3 66 46" xmlns="http://www.w3.org/2000/svg" focusable="false">`
    + `<defs><clipPath id="@ID@"><path d="${shape}"/></clipPath></defs>`
    + `<path d="${shape}" fill="${INK}" opacity=".2" transform="translate(1.3 1.7)"/>`
    + `<g clip-path="url(#@ID@)">${body}</g>`
    + `<path d="${shape}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/></svg>`;

  const cache = {};
  let seq = 0;
  /* 每次產生一個新的裁切 id，同一頁放很多面同樣的國旗也不會互相影響 */
  const flagArt = (code, cls = '') => {
    const k = FL[code] ? code : '';
    const tpl = cache[k] || (cache[k] = build(FL[k] || GENERIC, SHAPE[k]));
    return `<span class="hflag ${cls}" aria-hidden="true">${tpl.replace(/@ID@/g, 'hf' + (++seq))}</span>`;
  };
  return { flagArt, FLAG_CODES: Object.keys(FL) };
})();
