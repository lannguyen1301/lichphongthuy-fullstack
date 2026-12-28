const ApiError = require("#utils/ApiError.js");
const prismaConfig = require("#config/prisma.js");
const { parseCursorRequest, buildCursorMeta } = require("#utils/cursor.js");
const familyMemberRepository = require("#repositories/familyMember.repository.js");
const { MAX_FAMILY_MEMBERS_PER_USER } = require("#validations/familyMember.validation.js");

const MAX_TX_RETRIES = 5;

function memberNotFound() {
  // Luôn 404 (không phân biệt "không tồn tại" và "của người khác") để không lộ sự tồn tại của ID
  return ApiError.notFound("Không tìm thấy hồ sơ người thân", {
    code: "FAMILY_MEMBER_NOT_FOUND",
  });
}

function isSerializationConflict(err) {
  return Boolean(err && (err.code === "P2034" || err.code === "40001"));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function listMembers(userId, query) {
  // Cursor opt-in: `cursor` hiện diện ("" = trang đầu). Vắng mặt -> giữ nguyên offset page/limit.
  if (query.cursor !== undefined) {
    const { keys } = parseCursorRequest("familyMember", query.sort, query.cursor);
    const { items, hasMore, nextKeys } = await familyMemberRepository.listKeysetByUser(userId, {
      limit: query.limit,
      relation: query.relation,
      cursorKeys: keys,
    });
    return {
      items,
      meta: buildCursorMeta("familyMember", query.sort, { limit: query.limit, hasMore, nextKeys }),
    };
  }

  const { items, total } = await familyMemberRepository.listByUser(userId, query);
  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

async function getStats(userId) {
  return { stats: await familyMemberRepository.getStatsByUser(userId) };
}

async function getMember(userId, id) {
  const member = await familyMemberRepository.findByIdAndUser(id, userId);
  if (!member) throw memberNotFound();
  return { familyMember: member };
}

/**
 * Tạo người thân với giới hạn tối đa MAX_FAMILY_MEMBERS_PER_USER.
 * Đếm + tạo trong cùng 1 transaction Serializable để chặn request song song vượt giới hạn.
 */
async function createMember(userId, data) {
  for (let attempt = 1; attempt <= MAX_TX_RETRIES; attempt += 1) {
    try {
      const created = await prismaConfig.runInTransaction(
        async (tx) => {
          const current = await familyMemberRepository.countByUser(userId, tx);
          if (current >= MAX_FAMILY_MEMBERS_PER_USER) {
            throw ApiError.conflict(
              `Mỗi tài khoản chỉ được lưu tối đa ${MAX_FAMILY_MEMBERS_PER_USER} hồ sơ người thân`,
              { code: "FAMILY_MEMBER_LIMIT_REACHED" }
            );
          }
          return familyMemberRepository.create(userId, data, tx);
        },
        { isolationLevel: "Serializable" }
      );
      return { familyMember: created };
    } catch (err) {
      if (isSerializationConflict(err) && attempt < MAX_TX_RETRIES) {
        await sleep(10 * attempt + Math.floor(Math.random() * 20));
        continue;
      }
      if (isSerializationConflict(err)) {
        throw ApiError.conflict("Hệ thống đang bận, vui lòng thử lại", {
          code: "TRANSACTION_CONFLICT",
        });
      }
      throw err;
    }
  }
  /* istanbul ignore next */
  throw ApiError.internal();
}

async function updateMember(userId, id, patch) {
  const updated = await familyMemberRepository.updateByIdAndUser(id, userId, patch);
  if (!updated) throw memberNotFound();
  return { familyMember: updated };
}

async function deleteMember(userId, id) {
  const deleted = await familyMemberRepository.deleteByIdAndUser(id, userId);
  if (!deleted) throw memberNotFound();
  return { id };
}

module.exports = {
  listMembers,
  getStats,
  getMember,
  createMember,
  updateMember,
  deleteMember,
};
