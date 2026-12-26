const fs = require("fs");
const path = require("path");

const LunarEngine = require("./engines/lunar-engine.js");
const SimEngine = require("./engines/sim-engine.js");
const KyMonEngine = require("./engines/kymon-engine.js");

const DATA_DIR = path.join(__dirname, "data");

/**
 * Đọc và parse file JSON từ thư mục packages/shared-engines/data
 * @param {string} fileName - Ví dụ: "sim-data.json", "kymon-data.json", "iching.json"
 */
function loadEngineData(fileName) {
  const safeName = path.basename(fileName);
  const fullPath = path.join(DATA_DIR, safeName);
  return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

module.exports = {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  DATA_DIR,
  loadEngineData,
};
