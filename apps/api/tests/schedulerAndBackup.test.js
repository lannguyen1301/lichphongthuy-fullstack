const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");

process.env.NODE_ENV = "test";

const { LunarEngine } = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const db = require("#config/db.js");
const mailService = require("#services/mail.service.js");
const emailQueue = require("#queues/email.queue.js");
const emailWorker = require("#queues/email.worker.js");
const scheduler = require("#queues/scheduler.js");
const reminderService = require("#services/reminder.service.js");
const backupService = require("#services/backup.service.js");
const userRepository = require("#repositories/user.repository.js");
const refreshTokenRepository = require("#repositories/refreshToken.repository.js");
const emailVerificationRepository = require("#repositories/emailVerification.repository.js");

const pad2 = (n) => String(n ?? 0).padStart(2, "0");

/**
 * Tìm một ngày Dương lịch thỏa điều kiện Âm lịch deterministic từ LunarEngine
 * để kiểm chứng chính xác Tháng Đủ (30 ngày) và Tháng Thiếu (29 ngày).
 */
function findSolarDateMatchingLunar(predicate, startYear = 2026) {
  for (let y = startYear; y <= startYear + 1; y += 1) {
    for (let m = 1; m <= 12; m += 1) {
      const daysInSolarMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
      for (let d = 1; d <= daysInSolarMonth; d += 1) {
        const lunar = LunarEngine.convertSolar2Lunar(d, m, y);
        if (predicate(lunar)) {
          return {
            year: y,
            month: m,
            day: d,
            isoDate: `${y}-${pad2(m)}-${pad2(d)}`,
            lunar,
          };
        }
      }
    }
  }
  throw new Error("Không tìm thấy ngày Âm lịch thỏa điều kiện kiểm thử");
}

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/**
 * Mock in-memory store cho userRepository.findVerifiedUsersBatch + token cleanup repositories
 */
function installMockReminderRepositories(initialUsers = []) {
  const sortedUsers = [...initialUsers].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const state = {
    users: sortedUsers,
    refreshTokens: [],
    emailVerifications: [],
    batchCalls: 0,
  };

  const originals = {
    findVerifiedUsersBatch: userRepository.findVerifiedUsersBatch,
    deleteExpiredRefresh: refreshTokenRepository.deleteExpiredBefore,
    deleteExpiredVerify: emailVerificationRepository.deleteExpiredBefore,
  };

  userRepository.findVerifiedUsersBatch = async ({ afterId = null, limit = 200 } = {}) => {
    state.batchCalls += 1;
    const verified = state.users.filter((u) => u.is_verified === true);
    const filtered = afterId
      ? verified.filter((u) => String(u.id).localeCompare(String(afterId)) > 0)
      : verified;
    return filtered.slice(0, limit).map((u) => structuredClone(u));
  };

  refreshTokenRepository.deleteExpiredBefore = async (cutoffDate) => {
    const cutoffMs = new Date(cutoffDate).getTime();
    const beforeLen = state.refreshTokens.length;
    state.refreshTokens = state.refreshTokens.filter(
      (t) => new Date(t.expires_at).getTime() >= cutoffMs
    );
    return beforeLen - state.refreshTokens.length;
  };

  emailVerificationRepository.deleteExpiredBefore = async (cutoffDate) => {
    const cutoffMs = new Date(cutoffDate).getTime();
    const beforeLen = state.emailVerifications.length;
    state.emailVerifications = state.emailVerifications.filter(
      (v) => new Date(v.expires_at).getTime() >= cutoffMs
    );
    return beforeLen - state.emailVerifications.length;
  };

  function restore() {
    userRepository.findVerifiedUsersBatch = originals.findVerifiedUsersBatch;
    refreshTokenRepository.deleteExpiredBefore = originals.deleteExpiredRefresh;
    emailVerificationRepository.deleteExpiredBefore = originals.deleteExpiredVerify;
  }

  return { state, restore };
}

