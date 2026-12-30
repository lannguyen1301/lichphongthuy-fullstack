import figuresRaw from "@lichphongthuy/shared-engines/data/figures.json";
import worldEventsRaw from "@lichphongthuy/shared-engines/data/world-events.json";
import horoscopeRaw from "@lichphongthuy/shared-engines/data/horoscope.json";
import { getRelatedFiguresForEvent } from "@/lib/historyRelations.js";
import {
  DEFAULT_COVER_IMG,
  getYearCanChi,
  pad,
  toSlug,
} from "./utilCore.js";
import { HISTORY_COVER_MAP } from "./historyCoverMap.js";

// ==================== HẰNG SỐ DÙNG CHUNG NHÓM KHÁM PHÁ ====================
export const SOLAR_MONTH_META = [
  "Đông • Sửu",
  "Xuân • Dần",
  "Xuân • Mão",
  "Xuân • Thìn",
  "Hạ • Tỵ",
  "Hạ • Ngọ",
  "Hạ • Mùi",
  "Thu • Thân",
  "Thu • Dậu",
  "Thu • Tuất",
  "Đông • Hợi",
  "Đông • Tý",
];

export const SOLAR_MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => {
  const m = idx + 1;
  return {
    value: m,
    label: `Tháng ${pad(m)}`,
    subLabel: SOLAR_MONTH_META[idx],
  };
});

export function normalizeSearch(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function parseProfileBirthDate(user) {
  if (!user || typeof user !== "object") return null;
  const raw = String(
    user.birthDate ||
      user.birthdate ||
      user.dob ||
      user.profile?.birthDate ||
      user.profile?.birthdate ||
      ""
  ).trim();
  const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const maxDay = new Date(year, month, 0).getDate();
  return { year, month, day: Math.min(day, maxDay) };
}

// ==================== MỤC 5: NGÀY NÀY NĂM XƯA (BENTO 7 THẺ/TRANG) ====================
export const HI_PAGE_SIZE = 7;

export const HI_SCOPE_OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "vn", label: "Việt Nam" },
  { value: "intl", label: "Quốc tế" },
];

const FIGURES_LIST = Array.isArray(figuresRaw) ? figuresRaw : [];
const WORLD_EVENTS_LIST = Array.isArray(worldEventsRaw) ? worldEventsRaw : [];

export function isMajorHistoricalEvent(item) {
  if (!item) return false;
  if (item.isFeaturedCandidate || item.isEvent) return true;
  const occ = normalizeSearch(`${item.name || ""} ${item.occasion || ""}`);
  return /(su kien|khoi nghia|chien thang|hiep dinh|hiep uoc|thanh lap|cach mang|doc lap|quoc khanh|dai hoi|khai sinh|giai phong)/.test(
    occ
  );
}

export function getFeaturedSlots(len) {
  if (len === 7) return [0, 6]; // [2+1] / [1+1+1] / [1+2] = kín 9 ô
  if (len === 4) return [0, 3]; // [2+1] / [1+2] = kín 6 ô
  if (len === 5 || len === 2) return [0];
  return [];
}

export function arrangeHistoryBentoPage(itemsWithIdx) {
  const len = itemsWithIdx.length;
  const slots = getFeaturedSlots(len);
  if (!slots.length) {
    return itemsWithIdx.map((entry) => ({ ...entry, isFeatured: false }));
  }

  const featuredPool = itemsWithIdx.filter((e) => isMajorHistoricalEvent(e.item));
  const chosen = featuredPool.slice(0, slots.length);
  for (const candidate of itemsWithIdx) {
    if (chosen.length >= slots.length) break;
    if (!chosen.includes(candidate)) chosen.push(candidate);
  }

  const rest = itemsWithIdx.filter((e) => !chosen.includes(e));
  const out = new Array(len);
  slots.forEach((slotIdx, i) => {
    out[slotIdx] = { ...chosen[i], isFeatured: true };
  });
  let r = 0;
  for (let i = 0; i < len; i += 1) {
    if (!out[i]) out[i] = { ...rest[r++], isFeatured: false };
  }
  return out;
}

const historyMonthCache = new Map();

