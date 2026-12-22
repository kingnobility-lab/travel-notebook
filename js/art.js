'use strict';
/* ============================================================
 * 手繪小插圖：咖啡色線條＋粉彩上色
 * 全部是 SVG 文字，不用另外下載圖片，離線也看得到。
 * 用法：art('boba')、art('suitcase', 'hero-art', flagArt('JP'))（第三個參數是貼紙）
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

  /* ---------- 更多小圖示：洲別、交通、手搖表情、航班、各頁標題與選單 ---------- */
  const AMBER = '#F6B66C';
  /* 花邊圓（獅子鬃毛） */
  const scallop = (cx, cy, r, n, fill) => {
    const rr = (r * Math.sin(Math.PI / n)).toFixed(2);
    let d = '';
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = (cx + r * Math.cos(a)).toFixed(2), y = (cy + r * Math.sin(a)).toFixed(2);
      d += i ? `A${rr} ${rr} 0 0 1 ${x} ${y}` : `M${x} ${y}`;
    }
    return `<path fill="${fill}" d="${d}Z"/>`;
  };
  const iblush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.5" fill="${C.blush}" stroke="none" opacity=".75"/>`;
  /* 小飛機（機身朝右，中心 24,24） */
  const PLANE = `<path fill="${C.peach}" d="M9 21.5L6 12.5H11L16.5 20.5Z"/>
    <path fill="${C.cream}" d="M23 20.5L18.5 12.5H23.5L31 20.5Z"/>
    <path fill="${C.sky}" d="M5.5 24.5C5.5 22.2 8 20.5 11 20.5H35.5C40.5 20.5 43.5 22.5 43.5 24.5C43.5 26.5 40.5 28.5 35.5 28.5H11C8 28.5 5.5 26.8 5.5 24.5Z"/>
    <path fill="${INK}" stroke-width="1.5" d="M37.5 21.7C39.8 22.1 41.5 23 42.3 24.2H37.5Z"/>
    ${idot(21, 24.5, 1.3)}${idot(26, 24.5, 1.3)}${idot(31, 24.5, 1.3)}
    <path fill="${C.cream}" d="M21.5 26.5L15.5 37.5H21L30.5 27.5Z"/>`;
  const plane = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-24 -24)">${PLANE}</g>`;
  /* 汽車（計程車、開車共用） */
  const car = (fill, top = '') => `${top}
    <path fill="${fill}" d="M5 32V27C5 24.6 6.6 23 9 22.6L13.5 21.6L17.5 14C18.4 12.4 19.9 11.5 21.7 11.5H29.8C31.7 11.5 33.2 12.5 34.1 14.1L38 21.6L40.2 22.3C42.4 23 43.5 24.6 43.5 26.8V32C43.5 33.7 42.2 35 40.5 35H8C6.3 35 5 33.7 5 32Z"/>
    <path fill="${C.cream}" stroke-width="2" d="M18.8 21.6L21.7 15.2H25V21.6ZM28 21.6V15.2H30.3L33.4 21.6Z"/>
    <circle cx="14" cy="35" r="4.6" fill="${C.cream}"/>${idot(14, 35, 1.5)}<circle cx="34.5" cy="35" r="4.6" fill="${C.cream}"/>${idot(34.5, 35, 1.5)}
    <path stroke-width="2" d="M39.5 26.5h2.5"/>`;
  /* 腳印 */
  const foot = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})" stroke-width="2.2">
    <path fill="${C.tea}" d="M0 -10C-3.2 -10 -4.8 -6.2 -4.6 -2C-4.4 2.4 -3 5 0 5C3 5 3.9 2 3.8 -2C3.7 -6.2 2.7 -10 0 -10Z"/>
    <path fill="${C.tea}" d="M-3.2 9C-3.2 7.4 -1.6 6.8 0 6.8C1.6 6.8 2.8 7.6 2.8 9.2C2.8 11.6 1.4 13.2 -0.2 13.2C-1.9 13.2 -3.2 11.6 -3.2 9Z"/></g>`;
  /* 收件匣（分享、下載） */
  const TRAY = `<path fill="${C.sky}" d="M5 27H15L17 32H31L33 27H43V39C43 41 41.5 42.5 39.5 42.5H8.5C6.5 42.5 5 41 5 39Z"/>`;
  /* 粗箭頭：深色外框＋彩色內芯 */
  const tube = (d, col) => `<path stroke-width="7" d="${d}"/><path stroke="${col}" stroke-width="2.8" d="${d}"/>`;
  const THUMB = `<rect x="5" y="21" width="9" height="20" rx="2.5" fill="${C.sky}"/>
    <path fill="${C.butter}" d="M14 23L20.5 11.5C21.5 9.5 22.8 7.5 24.8 7.5C27.3 7.5 28.6 9.6 28 12.2L26.5 19H37C39.6 19 41.6 21.3 41.1 23.9L38.7 36.6C38.2 39.2 36 41 33.4 41H14Z"/>
    <path stroke-width="1.9" d="M30 25.5H40.2M30.5 31.5H39.2"/>`;

  Object.assign(ICON, {
    pin: ICON.other,

    /* ===== 洲別 ===== */
    /* 亞洲：塔 */
    pagoda: `<path d="M24 3V9"/>
      <rect x="17.5" y="14" width="13" height="7" fill="${C.cream}"/>
      <rect x="14" y="25" width="20" height="7" fill="${C.cream}"/>
      <rect x="11.5" y="36" width="25" height="8" fill="${C.cream}"/>
      <path fill="${C.tea}" stroke-width="2" d="M21.5 44V40C21.5 38.6 22.6 37.5 24 37.5C25.4 37.5 26.5 38.6 26.5 40V44Z"/>
      <path fill="${C.coral}" d="M11 15.5C16 13.5 32 13.5 37 15.5L31.5 9H16.5Z"/>
      <path fill="${C.coral}" d="M7 26.5C13 24 35 24 41 26.5L34.5 20H13.5Z"/>
      <path fill="${C.coral}" d="M4 37.5C11 35 37 35 44 37.5L37.5 31H10.5Z"/>
      <path d="M5 44H43"/>`,
    /* 歐洲：城堡 */
    castle: `<rect x="7" y="20" width="10" height="24" fill="${C.cream}"/>
      <rect x="31" y="20" width="10" height="24" fill="${C.cream}"/>
      <path fill="${C.cream}" d="M17 44V25H19.5V21.5H22.5V25H25.5V21.5H28.5V25H31V44Z"/>
      <path fill="${C.tea}" stroke-width="2.2" d="M20.5 44V37.5C20.5 35.6 22.1 34 24 34C25.9 34 27.5 35.6 27.5 37.5V44Z"/>
      <path fill="${C.lilac}" d="M5 21L12 7.5L19 21Z"/><path fill="${C.lilac}" d="M29 21L36 7.5L43 21Z"/>
      <path d="M12 7.5V3"/><path fill="${C.coral}" stroke-width="1.8" d="M12 3L17 4.6L12 6.2Z"/>
      ${idot(12, 28, 1.7)}${idot(36, 28, 1.7)}<path d="M3.5 44H44.5"/>`,
    /* 北美洲：自由女神 */
    liberty: `<path fill="${C.mint}" d="M12 46C12 40 17.5 37 24 37C30.5 37 36 40 36 46"/>
      <path fill="${C.mint}" stroke-width="2.2" d="M24 3L27 12.5H21Z M13 6.5L20.5 13.5L17 16Z M35 6.5L27.5 13.5L31 16Z M6 14.5L15 17.5L13.5 21Z M42 14.5L33 17.5L34.5 21Z"/>
      <circle cx="24" cy="26.5" r="11" fill="${C.mint}"/>
      <path fill="${C.mint}" d="M12.5 21C15 13.5 33 13.5 35.5 21C29 18.8 19 18.8 12.5 21Z"/>
      ${iface(24, 27, 4)}${iblush(17, 30.5)}${iblush(31, 30.5)}`,
    /* 南美洲：羊駝 */
    alpaca: `<path fill="${C.cream}" d="M14.5 11C13 5.5 15 3 17.5 4.5L20 12.5Z"/><path fill="${C.cream}" d="M33.5 11C35 5.5 33 3 30.5 4.5L28 12.5Z"/>
      <path fill="${C.cream}" d="M14 15C14 11 34 11 34 15L33 35C33 40.5 29 43.5 24 43.5C19 43.5 15 40.5 15 35Z"/>
      <path fill="${C.cream}" d="M14.5 16C12 11 17 7 20.5 9.5C21.5 6.3 26.5 6.3 27.5 9.5C31 7 36 11 33.5 16C30 18.5 18 18.5 14.5 16Z"/>
      ${idot(19.5, 23.5, 1.6)}${idot(28.5, 23.5, 1.6)}
      <ellipse cx="24" cy="33.5" rx="6" ry="5" fill="${C.tea}" stroke-width="2"/>
      <path stroke-width="1.7" d="M22.4 32L24 33.6L25.6 32M24 33.6V35.6"/>${iblush(16.8, 28.5)}${iblush(31.2, 28.5)}`,
    /* 非洲：獅子 */
    lion: `${scallop(24, 24.5, 15.5, 11, AMBER)}
      <circle cx="15.5" cy="15.5" r="3.6" fill="${C.butter}"/><circle cx="32.5" cy="15.5" r="3.6" fill="${C.butter}"/>
      <circle cx="24" cy="25.5" r="10.5" fill="${C.butter}"/>
      ${idot(20, 23.5, 1.5)}${idot(28, 23.5, 1.5)}
      <path fill="${INK}" stroke-width="1.4" d="M22.2 27.6H25.8L24 29.6Z"/>
      <path stroke-width="1.7" d="M24 29.6V31.2M24 31.2q-1.8 1.8 -3.4 .4M24 31.2q1.8 1.8 3.4 .4"/>${iblush(17.8, 29)}${iblush(30.2, 29)}`,
    /* 大洋洲：椰子樹小島 */
    island: `<path fill="${C.butter}" d="M7 40C9.5 32 31 32 35 40Z"/>
      <path fill="${C.tea}" d="M19.5 35C20.5 28 22 21 25 15.5L28 16.5C25.8 22 25 28.5 25 35Z"/>
      <path fill="${C.leaf}" stroke-width="2.2" d="M26.5 15.5Q17 8 9.5 17Q18 12.5 26.5 15.5Z"/>
      <path fill="${C.leaf}" stroke-width="2.2" d="M26.5 15.5Q21 4 12.5 6.5Q20.5 8 26.5 15.5Z"/>
      <path fill="${C.leaf}" stroke-width="2.2" d="M26.5 15.5Q33 4.5 41.5 9Q33.5 9.5 26.5 15.5Z"/>
      <path fill="${C.leaf}" stroke-width="2.2" d="M26.5 15.5Q37 12.5 41 21Q33.5 16 26.5 15.5Z"/>
      ${idot(25, 17.5, 1.9, C.tea)}
      <path stroke-width="2" d="M3 43.5q3 -2.6 6 0t6 0t6 0t6 0t6 0t6 0t6 0"/>${ispark(41, 33, 3.5, C.sky)}`,
    /* 其他：指南針 */
    compass: `<circle cx="24" cy="24" r="19" fill="${C.cream}"/>
      <path stroke-width="1.8" d="M24 7.5V10M24 38V40.5M7.5 24H10M38 24H40.5"/>
      <path fill="${C.coral}" stroke-width="2.2" d="M24 11L29 24H19Z"/><path fill="${C.sky}" stroke-width="2.2" d="M24 37L29 24H19Z"/>
      ${idot(24, 24, 2.4)}`,

    /* ===== 手搖表情 ===== */
    yum: `<circle cx="24" cy="24" r="19" fill="${C.butter}"/>
      <path stroke-width="2.4" d="M14.5 21.5q3 -3.6 6 0M27.5 21.5q3 -3.6 6 0"/>
      <path fill="${C.coral}" stroke-width="2.2" d="M16.5 27.5H31.5C31.5 32 28 35.5 24 35.5C20 35.5 16.5 32 16.5 27.5Z"/>
      <path fill="${C.pink}" stroke-width="1.6" d="M20.6 33.4C21.6 31 26.4 31 27.4 33.4C26 35 22 35 20.6 33.4Z"/>${iblush(12.5, 27.5)}${iblush(35.5, 27.5)}`,
    meh: `<circle cx="24" cy="24" r="19" fill="${C.cream}"/>
      ${idot(17.5, 21.5, 2.2)}${idot(30.5, 21.5, 2.2)}<path stroke-width="2.6" d="M18.5 31H29.5"/>`,
    yuck: `<circle cx="24" cy="24" r="19" fill="${C.mint}"/>
      <path stroke-width="2.4" d="M14.5 17.5l5 3.5l-5 3.5M33.5 17.5l-5 3.5l5 3.5"/>
      <path stroke-width="2.2" d="M16 32q2 -2.6 4 0t4 0t4 0t4 0"/>`,

    /* ===== 交通 ===== */
    walk: `${foot(16, 27, -14)}${foot(32, 18, 12)}`,
    metro: `<path fill="${C.tea}" d="M3 44V25C3 13.4 12.4 4 24 4C35.6 4 45 13.4 45 25V44Z"/>
      <path d="M17 37.5L14 44M31 37.5L34 44"/>
      <rect x="13" y="12" width="22" height="26" rx="6" fill="${C.sky}"/>
      <rect x="16.5" y="16" width="15" height="8.5" rx="2.5" fill="${C.cream}" stroke-width="2"/>
      <circle cx="18.5" cy="31.5" r="2.2" fill="${C.butter}" stroke-width="1.8"/><circle cx="29.5" cy="31.5" r="2.2" fill="${C.butter}" stroke-width="1.8"/>
      <path d="M3 44H45"/>`,
    bus: `<rect x="4" y="10.5" width="40" height="25" rx="6" fill="${C.butter}"/>
      <rect x="8" y="15" width="8" height="8" rx="2" fill="${C.cream}" stroke-width="2"/><rect x="19" y="15" width="8" height="8" rx="2" fill="${C.cream}" stroke-width="2"/>
      <rect x="30" y="15" width="10" height="8" rx="2" fill="${C.sky}" stroke-width="2"/>
      <path stroke-width="2" d="M4.5 28.5H43.5"/>
      <circle cx="14" cy="36" r="4.6" fill="${C.cream}"/>${idot(14, 36, 1.5)}<circle cx="34" cy="36" r="4.6" fill="${C.cream}"/>${idot(34, 36, 1.5)}`,
    taxi: car(C.butter, `<rect x="20" y="6" width="10" height="6.5" rx="1.8" fill="${C.coral}" stroke-width="2"/>`),
    car: car(C.coral),
    hsr: `<path fill="${C.cream}" d="M4 34V20C4 17 6 15 9 15H28C35 15 41 20 44 28C44.6 31.2 43 34 40 34Z"/>
      <path stroke="${C.sky}" stroke-width="3.2" stroke-linecap="butt" d="M5.4 28.5H42.6"/>
      <path d="M4 34V20C4 17 6 15 9 15H28C35 15 41 20 44 28C44.6 31.2 43 34 40 34Z"/>
      <rect x="8" y="19" width="5" height="4.5" rx="1.5" fill="${C.sky}" stroke-width="1.8"/><rect x="15.5" y="19" width="5" height="4.5" rx="1.5" fill="${C.sky}" stroke-width="1.8"/><rect x="23" y="19" width="5" height="4.5" rx="1.5" fill="${C.sky}" stroke-width="1.8"/>
      <path fill="${C.sky}" stroke-width="1.8" d="M31 19H33.5C36 19 38.3 20.5 39.6 23.5H31Z"/>
      <path d="M3 39.5H45"/>${idot(11, 36.8, 1.9)}${idot(19, 36.8, 1.9)}${idot(31, 36.8, 1.9)}`,
    plane: `${plane(24, 25, -18)}${ispark(9, 9, 4.5)}`,
    boat: `<rect x="26" y="9.5" width="6.5" height="10.5" rx="1.5" fill="${C.butter}"/>
      <rect x="11.5" y="19.5" width="24" height="11" rx="2.5" fill="${C.cream}"/>
      ${idot(17, 25, 1.6)}${idot(23.5, 25, 1.6)}${idot(30, 25, 1.6)}
      <path fill="${C.coral}" d="M4 30.5H44L39 40.5H9Z"/>
      <path stroke-width="2" d="M3 44.5q3 -2.6 6 0t6 0t6 0t6 0t6 0t6 0t6 0"/>`,
    bike: `<circle cx="12" cy="32" r="8.5" fill="${C.cream}"/><circle cx="36" cy="32" r="8.5" fill="${C.cream}"/>
      <path stroke="${C.coral}" stroke-width="2.8" d="M12 32L22.5 32L19 19.5L12 32M19 19.5H32.5L22.5 32M32.5 19.5L36 32"/>
      <path stroke-width="1.2" d="M12 32L22.5 32L19 19.5L12 32M19 19.5H32.5L22.5 32M32.5 19.5L36 32"/>
      <path stroke-width="3" d="M15.5 16.5H22"/><path d="M19 17V19.5M32.5 19.5L31 13H35.5"/>
      ${idot(12, 32, 1.8)}${idot(36, 32, 1.8)}${idot(22.5, 32, 1.8)}`,
    arrow: `<path fill="${C.butter}" d="M6 19H25V10.5L42 24L25 37.5V29H6Z"/>`,

    /* ===== 航班 ===== */
    takeoff: `<path stroke-width="2" stroke-dasharray="1.5 4.5" d="M5 40Q14 38 19 32"/>${plane(28, 21, -30, .82)}<path d="M4 44H44"/>`,
    landing: `<path stroke-width="2" stroke-dasharray="1.5 4.5" d="M6 8Q14 9 18 14"/>${plane(26, 25, 22, .82)}<path d="M4 44H44"/>`,
    cycle: `${tube('M9.2 26.6A15 15 0 0 1 35.5 14.4M29.7 12.9L35.5 14.4L35 8.4', C.mint)}${tube('M38.8 21.4A15 15 0 0 1 12.5 33.6M18.3 35.2L12.5 33.6L13 39.6', C.peach)}`,

    /* ===== 各頁標題、提示、選單 ===== */
    city: `<rect x="5.5" y="18" width="13" height="26" rx="2" fill="${C.sky}"/>
      <rect x="29.5" y="22" width="13" height="22" rx="2" fill="${C.peach}"/>
      <rect x="17" y="7" width="14" height="37" rx="2" fill="${C.lilac}"/>
      ${[[12, 24], [12, 31], [12, 38], [21.5, 13.5], [26.5, 13.5], [21.5, 20.5], [26.5, 20.5], [21.5, 27.5], [26.5, 27.5], [36, 28], [36, 35]].map(([x, y]) => `<rect x="${x - 1.6}" y="${y - 1.8}" width="3.2" height="3.6" rx=".8" fill="${C.cream}" stroke-width="1.4"/>`).join('')}
      <path fill="${C.tea}" stroke-width="2" d="M21.5 44V37.5H26.5V44"/><path d="M3 44H45"/>`,
    luggage: `<path d="M18 13V9C18 7.3 19.3 6 21 6H27C28.7 6 30 7.3 30 9V13"/>
      <rect x="7" y="13" width="34" height="27" rx="6" fill="${C.peach}"/>
      <path fill="${C.tea}" stroke-width="2.2" d="M14 13.5H18V39.5H14ZM30 13.5H34V39.5H30Z"/>
      <rect x="7" y="13" width="34" height="27" rx="6"/>
      <circle cx="14" cy="42.5" r="2.6" fill="${C.cream}" stroke-width="2"/><circle cx="34" cy="42.5" r="2.6" fill="${C.cream}" stroke-width="2"/>`,
    calendar: `<rect x="6" y="9" width="36" height="33" rx="6" fill="${C.cream}"/>
      <path fill="${C.coral}" d="M6 15C6 11.7 8.7 9 12 9H36C39.3 9 42 11.7 42 15V19H6Z"/>
      <path stroke-width="3" d="M16 5V12.5M32 5V12.5"/>
      ${idot(15, 26.5, 1.8, '#C9B394')}${idot(24, 26.5, 1.8, '#C9B394')}${idot(15, 34.5, 1.8, '#C9B394')}${idot(24, 34.5, 1.8, '#C9B394')}${idot(33, 26.5, 1.8, '#C9B394')}
      ${iheart(33, 34.5, .7)}`,
    bulb: `<path stroke-width="2" d="M4 17H6.5M41.5 17H44M8.5 5.5l2 2M39.5 5.5l-2 2"/>
      <path fill="${C.butter}" d="M24 5C16.5 5 11 10.5 11 17.5C11 22.5 14 25.5 16.5 28C17.8 29.3 18 30.5 18 32V34H30V32C30 30.5 30.2 29.3 31.5 28C34 25.5 37 22.5 37 17.5C37 10.5 31.5 5 24 5Z"/>
      <path stroke="#FFFFFF" stroke-width="2.6" d="M17 17Q17.5 12 22.5 10.5"/>
      <rect x="18" y="34" width="12" height="6" rx="2" fill="${C.tea}"/><path d="M21 43.5H27"/>`,
    search: `<path fill="${C.tea}" d="M28.5 32.5L32.5 28.5L42.5 38.5C43.6 39.6 43.6 41.4 42.5 42.5C41.4 43.6 39.6 43.6 38.5 42.5Z"/>
      <circle cx="20" cy="20" r="14" fill="${C.sky}"/>
      <path stroke="#FFFFFF" stroke-width="2.8" d="M12 18.5Q13 12.5 18.5 11.5"/>`,
    bookmark: `<path fill="${C.coral}" d="M12 6C12 4.9 12.9 4 14 4H34C35.1 4 36 4.9 36 6V43L24 34L12 43Z"/>${iheart(24, 18, .85, C.cream)}`,
    chart: `<rect x="5" y="5" width="38" height="38" rx="8" fill="${C.cream}"/>
      <rect x="11.5" y="24" width="7" height="12.5" rx="1.5" fill="${C.mint}" stroke-width="2"/>
      <rect x="20.5" y="13" width="7" height="23.5" rx="1.5" fill="${C.coral}" stroke-width="2"/>
      <rect x="29.5" y="19" width="7" height="17.5" rx="1.5" fill="${C.butter}" stroke-width="2"/>`,
    trend: `<rect x="5" y="6" width="38" height="36" rx="8" fill="${C.cream}"/>
      <path stroke-width="3" d="M11 33L19 24L26 29L35 17"/>
      <path fill="${C.coral}" stroke-width="2.2" d="M38.8 11.5L37.8 20.6L30.6 15.4Z"/>`,
    phone: `<rect x="12" y="4" width="24" height="40" rx="6" fill="${C.lilac}"/>
      <rect x="15.5" y="9" width="17" height="26" rx="2.5" fill="${C.cream}" stroke-width="2"/>
      ${iheart(24, 22, .8)}${idot(24, 39.5, 1.7)}`,
    save: `<path fill="${C.sky}" d="M6 10C6 7.8 7.8 6 10 6H34L42 14V38C42 40.2 40.2 42 38 42H10C7.8 42 6 40.2 6 38Z"/>
      <rect x="14" y="6" width="18" height="11" rx="1" fill="${C.cream}" stroke-width="2.2"/><path stroke-width="2.4" d="M27 9V13.5"/>
      <rect x="12" y="24" width="24" height="14" rx="2" fill="${C.cream}" stroke-width="2.2"/>
      <path stroke-width="1.8" d="M17 29.5H31M17 33.5H26"/>`,
    key: `<path fill="${C.butter}" d="M24 21.5H42V26.5H39V31H35V26.5H32V30H28V26.5H24Z"/>
      <circle cx="15.5" cy="24" r="10" fill="${C.butter}"/><circle cx="12.5" cy="24" r="3" fill="${C.cream}" stroke-width="2"/>`,
    flask: `<path fill="${C.cream}" stroke="none" d="M19.5 5V17L8.5 37C7 40 9 43 12.5 43H35.5C39 43 41 40 39.5 37L28.5 17V5Z"/>
      <path fill="${C.mint}" stroke-width="2" d="M14 28H34L39.5 37.5C40.8 40 39 43 35.5 43H12.5C9 43 7.2 40 8.5 37.5Z"/>
      ${idot(19, 36, 1.8, C.cream)}${idot(27, 33, 1.4, C.cream)}${idot(29, 38.5, 2, C.cream)}
      <path d="M19.5 5V17L8.5 37C7 40 9 43 12.5 43H35.5C39 43 41 40 39.5 37L28.5 17V5M16.5 5H31.5"/>`,
    people: `<path fill="${C.sky}" d="M20 40C20 31 25 27 31.5 27C38 27 43 31 43 40Z"/><circle cx="31.5" cy="16.5" r="7" fill="${C.sky}"/>
      <path fill="${C.peach}" d="M5 43C5 34 11 30 18 30C25 30 31 34 31 43Z"/><circle cx="18" cy="19.5" r="8" fill="${C.peach}"/>
      ${idot(15.3, 19.5, 1.3)}${idot(20.7, 19.5, 1.3)}${idot(29.3, 16.5, 1.2)}${idot(33.7, 16.5, 1.2)}`,
    warn: `<path fill="${C.butter}" d="M21 8C22.3 5.7 25.7 5.7 27 8L43 36C44.3 38.3 42.6 41 40 41H8C5.4 41 3.7 38.3 5 36Z"/>
      <path stroke-width="3.4" d="M24 17V27.5"/>${idot(24, 34, 2.2)}`,
    pencil: `<g transform="rotate(45 24 24)">
      <rect x="18" y="4" width="12" height="29" rx="2" fill="${C.butter}"/>
      <path fill="${C.pink}" d="M18 9.5V6C18 4.9 18.9 4 20 4H28C29.1 4 30 4.9 30 6V9.5Z"/>
      <path fill="${C.tea}" d="M18 33L24 44L30 33Z"/><path fill="${INK}" stroke-width="1.5" d="M22.2 40.7L24 44L25.8 40.7Z"/></g>`,
    puzzle: `<path fill="${C.mint}" d="M8 14H18A5.5 5.5 0 1 1 29 14H38V23A5.5 5.5 0 1 1 38 34V42H8Z"/>`,
    undo: `<path stroke-width="3.2" d="M13 17H29C35 17 39.5 21.5 39.5 27.5C39.5 33.5 35 38 29 38H16"/>
      <path fill="${C.butter}" stroke-width="2.4" d="M5 17L14.5 8.5V25.5Z"/>`,
    share: `<path fill="${C.butter}" d="M24 4L35 15H29V30H19V15H13Z"/>${TRAY}`,
    download: `<path fill="${C.butter}" d="M24 31L13 20H19V4H29V20H35Z"/>${TRAY}`,
    trash: `<path d="M19 9V7C19 5.9 19.9 5 21 5H27C28.1 5 29 5.9 29 7V9"/>
      <path fill="${C.sky}" d="M11 15H37L34.5 40C34.3 42 32.6 43.5 30.6 43.5H17.4C15.4 43.5 13.7 42 13.5 40Z"/>
      <rect x="8" y="9" width="32" height="6.5" rx="2.5" fill="${C.cream}"/>
      <path stroke-width="2" d="M19.5 21V37M24 21V37M28.5 21V37"/>`,
    merge: `${tube('M6 11C14 11 17 24 26 24H35M6 37C14 37 17 24 26 24', C.sky)}<path fill="${C.butter}" stroke-width="2.4" d="M34 15L43.5 24L34 33Z"/>`,
    note: `<path fill="${C.cream}" d="M9 5H31L39 13V43H9Z"/><path fill="${C.tea}" stroke-width="2.2" d="M31 5V13H39"/>
      <path stroke-width="2" d="M15 20H32M15 27H32M15 34H25"/>`,
    clock: `<rect x="20.5" y="3" width="7" height="4.5" rx="1.5" fill="${C.coral}" stroke-width="2"/><path d="M24 7.5V9.5"/>
      <circle cx="24" cy="26.5" r="17" fill="${C.cream}"/>
      <path stroke-width="3" d="M24 26.5V16.5M24 26.5L31 30.5"/>${idot(24, 26.5, 2)}`,
    moon: `<path fill="${C.butter}" d="M21.3 8A17 17 0 1 0 38.1 30.4A14 14 0 0 1 21.3 8Z"/>
      <path stroke-width="2" d="M11 25.5q2.3 2.3 4.6 0"/>${iblush(14, 30.5)}${ispark(38, 11, 4.5)}${idot(31, 5.5, 1.3)}`,
    exchange: `${tube('M8 16.5H33', C.mint)}<path fill="${C.mint}" stroke-width="2.4" d="M32 9L42.5 16.5L32 24Z"/>
      ${tube('M40 31.5H15', C.coral)}<path fill="${C.coral}" stroke-width="2.4" d="M16 24L5.5 31.5L16 39Z"/>`,
    check: `<rect x="6" y="6" width="36" height="36" rx="10" fill="${C.mint}"/><path stroke-width="3.8" d="M14.5 24.5L21.5 31.5L34 17"/>`,
    map: `<path fill="${C.cream}" d="M5 12L17 8L31 12L43 8V36L31 40L17 36L5 40Z"/>
      <path fill="${C.mint}" d="M17 8L31 12V40L17 36Z"/>
      <path stroke-width="1.9" stroke-dasharray="1.5 4" d="M9 32Q15 21 24 25T39 15"/>
      <path stroke-width="2.2" d="M36 11.5l4 4M40 11.5l-4 4"/>`,
    book: `<rect x="9" y="5" width="30" height="38" rx="5" fill="${C.butter}"/>
      <path d="M15.5 5V43"/>
      <rect x="20.5" y="12" width="13" height="8" rx="2" fill="${C.cream}" stroke-width="2"/>`,
    clipboard: `<rect x="8" y="8" width="32" height="36" rx="6" fill="${C.tea}"/>
      <rect x="12.5" y="13" width="23" height="27" rx="3" fill="${C.cream}" stroke-width="2"/>
      <rect x="17" y="4" width="14" height="7.5" rx="3" fill="${C.sky}"/>
      <path stroke-width="2" d="M17 22H31M17 28H31M17 34H25"/>`,
    scissors: `<path stroke-width="3" d="M18.5 31.5L36 6M29.5 31.5L12 6"/>
      <circle cx="14" cy="36.5" r="6" fill="${C.coral}"/><circle cx="34" cy="36.5" r="6" fill="${C.coral}"/>
      ${idot(24, 23.5, 1.8, C.cream)}<circle cx="24" cy="23.5" r="1.8" stroke-width="1.4"/>`,
    thumbup: THUMB,
    thumbdown: `<g transform="rotate(180 24 24)">${THUMB}</g>`,
    party: `<path fill="${C.butter}" d="M5 43L14.5 16.5L31.5 33.5Z"/>
      <path stroke-width="2" d="M11 30.5L17.5 37M13.2 24.2L23.8 34.8"/>
      ${ispark(36, 9, 5, C.pink)}<circle cx="25.5" cy="10" r="2.2" fill="${C.coral}" stroke-width="1.6"/><circle cx="40" cy="24" r="2.2" fill="${C.mint}" stroke-width="1.6"/>
      <path stroke-width="2" d="M19 4q3 2.5 0 5t0 5M33 20l6 -2.5M35 30l6 1.5"/>`,
    tag: `<path fill="${C.butter}" d="M6 10V21.5L26.5 42L42 26.5L21.5 6H10C7.8 6 6 7.8 6 10Z"/>
      <circle cx="14" cy="14" r="3" fill="${C.cream}" stroke-width="2"/>`,
    keyboard: `<rect x="4" y="13" width="40" height="23" rx="5" fill="${C.cream}"/>
      ${[11, 17, 23, 29, 35].map(x => idot(x, 19.5, 1.7)).join('')}${[14, 20, 26, 32].map(x => idot(x, 25, 1.7)).join('')}
      <path stroke-width="2.6" d="M16 30.5H32"/>`,
  });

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
    return `<span class="hic ${cls}" aria-hidden="true">${svg}</span>`;
  };
  /* 選項物件有 ic 就用手繪小圖，沒有（例如自己輸入的分類）就用原本的 emoji */
  const iconOf = o => (o && o.ic && ICON[o.ic] ? icon(o.ic) : (o && o.icon) || '');
  return { art, ART_NAMES: Object.keys(ART), icon, iconOf, ICON_NAMES: Object.keys(ICON) };
})();
