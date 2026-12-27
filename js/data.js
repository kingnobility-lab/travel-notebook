'use strict';
/* ============================================================
 * 靜態資料：洲別、國家、區域建議、地點類別、評論平台、行李範本
 * ============================================================ */

const CONTINENTS = [
  { id: 'asia', ic: 'pagoda', name: '亞洲', icon: '🌏' },
  { id: 'europe', ic: 'castle', name: '歐洲', icon: '🏰' },
  { id: 'namerica', ic: 'liberty', name: '北美洲', icon: '🗽' },
  { id: 'samerica', ic: 'alpaca', name: '南美洲', icon: '🌎' },
  { id: 'africa', ic: 'lion', name: '非洲', icon: '🦁' },
  { id: 'oceania', ic: 'island', name: '大洋洲', icon: '🏝️' },
  { id: 'other', ic: 'compass', name: '其他', icon: '🧭' },
];

// 代碼|中文|英文，以逗號分隔
const COUNTRY_RAW = {
  asia: 'TW|台灣|Taiwan,JP|日本|Japan,KR|韓國|South Korea,HK|香港|Hong Kong,MO|澳門|Macau,CN|中國|China,TH|泰國|Thailand,VN|越南|Vietnam,SG|新加坡|Singapore,MY|馬來西亞|Malaysia,ID|印尼|Indonesia,PH|菲律賓|Philippines,KH|柬埔寨|Cambodia,LA|寮國|Laos,MM|緬甸|Myanmar,BN|汶萊|Brunei,TL|東帝汶|Timor-Leste,IN|印度|India,NP|尼泊爾|Nepal,LK|斯里蘭卡|Sri Lanka,MV|馬爾地夫|Maldives,BT|不丹|Bhutan,BD|孟加拉|Bangladesh,PK|巴基斯坦|Pakistan,AF|阿富汗|Afghanistan,MN|蒙古|Mongolia,KP|北韓|North Korea,KZ|哈薩克|Kazakhstan,UZ|烏茲別克|Uzbekistan,KG|吉爾吉斯|Kyrgyzstan,TJ|塔吉克|Tajikistan,TM|土庫曼|Turkmenistan,AE|阿聯|United Arab Emirates,QA|卡達|Qatar,SA|沙烏地阿拉伯|Saudi Arabia,OM|阿曼|Oman,BH|巴林|Bahrain,KW|科威特|Kuwait,JO|約旦|Jordan,IL|以色列|Israel,PS|巴勒斯坦|Palestine,LB|黎巴嫩|Lebanon,SY|敘利亞|Syria,IQ|伊拉克|Iraq,IR|伊朗|Iran,YE|葉門|Yemen,TR|土耳其|Turkey,GE|喬治亞|Georgia,AM|亞美尼亞|Armenia,AZ|亞塞拜然|Azerbaijan',
  europe: 'GB|英國|United Kingdom,IE|愛爾蘭|Ireland,FR|法國|France,DE|德國|Germany,IT|義大利|Italy,ES|西班牙|Spain,PT|葡萄牙|Portugal,NL|荷蘭|Netherlands,BE|比利時|Belgium,LU|盧森堡|Luxembourg,CH|瑞士|Switzerland,AT|奧地利|Austria,CZ|捷克|Czechia,PL|波蘭|Poland,HU|匈牙利|Hungary,SK|斯洛伐克|Slovakia,SI|斯洛維尼亞|Slovenia,HR|克羅埃西亞|Croatia,BA|波士尼亞與赫塞哥維納|Bosnia and Herzegovina,RS|塞爾維亞|Serbia,ME|蒙特內哥羅|Montenegro,XK|科索沃|Kosovo,AL|阿爾巴尼亞|Albania,MK|北馬其頓|North Macedonia,GR|希臘|Greece,BG|保加利亞|Bulgaria,RO|羅馬尼亞|Romania,MD|摩爾多瓦|Moldova,UA|烏克蘭|Ukraine,BY|白俄羅斯|Belarus,RU|俄羅斯|Russia,LT|立陶宛|Lithuania,LV|拉脫維亞|Latvia,EE|愛沙尼亞|Estonia,FI|芬蘭|Finland,SE|瑞典|Sweden,NO|挪威|Norway,DK|丹麥|Denmark,IS|冰島|Iceland,MT|馬爾他|Malta,CY|賽普勒斯|Cyprus,MC|摩納哥|Monaco,VA|梵蒂岡|Vatican City,SM|聖馬利諾|San Marino,AD|安道爾|Andorra,LI|列支敦斯登|Liechtenstein',
  namerica: 'US|美國|United States,CA|加拿大|Canada,MX|墨西哥|Mexico,GL|格陵蘭|Greenland,CU|古巴|Cuba,JM|牙買加|Jamaica,BS|巴哈馬|Bahamas,DO|多明尼加|Dominican Republic,HT|海地|Haiti,PR|波多黎各|Puerto Rico,GT|瓜地馬拉|Guatemala,BZ|貝里斯|Belize,HN|宏都拉斯|Honduras,SV|薩爾瓦多|El Salvador,NI|尼加拉瓜|Nicaragua,CR|哥斯大黎加|Costa Rica,PA|巴拿馬|Panama,TT|千里達及托巴哥|Trinidad and Tobago,BB|巴貝多|Barbados,LC|聖露西亞|Saint Lucia,KN|聖克里斯多福及尼維斯|Saint Kitts and Nevis,VC|聖文森及格瑞那丁|Saint Vincent and the Grenadines',
  samerica: 'BR|巴西|Brazil,AR|阿根廷|Argentina,CL|智利|Chile,PE|秘魯|Peru,BO|玻利維亞|Bolivia,EC|厄瓜多|Ecuador,CO|哥倫比亞|Colombia,VE|委內瑞拉|Venezuela,UY|烏拉圭|Uruguay,PY|巴拉圭|Paraguay,GY|蓋亞那|Guyana,SR|蘇利南|Suriname',
  africa: 'EG|埃及|Egypt,MA|摩洛哥|Morocco,TN|突尼西亞|Tunisia,DZ|阿爾及利亞|Algeria,LY|利比亞|Libya,SD|蘇丹|Sudan,ZA|南非|South Africa,KE|肯亞|Kenya,TZ|坦尚尼亞|Tanzania,ET|衣索比亞|Ethiopia,NA|納米比亞|Namibia,BW|波札那|Botswana,ZW|辛巴威|Zimbabwe,ZM|尚比亞|Zambia,MZ|莫三比克|Mozambique,MW|馬拉威|Malawi,MG|馬達加斯加|Madagascar,MU|模里西斯|Mauritius,SC|塞席爾|Seychelles,RW|盧安達|Rwanda,UG|烏干達|Uganda,GH|迦納|Ghana,NG|奈及利亞|Nigeria,SN|塞內加爾|Senegal,CV|維德角|Cape Verde,CI|象牙海岸|Ivory Coast,CM|喀麥隆|Cameroon,SZ|史瓦帝尼|Eswatini,LS|賴索托|Lesotho',
  oceania: 'AU|澳洲|Australia,NZ|紐西蘭|New Zealand,FJ|斐濟|Fiji,PW|帛琉|Palau,GU|關島|Guam,MP|北馬里亞納群島（塞班）|Northern Mariana Islands,PF|法屬玻里尼西亞（大溪地）|French Polynesia,NC|新喀里多尼亞|New Caledonia,VU|萬那杜|Vanuatu,WS|薩摩亞|Samoa,TO|東加|Tonga,PG|巴布亞紐幾內亞|Papua New Guinea,SB|索羅門群島|Solomon Islands,MH|馬紹爾群島|Marshall Islands,FM|密克羅尼西亞|Micronesia,KI|吉里巴斯|Kiribati,TV|吐瓦魯|Tuvalu,NR|諾魯|Nauru',
};

