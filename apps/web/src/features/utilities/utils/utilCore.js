import {
  DestinyEngine,
  LunarEngine,
} from "@/services/enginesClient.js";
import worldCitiesRaw from "@lichphongthuy/shared-engines/data/world-cities.json";

export { LunarEngine, DestinyEngine };

export const DEFAULT_CAT = "clock";
export const DEFAULT_SUB = "stopwatch";

export const CARD_IMG_EXT = "webp";
export const CARD_IMG_WIDTH = 800;
export const CARD_IMG_HEIGHT = 1200;
export const DEFAULT_COVER_IMG =
  "/assets/images/calendar-covers/thang-11/nguyen-thi-minh-khai-01-11-1910-28-08-1941.jpg";
export const TAROT_IMG_DIR = "/assets/images/tarot";
export const ICHING_IMG_DIR = "/assets/images/iching";
export const NUMEROLOGY_IMG_DIR = "/assets/images/numerology";
export const ICHING_ICON_DIR = "/assets/icons/iching";
export const HOROSCOPE_ICON_DIR = "/assets/icons/horoscope";

const CAN_FALLBACK = [
  "Giáp",
  "Ất",
  "Bính",
  "Đinh",
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
];
const CHI_FALLBACK = [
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

export const WORLD_CITIES = Array.isArray(worldCitiesRaw)
  ? worldCitiesRaw
  : Array.isArray(worldCitiesRaw?.cities)
    ? worldCitiesRaw.cities
    : [];

export function findWorldCityById(cityId) {
  if (!cityId) return WORLD_CITIES[0] || null;
  return (
    WORLD_CITIES.find((c) => c.id === cityId || c.slug === cityId) ||
    WORLD_CITIES[0] ||
    null
  );
}

export function formatWorldCityTime(city, dateObj = new Date()) {
  const tz = city?.tz || city?.timeZone || "Asia/Ho_Chi_Minh";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(dateObj);
  } catch (_err) {
    return `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}`;
  }
}

export const UTILITY_CATEGORIES = [
  {
    id: "clock",
    label: "Đồng hồ",
    icon: "/assets/icons/clock.svg",
    isFilteredIcon: false,
    phase: "3D-1",
    standaloneRoute: "/dong-ho",
  },
  {
    id: "converter",
    label: "Đổi ngày",
    icon: "/assets/icons/calendar.svg",
    isFilteredIcon: false,
    phase: "3D-1",
  },
  {
    id: "solarterm",
    label: "Tiết Khí",
    icon: "/assets/icons/weather/term-spring.svg",
    isFilteredIcon: true,
    phase: "3D-1",
  },
  {
    id: "divination",
    label: "Kinh Dịch & Tarot",
    icon: "/assets/icons/ying-yang-2.svg",
    isFilteredIcon: false,
    phase: "3D-2",
    standaloneRoute: "/kinh-dich",
    standaloneLabel: "Mở trang 64 Quẻ Kinh Dịch",
    summary:
      "Gieo quẻ Kinh Dịch 64 quẻ (3 đồng xu & tra cứu 64 lá bài) cùng trải bài Tarot 78 lá chuẩn bộ ẩn chính – ẩn phụ.",
  },
  {
    id: "history",
    label: "Ngày Này Năm Xưa",
    icon: "/assets/icons/calendarDay.svg",
    isFilteredIcon: false,
    phase: "3D-3",
    standaloneRoute: "/danh-nhan",
    standaloneLabel: "Mở trang Danh Nhân & Sử Việt",
    summary:
      "Khám phá sự kiện lịch sử Việt Nam & Quốc tế, hồ sơ danh nhân theo từng tháng kèm tư liệu hình ảnh.",
  },
  {
    id: "horoscope",
    label: "Cung Hoàng Đạo",
    icon: "/assets/icons/sparkle.svg",
    isFilteredIcon: false,
    phase: "3D-3",
    summary:
      "Tra cứu 12 Cung Hoàng Đạo theo ngày sinh Dương lịch, nguyên tố chủ quản, tính cách và năng lượng trong ngày.",
  },
  {
    id: "datediff",
    label: "Tính thời gian",
    icon: "/assets/icons/calendarRange.svg",
    isFilteredIcon: false,
    phase: "3D-1",
  },
  {
    id: "numerology",
    label: "Thần số học",
    icon: "/assets/icons/calendarCheck.svg",
    isFilteredIcon: false,
    phase: "3D-2",
    summary:
      "Tính Con Số Chủ Đạo Pythagoras, biểu đồ ngày sinh 3x3, kho 60 lá Thần Số Học và lịch con số năng lượng từng ngày.",
  },
  {
    id: "biorhythm",
    label: "Nhịp sinh học",
    icon: "/assets/icons/theme.svg",
    isFilteredIcon: false,
    phase: "3D-3",
    summary:
      "Biểu đồ sóng 4 chu kỳ Thể chất – Tình cảm – Trí tuệ – Trực giác trong 30 ngày tới và cảnh báo Ngày Giao Điểm.",
  },
  {
    id: "fengshui",
    label: "Từ điển Cổ học",
    icon: "/assets/icons/fengshui/lucdieu-daian.svg",
    isFilteredIcon: true,
    phase: "3D-3",
    summary:
      "Từ điển bách khoa Lục Thập Hoa Giáp (30 Nạp Âm), Khổng Minh Lục Diệu (6 cung) và Bát Quái Hậu Thiên (8 quái).",
  },
];

