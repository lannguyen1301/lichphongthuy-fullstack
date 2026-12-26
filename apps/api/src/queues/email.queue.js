const crypto = require("node:crypto");
const env = require("#config/env.js");

const EMAIL_QUEUE_NAME = "lpt-email-queue";

const EMAIL_JOBS = Object.freeze({
  SEND_VERIFY_EMAIL: "email:verify",
  SEND_RESET_PASSWORD_EMAIL: "email:reset-password",
  SEND_LUNAR_REMINDER_EMAIL: "email:lunar-reminder",
  SEND_DAILY_FORTUNE_EMAIL: "email:daily-fortune",
});

// --- Trạng thái cho Memory Queue Adapter (mặc định cho local dev & test) ---
const memoryState = {
  jobs: new Map(),
  waitingIds: [],
  activeCount: 0,
  retryTimers: new Set(),
  processor: null,
  isDrainScheduled: false,
  idleWaiters: [],
};

// --- Trạng thái cho BullMQ + Redis Adapter ---
let activeQueueDriver = env.queue.driver; // "memory" | "bullmq"
let bullConnection = null;
let bullQueue = null;
let customBullQueueFactory = null;

function notifyIdleWaitersIfIdle() {
  if (!memoryState.processor) return;
  const hasPendingWork =
    memoryState.waitingIds.length > 0 ||
    memoryState.activeCount > 0 ||
    memoryState.retryTimers.size > 0;

  if (!hasPendingWork && memoryState.idleWaiters.length > 0) {
    const waiters = memoryState.idleWaiters.splice(0, memoryState.idleWaiters.length);
    for (const resolve of waiters) {
      resolve();
    }
  }
}

function scheduleMemoryDrain() {
  if (!memoryState.processor || memoryState.isDrainScheduled) {
    return;
  }
  if (memoryState.waitingIds.length === 0) {
    notifyIdleWaitersIfIdle();
    return;
  }

  memoryState.isDrainScheduled = true;
  setImmediate(async () => {
    memoryState.isDrainScheduled = false;
    await drainMemoryQueue();
  });
}

async function drainMemoryQueue() {
  while (memoryState.processor && memoryState.waitingIds.length > 0) {
    const jobId = memoryState.waitingIds.shift();
    const job = memoryState.jobs.get(jobId);
    if (!job || job.status === "completed" || job.status === "failed") {
      continue;
    }

    memoryState.activeCount += 1;
    job.status = "active";
    job.attemptsMade += 1;
    job.updatedAt = new Date().toISOString();

    try {
      const result = await memoryState.processor({
        id: job.id,
        name: job.name,
        data: structuredClone(job.data),
        attemptsMade: job.attemptsMade,
      });

      job.status = "completed";
      job.result = result ?? null;
      job.lastError = null;
      job.finishedAt = new Date().toISOString();
      job.updatedAt = job.finishedAt;
    } catch (err) {
      const errorMessage = err && err.message ? err.message : String(err);
      job.lastError = errorMessage;
      job.updatedAt = new Date().toISOString();

      if (job.attemptsMade < job.maxAttempts) {
        const delayMs =
          job.backoffDelayMs * Math.pow(2, Math.max(0, job.attemptsMade - 1));
        job.status = "delayed";

        const timer = setTimeout(() => {
          memoryState.retryTimers.delete(timer);
          if (memoryState.jobs.has(job.id)) {
            job.status = "waiting";
            memoryState.waitingIds.push(job.id);
            scheduleMemoryDrain();
          } else {
            notifyIdleWaitersIfIdle();
          }
        }, delayMs);

        memoryState.retryTimers.add(timer);
      } else {
        job.status = "failed";
        job.finishedAt = new Date().toISOString();
        if (!env.isTest) {
          console.error(
            `[Email Queue] Job ${job.name} (#${job.id}) thất bại sau ${job.attemptsMade}/${job.maxAttempts} lần thử: ${errorMessage}`
          );
        }
      }
    } finally {
      memoryState.activeCount = Math.max(0, memoryState.activeCount - 1);
    }
  }

  notifyIdleWaitersIfIdle();
}