const COUNTRIES = [];
for (const [continent, raw] of Object.entries(COUNTRY_RAW)) {
  for (const entry of raw.split(',')) {
    const [code, name, en] = entry.split('|');
    COUNTRIES.push({ code, name, en, continent });
  }
}
const COUNTRY_MAP = Object.fromEntries(COUNTRIES.map(c => [c.code, c]));

// 常見旅遊區域建議（輸入時下拉提示，也可以自由輸入）
const REGION_SUGGEST = {
  TW: '台北市,新北市,基隆市,桃園市,新竹市,新竹縣,苗栗縣,台中市,彰化縣,南投縣,雲林縣,嘉義市,嘉義縣,台南市,高雄市,屏東縣,宜蘭縣,花蓮縣,台東縣,澎湖縣,金門縣,連江縣（馬祖）,綠島,蘭嶼,小琉球',
  JP: '東京,大阪,京都,奈良,神戶,橫濱,鎌倉,箱根,富士山周邊,日光,輕井澤,名古屋,金澤,高山・白川鄉,廣島,宮島,岡山,北海道（札幌・小樽）,函館,富良野・美瑛,沖繩,福岡,熊本,大分（由布院・別府）,鹿兒島,四國,仙台,東北',
  KR: '首爾,釜山,濟州島,仁川,大邱,慶州,江原道（江陵・束草）,全州,水原,麗水',
  TH: '曼谷,清邁,清萊,普吉島,喀比,蘇美島,芭達雅,華欣,大城,拜縣',
  VN: '河內,胡志明市,峴港,會安,順化,芽莊,富國島,下龍灣,沙壩,大叻',
  CN: '北京,上海,廣州,深圳,成都,重慶,西安,杭州,蘇州,廈門,桂林,雲南（昆明・大理・麗江）,張家界,哈爾濱',
  HK: '香港島,九龍,新界,離島（大嶼山・南丫島）',
  MO: '澳門半島,氹仔,路環',
  SG: '濱海灣,聖淘沙,牛車水,小印度,烏節路,甘榜格南',
  MY: '吉隆坡,檳城,馬六甲,沙巴（亞庇）,蘭卡威,怡保,新山,金馬崙高原',
  ID: '峇里島,雅加達,日惹,龍目島,科莫多',
  PH: '馬尼拉,宿霧,長灘島,巴拉望,薄荷島',
  US: '紐約,洛杉磯,舊金山,拉斯維加斯,西雅圖,夏威夷,芝加哥,波士頓,華盛頓特區,奧蘭多,邁阿密,聖地牙哥,阿拉斯加,黃石公園,大峽谷',
  CA: '溫哥華,維多利亞,多倫多,蒙特婁,魁北克市,班夫,洛磯山脈,黃刀鎮',
  GB: '倫敦,愛丁堡,曼徹斯特,利物浦,牛津,劍橋,巴斯,約克,湖區,高地',
  FR: '巴黎,尼斯,里昂,馬賽,普羅旺斯,波爾多,史特拉斯堡,科爾馬,聖米歇爾山',
  IT: '羅馬,米蘭,威尼斯,佛羅倫斯,拿坡里,五漁村,阿瑪菲海岸,西西里島,托斯卡尼,多洛米蒂',
  ES: '巴塞隆納,馬德里,塞維亞,格拉納達,瓦倫西亞,哥多華,馬約卡島',
  PT: '里斯本,波多,辛特拉,阿爾加維',
  DE: '柏林,慕尼黑,法蘭克福,漢堡,科隆,海德堡,羅曼蒂克大道,新天鵝堡',
  CH: '蘇黎世,琉森,因特拉肯,少女峰,策馬特,日內瓦,伯恩',
  AT: '維也納,薩爾斯堡,哈修塔特,因斯布魯克',
  CZ: '布拉格,庫倫洛夫,卡羅維瓦利',
  GR: '雅典,聖托里尼,米克諾斯,克里特島',
  TR: '伊斯坦堡,卡帕多奇亞,棉堡,安塔利亞,以弗所',
  AE: '杜拜,阿布達比',
  AU: '雪梨,墨爾本,布里斯本,黃金海岸,凱恩斯,伯斯,塔斯馬尼亞,烏魯魯,阿得雷德',
  NZ: '奧克蘭,皇后鎮,基督城,威靈頓,羅托魯瓦,蒂卡波,但尼丁',
  IS: '雷克雅維克,金圈,南岸,冰河湖',
};

