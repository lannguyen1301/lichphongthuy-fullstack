const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const env = require("../src/config/env.js");
const storageService = require("../src/services/storage.service.js");

const SAMPLE_R2_CONFIG = Object.freeze({
  accountId: "cfacc9876543210",
  accessKeyId: "R2ACCESSKEYIDEXAMPLE",
  secretAccessKey: "r2_secret_access_key_example_for_sigv4_unit_test",
  bucketName: "lichphongthuy-media",
  publicUrl: "https://media.lichphongthuy.vn",
  region: "auto",
});

test("parseStorageConfig: mặc định local không bắt buộc khai báo biến R2_*", () => {
  const parsed = env.storage.parseStorageConfig({});
  assert.equal(parsed.driver, "local");
  assert.equal(parsed.r2.accountId, "");

  assert.throws(
    () => env.storage.parseStorageConfig({ STORAGE_DRIVER: "s3" }),
    /STORAGE_DRIVER không hợp lệ/
  );
});

test("parseStorageConfig: bắt buộc đủ biến R2_* và URL hợp lệ khi STORAGE_DRIVER=r2", () => {
  assert.throws(
    () =>
      env.storage.parseStorageConfig({
        STORAGE_DRIVER: "r2",
        R2_ACCOUNT_ID: "cfacc9876543210",
      }),
    /Khi STORAGE_DRIVER=r2, bắt buộc cấu hình đầy đủ/
  );

  assert.throws(
    () =>
      env.storage.parseStorageConfig({
        STORAGE_DRIVER: "r2",
        R2_ACCOUNT_ID: "cfacc9876543210",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "secret",
        R2_BUCKET_NAME: "lichphongthuy-media",
        R2_PUBLIC_URL: "ftp://media.lichphongthuy.vn",
      }),
    /R2_PUBLIC_URL/
  );

  const valid = env.storage.parseStorageConfig({
    STORAGE_DRIVER: "r2",
    R2_ACCOUNT_ID: "cfacc9876543210",
    R2_ACCESS_KEY_ID: "key",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET_NAME: "lichphongthuy-media",
    R2_PUBLIC_URL: "https://media.lichphongthuy.vn///",
  });

  assert.equal(valid.driver, "r2");
  assert.equal(valid.r2.publicUrl, "https://media.lichphongthuy.vn");
  assert.equal(valid.r2.endpoint, "https://cfacc9876543210.r2.cloudflarestorage.com");
});

test("storage.service (local): lưu file xuống đĩa, chặn path traversal và xóa an toàn", async (t) => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "lpt-storage-local-test-"));
  t.after(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  const localConfig = {
    driver: "local",
    uploadDir: tempDir,
    publicPath: "/uploads",
  };

  const payload = Buffer.from("RIFF_FAKE_WEBP_BINARY_CONTENT_FOR_LOCAL_STORAGE", "utf8");
  const saved = await storageService.uploadObject(
    {
      key: "avatars/550e8400-e29b-41d4-a716-446655440000.webp",
      buffer: payload,
      contentType: "image/webp",
    },
    { config: localConfig }
  );

  assert.equal(saved.driver, "local");
  assert.equal(saved.key, "avatars/550e8400-e29b-41d4-a716-446655440000.webp");
  assert.equal(saved.url, "/uploads/avatars/550e8400-e29b-41d4-a716-446655440000.webp");
  assert.equal(saved.size, payload.length);

  const diskBytes = await fs.readFile(saved.filePath);
  assert.equal(Buffer.compare(diskBytes, payload), 0);

  await assert.rejects(
    () =>
      storageService.uploadObject(
        {
          key: "../escape-outside.webp",
          buffer: payload,
          contentType: "image/webp",
        },
        { config: localConfig }
      ),
    (err) => err && err.code === "INVALID_STORAGE_KEY"
  );

  const deleted = await storageService.deleteObject(
    "avatars/550e8400-e29b-41d4-a716-446655440000.webp",
    { config: localConfig }
  );
  assert.equal(deleted.deleted, true);

  // Gọi xóa lần 2 không quăng lỗi ENOENT
  const deletedAgain = await storageService.deleteObject(
    "avatars/550e8400-e29b-41d4-a716-446655440000.webp",
    { config: localConfig }
  );
  assert.equal(deletedAgain.deleted, true);
});

