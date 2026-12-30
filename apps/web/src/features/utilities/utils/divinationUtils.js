import ichingBaseRaw from "@lichphongthuy/shared-engines/data/iching.json";
import ichingCardsRaw from "@lichphongthuy/shared-engines/data/iching-cards.json";
import tarotDeckRaw from "@lichphongthuy/shared-engines/data/tarot.json";
import numerologyCardsRaw from "@lichphongthuy/shared-engines/data/numerology-cards.json";
import {
  CARD_IMG_EXT,
  ICHING_ICON_DIR,
  ICHING_IMG_DIR,
  NUMEROLOGY_IMG_DIR,
  TAROT_IMG_DIR,
  pad,
  resolveAssetUrl,
  toSlug,
} from "./utilCore.js";

// ============================================================================
// HÀM TIỆN ÍCH CHUNG (CHUẨN HÓA TÌM KIẾM KHÔNG DẤU & SINH SỐ NGẪU NHIÊN AN TOÀN)
// ============================================================================
export function normalizeSearchText(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function getSecureUint32(extraSeed = 0) {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return (buf[0] ^ extraSeed) >>> 0;
  }
  return ((Math.floor(Math.random() * 0xffffffff) ^ extraSeed) >>> 0);
}

export function getGridTooltipEdgeClass(idx, cols = 4) {
  const col = idx % cols;
  if (col === 0) return " has-bento-tooltip--left";
  if (col === cols - 1) return " has-bento-tooltip--right";
  return "";
}

// ============================================================================
// 1. KINH DỊCH 64 QUẺ (LỤC HÀO 3 ĐỒNG XU • QUẺ CHỦ – QUẺ HỖ – QUẺ BIẾN)
// ============================================================================
export const ICHING_ELEMENT_LABEL_VN = {
  metal: "Hành Kim",
  wood: "Hành Mộc",
  water: "Hành Thủy",
  fire: "Hành Hỏa",
  earth: "Hành Thổ",
};

const PURE_HEX_SLUG_MAP = {
  1: "01-can-vi-thien",
  2: "02-khon-vi-dia",
  29: "29-kham-vi-thuy",
  30: "30-ly-vi-hoa",
  51: "51-chan-vi-loi",
  52: "52-can-vi-son",
  57: "57-ton-vi-phong",
  58: "58-doai-vi-trach",
};

export const ICHING_STATUS_FILTERS = [
  { id: "all", label: "Tất cả (64)" },
  { id: "dai_cat", label: "Đại Cát" },
  { id: "cat", label: "Cát" },
  { id: "binh_hoa", label: "Bình Hòa" },
  { id: "tieu_hung", label: "Tiểu Hung" },
  { id: "hung", label: "Hung" },
];

export const ICHING_ELEMENT_FILTERS = [
  { id: "all", label: "5 Hành" },
  { id: "metal", label: "Kim" },
  { id: "wood", label: "Mộc" },
  { id: "water", label: "Thủy" },
  { id: "fire", label: "Hỏa" },
  { id: "earth", label: "Thổ" },
];