const CATEGORIES = [
  { id: 'attraction', ic: 'attraction', name: '景點', icon: '🏛️' },
  { id: 'food', ic: 'food', name: '美食', icon: '🍜' },
  { id: 'cafe', ic: 'cafe', name: '飲料甜點', icon: '🧋' },
  { id: 'lodging', ic: 'lodging', name: '住宿', icon: '🏨' },
  { id: 'shopping', ic: 'shopping', name: '購物', icon: '🛍️' },
  { id: 'nature', ic: 'nature', name: '自然景觀', icon: '🏞️' },
  { id: 'activity', ic: 'activity', name: '體驗活動', icon: '🎢' },
  { id: 'nightlife', ic: 'nightlife', name: '酒吧夜生活', icon: '🍸' },
  { id: 'other', ic: 'other', name: '其他', icon: '📍' },
];
const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

// 關鍵字建議：評價視窗、地點表單裡可以直接點的（自己用過的會排前面）
const TAG_IDEAS = {
  attraction: ['拍照', '親子', '夜景', '免費', '雨天也行', '好停車'],
  food: ['早餐', '宵夜', '平價', '排隊名店', '聚餐', '好停車'],
  cafe: ['甜點好吃', '安靜', '有插座', '外帶', '平價', '好停車'],
  lodging: ['近車站', '含早餐', '親子', '安靜', '好停車', '想再住'],
  shopping: ['伴手禮', '平價', '好逛', '親子', '雨天也行', '好停車'],
  nature: ['步道', '看海', '日出夕陽', '親子', '拍照', '好停車'],
  activity: ['親子', '刺激', '要預約', '雨天也行', '約會', '拍照'],
  nightlife: ['氣氛好', '調酒', '現場音樂', '聚會', '夜景', '平價'],
  other: ['親子', '平價', '拍照', '要預約', '好停車', '想再去'],
};

