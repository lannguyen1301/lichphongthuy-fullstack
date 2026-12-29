export const FALLBACK_HISTORY_COVER_PATH = "/images/history/fallback-thuy-mac.svg";
export const DEFAULT_QUOTE_TEXT =
  '"Dân ta phải biết sử ta, cho tường gốc tích nước nhà Việt Nam."';
export const DEFAULT_QUOTE_AUTHOR = "- Chủ tịch Hồ Chí Minh -";

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export function buildClientFallbackHistoryPayload(year, month, day) {
  const dayStr = pad2(day);
  const monthStr = pad2(month);
  const yearStr = String(year).padStart(4, "0");
  const iso = `${yearStr}-${monthStr}-${dayStr}`;
  const ddmm = `${dayStr}/${monthStr}`;
  const mmdd = `${monthStr}-${dayStr}`;
  const detailHref = `/lich-ngay/${iso}`;

  return {
    iso,
    year,
    month,
    day,
    ddmm,
    mmdd,
    vnEvents: [],
    intlEvents: [],
    fallbackItem: {
      itemKey: `fallback-${mmdd}`,
      kind: "fallback",
      isInternational: false,
      title: `Sự kiện & Nhân vật lịch sử ngày ${ddmm}`,
      caption: `Sự kiện & Nhân vật lịch sử ngày ${ddmm}`,
      cover: FALLBACK_HISTORY_COVER_PATH,
      isFallbackCover: true,
      detailHref,
      quote: DEFAULT_QUOTE_TEXT,
      quoteAuthor: DEFAULT_QUOTE_AUTHOR,
    },
  };
}