function getBullQueue() {
  if (bullQueue) {
    return bullQueue;
  }

  if (customBullQueueFactory) {
    bullQueue = customBullQueueFactory(EMAIL_QUEUE_NAME);
    return bullQueue;
  }

  const { Queue } = require("bullmq");
  const IORedis = require("ioredis");

  bullConnection = new IORedis(env.queue.redisUrl, {
    maxRetriesPerRequest: null,
  });

  bullQueue = new Queue(EMAIL_QUEUE_NAME, {
    connection: bullConnection,
    defaultJobOptions: {
      attempts: env.queue.maxAttempts,
      backoff: {
        type: "exponential",
        delay: env.queue.backoffDelayMs,
      },
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 1000 },
    },
  });

  return bullQueue;
}

/**
 * Chuẩn hóa jobId tùy chỉnh (BullMQ v5/v6 cấm dấu ":" trong custom jobId)
 */
function normalizeCustomJobId(rawJobId) {
  if (rawJobId === undefined || rawJobId === null) return null;
  const trimmed = String(rawJobId).trim();
  if (!trimmed) return null;
  return trimmed.replace(/:/g, "_");
}

/**
 * Thêm một job gửi email vào hàng đợi (non-blocking, hỗ trợ jobId chống gửi trùng)
 * @param {string} jobName
 * @param {Record<string, any>} payload
 * @param {{ attempts?: number, backoffDelayMs?: number, jobId?: string }} [options]
 */
async function addEmailJob(jobName, payload, options = {}) {
  const maxAttempts =
    Number.isInteger(options.attempts) && options.attempts > 0
      ? options.attempts
      : env.queue.maxAttempts;
  const backoffDelayMs =
    Number.isInteger(options.backoffDelayMs) && options.backoffDelayMs >= 0
      ? options.backoffDelayMs
      : env.queue.backoffDelayMs;
  const customJobId = normalizeCustomJobId(options.jobId);

  if (activeQueueDriver === "bullmq") {
    const queue = getBullQueue();
    const bullOpts = {
      attempts: maxAttempts,
      backoff: {
        type: "exponential",
        delay: backoffDelayMs,
      },
    };
    if (customJobId) {
      bullOpts.jobId = customJobId;
    }
    const bullJob = await queue.add(jobName, payload, bullOpts);
    return {
      id: String(bullJob.id),
      name: jobName,
      driver: "bullmq",
      deduplicated: false,
    };
  }

  // Memory Queue Adapter — kiểm tra chống trùng theo customJobId (trừ job đã failed để cho phép chạy lại)
  if (customJobId && memoryState.jobs.has(customJobId)) {
    const existing = memoryState.jobs.get(customJobId);
    if (existing && existing.status !== "failed") {
      return {
        id: existing.id,
        name: jobName,
        driver: "memory",
        deduplicated: true,
      };
    }
    memoryState.jobs.delete(customJobId);
  }

  const id = customJobId || crypto.randomUUID();
  const now = new Date().toISOString();
  const record = {
    id,
    name: jobName,
    data: structuredClone(payload),
    status: "waiting",
    attemptsMade: 0,
    maxAttempts,
    backoffDelayMs,
    lastError: null,
    result: null,
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
  };

  // Giới hạn bộ nhớ lịch sử job đã xong ở mức an toàn (tối đa 500 bản ghi)
  if (memoryState.jobs.size >= 500) {
    for (const [oldId, oldJob] of memoryState.jobs.entries()) {
      if (oldJob.status === "completed" || oldJob.status === "failed") {
        memoryState.jobs.delete(oldId);
        if (memoryState.jobs.size < 400) break;
      }
    }
  }

  memoryState.jobs.set(id, record);
  memoryState.waitingIds.push(id);
  scheduleMemoryDrain();

  return {
    id,
    name: jobName,
    driver: "memory",
    deduplicated: false,
  };
}