// 可手動記錄評分的平台（max = 滿分）
const PLATFORMS = [
  { id: 'google', name: 'Google', max: 5, color: '#4285F4' },
  { id: 'tripadvisor', name: 'Tripadvisor', max: 5, color: '#00AA6C' },
  { id: 'booking', name: 'Booking.com', max: 10, color: '#003580' },
  { id: 'agoda', name: 'Agoda', max: 10, color: '#5542F6' },
  { id: 'airbnb', name: 'Airbnb', max: 5, color: '#FF385C' },
  { id: 'hotels', name: 'Hotels.com', max: 10, color: '#D32F2F' },
  { id: 'expedia', name: 'Expedia', max: 10, color: '#1E3A8A' },
  { id: 'trip', name: 'Trip.com', max: 5, color: '#287DFA' },
  { id: 'tabelog', name: '食べログ', max: 5, color: '#D98E04' },
  { id: 'dianping', name: '大眾點評', max: 5, color: '#FF6633' },
  { id: 'naver', name: 'Naver', max: 5, color: '#03A94D' },
  { id: 'kakao', name: 'Kakao Map', max: 5, color: '#B8860B' },
  { id: 'yelp', name: 'Yelp', max: 5, color: '#D32323' },
  { id: 'klook', name: 'Klook', max: 5, color: '#FF5B00' },
  { id: 'kkday', name: 'KKday', max: 5, color: '#1BA9B5' },
  { id: 'other', name: '其他', max: 5, color: '#64748B' },
];
const PLATFORM_MAP = Object.fromEntries(PLATFORMS.map(p => [p.id, p]));

/* ------------------------------------------------------------
 * 行李清單預設範本
 * 項目可寫成字串，或 { t: 文字, q: 數量, d: true(依天數計算數量) }
 * ------------------------------------------------------------ */