export function buildHistoryItemsForMonth(month, anchorYear = 2026) {
  const safeMonth = Math.max(1, Math.min(12, Number(month) || 1));
  const cacheKey = `${safeMonth}:${anchorYear}`;
  if (historyMonthCache.has(cacheKey)) {
    return historyMonthCache.get(cacheKey);
  }

  const items = [];
  const seenFigureIds = new Set();

  for (const fig of FIGURES_LIST) {
    if (!fig || typeof fig !== "object") continue;
    let matchedDate = null;
    let occasionKind = "";

    if (fig.pinned_date?.month === safeMonth) {
      matchedDate = fig.pinned_date;
      occasionKind = "pinned";
    } else if (fig.birth?.month === safeMonth) {
      matchedDate = fig.birth;
      occasionKind = "birth";
    } else if (fig.death?.month === safeMonth) {
      matchedDate = fig.death;
      occasionKind = "death";
    }

    if (!matchedDate) continue;
    if (seenFigureIds.has(fig.id)) continue;
    seenFigureIds.add(fig.id);

    const day = Number(matchedDate.day) || 1;
    const isIntl = String(fig.scope || "").toLowerCase() === "world";
    const dateDisplay =
      matchedDate.display ||
      `${pad(day)}/${pad(safeMonth)}${matchedDate.year ? `/${matchedDate.year}` : ""}`;
    const occasion =
      occasionKind === "birth"
        ? fig.occasions?.birth_text || `Kỷ niệm ngày sinh ${fig.name} (${dateDisplay}).`
        : occasionKind === "death"
          ? fig.occasions?.death_text || `Tưởng nhớ ngày mất ${fig.name} (${dateDisplay}).`
          : fig.occasions?.birth_text || fig.occasions?.death_text || `Dấu ấn lịch sử tháng ${safeMonth}`;

    const coverUrl = HISTORY_COVER_MAP[fig.id] || DEFAULT_COVER_IMG;
    const dayRoute = `/lich-ngay/${anchorYear}-${pad(safeMonth)}-${pad(day)}`;
    const relatedFigures = getRelatedFiguresForEvent(
      {
        id: fig.id,
        slug: fig.id,
        kind: "figure",
        isEvent: false,
        name: fig.name,
        title: fig.name,
        occasion,
        summary: fig.summary || occasion,
        quote: fig.quote || occasion,
      },
      { maxFigures: 4 }
    );
    const primaryProfileHref = relatedFigures[0]?.href || "/danh-nhan";

    items.push({
      uid: `fig-${fig.id}`,
      id: fig.id,
      day,
      month: safeMonth,
      year: matchedDate.year || null,
      dateDisplay,
      shortDate: `${pad(day)}/${pad(safeMonth)}`,
      name: fig.name || "Danh nhân lịch sử",
      occasion,
      summary: fig.summary || occasion,
      quote: fig.quote || occasion,
      isInternational: isIntl,
      isEvent: false,
      isFeaturedCandidate: false,
      scopeLabel: isIntl ? "Sự kiện Quốc tế" : "Lịch sử Việt Nam",
      typeLabel: "Danh nhân lịch sử",
      coverUrl,
      detailRoute: primaryProfileHref,
      dayRoute,
      relatedFigures,
    });
  }

  for (const ev of WORLD_EVENTS_LIST) {
    if (!ev || ev.date?.month !== safeMonth) continue;
    const day = Number(ev.date.day) || 1;
    const dateDisplay =
      ev.date.display ||
      `${pad(day)}/${pad(safeMonth)}${ev.date.year ? `/${ev.date.year}` : ""}`;
    const coverUrl = HISTORY_COVER_MAP[ev.id] || DEFAULT_COVER_IMG;
    const dayRoute = `/lich-ngay/${anchorYear}-${pad(safeMonth)}-${pad(day)}`;
    const relatedFigures = getRelatedFiguresForEvent(
      {
        ...ev,
        eventKey: ev.id ? `world-event:${ev.id}` : undefined,
        isEvent: true,
      },
      { maxFigures: 4 }
    );

    items.push({
      uid: `wev-${ev.id}`,
      id: ev.id,
      day,
      month: safeMonth,
      year: ev.date.year || null,
      dateDisplay,
      shortDate: `${pad(day)}/${pad(safeMonth)}`,
      name: ev.title || "Sự kiện lịch sử thế giới",
      occasion: ev.caption || `Sự kiện lịch sử thế giới (${dateDisplay})`,
      summary: ev.summary || ev.caption || "",
      quote: ev.quote || ev.caption || "",
      isInternational: true,
      isEvent: true,
      isFeaturedCandidate: true,
      scopeLabel: "Sự kiện Quốc tế",
      typeLabel: "Sự kiện lịch sử",
      coverUrl,
      detailRoute: "/danh-nhan",
      dayRoute,
      relatedFigures,
    });
  }

  items.sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    if (a.isEvent !== b.isEvent) return a.isEvent ? -1 : 1;
    return String(a.name).localeCompare(String(b.name), "vi");
  });

  historyMonthCache.set(cacheKey, items);
  return items;
}

export function filterHistoryItems(items, { scope = "all", day = 0 } = {}) {
  const targetDay = Number(day) || 0;
  return (items || []).filter((item) => {
    if (scope === "vn" && item.isInternational) return false;
    if (scope === "intl" && !item.isInternational) return false;
    if (targetDay > 0 && item.day !== targetDay) return false;
    return true;
  });
}

// ==================== MỤC 6: 12 CUNG HOÀNG ĐẠO (HOROSCOPE) ====================
export const HS_ELEMENT_VI = {
  fire: "Nguyên tố Lửa",
  earth: "Nguyên tố Đất",
  air: "Nguyên tố Khí",
  water: "Nguyên tố Nước",
};

export function getMaxDayOfMonth(month) {
  // Năm nhuận 2024: cho phép chọn ngày sinh 29/02, nhưng chặn 30/02, 31/02, 31/04...
  return new Date(2024, Number(month) || 1, 0).getDate();
}

export function getDailyHoroscopeMessage(sign, anchorParts) {
  if (!Array.isArray(sign?.daily) || !sign.daily.length) {
    return typeof sign?.daily === "string" ? sign.daily : "";
  }
  const y = Number(anchorParts?.year) || 2026;
  const m = Number(anchorParts?.month) || 12;
  const d = Number(anchorParts?.day) || 30;
  const dayIndex = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return sign.daily[(dayIndex + (Number(sign.id) || 0)) % sign.daily.length];
}

export function normalizeHoroscopeSign(raw, anchorParts) {
  if (!raw || typeof raw !== "object") return raw;

  const viName = typeof raw.name === "string" ? raw.name : raw.name?.vi || raw.name?.en || "";
  const enName = typeof raw.name === "object" ? raw.name?.en || "" : "";
  const fullName = enName && !viName.includes(enName) ? `${viName} (${enName})` : viName;
  const shortName = typeof raw.name === "string" ? raw.name.split("(")[0].trim() : viName;

  const shortElem =
    HS_ELEMENT_VI[raw.element] ||
    (typeof raw.element === "string" ? raw.element.split("•")[0].trim() : "");
  const planetVi =
    typeof raw.ruling_planet === "object"
      ? raw.ruling_planet?.vi || raw.ruling_planet?.en || ""
      : raw.ruling_planet || "";
  const fullElem = planetVi ? `${shortElem} • ${planetVi} chủ quản` : raw.element || shortElem;

  const dailyToday = getDailyHoroscopeMessage(raw, anchorParts);
  const luckyNumbers = Array.isArray(raw.lucky?.numbers) ? raw.lucky.numbers.join(", ") : "";
  const luckyColors = Array.isArray(raw.lucky?.colors) ? raw.lucky.colors.join(", ") : "";
  const luckyParts = [];
  if (luckyNumbers) luckyParts.push(`Số may mắn: ${luckyNumbers}`);
  if (luckyColors) luckyParts.push(`Màu hợp: ${luckyColors}`);

  return {
    ...raw,
    key: raw.key || raw.slug,
    name: fullName,
    shortName,
    dates: raw.date_range?.label || raw.dates || "",
    elementKey: raw.elementKey || raw.element,
    element: fullElem,
    shortElement: shortElem,
    daily: dailyToday,
    dailyList: Array.isArray(raw.daily) ? raw.daily : [dailyToday].filter(Boolean),
    luckySummary: luckyParts.join(" • "),
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
  };
}

