const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const express = require("express");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const asyncHandler = require("#utils/asyncHandler.js");
const ApiError = require("#utils/ApiError.js");
const notFoundHandler = require("#middlewares/notFound.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");
const healthRepository = require("#repositories/health.repository.js");
const userRepository = require("#repositories/user.repository.js");
const { SEED_IDS, runSeed } = require("../prisma/seed.js");

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
      });
    });
  });
}

function closeTestServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

test("1. PrismaClient Singleton, chuẩn hóa @db.Date & errorHandler ánh xạ chuẩn mã lỗi Prisma (P2002, P2003, P2023)", async () => {
  // 1a. Kiểm chứng Singleton & vòng đời disconnectPrisma()
  const clientA = prismaConfig.getPrismaClient();
  const clientB = prismaConfig.getPrismaClient();
  assert.equal(clientA, clientB, "getPrismaClient() phải trả về cùng một instance singleton");
  assert.equal(typeof clientA.user.findUnique, "function");
  assert.equal(typeof clientA.familyMember.findMany, "function");
  assert.equal(typeof clientA.savedReading.findMany, "function");
  assert.equal(typeof clientA.aiSession.findMany, "function");
  assert.equal(typeof clientA.aiMessage.findMany, "function");
  assert.equal(typeof clientA.aiResponseCache.findUnique, "function");

  await prismaConfig.disconnectPrisma();
  const clientC = prismaConfig.getPrismaClient();
  assert.notEqual(clientC, clientA, "Sau disconnectPrisma(), lần gọi mới phải khởi tạo lại client sạch");
  await prismaConfig.disconnectPrisma();

  // 1b. Kiểm chứng chuẩn hóa @db.Date (UTC midnight -> YYYY-MM-DD) không bị lệch múi giờ
  assert.equal(
    userRepository.formatDateOnly(new Date("1994-06-18T00:00:00.000Z")),
    "1994-06-18"
  );
  assert.equal(userRepository.formatDateOnly("1996-09-22"), "1996-09-22");
  assert.equal(userRepository.formatDateOnly(null), null);

  // 1c. Kiểm chứng helpers nhận diện mã lỗi Prisma + PostgreSQL
  assert.equal(prismaConfig.isUniqueConstraintError({ code: "P2002" }), true);
  assert.equal(prismaConfig.isUniqueConstraintError({ code: "23505" }), true);
  assert.equal(prismaConfig.isForeignKeyConstraintError({ code: "P2003" }), true);
  assert.equal(prismaConfig.isInvalidIdentifierError({ code: "P2023" }), true);
  assert.equal(prismaConfig.isRecordNotFoundError({ code: "P2025" }), true);

  // 1d. Kiểm chứng errorHandler ánh xạ P2002 (409), P2003 (400), P2023 (400)
  const app = express();
  app.get(
    "/p2002",
    asyncHandler(async () => {
      const err = new Error("Unique constraint failed on the fields: (`email`)");
      err.code = "P2002";
      throw err;
    })
  );
  app.get(
    "/p2003",
    asyncHandler(async () => {
      const err = new Error("Foreign key constraint failed");
      err.code = "P2003";
      throw err;
    })
  );
  app.get(
    "/p2023",
    asyncHandler(async () => {
      const err = new Error("Inconsistent column data: Error creating UUID");
      err.code = "P2023";
      throw err;
    })
  );
  app.use(notFoundHandler);
  app.use(errorHandler);

  const { server, baseUrl } = await startTestServer(app);
  try {
    const r2002 = await fetch(`${baseUrl}/p2002`);
    const b2002 = await r2002.json();
    assert.equal(r2002.status, 409);
    assert.equal(b2002.meta.code, "DB_UNIQUE_VIOLATION");

    const r2003 = await fetch(`${baseUrl}/p2003`);
    const b2003 = await r2003.json();
    assert.equal(r2003.status, 400);
    assert.equal(b2003.meta.code, "DB_FOREIGN_KEY_VIOLATION");

    const r2023 = await fetch(`${baseUrl}/p2023`);
    const b2023 = await r2023.json();
    assert.equal(r2023.status, 400);
    assert.equal(b2023.meta.code, "DB_INVALID_TEXT_REPRESENTATION");
  } finally {
    await closeTestServer(server);
  }
});