test("1. LunarEngine UMD hoạt động trực tiếp trên Node.js và resolveTargetSolarDate chuẩn xác theo múi giờ Asia/Ho_Chi_Minh", () => {
  assert.equal(typeof LunarEngine.getFullDayInfo, "function");
  assert.equal(typeof LunarEngine.convertSolar2Lunar, "function");
  assert.equal(typeof LunarEngine.convertLunar2Solar, "function");
  assert.equal(typeof LunarEngine.getNapAm, "function");

  // 23:30 UTC ngày 22/12/2026 chính là 06:30 sáng ngày 23/12/2026 tại Việt Nam (GMT+7)
  const utcLateNight = new Date("2026-12-22T23:30:00.000Z");
  const vnToday = reminderService.resolveTargetSolarDate({
    baseDate: utcLateNight,
    offsetDays: 0,
    timeZone: "Asia/Ho_Chi_Minh",
  });
  assert.equal(vnToday.isoDate, "2026-12-23");

  // Kiểm tra cộng offsetDays = 1 qua ranh giới cuối năm (31/12/2026 -> 01/01/2027)
  const newYearTarget = reminderService.resolveTargetSolarDate({
    baseDate: "2026-12-31",
    offsetDays: 1,
    timeZone: "Asia/Ho_Chi_Minh",
  });
  assert.equal(newYearTarget.isoDate, "2027-01-01");
  assert.equal(newYearTarget.dmyText, "01/01/2027");

  const snap = reminderService.buildDaySnapshot(vnToday);
  assert.equal(snap.lunarDay, 15);
  assert.equal(snap.lunarMonth, 11);
  assert.equal(snap.dayCanChiFull.includes("Năm Bính Ngọ"), true);
});

test("2. Cronjob Nhắc thời vận mỗi sáng (runDailyFortuneJob): phân trang theo lô, cá nhân hóa trung lập theo birth_date, chống XSS & chống gửi trùng jobId", async () => {
  const mockUsers = [
    {
      id: "00000000-0000-4000-8000-000000000001",
      email: "unverified@example.com",
      full_name: "Chưa Xác Thực",
      is_verified: false,
      birth_date: "1996-05-10",
      vegan_schedule: null,
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      email: "optout@example.com",
      full_name: "Đã Tắt Thời Vận",
      is_verified: true,
      birth_date: "1995-08-20",
      vegan_schedule: { dailyFortuneEnabled: false },
    },
    {
      id: "00000000-0000-4000-8000-000000000003",
      email: "user.profile@example.com",
      full_name: 'Nguyễn <script>alert("xss")</script> Minh',
      is_verified: true,
      birth_date: "1992-04-15",
      vegan_schedule: null,
    },
    {
      id: "00000000-0000-4000-8000-000000000004",
      email: "user.nobirth@example.com",
      full_name: "Trần Thu Hà",
      is_verified: true,
      birth_date: null,
      vegan_schedule: { enabled: true, mode: "4" },
    },
    {
      id: "00000000-0000-4000-8000-000000000005",
      email: "user.third@example.com",
      full_name: "Lê Quốc Bảo",
      is_verified: true,
      birth_date: "1990-10-10",
      vegan_schedule: null,
    },
  ];

  const repoMock = installMockReminderRepositories(mockUsers);
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();
  emailWorker.startEmailWorker({ driver: "memory" });

  try {
    // Chạy với batchSize = 2 để kiểm tra vòng lặp cursor pagination qua 4 user đã verify
    const firstRun = await reminderService.runDailyFortuneJob({
      baseDate: "2026-12-26",
      offsetDays: 0,
      batchSize: 2,
    });

    await emailQueue.waitForEmailQueueIdle();

    assert.equal(firstRun.targetDate, "2026-12-26");
    assert.equal(firstRun.scannedUsers, 4); // Bỏ qua user is_verified = false
    assert.equal(firstRun.skippedOptOutCount, 1); // Tôn trọng dailyFortuneEnabled = false
    assert.equal(firstRun.enqueuedCount, 3);
    assert.equal(firstRun.deduplicatedCount, 0);
    assert.equal(repoMock.state.batchCalls >= 2, true);

    const outbox = mailService.getOutbox();
    assert.equal(outbox.length, 3);

    const xssUserMail = outbox.find((m) => m.to === "user.profile@example.com");
    assert.equal(xssUserMail.category, "daily_fortune");
    assert.equal(xssUserMail.subject.includes("Thời vận ngày mới"), true);
    assert.equal(xssUserMail.html.includes("<script>"), false);
    assert.equal(
      xssUserMail.html.includes("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"),
      true
    );
    // User có birth_date 1992 (Nhâm Thân) -> phải có luận giải tuổi Nhâm Thân từ LunarEngine
    assert.equal(xssUserMail.text.includes("Nhâm Thân"), true);

    const noBirthMail = outbox.find((m) => m.to === "user.nobirth@example.com");
    assert.equal(noBirthMail.text.includes("Hồ sơ Bản mệnh"), true);

    // Chạy lại lần 2 trong cùng ngày -> deduplicate 100%, không gửi trùng email nào
    const secondRun = await reminderService.runDailyFortuneJob({
      baseDate: "2026-12-26",
      offsetDays: 0,
      batchSize: 2,
    });
    await emailQueue.waitForEmailQueueIdle();

    assert.equal(secondRun.enqueuedCount, 0);
    assert.equal(secondRun.deduplicatedCount, 3);
    assert.equal(mailService.getOutbox().length, 3);

    // Kiểm chứng chuẩn hóa custom jobId cho BullMQ v6 (không được chứa dấu ":")
    assert.equal(
      emailQueue.normalizeCustomJobId("fortune:2026-12-26:abc"),
      "fortune_2026-12-26_abc"
    );
  } finally {
    repoMock.restore();
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();
  }
});

