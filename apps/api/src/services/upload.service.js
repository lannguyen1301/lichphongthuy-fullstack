const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { MIME_BY_EXT } = require("#utils/fileSignature.js");
const {
  UUID_REGEX,
  STORED_FILE_NAME_REGEX,
  AVATAR_URL_REGEX,
  FLOORPLAN_URL_SHAPE_REGEX,
} = require("#utils/uploadPaths.js");
const userRepository = require("#repositories/user.repository.js");
const profileService = require("#services/profile.service.js");


const AVATAR_SUBDIR = "avatars";
const FLOORPLAN_SUBDIR = "floorplans";

// Khóa tuần tự theo user trong tiến trình hiện tại để 2 request upload song song
// không cùng vượt trần số ảnh mặt bằng (kiểm tra đếm + ghi file là một đoạn găng).
const userLocks = new Map();

async function withUserLock(userId, work) {
  const previous = userLocks.get(userId) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => gate);
  userLocks.set(userId, chained);
  try {
    await previous;
    return await work();
  } finally {
    release();
    if (userLocks.get(userId) === chained) userLocks.delete(userId);
  }
}

function getUploadRoot() {
  return path.resolve(env.upload.dir);
}

/**
 * Ghép đường dẫn tuyệt đối bên trong thư mục upload; ném lỗi nếu thoát khỏi gốc (path traversal).
 * @param {...string} segments
 */
function resolveInsideRoot(...segments) {
  const root = getUploadRoot();
  const target = path.resolve(root, ...segments);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw ApiError.badRequest("Đường dẫn tệp không hợp lệ", { code: "PATH_TRAVERSAL_BLOCKED" });
  }
  return target;
}

function assertUserId(userId) {
  if (typeof userId !== "string" || !UUID_REGEX.test(userId)) {
    throw ApiError.unauthorized("Định danh tài khoản không hợp lệ", { code: "USER_NOT_FOUND" });
  }
}

function generateStoredFileName(ext) {
  if (!MIME_BY_EXT[ext]) {
    throw new TypeError(`upload.service: đuôi file không hợp lệ "${ext}"`);
  }
  return `${crypto.randomUUID()}.${ext}`;
}

async function writeNewFile(absolutePath, buffer) {
  await fs.promises.mkdir(path.dirname(absolutePath), { recursive: true });
  // flag "wx": không bao giờ ghi đè file có sẵn
  await fs.promises.writeFile(absolutePath, buffer, { flag: "wx", mode: 0o644 });
}

async function safeUnlink(absolutePath) {
  try {
    await fs.promises.unlink(absolutePath);
    return true;
  } catch (err) {
    if (err && err.code === "ENOENT") return false;
    // Không để lỗi dọn dẹp làm hỏng request chính
    return false;
  }
}

// ---------------------------------------------------------------------------
// AVATAR
// ---------------------------------------------------------------------------
function avatarUrlToAbsolutePath(avatarUrl) {
  if (typeof avatarUrl !== "string") return null;
  const match = AVATAR_URL_REGEX.exec(avatarUrl);
  if (!match) return null; // URL ngoài hệ thống / không đúng mẫu -> không đụng tới đĩa
  return resolveInsideRoot(AVATAR_SUBDIR, match[1]);
}

/**
 * Lưu avatar mới: ghi file -> cập nhật DB -> xóa file cũ.
 * Nếu bước DB lỗi thì xóa file vừa ghi để không rác đĩa.
 */
async function saveAvatar(userId, image) {
  assertUserId(userId);
  const current = await userRepository.findById(userId);
  if (!current) {
    throw ApiError.unauthorized("Không tìm thấy tài khoản người dùng", { code: "USER_NOT_FOUND" });
  }

  const fileName = generateStoredFileName(image.ext);
  const absolutePath = resolveInsideRoot(AVATAR_SUBDIR, fileName);
  const avatarUrl = `${env.upload.publicPath}/${AVATAR_SUBDIR}/${fileName}`;

  await writeNewFile(absolutePath, image.buffer);

  let updated;
  try {
    updated = await userRepository.updateAvatarUrl(userId, avatarUrl);
  } catch (err) {
    await safeUnlink(absolutePath);
    throw err;
  }
  if (!updated) {
    await safeUnlink(absolutePath);
    throw ApiError.unauthorized("Không tìm thấy tài khoản người dùng", { code: "USER_NOT_FOUND" });
  }

  const oldPath = avatarUrlToAbsolutePath(current.avatar_url);
  if (oldPath && oldPath !== absolutePath) await safeUnlink(oldPath);

  return profileService.getProfile(userId);
}

async function deleteAvatar(userId) {
  assertUserId(userId);
  const current = await userRepository.findById(userId);
  if (!current) {
    throw ApiError.unauthorized("Không tìm thấy tài khoản người dùng", { code: "USER_NOT_FOUND" });
  }

  const updated = await userRepository.updateAvatarUrl(userId, null);
  if (!updated) {
    throw ApiError.unauthorized("Không tìm thấy tài khoản người dùng", { code: "USER_NOT_FOUND" });
  }

  const oldPath = avatarUrlToAbsolutePath(current.avatar_url);
  if (oldPath) await safeUnlink(oldPath);

  return profileService.getProfile(userId);
}