export function mergeIchingDatasets(baseList, cardList) {
  const cardById = new Map(
    (Array.isArray(cardList) ? cardList : []).map((c) => [
      Number(c.id ?? c.number ?? c.hexagram_id),
      c,
    ])
  );

  return (Array.isArray(baseList) ? baseList : []).map((base) => {
    const id = Number(base.id ?? base.number);
    const card = cardById.get(id) || null;

    const upper = card?.trigrams?.upper || base.trigrams?.upper || {};
    const lower = card?.trigrams?.lower || base.trigrams?.lower || {};
    const element = card?.element || base.element || "metal";
    const statusCode = card?.status?.code || base.fortune?.level || "binh_hoa";
    const statusLabel =
      card?.status?.label || card?.trang_thai || base.fortune?.label || "Bình Hòa";
    const fullName = card?.name || card?.ten_que || base.name?.full || `Quẻ ${id}`;
    const cardSlug =
      card?.slug || PURE_HEX_SLUG_MAP[id] || `${pad(id)}-${toSlug(fullName)}`;
    const iconSlug = base.slug || pad(id);

    const rawImg =
      card?.artwork?.image_base ||
      card?.artwork?.src ||
      card?.image_base ||
      card?.image_file ||
      card?.image ||
      "";

    let cardImgUrl = "";
    if (rawImg) {
      const cleaned = String(rawImg).trim();
      const withDir = cleaned.includes("/") ? cleaned : `${ICHING_IMG_DIR}/${cleaned}`;
      cardImgUrl = resolveAssetUrl(withDir, CARD_IMG_EXT);
    } else {
      cardImgUrl = `${ICHING_IMG_DIR}/${cardSlug}.${CARD_IMG_EXT}`;
    }

    const hexagramImages = Array.isArray(card?.hexagram_images)
      ? card.hexagram_images
      : Array.isArray(card?.tuong_que)
        ? card.tuong_que
        : card?.tuong_que
          ? [card.tuong_que]
          : [];

    const keywords =
      Array.isArray(card?.keywords) && card.keywords.length
        ? card.keywords
        : Array.isArray(card?.tu_khoa) && card.tu_khoa.length
          ? card.tu_khoa
          : base.keywords || [];

    const lines =
      Array.isArray(base.lines) && base.lines.length === 6
        ? base.lines.map((b) => (Number(b) ? 1 : 0))
        : String(card?.line_code || card?.ma_hao || base.code || "111111")
            .replace(/[^01]/g, "")
            .padEnd(6, "1")
            .slice(0, 6)
            .split("")
            .map(Number);

    const lineCode = lines.join("");

    const searchBlob = normalizeSearchText(
      [
        pad(id),
        String(id),
        base.name?.short || fullName,
        fullName,
        card?.alias || base.name?.alias || "",
        card?.chinese?.short || base.name?.hanzi || "",
        card?.chinese?.full || "",
        statusLabel,
        ICHING_ELEMENT_LABEL_VN[element] || "",
        upper.name || "",
        lower.name || "",
        keywords.join(" "),
        hexagramImages.join(" "),
      ].join(" ")
    );

    return {
      id,
      numberStr: pad(id),
      iconSlug,
      cardSlug,
      detailTo: `/kinh-dich/${iconSlug}`,
      unicode: base.unicode || "",
      element,
      elementLabel: ICHING_ELEMENT_LABEL_VN[element] || "Ngũ Hành",
      shortName: base.name?.short || fullName,
      fullName,
      alias: card?.alias || base.name?.alias || "",
      hanziShort: card?.chinese?.short || base.name?.hanzi || "",
      hanziFull: card?.chinese?.full || card?.chinese?.short || base.name?.hanzi || "",
      lines,
      lineCode,
      upper: {
        name: upper.name || "",
        nature: upper.nature || "",
        symbol: upper.symbol || "",
      },
      lower: {
        name: lower.name || "",
        nature: lower.nature || "",
        symbol: lower.symbol || "",
      },
      statusCode,
      statusLabel,
      hexagramImages,
      keywords,
      coupletOpening: card?.couplet?.opening || card?.giai_nghia_trai || "",
      coupletClosing: card?.couplet?.closing || card?.giai_nghia_phai || "",
      judgment: base.meaning?.judgment || "",
      symbolism: base.meaning?.symbolism || "",
      advice: card?.advice || card?.loi_khuyen || base.meaning?.advice || "",
      cardImgUrl,
      fallbackSvgUrl: `${ICHING_ICON_DIR}/${iconSlug}.svg`,
      cardAlt: card?.artwork?.alt || `Thẻ bài Kinh Dịch Quẻ ${pad(id)}: ${fullName}`,
      searchBlob,
    };
  });
}

export const ICHING_HEXAGRAMS = mergeIchingDatasets(ichingBaseRaw, ichingCardsRaw);
export const ICHING_BY_CODE = new Map(ICHING_HEXAGRAMS.map((h) => [h.lineCode, h]));
export const ICHING_BY_ID = new Map(ICHING_HEXAGRAMS.map((h) => [h.id, h]));