test("3. Cronjob Nhắc Rằm / Mùng 1 / Ăn chay lúc 20:00 tối hôm trước (offsetDays = 1): gộp trùng Rằm/Mùng 1 và quy chiếu chuẩn Tháng Thiếu 29 ngày & Tháng Đủ 30 ngày", async () => {
  const mockUsers = [
    {
      id: "00000000-0000-4000-8000-000000000011",
      email: "default.user@example.com",
      full_name: "Người Dùng Mặc Định",
      is_verified: true,
      vegan_schedule: null, // Mặc định chỉ nhắc Mùng 1 & Rằm
    },
    {
      id: "00000000-0000-4000-8000-000000000012",
      email: "tutrai.user@example.com",
      full_name: "Phật Tử Tứ Trai",
      is_verified: true,
      vegan_schedule: { enabled: true, mode: "4" }, // [1, 14, 15, 30] hoặc [1, 14, 15, 29] khi tháng thiếu
    },
    {
      id: "00000000-0000-4000-8000-000000000013",
      email: "thaptrai.user@example.com",
      full_name: "Phật Tử Thập Trai",
      is_verified: true,
      vegan_schedule: { enabled: true, mode: "10" },
    },
    {
      id: "00000000-0000-4000-8000-000000000014",
      email: "muted.lunar@example.com",
      full_name: "Đã Tắt Nhắc Âm Lịch",
      is_verified: true,
      vegan_schedule: { lunarReminderEnabled: false, enabled: true, mode: "10" },
    },
  ];

  const repoMock = installMockReminderRepositories(mockUsers);
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();
  emailWorker.startEmailWorker({ driver: "memory" });

  try {
    // 3a. Tối 22/12/2026 (20:00) chạy với offsetDays = 1 -> nhắc cho ngày mai 23/12/2026 (Rằm 15/11 ÂL)
    const ramEveRes = await reminderService.runLunarReminderJob({
      baseDate: "2026-12-22",
      offsetDays: 1,
    });
    await emailQueue.waitForEmailQueueIdle();

    assert.equal(ramEveRes.targetDate, "2026-12-23");
    assert.equal(ramEveRes.isAdvanceNotice, true);
    assert.equal(ramEveRes.lunarDay, 15);
    // Cả 3 user bật nhắc đều chỉ nhận đúng 1 email "ram" (không bị gửi chồng thêm mail "vegan")
    assert.equal(ramEveRes.enqueuedCount, 3);

    const ramMails = mailService.getOutbox();
    assert.equal(ramMails.length, 3);
    assert.equal(ramMails[0].html.includes("Nhắc trước cho ngày mai"), true);
    const tuTraiRamMail = ramMails.find((m) => m.to === "tutrai.user@example.com");
    assert.equal(tuTraiRamMail.meta.reminderType, "ram");
    assert.equal(tuTraiRamMail.text.includes("Tứ trai"), true);

    // 3b. Tìm một ngày 29 Âm lịch của Tháng Thiếu (!isFullMonth) -> chạy tối hôm trước (offsetDays = 1)
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();

    const shortMonth29 = findSolarDateMatchingLunar(
      (l) => l.isFullMonth === false && l.lunarDay === 29
    );
    const eveOfShort29 = shiftIsoDate(shortMonth29.isoDate, -1);

    const shortRes = await reminderService.runLunarReminderJob({
      baseDate: eveOfShort29,
      offsetDays: 1,
    });
    await emailQueue.waitForEmailQueueIdle();

    assert.equal(shortRes.isFullMonth, false);
    assert.equal(shortRes.lunarDay, 29);
    // User mặc định không ăn chay ngày 29; Tứ trai (30 -> lùi về 29) & Thập trai đều khớp!
    assert.equal(shortRes.enqueuedCount, 2);
    const shortRecipients = mailService
      .getOutbox()
      .map((m) => m.to)
      .sort();
    assert.deepEqual(shortRecipients, ["thaptrai.user@example.com", "tutrai.user@example.com"]);

    // 3c. Tìm một ngày 29 Âm lịch của Tháng Đủ (isFullMonth === true):
    // Tứ trai ăn ngày 30 (KHÔNG ăn ngày 29), còn Thập trai có ngày 29 nên chỉ Thập trai nhận mail!
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();

    const fullMonth29 = findSolarDateMatchingLunar(
      (l) => l.isFullMonth === true && l.lunarDay === 29
    );
    const eveOfFull29 = shiftIsoDate(fullMonth29.isoDate, -1);

    const full29Res = await reminderService.runLunarReminderJob({
      baseDate: eveOfFull29,
      offsetDays: 1,
    });
    await emailQueue.waitForEmailQueueIdle();

    assert.equal(full29Res.isFullMonth, true);
    assert.equal(full29Res.lunarDay, 29);
    assert.equal(full29Res.enqueuedCount, 1);
    assert.equal(mailService.getOutbox()[0].to, "thaptrai.user@example.com");

    // 3d. Ngày bình thường (mùng 5 Âm lịch) -> không ai bị gửi nhầm
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();

    const normalLunar5 = findSolarDateMatchingLunar((l) => l.lunarDay === 5);
    const eveOfNormal5 = shiftIsoDate(normalLunar5.isoDate, -1);
    const normalRes = await reminderService.runLunarReminderJob({
      baseDate: eveOfNormal5,
      offsetDays: 1,
    });
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(normalRes.enqueuedCount, 0);
    assert.equal(mailService.getOutbox().length, 0);
  } finally {
    repoMock.restore();
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();
  }
});

