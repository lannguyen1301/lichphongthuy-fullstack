/**
 * ttsTextNormalizer — Bộ chuẩn hóa văn bản thuần hàm (SSR-safe 100%, dùng được cả Server & Client)
 * giúp biến Markdown / HTML / dữ liệu cấu trúc thành kịch bản đọc giọng nói tiếng Việt tự nhiên,
 * ngắt nhịp dấu câu rõ ràng, không đọc vấp ký tự trang trí hay URL.
 */

const HTML_ENTITY_MAP = {
  "&nbsp;": " ",
  "&amp;": " và ",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&mdash;": ", ",
  "&ndash;": ", ",
  "&hellip;": "...",
  "&lt;": " ",
  "&gt;": " ",
};

function decodeHtmlEntities(text) {
  return text.replace(
    /&(?:nbsp|amp|quot|#39|apos|mdash|ndash|hellip|lt|gt);/gi,
    (entity) => HTML_ENTITY_MAP[entity.toLowerCase()] ?? " "
  );
}

function ensureSentenceEnding(chunk, fallbackPunct = ".") {
  const trimmed = String(chunk ?? "").trim();
  if (!trimmed) return "";
  if (/[.!?…:;]$/.test(trimmed)) return trimmed;
  return `${trimmed}${fallbackPunct}`;
}

/**
 * Chuẩn hóa chuỗi thô (Markdown, HTML, URL, ký hiệu trang trí) thành văn bản đọc tự nhiên.
 * @param {string} rawText
 * @returns {string}
 */
export function normalizeTtsText(rawText = "") {
  if (rawText === null || rawText === undefined) return "";
  let text = String(rawText);
  if (!text.trim()) return "";

  text = text.replace(/\r\n?/g, "\n");

  // Loại bỏ block script/style nếu có trong chuỗi HTML
  text = text.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ");
  // Biến các thẻ block thành ngắt đoạn để giữ nhịp nghỉ tự nhiên
  text = text.replace(/<\/?(?:p|div|li|br|h[1-6]|blockquote|section|article|tr)\b[^>]*>/gi, "\n");
  // Loại bỏ toàn bộ HTML tags còn lại
  text = text.replace(/<[^>]+>/g, " ");
  text = decodeHtmlEntities(text);

  // Loại bỏ ghi chú trạng thái dừng stream của AI
  text = text.replace(/_\[\s*Đã dừng[^\]]*\]_/gi, "");

  // Markdown image & link: giữ lại nhãn hiển thị, bỏ URL
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

  // Bỏ URL trần (http/https/www)
  text = text.replace(/\bhttps?:\/\/[^\s<>()]+/gi, " ");
  text = text.replace(/\bwww\.[^\s<>()]+/gi, " ");

  // Bỏ fence code block nhưng giữ nội dung bên trong
  text = text.replace(/```[a-z0-9_-]*\n?([\s\S]*?)```/gi, "$1");

  // Bỏ các dòng trang trí chỉ gồm ký tự kẻ ngang (===, ---, ***, ___, ~~~)
  text = text.replace(/^\s*(?:[-=_~*•·|◆❖★☆]{2,}\s*)+$/gm, "\n");

  // Bỏ tiền tố heading (#..######), blockquote (>), và ký tự đầu dòng danh sách
  text = text.replace(/^\s*#{1,6}\s+/gm, "");
  text = text.replace(/^\s*>\s*/gm, "");
  text = text.replace(/^\s*(?:[-*+•▪◦▸►➤→←])\s+/gm, "");

  // Bỏ định dạng inline Markdown (**bold**, __bold__, *italic*, _italic_, ~~del~~, `code`)
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "$1");
  text = text.replace(/__([^_\n]+)__/g, "$1");
  text = text.replace(/~~([^~\n]+)~~/g, "$1");
  text = text.replace(/`([^`\n]+)`/g, "$1");
  text = text.replace(/(^|[^\wÀ-ỹ])\*([^*\n]+)\*(?=[^\wÀ-ỹ]|$)/g, "$1$2");
  text = text.replace(/(^|[^\wÀ-ỹ])_([^_\n]+)_(?=[^\wÀ-ỹ]|$)/g, "$1$2");

  // Bỏ ký tự trang trí lặp liên tiếp giữa dòng (===, ---, ___, ***, •••, |||)
  text = text.replace(/(?:={2,}|-{2,}|_{2,}|~{2,}|\*{2,}|•{2,}|·{2,}|\|{2,})/g, " ");

  // Chuyển các dấu phân cách trực quan thành nhịp nghỉ phẩy tự nhiên
  text = text.replace(/\s*[•·|→←◆❖★☆]\s*/g, ", ");
  text = text.replace(/\s+[—–]\s+/g, ", ");

  // Bỏ dấu # trước hashtag / số thứ tự dạng #01 để giọng đọc không đọc "thăng"
  text = text.replace(/(^|[\s(,])#(?=[A-Za-zÀ-ỹ0-9])/g, "$1");

  // Dọn ký tự markdown dư lẻ
  text = text.replace(/[*`~^]/g, "");

  // Ghép các dòng/đoạn với nhịp nghỉ dấu câu tự nhiên
  const paragraphs = text
    .split(/\n{2,}/)
    .map((para) => {
      const lines = para
        .split("\n")
        .map((line) => line.replace(/[ \t]+/g, " ").trim())
        .filter(Boolean);

      if (lines.length === 0) return "";
      return lines
        .map((line, idx) =>
          idx < lines.length - 1 ? ensureSentenceEnding(line, ",") : line
        )
        .join(" ");
    })
    .filter(Boolean);

  let result = paragraphs
    .map((para, idx) => (idx < paragraphs.length - 1 ? ensureSentenceEnding(para, ".") : para))
    .join(" ");

  // Dọn dấu câu trùng lặp và khoảng trắng thừa
  result = result
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;:])\s*([,.;:!?])/g, "$2")
    .replace(/,\s*,+/g, ", ")
    .replace(/\.{4,}/g, "...")
    .replace(/\.{2}(?!\.)/g, ".")
    .replace(/^[,;:\s]+/, "")
    .replace(/[,;\s]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return result;
}

