/**
 * CLI an toàn nâng quyền tài khoản lên ADMIN và ghi nhận AdminAuditLog.
 *
 * Cách dùng:
 *   npm run promote:admin -- admin@lichphongthuy.vn
 *   node apps/api/scripts/promote-admin.js admin@lichphongthuy.vn
 */
const env = require("#config/env.js");
const prismaConfig = require("#config/prisma.js");
const db = require("#config/db.js");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseTargetEmail(argv = process.argv.slice(2)) {
  const cleaned = argv.filter((arg) => arg && arg !== "--");
  const rawEmail = cleaned[0] || "";
  const normalized = String(rawEmail).trim().toLowerCase();
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}

async function promoteUserToAdmin(email, { prisma = null } = {}) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    throw new Error("Email không hợp lệ. Cách dùng: npm run promote:admin -- <email>");
  }

  const client = prisma || prismaConfig.getPrismaClient();
  const existing = await client.user.findUnique({
    where: { email: normalized },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      status: true,
    },
  });

  if (!existing) {
    throw new Error(`Không tìm thấy tài khoản với email "${normalized}".`);
  }

  if (existing.role === "admin") {
    return {
      alreadyAdmin: true,
      user: existing,
    };
  }

  const updated = await client.$transaction(async (tx) => {
    const nextUser = await tx.user.update({
      where: { id: existing.id },
      data: { role: "admin" },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
      },
    });

    await tx.adminAuditLog.create({
      data: {
        adminId: nextUser.id,
        action: "USER_PROMOTED_ADMIN",
        targetType: "user",
        targetId: nextUser.id,
        metadata: {
          via: "cli",
          email: nextUser.email,
          previousRole: existing.role,
          nextRole: "admin",
        },
        ip: "cli",
      },
    });

    return nextUser;
  });

  return {
    alreadyAdmin: false,
    user: updated,
  };
}

async function main() {
  const targetEmail = parseTargetEmail();
  if (!targetEmail) {
    console.error("Thiếu hoặc sai định dạng email.");
    console.error("Cách dùng: npm run promote:admin -- <email>");
    process.exit(1);
  }

  if (!env.db.isConfigured) {
    console.error(
      "[promote:admin] Chưa cấu hình kết nối PostgreSQL trong apps/api/.env (DB_PASSWORD hoặc DATABASE_URL)."
    );
    process.exit(1);
  }

  try {
    const result = await promoteUserToAdmin(targetEmail);
    if (result.alreadyAdmin) {
      console.log(
        `[promote:admin] Tài khoản "${result.user.email}" (${result.user.fullName}) đã có quyền ADMIN (trạng thái: ${result.user.status}).`
      );
    } else {
      console.log(
        `[promote:admin] Đã cấp quyền ADMIN thành công cho "${result.user.email}" (${result.user.fullName}) và ghi nhận AdminAuditLog.`
      );
    }
  } catch (err) {
    console.error(`[promote:admin] Thất bại: ${err.message || err}`);
    process.exitCode = 1;
  } finally {
    await db.closePool().catch(() => {});
    await prismaConfig.disconnectPrisma().catch(() => {});
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  parseTargetEmail,
  promoteUserToAdmin,
};