export const SUB_NAV_MAP = {
  clock: [
    { id: "stopwatch", label: "Đồng hồ bấm giờ" },
    { id: "timer", label: "Đồng hồ đếm ngược" },
    { id: "alarm", label: "Đồng hồ báo thức" },
  ],
  converter: [],
  solarterm: [],
  divination: [
    { id: "iching", label: "Rút Quẻ Kinh Dịch" },
    { id: "tarot", label: "Rút Bài Tarot" },
  ],
  history: [],
  horoscope: [],
  datediff: [
    { id: "diff", label: "Đếm số ngày" },
    { id: "add", label: "+ Cộng thêm ngày" },
    { id: "sub", label: "− Trừ ngày" },
  ],
  numerology: [
    { id: "num-personal", label: "Con Số Chủ Đạo & Biểu Đồ 3x3" },
    { id: "num-calendar", label: "Tính Con Số Năng Lượng Của Ngày" },
  ],
  biorhythm: [],
  fengshui: [
    { id: "fs-all", label: "Tất cả Từ điển" },
    { id: "fs-napam", label: "Nạp Âm Ngũ Hành" },
    { id: "fs-lucdieu", label: "Khổng Minh Lục Diệu" },
    { id: "fs-bagua", label: "Bát Quái Hậu Thiên" },
  ],
};

