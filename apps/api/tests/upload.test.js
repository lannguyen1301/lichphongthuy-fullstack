const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const { createTestKit } = require("./helpers/apiTestKit.js");
const { detectImage, inspectImage } = require("#utils/fileSignature.js");
const ApiError = require("#utils/ApiError.js");

const kit = createTestKit("upload");
const env = kit.env;
const SKIP = !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false;

const UUID_RE = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

// ---------------------------------------------------------------------------
// Bộ dựng ảnh nhị phân hợp lệ ở mức header (không cần thư viện ảnh)
// ---------------------------------------------------------------------------
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([typeBuf, data])) >>> 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

/** PNG xám 8-bit; `real=false` chỉ gắn IDAT 1 byte (đủ cho parser header, mô phỏng decompression bomb) */
function makePng(width, height, { real = true } = {}) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  const raw = real ? Buffer.alloc((width + 1) * height) : Buffer.alloc(1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeJpeg(width, height, { padding = 0, comment = null } = {}) {
  const parts = [Buffer.from([0xff, 0xd8])];
  parts.push(
    Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00])
  );
  if (comment) {
    const body = Buffer.from(comment, "latin1");
    const hdr = Buffer.alloc(4);
    hdr[0] = 0xff;
    hdr[1] = 0xfe;
    hdr.writeUInt16BE(body.length + 2, 2);
    parts.push(hdr, body);
  }
  const sof = Buffer.alloc(19);
  sof[0] = 0xff;
  sof[1] = 0xc0;
  sof.writeUInt16BE(17, 2);
  sof[4] = 8;
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  sof[9] = 3;
  sof.set([0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01], 10);
  parts.push(sof);
  parts.push(Buffer.from([0xff, 0xda, 0x00, 0x0c, 0x03, 0x01, 0x00, 0x02, 0x11, 0x03, 0x11, 0x00, 0x3f, 0x00]));
  parts.push(Buffer.alloc(8, 0x55));
  if (padding > 0) parts.push(Buffer.alloc(padding, 0x11));
  parts.push(Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

function riffWebp(fourCC, payload) {
  const pad = payload.length % 2 === 1 ? Buffer.alloc(1) : Buffer.alloc(0);
  const chunkSize = Buffer.alloc(4);
  chunkSize.writeUInt32LE(payload.length);
  const body = Buffer.concat([Buffer.from("WEBP", "latin1"), Buffer.from(fourCC, "latin1"), chunkSize, payload, pad]);
  const head = Buffer.alloc(8);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

function makeWebpLossless(width, height) {
  const payload = Buffer.alloc(11);
  payload[0] = 0x2f;
  payload.writeUInt32LE(((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14), 1);
  return riffWebp("VP8L", payload);
}

function makeWebpExtended(width, height) {
  const payload = Buffer.alloc(10);
  payload.writeUIntLE(width - 1, 4, 3);
  payload.writeUIntLE(height - 1, 7, 3);
  return riffWebp("VP8X", payload);
}

function makeWebpLossy(width, height) {
  const payload = Buffer.alloc(14);
  payload.set([0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a], 0);
  payload.writeUInt16LE(width, 6);
  payload.writeUInt16LE(height, 8);
  return riffWebp("VP8 ", payload);
}

function toForm(buffer, { fileName = "anh.png", type = "image/png", field = "file" } = {}) {
  const form = new FormData();
  form.append(field, new Blob([buffer], { type }), fileName);
  return form;
}

function expectError(res, status, code) {
  assert.equal(res.status, status, JSON.stringify(res.body));
  assert.equal(res.body.success, false);
  if (code) assert.equal(res.body.meta.code, code);
}

function dirEntries(...segments) {
  const dir = path.join(env.upload.dir, ...segments);
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
}

test.before(async () => {
  if (!SKIP) await kit.start();
});

test.after(async () => {
  if (!SKIP) await kit.cleanup();
  // Dọn thư mục upload tạm (NODE_ENV=test dùng os.tmpdir())
  fs.rmSync(env.upload.dir, { recursive: true, force: true });
});

// ===========================================================================
// 1. fileSignature (thuần Buffer, không cần DB)
// ===========================================================================
test("U1. fileSignature: đọc đúng Magic Bytes + kích thước pixel thật của JPEG / PNG / WebP (VP8, VP8L, VP8X)", () => {
  assert.deepEqual(detectImage(makeJpeg(640, 480)), { mime: "image/jpeg", ext: "jpg", width: 640, height: 480 });
  assert.deepEqual(detectImage(makePng(120, 90)), { mime: "image/png", ext: "png", width: 120, height: 90 });
  assert.deepEqual(detectImage(makeWebpLossy(300, 200)), { mime: "image/webp", ext: "webp", width: 300, height: 200 });
  assert.deepEqual(detectImage(makeWebpLossless(257, 129)), { mime: "image/webp", ext: "webp", width: 257, height: 129 });
  assert.deepEqual(detectImage(makeWebpExtended(1920, 1080)), { mime: "image/webp", ext: "webp", width: 1920, height: 1080 });

  // JPEG progressive (SOF2) vẫn đọc được
  const prog = makeJpeg(100, 80);
  const sofIdx = prog.indexOf(Buffer.from([0xff, 0xc0]));
  prog[sofIdx + 1] = 0xc2;
  assert.equal(detectImage(prog).width, 100);
});

test("U2. fileSignature: chặn SVG, HTML, EXE, file rỗng, ảnh hỏng / cắt cụt / RIFF sai kích thước", () => {
  const cases = [
    [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"></svg>'), 415],
    [Buffer.from("<!DOCTYPE html><html><body><script>alert(1)</script></body></html>"), 415],
    [Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]), 415],
    [Buffer.from("GIF89a" + "x".repeat(40), "latin1"), 415],
    [Buffer.alloc(0), 400],
    [makePng(64, 64).subarray(0, 20), 400],
    [makeJpeg(64, 64).subarray(0, 12), 400],
    [makeWebpLossless(64, 64).subarray(0, 24), 400],
  ];
  for (const [buf, expectedStatus] of cases) {
    assert.throws(
      () => detectImage(buf),
      (err) => err instanceof ApiError && err.statusCode === expectedStatus
    );
  }

  const webp = makeWebpLossless(64, 64);
  webp.writeUInt32LE(webp.readUInt32LE(4) + 100, 4);
  assert.throws(() => detectImage(webp), (err) => err.code === "IMAGE_CORRUPT");
});

test("U3. fileSignature: giới hạn kích thước pixel — < 32px, Avatar > 4096, Floorplan > 8192 hoặc > 25MP", () => {
  const code = (fn) => {
    try {
      fn();
      return null;
    } catch (err) {
      return err.code;
    }
  };

  assert.equal(code(() => inspectImage(makePng(31, 200, { real: false }), { kind: "avatar" })), "IMAGE_TOO_SMALL");
  assert.equal(code(() => inspectImage(makeJpeg(200, 1), { kind: "floorplan" })), "IMAGE_TOO_SMALL");
  assert.equal(code(() => inspectImage(makePng(32, 32), { kind: "avatar" })), null);

  assert.equal(code(() => inspectImage(makePng(4097, 64, { real: false }), { kind: "avatar" })), "IMAGE_DIMENSIONS_TOO_LARGE");
  assert.equal(code(() => inspectImage(makePng(4096, 4096, { real: false }), { kind: "avatar" })), null);
  assert.equal(code(() => inspectImage(makePng(4096, 4096, { real: false }), { kind: "floorplan" })), null);

  assert.equal(code(() => inspectImage(makeJpeg(8193, 100), { kind: "floorplan" })), "IMAGE_DIMENSIONS_TOO_LARGE");
  assert.equal(code(() => inspectImage(makeJpeg(5001, 5000), { kind: "floorplan" })), "IMAGE_DIMENSIONS_TOO_LARGE");
  assert.equal(code(() => inspectImage(makeJpeg(5000, 5000), { kind: "floorplan" })), null);

  // Decompression bomb: header khai báo 60000x60000 nhưng tệp chỉ vài trăm byte
  const bomb = makePng(60000, 60000, { real: false });
  assert.ok(bomb.length < 200);
  assert.equal(code(() => inspectImage(bomb, { kind: "floorplan" })), "IMAGE_DIMENSIONS_TOO_LARGE");
  assert.equal(code(() => inspectImage(makeWebpExtended(16384, 16384), { kind: "floorplan" })), "IMAGE_DIMENSIONS_TOO_LARGE");
});

test("U4. fileSignature: chặn đuôi .svg/.html/.exe & MIME khai báo, polyglot nhúng script/svg/php dù Magic Bytes hợp lệ", () => {
  const png = makePng(64, 64);
  for (const originalName of ["evil.svg", "page.HTML", "setup.exe", "photo.svg.png", "photo.png.html", "x.php.jpg"]) {
    assert.throws(
      () => inspectImage(png, { kind: "avatar", originalName, mimeType: "image/png" }),
      (err) => err.statusCode === 415,
      originalName
    );
  }
  for (const mimeType of ["image/svg+xml", "text/html", "application/x-msdownload"]) {
    assert.throws(() => inspectImage(png, { kind: "avatar", originalName: "a.png", mimeType }), (err) => err.statusCode === 415);
  }

  // Tên bình thường (kể cả có dấu chấm & ký tự Unicode) vẫn qua
  assert.doesNotThrow(() =>
    inspectImage(png, { kind: "avatar", originalName: "Ảnh.nhà.2026.PNG", mimeType: "application/octet-stream" })
  );

  for (const payload of ['<script>alert(1)</script>', '<svg onload=alert(1)>', "<?php system($_GET['c']); ?>", "<HTML><body>"]) {
    assert.throws(
      () => inspectImage(makeJpeg(64, 64, { comment: payload }), { kind: "avatar", originalName: "a.jpg", mimeType: "image/jpeg" }),
      (err) => err.code === "ACTIVE_CONTENT_DETECTED",
      payload
    );
  }
});

// ===========================================================================
// 2. Avatar
// ===========================================================================
test("A1. Endpoint upload yêu cầu Access Token (401)", { skip: SKIP }, async () => {
  const png = makePng(64, 64);
  expectError(await kit.request("POST", "/profile/avatar", { formData: toForm(png) }), 401);
  expectError(await kit.request("DELETE", "/profile/avatar"), 401);
  expectError(await kit.request("GET", "/uploads/floorplans"), 401);
  expectError(await kit.request("POST", "/uploads/floorplans", { formData: toForm(png) }), 401);
  expectError(await kit.request("DELETE", `/uploads/floorplans/${crypto.randomUUID()}.png`), 401);
});

test("A2. POST /profile/avatar: lưu <uuid>.<ext> theo Magic Bytes (bỏ originalname), phục vụ static với header bảo mật", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();
  const png = makePng(96, 96);

  // Tên file độc hại + MIME khai man (jpeg) -> đuôi lưu vẫn theo nội dung thật (png)
  const res = await kit.request("POST", "/profile/avatar", {
    token,
    formData: toForm(png, { fileName: "../../etc/passwd.jpg", type: "image/jpeg" }),
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { profile } = res.body.data;
  assert.match(profile.avatarUrl, new RegExp(`^/uploads/avatars/${UUID_RE}\\.png$`));
  assert.equal(profile.id, user.id);
  assert.equal("veganSchedule" in profile && profile.veganSchedule !== undefined, false);

  const stored = path.join(env.upload.dir, "avatars", path.basename(profile.avatarUrl));
  assert.ok(fs.existsSync(stored));
  assert.ok(fs.readFileSync(stored).equals(png));

  const me = await kit.request("GET", "/profile", { token });
  assert.equal(me.body.data.profile.avatarUrl, profile.avatarUrl);

  const served = await kit.fetchRaw(profile.avatarUrl);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("x-content-type-options"), "nosniff");
  assert.equal(served.headers.get("content-security-policy"), "default-src 'none'; img-src 'self'; sandbox");
  assert.equal(served.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.equal(served.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.match(served.headers.get("content-type"), /^image\/png/);
  assert.ok(Buffer.from(await served.arrayBuffer()).equals(png));
});

test("A3. Thay avatar mới xóa file cũ trên đĩa; DELETE /profile/avatar gỡ DB + file; PATCH /profile vẫn chặn avatarUrl", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();

  const first = await kit.request("POST", "/profile/avatar", { token, formData: toForm(makePng(64, 64)) });
  assert.equal(first.status, 200);
  const firstUrl = first.body.data.profile.avatarUrl;
  const firstFile = path.join(env.upload.dir, "avatars", path.basename(firstUrl));
  assert.ok(fs.existsSync(firstFile));

  const second = await kit.request("POST", "/profile/avatar", {
    token,
    formData: toForm(makeJpeg(200, 200), { fileName: "a.jpg", type: "image/jpeg" }),
  });
  assert.equal(second.status, 200);
  const secondUrl = second.body.data.profile.avatarUrl;
  assert.match(secondUrl, /\.jpg$/);
  assert.notEqual(secondUrl, firstUrl);
  assert.equal(fs.existsSync(firstFile), false, "file avatar cũ phải bị xóa");
  assert.equal((await kit.fetchRaw(firstUrl)).status, 404);

  const secondFile = path.join(env.upload.dir, "avatars", path.basename(secondUrl));
  assert.ok(fs.existsSync(secondFile));

  const webp = await kit.request("POST", "/profile/avatar", {
    token,
    formData: toForm(makeWebpLossless(128, 128), { fileName: "a.webp", type: "image/webp" }),
  });
  assert.equal(webp.status, 200);
  assert.match(webp.body.data.profile.avatarUrl, /\.webp$/);
  assert.equal(fs.existsSync(secondFile), false);

  // PATCH /profile vẫn chặn avatarUrl (chống Mass Assignment)
  const patch = await kit.request("PATCH", "/profile", { token, body: { avatarUrl: "/uploads/avatars/x.png" } });
  assert.equal(patch.status, 400);

  const del = await kit.request("DELETE", "/profile/avatar", { token });
  assert.equal(del.status, 200);
  assert.equal(del.body.data.profile.avatarUrl, null);
  assert.equal(dirEntries("avatars").includes(path.basename(webp.body.data.profile.avatarUrl)), false);

  // Xóa lần nữa (đã null) vẫn idempotent
  const delAgain = await kit.request("DELETE", "/profile/avatar", { token });
  assert.equal(delAgain.status, 200);
});

test("A4. Avatar: từ chối SVG/HTML/EXE, polyglot, file 0 byte, thiếu field, sai tên field, nhiều file — và không ghi gì xuống đĩa", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const before = dirEntries("avatars").length;
  const png = makePng(64, 64);

  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><script>alert(1)</script></svg>');
  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(svg, { fileName: "logo.svg", type: "image/svg+xml" }) }),
    415
  );
  // SVG giả mạo đuôi/MIME ảnh -> chặn bằng Magic Bytes
  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(svg, { fileName: "logo.png", type: "image/png" }) }),
    415,
    "UNSUPPORTED_MEDIA_TYPE"
  );
  expectError(
    await kit.request("POST", "/profile/avatar", {
      token,
      formData: toForm(Buffer.from("<html><script>alert(1)</script></html>"), { fileName: "p.jpg", type: "image/jpeg" }),
    }),
    415
  );
  expectError(
    await kit.request("POST", "/profile/avatar", {
      token,
      formData: toForm(Buffer.concat([Buffer.from("MZ"), Buffer.alloc(300, 7)]), { fileName: "virus.png", type: "image/png" }),
    }),
    415
  );

  // Polyglot: PNG hợp lệ + HTML/script nối đuôi
  const polyglot = Buffer.concat([png, Buffer.from("<script>fetch('//evil')</script>")]);
  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(polyglot) }),
    415,
    "ACTIVE_CONTENT_DETECTED"
  );
  // PNG hợp lệ nhưng khai tên .html
  expectError(await kit.request("POST", "/profile/avatar", { token, formData: toForm(png, { fileName: "a.html" }) }), 415);

  expectError(await kit.request("POST", "/profile/avatar", { token, formData: toForm(Buffer.alloc(0)) }), 400, "EMPTY_FILE");
  expectError(await kit.request("POST", "/profile/avatar", { token, formData: new FormData() }), 400, "FILE_REQUIRED");
  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(png, { field: "avatar" }) }),
    400,
    "UNEXPECTED_FILE_FIELD"
  );

  const two = new FormData();
  two.append("file", new Blob([png], { type: "image/png" }), "1.png");
  two.append("file", new Blob([png], { type: "image/png" }), "2.png");
  expectError(await kit.request("POST", "/profile/avatar", { token, formData: two }), 400);

  expectError(await kit.request("POST", "/profile/avatar", { token, body: { file: "x" } }), 400, "FILE_REQUIRED");

  assert.equal(dirEntries("avatars").length, before, "không được ghi file nào xuống đĩa khi bị từ chối");
  const me = await kit.request("GET", "/profile", { token });
  assert.equal(me.body.data.profile.avatarUrl, null);
});

