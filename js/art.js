'use strict';
/* ============================================================
 * 手繪小插圖：咖啡色線條＋粉彩上色
 * 全部是 SVG 文字，不用另外下載圖片，離線也看得到。
 * 用法：art('boba')、art('suitcase', 'hero-art', '🇯🇵')（第三個參數是貼紙）
 * ============================================================ */
const { art, ART_NAMES, icon, iconOf, ICON_NAMES } = (() => {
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

  /* ---------- 小圖示：類別、按鈕上用，48×48 畫布，線條相對粗一點，縮小也看得清楚 ---------- */
  const IW = 2.6;
  const idot = (x, y, r = 1.5, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
  const ispark = (x, y, r, fill = C.butter) =>
    `<path fill="${fill}" stroke-width="1.8" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z"/>`;
  const iheart = (x, y, s, fill = C.pink) =>
    `<path fill="${fill}" stroke-width="${(1.8 / s).toFixed(2)}" transform="translate(${x} ${y}) scale(${s})" d="M0 -3C0 -7 -7 -8 -7 -3.5C-7 1 -2 4 0 6.5C2 4 7 1 7 -3.5C7 -8 0 -7 0 -3z"/>`;
  const iface = (x, y, gap = 4) => `${idot(x - gap, y, 1.4)}${idot(x + gap, y, 1.4)}<path stroke-width="1.7" d="M${x - 1.6} ${y + 2}q1.6 1.6 3.2 0"/>`;

  const ICON = {
    /* 景點：小神殿 */
    attraction: `<path fill="${C.coral}" d="M5 18L24 6L43 18Z"/>
      <rect x="10" y="22" width="28" height="14" fill="${C.cream}" stroke="none"/>
      <rect x="7" y="18" width="34" height="5" rx="2" fill="${C.butter}"/>
      <path d="M14 23.5V35.5M21 23.5V35.5M27 23.5V35.5M34 23.5V35.5"/>
      <rect x="5" y="36" width="38" height="6" rx="2.5" fill="${C.tea}"/>${idot(24, 13.5, 1.6, C.cream)}`,

    /* 美食：拉麵碗＋筷子 */
    food: `<path d="M28 4L20 21M36 6L24 22"/>
      <path fill="${C.butter}" d="M8 24Q9 17 15 19.5Q19 14 24.5 18.5Q30 14.5 34 19.5Q40 17.5 40 24Z"/>
      <path fill="${C.sky}" d="M5 24H43C43 34 35 41 24 41C13 41 5 34 5 24Z"/>
      <path stroke-width="1.9" d="M11 30q2.6 -2.6 5.2 0t5.2 0t5.2 0t5.2 0t5.2 0"/>
      <path d="M17 42.5H31"/>`,

    /* 飲料甜點：珍奶 */
    cafe: `<path fill="${C.pink}" d="M27 14L32 3L35.5 4.5L30.5 15Z"/>
      <path fill="${C.cream}" d="M13.5 15C13.5 10.5 18 8.5 24 8.5C30 8.5 34.5 10.5 34.5 15Z"/>
      <path fill="${C.tea}" d="M14 18H34L31.5 41C31.3 42.8 30 44 28 44H20C18 44 16.7 42.8 16.5 41Z"/>
      <rect x="11" y="14.5" width="26" height="4.5" rx="2.25" fill="${C.cream}"/>
      ${iface(24, 26.5, 4)}${idot(20.5, 39.5, 2.1)}${idot(26.5, 39.5, 2.1)}${idot(23.5, 35, 2.1)}`,

    /* 住宿：床＋月亮 */
    lodging: `<path fill="${C.butter}" d="M38 4.5A7 7 0 1 0 44.5 14A5.5 5.5 0 0 1 38 4.5Z"/>
      <rect x="4" y="15" width="8" height="27" rx="3" fill="${C.tea}"/>
      <path d="M40 35V42"/>
      <rect x="10" y="27" width="34" height="8" rx="3" fill="${C.cream}"/>
      <rect x="13" y="21" width="10" height="6.5" rx="3.2" fill="${C.cream}"/>
      <path fill="${C.sky}" d="M22 25H39C41.8 25 44 27.2 44 30V35H22Z"/>
      <path stroke-width="1.9" d="M28 25V35"/>`,

    /* 購物：購物袋 */
    shopping: `<path d="M17.5 16V12C17.5 8.5 20.5 5.5 24 5.5C27.5 5.5 30.5 8.5 30.5 12V16"/>
      <path fill="${C.pink}" d="M9 15.5H39L41.5 42.5H6.5Z"/>
      ${idot(17.5, 20.5, 1.7)}${idot(30.5, 20.5, 1.7)}${iheart(24, 30.5, .95, C.cream)}`,

    /* 自然景觀：山＋太陽 */
    nature: `<circle cx="36" cy="11.5" r="6" fill="${C.butter}"/>
      <path fill="${C.mint}" d="M3 41L18 14L33 41Z"/>
      <path fill="${C.cream}" stroke-width="1.9" d="M13.3 22.5L18 14L22.7 22.5Q20.5 21 18.6 23.6Q16.8 21 15 23.4Q14.2 22 13.3 22.5Z"/>
      <path fill="${C.leaf}" d="M21 41L32 23L45 41Z"/>
      <path d="M3 41H45"/>`,

    /* 體驗活動：摩天輪 */
    activity: `<path d="M17 43L24 22L31 43M12 43H36"/>
      <circle cx="24" cy="20.5" r="14" fill="${C.cream}"/>
      <path stroke-width="1.6" d="M24 6.5V34.5M10 20.5H38M14.1 10.6L33.9 30.4M33.9 10.6L14.1 30.4"/>
      <circle cx="24" cy="6.5" r="3.4" fill="${C.pink}" stroke-width="2"/><circle cx="38" cy="20.5" r="3.4" fill="${C.butter}" stroke-width="2"/>
      <circle cx="24" cy="34.5" r="3.4" fill="${C.mint}" stroke-width="2"/><circle cx="10" cy="20.5" r="3.4" fill="${C.sky}" stroke-width="2"/>
      ${idot(24, 20.5, 2.4)}`,

    /* 酒吧夜生活：調酒杯 */
    nightlife: `<path d="M35 3L27 15"/>
      <path fill="${C.lilac}" d="M7 11H41L24 29Z"/>
      <path stroke-width="1.9" d="M12.5 16.5H35.5"/>
      <circle cx="29" cy="12.5" r="3.4" fill="${C.leaf}" stroke-width="2"/>
      <path d="M24 29V41M16 42.5H32"/>${ispark(9.5, 33, 4.5)}`,

    /* 其他：定位針 */
    other: `<ellipse cx="24" cy="42.5" rx="9" ry="2.8" fill="${C.tea}" stroke-width="2"/>
      <path fill="${C.coral}" d="M24 3.5C16 3.5 10 9.5 10 17.5C10 28.5 24 41.5 24 41.5C24 41.5 38 28.5 38 17.5C38 9.5 32 3.5 24 3.5Z"/>
      <circle cx="24" cy="17.5" r="5.5" fill="${C.cream}"/>`,

    /* 地球：還沒選國家 */
    globe: `<circle cx="24" cy="24" r="19" fill="${C.sky}"/>
      <path fill="${C.leaf}" stroke-width="2" d="M11 13C15 9.5 21 11 20.5 16C20 20.5 14.5 19.5 14 24.5C13.6 28.5 9.5 28 7.5 25.5C6 20 7.5 16 11 13Z"/>
      <path fill="${C.leaf}" stroke-width="2" d="M28 24C31 21 37 22 39 26C40 31 36 37 31 38.5C29 35 32 31.5 29.5 29.5C27 28 26.5 25.5 28 24Z"/>
      <path stroke-width="1.6" d="M24 5C16 10 16 38 24 43C32 38 32 10 24 5M5 24H43"/>
      <circle cx="24" cy="24" r="19"/>`,

    /* 閃亮：全部 */
    spark: `${ispark(21, 24, 16)}${ispark(38.5, 10, 6.5, C.pink)}${ispark(38, 37, 4.5, C.sky)}`,

    /* 門票 */
    ticket: `<path fill="${C.butter}" d="M5 14H43V20A4 4 0 0 0 43 28V34H5V28A4 4 0 0 0 5 20Z"/>
      <path stroke-width="1.9" stroke-dasharray="2.2 3.6" d="M33 15.5V32.5"/>${iheart(19, 24.5, .95, C.coral)}`,

    /* 交通：電車 */
    train: `<rect x="10" y="5" width="28" height="31" rx="8" fill="${C.mint}"/>
      <rect x="14" y="10" width="20" height="10" rx="3" fill="${C.cream}"/>
      ${idot(17, 28.5, 2.2, C.butter)}<circle cx="17" cy="28.5" r="2.4" stroke-width="1.8"/><circle cx="31" cy="28.5" r="2.4" fill="${C.butter}" stroke-width="1.8"/>
      <path d="M16 36L12 43M32 36L36 43M10 43H38"/>`,

    /* 伴手禮：禮物盒 */
    gift: `<path fill="${C.pink}" stroke-width="2.2" d="M24 14C19 4.5 11 8 14.5 13.5ZM24 14C29 4.5 37 8 33.5 13.5Z"/>
      <rect x="9" y="22" width="30" height="21" rx="3" fill="${C.pink}"/>
      <rect x="6" y="14" width="36" height="9" rx="3" fill="${C.cream}"/>
      <path fill="${C.butter}" d="M20.5 14H27.5V43H20.5Z"/>`,

    /* 錢幣：其他花費 */
    coins: `<ellipse cx="18" cy="35" rx="12" ry="5.5" fill="${C.butter}"/>
      <path fill="${C.butter}" d="M6 29V35C6 38 11.4 40.5 18 40.5C24.6 40.5 30 38 30 35V29Z"/>
      <ellipse cx="18" cy="29" rx="12" ry="5.5" fill="${C.butter}"/>
      <circle cx="32" cy="17" r="11" fill="${C.butter}"/>
      <path stroke-width="2.2" d="M32 11V23M35.5 13.5C34.5 12 29 12 29 14.8C29 17.8 35.5 16.2 35.5 19.4C35.5 22 30 22 28.5 20.5"/>`,
  };

  const wrap = (inner, box = 120, w = W) => `<svg viewBox="0 0 ${box} ${box}" xmlns="http://www.w3.org/2000/svg" focusable="false"><g fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
  const cache = {}, icache = {};
  const art = (name, cls = '', sticker = '') => {
    const svg = cache[name] || (cache[name] = wrap(ART[name] || ART.compass));
    return `<span class="art ${cls}" aria-hidden="true">${svg}${sticker ? `<span class="art-sticker">${sticker}</span>` : ''}</span>`;
  };
  /* icon('food')：跟文字一樣大小（1.25em），放在按鈕、標題、標籤裡 */
  const icon = (name, cls = '') => {
    if (!ICON[name]) return '';
    const svg = icache[name] || (icache[name] = wrap(ICON[name], 48, IW));
    return `<span class="ic ${cls}" aria-hidden="true">${svg}</span>`;
  };
  /* 選項物件有 ic 就用手繪小圖，沒有（例如自己輸入的分類）就用原本的 emoji */
  const iconOf = o => (o && o.ic && ICON[o.ic] ? icon(o.ic) : (o && o.icon) || '');
  return { art, ART_NAMES: Object.keys(ART), icon, iconOf, ICON_NAMES: Object.keys(ICON) };
})();