const DEFAULT_TEMPLATES_RAW = [
  {
    id: 'tpl-docs', name: '證件與金錢', icon: '🛂', categories: [
      { name: '證件文件', items: ['護照（效期 6 個月以上）', '簽證／電子入境許可', '身分證', '機票／電子登機證', '住宿訂房確認', '旅遊保險資料', '國際駕照＋台灣駕照', '證件影本＋大頭照'] },
      { name: '金錢支付', items: ['外幣現金', '信用卡（建議帶 2 張）', '金融卡（已開通跨國提款）', '交通卡／IC 卡', '零錢包'] },
    ],
  },
  {
    id: 'tpl-clothes', name: '衣物', icon: '👕', categories: [
      { name: '衣物', items: [{ t: '上衣', d: true }, { t: '褲子／裙子', q: 2 }, { t: '內衣褲', d: true }, { t: '襪子', d: true }, '睡衣', '外套', '好走的鞋', '拖鞋', '帽子', '太陽眼鏡'] },
    ],
  },
  {
    id: 'tpl-toiletries', name: '盥洗保養', icon: '🧴', categories: [
      { name: '盥洗保養', items: ['牙刷牙膏', '洗面乳', '洗髮精／沐浴乳（旅行瓶）', '保養品', '防曬乳', '化妝品／卸妝', '隱形眼鏡＋藥水', '梳子', '刮鬍刀', '生理用品', '面紙／濕紙巾'] },
    ],
  },
  {
    id: 'tpl-electronics', name: '電子產品', icon: '🔌', categories: [
      { name: '電子產品', items: ['手機', '充電線', '充電頭', '行動電源（須隨身帶上飛機）', '萬用轉接頭', '網卡／eSIM', '耳機', '相機＋記憶卡＋電池', '筆電／平板', '延長線'] },
    ],
  },
  {
    id: 'tpl-meds', name: '藥品保健', icon: '💊', categories: [
      { name: '藥品保健', items: ['個人常備藥', '感冒藥', '止痛／退燒藥', '腸胃藥', '暈車藥', 'OK 繃', '防蚊液', '口罩', '乾洗手'] },
    ],
  },
  {
    id: 'tpl-todo', name: '出發前待辦', icon: '✅', categories: [
      { name: '出發前待辦', items: ['確認護照效期', '換外幣', '購買網卡／eSIM', '投保旅平險／不便險', '線上報到＋選位', '下載離線地圖', '填寫入境資料（如 Visit Japan Web）', '確認行李重量限制', '關水電瓦斯、倒垃圾', '寵物／植物託人照顧'] },
    ],
  },
  {
    id: 'tpl-carryon', name: '隨身登機包', icon: '🎒', categories: [
      { name: '隨身登機包', items: ['護照＋機票', '錢包', '手機＋行動電源', '耳機', '頸枕／眼罩', '薄外套', '筆（填入境卡）', '100ml 液體夾鏈袋', '空水壺'] },
    ],
  },
  {
    id: 'tpl-beach', name: '海島度假', icon: '🏖️', categories: [
      { name: '海島度假', items: [{ t: '泳衣', q: 2 }, '高係數防曬乳', '蘆薈凝膠', '浮潛面鏡', '防水手機袋', '海灘巾', '夾腳拖', '草帽', '薄外套（防冷氣）'] },
    ],
  },
  {
    id: 'tpl-cold', name: '寒冷／滑雪', icon: '⛷️', categories: [
      { name: '保暖裝備', items: [{ t: '發熱衣', q: 3 }, '羽絨外套', '毛帽', '手套', '圍巾', { t: '暖暖包', q: 10 }, '防滑鞋／雪靴', '護唇膏', '乳液', '滑雪鏡'] },
    ],
  },
  {
    id: 'tpl-business', name: '商務出差', icon: '💼', categories: [
      { name: '商務出差', items: ['名片', '正式服裝', '筆電＋充電器', '簡報檔案備份', '簡報筆', '筆記本＋筆', '收據收納袋'] },
    ],
  },
  {
    id: 'tpl-camping', name: '登山露營', icon: '⛺', categories: [
      { name: '登山露營', items: ['登山背包', '帳篷', '睡袋', '頭燈＋備用電池', '雨衣', '登山杖', '水壺', '行動糧', '急救包', '打火機', '垃圾袋'] },
    ],
  },
  {
    id: 'tpl-kids', name: '親子出遊', icon: '👶', categories: [
      { name: '親子用品', items: ['尿布', '濕紙巾', '奶瓶＋奶粉', '副食品／零食', '推車／背巾', { t: '兒童換洗衣物', d: true }, '玩具／繪本', '兒童藥品', '兒童防曬'] },
    ],
  },
];

// 手搖評價：店家建議（輸入時可直接選）、點法選項
const DRINK_SHOPS = [
  '50嵐', '清心福全', '可不可熟成紅茶', '迷客夏', '麻古茶坊', '五桐號', '得正', '大苑子', 'CoCo都可', '茶湯會',
  '鮮茶道', '一沐日', '龜記茗品', '八曜和茶', '萬波島嶼紅茶', '珍煮丹', '老虎堂', '春水堂', '天仁茗茶', '日出茶太',
  '茶的魔手', '樺達奶茶', '烏弄', '先喝道', 'UG樂己', '花好月圓', '再睡5分鐘', '丸作食茶', '康青龍', '鶴茶樓',
  '水巷茶弄', '圓石禪飲', '吳家紅茶冰', '布萊恩紅茶', '上宇林', '大茗本位製茶堂', '茶聚', 'Mr.Wish',
];
const DRINK_SUGAR = ['無糖', '一分糖', '二分糖', '微糖', '半糖', '少糖', '全糖', '固定甜度'];
const DRINK_ICE = ['正常冰', '少冰', '微冰', '去冰', '完全去冰', '溫', '熱'];
const DRINK_SIZES = ['小杯', '中杯', '大杯', '瓶裝'];
const DRINK_TOPPINGS = ['珍珠', '波霸', '椰果', '仙草', '布丁', '粉條', '粉粿', '寒天', '蒟蒻', '紅豆', '燕麥', '茶凍', '奶蓋'];

// 新增清單時預設勾選的範本
const DEFAULT_TEMPLATE_PICK = ['tpl-docs', 'tpl-clothes', 'tpl-toiletries', 'tpl-electronics', 'tpl-meds', 'tpl-todo'];