test("A5. Avatar: vượt 2MB -> 413 FILE_TOO_LARGE; ảnh < 32px, > 4096px, decompression bomb -> 400", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const before = dirEntries("avatars").length;

  const huge = Buffer.concat([makePng(64, 64), Buffer.alloc(env.upload.avatarMaxBytes + 1)]);
  expectError(await kit.request("POST", "/profile/avatar", { token, formData: toForm(huge) }), 413, "FILE_TOO_LARGE");

  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(makePng(31, 31)) }),
    400,
    "IMAGE_TOO_SMALL"
  );
  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(makePng(5000, 64, { real: false })) }),
    400,
    "IMAGE_DIMENSIONS_TOO_LARGE"
  );
  expectError(
    await kit.request("POST", "/profile/avatar", { token, formData: toForm(makePng(60000, 60000, { real: false })) }),
    400,
    "IMAGE_DIMENSIONS_TOO_LARGE"
  );
  expectError(
    await kit.request("POST", "/profile/avatar", {
      token,
      formData: toForm(makeWebpExtended(16384, 16384), { fileName: "b.webp", type: "image/webp" }),
    }),
    400,
    "IMAGE_DIMENSIONS_TOO_LARGE"
  );

  assert.equal(dirEntries("avatars").length, before);
});

// ===========================================================================
// 3. Floorplan
// ===========================================================================
test("F1. Floorplan: upload / list / delete lưu cô lập theo floorplans/<userId>/<uuid>.<ext>", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();

  const empty = await kit.request("GET", "/uploads/floorplans", { token });
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data.items, []);
  assert.equal(empty.body.data.limit, 5);

  const jpg = makeJpeg(1200, 800);
  const created = await kit.request("POST", "/uploads/floorplans", {
    token,
    formData: toForm(jpg, { fileName: "../../mat bang nhà.jpg", type: "image/jpeg" }),
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const item = created.body.data.floorplan;
  assert.match(item.fileName, new RegExp(`^${UUID_RE}\\.jpg$`));
  assert.equal(item.url, `/uploads/floorplans/${user.id}/${item.fileName}`);
  assert.equal(item.mimeType, "image/jpeg");
  assert.equal(item.size, jpg.length);
  assert.equal(created.body.data.count, 1);

  const stored = path.join(env.upload.dir, "floorplans", user.id, item.fileName);
  assert.ok(fs.readFileSync(stored).equals(jpg));

  const list = await kit.request("GET", "/uploads/floorplans", { token });
  assert.equal(list.body.data.count, 1);
  assert.equal(list.body.data.items[0].url, item.url);

  const served = await kit.fetchRaw(item.url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("x-content-type-options"), "nosniff");
  assert.match(served.headers.get("content-type"), /^image\/jpeg/);

  const del = await kit.request("DELETE", `/uploads/floorplans/${item.fileName}`, { token });
  assert.equal(del.status, 200);
  assert.equal(fs.existsSync(stored), false);
  assert.equal((await kit.fetchRaw(item.url)).status, 404);
  expectError(await kit.request("DELETE", `/uploads/floorplans/${item.fileName}`, { token }), 404, "FLOORPLAN_NOT_FOUND");
});