test(
  "2. PostgreSQL 18 + Prisma ORM: Đồng bộ đủ 8 Bảng + 5 Enums, CHECK/Triggers, P2025 graceful null & ON DELETE CASCADE / SET NULL",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const prisma = prismaConfig.getPrismaClient();
    const uniqueSuffix = crypto.randomUUID();
    const testEmail = `prisma_pg18_${uniqueSuffix}@test.lichphongthuy.local`;
    const cacheHash = crypto
      .createHash("sha256")
      .update(`prisma_cache_${uniqueSuffix}`)
      .digest("hex");

    let createdUserId = null;
    let orphanAiSessionId = null;
    let createdCacheId = null;

    try {
      // 2a. Ping PostgreSQL 18 qua Prisma $queryRaw
      const health = await healthRepository.pingDatabase();
      assert.equal(health.databaseName, env.db.database);
      assert.equal(String(health.serverVersion).startsWith("18"), true);

      // 2b. Kiểm tra P2025 trên UUID không tồn tại -> Repository trả null thay vì crash 500
      const missingUuid = crypto.randomUUID();
      assert.equal(await userRepository.markEmailVerified(missingUuid), null);
      assert.equal(await userRepository.updatePasswordHash(missingUuid, "hash"), null);

      // 2c. CHECK constraint chk_users_email_lower dưới PostgreSQL 18 vẫn bảo vệ chặt ở tầng DB
      await assert.rejects(
        () =>
          userRepository.createUser({
            email: `UPPER_${uniqueSuffix}@test.lichphongthuy.local`,
            passwordHash: "$2b$04$abcdefghijklmnopqrstuv1234567890123456789012345678901",
            fullName: "Vi Phạm Check Email Lower",
          }),
        /chk_users_email_lower/
      );

      // 2d. Tạo User hợp lệ & kiểm tra P2002 khi trùng email
      const createdUser = await userRepository.createUser({
        email: testEmail,
        passwordHash: "$2b$04$abcdefghijklmnopqrstuv1234567890123456789012345678901",
        fullName: "Kiểm Thử Prisma 8 Bảng",
        themeElement: "fire",
      });
      createdUserId = createdUser.id;
      assert.equal(createdUser.theme_element, "fire");
      assert.equal(createdUser.role, "user");

      await assert.rejects(
        async () => {
          await userRepository.createUser({
            email: testEmail,
            passwordHash: "$2b$04$abcdefghijklmnopqrstuv1234567890123456789012345678901",
            fullName: "Trùng Email",
          });
        },
        (err) => err && err.code === "P2002"
      );

      // 2e. Ghi dữ liệu qua các bảng mới của Chặng 2–4: family_members, saved_readings, ai_sessions, ai_messages, ai_response_cache
      const member = await prisma.familyMember.create({
        data: {
          userId: createdUserId,
          fullName: "Người Thân Kiểm Thử",
          relation: "Con",
          birthDate: new Date("2020-05-12T00:00:00.000Z"),
          birthHourKnown: true,
          birthHourKey: "ngo",
          gender: "female",
        },
      });
      assert.equal(member.gender, "female");

      const reading = await prisma.savedReading.create({
        data: {
          userId: createdUserId,
          feature: "phitinh",
          title: "Phi Tinh Cửu Vận Nhà Hướng Nam",
          inputPayload: { period: 9, facing: "Nam" },
          resultSnapshot: { period: 9, mountainStar: 9, waterStar: 9 },
          isPinned: true,
        },
      });
      assert.equal(reading.feature, "phitinh");

      const session = await prisma.aiSession.create({
        data: {
          userId: createdUserId,
          feature: "bazi",
          title: "Phiên Hỏi Đáp Bát Tự",
          contextSnapshot: { dayMaster: "Giáp Mộc" },
          provider: "ollama",
          modelName: "qwen2.5:7b",
          messages: {
            create: [
              {
                role: "system",
                content: "Luận giải trung lập dựa trên JSON Engine.",
              },
              {
                role: "user",
                content: "Nhật chủ Giáp Mộc hợp màu bàn làm việc nào?",
                promptTokens: 20,
              },
            ],
          },
        },
        include: { messages: true },
      });
      orphanAiSessionId = session.id;
      assert.equal(session.messages.length, 2);

      const cacheRow = await prisma.aiResponseCache.create({
        data: {
          feature: "iching",
          inputHash: cacheHash,
          responseText: "Quẻ Địa Sơn Khiêm: Khiêm cung tự tại, giữ nhịp bền bỉ.",
          modelName: "qwen2.5:7b",
          hitCount: 2,
          expiresAt: new Date(Date.now() + 3600 * 1000),
        },
      });
      createdCacheId = cacheRow.id;
      assert.equal(cacheRow.hitCount, 2);

      // 2f. Xóa User -> family_members & saved_readings bị CASCADE xóa sạch;
      // riêng ai_sessions được ON DELETE SET NULL giữ lại với userId === null!
      await prisma.user.delete({ where: { id: createdUserId } });
      createdUserId = null;

      const remainingMember = await prisma.familyMember.findUnique({
        where: { id: member.id },
      });
      const remainingReading = await prisma.savedReading.findUnique({
        where: { id: reading.id },
      });
      const retainedSession = await prisma.aiSession.findUnique({
        where: { id: orphanAiSessionId },
      });

      assert.equal(remainingMember, null, "family_members phải tự xóa theo ON DELETE CASCADE");
      assert.equal(remainingReading, null, "saved_readings phải tự xóa theo ON DELETE CASCADE");
      assert.notEqual(retainedSession, null, "ai_sessions phải được giữ lại khi xóa user");
      assert.equal(retainedSession.userId, null, "ai_sessions.user_id phải chuyển về NULL");

      // Xóa ai_sessions -> ai_messages con phải tự xóa theo ON DELETE CASCADE
      await prisma.aiSession.delete({ where: { id: orphanAiSessionId } });
      orphanAiSessionId = null;
      const remainingMsgs = await prisma.aiMessage.count({
        where: { sessionId: session.id },
      });
      assert.equal(remainingMsgs, 0, "ai_messages phải tự xóa khi xóa ai_sessions");
    } finally {
      if (createdUserId) {
        await prisma.user.delete({ where: { id: createdUserId } }).catch(() => {});
      }
      if (orphanAiSessionId) {
        await prisma.aiSession.delete({ where: { id: orphanAiSessionId } }).catch(() => {});
      }
      if (createdCacheId) {
        await prisma.aiResponseCache.delete({ where: { id: createdCacheId } }).catch(() => {});
      }
      await db.closePool();
    }
  }
);

