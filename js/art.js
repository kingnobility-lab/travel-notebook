'use strict';
/* ============================================================
 * 手繪小插圖：咖啡色線條＋粉彩上色
 * 全部是 SVG 文字，不用另外下載圖片，離線也看得到。
 * 用法：art('boba')、art('suitcase', 'hero-art', '🇯🇵')（第三個參數是貼紙）
 * ============================================================ */
const { art, ART_NAMES } = (() => {
  const INK = '#5C4838';
  const C = {
    cream: '#FFF8EA', peach: '#FFC2A6', butter: '#FFE08A', mint: '#A8DCC9', sky: '#A9D2F2',
    pink: '#FFB8C6', lilac: '#CDBDF5', tea: '#E9C79C', leaf: '#BFE0A6', coral: '#F59A86', blush: '#FF9EB1',
  };
  const W = 2.6;   // 線條粗細（以 120×120 的畫布計）

  /* 小零件 */
  const cloud = (x, y, s, fill = C.cream) =>
    `<path fill="${fill}" stroke-width="${(W / s).toFixed(2)}" transform="translate(${x} ${y}) scale(${s})" d="M0 0h30a7 7 0 0 0-2-13a9 9 0 0 0-16-4a7 7 0 0 0-12 17z"/>`;
  const spark = (x, y, r, fill = C.butter) =>
    `<path fill="${fill}" stroke-width="2" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z"/>`;
  const heart = (x, y, s, fill = C.pink) =>
    `<path fill="${fill}" stroke-width="${(2.2 / s).toFixed(2)}" transform="translate(${x} ${y}) scale(${s})" d="M0 -3C0 -7 -7 -8 -7 -3.5C-7 1 -2 4 0 6.5C2 4 7 1 7 -3.5C7 -8 0 -7 0 -3z"/>`;
  const dot = (x, y, r, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
  const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="2.6" fill="${C.blush}" stroke="none" opacity=".75"/>`;
  const face = (x, y, gap = 9) => `${dot(x - gap, y, 2.3)}${dot(x + gap, y, 2.3)}<path stroke-width="2.2" d="M${x - 3.5} ${y + 4.5}q3.5 3.5 7 0"/>${blush(x - gap - 5, y + 5)}${blush(x + gap + 5, y + 5)}`;

  const ART = {
    /* 熱氣球：旅遊足跡 */
    balloon: `${cloud(8, 100, 1)}${cloud(80, 66, .8)}
      <path fill="${C.peach}" d="M60 11C38 11 27 27 29 44C31 58 43 68 51 79H69C77 68 89 58 91 44C93 27 82 11 60 11Z"/>
      <path fill="${C.butter}" d="M60 11C51 17 47 30 48 44C49 58 53 69 55 79H65C67 69 71 58 72 44C73 30 69 17 60 11Z"/>
      <path d="M38 64Q60 71 82 64"/>
      <path d="M53 79L55 90M67 79L65 90"/>
      <path fill="${C.tea}" d="M50 90H70L67 104H53Z"/><path stroke-width="2" d="M52 96H68"/>
      ${face(60, 44, 8)}${spark(101, 24, 7)}${spark(22, 30, 4, C.sky)}`,

    /* 飛機：旅遊手冊 */
    plane: `${cloud(68, 106, .95)}${cloud(6, 44, .7)}
      <path stroke-width="2.2" stroke-dasharray="2 7" d="M8 96Q22 86 36 92T60 86"/>
      <g transform="rotate(-14 62 62)">
        <path fill="${C.cream}" d="M62 56L50 30H61L80 54Z"/>
        <path fill="${C.peach}" d="M26 56L17 35H27L38 54Z"/>
        <path fill="${C.sky}" d="M20 61C20 55 26 53 34 53H88C100 53 107 58 107 62C107 66 100 71 88 71H34C26 71 20 67 20 61Z"/>
        <path fill="${INK}" stroke-width="2" d="M93 55.5C98 56.5 101 58.5 102.5 61H93Z"/>
        <circle cx="52" cy="61" r="2.8" fill="${C.cream}" stroke-width="2"/><circle cx="63" cy="61" r="2.8" fill="${C.cream}" stroke-width="2"/><circle cx="74" cy="61" r="2.8" fill="${C.cream}" stroke-width="2"/>
        <path fill="${C.cream}" d="M58 65L47 90H58L77 67Z"/>
      </g>${spark(100, 22, 7)}`,

    /* 珍珠奶茶：手搖評價 */
    boba: `<path fill="${C.pink}" d="M66 33L76 5L83 7.5L73 35Z"/>
      <path fill="${C.cream}" d="M32 40C32 27 45 20 60 20C75 20 88 27 88 40Z"/>
      <path fill="${C.tea}" d="M34 46H86L80 102C79 107 76 110 71 110H49C44 110 41 107 40 102Z"/>
      <rect x="28" y="39" width="64" height="8" rx="4" fill="${C.cream}"/>
      <path stroke-width="2.2" d="M37 58Q43 54 49 58T61 58T73 58T84 58"/>
      ${dot(48, 101, 4.2)}${dot(58.5, 103, 4.2)}${dot(69, 101, 4.2)}${dot(53, 93.5, 4.2)}${dot(64, 94, 4.2)}${dot(74, 92.5, 4)}
      ${face(60, 72, 9)}${spark(102, 32, 6)}${heart(17, 64, .9)}`,

    /* 行李箱：行李、旅程 */
    suitcase: `<path d="M47 34V26C47 22 50 19 54 19H66C70 19 73 22 73 26V34"/>
      <rect x="22" y="34" width="76" height="64" rx="13" fill="${C.peach}"/>
      <path fill="${C.tea}" d="M37 35H45V97H37ZM75 35H83V97H75Z"/>
      <rect x="22" y="34" width="76" height="64" rx="13"/>
      <circle cx="37" cy="103" r="5" fill="${C.cream}"/><circle cx="83" cy="103" r="5" fill="${C.cream}"/>
      ${face(60, 62, 7)}${spark(105, 26, 7)}${spark(14, 50, 4, C.sky)}`,

    /* 地圖＋定位針：地點 */
    pin: `<path fill="${C.cream}" d="M13 50L40 42L68 50L96 42V95L68 103L40 95L13 103Z"/>
      <path fill="${C.mint}" d="M40 42L68 50V103L40 95Z"/>
      <path stroke-width="2.2" stroke-dasharray="2 6" d="M22 90Q34 72 48 80T76 74"/>
      <path stroke-width="2.4" d="M18 86l7 7M25 86l-7 7"/>
      <path fill="${C.coral}" d="M80 12C70 12 62 20 62 30C62 43 80 59 80 59C80 59 98 43 98 30C98 20 90 12 80 12Z"/>
      <circle cx="80" cy="30" r="6.5" fill="${C.cream}"/>${spark(106, 66, 5)}`,

    /* 錢包＋錢幣：記帳 */
    wallet: `<path fill="${C.leaf}" d="M30 52L37 30H84L79 52Z"/><circle cx="60" cy="40" r="5" stroke-width="2"/>
      <circle cx="90" cy="30" r="13" fill="${C.butter}"/><circle cx="90" cy="30" r="7.5" stroke-width="2"/>
      <rect x="18" y="46" width="82" height="54" rx="13" fill="${C.mint}"/>
      <path stroke-width="2" stroke-dasharray="3 5" d="M26 58H70"/>
      <rect x="74" y="62" width="32" height="22" rx="11" fill="${C.cream}"/>${dot(86, 73, 3.6)}
      ${face(44, 76, 8)}${spark(16, 26, 6)}`,

    /* 月曆：每日行程 */
    calendar: `<rect x="20" y="28" width="80" height="72" rx="13" fill="${C.cream}"/>
      <path fill="${C.coral}" d="M20 41C20 34 26 28 33 28H87C94 28 100 34 100 41V49H20Z"/>
      <path stroke-width="4" d="M42 20V36M78 20V36"/>
      ${[36, 52, 68, 84].map(x => [63, 77, 91].map(y => (x === 68 && y === 77) || (x === 36 && y === 63) ? '' : dot(x, y, 2.4, '#D9C6A8')).join('')).join('')}
      <path stroke-width="3" d="M31 63l4 4l7 -8"/>${heart(68, 78, .9)}${spark(108, 30, 6)}`,

    /* 相機：打卡地點 */
    camera: `<path fill="${C.cream}" d="M42 40L48 29H72L78 40Z"/>
      <rect x="24" y="33" width="12" height="7" rx="2.5" fill="${C.pink}"/>
      <rect x="15" y="40" width="90" height="60" rx="15" fill="${C.lilac}"/>
      <circle cx="60" cy="70" r="20" fill="${C.cream}"/><circle cx="60" cy="70" r="11" fill="${C.sky}"/>
      <path stroke="${C.cream}" stroke-width="3" d="M54 65Q56 61 60 61"/>
      <rect x="83" y="48" width="13" height="8" rx="3" fill="${C.butter}"/>${spark(104, 22, 7)}${heart(16, 26, .9)}`,

    /* 指南針：迷路、找不到 */
    compass: `<circle cx="60" cy="60" r="40" fill="${C.cream}"/>
      <circle cx="60" cy="60" r="31" stroke-width="2" stroke-dasharray="1 8"/>
      <path fill="${C.coral}" d="M60 29L69 60H51Z"/><path fill="${C.sky}" d="M60 91L69 60H51Z"/>
      ${dot(60, 60, 4.5)}${spark(102, 22, 7)}${spark(18, 98, 5, C.sky)}`,

    /* 雲朵：共用、同步 */
    cloud: `${cloud(16, 88, 2.9)}${face(58, 68, 9)}
      <path stroke-width="2.4" d="M38 100v8M58 102v10M78 100v8"/>${spark(102, 20, 7)}${spark(14, 30, 4, C.sky)}`,

    /* 筆記本：共用筆記本 */
    notebook: `<rect x="40" y="20" width="58" height="80" rx="9" fill="${C.peach}" transform="rotate(8 69 60)"/>
      <rect x="22" y="22" width="60" height="80" rx="9" fill="${C.sky}"/>
      <path d="M33 22V102"/>
      <rect x="42" y="36" width="32" height="15" rx="4" fill="${C.cream}"/>
      ${heart(58, 76, 1.3)}${spark(104, 22, 7)}`,
  };

  const wrap = inner => `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" focusable="false"><g fill="none" stroke="${INK}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
  const cache = {};
  const art = (name, cls = '', sticker = '') => {
    const svg = cache[name] || (cache[name] = wrap(ART[name] || ART.compass));
    return `<span class="art ${cls}" aria-hidden="true">${svg}${sticker ? `<span class="art-sticker">${sticker}</span>` : ''}</span>`;
  };
  return { art, ART_NAMES: Object.keys(ART) };
})();