test("F2. Floorplan: chạm trần 5 ảnh -> 409, KHÔNG tự xóa ngầm ảnh cũ; xóa 1 ảnh rồi tải lại được", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();
  const limit = env.upload.floorplanMaxFilesPerUser;
  assert.equal(limit, 5);

  const urls = [];
  for (let i = 0; i < limit; i += 1) {
    const res = await kit.request("POST", "/uploads/floorplans", {
      token,
      formData: toForm(makePng(64 + i, 64)),
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    urls.push(res.body.data.floorplan);
  }

  const sixth = await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makePng(80, 80)) });
  expectError(sixth, 409, "FLOORPLAN_LIMIT_REACHED");
  assert.match(sixth.body.message, /xóa/);

  const userDir = path.join(env.upload.dir, "floorplans", user.id);
  assert.equal(fs.readdirSync(userDir).length, limit);
  for (const f of urls) {
    assert.ok(fs.existsSync(path.join(userDir, f.fileName)), "ảnh cũ phải còn nguyên");
    assert.equal((await kit.fetchRaw(f.url)).status, 200);
  }

  // Upload song song khi còn đúng 1 slot: chỉ 1 request được thắng
  const del = await kit.request("DELETE", `/uploads/floorplans/${urls[0].fileName}`, { token });
  assert.equal(del.status, 200);
  const racers = await Promise.all(
    [1, 2, 3].map((n) =>
      kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makePng(70 + n, 70)) })
    )
  );
  assert.equal(racers.filter((r) => r.status === 201).length, 1);
  assert.equal(racers.filter((r) => r.status === 409).length, 2);
  assert.equal(fs.readdirSync(userDir).length, limit);
});

