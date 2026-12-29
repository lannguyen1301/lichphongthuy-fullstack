import { normalizeElementThemeKey } from "@/hooks/useTheme.js";
import { LunarEngine } from "@/services/enginesClient.js";

export const FALLBACK_PIN_ICON = "/assets/icons/weather/location-pin.svg";
export const WORLD_MAP_URL = "/assets/images/maps/world.svg";
export const WORLD_MAP_WIDTH = 2000;
export const WORLD_MAP_HEIGHT = 857;

export const DEFAULT_CITY_QUOTE =
  "Thuận thiên hành sự, chọn đúng thời cơ. Mọi việc khởi đầu vào giờ lành đều hanh thông.";

export const SOLAR_ARC = {
  cx: 520,
  cy: 296,
  rx: 430,
  ry: 258,
};

export const ROBINSON_TABLE = [
  [1.0, 0.0],
  [0.9986, 0.062],
  [0.9954, 0.124],
  [0.99, 0.186],
  [0.9822, 0.248],
  [0.973, 0.31],
  [0.96, 0.372],
  [0.9427, 0.434],
  [0.9216, 0.4958],
  [0.8962, 0.5571],
  [0.8679, 0.6176],
  [0.835, 0.6769],
  [0.7986, 0.7346],
  [0.7597, 0.7903],
  [0.7186, 0.8435],
  [0.6732, 0.8936],
  [0.6213, 0.9394],
  [0.5722, 0.9761],
  [0.5322, 1.0],
];

export const CITY_COUNTRY_ALIASES = {
  hcm: ["VN", "Vietnam", "Viet Nam"],
  hn: ["VN", "Vietnam", "Viet Nam"],
  han: ["VN", "Vietnam", "Viet Nam"],
  dn: ["VN", "Vietnam", "Viet Nam"],
  dad: ["VN", "Vietnam", "Viet Nam"],
  tyo: ["JP", "Japan"],
  osa: ["JP", "Japan"],
  sel: ["KR", "South Korea", "Republic of Korea"],
  sin: ["SG", "Singapore"],
  bkk: ["TH", "Thailand"],
  mnl: ["PH", "Philippines"],
  sha: ["CN", "China"],
  bjs: ["CN", "China"],
  pek: ["CN", "China"],
  tpe: ["TW", "Taiwan"],
  hkg: ["HK", "Hong Kong", "CN", "China"],
  bom: ["IN", "India"],
  del: ["IN", "India"],
  dxb: ["AE", "United Arab Emirates"],
  ist: ["TR", "Turkey", "Türkiye"],
  lon: ["GB", "UK", "United Kingdom"],
  par: ["FR", "France"],
  ber: ["DE", "Germany"],
  muc: ["DE", "Germany"],
  nyc: ["US", "United States", "United States of America"],
  cal: ["US", "United States", "United States of America"],
  lax: ["US", "United States", "United States of America"],
  sfo: ["US", "United States", "United States of America"],
  can: ["CA", "Canada"],
  tor: ["CA", "Canada"],
  bue: ["AR", "Argentina"],
  syd: ["AU", "Australia"],
  mel: ["AU", "Australia"],
  kul: ["MY", "Malaysia"],
  jkt: ["ID", "Indonesia"],
  mow: ["RU", "Russia", "Russian Federation"],
};

export const COUNTRY_VN_ALIASES = {
  "việt nam": ["VN", "Vietnam", "Viet Nam"],
  "nhật bản": ["JP", "Japan"],
  "hàn quốc": ["KR", "South Korea", "Republic of Korea"],
  singapore: ["SG", "Singapore"],
  "thái lan": ["TH", "Thailand"],
  philippines: ["PH", "Philippines"],
  "trung quốc": ["CN", "China"],
  "đài loan": ["TW", "Taiwan"],
  "hồng kông": ["HK", "Hong Kong", "CN", "China"],
  "ấn độ": ["IN", "India"],
  "các tiểu vương quốc ả rập thống nhất": ["AE", "United Arab Emirates"],
  uae: ["AE", "United Arab Emirates"],
  "thổ nhĩ kỳ": ["TR", "Turkey", "Türkiye"],
  "vương quốc anh": ["GB", "UK", "United Kingdom"],
  anh: ["GB", "UK", "United Kingdom"],
  pháp: ["FR", "France"],
  đức: ["DE", "Germany"],
  "hoa kỳ": ["US", "United States", "United States of America"],
  mỹ: ["US", "United States", "United States of America"],
  canada: ["CA", "Canada"],
  argentina: ["AR", "Argentina"],
  brazil: ["BR", "Brazil"],
  úc: ["AU", "Australia"],
  australia: ["AU", "Australia"],
  nga: ["RU", "Russia", "Russian Federation"],
  indonesia: ["ID", "Indonesia"],
  malaysia: ["MY", "Malaysia"],
  "new zealand": ["NZ", "New Zealand"],
  "thụy sĩ": ["CH", "Switzerland"],
  "hà lan": ["NL", "Netherlands"],
  ý: ["IT", "Italy"],
  "tây ban nha": ["ES", "Spain"],
};