export function getHoroscopeSigns(anchorParts) {
  const list = Array.isArray(horoscopeRaw) ? horoscopeRaw : [];
  return list.map((raw) => normalizeHoroscopeSign(raw, anchorParts));
}

export function getSignByMonthDay(signs, m, d) {
  const list = Array.isArray(signs) ? signs : [];
  const code = Number(m) * 100 + Number(d);
  const findByKey = (k) => list.find((s) => s.key === k) || list[0] || null;
  if (code >= 1222 || code <= 119) return findByKey("capricorn");
  if (code <= 218) return findByKey("aquarius");
  if (code <= 320) return findByKey("pisces");
  if (code <= 419) return findByKey("aries");
  if (code <= 520) return findByKey("taurus");
  if (code <= 621) return findByKey("gemini");
  if (code <= 722) return findByKey("cancer");
  if (code <= 822) return findByKey("leo");
  if (code <= 922) return findByKey("virgo");
  if (code <= 1023) return findByKey("libra");
  if (code <= 1121) return findByKey("scorpio");
  return findByKey("sagittarius");
}

// ==================== MỤC 9: NHỊP SINH HỌC (BIORHYTHM 4 CHU KỲ) ====================
export const BIO_MIN_OFFSET = 0;
export const BIO_MAX_OFFSET = 30;
export const BIO_SPAN = BIO_MAX_OFFSET - BIO_MIN_OFFSET;

export const BIO_CYCLES = [
  {
    key: "phys",
    shortName: "Thể chất",
    name: "Thể chất (23 ngày)",
    period: 23,
    color: "#2563eb",
    legendDesc: "Sức mạnh, sức bền & vận động",
    desc: "Chu kỳ 23 ngày chi phối sức bền cơ bắp, thể lực, hệ miễn dịch và khả năng vận động.",
    highTip: "Rất hợp tập luyện cường độ tốt, đi công tác hoặc xử lý việc đòi hỏi sức bền.",
    lowTip: "Ưu tiên ngủ đủ giấc, hạn chế thức khuya và tránh mang vác quá sức.",
  },
  {
    key: "emo",
    shortName: "Tình cảm",
    name: "Tình cảm (28 ngày)",
    period: 28,
    color: "#10b981",
    legendDesc: "Cảm xúc, tâm trạng & sáng tạo",
    desc: "Chu kỳ 28 ngày chi phối cảm xúc, tâm trạng, sự đồng cảm, trực giác giao tiếp và nghệ thuật.",
    highTip: "Thuận lợi gặp gỡ đối tác, gắn kết gia đình, thuyết trình và làm việc sáng tạo.",
    lowTip: "Giữ khoảng lặng cảm xúc, tránh tranh luận gay gắt hoặc quyết định theo cảm tính.",
  },
  {
    key: "intel",
    shortName: "Trí tuệ",
    name: "Trí tuệ (33 ngày)",
    period: 33,
    color: "#f97316",
    legendDesc: "Tư duy logic, phân tích & trí nhớ",
    desc: "Chu kỳ 33 ngày chi phối tư duy logic, khả năng tập trung, phân tích giải quyết vấn đề và trí nhớ.",
    highTip: "Thời điểm vàng để học kiến thức mới, lập kế hoạch, chốt hợp đồng hoặc giải bài toán khó.",
    lowTip: "Rà soát kỹ số liệu, chia nhỏ đầu việc thay vì ôm đồm nhiều tác vụ phức tạp cùng lúc.",
  },
  {
    key: "intuit",
    shortName: "Trực giác",
    name: "Trực giác (38 ngày)",
    period: 38,
    color: "#8b5cf6",
    legendDesc: "Linh cảm & quyết định nhạy bén",
    desc: "Chu kỳ 38 ngày chi phối linh cảm vô thức, khả năng nắm bắt cơ hội và sáng tạo đột phá.",
    highTip: "Linh cảm nhạy bén, hợp lên ý tưởng mới, đánh giá cơ hội và tìm hướng đi đột phá.",
    lowTip: "Dựa vào dữ liệu thực tế và tham khảo thêm ý kiến người tin cậy trước khi chốt việc lớn.",
  },
];

export function getBioDateFromAnchor(anchorParts, offset = 0) {
  const y = Number(anchorParts?.year) || 2026;
  const m = Number(anchorParts?.month) || 12;
  const d = Number(anchorParts?.day) || 30;
  return new Date(Date.UTC(y, m - 1, d + (Number(offset) || 0)));
}

