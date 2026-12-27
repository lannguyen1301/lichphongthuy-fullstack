const http = require("node:http");
const crypto = require("node:crypto");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const createApp = require("../../src/app.js");
const userRepository = require("#repositories/user.repository.js");
const { signAccessToken } = require("#utils/jwt.js");

const TEST_EMAIL_DOMAIN = "@profile-test.lichphongthuy.local";

/**
 * Bộ tiện ích dùng chung cho integration test Chặng 2.2 (chạy trên PostgreSQL thật).
 * Mỗi user test có email ngẫu nhiên và được dọn sạch (CASCADE family_members) ở cleanup().
 */
function createTestKit(label) {
  const createdEmails = [];
  let server = null;
  let baseUrl = null;

  async function start() {
    const app = createApp();
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, "127.0.0.1", () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  }

  async function createUser({ verified = false, fullName = "Người Dùng Kiểm Thử" } = {}) {
    const email = `${label}_${crypto.randomUUID()}${TEST_EMAIL_DOMAIN}`;
    createdEmails.push(email);
    let user = await userRepository.createUser({
      email,
      passwordHash: "$2b$04$abcdefghijklmnopqrstuv1234567890123456789012345678901",
      fullName,
    });
    if (verified) {
      user = await userRepository.markEmailVerified(user.id);
    }
    const access = signAccessToken(user);
    return { user, token: access.token };
  }

  /**
   * @returns {Promise<{ status: number, body: any }>}
   */
  async function request(method, path, { token = null, body, rawBody, formData } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (formData !== undefined) {
      // fetch tự sinh Content-Type multipart/form-data kèm boundary
      payload = formData;
    } else if (rawBody !== undefined) {
      payload = rawBody;
      headers["Content-Type"] = "application/json";
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(`${baseUrl}${env.apiPrefix}${path}`, {
      method,
      headers,
      body: payload,
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch (_err) {
      parsed = { raw: text };
    }
    return { status: res.status, body: parsed };
  }

  /**
   * Gọi thẳng URL gốc (không gắn apiPrefix) và trả về Response thô — dùng kiểm thử static /uploads
   * @returns {Promise<Response>}
   */
  async function fetchRaw(path, { method = "GET", headers = {} } = {}) {
    return fetch(`${baseUrl}${path}`, { method, headers });
  }

  async function cleanup() {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
    if (createdEmails.length > 0) {
      await prismaConfig
        .getPrismaClient()
        .user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await db.closePool();
  }

  return {
    env,
    start,
    createUser,
    request,
    fetchRaw,
    cleanup,
    prisma: () => prismaConfig.getPrismaClient(),
  };
}

module.exports = { createTestKit };