export const DEFAULT_CITIES_FALLBACK = [
  {
    id: "hcm",
    name: "TP. Hồ Chí Minh",
    country: "Việt Nam",
    region: "Việt Nam",
    tz: "Asia/Ho_Chi_Minh",
    lat: 10.7769,
    lon: 106.7009,
    featured: true,
    map_query: "District 1, Ho Chi Minh City, Vietnam",
    quote: DEFAULT_CITY_QUOTE,
  },
  {
    id: "tyo",
    name: "Tokyo",
    country: "Nhật Bản",
    region: "Châu Á",
    tz: "Asia/Tokyo",
    lat: 35.6762,
    lon: 139.6503,
    featured: true,
    map_query: "Tokyo Tower, Tokyo, Japan",
    quote: "Kỷ luật và tĩnh tâm trong từng canh giờ tạo nên nền tảng bền vững cho mọi đại sự.",
  },
  {
    id: "sel",
    name: "Seoul",
    country: "Hàn Quốc",
    region: "Châu Á",
    tz: "Asia/Seoul",
    lat: 37.5665,
    lon: 126.978,
    featured: true,
    map_query: "N Seoul Tower, Seoul, South Korea",
    quote: "Nhịp sống năng động hòa cùng nét cổ kính Á Đông, hợp để khởi tạo ý tưởng sáng tạo.",
  },
  {
    id: "lon",
    name: "London",
    country: "Vương quốc Anh",
    region: "Châu Âu",
    tz: "Europe/London",
    lat: 51.5074,
    lon: -0.1278,
    featured: true,
    map_query: "Big Ben, London, UK",
    quote: "Kinh tuyến gốc Greenwich chia nhịp thời gian toàn cầu, giữ sự chuẩn mực trong từng quyết định.",
  },
  {
    id: "par",
    name: "Paris",
    country: "Pháp",
    region: "Châu Âu",
    tz: "Europe/Paris",
    lat: 48.8566,
    lon: 2.3522,
    featured: true,
    map_query: "Eiffel Tower, Paris, France",
    quote: "Kinh đô Ánh Sáng hài hòa nghệ thuật và tri thức, hợp nuôi dưỡng cảm hứng và giao tiếp.",
  },
  {
    id: "nyc",
    name: "New York",
    country: "Hoa Kỳ",
    region: "Châu Mỹ",
    tz: "America/New_York",
    lat: 40.7128,
    lon: -74.006,
    featured: true,
    map_query: "Manhattan, New York, USA",
    quote: "Thành phố không ngủ ở bờ Đông, chủ động nắm bắt thời điểm vàng để bứt phá.",
  },
];

export const BRANCH_KEYS = [
  "ty",
  "suu",
  "dan",
  "mao",
  "thin",
  "ty_snake",
  "ngo",
  "mui",
  "than",
  "dau",
  "tuat",
  "hoi",
];

export const CHI_NAMES = [
  "Tý",
  "Sửu",
  "Dần",
  "Mão",
  "Thìn",
  "Tỵ",
  "Ngọ",
  "Mùi",
  "Thân",
  "Dậu",
  "Tuất",
  "Hợi",
];

export const ANIMAL_VN_NAMES = [
  "Con Chuột",
  "Con Trâu",
  "Con Hổ",
  "Con Mèo",
  "Con Rồng",
  "Con Rắn",
  "Con Ngựa",
  "Con Dê",
  "Con Khỉ",
  "Con Gà",
  "Con Chó",
  "Con Hợi",
];

const WEEKDAY_VN = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

export const ELEMENT_VN = {
  metal: "Kim",
  wood: "Mộc",
  water: "Thủy",
  fire: "Hỏa",
  earth: "Thổ",
};

const ELEMENT_GENERATES = {
  wood: "fire",
  fire: "earth",
  earth: "metal",
  metal: "water",
  water: "wood",
};

const ELEMENT_CONQUERS = {
  wood: "earth",
  earth: "water",
  water: "fire",
  fire: "metal",
  metal: "wood",
};

