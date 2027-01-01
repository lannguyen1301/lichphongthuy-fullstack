/**
 * CLI đồng bộ dữ liệu CMS gốc (Văn khấn, Danh nhân, Ngày lễ) vào PostgreSQL theo kiểu Idempotent.
 * - Chỉ thêm các `slug` chưa tồn tại trong DB; TUYỆT ĐỐI KHÔNG ghi đè bản ghi Admin đã chỉnh sửa.
 *
 * Cách chạy:
 *   npm run seed:cms
 *   npm --workspace=apps/api run seed:cms -- --types=prayers,holidays
 */
const env = require("#config/env.js");
const prismaConfig = require("#config/prisma.js");
const { ALL_CMS_TYPES, importDefaultCmsContent } = require("#services/cmsDefaults.service.js");

function parseTypesArg(argv) {
  const flag = argv.find((arg) => arg.startsWith("--types="));
  if (!flag) return ALL_CMS_TYPES;
  const rawList = flag
    .slice("--types=".length)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => ALL_CMS_TYPES.includes(item));
  return rawList.length > 0 ? rawList : ALL_CMS_TYPES;
}

async function main() {
  if (!env.db.isConfigured) {
    console.error(
      "[Seed CMS] LỖI: Chưa cấu hình kết nối PostgreSQL trong apps/api/.env (DB_PASSWORD hoặc DATABASE_URL)."
    );
    process.exit(1);
  }

  const types = parseTypesArg(process.argv.slice(2));
  const summary = await importDefaultCmsContent({ types });
  console.log("[Seed CMS] Đồng bộ dữ liệu gốc hoàn tất (Idempotent):", JSON.stringify(summary));
}

if (require.main === module) {
  main()
    .then(async () => {
      await prismaConfig.disconnectPrisma();
    })
    .catch(async (err) => {
      console.error("[Seed CMS] Thất bại:", err?.message || err);
      await prismaConfig.disconnectPrisma().catch(() => {});
      process.exit(1);
    });
}

module.exports = {
  main,
};