test("F3. Floorplan: giới hạn 5MB -> 413; chặn SVG/polyglot; Floorplan > 8192px hoặc > 25MP; cho phép 5000x5000", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();

  const huge = Buffer.concat([makeJpeg(100, 100), Buffer.alloc(env.upload.floorplanMaxBytes + 1)]);
  expectError(await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(huge, { fileName: "a.jpg", type: "image/jpeg" }) }), 413, "FILE_TOO_LARGE");

  expectError(
    await kit.request("POST", "/uploads/floorplans", {
      token,
      formData: toForm(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), { fileName: "plan.svg", type: "image/svg+xml" }),
    }),
    415
  );
  expectError(
    await kit.request("POST", "/uploads/floorplans", {
      token,
      formData: toForm(makeJpeg(100, 100, { comment: "<script>x</script>" }), { fileName: "a.jpg", type: "image/jpeg" }),
    }),
    415,
    "ACTIVE_CONTENT_DETECTED"
  );
  expectError(
    await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makeJpeg(8193, 500), { fileName: "a.jpg" }) }),
    400,
    "IMAGE_DIMENSIONS_TOO_LARGE"
  );
  expectError(
    await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makeJpeg(5001, 5000), { fileName: "a.jpg" }) }),
    400,
    "IMAGE_DIMENSIONS_TOO_LARGE"
  );
  expectError(
    await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makePng(30000, 30000, { real: false })) }),
    400,
    "IMAGE_DIMENSIONS_TOO_LARGE"
  );
  expectError(await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makePng(16, 400)) }), 400, "IMAGE_TOO_SMALL");

  const userDir = path.join(env.upload.dir, "floorplans", user.id);
  assert.equal(fs.existsSync(userDir) ? fs.readdirSync(userDir).length : 0, 0);

  const ok = await kit.request("POST", "/uploads/floorplans", {
    token,
    formData: toForm(makeJpeg(5000, 5000), { fileName: "big.jpg", type: "image/jpeg" }),
  });
  assert.equal(ok.status, 201);
});

