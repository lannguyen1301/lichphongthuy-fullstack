/**
 * Prisma Database Seed (Chặng 2.1 — Lịch Phong Thủy v2)
 * - Idempotent 100%: chạy lại nhiều lần không phát sinh bản ghi trùng hay lỗi P2002.
 * - Deterministic First (GEMINI.md Mục 3.1): mọi JSON kết quả SIM & Kỳ Môn mẫu đều
 *   được tính trực tiếp từ @lichphongthuy/shared-engines, tuyệt đối không bịa số.
 *
 * Cách chạy: npm run db:seed (từ root hoặc apps/api)
 */
const crypto = require("node:crypto");
const bcrypt = require("bcrypt");
const {
  SimEngine,
  KyMonEngine,
  loadEngineData,
} = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const prismaConfig = require("#config/prisma.js");

// UUID cố định cho các bản ghi con để upsert idempotent 100% qua nhiều lần chạy seed
const SEED_IDS = Object.freeze({
  FAMILY_SPOUSE: "11111111-2222-4333-8444-555555550001",
  FAMILY_CHILD: "11111111-2222-4333-8444-555555550002",
  READING_SIM: "11111111-2222-4333-8444-666666660001",
  READING_KYMON: "11111111-2222-4333-8444-666666660002",
  AI_SESSION_SIM: "11111111-2222-4333-8444-777777770001",
  AI_MSG_USER: "11111111-2222-4333-8444-888888880001",
  AI_MSG_ASSISTANT: "11111111-2222-4333-8444-888888880002",
});

let enginesInitialized = false;

function ensureSharedEnginesLoaded() {
  if (enginesInitialized) return;
  SimEngine.setData(loadEngineData("sim-data.json"), loadEngineData("iching.json"));
  KyMonEngine.setData(loadEngineData("kymon-data.json"));
  enginesInitialized = true;
}

/**
 * Thực thi seed dữ liệu mẫu an toàn, có thể gọi từ CLI hoặc từ Integration Test
 * @param {{ prisma?: import('@prisma/client').PrismaClient, allowProduction?: boolean }} [options]
 */