export function getDefaultIchingHexagram() {
  return ICHING_BY_ID.get(14) || ICHING_HEXAGRAMS[0];
}

/**
 * Lập Quẻ Hỗ (Nuclear Hexagram) từ 6 hào [H1..H6]:
 * - Hạ quái Quẻ Hỗ: H2, H3, H4 (chỉ số 1, 2, 3)
 * - Thượng quái Quẻ Hỗ: H3, H4, H5 (chỉ số 2, 3, 4)
 */
export function computeNuclearHexagram(lines) {
  if (!Array.isArray(lines) || lines.length !== 6) return null;
  const nuclearCode = [lines[1], lines[2], lines[3], lines[2], lines[3], lines[4]].join("");
  return ICHING_BY_CODE.get(nuclearCode) || null;
}

/**
 * Gieo 1 lần 3 đồng xu cho Hào thứ `haoNum` (1..6)
 * 6 = Lão Âm (0, động -> 1), 7 = Thiếu Dương (1), 8 = Thiếu Âm (0), 9 = Lão Dương (1, động -> 0)
 */
export function castSingleIchingLine(haoNum, seed = 0) {
  const rnd = getSecureUint32(seed + haoNum * 7919);
  const coins = [
    (rnd & 1) === 1 ? "yang" : "yin",
    ((rnd >>> 1) & 1) === 1 ? "yang" : "yin",
    ((rnd >>> 2) & 1) === 1 ? "yang" : "yin",
  ];
  const score = coins.reduce((sum, face) => sum + (face === "yang" ? 3 : 2), 0);
  const bit = score === 7 || score === 9 ? 1 : 0;
  const moving = score === 6 || score === 9;
  const scoreLabel =
    score === 9
      ? "Lão Dương (Động)"
      : score === 6
        ? "Lão Âm (Động)"
        : score === 7
          ? "Thiếu Dương"
          : "Thiếu Âm";
  return { hao: haoNum, coins, score, scoreLabel, bit, moving };
}

export function castSixIchingLines(seed = 0) {
  return Array.from({ length: 6 }, (_, idx) => castSingleIchingLine(idx + 1, seed));
}

export function resolveIchingCastSession(throws) {
  if (!Array.isArray(throws) || throws.length !== 6) return null;
  const primaryLines = throws.map((t) => (Number(t.bit) ? 1 : 0));
  const primaryCode = primaryLines.join("");
  const movingIndices = throws.reduce((acc, t, idx) => {
    if (t.moving) acc.push(idx);
    return acc;
  }, []);
  const changedCode = throws
    .map((t) => (t.moving ? (Number(t.bit) === 1 ? 0 : 1) : Number(t.bit)))
    .join("");

  const primaryHex = ICHING_BY_CODE.get(primaryCode) || getDefaultIchingHexagram();
  const nuclearHex = computeNuclearHexagram(primaryHex.lines);
  const changedHex = movingIndices.length ? ICHING_BY_CODE.get(changedCode) || null : null;

  return {
    primaryHex,
    nuclearHex,
    changedHex,
    movingIndices,
    throws,
  };
}

export function filterIchingHexagrams(list, { query = "", status = "all", element = "all" } = {}) {
  const qNorm = normalizeSearchText(query);
  return (list || []).filter((h) => {
    if (status !== "all" && h.statusCode !== status) {
      if (!(status === "cat" && h.statusCode === "cat_hanh")) return false;
    }
    if (element !== "all" && h.element !== element) return false;
    if (!qNorm) return true;
    return h.searchBlob.includes(qNorm);
  });
}

// ============================================================================
// 2. TAROT 78 LÁ (RIDER-WAITE • 1 LÁ & 3 LÁ QUÁ KHỨ – HIỆN TẠI – TƯƠNG LAI)
// ============================================================================
export const TAROT_BACK_IMG = `${TAROT_IMG_DIR}/back.png`;
export const TAROT_FAN_COUNT = 9;