export function pad(n, len = 2) {
  return String(n ?? 0).padStart(len, "0");
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function toSlug(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function resolveAssetUrl(basePath, ext = CARD_IMG_EXT) {
  if (!basePath) return "";
  const raw = String(basePath).trim();
  const normalized = raw.startsWith("./") ? raw.slice(1) : raw.startsWith("/") ? raw : `/${raw}`;
  if (/\.svg$/i.test(normalized)) return normalized;
  return `${normalized.replace(/\.(png|webp|jpe?g)$/i, "")}.${ext}`;
}

export function extractArrayFromJson(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    for (const key of ["cards", "hexagrams", "items", "data", "list", "results"]) {
      if (Array.isArray(data[key])) return data[key];
    }
    const firstArr = Object.values(data).find((v) => Array.isArray(v));
    if (firstArr) return firstArr;
  }
  return [];
}

export function getYearCanChi(year) {
  const can = LunarEngine?.THIEN_CAN || CAN_FALLBACK;
  const chi = LunarEngine?.DIA_CHI || CHI_FALLBACK;
  const y = Number(year);
  if (!Number.isFinite(y)) return "";
  return `${can[(((y + 6) % 10) + 10) % 10]} ${chi[(((y + 8) % 12) + 12) % 12]}`;
}

export function getDefaultBirthDate(allowStorage = false) {
  const fallback = { day: 13, month: 1, year: 1987 };
  if (!allowStorage || typeof window === "undefined") return fallback;
  try {
    const rawUser = JSON.parse(window.localStorage.getItem("feng_shui_user_session") || "null");
    const raw = String(rawUser?.birthdate || rawUser?.birthDate || "").trim();
    const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return fallback;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (year >= 1900 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { day, month, year };
    }
  } catch (_err) {
    // Dùng ngày mặc định khi localStorage không khả dụng
  }
  return fallback;
}

export function getElementKey(elementInfo) {
  if (!elementInfo) return "earth";
  if (elementInfo.key) return elementInfo.key;
  const iconName = String(elementInfo.icon || "").toLowerCase();
  const match = iconName.match(/(metal|wood|water|fire|earth)/);
  return match ? match[1] : "earth";
}

export function getFortuneBadgeLabel(info) {
  if (!info) return "Ngày Bình Thường";
  if (info.fortuneLabel) return info.fortuneLabel;
  if (info.fortuneStatus === "good") return "Ngày Hoàng Đạo";
  if (info.fortuneStatus === "bad") return "Ngày Hắc Đạo";
  return "Ngày Bình Thường";
}

export function getTooltipEdgeClass(idx, cols = 3) {
  const col = idx % cols;
  if (col === 0) return " has-bento-tooltip--left";
  if (col === cols - 1) return " has-bento-tooltip--right";
  return "";
}

export function toIsoDate(dateObj) {
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
}

export function formatViShortDate(dateObj) {
  return `${pad(dateObj.getDate())}/${pad(dateObj.getMonth() + 1)}/${dateObj.getFullYear()}`;
}

export function formatViLongDate(dateObj) {
  const weekdays = [
    "Chủ Nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ];
  return `${weekdays[dateObj.getDay()]}, ${formatViShortDate(dateObj)}`;
}

export async function copyText(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  if (typeof document === "undefined") return false;
  const temp = document.createElement("textarea");
  temp.value = text;
  temp.setAttribute("readonly", "");
  temp.style.position = "fixed";
  temp.style.opacity = "0";
  document.body.appendChild(temp);
  temp.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(temp);
  return ok;
}

/**
 * Chuẩn hóa cat / sub theo đúng bảng SUB_NAV_MAP của util-core.js
 */
export function normalizeUtilitySelection(catKey, subKey = "") {
  const safeCat = SUB_NAV_MAP[catKey] ? catKey : DEFAULT_CAT;
  const subItems = SUB_NAV_MAP[safeCat] || [];
  const validSub = subItems.some((item) => item.id === subKey)
    ? subKey
    : (subItems[0]?.id ?? "");
  return { cat: safeCat, sub: validSub };
}

/**
 * Giải mã đồng bộ cả URL query (`?tab=&tool=&term=&napam=&lucdieu=&direction=&bagua=`)
 * lẫn hash legacy (`#clock/timer`, `#datediff/add`, `#converter`, `#ic-catalog-section`...).
 */
export function resolveUtilityRoute(searchParams, rawHash = "") {
  const cleanHash = String(rawHash || "").replace(/^#/, "").trim();
  if (cleanHash) {
    if (cleanHash === "ic-catalog-section") {
      return { cat: "divination", sub: "iching", highlight: "", hasExplicitUrl: true };
    }
    if (cleanHash === "tr-catalog-section") {
      return { cat: "divination", sub: "tarot", highlight: "", hasExplicitUrl: true };
    }
    const [hashCat, hashSub = ""] = cleanHash.split("/");
    if (SUB_NAV_MAP[hashCat]) {
      const normalized = normalizeUtilitySelection(hashCat, hashSub);
      return { ...normalized, highlight: "", hasExplicitUrl: true };
    }
    for (const [catKey, subs] of Object.entries(SUB_NAV_MAP)) {
      if (subs.some((s) => s.id === hashCat)) {
        return { cat: catKey, sub: hashCat, highlight: "", hasExplicitUrl: true };
      }
    }
  }

  const params =
    searchParams instanceof URLSearchParams
      ? searchParams
      : new URLSearchParams(searchParams || "");

  const napamParam = params.get("napam");
  const lucdieuParam = params.get("lucdieu") || params.get("direction");
  const baguaParam = params.get("bagua");
  const termParam = params.get("term");
  const tabParam = params.get("tab") || "";
  const toolParam = params.get("tool") || params.get("sub") || "";
  const rawMonthParam = Number.parseInt(params.get("month") || "", 10);
  const rawDayParam = Number.parseInt(params.get("day") || "", 10);
  const historyMonth =
    Number.isInteger(rawMonthParam) && rawMonthParam >= 1 && rawMonthParam <= 12
      ? rawMonthParam
      : null;
  const historyDay =
    Number.isInteger(rawDayParam) && rawDayParam >= 1 && rawDayParam <= 31
      ? rawDayParam
      : 0;

  if (napamParam) {
    return { cat: "fengshui", sub: "fs-napam", highlight: napamParam, hasExplicitUrl: true };
  }
  if (lucdieuParam) {
    return { cat: "fengshui", sub: "fs-lucdieu", highlight: lucdieuParam, hasExplicitUrl: true };
  }
  if (baguaParam) {
    return { cat: "fengshui", sub: "fs-bagua", highlight: baguaParam, hasExplicitUrl: true };
  }
  if (termParam || tabParam === "solarterm") {
    return { cat: "solarterm", sub: "", highlight: termParam || "", hasExplicitUrl: true };
  }
  if (tabParam === "history" || toolParam === "history") {
    return {
      cat: "history",
      sub: "",
      highlight: "",
      historyMonth,
      historyDay,
      hasExplicitUrl: true,
    };
  }
  if (tabParam === "tarot") {
    return { cat: "divination", sub: "tarot", highlight: "", hasExplicitUrl: true };
  }
  if (tabParam === "iching") {
    return { cat: "divination", sub: "iching", highlight: "", hasExplicitUrl: true };
  }
  if (tabParam === "horoscope") {
    return { cat: "horoscope", sub: "", highlight: "", hasExplicitUrl: true };
  }
  if (tabParam === "napam" || tabParam === "lucdieu" || tabParam === "truc-sao") {
    return { cat: "fengshui", sub: "fs-all", highlight: "", hasExplicitUrl: true };
  }
  if (tabParam && SUB_NAV_MAP[tabParam]) {
    const normalized = normalizeUtilitySelection(tabParam, toolParam);
    return { ...normalized, highlight: "", hasExplicitUrl: true };
  }
  if (toolParam) {
    for (const [catKey, subs] of Object.entries(SUB_NAV_MAP)) {
      if (subs.some((s) => s.id === toolParam)) {
        return { cat: catKey, sub: toolParam, highlight: "", hasExplicitUrl: true };
      }
    }
  }

  return { cat: DEFAULT_CAT, sub: DEFAULT_SUB, highlight: "", hasExplicitUrl: false };
}

// ==================== HỆ THỐNG ÂM THANH (AUDIOCONTEXT TÁI SỬ DỤNG) ====================
let activeAudioPlayer = null;
let sharedAudioCtx = null;
let bellPlayingUntil = 0;

export function isAudioPlaying() {
  return Boolean(activeAudioPlayer && !activeAudioPlayer.paused) || Date.now() < bellPlayingUntil;
}

export function stopCurrentAudio() {
  bellPlayingUntil = 0;
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.pause();
      activeAudioPlayer.currentTime = 0;
    } catch (_err) {
      // Bỏ qua lỗi audio
    }
    activeAudioPlayer = null;
  }
}

export function playSynthesizedBell() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }

    const now = sharedAudioCtx.currentTime;
    bellPlayingUntil = Date.now() + 950;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.2, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.48);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });
  } catch (_err) {
    // Trình duyệt chặn autoplay
  }
}