test("4. Cronjob Dọn token quá hạn (runTokenCleanupJob) & Quản lý vòng đời Scheduler (validate cron, in-flight lock, cô lập lỗi)", async () => {
  const repoMock = installMockReminderRepositories([]);
  const now = new Date("2026-12-26T03:00:00.000+07:00");

  // Tạo 2 refresh token đã quá hạn > 24h, 1 token mới hết hạn 2h (trong vùng grace 24h) và 1 token còn hạn
  repoMock.state.refreshTokens.push(
    { id: "rt-old-1", expires_at: new Date(now.getTime() - 48 * 3600 * 1000).toISOString() },
    { id: "rt-old-2", expires_at: new Date(now.getTime() - 30 * 3600 * 1000).toISOString() },
    { id: "rt-grace", expires_at: new Date(now.getTime() - 2 * 3600 * 1000).toISOString() },
    { id: "rt-valid", expires_at: new Date(now.getTime() + 72 * 3600 * 1000).toISOString() }
  );

  repoMock.state.emailVerifications.push(
    { id: "ev-old-1", expires_at: new Date(now.getTime() - 36 * 3600 * 1000).toISOString() },
    { id: "ev-valid", expires_at: new Date(now.getTime() + 12 * 3600 * 1000).toISOString() }
  );

  try {
    // 4a. Kiểm tra dọn token theo ngưỡng graceHours = 24
    const cleanupRes = await reminderService.runTokenCleanupJob({
      now,
      graceHours: 24,
    });
    assert.equal(cleanupRes.deletedRefreshTokens, 2);
    assert.equal(cleanupRes.deletedEmailVerifications, 1);
    assert.equal(repoMock.state.refreshTokens.length, 2);
    assert.equal(repoMock.state.emailVerifications.length, 1);

    // 4b. Biểu thức Cron sai cú pháp phải bị chặn ngay khi khởi động
    assert.throws(
      () =>
        scheduler.startScheduler({
          force: true,
          cron: { dailyFortune: "invalid-cron-expr" },
        }),
      /Biểu thức Cron không hợp lệ/
    );
    assert.equal(scheduler.isSchedulerRunning(), false);

    // 4c. Khởi động Scheduler chuẩn 4 tasks và kiểm tra trạng thái
    const started = scheduler.startScheduler({ force: true });
    assert.equal(started.running, true);
    assert.deepEqual(started.tasks, [
      "dailyFortune",
      "lunarReminder",
      "tokenCleanup",
      "dbBackup",
    ]);

    const statusBefore = scheduler.getSchedulerStatus();
    assert.equal(statusBefore.running, true);
    assert.equal(statusBefore.tasks.length, 4);

    // 4d. Kiểm tra khóa chống chồng chéo (in-flight lock) & cô lập lỗi của executeGuardedTask
    let releaseFirst;
    const blocker = new Promise((resolve) => {
      releaseFirst = resolve;
    });

    const firstRunPromise = scheduler.executeGuardedTask("customLockTest", async () => {
      await blocker;
      return { ok: true };
    });

    const overlappingRun = await scheduler.executeGuardedTask("customLockTest", async () => ({
      ok: "should_not_run",
    }));
    assert.deepEqual(overlappingRun, { skipped: true, reason: "already_running" });

    releaseFirst();
    const firstResult = await firstRunPromise;
    assert.deepEqual(firstResult, { ok: true });

    // Handler ném lỗi không làm crash tiến trình
    const errorHandled = await scheduler.executeGuardedTask("customFailTest", async () => {
      throw new Error("Simulated task failure");
    });
    assert.equal(errorHandled.error, "Simulated task failure");
  } finally {
    await scheduler.stopScheduler();
    assert.equal(scheduler.isSchedulerRunning(), false);
    repoMock.restore();
  }
});