const ELEMENT_HARMONY_GENERAL = {
  metal: { good: "Thủy, Kim", bad: "Mộc" },
  wood: { good: "Hỏa, Mộc", bad: "Thổ" },
  water: { good: "Mộc, Thủy", bad: "Hỏa" },
  fire: { good: "Thổ, Hỏa", bad: "Kim" },
  earth: { good: "Kim, Thổ", bad: "Thủy" },
};

const LUC_HOP_MAP = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

const HOUR_BRANCH_META = [
  { bagua: "Quẻ Khảm • Chính Bắc", goodAges: "Thìn, Thân, Sửu", clashAge: "Ngọ" },
  { bagua: "Quẻ Cấn • Đông Bắc", goodAges: "Tỵ, Dậu, Tý", clashAge: "Mùi" },
  { bagua: "Quẻ Cấn • Đông Bắc", goodAges: "Ngọ, Tuất, Hợi", clashAge: "Thân" },
  { bagua: "Quẻ Chấn • Chính Đông", goodAges: "Mùi, Hợi, Tuất", clashAge: "Dậu" },
  { bagua: "Quẻ Tốn • Đông Nam", goodAges: "Tý, Thân, Dậu", clashAge: "Tuất" },
  { bagua: "Quẻ Tốn • Đông Nam", goodAges: "Sửu, Dậu, Thân", clashAge: "Hợi" },
  { bagua: "Quẻ Ly • Chính Nam", goodAges: "Dần, Tuất, Mùi", clashAge: "Tý" },
  { bagua: "Quẻ Khôn • Tây Nam", goodAges: "Mão, Hợi, Ngọ", clashAge: "Sửu" },
  { bagua: "Quẻ Khôn • Tây Nam", goodAges: "Tý, Thìn, Tỵ", clashAge: "Dần" },
  { bagua: "Quẻ Đoài • Chính Tây", goodAges: "Sửu, Tỵ, Thìn", clashAge: "Mão" },
  { bagua: "Quẻ Càn • Tây Bắc", goodAges: "Dần, Ngọ, Mão", clashAge: "Thìn" },
  { bagua: "Quẻ Càn • Tây Bắc", goodAges: "Mão, Mùi, Dần", clashAge: "Tỵ" },
];

const LUC_DIEU_ACTIONS = {
  "Đại An": {
    doGood: "Xuất hành, ký kết hợp đồng, khai trương, cầu bình an",
    doBad: "Gặp gỡ thân tình, sắp xếp kế hoạch, cầu an nội bộ",
    dont: "Hành sự vội vàng thiếu kiểm tra giấy tờ",
  },
  "Tốc Hỷ": {
    doGood: "Gặp đối tác, thương thảo, mở hàng, gửi lời mời hợp tác",
    doBad: "Trò chuyện kết nối, chốt việc nhỏ nhanh gọn",
    dont: "Trì hoãn quyết định hoặc bỏ lỡ tin vui đang tới",
  },
  "Tiểu Cát": {
    doGood: "Giao dịch tài chính, cầu tài, gặp quý nhân, làm việc nhóm",
    doBad: "Chăm sóc khách hàng, duy trì công việc thường nhật",
    dont: "Đầu tư mạo hiểm vượt quá kế hoạch ban đầu",
  },
  "Lưu Niên": {
    doGood: "Rà soát hồ sơ, hoàn thiện việc tồn đọng, nghiên cứu",
    doBad: "Sắp xếp sổ sách, chuẩn bị tài liệu, tự học",
    dont: "Thúc ép tiến độ lớn, kiện tụng hay tranh cãi khẩu thiệt",
  },
  "Xích Khẩu": {
    doGood: "Làm việc độc lập, xử lý kỹ thuật, giữ hòa khí giao tiếp",
    doBad: "Kiểm tra lại điều khoản hợp đồng, giữ lời ăn tiếng nói",
    dont: "Tranh luận gay gắt, ký cam kết nhạy cảm, vay mượn lớn",
  },
  "Không Vong": {
    doGood: "Nghỉ ngơi, lập kế hoạch nội bộ, thiền định, việc thiện",
    doBad: "Tĩnh dưỡng, rà soát rủi ro, chuẩn bị cho canh giờ sau",
    dont: "Khai trương, khởi công lớn, xuất tiền đầu tư mạo hiểm",
  },
};

export function pad(n) {
  return String(n ?? 0).padStart(2, "0");
}