test("storage.service (AWS SigV4): ký chuẩn S3-compatible tất định cho Cloudflare R2", () => {
  const fixedNow = new Date("2026-12-29T04:05:06.000Z");
  const bodyA = Buffer.from("lichphongthuy-r2-sigv4-payload-A", "utf8");
  const bodyB = Buffer.from("lichphongthuy-r2-sigv4-payload-B", "utf8");

  const signedA1 = storageService.signR2Request({
    method: "PUT",
    key: "/uploads/avatars/avatar-01.webp",
    body: bodyA,
    contentType: "image/webp",
    r2Config: SAMPLE_R2_CONFIG,
    now: fixedNow,
  });

  const signedA2 = storageService.signR2Request({
    method: "PUT",
    key: "uploads/avatars/avatar-01.webp",
    body: bodyA,
    contentType: "image/webp",
    r2Config: SAMPLE_R2_CONFIG,
    now: fixedNow,
  });

  const signedB = storageService.signR2Request({
    method: "PUT",
    key: "uploads/avatars/avatar-01.webp",
    body: bodyB,
    contentType: "image/webp",
    r2Config: SAMPLE_R2_CONFIG,
    now: fixedNow,
  });

  assert.equal(
    signedA1.url,
    "https://cfacc9876543210.r2.cloudflarestorage.com/lichphongthuy-media/uploads/avatars/avatar-01.webp"
  );
  assert.equal(signedA1.amzDate, "20261229T040506Z");
  assert.equal(signedA1.dateStamp, "20261229");
  assert.equal(signedA1.signedHeaders, "content-type;host;x-amz-content-sha256;x-amz-date");
  assert.equal(signedA1.headers["x-amz-date"], "20261229T040506Z");
  assert.equal(signedA1.headers["x-amz-content-sha256"], storageService.sha256Hex(bodyA));
  assert.equal(signedA1.headers["Content-Type"], "image/webp");
  assert.match(
    signedA1.headers.Authorization,
    /^AWS4-HMAC-SHA256 Credential=R2ACCESSKEYIDEXAMPLE\/20261229\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/
  );

  // Cùng input -> chữ ký tất định trùng khớp; đổi 1 byte payload -> chữ ký thay đổi hoàn toàn
  assert.equal(signedA1.signature, signedA2.signature);
  assert.notEqual(signedA1.signature, signedB.signature);
});

test("storage.service (r2 + mock fetch): uploadObject, syncUploadedImageIfRemote và xử lý lỗi HTTP", async () => {
  const calls = [];
  const mockFetchOk = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      headers: {
        get(name) {
          return String(name).toLowerCase() === "etag" ? '"r2-etag-demo-1"' : null;
        },
      },
      async text() {
        return "";
      },
    };
  };

  const r2RuntimeConfig = {
    driver: "r2",
    r2: SAMPLE_R2_CONFIG,
  };

  const imgBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const fixedNow = new Date("2026-12-29T08:30:00.000Z");

  const uploaded = await storageService.uploadObject(
    {
      key: "uploads/floorplans/user-42/plan-01.png",
      buffer: imgBuffer,
      contentType: "image/png",
    },
    {
      config: r2RuntimeConfig,
      fetchImpl: mockFetchOk,
      now: fixedNow,
    }
  );

  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    "https://cfacc9876543210.r2.cloudflarestorage.com/lichphongthuy-media/uploads/floorplans/user-42/plan-01.png"
  );
  assert.equal(calls[0].init.method, "PUT");
  assert.equal(Buffer.compare(Buffer.from(calls[0].init.body), imgBuffer), 0);
  assert.match(calls[0].init.headers.Authorization, /^AWS4-HMAC-SHA256 /);

  assert.equal(uploaded.driver, "r2");
  assert.equal(uploaded.key, "uploads/floorplans/user-42/plan-01.png");
  assert.equal(
    uploaded.url,
    "https://media.lichphongthuy.vn/uploads/floorplans/user-42/plan-01.png"
  );
  assert.equal(uploaded.etag, '"r2-etag-demo-1"');

  // Chế độ local: syncUploadedImageIfRemote giữ nguyên no-op, không gọi fetch
  await storageService.syncUploadedImageIfRemote(
    { avatarUrl: "/uploads/avatars/local-only.png" },
    { buffer: imgBuffer, mime: "image/png" },
    { config: { driver: "local" }, fetchImpl: mockFetchOk }
  );
  assert.equal(calls.length, 1);

  // Chế độ r2: syncUploadedImageIfRemote tự trích đường dẫn /uploads/... và đẩy lên R2
  await storageService.syncUploadedImageIfRemote(
    { user: { avatarUrl: "/uploads/avatars/synced-avatar.png" } },
    { buffer: imgBuffer, mime: "image/png" },
    { config: r2RuntimeConfig, fetchImpl: mockFetchOk, now: fixedNow }
  );
  assert.equal(calls.length, 2);
  assert.ok(calls[1].url.endsWith("/lichphongthuy-media/uploads/avatars/synced-avatar.png"));

  // Lỗi từ R2 (403 SignatureDoesNotMatch / AccessDenied) -> báo mã lỗi rõ ràng
  const mockFetchForbidden = async () => ({
    ok: false,
    status: 403,
    headers: { get: () => null },
    async text() {
      return "<Error><Code>AccessDenied</Code></Error>";
    },
  });

  await assert.rejects(
    () =>
      storageService.uploadObject(
        {
          key: "uploads/avatars/denied.png",
          buffer: imgBuffer,
          contentType: "image/png",
        },
        { config: r2RuntimeConfig, fetchImpl: mockFetchForbidden, now: fixedNow }
      ),
    (err) => err && err.code === "R2_UPLOAD_FAILED" && /HTTP 403/.test(err.message)
  );
});
