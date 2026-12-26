import LunarJs from "lunar-javascript";
import LunarEngine from "./engines/lunar-engine.js";
import SimEngine from "./engines/sim-engine.js";
import KyMonEngine from "./engines/kymon-engine.js";
import PhiTinhEngine from "./engines/phitinh-engine.js";
import DestinyEngine from "./engines/destiny-engine.js";

let _vnLunarPromise = null;
let _readyPromise = null;

const unwrapJson = (mod) => (mod && mod.default ? mod.default : mod);

/**
 * Nạp bất đồng bộ dữ liệu JSON cho các Engine cần bảng tra lớn trên trình duyệt & ESM
 * (Vite / Next.js tự động tách chunk JSON, không làm nặng bundle khởi tạo).
 * Lưu ý: LunarEngine chạy 100% toán học đồng bộ, không cần chờ hàm này.
 */
export async function ensureEnginesReadyAsync() {
  if (SimEngine.isReady() && KyMonEngine.isReady() && PhiTinhEngine.isReady()) {
    return true;
  }

  if (!_readyPromise) {
    _readyPromise = Promise.all([
      SimEngine.isReady()
        ? Promise.resolve(null)
        : Promise.all([
            import("./data/sim-data.json", { with: { type: "json" } }),
            import("./data/iching.json", { with: { type: "json" } }),
          ]),
      KyMonEngine.isReady()
        ? Promise.resolve(null)
        : import("./data/kymon-data.json", { with: { type: "json" } }),
      PhiTinhEngine.isReady()
        ? Promise.resolve(null)
        : import("./data/phitinh-data.json", { with: { type: "json" } }),
    ])
      .then(([simPair, kymonMod, phitinhMod]) => {
        if (simPair) {
          SimEngine.setData(unwrapJson(simPair[0]), unwrapJson(simPair[1]));
        }
        if (kymonMod) {
          KyMonEngine.setData(unwrapJson(kymonMod));
        }
        if (phitinhMod) {
          PhiTinhEngine.setData(unwrapJson(phitinhMod));
        }
        return true;
      })
      .finally(() => {
        _readyPromise = null;
      });
  }

  return _readyPromise;
}

/**
 * Nạp bất đồng bộ gói ESM `@dqcai/vn-lunar` (có cache promise)
 */
export function loadVnLunar() {
  if (!_vnLunarPromise) {
    _vnLunarPromise = import("@dqcai/vn-lunar");
  }
  return _vnLunarPromise;
}

export {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  PhiTinhEngine,
  DestinyEngine,
  LunarJs,
};

export default {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  PhiTinhEngine,
  DestinyEngine,
  LunarJs,
  loadVnLunar,
  ensureEnginesReadyAsync,
};