export function normalizeSearch(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function getSeasonByLunarMonth(m) {
  if (m >= 1 && m <= 3) return "Mùa Xuân";
  if (m >= 4 && m <= 6) return "Mùa Hạ";
  if (m >= 7 && m <= 9) return "Mùa Thu";
  return "Mùa Đông";
}

/**
 * Định dạng ngày Dương lịch tiếng Việt hoàn toàn tất định (không phụ thuộc ICU locale giữa Node và trình duyệt).
 */
export function formatVietnameseSolarDate(year, month, day) {
  const utcWeekday = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).getUTCDay();
  const weekdayLabel = WEEKDAY_VN[utcWeekday] || "Thứ Năm";
  return `${weekdayLabel}, ${pad(day)}/${pad(month)}/${year}`;
}

export function buildGoogleMapsUrl(city) {
  const q = encodeURIComponent(city?.map_query || `${city?.name || "TP. Hồ Chí Minh"}, ${city?.country || "Việt Nam"}`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function formatCoordLabel(lat, lon, cityName) {
  const latVal = Number(lat) || 0;
  const lonVal = Number(lon) || 0;
  const latStr = `${Math.abs(latVal).toFixed(2)}°${latVal >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lonVal).toFixed(2)}°${lonVal >= 0 ? "E" : "W"}`;
  return `${latStr}, ${lonStr} • ${cityName}`;
}

export function getZonedDateParts(timeZone, date = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));
    return {
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour: Number(parts.hour) % 24,
      minute: Number(parts.minute) % 60,
      second: Number(parts.second) % 60,
    };
  } catch (_err) {
    const vnMs = date.getTime() + 7 * 3600 * 1000;
    const vn = new Date(vnMs);
    return {
      year: vn.getUTCFullYear(),
      month: vn.getUTCMonth() + 1,
      day: vn.getUTCDate(),
      hour: vn.getUTCHours(),
      minute: vn.getUTCMinutes(),
      second: vn.getUTCSeconds(),
    };
  }
}

export function getTimezoneOffsetMinutes(timeZone, date = new Date()) {
  try {
    const p = getZonedDateParts(timeZone, date);
    const asUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const realUtcMs = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    );
    return Math.round((asUtcMs - realUtcMs) / 60000);
  } catch (_err) {
    return 420;
  }
}

export function formatUtcOffset(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m ? `UTC${sign}${h}:${pad(m)}` : `UTC${sign}${h}`;
}