test("5. Backup Service (pg_dump): ẩn PGPASSWORD khỏi CLI args, tương thích DATABASE_URL?schema=public, nén .sql.gz, xóa .tmp khi lỗi & dọn bản cũ quá hạn", async () => {
  const tempBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-backup-unit-"));

  try {
    // 5a. Kiểm chứng buildPgDumpExecutionConfig tách mật khẩu sang PGPASSWORD & bỏ ?schema=public của Prisma
    const execCfg = backupService.buildPgDumpExecutionConfig({
      connectionUrlOverride:
        "postgresql://lpt_admin:SuperSecret!2026@db.internal:5433/lichphongthuy_prod?schema=public&sslmode=require",
    });

    assert.equal(execCfg.args.includes("SuperSecret!2026"), false);
    assert.equal(execCfg.args.some((a) => a.includes("SuperSecret")), false);
    assert.equal(execCfg.args.includes("--dbname"), true);
    assert.equal(execCfg.args.includes("lichphongthuy_prod"), true);
    assert.equal(execCfg.childEnv.PGPASSWORD, "SuperSecret!2026");
    assert.equal(execCfg.childEnv.PGSSLMODE, "require");

    // 5b. Tạo sẵn 1 file backup cũ quá hạn (10 ngày trước) và 1 file README không liên quan
    const oldBackupPath = path.join(tempBackupDir, "lichphongthuy_dev_20261210_020000.sql.gz");
    const keepReadmePath = path.join(tempBackupDir, "README.txt");
    fs.writeFileSync(oldBackupPath, zlib.gzipSync("-- old dump"));
    fs.writeFileSync(keepReadmePath, "keep me");

    const refNow = new Date("2026-12-26T02:00:00.000+07:00");
    const tenDaysAgo = new Date(refNow.getTime() - 10 * 24 * 3600 * 1000);
    fs.utimesSync(oldBackupPath, tenDaysAgo, tenDaysAgo);
    fs.utimesSync(keepReadmePath, tenDaysAgo, tenDaysAgo);

    // 5c. Mock spawnFn phát luồng SQL tiếng Việt thành công -> nén .sql.gz & tự động xóa oldBackupPath
    const expectedSql =
      "-- PostgreSQL 18 dump\nSET client_encoding = 'UTF8';\n-- Dữ liệu Lịch Phong Thủy v2\n";

    const mockSuccessSpawn = () => {
      const proc = new EventEmitter();
      proc.stdout = new PassThrough();
      proc.stderr = new PassThrough();
      setImmediate(() => {
        proc.stdout.write(expectedSql, "utf8");
        proc.stdout.end();
        proc.emit("close", 0, null);
      });
      return proc;
    };

    const backupRes = await backupService.runDatabaseBackup({
      dbConfig: {
        isConfigured: true,
        host: "localhost",
        port: 5432,
        user: "postgres",
        password: "unit_test_password",
        database: "lichphongthuy_dev",
        connectionUrlOverride: "",
      },
      backupDir: tempBackupDir,
      retentionDays: 7,
      pgDumpPath: "pg_dump",
      now: refNow,
      spawnFn: mockSuccessSpawn,
    });

    assert.equal(fs.existsSync(backupRes.filePath), true);
    assert.equal(backupRes.sizeBytes > 0, true);
    const decompressed = zlib.gunzipSync(fs.readFileSync(backupRes.filePath)).toString("utf8");
    assert.equal(decompressed, expectedSql);

    // Bản cũ 10 ngày đã bị dọn; file README.txt không bị xóa nhầm
    assert.deepEqual(backupRes.deletedOldFiles, ["lichphongthuy_dev_20261210_020000.sql.gz"]);
    assert.equal(fs.existsSync(oldBackupPath), false);
    assert.equal(fs.existsSync(keepReadmePath), true);

    // 5d. Khi pg_dump thất bại (exit code != 0) -> ném lỗi kèm stderr và xóa sạch file .tmp
    const failNow = new Date("2026-12-26T02:05:00.000+07:00");
    const mockFailSpawn = () => {
      const proc = new EventEmitter();
      proc.stdout = new PassThrough();
      proc.stderr = new PassThrough();
      setImmediate(() => {
        proc.stderr.write("pg_dump: error: connection to server failed", "utf8");
        proc.stderr.end();
        proc.stdout.end();
        proc.emit("close", 1, null);
      });
      return proc;
    };

    await assert.rejects(
      () =>
        backupService.runDatabaseBackup({
          dbConfig: {
            isConfigured: true,
            host: "localhost",
            port: 5432,
            user: "postgres",
            password: "wrong",
            database: "lichphongthuy_dev",
            connectionUrlOverride: "",
          },
          backupDir: tempBackupDir,
          retentionDays: 7,
          pgDumpPath: "pg_dump",
          now: failNow,
          spawnFn: mockFailSpawn,
        }),
      /connection to server failed/
    );

    // Không còn bất kỳ file .tmp nào sót lại trong thư mục backup
    const remainingTmp = fs.readdirSync(tempBackupDir).filter((f) => f.endsWith(".tmp"));
    assert.equal(remainingTmp.length, 0);
  } finally {
    fs.rmSync(tempBackupDir, { recursive: true, force: true });
  }
});