export function playSoundEffect(customUrl = "", { onEnded } = {}) {
  stopCurrentAudio();
  if (typeof window === "undefined") return;
  if (customUrl) {
    try {
      const player = new Audio(customUrl);
      activeAudioPlayer = player;
      player.addEventListener("ended", () => {
        if (activeAudioPlayer === player) activeAudioPlayer = null;
        if (typeof onEnded === "function") onEnded();
      });
      player.play().catch(() => {
        if (activeAudioPlayer === player) activeAudioPlayer = null;
        playSynthesizedBell();
      });
      return;
    } catch (_err) {
      playSynthesizedBell();
      return;
    }
  }
  playSynthesizedBell();
}

export function playDivinationSound(type = "flip") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }

    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const makeNoiseBuffer = (sec) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      return buf;
    };

    if (type === "coins") {
      const hits = [
        { t: 0.03, base: 2380, vol: 0.09 },
        { t: 0.16, base: 2680, vol: 0.085 },
        { t: 0.29, base: 2210, vol: 0.09 },
        { t: 0.47, base: 2890, vol: 0.055 },
        { t: 0.59, base: 2520, vol: 0.045 },
      ];
      hits.forEach(({ t, base, vol }) => {
        [1, 1.54, 2.28].forEach((mult, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? "triangle" : "sine";
          osc.frequency.setValueAtTime(base * mult, now + t);
          gain.gain.setValueAtTime(vol / (idx + 1), now + t);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + t + 0.13);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + t);
          osc.stop(now + t + 0.14);
        });
      });
      return;
    }

    if (type === "hexagram") {
      [528, 1056, 1584].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.11 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85 - idx * 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.9);
      });
      return;
    }

    if (type === "shuffle") {
      [0.2, 0.54].forEach((offset) => {
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(0.24);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(950, now + offset);
        filter.frequency.linearRampToValueAtTime(2100, now + offset + 0.2);
        filter.Q.value = 1.6;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.13, now + offset + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.23);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now + offset);
        src.stop(now + offset + 0.24);
      });
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(0.09);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.value = 1.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.1, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.09);

    [784, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + 0.04 + idx * 0.05);
      gain.gain.setValueAtTime(0.055, now + 0.04 + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36 + idx * 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.04 + idx * 0.05);
      osc.stop(now + 0.38 + idx * 0.05);
    });
  } catch (_err) {
    // Trình duyệt chặn autoplay
  }
}