async function runSeed({ prisma = null, allowProduction = false } = {}) {
  const isProdAllowed =
    allowProduction ||
    process.argv.includes("--allow-production") ||
    String(process.env.ALLOW_PROD_SEED || "").toLowerCase() === "true";

  if (env.isProd && !isProdAllowed) {
    throw new Error(
      "Chặn chạy seed dữ liệu mẫu trên môi trường production (truyền --allow-production nếu thực sự chủ đích)."
    );
  }

  ensureSharedEnginesLoaded();

  const client = prisma || prismaConfig.getPrismaClient();
  const demoPlainPassword =
    (process.env.SEED_DEMO_PASSWORD || "").trim() || "LptDemo@2026!";
  const passwordHash = await bcrypt.hash(demoPlainPassword, env.auth.bcryptSaltRounds);

  // 1. Tính toán kết quả deterministic thực tế từ @lichphongthuy/shared-engines
  const simInput = {
    phone: "0914681913",
    elementSystem: "lac_thu",
    userProfile: {
      dungThan: "Mộc",
      hyThan: "Hỏa",
      kyThan: "Thủy",
      menhElement: "Hỏa",
    },
  };
  const simResult = SimEngine.analyzePhone(simInput.phone, {
    userProfile: simInput.userProfile,
  });

  const kymonInput = {
    year: 2026,
    month: 12,
    day: 26,
    hour: 9,
    minute: 30,
    purpose: "kinh_doanh",
  };
  const kymonFullChart = KyMonEngine.buildChart(kymonInput);
  const kymonSnapshot = {
    isYangDun: kymonFullChart.isYangDun,
    juNumber: kymonFullChart.juNumber,
    solarTerm: kymonFullChart.solarTerm,
    pillars: kymonFullChart.pillars,
    xunLead: kymonFullChart.xunLead,
    zhiFu: kymonFullChart.zhiFu,
    zhiShi: kymonFullChart.zhiShi,
    specialPatterns: kymonFullChart.specialPatterns,
    cellCount: Array.isArray(kymonFullChart.cells) ? kymonFullChart.cells.length : 9,
  };

  // 2. Upsert 2 tài khoản chuẩn: Admin & Demo User
  const adminUser = await client.user.upsert({
    where: { email: "admin@lichphongthuy.local" },
    update: {
      fullName: "Quản Trị Lịch Phong Thủy",
      role: "admin",
      isVerified: true,
      themeElement: "metal",
    },
    create: {
      email: "admin@lichphongthuy.local",
      passwordHash,
      fullName: "Quản Trị Lịch Phong Thủy",
      role: "admin",
      isVerified: true,
      themeElement: "metal",
      birthDate: new Date("1990-02-15T00:00:00.000Z"),
      birthHourKnown: true,
      birthHourKey: "thin",
      gender: "male",
      veganSchedule: {
        dailyFortuneEnabled: true,
        lunarReminderEnabled: true,
        enabled: true,
        mode: "2",
      },
    },
  });

  const demoUser = await client.user.upsert({
    where: { email: "demo@lichphongthuy.local" },
    update: {
      fullName: "Nguyễn Minh An (Demo)",
      role: "user",
      isVerified: true,
      themeElement: "wood",
    },
    create: {
      email: "demo@lichphongthuy.local",
      passwordHash,
      fullName: "Nguyễn Minh An (Demo)",
      role: "user",
      isVerified: true,
      themeElement: "wood",
      birthDate: new Date("1994-06-18T00:00:00.000Z"),
      birthHourKnown: true,
      birthHourKey: "mao",
      gender: "male",
      veganSchedule: {
        dailyFortuneEnabled: true,
        lunarReminderEnabled: true,
        enabled: true,
        mode: "4",
      },
    },
  });

  // 3. Upsert Hồ sơ người thân mẫu (phục vụ Chặng 2.2)
  await client.familyMember.upsert({
    where: { id: SEED_IDS.FAMILY_SPOUSE },
    update: {
      userId: demoUser.id,
      fullName: "Trần Thanh Trúc",
      relation: "Vợ/Chồng",
      birthDate: new Date("1996-09-22T00:00:00.000Z"),
      birthHourKnown: true,
      birthHourKey: "ty_snake",
      gender: "female",
      note: "Đồng hành kinh doanh gia đình",
    },
    create: {
      id: SEED_IDS.FAMILY_SPOUSE,
      userId: demoUser.id,
      fullName: "Trần Thanh Trúc",
      relation: "Vợ/Chồng",
      birthDate: new Date("1996-09-22T00:00:00.000Z"),
      birthHourKnown: true,
      birthHourKey: "ty_snake",
      gender: "female",
      note: "Đồng hành kinh doanh gia đình",
    },
  });

  await client.familyMember.upsert({
    where: { id: SEED_IDS.FAMILY_CHILD },
    update: {
      userId: demoUser.id,
      fullName: "Nguyễn Gia Bảo",
      relation: "Con",
      birthDate: new Date("2022-11-08T00:00:00.000Z"),
      birthHourKnown: false,
      birthHourKey: "unknown",
      gender: "male",
      note: "Xem hướng góc học tập",
    },
    create: {
      id: SEED_IDS.FAMILY_CHILD,
      userId: demoUser.id,
      fullName: "Nguyễn Gia Bảo",
      relation: "Con",
      birthDate: new Date("2022-11-08T00:00:00.000Z"),
      birthHourKnown: false,
      birthHourKey: "unknown",
      gender: "male",
      note: "Xem hướng góc học tập",
    },
  });

  // 4. Upsert Lịch sử tra cứu SIM & Kỳ Môn deterministic (phục vụ Chặng 2.3)
  await client.savedReading.upsert({
    where: { id: SEED_IDS.READING_SIM },
    update: {
      userId: demoUser.id,
      feature: "sim",
      title: "SIM 0914.681.913 — Dụng Thần Mộc/Hỏa",
      inputPayload: simInput,
      resultSnapshot: simResult,
      isPinned: true,
    },
    create: {
      id: SEED_IDS.READING_SIM,
      userId: demoUser.id,
      feature: "sim",
      title: "SIM 0914.681.913 — Dụng Thần Mộc/Hỏa",
      inputPayload: simInput,
      resultSnapshot: simResult,
      isPinned: true,
    },
  });

  await client.savedReading.upsert({
    where: { id: SEED_IDS.READING_KYMON },
    update: {
      userId: demoUser.id,
      feature: "kymon",
      title: `Bàn Kỳ Môn 26/12/2026 09:30 (${kymonSnapshot.isYangDun ? "Dương" : "Âm"} Độn ${kymonSnapshot.juNumber} Cục)`,
      inputPayload: kymonInput,
      resultSnapshot: kymonSnapshot,
      isPinned: false,
    },
    create: {
      id: SEED_IDS.READING_KYMON,
      userId: demoUser.id,
      feature: "kymon",
      title: `Bàn Kỳ Môn 26/12/2026 09:30 (${kymonSnapshot.isYangDun ? "Dương" : "Âm"} Độn ${kymonSnapshot.juNumber} Cục)`,
      inputPayload: kymonInput,
      resultSnapshot: kymonSnapshot,
      isPinned: false,
    },
  });

  // 5. Upsert Phiên hỏi đáp AI trung lập, thực dụng + Cache mẫu (phục vụ Chặng 4)
  const aiAnswerText =
    `Dựa trên kết quả tính toán chuẩn từ SimEngine cho số ${simResult.digits || "0914681913"} ` +
    `(${simResult.carrier || "VinaPhone"}, tổng điểm ${simResult.totalScore}/100 theo Hệ Hậu Thiên Lạc Thư), ` +
    "tổ hợp số có nhịp năng lượng hài hòa cho công việc giao tiếp và quản trị. " +
    "Bạn hoàn toàn không cần đổi SIM tốn kém; có thể kết hợp hình nền điện thoại tông xanh lá/ấm (hành Mộc - Hỏa) " +
    "và giữ thói quen phản hồi tin nhắn rõ ràng, đúng trọng tâm để tối ưu hiệu quả thực tế.";

  const aiSession = await client.aiSession.upsert({
    where: { id: SEED_IDS.AI_SESSION_SIM },
    update: {
      userId: demoUser.id,
      feature: "sim",
      title: "Luận giải thực dụng SIM 0914.681.913",
      contextSnapshot: {
        phone: simResult.digits,
        carrier: simResult.carrier,
        totalScore: simResult.totalScore,
        rawMax: simResult.rawMax,
        primaryHexName: simResult.layers?.iching?.primaryHex?.name || null,
      },
      provider: "ollama",
      modelName: "qwen2.5:7b",
    },
    create: {
      id: SEED_IDS.AI_SESSION_SIM,
      userId: demoUser.id,
      feature: "sim",
      title: "Luận giải thực dụng SIM 0914.681.913",
      contextSnapshot: {
        phone: simResult.digits,
        carrier: simResult.carrier,
        totalScore: simResult.totalScore,
        rawMax: simResult.rawMax,
        primaryHexName: simResult.layers?.iching?.primaryHex?.name || null,
      },
      provider: "ollama",
      modelName: "qwen2.5:7b",
    },
  });

  await client.aiMessage.upsert({
    where: { id: SEED_IDS.AI_MSG_USER },
    update: {
      sessionId: aiSession.id,
      role: "user",
      content: "Số SIM 0914.681.913 này dùng lâu dài cho công việc kinh doanh có ổn không?",
      promptTokens: 38,
      completionTokens: 0,
    },
    create: {
      id: SEED_IDS.AI_MSG_USER,
      sessionId: aiSession.id,
      role: "user",
      content: "Số SIM 0914.681.913 này dùng lâu dài cho công việc kinh doanh có ổn không?",
      promptTokens: 38,
      completionTokens: 0,
    },
  });

  await client.aiMessage.upsert({
    where: { id: SEED_IDS.AI_MSG_ASSISTANT },
    update: {
      sessionId: aiSession.id,
      role: "assistant",
      content: aiAnswerText,
      promptTokens: 210,
      completionTokens: 118,
    },
    create: {
      id: SEED_IDS.AI_MSG_ASSISTANT,
      sessionId: aiSession.id,
      role: "assistant",
      content: aiAnswerText,
      promptTokens: 210,
      completionTokens: 118,
    },
  });

  const cacheInputHash = crypto
    .createHash("sha256")
    .update("seed:v2:sim:0914681913:lac_thu:dungThan=Moc")
    .digest("hex");

  await client.aiResponseCache.upsert({
    where: { inputHash: cacheInputHash },
    update: {
      feature: "sim",
      responseText: aiAnswerText,
      modelName: "qwen2.5:7b",
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    },
    create: {
      feature: "sim",
      inputHash: cacheInputHash,
      responseText: aiAnswerText,
      modelName: "qwen2.5:7b",
      hitCount: 1,
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    },
  });

  // 6. Khởi tạo bản ghi singleton cấu hình vận hành hệ thống (không ghi đè cấu hình đã chỉnh)
  await client.systemSetting.upsert({
    where: { key: "global" },
    update: {},
    create: {
      key: "global",
      aiEnabled: true,
      announcementEnabled: false,
      announcementText: "",
      announcementTone: "info",
    },
  });

  return {
    adminEmail: adminUser.email,
    demoEmail: demoUser.email,
    demoUserId: demoUser.id,
    familyMembersCount: 2,
    savedReadingsCount: 2,
    aiSessionId: aiSession.id,
    cacheInputHash,
  };
}

if (require.main === module) {
  runSeed()
    .then(async (summary) => {
      console.log("[Prisma Seed] Đã khởi tạo dữ liệu mẫu thành công:", JSON.stringify(summary));
      await prismaConfig.disconnectPrisma();
    })
    .catch(async (err) => {
      console.error("[Prisma Seed] Thất bại:", err.message || err);
      await prismaConfig.disconnectPrisma().catch(() => {});
      process.exit(1);
    });
}

module.exports = {
  SEED_IDS,
  runSeed,
};