// ---------------------------------------------------------------------------
// FLOORPLAN (cô lập theo thư mục floorplans/<userId>/)
// ---------------------------------------------------------------------------
function floorplanDirOf(userId) {
  assertUserId(userId);
  return resolveInsideRoot(FLOORPLAN_SUBDIR, userId);
}

function toFloorplanItem(userId, fileName, stat) {
  const ext = path.extname(fileName).slice(1);
  return {
    fileName,
    url: `${env.upload.publicPath}/${FLOORPLAN_SUBDIR}/${userId}/${fileName}`,
    mimeType: MIME_BY_EXT[ext] || "application/octet-stream",
    size: stat.size,
    createdAt: new Date(stat.birthtimeMs || stat.mtimeMs).toISOString(),
    _sortKey: stat.mtimeMs,
  };
}

async function listFloorplanFiles(userId) {
  const dir = floorplanDirOf(userId);
  let names;
  try {
    names = await fs.promises.readdir(dir);
  } catch (err) {
    if (err && err.code === "ENOENT") return [];
    throw err;
  }

  const items = [];
  for (const name of names) {
    if (!STORED_FILE_NAME_REGEX.test(name)) continue;
    try {
      const stat = await fs.promises.stat(path.join(dir, name));
      if (stat.isFile()) items.push(toFloorplanItem(userId, name, stat));
    } catch (_err) {
      // File biến mất giữa chừng -> bỏ qua
    }
  }

  items.sort((a, b) => b._sortKey - a._sortKey || a.fileName.localeCompare(b.fileName));
  return items.map(({ _sortKey, ...rest }) => rest);
}

function buildFloorplanListResponse(items) {
  return {
    items,
    count: items.length,
    limit: env.upload.floorplanMaxFilesPerUser,
    maxBytes: env.upload.floorplanMaxBytes,
  };
}

async function listFloorplans(userId) {
  return buildFloorplanListResponse(await listFloorplanFiles(userId));
}

async function saveFloorplan(userId, image) {
  assertUserId(userId);

  return withUserLock(userId, async () => {
    const existing = await listFloorplanFiles(userId);
    const limit = env.upload.floorplanMaxFilesPerUser;
    if (existing.length >= limit) {
      // TUYỆT ĐỐI không tự xóa ngầm ảnh cũ (tránh gãy ảnh trong saved_readings): yêu cầu user chủ động xóa
      throw ApiError.conflict(
        `Bạn đã tải lên tối đa ${limit} ảnh mặt bằng. Vui lòng xóa bớt một ảnh cũ trước khi tải ảnh mới.`,
        { code: "FLOORPLAN_LIMIT_REACHED" }
      );
    }

    const fileName = generateStoredFileName(image.ext);
    const absolutePath = resolveInsideRoot(FLOORPLAN_SUBDIR, userId, fileName);
    await writeNewFile(absolutePath, image.buffer);

    const stat = await fs.promises.stat(absolutePath);
    const item = toFloorplanItem(userId, fileName, stat);
    delete item._sortKey;

    return {
      floorplan: item,
      count: existing.length + 1,
      limit,
    };
  });
}

async function deleteFloorplan(userId, fileName) {
  assertUserId(userId);
  if (typeof fileName !== "string" || !STORED_FILE_NAME_REGEX.test(fileName)) {
    throw ApiError.badRequest("Tên tệp ảnh mặt bằng không hợp lệ", { code: "VALIDATION_ERROR" });
  }

  // Đường dẫn luôn nằm trong thư mục của chính user (userId lấy từ JWT) => chống IDOR
  const absolutePath = resolveInsideRoot(FLOORPLAN_SUBDIR, userId, fileName);
  try {
    await fs.promises.unlink(absolutePath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      throw ApiError.notFound("Không tìm thấy ảnh mặt bằng", { code: "FLOORPLAN_NOT_FOUND" });
    }
    throw err;
  }

  return { fileName };
}

// ---------------------------------------------------------------------------
// Ràng buộc floorplanUrl lưu trong saved_readings.input_payload
// ---------------------------------------------------------------------------
function isFloorplanUrlShapeValid(value) {
  return typeof value === "string" && FLOORPLAN_URL_SHAPE_REGEX.test(value);
}

/**
 * Chỉ chấp nhận đường dẫn đúng mẫu /uploads/floorplans/<userId>/<uuid>.(jpg|png|webp)
 * thuộc chính user đang đăng nhập.
 */
function isFloorplanUrlOwnedBy(userId, value) {
  if (typeof userId !== "string" || !UUID_REGEX.test(userId)) return false;
  if (!isFloorplanUrlShapeValid(value)) return false;
  return value.startsWith(`${env.upload.publicPath}/${FLOORPLAN_SUBDIR}/${userId}/`);
}

function assertFloorplanUrlOwnedBy(userId, value) {
  if (!isFloorplanUrlOwnedBy(userId, value)) {
    throw ApiError.badRequest(
      "floorplanUrl phải là ảnh mặt bằng do chính bạn đã tải lên (/uploads/floorplans/<userId>/<uuid>.jpg|png|webp)",
      { code: "FLOORPLAN_URL_INVALID" }
    );
  }
}

module.exports = {
  resolveInsideRoot,
  saveAvatar,
  deleteAvatar,
  listFloorplans,
  saveFloorplan,
  deleteFloorplan,
  isFloorplanUrlShapeValid,
  isFloorplanUrlOwnedBy,
  assertFloorplanUrlOwnedBy,
};