export const TAROT_SUIT_META = {
  major: {
    label: "Bộ Ẩn Chính",
    en: "Major Arcana",
    short: "Ẩn Chính",
    tier: "Ẩn Chính • Bước ngoặt",
    essenceTitle: "Đặc tính Bộ Ẩn Chính (Major Arcana)",
    essenceDesc:
      "Đại diện cho các bước ngoặt lớn, bài học trưởng thành và dòng chảy dài hạn định hình hành trình của bạn.",
  },
  wands: {
    label: "Bộ Gậy",
    en: "Suit of Wands",
    short: "Bộ Gậy",
    tier: "Ẩn Phụ • Khởi xướng",
    essenceTitle: "Bộ Gậy • Nguyên tố Lửa",
    essenceDesc:
      "Chủ quản ý chí tiên phong, cảm hứng sáng tạo, sự nhiệt huyết và năng lượng hành động bứt phá.",
  },
  swords: {
    label: "Bộ Kiếm",
    en: "Suit of Swords",
    short: "Bộ Kiếm",
    tier: "Ẩn Phụ • Trí tuệ",
    essenceTitle: "Bộ Kiếm • Nguyên tố Khí",
    essenceDesc:
      "Đại diện cho tư duy phân tích sắc bén, sự minh bạch, chiến lược giao tiếp và bản lĩnh ra quyết định.",
  },
  cups: {
    label: "Bộ Cốc",
    en: "Suit of Cups",
    short: "Bộ Cốc",
    tier: "Ẩn Phụ • Cảm xúc",
    essenceTitle: "Bộ Cốc • Nguyên tố Nước",
    essenceDesc:
      "Phản ánh đời sống nội tâm, tình cảm, sự thấu cảm, các mối nhân duyên và chiều sâu trực giác.",
  },
  pentacles: {
    label: "Bộ Tiền",
    en: "Suit of Pentacles",
    short: "Bộ Tiền",
    tier: "Ẩn Phụ • Thực tiễn",
    essenceTitle: "Bộ Tiền • Nguyên tố Đất",
    essenceDesc:
      "Gắn liền với tài chính, sự nghiệp thực tiễn, kỹ năng chuyên môn, sức khỏe và nền tảng bền vững.",
  },
};

export const TAROT_ELEMENT_META = {
  fire: {
    label: "Nguyên tố Lửa",
    rhythm: "Lửa • Hành động nhanh",
    uprightPractice:
      "Ưu tiên hành động quyết đoán, chủ động khởi xướng đầu việc quan trọng thay vì chờ đợi hoàn hảo.",
    reversedPractice:
      "Hạ nhiệt trước khi chốt quyết định lớn, rà soát lại nguồn lực và ưu tiên từng mục tiêu một.",
  },
  water: {
    label: "Nguyên tố Nước",
    rhythm: "Nước • Thấu cảm & kết nối",
    uprightPractice:
      "Lắng nghe trực giác, nuôi dưỡng các mối quan hệ tin cậy và đặt sự chân thành lên hàng đầu.",
    reversedPractice:
      "Giữ ranh giới cảm xúc lành mạnh, tách bạch dữ kiện thực tế khỏi lo lắng nhất thời.",
  },
  air: {
    label: "Nguyên tố Khí",
    rhythm: "Khí • Tư duy & chiến lược",
    uprightPractice:
      "Ghi rõ kế hoạch, trao đổi thẳng thắn bằng số liệu và cắt bỏ những yếu tố gây nhiễu thông tin.",
    reversedPractice:
      "Tránh suy nghĩ vòng vo quá mức; chọn 1 bước thử nghiệm nhỏ để kiểm chứng thay vì trì hoãn.",
  },
  earth: {
    label: "Nguyên tố Đất",
    rhythm: "Đất • Tích lũy bền vững",
    uprightPractice:
      "Đi từng bước chắc chắn, chú trọng quy trình, chất lượng chuyên môn và kỷ luật tài chính dài hạn.",
    reversedPractice:
      "Rà lại thói quen chi tiêu, lịch làm việc và dọn dẹp các đầu việc tồn đọng trước khi mở rộng.",
  },
};