async function enqueueVerifyEmail(payload, options) {
  return addEmailJob(EMAIL_JOBS.SEND_VERIFY_EMAIL, payload, options);
}

async function enqueueResetPasswordEmail(payload, options) {
  return addEmailJob(EMAIL_JOBS.SEND_RESET_PASSWORD_EMAIL, payload, options);
}

async function enqueueLunarReminderEmail(payload, options) {
  return addEmailJob(EMAIL_JOBS.SEND_LUNAR_REMINDER_EMAIL, payload, options);
}

async function enqueueDailyFortuneEmail(payload, options) {
  return addEmailJob(EMAIL_JOBS.SEND_DAILY_FORTUNE_EMAIL, payload, options);
}

/**
 * Đăng ký hàm xử lý của Worker cho chế độ Memory Queue
 */
function registerMemoryProcessor(processorFn) {
  memoryState.processor = processorFn;
  if (processorFn) {
    scheduleMemoryDrain();
  }
}

/**
 * Chờ đến khi toàn bộ job đang chờ / đang chạy / đang chờ retry trong Memory Queue xử lý xong
 */
function waitForEmailQueueIdle({ timeoutMs = 5000 } = {}) {
  if (activeQueueDriver !== "memory") {
    return Promise.resolve();
  }

  const hasPendingWork =
    memoryState.waitingIds.length > 0 ||
    memoryState.activeCount > 0 ||
    memoryState.retryTimers.size > 0;

  if (!hasPendingWork || !memoryState.processor) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeoutHandle = setTimeout(() => {
      const idx = memoryState.idleWaiters.indexOf(onIdle);
      if (idx !== -1) memoryState.idleWaiters.splice(idx, 1);
      reject(new Error(`Quá thời gian chờ Email Queue xử lý xong (${timeoutMs}ms)`));
    }, timeoutMs);

    function onIdle() {
      clearTimeout(timeoutHandle);
      resolve();
    }

    memoryState.idleWaiters.push(onIdle);
  });
}

function getMemoryQueueSnapshot() {
  const list = [];
  for (const job of memoryState.jobs.values()) {
    list.push(structuredClone(job));
  }
  return list;
}

function clearMemoryQueue() {
  for (const timer of memoryState.retryTimers) {
    clearTimeout(timer);
  }
  memoryState.retryTimers.clear();
  memoryState.waitingIds.length = 0;
  memoryState.jobs.clear();
  notifyIdleWaitersIfIdle();
}

function setQueueDriver(driver, { bullQueueFactory = null } = {}) {
  if (!["memory", "bullmq"].includes(driver)) {
    throw new Error(`Queue driver không hợp lệ: ${driver}`);
  }
  activeQueueDriver = driver;
  customBullQueueFactory = bullQueueFactory;
  bullQueue = null;
}

function getQueueDriver() {
  return activeQueueDriver;
}

async function closeEmailQueue() {
  clearMemoryQueue();

  if (bullQueue && typeof bullQueue.close === "function") {
    await bullQueue.close().catch(() => {});
  }
  bullQueue = null;

  if (bullConnection && typeof bullConnection.quit === "function") {
    await bullConnection.quit().catch(() => {});
  }
  bullConnection = null;
  customBullQueueFactory = null;
  activeQueueDriver = env.queue.driver;
}

module.exports = {
  EMAIL_QUEUE_NAME,
  EMAIL_JOBS,
  normalizeCustomJobId,
  addEmailJob,
  enqueueVerifyEmail,
  enqueueResetPasswordEmail,
  enqueueLunarReminderEmail,
  enqueueDailyFortuneEmail,
  registerMemoryProcessor,
  waitForEmailQueueIdle,
  getMemoryQueueSnapshot,
  clearMemoryQueue,
  setQueueDriver,
  getQueueDriver,
  closeEmailQueue,
};
