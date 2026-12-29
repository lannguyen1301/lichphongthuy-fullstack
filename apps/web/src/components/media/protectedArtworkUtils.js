export const DEFAULT_TILE_GRID = 4;
export const DEFAULT_ASPECT_RATIO = "4 / 3";
export const DEFAULT_WATERMARK_TEXT = "lichphongthuy.vn";

const MIN_TILES = 2;
const MAX_TILES = 12;

function clampTileCount(rawValue, fallback = DEFAULT_TILE_GRID) {
  const parsed = Number.parseInt(String(rawValue ?? ""), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(MIN_TILES, Math.min(MAX_TILES, parsed));
}

/**
 * Chuẩn hóa cấu hình lưới xé mảnh ảnh (`tiles`, mặc định `4×4` = 16 mảnh).
 * Hỗ trợ số nguyên (`4`), mảng (`[4, 4]`), chuỗi (`"4x4"`, `"4×4"`) hoặc object (`{ cols, rows }`).
 */
export function normalizeTileGrid(tiles = DEFAULT_TILE_GRID) {
  if (typeof tiles === "number") {
    const count = clampTileCount(tiles);
    return { cols: count, rows: count };
  }

  if (Array.isArray(tiles) && tiles.length >= 2) {
    return {
      cols: clampTileCount(tiles[0]),
      rows: clampTileCount(tiles[1]),
    };
  }

  if (typeof tiles === "string") {
    const match = /^\s*(\d+)\s*[x×*]\s*(\d+)\s*$/i.exec(tiles);
    if (match) {
      return {
        cols: clampTileCount(match[1]),
        rows: clampTileCount(match[2]),
      };
    }
    const single = Number.parseInt(tiles.trim(), 10);
    if (Number.isFinite(single)) {
      const count = clampTileCount(single);
      return { cols: count, rows: count };
    }
  }

  if (tiles && typeof tiles === "object") {
    return {
      cols: clampTileCount(tiles.cols ?? tiles.columns),
      rows: clampTileCount(tiles.rows),
    };
  }

  return { cols: DEFAULT_TILE_GRID, rows: DEFAULT_TILE_GRID };
}

/**
 * Chuẩn hóa giá trị CSS `aspect-ratio` để khóa cứng khung hình (CLS = 0).
 */
export function normalizeAspectRatio(aspectRatio = DEFAULT_ASPECT_RATIO) {
  if (typeof aspectRatio === "number" && Number.isFinite(aspectRatio) && aspectRatio > 0) {
    return String(aspectRatio);
  }

  if (typeof aspectRatio === "string") {
    const trimmed = aspectRatio.trim();
    if (!trimmed) return DEFAULT_ASPECT_RATIO;

    const ratioMatch = /^(\d+(?:\.\d+)?)\s*[/×x:]\s*(\d+(?:\.\d+)?)$/i.exec(trimmed);
    if (ratioMatch) {
      const w = Number(ratioMatch[1]);
      const h = Number(ratioMatch[2]);
      if (w > 0 && h > 0) {
        return `${w} / ${h}`;
      }
    }

    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
      return String(numeric);
    }
  }

  return DEFAULT_ASPECT_RATIO;
}

/**
 * Hoán vị Fisher-Yates tất định theo seed để thứ tự vẽ các mảnh lên `<canvas>` bị xáo trộn.
 */
export function computeDeterministicShuffle(total, seedText = "lpt-v2") {
  const count = Math.max(0, Math.floor(Number(total) || 0));
  const indices = Array.from({ length: count }, (_, idx) => idx);
  if (count <= 1) return indices;

  let hash = 2166136261;
  const seed = String(seedText || "lpt-v2");
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  const nextRand = () => {
    hash ^= hash << 13;
    hash >>>= 0;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    hash >>>= 0;
    return hash / 4294967296;
  };

  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  return indices;
}

/**
 * Sinh kế hoạch cắt & ghép mảnh ảnh lên `<canvas>` không hở khe sub-pixel.
 */
export function buildTileStitchPlan({
  naturalWidth,
  naturalHeight,
  canvasWidth,
  canvasHeight,
  tiles = DEFAULT_TILE_GRID,
  seed = "lpt-v2",
}) {
  const natW = Math.floor(Number(naturalWidth) || 0);
  const natH = Math.floor(Number(naturalHeight) || 0);
  const dstW = Math.floor(Number(canvasWidth) || 0);
  const dstH = Math.floor(Number(canvasHeight) || 0);

  if (natW <= 0 || natH <= 0 || dstW <= 0 || dstH <= 0) {
    return [];
  }

  const { cols, rows } = normalizeTileGrid(tiles);
  const rawCells = [];

  for (let row = 0; row < rows; row += 1) {
    const sy0 = Math.round((row * natH) / rows);
    const sy1 = Math.round(((row + 1) * natH) / rows);
    const dy0 = Math.round((row * dstH) / rows);
    const dy1 = Math.round(((row + 1) * dstH) / rows);

    for (let col = 0; col < cols; col += 1) {
      const sx0 = Math.round((col * natW) / cols);
      const sx1 = Math.round(((col + 1) * natW) / cols);
      const dx0 = Math.round((col * dstW) / cols);
      const dx1 = Math.round(((col + 1) * dstW) / cols);

      rawCells.push({
        index: row * cols + col,
        row,
        col,
        sx: sx0,
        sy: sy0,
        sw: Math.max(1, sx1 - sx0),
        sh: Math.max(1, sy1 - sy0),
        dx: dx0,
        dy: dy0,
        dw: Math.max(1, dx1 - dx0),
        dh: Math.max(1, dy1 - dy0),
      });
    }
  }

  const order = computeDeterministicShuffle(rawCells.length, seed);
  return order.map((cellIndex) => rawCells[cellIndex]);
}