export const TAROT_SUIT_FILTERS = [
  { id: "all", label: "Tất cả (78)" },
  { id: "major", label: "Ẩn Chính (22)" },
  { id: "wands", label: "Bộ Gậy (14)" },
  { id: "swords", label: "Bộ Kiếm (14)" },
  { id: "cups", label: "Bộ Cốc (14)" },
  { id: "pentacles", label: "Bộ Tiền (14)" },
];

export const TAROT_ELEMENT_FILTERS = [
  { id: "all", label: "4 Nguyên tố" },
  { id: "fire", label: "Lửa" },
  { id: "water", label: "Nước" },
  { id: "air", label: "Khí" },
  { id: "earth", label: "Đất" },
];

export const TAROT_SPREAD_SLOTS = [
  { id: "past", label: "Quá khứ", hint: "Nền tảng & nguyên nhân" },
  { id: "present", label: "Hiện tại", hint: "Năng lượng đang diễn ra" },
  { id: "future", label: "Tương lai", hint: "Xu hướng & lời khuyên" },
];

export function getTarotSuitKey(card) {
  return card?.arcana === "major" || !card?.suit ? "major" : card.suit;
}

export function getTarotCardImageUrl(card) {
  if (!card) return TAROT_BACK_IMG;
  return `${TAROT_IMG_DIR}/${getTarotSuitKey(card)}/${card.slug}.${CARD_IMG_EXT}`;
}

export const TAROT_DECK = (Array.isArray(tarotDeckRaw) ? tarotDeckRaw : []).map((c) => {
  const suitKey = getTarotSuitKey(c);
  const suitInfo = TAROT_SUIT_META[suitKey] || TAROT_SUIT_META.major;
  const elemInfo = TAROT_ELEMENT_META[c.element] || TAROT_ELEMENT_META.fire;
  return {
    ...c,
    suitKey,
    imgUrl: getTarotCardImageUrl(c),
    searchBlob: normalizeSearchText(
      [
        pad(c.id),
        String(c.id),
        c.label,
        c.name?.vi,
        c.name?.en,
        suitInfo.label,
        suitInfo.en,
        elemInfo.label,
        ...(c.upright?.keywords || []),
        ...(c.reversed?.keywords || []),
      ].join(" ")
    ),
  };
});

export function getDefaultTarotCard() {
  return TAROT_DECK.find((c) => Number(c.id) === 14) || TAROT_DECK[0];
}

export function dealTarotFanSpread(deck = TAROT_DECK, count = TAROT_FAN_COUNT) {
  if (!deck.length) return [];
  const pool = [...deck];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = getSecureUint32(i * 31) % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((card, idx) => ({
    card,
    orient: getSecureUint32(idx * 97 + card.id) % 100 < 72 ? "upright" : "reversed",
  }));
}

export function resolveTarotYesNoHint(card, orient = "upright") {
  if (orient === "reversed") return "Tạm chậm lại • Cần rà soát";
  const slug = String(card?.slug || "");
  const heavySlugs = [
    "12-the-hanged-man",
    "15-the-devil",
    "16-the-tower",
    "18-the-moon",
    "03-three-of-swords",
    "05-five-of-swords",
    "07-seven-of-swords",
    "08-eight-of-swords",
    "09-nine-of-swords",
    "10-ten-of-swords",
    "05-five-of-cups",
    "05-five-of-pentacles",
  ];
  if (heavySlugs.some((s) => slug.includes(s))) return "Cân nhắc kỹ trước khi chốt";
  return "Thuận lợi • Nên tiến hành";
}

export function filterTarotDeck(deck, { query = "", suit = "all", element = "all" } = {}) {
  const qNorm = normalizeSearchText(query);
  return (deck || []).filter((c) => {
    if (suit !== "all" && c.suitKey !== suit) return false;
    if (element !== "all" && c.element !== element) return false;
    if (!qNorm) return true;
    return c.searchBlob.includes(qNorm);
  });
}