test("F4. IDOR & Path Traversal: không xóa/đọc ảnh của user khác, :fileName phải đúng regex <uuid>.(jpg|png|webp)", { skip: SKIP }, async () => {
  const owner = await kit.createUser();
  const attacker = await kit.createUser();

  const up = await kit.request("POST", "/uploads/floorplans", { token: owner.token, formData: toForm(makePng(64, 64)) });
  assert.equal(up.status, 201);
  const { fileName, url } = up.body.data.floorplan;
  const ownerFile = path.join(env.upload.dir, "floorplans", owner.user.id, fileName);

  // Attacker biết đúng tên file nhưng DELETE chỉ tìm trong thư mục của chính họ -> 404
  expectError(await kit.request("DELETE", `/uploads/floorplans/${fileName}`, { token: attacker.token }), 404, "FLOORPLAN_NOT_FOUND");
  assert.ok(fs.existsSync(ownerFile), "ảnh của chủ sở hữu không được bị xóa");

  const attackerList = await kit.request("GET", "/uploads/floorplans", { token: attacker.token });
  assert.equal(attackerList.body.data.count, 0);

  // Tạo sẵn file nhạy cảm ngoài thư mục floorplans để chắc chắn traversal không xóa được
  const sentinel = path.join(env.upload.dir, "avatars", `${crypto.randomUUID()}.png`);
  fs.mkdirSync(path.dirname(sentinel), { recursive: true });
  fs.writeFileSync(sentinel, makePng(64, 64));

  const badNames = [
    "..%2F..%2Favatars%2F" + path.basename(sentinel),
    "..%5C..%5Cavatars%5C" + path.basename(sentinel),
    "%2e%2e%2f%2e%2e%2f" + path.basename(sentinel),
    "evil.png",
    `${fileName.toUpperCase()}`,
    `${crypto.randomUUID()}.svg`,
    `${crypto.randomUUID()}.png%00.jpg`,
    `${crypto.randomUUID()}.png.exe`,
    `${owner.user.id}%2F${fileName}`,
  ];
  for (const name of badNames) {
    const res = await kit.request("DELETE", `/uploads/floorplans/${name}`, { token: attacker.token });
    assert.equal(res.status, 400, `${name} -> ${res.status} ${JSON.stringify(res.body)}`);
    assert.equal(res.body.meta.code, "VALIDATION_ERROR");
  }
  assert.ok(fs.existsSync(sentinel));
  assert.ok(fs.existsSync(ownerFile));

  // Static: chỉ phục vụ đúng mẫu đường dẫn do hệ thống sinh
  assert.equal((await kit.fetchRaw(url)).status, 200);
  assert.equal((await kit.fetchRaw(`/uploads/floorplans/${owner.user.id}/`)).status, 404);
  assert.equal((await kit.fetchRaw(`/uploads/floorplans/${owner.user.id}`)).status, 404);
  assert.equal((await kit.fetchRaw(`/uploads/floorplans`)).status, 404);
  assert.equal((await kit.fetchRaw(`/uploads/avatars/%2e%2e%2f%2e%2e%2f.env`)).status, 404);
  assert.equal((await kit.fetchRaw(`/uploads/avatars/not-a-uuid.png`)).status, 404);
  assert.equal((await kit.fetchRaw(`/uploads/.hidden`)).status, 404);
  assert.equal((await kit.fetchRaw(url, { method: "POST" })).status, 404);

  // File lạ (svg/html) bị đặt thủ công vào thư mục cũng KHÔNG được phục vụ
  const strangeName = `${crypto.randomUUID()}.svg`;
  fs.writeFileSync(path.join(env.upload.dir, "avatars", strangeName), "<svg xmlns='http://www.w3.org/2000/svg'/>");
  assert.equal((await kit.fetchRaw(`/uploads/avatars/${strangeName}`)).status, 404);
});