export function calcBiorhythmSnapshot(birthYear, birthMonth, birthDay, targetUtcDate) {
  const birthMs = Date.UTC(Number(birthYear), Number(birthMonth) - 1, Number(birthDay));
  const targetMs = Date.UTC(
    targetUtcDate.getUTCFullYear(),
    targetUtcDate.getUTCMonth(),
    targetUtcDate.getUTCDate()
  );
  const daysAlive = Math.floor((targetMs - birthMs) / 86400000);
  const isFutureBirth = daysAlive < 0;

  let sumPct = 0;
  const items = BIO_CYCLES.map((c) => {
    const rad = (2 * Math.PI * daysAlive) / c.period;
    const raw = isFutureBirth ? 0 : Math.sin(rad);
    const pct = isFutureBirth ? 0 : Math.round(raw * 100);
    const isRising = isFutureBirth ? true : Math.cos(rad) >= 0;
    sumPct += pct;

    let status = "stable";
    let stateText = "Ổn định";
    let stateIcon = "check-circle";
    if (isFutureBirth) {
      stateText = "Ngày sinh ở tương lai";
      stateIcon = "alert-triangle";
    } else if (Math.abs(pct) <= 12) {
      status = "critical";
      stateText = "Ngày Giao Điểm";
      stateIcon = "alert-triangle";
    } else if (pct >= 50) {
      status = "peak";
      stateText = "Năng lượng đỉnh cao";
      stateIcon = "sparkle";
    } else if (pct < 0) {
      status = "recharge";
      stateText = "Pha nạp năng lượng";
      stateIcon = "rotate-ccw";
    }

    return { ...c, raw, pct, isRising, status, stateText, stateIcon };
  });

  return { daysAlive, isFutureBirth, avgPct: Math.round(sumPct / items.length), items };
}