// ============================================================================
// 3. THẦN SỐ HỌC PYTHAGORAS (NGÀY SINH + HỌ TÊN TIẾNG VIỆT + 4 ĐỈNH CAO + 60 LÁ)
// ============================================================================
export const NUM_ELEMENT_LABEL_VN = {
  fire: "Hành Lửa",
  water: "Hành Nước",
  air: "Hành Khí",
  earth: "Hành Đất",
  metal: "Hành Kim",
};

export const NUM_GROUP_FILTERS = [
  { id: "all", label: "Tất cả (60)" },
  { id: "life_path", label: "Đường Đời" },
  { id: "master", label: "Bậc Thầy" },
  { id: "karmic_debt", label: "Nợ Nghiệp" },
  { id: "compound", label: "Số Hợp" },
];

export const PYTHAGORAS_ARROWS = [
  { nums: [1, 2, 3], full: "Kế Hoạch (1-2-3)", empty: "" },
  { nums: [4, 5, 6], full: "Ý Chí (4-5-6)", empty: "Thiếu 4-5-6 (Dễ nản chí)" },
  { nums: [7, 8, 9], full: "Hoạt Động (7-8-9)", empty: "Thiếu 7-8-9 (Chần chừ)" },
  { nums: [1, 4, 7], full: "Thực Tế (1-4-7)", empty: "Thiếu 1-4-7 (Thiếu ngăn nắp)" },
  { nums: [2, 5, 8], full: "Cân Bằng Cảm Xúc (2-5-8)", empty: "Thiếu 2-5-8 (Nhạy cảm)" },
  { nums: [3, 6, 9], full: "Trí Tuệ (3-6-9)", empty: "Thiếu 3-6-9 (Cần rèn ghi nhớ)" },
  { nums: [1, 5, 9], full: "Quyết Tâm (1-5-9)", empty: "Thiếu 1-5-9 (Trì hoãn)" },
  { nums: [3, 5, 7], full: "Nhạy Bén / Tâm Linh (3-5-7)", empty: "Thiếu 3-5-7 (Hoài nghi)" },
];

export const PYTHAGORAS_GRID_LAYOUT = [
  [3, "Trí nhớ"],
  [6, "Sáng tạo"],
  [9, "Lý tưởng"],
  [2, "Trực giác"],
  [5, "Cân bằng"],
  [8, "Trí tuệ"],
  [1, "Thể chất"],
  [4, "Thực tế"],
  [7, "Trải nghiệm"],
];

// Bảng quy đổi chuẩn Pythagoras (A..Z -> 1..9)
const PYTHAGORAS_LETTER_MAP = {
  A: 1, J: 1, S: 1,
  B: 2, K: 2, T: 2,
  C: 3, L: 3, U: 3,
  D: 4, M: 4, V: 4,
  E: 5, N: 5, W: 5,
  F: 6, O: 6, X: 6,
  G: 7, P: 7, Y: 7,
  H: 8, Q: 8, Z: 8,
  I: 9, R: 9,
};

const CORE_VOWELS = new Set(["A", "E", "I", "O", "U"]);

// Lá #43 lưu định dạng .jpeg trong bộ ảnh gốc
const JPEG_NUMEROLOGY_IDS = new Set([43]);

export function getNumerologyCardImgUrl(card, extOverride = "") {
  if (!card) return `${NUMEROLOGY_IMG_DIR}/01-tien-phong.webp`;
  const ext = extOverride || (JPEG_NUMEROLOGY_IDS.has(Number(card.number)) ? "jpeg" : CARD_IMG_EXT);
  if (card.artwork?.image_base) {
    return resolveAssetUrl(card.artwork.image_base, ext);
  }
  return `${NUMEROLOGY_IMG_DIR}/${card.slug}.${ext}`;
}

export const NUMEROLOGY_CARDS = (Array.isArray(numerologyCardsRaw) ? numerologyCardsRaw : []).map(
  (c) => ({
    ...c,
    imgUrl: getNumerologyCardImgUrl(c),
    fallbackImgUrl: getNumerologyCardImgUrl(c, "png"),
    searchBlob: normalizeSearchText(
      [
        pad(c.number),
        String(c.number),
        c.label,
        c.title,
        c.archetype,
        c.planet,
        c.group?.label || "",
        NUM_ELEMENT_LABEL_VN[c.element] || "",
        (c.letters || []).join(" "),
        (c.keywords || []).join(" "),
      ].join(" ")
    ),
  })
);

