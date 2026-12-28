let _ichingList = null;
let _ichingBySlug = null;
let _vankhanCatalog = null;
let _vankhanBySlug = null;
let _loadingPromise = null;

const unwrapJson = (mod) => (mod && mod.default ? mod.default : mod);

const ELEMENT_VI_LABELS = Object.freeze({
  metal: "Hành Kim",
  wood: "Hành Mộc",
  water: "Hành Thủy",
  fire: "Hành Hỏa",
  earth: "Hành Thổ",
});

/**
 * Nạp dữ liệu tĩnh 64 Quẻ Kinh Dịch & Văn Khấn bằng dynamic import JSON chuẩn ESM
 * tương thích đồng thời Node 22 (`node --test`), Vite SSR và Next.js 15 Server Components.
 */
export async function ensureSeoDataReady() {
  if (_ichingList && _vankhanCatalog) {
    return {
      iching: _ichingList,
      vankhan: _vankhanCatalog,
    };
  }

  if (!_loadingPromise) {
    _loadingPromise = Promise.all([
      import("./data/iching.json", { with: { type: "json" } }),
      import("./data/vankhan-data.json", { with: { type: "json" } }),
    ])
      .then(([ichingMod, vankhanMod]) => {
        const rawIching = unwrapJson(ichingMod);
        const rawVanKhan = unwrapJson(vankhanMod);

        _ichingList = Array.isArray(rawIching) ? rawIching : [];
        _ichingBySlug = new Map(_ichingList.map((item) => [item.slug, item]));

        const categories = Array.isArray(rawVanKhan?.categories) ? rawVanKhan.categories : [];
        const items = Array.isArray(rawVanKhan?.items) ? rawVanKhan.items : [];
        _vankhanCatalog = {
          version: rawVanKhan?.version || "1.0",
          language: rawVanKhan?.language || "vi",
          categories,
          items,
        };
        _vankhanBySlug = new Map(items.map((item) => [item.slug, item]));

        return {
          iching: _ichingList,
          vankhan: _vankhanCatalog,
        };
      })
      .finally(() => {
        _loadingPromise = null;
      });
  }

  return _loadingPromise;
}

export async function getAllHexagrams() {
  const { iching } = await ensureSeoDataReady();
  return iching;
}

export async function getHexagramBySlug(slug) {
  if (typeof slug !== "string" || !slug.trim()) return null;
  await ensureSeoDataReady();
  return _ichingBySlug.get(slug.trim()) || null;
}

export async function getAdjacentHexagrams(slug) {
  const list = await getAllHexagrams();
  const idx = list.findIndex((item) => item.slug === slug);
  if (idx < 0) return { prev: null, next: null };
  return {
    prev: list[(idx - 1 + list.length) % list.length] || null,
    next: list[(idx + 1) % list.length] || null,
  };
}

export async function getVanKhanCatalog() {
  const { vankhan } = await ensureSeoDataReady();
  return vankhan;
}

export async function getVanKhanBySlug(slug) {
  if (typeof slug !== "string" || !slug.trim()) return null;
  await ensureSeoDataReady();
  return _vankhanBySlug.get(slug.trim()) || null;
}

export function getElementViLabel(elementKey) {
  return ELEMENT_VI_LABELS[String(elementKey || "").toLowerCase()] || "Ngũ Hành";
}

export default {
  ensureSeoDataReady,
  getAllHexagrams,
  getHexagramBySlug,
  getAdjacentHexagrams,
  getVanKhanCatalog,
  getVanKhanBySlug,
  getElementViLabel,
};