/**
 * Ghép nhiều phần nội dung (chuỗi hoặc object `{ heading/label, text/body/content, items }`)
 * thành một kịch bản đọc liên mạch, có nhịp nghỉ dấu câu rõ ràng giữa từng đoạn.
 * @param {string|Array<string|object|Array>} sections
 * @param {{ separator?: string }} [options]
 * @returns {string}
 */
export function buildReadableNarration(sections, { separator = " " } = {}) {
  if (!sections) return "";
  if (typeof sections === "string") {
    return normalizeTtsText(sections);
  }

  const list = Array.isArray(sections) ? sections : [sections];
  const segments = [];

  for (const entry of list) {
    if (!entry) continue;

    if (Array.isArray(entry)) {
      const nested = buildReadableNarration(entry, { separator });
      if (nested) segments.push(nested);
      continue;
    }

    if (typeof entry === "string") {
      const cleaned = normalizeTtsText(entry);
      if (cleaned) segments.push(cleaned);
      continue;
    }

    if (typeof entry === "object") {
      const rawHeading = entry.heading ?? entry.label ?? entry.title ?? "";
      const heading = normalizeTtsText(rawHeading).replace(/[:.,;]+$/, "");

      const bodyParts = [];
      const rawBody = entry.text ?? entry.body ?? entry.content ?? "";
      if (Array.isArray(rawBody)) {
        const joinedBody = buildReadableNarration(rawBody, { separator });
        if (joinedBody) bodyParts.push(joinedBody);
      } else if (rawBody) {
        const cleanedBody = normalizeTtsText(rawBody);
        if (cleanedBody) bodyParts.push(cleanedBody);
      }

      if (Array.isArray(entry.items) && entry.items.length > 0) {
        const cleanedItems = entry.items
          .map((item) => normalizeTtsText(item))
          .filter(Boolean)
          .map((item) => ensureSentenceEnding(item, "."));
        if (cleanedItems.length > 0) {
          bodyParts.push(cleanedItems.join(" "));
        }
      }

      const body = bodyParts.join(" ").trim();
      if (heading && body) {
        segments.push(`${heading}: ${body}`);
      } else if (body) {
        segments.push(body);
      } else if (heading) {
        segments.push(heading);
      }
    }
  }

  return segments
    .filter(Boolean)
    .map((seg, idx) => (idx < segments.length - 1 ? ensureSentenceEnding(seg, ".") : seg))
    .join(separator)
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Chia văn bản dài thành các đoạn câu ngắn (<= maxChunkLength) để tránh lỗi trình duyệt
 * Chrome/Safari tự cắt giọng Web Speech API khi đọc bài dài (Văn khấn, Tiểu sử, Quẻ).
 * @param {string} cleanedText
 * @param {number} [maxChunkLength=220]
 * @returns {string[]}
 */
export function splitNarrationIntoChunks(cleanedText = "", maxChunkLength = 220) {
  const text = normalizeTtsText(cleanedText);
  if (!text) return [];
  if (text.length <= maxChunkLength) return [text];

  const sentences = text
    .split(/(?<=[.!?…;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  let buffer = "";

  const pushOversized = (sentence) => {
    const clauses = sentence
      .split(/(?<=[:,])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);
    let localBuf = "";
    for (const clause of clauses) {
      if (!localBuf) {
        localBuf = clause;
      } else if (localBuf.length + 1 + clause.length <= maxChunkLength) {
        localBuf = `${localBuf} ${clause}`;
      } else {
        chunks.push(localBuf);
        localBuf = clause;
      }
    }
    if (localBuf) chunks.push(localBuf);
  };

  for (const sentence of sentences) {
    if (sentence.length > maxChunkLength) {
      if (buffer) {
        chunks.push(buffer);
        buffer = "";
      }
      pushOversized(sentence);
      continue;
    }

    if (!buffer) {
      buffer = sentence;
    } else if (buffer.length + 1 + sentence.length <= maxChunkLength) {
      buffer = `${buffer} ${sentence}`;
    } else {
      chunks.push(buffer);
      buffer = sentence;
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks;
}

/**
 * Ước lượng thời lượng đọc tiếng Việt (thuần hàm, an toàn SSR).
 * @param {string} cleanedText
 * @returns {string}
 */
export function estimateNarrationDuration(cleanedText = "") {
  const words = String(cleanedText || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (!words) return "";
  const totalSeconds = Math.max(10, Math.round((words / 155) * 60));
  if (totalSeconds < 60) {
    return `~${totalSeconds} giây`;
  }
  const minutes = Math.max(1, Math.round(totalSeconds / 60));
  return `~${minutes} phút`;
}