export const NUMEROLOGY_BY_NUMBER = new Map(
  NUMEROLOGY_CARDS.map((c) => [Number(c.number), c])
);

export function reduceNumerologyNumber(n, keepMaster = true) {
  let cur = Math.abs(Math.trunc(Number(n) || 0));
  while (cur > 9) {
    if (keepMaster && (cur === 11 || cur === 22 || cur === 33)) return cur;
    cur = String(cur)
      .split("")
      .reduce((a, b) => a + Number(b), 0);
  }
  return cur || 1;
}

export function getNumerologyCardSafe(num) {
  return (
    NUMEROLOGY_BY_NUMBER.get(Number(num)) ||
    NUMEROLOGY_BY_NUMBER.get(reduceNumerologyNumber(num, false)) ||
    NUMEROLOGY_CARDS[0]
  );
}

/**
 * Chuẩn hóa Họ tên tiếng Việt sang chữ hoa không dấu (giữ đúng đ/Đ -> D)
 * và phân tách Nguyên âm / Phụ âm (xử lý Y theo ngữ cảnh âm tiết tiếng Việt).
 */
export function normalizeVietnameseName(rawName) {
  return String(rawName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function calculateVietnameseNameIndices(rawName) {
  const normalized = normalizeVietnameseName(rawName);
  if (!normalized) return null;

  const words = normalized.split(" ").filter(Boolean);
  let totalSum = 0;
  let vowelSum = 0;
  let consonantSum = 0;
  let letterCount = 0;

  for (const word of words) {
    const chars = word.split("");
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];
      const val = PYTHAGORAS_LETTER_MAP[ch];
      if (!val) continue;
      letterCount += 1;
      totalSum += val;

      let isVowel = CORE_VOWELS.has(ch);
      if (ch === "Y") {
        const prevIsVowel = i > 0 && CORE_VOWELS.has(chars[i - 1]);
        const nextIsVowel = i < chars.length - 1 && CORE_VOWELS.has(chars[i + 1]);
        // Y là nguyên âm khi không kề trực tiếp nguyên âm A/E/I/O/U (VD: LÝ, MỸ, VY, KỲ, THÚY...)
        isVowel = !prevIsVowel && !nextIsVowel;
      }

      if (isVowel) vowelSum += val;
      else consonantSum += val;
    }
  }

  if (letterCount === 0) return null;

  return {
    normalizedName: normalized,
    letterCount,
    destinyRaw: totalSum,
    destiny: reduceNumerologyNumber(totalSum, true),
    soulRaw: vowelSum,
    soul: vowelSum > 0 ? reduceNumerologyNumber(vowelSum, true) : 1,
    personalityRaw: consonantSum,
    personality: consonantSum > 0 ? reduceNumerologyNumber(consonantSum, true) : 1,
  };
}

/**
 * Tính trọn bộ Hồ sơ Thần Số Học Pythagoras từ Ngày sinh + (tùy chọn) Họ tên + Mốc ngày hiện tại (SSR-safe).
 */