// ===========================================================================
// 4. floorplanUrl trong saved_readings.input_payload
// ===========================================================================
test("R1. saved_readings: floorplanUrl chỉ nhận đúng mẫu & thuộc chính user; bị từ chối khi sai mẫu / của người khác / feature không phù hợp", { skip: SKIP }, async () => {
  const owner = await kit.createUser();
  const other = await kit.createUser();

  const mine = (await kit.request("POST", "/uploads/floorplans", { token: owner.token, formData: toForm(makePng(64, 64)) })).body.data.floorplan;
  const theirs = (await kit.request("POST", "/uploads/floorplans", { token: other.token, formData: toForm(makePng(64, 64)) })).body.data.floorplan;

  const kymonBase = { mode: "chart", date: "2026-12-27", hour: 10, minute: 0 };

  const saved = await kit.request("POST", "/readings", {
    token: owner.token,
    body: { feature: "kymon", inputPayload: { ...kymonBase, floorplanUrl: mine.url, floorplanRotation: 135.04 } },
  });
  assert.equal(saved.status, 201, JSON.stringify(saved.body));
  assert.equal(saved.body.data.reading.inputPayload.floorplanUrl, mine.url);
  assert.equal(saved.body.data.reading.inputPayload.floorplanRotation, 135);

  const detail = await kit.request("GET", `/readings/${saved.body.data.reading.id}`, { token: owner.token });
  assert.equal(detail.body.data.reading.inputPayload.floorplanUrl, mine.url);

  const house = await kit.request("POST", "/readings", {
    token: owner.token,
    body: { feature: "phitinh", inputPayload: { mode: "house", degree: 180, period: 9, floorplanUrl: mine.url } },
  });
  assert.equal(house.status, 201, JSON.stringify(house.body));
  assert.equal(house.body.data.reading.inputPayload.floorplanUrl, mine.url);

  // Ảnh của user khác (đúng mẫu nhưng sai chủ sở hữu) -> 400 FLOORPLAN_URL_INVALID
  expectError(
    await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "kymon", inputPayload: { ...kymonBase, floorplanUrl: theirs.url } },
    }),
    400,
    "FLOORPLAN_URL_INVALID"
  );

  // Sai mẫu -> 400 VALIDATION_ERROR
  for (const bad of [
    "http://evil.example/a.png",
    `/uploads/floorplans/${owner.user.id}/../../avatars/x.png`,
    `/uploads/floorplans/${owner.user.id}/${crypto.randomUUID()}.svg`,
    `/uploads/floorplans/${owner.user.id}/${crypto.randomUUID()}.gif`,
    `/uploads/avatars/${crypto.randomUUID()}.png`,
    `/uploads/floorplans/${owner.user.id}/evil.png`,
    `${mine.url}?x=1`,
    `${mine.url}/`,
    12345,
    null,
  ]) {
    const res = await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "kymon", inputPayload: { ...kymonBase, floorplanUrl: bad } },
    });
    assert.equal(res.status, 400, `${bad} -> ${JSON.stringify(res.body)}`);
    assert.equal(res.body.meta.code, "VALIDATION_ERROR");
  }

  // Rotation sai / thiếu url
  for (const badRotation of [-1, 361, "90", null]) {
    const res = await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "kymon", inputPayload: { ...kymonBase, floorplanUrl: mine.url, floorplanRotation: badRotation } },
    });
    assert.equal(res.status, 400);
  }
  expectError(
    await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "kymon", inputPayload: { ...kymonBase, floorplanRotation: 90 } },
    }),
    400,
    "VALIDATION_ERROR"
  );

  // Feature không hỗ trợ / Phi Tinh chế độ time
  expectError(
    await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "sim", inputPayload: { phone: "0914681913", floorplanUrl: mine.url } },
    }),
    400,
    "VALIDATION_ERROR"
  );
  expectError(
    await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "phitinh", inputPayload: { mode: "time", date: "2026-12-27", hour: 10, floorplanUrl: mine.url } },
    }),
    400,
    "VALIDATION_ERROR"
  );
});

test("R2. Xóa ảnh mặt bằng do người dùng chủ động không làm gãy bản ghi saved_readings (chỉ còn URL, UI fallback onError)", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const plan = (await kit.request("POST", "/uploads/floorplans", { token, formData: toForm(makePng(64, 64)) })).body.data.floorplan;
  const saved = await kit.request("POST", "/readings", {
    token,
    body: { feature: "phitinh", inputPayload: { mode: "house", degree: 90, period: 8, floorplanUrl: plan.url } },
  });
  assert.equal(saved.status, 201);

  assert.equal((await kit.request("DELETE", `/uploads/floorplans/${plan.fileName}`, { token })).status, 200);

  const detail = await kit.request("GET", `/readings/${saved.body.data.reading.id}`, { token });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.reading.inputPayload.floorplanUrl, plan.url);
});