test(
  "3. PostgreSQL 18 + Prisma Interactive Transaction: commitAndThrow giữ lại dữ liệu đã COMMIT, throw thường ROLLBACK & Seed chạy Idempotent 100%",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const prisma = prismaConfig.getPrismaClient();
    const txEmail = `prisma_tx_${crypto.randomUUID()}@test.lichphongthuy.local`;
    let txUserId = null;

    try {
      const user = await userRepository.createUser({
        email: txEmail,
        passwordHash: "$2b$04$abcdefghijklmnopqrstuv1234567890123456789012345678901",
        fullName: "Kiểm Thử Transaction Prisma",
      });
      txUserId = user.id;

      // 3a. Throw lỗi trực tiếp bên trong runInTransaction -> phải ROLLBACK thay đổi
      await assert.rejects(
        () =>
          prismaConfig.runInTransaction(async (tx) => {
            await userRepository.markEmailVerified(txUserId, tx);
            throw ApiError.badRequest("Cố ý hủy giao dịch", { code: "ABORT_TX" });
          }),
        (err) => err instanceof ApiError && err.code === "ABORT_TX"
      );

      const afterRollback = await userRepository.findById(txUserId);
      assert.equal(afterRollback.is_verified, false, "Throw trực tiếp phải ROLLBACK is_verified về false");

      // 3b. Dùng commitAndThrow -> phải COMMIT thay đổi xuống PostgreSQL 18 rồi mới ném lỗi ra ngoài
      await assert.rejects(
        () =>
          prismaConfig.runInTransaction(async (tx) => {
            await userRepository.markEmailVerified(txUserId, tx);
            return prismaConfig.commitAndThrow(
              ApiError.unauthorized("Thu hồi và commit xong mới ném 401", {
                code: "COMMIT_THEN_THROW",
              })
            );
          }),
        (err) => err instanceof ApiError && err.code === "COMMIT_THEN_THROW"
      );

      const afterCommitThrow = await userRepository.findById(txUserId);
      assert.equal(
        afterCommitThrow.is_verified,
        true,
        "commitAndThrow bắt buộc phải COMMIT thay đổi trước khi ném ApiError"
      );

      // 3c. Kiểm chứng prisma/seed.js chạy 2 lần liên tiếp hoàn toàn Idempotent & chứa kết quả thật từ shared-engines
      const seedRun1 = await runSeed({ prisma });
      const seedRun2 = await runSeed({ prisma });

      assert.equal(seedRun1.demoUserId, seedRun2.demoUserId);
      assert.equal(seedRun1.aiSessionId, seedRun2.aiSessionId);

      const demoWithRelations = await prisma.user.findUnique({
        where: { email: "demo@lichphongthuy.local" },
        include: {
          familyMembers: true,
          savedReadings: true,
          aiSessions: {
            include: { messages: true },
          },
        },
      });

      assert.notEqual(demoWithRelations, null);
      assert.equal(demoWithRelations.isVerified, true);
      assert.equal(demoWithRelations.familyMembers.length >= 2, true);

      const seededSimReading = demoWithRelations.savedReadings.find(
        (r) => r.id === SEED_IDS.READING_SIM
      );
      const seededKymonReading = demoWithRelations.savedReadings.find(
        (r) => r.id === SEED_IDS.READING_KYMON
      );
      assert.notEqual(seededSimReading, null);
      assert.equal(seededSimReading.resultSnapshot.digits, "0914681913");
      assert.equal(typeof seededSimReading.resultSnapshot.totalScore, "number");
      assert.notEqual(seededKymonReading, null);
      assert.equal(seededKymonReading.resultSnapshot.cellCount, 9);
    } finally {
      if (txUserId) {
        await prisma.user.delete({ where: { id: txUserId } }).catch(() => {});
      }
      await db.closePool();
    }
  }
);