export function computeBiorhythmChartModel({ birth, anchorParts, dayOffset = 0 }) {
  const safeOffset = Math.max(BIO_MIN_OFFSET, Math.min(BIO_MAX_OFFSET, Number(dayOffset) || 0));
  const todayUtc = getBioDateFromAnchor(anchorParts, 0);
  const selectedUtc = getBioDateFromAnchor(anchorParts, safeOffset);
  const midUtc = getBioDateFromAnchor(anchorParts, 15);
  const maxUtc = getBioDateFromAnchor(anchorParts, BIO_MAX_OFFSET);

  const fmtLong = (d) =>
    `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  const fmtShort = (d) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}`;
  const fmtIso = (d) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

  const todaySnap = calcBiorhythmSnapshot(birth.year, birth.month, birth.day, todayUtc);
  const activeSnap = calcBiorhythmSnapshot(birth.year, birth.month, birth.day, selectedUtc);

  const svgW = 840;
  const svgH = 290;
  const leftPad = 62;
  const rightPad = 24;
  const topPad = 34;
  const bottomPad = 42;
  const plotW = svgW - leftPad - rightPad;
  const plotH = svgH - topPad - bottomPad;
  const midY = topPad + plotH / 2;
  const quarterH = plotH / 4;
  const mapOffsetToX = (offset) => leftPad + ((offset - BIO_MIN_OFFSET) / BIO_SPAN) * plotW;

  const allCritical = [];
  const allPeaks = [];

  const wavePaths = BIO_CYCLES.map((c) => {
    const pts = [];
    for (let d = BIO_MIN_OFFSET; d <= BIO_MAX_OFFSET; d += 1) {
      const x = mapOffsetToX(d);
      const aliveAtD = todaySnap.daysAlive + d;
      const v = aliveAtD < 0 ? 0 : Math.sin((2 * Math.PI * aliveAtD) / c.period);
      const y = midY - v * (plotH / 2);
      pts.push(`${d === BIO_MIN_OFFSET ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);

      if (aliveAtD >= 0 && d >= 0 && d <= BIO_MAX_OFFSET) {
        const dTarget = getBioDateFromAnchor(anchorParts, d);
        const dStr = fmtShort(dTarget);
        if (Math.abs(v) < 0.13) {
          allCritical.push({ offset: d, label: dStr, cycle: c.shortName, key: `${c.key}-${d}` });
        }
        if (v > 0.94) {
          allPeaks.push({ offset: d, label: dStr, cycle: c.shortName, key: `${c.key}-${d}` });
        }
      }
    }
    return { key: c.key, color: c.color, d: pts.join(" ") };
  });

  allCritical.sort((a, b) => a.offset - b.offset);
  allPeaks.sort((a, b) => a.offset - b.offset);

  const xTicks = [0, 5, 10, 15, 20, 25, 30].map((dayIdx) => {
    const dTick = getBioDateFromAnchor(anchorParts, dayIdx);
    return {
      dayIdx,
      x: mapOffsetToX(dayIdx),
      label: dayIdx === 0 ? "Hôm nay" : fmtShort(dTick),
      isToday: dayIdx === 0,
    };
  });

  const todayX = mapOffsetToX(0);
  const cursorX = mapOffsetToX(safeOffset);
  const cursorDots = activeSnap.items.map((c) => ({
    key: c.key,
    color: c.color,
    cx: cursorX,
    cy: midY - c.raw * (plotH / 2),
  }));

  const cursorTextAnchor = safeOffset >= 24 ? "end" : safeOffset <= 4 ? "start" : "middle";
  const cursorTextX = safeOffset >= 24 ? cursorX - 8 : safeOffset <= 4 ? cursorX + 8 : cursorX;

  const highItems = activeSnap.items.filter((i) => i.pct >= 35).sort((a, b) => b.pct - a.pct);
  const cautionItems = activeSnap.items.filter((i) => i.status === "critical" || i.pct <= -35);

  const selectedLabel = fmtLong(selectedUtc);
  const shortSelectedLabel = fmtShort(selectedUtc);
  const offsetTag = safeOffset > 0 ? `+${safeOffset} ngày` : "Hôm nay";

  return {
    dayOffset: safeOffset,
    todaySnap,
    activeSnap,
    selectedLabel,
    shortSelectedLabel,
    selectedIsoDate: fmtIso(selectedUtc),
    offsetTag,
    badgeLabel:
      safeOffset === 0 ? `Hôm nay (${selectedLabel})` : `${selectedLabel} (${offsetTag})`,
    tickMinLabel: `Hôm nay (${fmtShort(todayUtc)})`,
    tickMidLabel: `+15 ngày (${fmtShort(midUtc)})`,
    tickMaxLabel: `+30 ngày (${fmtShort(maxUtc)})`,
    svg: {
      svgW,
      svgH,
      leftPad,
      rightPad,
      topPad,
      plotW,
      plotH,
      midY,
      quarterH,
      todayX,
      cursorX,
      cursorTextAnchor,
      cursorTextX,
      wavePaths,
      xTicks,
      cursorDots,
    },
    peakDaysList: allPeaks.slice(0, 8),
    criticalDaysList: allCritical.slice(0, 8),
    highItems,
    cautionItems,
  };
}

// ==================== MỤC 10: TỪ ĐIỂN CỔ HỌC (44 MỤC — NẠP ÂM / LỤC DIỆU / BÁT QUÁI) ====================
export const FS_GROUP_META = {
  "fs-napam": { label: "Nạp Âm Ngũ Hành", code: "napam" },
  "fs-lucdieu": { label: "Khổng Minh Lục Diệu", code: "lucdieu" },
  "fs-bagua": { label: "Bát Quái Hậu Thiên", code: "bagua" },
};

export const FS_FILTER_OPTIONS = [
  { value: "fs-all", label: "Tất cả (44)" },
  { value: "fs-napam", label: "Nạp Âm Ngũ Hành (30)" },
  { value: "fs-lucdieu", label: "Khổng Minh Lục Diệu (6)" },
  { value: "fs-bagua", label: "Bát Quái Hậu Thiên (8)" },
];

const RAW_FENGSHUI_DICT = [
  [
    "Hải Trung Kim",
    "Giáp Tý, Ất Sửu",
    "fs-napam",
    "/assets/icons/metal.svg",
    false,
    "Vàng dưới biển — Nội lực tiềm ẩn, sâu sắc, điềm tĩnh và bền bỉ.",
    "Thổ sinh Kim, Kim sinh Thủy. Hợp màu trắng, bạc, vàng ánh kim; phương vị Chính Tây, Tây Bắc.",
  ],
  [
    "Lư Trung Hỏa",
    "Bính Dần, Đinh Mão",
    "fs-napam",
    "/assets/icons/fire.svg",
    false,
    "Lửa trong lò — Nhiệt huyết được tôi luyện, ấm áp và kiên định.",
    "Mộc sinh Hỏa, Hỏa sinh Thổ. Hợp màu đỏ chu sa, cam ấm, tím; phương vị Chính Nam.",
  ],
  [
    "Đại Lâm Mộc",
    "Mậu Thìn, Kỷ Tỵ",
    "fs-napam",
    "/assets/icons/wood.svg",
    false,
    "Gỗ rừng già — Vững chãi, che chở, nhân hậu và giàu sức sống.",
    "Thủy sinh Mộc, Mộc sinh Hỏa. Hợp màu xanh lục bảo, xanh lá; phương vị Chính Đông, Đông Nam.",
  ],
  [
    "Lộ Bàng Thổ",
    "Canh Ngọ, Tân Mùi",
    "fs-napam",
    "/assets/icons/earth.svg",
    false,
    "Đất ven đường — Bằng phẳng, gắn kết giao thương và thực tế.",
    "Hỏa sinh Thổ, Thổ sinh Kim. Hợp màu vàng đất, nâu trầm; phương vị Trung Cung, Đông Bắc, Tây Nam.",
  ],
  [
    "Kiếm Phong Kim",
    "Nhâm Thân, Quý Dậu",
    "fs-napam",
    "/assets/icons/metal.svg",
    false,
    "Vàng mũi kiếm — Sắc bén, quyết đoán, bản lĩnh và mạnh mẽ.",
    "Hợp mệnh Thủy, Thổ, Kim. Rất tốt cho các ngành kỹ thuật, tài chính, công nghệ và quản trị.",
  ],
  [
    "Sơn Đầu Hỏa",
    "Giáp Tuất, Ất Hợi",
    "fs-napam",
    "/assets/icons/fire.svg",
    false,
    "Lửa trên núi — Rực rỡ, hào sảng, dễ lan tỏa tầm ảnh hưởng lớn.",
    "Mộc sinh Hỏa, hợp màu xanh lá, đỏ ấm, cam. Rất thuận lợi cho truyền thông, lãnh đạo và nghệ thuật.",
  ],
  [
    "Giản Hạ Thủy",
    "Bính Tý, Đinh Sửu",
    "fs-napam",
    "/assets/icons/water.svg",
    false,
    "Nước dưới khe — Dòng chảy ngầm tĩnh lặng, tinh tế và linh hoạt.",
    "Kim sinh Thủy, Thủy sinh Mộc. Hợp màu xanh đại dương, đen; phương vị Chính Bắc.",
  ],
  [
    "Thành Đầu Thổ",
    "Mậu Dần, Kỷ Mão",
    "fs-napam",
    "/assets/icons/earth.svg",
    false,
    "Đất đầu thành — Kiên cố, bảo vệ vững vàng, giàu tinh thần trách nhiệm.",
    "Hỏa sinh Thổ, hợp màu đỏ, vàng đất, nâu. Tốt cho bất động sản, xây dựng, quản trị rủi ro.",
  ],
  [
    "Bạch Lạp Kim",
    "Canh Thìn, Tân Tỵ",
    "fs-napam",
    "/assets/icons/metal.svg",
    false,
    "Vàng chân đèn — Tinh khiết sau khi tôi luyện, thanh tao và sáng rõ.",
    "Hợp Thổ và Kim (tránh Hỏa quá vượng). Hợp màu trắng, vàng nhạt, xám bạc; tốt cho thiết kế, chế tác.",
  ],
  [
    "Dương Liễu Mộc",
    "Nhâm Ngọ, Quý Mùi",
    "fs-napam",
    "/assets/icons/wood.svg",
    false,
    "Gỗ cây dương liễu — Mềm dẻo, uyển chuyển, khéo léo thích nghi hoàn cảnh.",
    "Thủy sinh Mộc, hợp màu xanh dương, xanh lá. Thuận lợi cho ngoại giao, tư vấn, giáo dục.",
  ],
  [
    "Tuyền Trung Thủy",
    "Giáp Thân, Ất Dậu",
    "fs-napam",
    "/assets/icons/water.svg",
    false,
    "Nước trong suối — Nguồn nước mát lành, trí tuệ và dồi dào.",
    "Hợp mệnh Mộc, Kim, Thủy. Thuận lợi cho nghiên cứu, học thuật, ngoại giao và thương mại.",
  ],
  [
    "Ốc Thượng Thổ",
    "Bính Tuất, Đinh Hợi",
    "fs-napam",
    "/assets/icons/earth.svg",
    false,
    "Đất nóc nhà — Ngói nung che mưa nắng, có quy củ và che chở gia đạo.",
    "Hỏa sinh Thổ, hợp màu cam đất, nâu, đỏ gạch. Tốt cho kiến trúc, quản lý vận hành và gia đình.",
  ],
  [
    "Tích Lịch Hỏa",
    "Mậu Tý, Kỷ Sửu",
    "fs-napam",
    "/assets/icons/fire.svg",
    false,
    "Lửa sấm sét — Bùng nổ mạnh mẽ, phản ứng nhanh nhạy và quyết liệt.",
    "Mộc sinh Hỏa, hợp xanh lục, đỏ, cam. Phù hợp các lĩnh vực công nghệ, khởi nghiệp, đổi mới sáng tạo.",
  ],
  [
    "Tùng Bách Mộc",
    "Canh Dần, Tân Mão",
    "fs-napam",
    "/assets/icons/wood.svg",
    false,
    "Gỗ tùng bách — Bất khuất trước gió sương, trường thọ và chính trực.",
    "Hợp mệnh Hỏa, Thủy, Mộc. Đại diện cho ý chí kiên cường và uy tín bền vững.",
  ],
  [
    "Trường Lưu Thủy",
    "Nhâm Thìn, Quý Tỵ",
    "fs-napam",
    "/assets/icons/water.svg",
    false,
    "Nước chảy dài — Kiên trì, vươn xa biển lớn và không ngừng vận động.",
    "Hợp mệnh Mộc, Kim, Thủy. Tốt cho mở rộng quy mô, đầu tư dài hạn và logistics.",
  ],
  [
    "Sa Trung Kim",
    "Giáp Ngọ, Ất Mùi",
    "fs-napam",
    "/assets/icons/metal.svg",
    false,
    "Vàng trong cát — Giá trị quý ẩn sâu, càng mài giũa càng tỏa sáng.",
    "Thổ sinh Kim, hợp vàng đất, trắng, bạc. Rất tốt cho tài chính, thẩm định và chuyên môn sâu.",
  ],
  [
    "Sơn Hạ Hỏa",
    "Bính Thân, Đinh Dậu",
    "fs-napam",
    "/assets/icons/fire.svg",
    false,
    "Lửa dưới chân núi — Ấm áp khi chiều tà, bền bỉ và giàu tình cảm.",
    "Mộc sinh Hỏa, hợp xanh lá, cam ấm, đỏ trầm. Thuận lợi cho dịch vụ, ẩm thực, sáng tạo nội dung.",
  ],
  [
    "Bình Địa Mộc",
    "Mậu Tuất, Kỷ Hợi",
    "fs-napam",
    "/assets/icons/wood.svg",
    false,
    "Cây đất bằng — Ôn hòa, phát triển thuận lợi và dễ kết giao.",
    "Hợp mệnh Hỏa, Thủy, Mộc. Thuận lợi cho hợp tác đội nhóm, kiến trúc, giáo dục.",
  ],
  [
    "Bích Thượng Thổ",
    "Canh Tý, Tân Sửu",
    "fs-napam",
    "/assets/icons/earth.svg",
    false,
    "Đất trên vách — Khéo léo, chuẩn mực và giữ nề nếp vững vàng.",
    "Hỏa sinh Thổ, hợp màu kem, vàng nhạt, nâu ấm. Hợp tài chính kế toán, quy hoạch và chăm sóc cộng đồng.",
  ],
  [
    "Kim Bạch Kim",
    "Nhâm Dần, Quý Mão",
    "fs-napam",
    "/assets/icons/metal.svg",
    false,
    "Vàng pha bạc — Sáng lấp lánh, minh bạch, tinh tế và dễ tạo sức hút.",
    "Thổ sinh Kim, hợp trắng, ánh kim, vàng kem. Tốt cho thương hiệu, trang sức, quản trị tài sản.",
  ],
  [
    "Phú Đăng Hỏa",
    "Giáp Thìn, Ất Tỵ",
    "fs-napam",
    "/assets/icons/fire.svg",
    false,
    "Lửa đèn to — Ánh sáng soi đường đêm tối, trí tuệ, nhân ái và dẫn lối.",
    "Mộc sinh Hỏa, hợp xanh ngọc, đỏ ấm, vàng cam. Rất cát lợi cho giảng dạy, tư vấn, công nghệ sáng tạo.",
  ],
  [
    "Thiên Hà Thủy",
    "Bính Ngọ, Đinh Mùi",
    "fs-napam",
    "/assets/icons/water.svg",
    false,
    "Nước mưa trên trời — Thanh khiết, rộng lớn và nuôi dưỡng vạn vật.",
    "Hợp mệnh Mộc, Kim, Thủy. Mang lại phúc khí, sự hài hòa và tầm nhìn rộng mở.",
  ],
  [
    "Đại Trạch Thổ",
    "Mậu Thân, Kỷ Dậu",
    "fs-napam",
    "/assets/icons/earth.svg",
    false,
    "Đất nền nhà lớn — Phì nhiêu, bao dung và giàu tiềm năng bồi đắp.",
    "Hỏa sinh Thổ, hợp vàng sẫm, nâu đất, đỏ trầm. Thuận lợi cho đầu tư dài hạn, nông nghiệp, bất động sản.",
  ],
  [
    "Thoa Xuyến Kim",
    "Canh Tuất, Tân Hợi",
    "fs-napam",
    "/assets/icons/metal.svg",
    false,
    "Vàng trang sức — Tinh xảo, quý phái, đề cao thẩm mỹ và sự chỉn chu.",
    "Thổ sinh Kim, hợp trắng, bạc, vàng ánh kim. Hợp nghệ thuật, thời trang, truyền thông cao cấp.",
  ],
  [
    "Tang Đố Mộc",
    "Nhâm Tý, Quý Sửu",
    "fs-napam",
    "/assets/icons/wood.svg",
    false,
    "Gỗ cây dâu — Giàu sức tái sinh, chịu thương chịu khó và linh hoạt biến chuyển.",
    "Thủy sinh Mộc, hợp xanh dương, xanh lục. Rất tốt cho thương mại, khởi nghiệp và công việc cộng đồng.",
  ],
  [
    "Đại Khê Thủy",
    "Giáp Dần, Ất Mão",
    "fs-napam",
    "/assets/icons/water.svg",
    false,
    "Nước khe lớn — Mạnh mẽ, phóng khoáng, dồi dào năng lượng bứt phá.",
    "Kim sinh Thủy, hợp trắng, xanh biển đậm, đen. Hợp xuất nhập khẩu, vận tải, kinh doanh mở rộng.",
  ],
  [
    "Sa Trung Thổ",
    "Bính Thìn, Đinh Tỵ",
    "fs-napam",
    "/assets/icons/earth.svg",
    false,
    "Đất pha cát — Hài hòa giữa cứng rắn và linh hoạt, dễ tạo nền tảng vững.",
    "Hỏa sinh Thổ, hợp cam đất, vàng ấm, nâu. Hợp xây dựng, thương mại và phát triển dự án.",
  ],
  [
    "Thiên Thượng Hỏa",
    "Mậu Ngọ, Kỷ Mùi",
    "fs-napam",
    "/assets/icons/fire.svg",
    false,
    "Lửa trên trời (Mặt trời) — Rực rỡ, quang minh chính đại, lan tỏa sinh khí.",
    "Mộc sinh Hỏa, hợp đỏ, cam, tím, xanh lá. Rất tốt cho vị trí tiên phong, lãnh đạo và mở rộng thương hiệu.",
  ],
  [
    "Thạch Lựu Mộc",
    "Canh Thân, Tân Dậu",
    "fs-napam",
    "/assets/icons/wood.svg",
    false,
    "Gỗ cây thạch lựu — Dẻo dai bám đá, nghị lực phi thường vượt nghịch cảnh.",
    "Thủy sinh Mộc, hợp xanh đậm, xanh biển. Đại cát cho những mục tiêu đòi hỏi sự bền bỉ dài hơi.",
  ],
  [
    "Đại Hải Thủy",
    "Nhâm Tuất, Quý Hợi",
    "fs-napam",
    "/assets/icons/water.svg",
    false,
    "Nước biển lớn — Bao la, sâu thẳm, tầm nhìn đại cục và sức chứa vô hạn.",
    "Kim sinh Thủy, hợp xanh dương đậm, đen, trắng bạc. Hợp đầu tư quy mô lớn, quốc tế hóa và lãnh đạo.",
  ],
  [
    "Cung Đại An",
    "Khổng Minh Lục Diệu • Đại Cát",
    "fs-lucdieu",
    "/assets/icons/fengshui/lucdieu-daian.svg",
    true,
    "Mọi việc đều tốt lành, cầu tài đi hướng Tây Nam, nhà cửa yên ổn.",
    "Rất hợp để khởi sự việc quan trọng, ký kết hợp đồng, xuất hành hoặc cầu bình an.",
  ],
  [
    "Cung Lưu Niên",
    "Khổng Minh Lục Diệu • Thận Trọng",
    "fs-lucdieu",
    "/assets/icons/fengshui/lucdieu-luunien.svg",
    true,
    "Mưu sự dễ chậm trễ, cầu lộc chưa thông; cần đề phòng khẩu thiệt.",
    "Nên ưu tiên xử lý việc tồn đọng, rà soát kỹ hồ sơ pháp lý và tránh vội vàng.",
  ],
  [
    "Cung Tốc Hỷ",
    "Khổng Minh Lục Diệu • Cát Tinh",
    "fs-lucdieu",
    "/assets/icons/fengshui/lucdieu-tochy.svg",
    true,
    "Tin vui đến nhanh, mưu sự đại cát, thuận lợi cho gặp gỡ, ký kết.",
    "Thời điểm vàng để thương thảo, khai trương, ra mắt sản phẩm và kết nối quý nhân.",
  ],
  [
    "Cung Xích Khẩu",
    "Khổng Minh Lục Diệu • Khẩu Thiệt",
    "fs-lucdieu",
    "/assets/icons/fengshui/lucdieu-xichkhau.svg",
    true,
    "Dễ xảy ra bất đồng lời ăn tiếng nói; nên cẩn trọng hợp đồng.",
    "Giữ thái độ hòa nhã trong giao tiếp, hạn chế tranh luận gay gắt.",
  ],
  [
    "Cung Tiểu Cát",
    "Khổng Minh Lục Diệu • Quý Nhân",
    "fs-lucdieu",
    "/assets/icons/fengshui/lucdieu-tieucat.svg",
    true,
    "Cát lành, hòa hợp, mưu sự suôn sẻ và rất dễ gặp người giúp đỡ.",
    "Thuận lợi cho giao dịch tài chính, mở hàng, cầu tài lộc và vun đắp đối tác.",
  ],
  [
    "Cung Không Vong",
    "Khổng Minh Lục Diệu • Tránh Việc Lớn",
    "fs-lucdieu",
    "/assets/icons/fengshui/lucdieu-khongvong.svg",
    true,
    "Cầu tài chưa lợi; mưu sự lớn dễ hao tổn công sức.",
    "Thích hợp nghỉ ngơi, học tập, lập kế hoạch nội bộ hoặc làm việc thiện nguyện.",
  ],
  [
    "Quẻ Càn",
    "Bát Quái • Hướng Tây Bắc (Hành Kim)",
    "fs-bagua",
    "/assets/icons/zodiac/dog.svg",
    true,
    "Tượng trưng cho Trời lớn, cương kiện, uy quyền, người đứng đầu và sự chính trực.",
    "Phương vị Tây Bắc (Hành Kim). Hợp cầu công danh, lãnh đạo và hoạch định chiến lược.",
  ],
  [
    "Quẻ Khảm",
    "Bát Quái • Hướng Chính Bắc (Hành Thủy)",
    "fs-bagua",
    "/assets/icons/zodiac/mouse.svg",
    true,
    "Tượng trưng cho Nước sâu, trí tuệ uyên bác, sự linh hoạt vượt qua hiểm trở.",
    "Phương vị Chính Bắc (Hành Thủy). Hợp nghiên cứu, học thuật, giao thương và tĩnh tâm.",
  ],
  [
    "Quẻ Cấn",
    "Bát Quái • Hướng Đông Bắc (Hành Thổ)",
    "fs-bagua",
    "/assets/icons/zodiac/tiger.svg",
    true,
    "Tượng trưng cho Núi cao vững chãi, sự tĩnh tâm và tích lũy nội lực.",
    "Phương vị Đông Bắc (Hành Thổ). Hợp tu dưỡng, củng cố nền tảng và bảo toàn tài sản.",
  ],
  [
    "Quẻ Chấn",
    "Bát Quái • Hướng Chính Đông (Hành Mộc)",
    "fs-bagua",
    "/assets/icons/zodiac/cat.svg",
    true,
    "Tượng trưng cho Sấm động mùa xuân, sinh khí bừng tỉnh và khởi đầu mới.",
    "Phương vị Chính Đông (Hành Mộc). Đại lợi cho xuất hành buổi sớm, khởi nghiệp.",
  ],
  [
    "Quẻ Tốn",
    "Bát Quái • Hướng Đông Nam (Hành Mộc)",
    "fs-bagua",
    "/assets/icons/zodiac/dragon.svg",
    true,
    "Tượng trưng cho Gió thuận hiền hòa, giao thương hanh thông và cung Tài Lộc.",
    "Phương vị Đông Nam (Hành Mộc). Rất tốt cho đàm phán, truyền thông và cầu tài.",
  ],
  [
    "Quẻ Ly",
    "Bát Quái • Hướng Chính Nam (Hành Hỏa)",
    "fs-bagua",
    "/assets/icons/zodiac/horse.svg",
    true,
    "Tượng trưng cho Lửa sáng, Mặt trời rực rỡ, văn minh, danh vọng và nhiệt huyết.",
    "Phương vị Chính Nam (Hành Hỏa). Hợp quảng bá thương hiệu, nghệ thuật và tỏa sáng.",
  ],
  [
    "Quẻ Khôn",
    "Bát Quái • Hướng Tây Nam (Hành Thổ)",
    "fs-bagua",
    "/assets/icons/zodiac/goat.svg",
    true,
    "Tượng trưng cho Đất mẹ bao dung, sự nhu thuận và hậu thuẫn vững chắc.",
    "Phương vị Tây Nam (Hành Thổ). Rất tốt cho bất động sản, nhân sự và gia đạo.",
  ],
  [
    "Quẻ Đoài",
    "Bát Quái • Hướng Chính Tây (Hành Kim)",
    "fs-bagua",
    "/assets/icons/zodiac/rooster.svg",
    true,
    "Tượng trưng cho Đầm nước, niềm vui, tài thuyết trình và ngoại giao hài hòa.",
    "Phương vị Chính Tây (Hành Kim). Hợp ngoại giao, thuyết trình và kết nối khách hàng.",
  ],
];

export function extractFsElement(iconPath) {
  const m = String(iconPath || "").match(/\/(metal|wood|water|fire|earth)\.svg$/i);
  return m ? m[1].toLowerCase() : "";
}

export const FENGSHUI_DICT = RAW_FENGSHUI_DICT.map(
  ([title, sub, group, icon, isFiltered, desc, advice], index) => {
    const groupMeta = FS_GROUP_META[group] || { label: "Cổ Học Tinh Hoa", code: "other" };
    const elemKey = extractFsElement(icon);
    return {
      index,
      slug: toSlug(title),
      title,
      sub,
      group,
      groupLabel: groupMeta.label,
      groupCode: groupMeta.code,
      icon,
      isFiltered: Boolean(isFiltered),
      elemKey,
      animKind: elemKey || "sacred",
      desc,
      advice,
    };
  }
);

export function filterFengShuiDict({ filterKey = "fs-all", query = "" } = {}) {
  const qNorm = normalizeSearch(query);
  return FENGSHUI_DICT.filter((item) => {
    if (filterKey !== "fs-all" && item.group !== filterKey) return false;
    if (!qNorm) return true;
    return normalizeSearch(`${item.title} ${item.sub} ${item.desc} ${item.advice}`).includes(qNorm);
  });
}

export function findNapAmByYear(year) {
  const canChi = getYearCanChi(year);
  if (!canChi) return null;
  const target = normalizeSearch(canChi);
  return (
    FENGSHUI_DICT.find(
      (item) => item.group === "fs-napam" && normalizeSearch(item.sub).includes(target)
    ) || null
  );
}