export function formatHourDiffFromBase(targetOffsetMin, baseOffsetMin = 420) {
  const diffMin = targetOffsetMin - baseOffsetMin;
  if (diffMin === 0) return "";
  const sign = diffMin > 0 ? "+" : "-";
  const abs = Math.abs(diffMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m ? `${sign}${h}h${pad(m)}` : `${sign}${h}h`;
}

export function getPeriodMeta(hour24) {
  if (hour24 >= 5 && hour24 < 11) return { label: "Sáng", isDay: true };
  if (hour24 >= 11 && hour24 < 14) return { label: "Trưa", isDay: true };
  if (hour24 >= 14 && hour24 < 18) return { label: "Chiều", isDay: true };
  if (hour24 >= 18 && hour24 < 22) return { label: "Tối", isDay: false };
  return { label: "Đêm", isDay: false };
}

export function projectLatLonToWorldSvg(lat, lon) {
  const absLat = Math.min(90, Math.abs(Number(lat) || 0));
  const idx = Math.min(17, Math.floor(absLat / 5));
  const frac = (absLat - idx * 5) / 5;

  const [x1, y1] = ROBINSON_TABLE[idx];
  const [x2, y2] = ROBINSON_TABLE[idx + 1];

  const rx = x1 + (x2 - x1) * frac;
  const ry = (y1 + (y2 - y1) * frac) * (Number(lat) >= 0 ? 1 : -1);

  return {
    x: 989.15 + 5.6266 * rx * (Number(lon) || 0),
    y: 505.2 - 513.68 * ry,
  };
}

export function collectCountryAliases(city) {
  if (!city) return [];
  const cityKey = String(city.id || city.code || "")
    .trim()
    .toLowerCase();
  const countryVnKey = String(city.country || "")
    .trim()
    .toLowerCase();

  const rawList = [
    ...(CITY_COUNTRY_ALIASES[cityKey] || []),
    ...(COUNTRY_VN_ALIASES[countryVnKey] || []),
    city.country_en,
    city.country_code,
  ];

  return Array.from(new Set(rawList.filter(Boolean).map((s) => String(s).trim().toLowerCase())));
}

export function parseTimeToMinutes(timeStr, fallbackMinutes) {
  if (!timeStr || typeof timeStr !== "string") return fallbackMinutes;
  const match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallbackMinutes;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function computeSolarArcGeometry(sunriseStr, sunsetStr, hour, minute) {
  const safeRise = sunriseStr || "06:00";
  const safeSet = sunsetStr || "18:00";
  const sunriseMin = parseTimeToMinutes(safeRise, 360);
  const sunsetMin = parseTimeToMinutes(safeSet, 1080);
  const nowMin = (Number(hour) || 0) * 60 + (Number(minute) || 0);

  const isDay = nowMin >= sunriseMin && nowMin <= sunsetMin;
  let progress = 0;

  if (isDay) {
    const dayLength = Math.max(1, sunsetMin - sunriseMin);
    progress = (nowMin - sunriseMin) / dayLength;
  } else {
    const nightLength = Math.max(1, 1440 - sunsetMin + sunriseMin);
    const elapsedNight = nowMin > sunsetMin ? nowMin - sunsetMin : 1440 - sunsetMin + nowMin;
    progress = elapsedNight / nightLength;
  }

  const t = Math.min(1, Math.max(0, progress));
  const angle = Math.PI * (1 - t);
  const x = SOLAR_ARC.cx + SOLAR_ARC.rx * Math.cos(angle);
  const y = SOLAR_ARC.cy - SOLAR_ARC.ry * Math.sin(angle);

  const startX = SOLAR_ARC.cx - SOLAR_ARC.rx;
  const startY = SOLAR_ARC.cy;
  const progressD =
    t <= 0.005
      ? ""
      : `M ${startX} ${startY} A ${SOLAR_ARC.rx} ${SOLAR_ARC.ry} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;

  return {
    isDay,
    startLabel: isDay ? safeRise : safeSet,
    endLabel: isDay ? safeSet : safeRise,
    orbTransform: `translate(${x.toFixed(1)}, ${y.toFixed(1)})`,
    progressD,
  };
}

export function computeNextBranchCountdown(parts, dayInfo) {
  if (!dayInfo?.hours12) return "Còn --p --s sang giờ kế tiếp";

  const isFirstHour = parts.hour % 2 === 1;
  const totalRemainingSec = (isFirstHour ? 7200 : 3600) - (parts.minute * 60 + parts.second);
  const safeSec = Math.max(1, totalRemainingSec);

  const remH = Math.floor(safeSec / 3600);
  const remM = Math.floor((safeSec % 3600) / 60);
  const remS = safeSec % 60;

  const curIdx = dayInfo.currentBranchIdx;
  let nextHourObj;
  if (curIdx === 11) {
    const tomorrowUtc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
    const tInfo = LunarEngine.getFullDayInfo(
      tomorrowUtc.getUTCDate(),
      tomorrowUtc.getUTCMonth() + 1,
      tomorrowUtc.getUTCFullYear(),
      0
    );
    nextHourObj = tInfo?.hours12?.[0];
  } else {
    nextHourObj = dayInfo.hours12[curIdx + 1];
  }

  const timePart = remH > 0 ? `${remH}g ${pad(remM)}p ${pad(remS)}s` : `${pad(remM)}p ${pad(remS)}s`;
  const nextFortune = nextHourObj?.isGood ? "Hoàng Đạo" : "Hắc Đạo";
  return `Còn ${timePart} → Giờ ${nextHourObj?.canchi || ""} (${nextFortune})`;
}

/**
 * Rút thông tin tuổi & mệnh cá nhân từ Redux Auth `user` (chỉ cá nhân hóa khi thành viên đã có ngày sinh hợp lệ).
 */
export function resolveAuthUserProfileMeta(user, isAuthenticated) {
  if (!isAuthenticated || !user || typeof user !== "object") return null;

  const rawBirth = String(user.birthDate || user.birthdate || "")
    .trim()
    .slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawBirth)) {
    return null;
  }

  const [by, bm, bd] = rawBirth.split("-").map(Number);
  if (!by || !bm || !bd) return null;

  let chiIdx = -1;
  let yearCanChi = "";
  let birthElementKey = "";

  try {
    const birthInfo = LunarEngine.getFullDayInfo(bd, bm, by, 9);
    chiIdx = Number.isInteger(birthInfo?.yearChiIdx)
      ? birthInfo.yearChiIdx
      : (((by + 8) % 12) + 12) % 12;
    yearCanChi = birthInfo?.yearCanChi || `Tuổi ${CHI_NAMES[chiIdx]}`;
    birthElementKey = birthInfo?.elementInfo?.key || "";
  } catch (_err) {
    chiIdx = (((by + 8) % 12) + 12) % 12;
    yearCanChi = `Tuổi ${CHI_NAMES[chiIdx]}`;
  }

  const explicitElement = normalizeElementThemeKey(user.element || user.destinyElement);
  const fallbackThemeElement = normalizeElementThemeKey(user.themeElement);
  const elementKey =
    (ELEMENT_VN[birthElementKey] && birthElementKey) ||
    (ELEMENT_VN[explicitElement] && explicitElement) ||
    (ELEMENT_VN[fallbackThemeElement] && fallbackThemeElement) ||
    "fire";

  const displayName =
    String(user.fullName || user.name || user.email?.split("@")[0] || "Bạn").trim() || "Bạn";
  const shortName = displayName.split(/\s+/).slice(-2).join(" ");

  return {
    fullName: displayName,
    shortName,
    elementKey,
    elementName: ELEMENT_VN[elementKey],
    chiIdx,
    chiName: chiIdx >= 0 ? CHI_NAMES[chiIdx] : "",
    yearCanChi,
  };
}

export function buildHourGuidance(hourObj, dayInfo, userProfile) {
  if (!hourObj) {
    return {
      isPersonalized: false,
      verdictType: "neutral",
      verdictLabel: "Tổng quan canh giờ",
      summaryLine: "",
      doText: "",
      dontText: "",
      directionLine: "",
      directionShort: "",
    };
  }

  const branchMeta = HOUR_BRANCH_META[hourObj.index] || HOUR_BRANCH_META[0];
  const ldActions = LUC_DIEU_ACTIONS[hourObj.lucDieuName] || LUC_DIEU_ACTIONS["Đại An"];
  const harmonyGen = ELEMENT_HARMONY_GENERAL[hourObj.elementKey] || ELEMENT_HARMONY_GENERAL.earth;
  const dirTai = dayInfo?.directions?.tai || "Đông Nam";
  const dirHy = dayInfo?.directions?.hy || "Tây Bắc";
  const directionLine = `${branchMeta.bagua} • Tài Thần: ${dirTai}, Hỷ Thần: ${dirHy}`;

  const baseDo = hourObj.isGood ? ldActions.doGood : ldActions.doBad;
  const baseDont = ldActions.dont;

  if (!userProfile) {
    const verdictType = hourObj.isGood && hourObj.lucDieuGood ? "good" : hourObj.isGood ? "neutral" : "bad";
    const verdictLabel = hourObj.isGood
      ? hourObj.lucDieuGood
        ? "Giờ Hoàng Đạo • Đại Cát"
        : "Giờ Hoàng Đạo • Cát vừa"
      : "Giờ Hắc Đạo • Thận trọng";

    return {
      isPersonalized: false,
      verdictType,
      verdictLabel,
      summaryLine: `Hợp mệnh ${harmonyGen.good} (lưu ý mệnh ${harmonyGen.bad}) • Hợp tuổi ${branchMeta.goodAges}, xung tuổi ${branchMeta.clashAge}.`,
      doText: baseDo,
      dontText: baseDont,
      directionLine,
      directionShort: `${branchMeta.bagua} (Tài: ${dirTai})`,
    };
  }

  let score = (hourObj.isGood ? 1 : -1) + (hourObj.lucDieuGood ? 1 : -1);
  const reasons = [];

  const hEl = hourObj.elementKey;
  const uEl = userProfile.elementKey;
  if (ELEMENT_GENERATES[hEl] === uEl) {
    score += 2;
    reasons.push(`Giờ ${ELEMENT_VN[hEl]} sinh mệnh ${userProfile.elementName}`);
  } else if (hEl === uEl) {
    score += 1;
    reasons.push(`Tương hợp mệnh ${userProfile.elementName}`);
  } else if (ELEMENT_CONQUERS[hEl] === uEl) {
    score -= 2;
    reasons.push(`Giờ ${ELEMENT_VN[hEl]} khắc mệnh ${userProfile.elementName}`);
  } else if (ELEMENT_GENERATES[uEl] === hEl) {
    reasons.push(`Mệnh ${userProfile.elementName} sinh xuất nhẹ`);
  }

  let isAgeClash = false;
  if (userProfile.chiIdx >= 0) {
    const uChi = userProfile.chiIdx;
    const hChi = hourObj.index;
    if ((uChi + 6) % 12 === hChi) {
      score -= 3;
      isAgeClash = true;
      reasons.push(`Lục Xung tuổi ${userProfile.chiName}`);
    } else if (LUC_HOP_MAP[uChi] === hChi) {
      score += 2;
      reasons.push(`Lục Hợp tuổi ${userProfile.chiName}`);
    } else if (uChi !== hChi && (hChi - uChi + 12) % 4 === 0) {
      score += 2;
      reasons.push(`Tam Hợp tuổi ${userProfile.chiName}`);
    }
  }

  let verdictType = "neutral";
  let verdictLabel = "✦ Bình hòa với bạn";
  let tailoredDo = baseDo;
  let tailoredDont = baseDont;

  if (!isAgeClash && score >= 3) {
    verdictType = "good";
    verdictLabel = "✦ Rất hợp tuổi & mệnh của bạn";
    tailoredDo = ldActions.doGood;
  } else if (!isAgeClash && score >= 1) {
    verdictType = "good";
    verdictLabel = "✦ Khá thuận lợi cho bạn";
  } else if (isAgeClash || score <= -2) {
    verdictType = "bad";
    verdictLabel = isAgeClash ? "⚠ Xung tuổi — Nên thận trọng" : "⚠ Khí giờ chưa hợp mệnh";
    tailoredDo = "Xử lý việc quen thuộc, rà soát kỹ hồ sơ, giữ tâm bình hòa";
    tailoredDont = `Khởi sự việc lớn, ký kết gấp hoặc tranh luận (${baseDont.toLowerCase()})`;
  }

  const profileTag = userProfile.yearCanChi
    ? `${userProfile.shortName} (${userProfile.yearCanChi} • Mệnh ${userProfile.elementName})`
    : `${userProfile.shortName} (Mệnh ${userProfile.elementName})`;

  const reasonText = reasons.length
    ? reasons.join(", ")
    : hourObj.isGood
      ? "Khí giờ Hoàng Đạo ổn định"
      : "Khí giờ Hắc Đạo nên đi chậm chắc";

  return {
    isPersonalized: true,
    verdictType,
    verdictLabel,
    summaryLine: `${profileTag}: ${reasonText}.`,
    doText: tailoredDo,
    dontText: tailoredDont,
    directionLine,
    directionShort: `${branchMeta.bagua} (Tài: ${dirTai})`,
  };
}

export function buildPillarModalData({
  pillarKey,
  parts,
  dayInfo,
  targetHour,
  userProfile,
  isAuthenticated,
}) {
  if (!dayInfo || !parts) return null;

  const isoDate = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  const monthPath = `/lich-thang/${parts.year}/${pad(parts.month)}`;
  const dayPath = `/lich-ngay/${isoDate}`;

  if ((pillarKey === "hour" || pillarKey === "advice") && targetHour) {
    const g = buildHourGuidance(targetHour, dayInfo, userProfile);
    const guestOrProfileHref = isAuthenticated ? "/ho-so" : "/dang-nhap";
    const guestOrProfileLabel = isAuthenticated
      ? "Cập nhật ngày sinh để cá nhân hóa theo tuổi"
      : "Đăng nhập để cá nhân hóa theo tuổi";

    return {
      category: g.isPersonalized
        ? `Hành sự cá nhân hóa • ${userProfile.shortName}`
        : "Trụ Giờ & Gợi Ý Hành Sự",
      title: `Giờ ${targetHour.canchi} (${targetHour.range})`,
      iconPath: `/assets/icons/zodiac/${targetHour.icon}`,
      iconCaption: `Canh giờ ${targetHour.vn}`,
      pills: [
        g.verdictLabel,
        targetHour.isGood ? "Giờ Hoàng Đạo" : "Giờ Hắc Đạo",
        `${targetHour.napAm} • ${targetHour.lucDieuName} (${targetHour.energyScore}%)`,
      ],
      desc: `${g.summaryLine} Nên làm: ${g.doText}. Nên tránh: ${g.dontText}.`,
      adviceTitle: g.isPersonalized
        ? "Hướng cát lành & Ứng dụng cho bản mệnh của bạn"
        : "Hướng xuất hành & Mẹo cá nhân hóa",
      advice: g.isPersonalized
        ? `Phương vị giờ: ${g.directionLine}. ${targetHour.lucDieuDesc}`
        : `Phương vị giờ: ${g.directionLine}. Đăng nhập và cập nhật ngày sinh tại trang Hồ sơ để nhận đánh giá ngắn gọn theo đúng tuổi & bản mệnh của riêng bạn.`,
      ctaHref: g.isPersonalized ? dayPath : guestOrProfileHref,
      ctaLabel: g.isPersonalized ? "Xem đầy đủ 12 canh giờ ngày hôm nay" : guestOrProfileLabel,
    };
  }

  if (pillarKey === "day") {
    const fortuneLabel =
      dayInfo.fortuneStatus === "good"
        ? "Ngày Hoàng Đạo"
        : dayInfo.fortuneStatus === "bad"
          ? "Ngày Hắc Đạo"
          : "Ngày Bình Thường";
    return {
      category: "Trụ Ngày (Nhật Chủ) • Trọng tâm trong ngày",
      title: `Ngày ${dayInfo.dayCanChi} (${pad(dayInfo.lunarDay)}/${pad(dayInfo.lunarMonth)} ÂL)`,
      iconPath: `/assets/icons/zodiac/${dayInfo.zodiacFile}.svg`,
      iconCaption: `Ngày ${dayInfo.dayCanChi}`,
      pills: [fortuneLabel, `Nạp âm: ${dayInfo.dayNapAm}`, `Trực ${dayInfo.trucObj.name}`],
      desc: `Trụ Ngày là trung tâm của Tứ Trụ, quyết định năng lượng chủ đạo suốt 24 giờ hôm nay (${dayInfo.elementInfo.label}). Hôm nay thuộc Trực ${dayInfo.trucObj.name}: ${dayInfo.trucObj.desc}`,
      adviceTitle: "Gợi ý ứng dụng & Hướng xuất hành",
      advice: `Tuổi hợp hôm nay: ${dayInfo.ageHarmony.good} • Tuổi xung cần lưu ý: ${dayInfo.ageHarmony.bad}. Hướng xuất hành tốt: Tài Thần ${dayInfo.directions.tai}, Hỷ Thần ${dayInfo.directions.hy}.`,
      ctaHref: dayPath,
      ctaLabel: "Mở trang Chi Tiết Ngày hôm nay",
    };
  }

  if (pillarKey === "month") {
    const seasonLabel = getSeasonByLunarMonth(dayInfo.lunarMonth);
    return {
      category: "Trụ Tháng (Nguyệt Lệnh) • Khí tiết theo mùa",
      title: `Tháng ${dayInfo.monthCanChi} (Tháng ${dayInfo.lunarMonth} ÂL)`,
      iconPath: `/assets/icons/zodiac/${dayInfo.monthZodiacFile}.svg`,
      iconCaption: `${seasonLabel} • Tiết ${dayInfo.solarTerm}`,
      pills: [
        dayInfo.isFullMonth ? "Tháng Đủ (30 ngày)" : "Tháng Thiếu (29 ngày)",
        `Nạp âm: ${dayInfo.monthNapAm}`,
        `Tiết ${dayInfo.solarTerm}`,
      ],
      desc: `Trụ Tháng (Nguyệt Lệnh) nắm giữ tiết khí và độ vượng suy của Ngũ Hành trong suốt cả tháng. Hiện đang là tháng ${dayInfo.monthCanChi}, nạp âm ${dayInfo.monthNapAm}, rơi vào tiết ${dayInfo.solarTerm} (${seasonLabel}).`,
      adviceTitle: "Gợi ý ứng dụng & Hướng xuất hành",
      advice:
        "Hiểu Nguyệt Lệnh giúp bạn sắp xếp kế hoạch trung hạn, công việc kinh doanh và chế độ dưỡng sinh hài hòa theo thời tiết tự nhiên.",
      ctaHref: monthPath,
      ctaLabel: "Xem tổng quan Lịch Tháng này",
    };
  }

  const animalName = ANIMAL_VN_NAMES[dayInfo.yearChiIdx] || "Con Ngựa";
  return {
    category: "Trụ Năm (Niên Trụ) • Đại vận cả năm",
    title: `Năm ${dayInfo.yearCanChi} (${dayInfo.lunarYear})`,
    iconPath: `/assets/icons/zodiac/${dayInfo.yearZodiacFile}.svg`,
    iconCaption: `Sinh tiêu: ${animalName}`,
    pills: [`Năm ${dayInfo.lunarYear}`, `Nạp âm: ${dayInfo.yearNapAm}`, animalName],
    desc: `Trụ Năm (Niên Trụ) phản ánh bức tranh vận khí tổng thể trong suốt 12 tháng của năm ${dayInfo.yearCanChi}, mang nạp âm ${dayInfo.yearNapAm}.`,
    adviceTitle: "Gợi ý ứng dụng & Hướng xuất hành",
    advice:
      "Kết hợp Trụ Năm cùng bàn Kỳ Môn Độn Giáp Thời Gia và Lịch Vạn Niên để xem độ tương sinh – tương khắc và định hướng mục tiêu lớn trong năm.",
    ctaHref: "/ky-mon",
    ctaLabel: "Lập bàn Kỳ Môn Độn Giáp Thời Gia",
  };
}

export function syncClockUrl(cityId, branchKey = "") {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (!cityId || cityId === "hcm") url.searchParams.delete("city");
    else url.searchParams.set("city", cityId);

    if (!branchKey) url.searchParams.delete("branch");
    else url.searchParams.set("branch", branchKey);

    window.history.replaceState({ cityId, branchKey }, "", `${url.pathname}${url.search}${url.hash}`);
  } catch (_err) {
    // Bỏ qua khi chạy môi trường không có URL hợp lệ
  }
}