export function computeNumerologyProfile({ day, month, year, fullName = "", anchorParts }) {
  const d = Number(day) || 13;
  const m = Number(month) || 1;
  const y = Number(year) || 1987;

  const refYear = Number(anchorParts?.year) || 2026;
  const refMonth = Number(anchorParts?.month) || 12;
  const refDay = Number(anchorParts?.day) || 30;

  const allDigits = `${pad(d)}${pad(m)}${y}`.split("").map(Number);
  const rawSum = allDigits.reduce((a, b) => a + b, 0);
  const lifePath = reduceNumerologyNumber(rawSum, true);
  const lifePathCard = getNumerologyCardSafe(lifePath);
  const rawCompoundCard =
    rawSum !== lifePath && NUMEROLOGY_BY_NUMBER.has(rawSum)
      ? NUMEROLOGY_BY_NUMBER.get(rawSum)
      : null;

  const attitude = reduceNumerologyNumber(d + m, false);
  const birthday = reduceNumerologyNumber(d, true);

  // 3 Chu kỳ cá nhân (khớp 1:1 util-numerology.js)
  const personalYear = reduceNumerologyNumber(d + m + refYear, false);
  const personalMonth = reduceNumerologyNumber(personalYear + refMonth, false);
  const personalDay = reduceNumerologyNumber(personalMonth + refDay, false);

  // Biểu đồ ngày sinh 3x3 & 8 Mũi tên Pythagoras
  const digitCounts = {};
  allDigits.forEach((digit) => {
    if (digit > 0) digitCounts[digit] = (digitCounts[digit] || "") + String(digit);
  });

  const strengthArrows = [];
  const emptyArrows = [];
  PYTHAGORAS_ARROWS.forEach((arrow) => {
    const hasAll = arrow.nums.every((n) => Boolean(digitCounts[n]));
    const hasNone = arrow.nums.every((n) => !digitCounts[n]);
    if (hasAll) strengthArrows.push(arrow.full);
    else if (hasNone && arrow.empty) emptyArrows.push(arrow.empty);
  });

  // 4 Đỉnh cao cuộc đời Pythagoras (Pinnacles)
  const lifePathBase = reduceNumerologyNumber(lifePath, false);
  const firstPeakAge = 36 - lifePathBase;
  const mR = reduceNumerologyNumber(m, false);
  const dR = reduceNumerologyNumber(d, false);
  const yR = reduceNumerologyNumber(y, false);
  const p1 = reduceNumerologyNumber(mR + dR, true);
  const p2 = reduceNumerologyNumber(dR + yR, true);
  const p3 = reduceNumerologyNumber(p1 + p2, true);
  const p4 = reduceNumerologyNumber(mR + yR, true);

  const pinnacles = [
    { index: 1, num: p1, age: firstPeakAge, year: y + firstPeakAge, card: getNumerologyCardSafe(p1) },
    { index: 2, num: p2, age: firstPeakAge + 9, year: y + firstPeakAge + 9, card: getNumerologyCardSafe(p2) },
    { index: 3, num: p3, age: firstPeakAge + 18, year: y + firstPeakAge + 18, card: getNumerologyCardSafe(p3) },
    { index: 4, num: p4, age: firstPeakAge + 27, year: y + firstPeakAge + 27, card: getNumerologyCardSafe(p4) },
  ];

  const nameIndices = calculateVietnameseNameIndices(fullName);

  return {
    birth: { day: d, month: m, year: y },
    rawSum,
    lifePath,
    lifePathCard,
    rawCompoundCard,
    attitude,
    birthday,
    cycles: [
      { key: "year", label: `Năm Cá Nhân (${refYear})`, num: personalYear, card: getNumerologyCardSafe(personalYear) },
      { key: "month", label: `Tháng Cá Nhân (T${refMonth})`, num: personalMonth, card: getNumerologyCardSafe(personalMonth) },
      { key: "day", label: "Ngày Cá Nhân Hôm Nay", num: personalDay, card: getNumerologyCardSafe(personalDay) },
    ],
    digitCounts,
    strengthArrows,
    emptyArrows,
    pinnacles,
    nameIndices,
  };
}

export function computeDailyEnergyNumber(day, month, year) {
  const raw = `${pad(day)}${pad(month)}${year}`
    .split("")
    .reduce((a, b) => a + Number(b), 0);
  const num = reduceNumerologyNumber(raw, true);
  return { raw, num, card: getNumerologyCardSafe(num) };
}

export function filterNumerologyCards(cards = NUMEROLOGY_CARDS, { query = "", group = "all" } = {}) {
  const qNorm = normalizeSearchText(query);
  return (cards || []).filter((c) => {
    const gCode = c.group?.code || "compound";
    if (group !== "all" && gCode !== group) return false;
    if (!qNorm) return true;
    return c.searchBlob.includes(qNorm);
  });
}
