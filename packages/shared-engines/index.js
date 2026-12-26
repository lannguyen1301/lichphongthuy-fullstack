const fs = require("fs");
const path = require("path");
const LunarJs = require("lunar-javascript");

const LunarEngine = require("./engines/lunar-engine.js");
const SimEngine = require("./engines/sim-engine.js");
const KyMonEngine = require("./engines/kymon-engine.js");
const PhiTinhEngine = require("./engines/phitinh-engine.js");
const DestinyEngine = require("./engines/destiny-engine.js");

const DATA_DIR = path.join(__dirname, "data");

const _dataCache = new Map();
let _vnLunarPromise = null;
let _enginesReady = false;

/**
 * Đọc và parse file JSON từ thư mục packages/shared-engines/data (có cache RAM)
 * @param {string} fileName - Ví dụ: "sim-data.json", "kymon-data.json", "iching.json", "phitinh-data.json"
 */
function loadEngineData(fileName) {
  const safeName = path.basename(fileName);
  if (_dataCache.has(safeName)) {
    return _dataCache.get(safeName);
  }
  const fullPath = path.join(DATA_DIR, safeName);
  const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  _dataCache.set(safeName, parsed);
  return parsed;
}

/**
 * Nạp một lần toàn bộ JSON data chuẩn vào SimEngine, KyMonEngine và PhiTinhEngine trên Node.js
 */
function ensureEnginesReady() {
  if (_enginesReady && SimEngine.isReady() && KyMonEngine.isReady() && PhiTinhEngine.isReady()) {
    return;
  }
  if (!SimEngine.isReady()) {
    SimEngine.setData(loadEngineData("sim-data.json"), loadEngineData("iching.json"));
  }
  if (!KyMonEngine.isReady()) {
    KyMonEngine.setData(loadEngineData("kymon-data.json"));
  }
  if (!PhiTinhEngine.isReady()) {
    PhiTinhEngine.setData(loadEngineData("phitinh-data.json"));
  }
  _enginesReady = true;
}

/**
 * Nạp bất đồng bộ gói ESM `@dqcai/vn-lunar` (có cache promise)
 */
function loadVnLunar() {
  if (!_vnLunarPromise) {
    _vnLunarPromise = import("@dqcai/vn-lunar");
  }
  return _vnLunarPromise;
}

module.exports = {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  PhiTinhEngine,
  DestinyEngine,
  LunarJs,
  loadVnLunar,
  DATA_DIR,
  loadEngineData,
  ensureEnginesReady,
};
