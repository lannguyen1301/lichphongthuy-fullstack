const prismaConfig = require("#config/prisma.js");

const GLOBAL_SETTING_KEY = "global";

const DEFAULT_SYSTEM_SETTING = Object.freeze({
  key: GLOBAL_SETTING_KEY,
  aiEnabled: true,
  announcementEnabled: false,
  announcementText: "",
  announcementTone: "info",
  updatedAt: null,
  updatedById: null,
  updatedBy: null,
});

const SETTING_INCLUDE = Object.freeze({
  updatedBy: {
    select: {
      id: true,
      email: true,
      fullName: true,
    },
  },
});

function toSystemSettingDto(record) {
  if (!record) {
    return { ...DEFAULT_SYSTEM_SETTING };
  }
  return {
    key: record.key || GLOBAL_SETTING_KEY,
    aiEnabled: Boolean(record.aiEnabled),
    announcementEnabled: Boolean(record.announcementEnabled),
    announcementText: String(record.announcementText || ""),
    announcementTone: record.announcementTone || "info",
    updatedAt: record.updatedAt || null,
    updatedById: record.updatedById || null,
    updatedBy: record.updatedBy
      ? {
          id: record.updatedBy.id,
          email: record.updatedBy.email,
          fullName: record.updatedBy.fullName,
        }
      : null,
  };
}

/**
 * Đọc bản ghi cấu hình vận hành toàn hệ thống (`key = "global"`).
 * Nếu chưa tồn tại trong CSDL thì trả về mặc định an toàn (aiEnabled=true, announcementEnabled=false).
 */
async function getGlobalSetting(tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.systemSetting.findUnique({
    where: { key: GLOBAL_SETTING_KEY },
    include: SETTING_INCLUDE,
  });
  return toSystemSettingDto(record);
}

/**
 * Cập nhật (upsert) bản ghi cấu hình vận hành toàn hệ thống (`key = "global"`).
 */
async function upsertGlobalSetting(
  {
    aiEnabled = true,
    announcementEnabled = false,
    announcementText = "",
    announcementTone = "info",
    updatedById = null,
  },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.systemSetting.upsert({
    where: { key: GLOBAL_SETTING_KEY },
    create: {
      key: GLOBAL_SETTING_KEY,
      aiEnabled: Boolean(aiEnabled),
      announcementEnabled: Boolean(announcementEnabled),
      announcementText: String(announcementText || ""),
      announcementTone: announcementTone || "info",
      updatedById: updatedById || null,
    },
    update: {
      aiEnabled: Boolean(aiEnabled),
      announcementEnabled: Boolean(announcementEnabled),
      announcementText: String(announcementText || ""),
      announcementTone: announcementTone || "info",
      updatedById: updatedById || null,
    },
    include: SETTING_INCLUDE,
  });
  return toSystemSettingDto(record);
}

module.exports = {
  GLOBAL_SETTING_KEY,
  DEFAULT_SYSTEM_SETTING,
  toSystemSettingDto,
  getGlobalSetting,
  upsertGlobalSetting,
};