test(
  "6. Tích hợp thực tế PostgreSQL 18 (lichphongthuy_dev): Cursor batch users, dọn token hết hạn SQL thật & chạy pg_dump thật nén .sql.gz",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const tempPgBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-pg18-real-backup-"));
    const uniqueEmail = `cron_pg18_${crypto.randomUUID()}@test.lichphongthuy.local`;
    let createdUserId = null;

    try {
      // 1. Tạo user đã xác thực kèm ngày sinh & lịch ăn chay Tứ trai trên PostgreSQL 18
      const created = await userRepository.createUser({
        email: uniqueEmail,
        passwordHash: "$2b$04$abcdefghijklmnopqrstuv1234567890123456789012345678901",
        fullName: "Kiểm Thử Cron & Backup PG18",
        themeElement: "wood",
      });
      createdUserId = created.id;
      await userRepository.markEmailVerified(createdUserId);
      await db.query(
        `UPDATE users SET birth_date = '1994-06-18', vegan_schedule = $2::jsonb WHERE id = $1`,
        [createdUserId, JSON.stringify({ enabled: true, mode: "4" })]
      );

      // 2. Kiểm tra truy vấn cursor pagination findVerifiedUsersBatch trên PostgreSQL 18 thật
      let cursor = null;
      let foundTestUser = null;
      while (true) {
        const batch = await userRepository.findVerifiedUsersBatch({
          afterId: cursor,
          limit: 50,
        });
        if (batch.length === 0) break;
        const hit = batch.find((u) => u.id === createdUserId);
        if (hit) {
          foundTestUser = hit;
          break;
        }
        cursor = batch[batch.length - 1].id;
      }

      assert.notEqual(foundTestUser, null);
      assert.equal(foundTestUser.email, uniqueEmail);
      assert.equal(foundTestUser.vegan_schedule.mode, "4");

      // 3. Chèn token hết hạn 3 ngày trước và chạy runTokenCleanupJob trên SQL thật
      const oldTokenHash = crypto.randomBytes(32).toString("hex");
      const oldVerifyHash = crypto.randomBytes(32).toString("hex");
      const threeDaysAgo = new Date(Date.now() - 72 * 3600 * 1000);

      await refreshTokenRepository.createRefreshToken({
        userId: createdUserId,
        tokenHash: oldTokenHash,
        expiresAt: threeDaysAgo,
      });
      await emailVerificationRepository.createVerificationToken({
        userId: createdUserId,
        tokenHash: oldVerifyHash,
        purpose: "verify_email",
        expiresAt: threeDaysAgo,
      });

      const cleanupStats = await reminderService.runTokenCleanupJob({
        graceHours: 24,
      });
      assert.equal(cleanupStats.deletedRefreshTokens >= 1, true);
      assert.equal(cleanupStats.deletedEmailVerifications >= 1, true);

      // 4. Thực thi pg_dump thật của PostgreSQL 18 xuất file .sql.gz và giải nén kiểm chứng schema
      const realDump = await backupService.runDatabaseBackup({
        backupDir: tempPgBackupDir,
        retentionDays: 7,
      });

      assert.equal(fs.existsSync(realDump.filePath), true);
      assert.equal(realDump.sizeBytes > 100, true);

      const sqlDumpContent = zlib
        .gunzipSync(fs.readFileSync(realDump.filePath))
        .toString("utf8");
      assert.equal(sqlDumpContent.includes("CREATE TABLE public.users"), true);
      assert.equal(sqlDumpContent.includes("CREATE TABLE public.refresh_tokens"), true);
    } finally {
      if (createdUserId) {
        await db.query("DELETE FROM users WHERE id = $1", [createdUserId]).catch(() => {});
      }
      await db.closePool();
      fs.rmSync(tempPgBackupDir, { recursive: true, force: true });
    }
  }
);
