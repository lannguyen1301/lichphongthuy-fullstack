const env = require("#config/env.js");
const prismaConfig = require("#config/prisma.js");
const ApiError = require("#utils/ApiError.js");
const { triggerWebRevalidate } = require("#utils/webRevalidate.js");
const { validateDayForCalendar } = require("#validations/cms.validation.js");
const cmsRepository = require("#repositories/cms.repository.js");
const adminAuditLogRepository = require("#repositories/adminAuditLog.repository.js");
const { importDefaultCmsContent } = require("#services/cmsDefaults.service.js");

const PUBLIC_CMS_CACHE_TTL_MS = 60_000;
const publicCmsCache = new Map();

function getCachedPublicValue(cacheKey) {
  const entry = publicCmsCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.cachedAtMs >= PUBLIC_CMS_CACHE_TTL_MS) {
    publicCmsCache.delete(cacheKey);
    return null;
  }
  return entry.value;
}

function setCachedPublicValue(cacheKey, value) {
  if (publicCmsCache.size > 300) {
    publicCmsCache.clear();
  }
  publicCmsCache.set(cacheKey, { value, cachedAtMs: Date.now() });
}

function invalidatePublicCmsCache() {
  publicCmsCache.clear();
}

function buildPaginationMeta({ page, limit, total, extra = {} }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    ...extra,
  };
}

function mapCmsDbError(err, entityLabel = "Bản ghi CMS") {
  if (prismaConfig.isUniqueConstraintError(err)) {
    return ApiError.conflict(
      `${entityLabel} với đường dẫn (slug) này đã tồn tại, vui lòng chọn slug khác.`,
      { code: "CMS_SLUG_EXISTS" }
    );
  }
  return err;
}

function diffChangedFields(beforeObj, patchObj) {
  const changed = [];
  for (const [key, nextVal] of Object.entries(patchObj)) {
    if (nextVal === undefined) continue;
    const prevVal = beforeObj?.[key];
    if (JSON.stringify(prevVal ?? null) !== JSON.stringify(nextVal ?? null)) {
      changed.push(key);
    }
  }
  return changed;
}

// ============================================================================
// ADMIN CRUD — VĂN KHẤN (PRAYERS)
// ============================================================================

async function listAdminPrayers({
  page = 1,
  limit = 15,
  search = null,
  status = null,
  category = null,
} = {}) {
  const { items, total, availableCategories } = await cmsRepository.listAdminPrayers({
    page,
    limit,
    search,
    status,
    category,
  });
  return {
    items,
    meta: buildPaginationMeta({
      page,
      limit,
      total,
      extra: { availableCategories },
    }),
  };
}

async function createAdminPrayer({ payload, actor, ip = null }) {
  let result;
  try {
    result = await prismaConfig.runInTransaction(async (tx) => {
      const prayer = await cmsRepository.createPrayer(
        {
          slug: payload.slug,
          title: payload.title,
          category: payload.category,
          occasion: payload.occasion ?? null,
          summary: payload.summary ?? null,
          content: payload.content,
          offerings: payload.offerings ?? [],
          status: payload.status || "PUBLISHED",
          sortOrder: payload.sortOrder ?? 0,
          updatedById: actor?.id || null,
        },
        tx
      );

      const auditLog = await adminAuditLogRepository.createLog(
        {
          adminId: actor?.id || null,
          action: "CMS_CREATED",
          targetType: "cms_prayer",
          targetId: prayer.id,
          metadata: {
            contentType: "prayer",
            slug: prayer.slug,
            title: prayer.title,
            category: prayer.category,
            status: prayer.status,
          },
          ip,
        },
        tx
      );

      return { prayer, auditLogId: auditLog.id };
    });
  } catch (err) {
    throw mapCmsDbError(err, "Bài văn khấn");
  }

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate([
    "/van-khan",
    `/van-khan/${result.prayer.slug}`,
    "/sitemap.xml",
  ]);

  return { ...result, revalidate };
}

async function updateAdminPrayer({ id, patch, actor, ip = null }) {
  let result;
  try {
    result = await prismaConfig.runInTransaction(async (tx) => {
      const before = await cmsRepository.findPrayerById(id, tx);
      if (!before) {
        throw ApiError.notFound("Không tìm thấy bài văn khấn cần cập nhật", {
          code: "CMS_NOT_FOUND",
        });
      }

      const updateData = { updatedById: actor?.id || null };
      for (const field of [
        "slug",
        "title",
        "category",
        "occasion",
        "summary",
        "content",
        "offerings",
        "status",
        "sortOrder",
      ]) {
        if (patch[field] !== undefined) {
          updateData[field] = patch[field];
        }
      }

      const prayer = await cmsRepository.updatePrayer(id, updateData, tx);
      const changedFields = diffChangedFields(before, patch);

      const auditLog = await adminAuditLogRepository.createLog(
        {
          adminId: actor?.id || null,
          action: "CMS_UPDATED",
          targetType: "cms_prayer",
          targetId: prayer.id,
          metadata: {
            contentType: "prayer",
            slug: prayer.slug,
            previousSlug: before.slug !== prayer.slug ? before.slug : undefined,
            title: prayer.title,
            previousStatus: before.status,
            nextStatus: prayer.status,
            changedFields,
          },
          ip,
        },
        tx
      );

      return { prayer, previousSlug: before.slug, auditLogId: auditLog.id };
    });
  } catch (err) {
    throw mapCmsDbError(err, "Bài văn khấn");
  }

  invalidatePublicCmsCache();
  const paths = ["/van-khan", `/van-khan/${result.prayer.slug}`, "/sitemap.xml"];
  if (result.previousSlug && result.previousSlug !== result.prayer.slug) {
    paths.push(`/van-khan/${result.previousSlug}`);
  }
  const revalidate = await triggerWebRevalidate(paths);

  return {
    prayer: result.prayer,
    auditLogId: result.auditLogId,
    revalidate,
  };
}

async function deleteAdminPrayer({ id, actor, ip = null }) {
  const result = await prismaConfig.runInTransaction(async (tx) => {
    const existing = await cmsRepository.findPrayerById(id, tx);
    if (!existing) {
      throw ApiError.notFound("Không tìm thấy bài văn khấn cần xóa", {
        code: "CMS_NOT_FOUND",
      });
    }

    await cmsRepository.deletePrayer(id, tx);

    const auditLog = await adminAuditLogRepository.createLog(
      {
        adminId: actor?.id || null,
        action: "CMS_DELETED",
        targetType: "cms_prayer",
        targetId: existing.id,
        metadata: {
          contentType: "prayer",
          slug: existing.slug,
          title: existing.title,
          status: existing.status,
        },
        ip,
      },
      tx
    );

    return { deleted: existing, auditLogId: auditLog.id };
  });

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate([
    "/van-khan",
    `/van-khan/${result.deleted.slug}`,
    "/sitemap.xml",
  ]);

  return { ...result, revalidate };
}

// ============================================================================
// ADMIN CRUD — DANH NHÂN (FIGURES)
// ============================================================================

async function listAdminFigures({
  page = 1,
  limit = 15,
  search = null,
  status = null,
  birthMonth = null,
} = {}) {
  const { items, total } = await cmsRepository.listAdminFigures({
    page,
    limit,
    search,
    status,
    birthMonth,
  });
  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function createAdminFigure({ payload, actor, ip = null }) {
  let result;
  try {
    result = await prismaConfig.runInTransaction(async (tx) => {
      const figure = await cmsRepository.createFigure(
        {
          slug: payload.slug,
          name: payload.name,
          otherNames: payload.otherNames ?? [],
          birthDate: payload.birthDate ?? null,
          birthYear: payload.birthYear ?? null,
          deathDate: payload.deathDate ?? null,
          deathYear: payload.deathYear ?? null,
          birthMonth: payload.birthMonth ?? null,
          hometown: payload.hometown ?? null,
          field: payload.field ?? null,
          categoryId: payload.categoryId ?? null,
          summary: payload.summary ?? null,
          biography: payload.biography ?? [],
          quote: payload.quote ?? null,
          coverImage: payload.coverImage ?? null,
          sourceNote: payload.sourceNote ?? null,
          status: payload.status || "PUBLISHED",
          updatedById: actor?.id || null,
        },
        tx
      );

      const auditLog = await adminAuditLogRepository.createLog(
        {
          adminId: actor?.id || null,
          action: "CMS_CREATED",
          targetType: "cms_figure",
          targetId: figure.id,
          metadata: {
            contentType: "figure",
            slug: figure.slug,
            name: figure.name,
            status: figure.status,
          },
          ip,
        },
        tx
      );

      return { figure, auditLogId: auditLog.id };
    });
  } catch (err) {
    throw mapCmsDbError(err, "Hồ sơ danh nhân");
  }

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate([
    "/danh-nhan",
    `/danh-nhan/${result.figure.slug}`,
    "/",
    "/sitemap.xml",
  ]);

  return { ...result, revalidate };
}

async function updateAdminFigure({ id, patch, actor, ip = null }) {
  let result;
  try {
    result = await prismaConfig.runInTransaction(async (tx) => {
      const before = await cmsRepository.findFigureById(id, tx);
      if (!before) {
        throw ApiError.notFound("Không tìm thấy hồ sơ danh nhân cần cập nhật", {
          code: "CMS_NOT_FOUND",
        });
      }

      const updateData = { updatedById: actor?.id || null };
      for (const field of [
        "slug",
        "name",
        "otherNames",
        "birthDate",
        "birthYear",
        "deathDate",
        "deathYear",
        "birthMonth",
        "hometown",
        "field",
        "categoryId",
        "summary",
        "biography",
        "quote",
        "coverImage",
        "sourceNote",
        "status",
      ]) {
        if (patch[field] !== undefined) {
          updateData[field] = patch[field];
        }
      }

      const figure = await cmsRepository.updateFigure(id, updateData, tx);
      const changedFields = diffChangedFields(before, patch);

      const auditLog = await adminAuditLogRepository.createLog(
        {
          adminId: actor?.id || null,
          action: "CMS_UPDATED",
          targetType: "cms_figure",
          targetId: figure.id,
          metadata: {
            contentType: "figure",
            slug: figure.slug,
            previousSlug: before.slug !== figure.slug ? before.slug : undefined,
            name: figure.name,
            previousStatus: before.status,
            nextStatus: figure.status,
            changedFields,
          },
          ip,
        },
        tx
      );

      return { figure, previousSlug: before.slug, auditLogId: auditLog.id };
    });
  } catch (err) {
    throw mapCmsDbError(err, "Hồ sơ danh nhân");
  }

  invalidatePublicCmsCache();
  const paths = ["/danh-nhan", `/danh-nhan/${result.figure.slug}`, "/", "/sitemap.xml"];
  if (result.previousSlug && result.previousSlug !== result.figure.slug) {
    paths.push(`/danh-nhan/${result.previousSlug}`);
  }
  const revalidate = await triggerWebRevalidate(paths);

  return {
    figure: result.figure,
    auditLogId: result.auditLogId,
    revalidate,
  };
}

async function deleteAdminFigure({ id, actor, ip = null }) {
  const result = await prismaConfig.runInTransaction(async (tx) => {
    const existing = await cmsRepository.findFigureById(id, tx);
    if (!existing) {
      throw ApiError.notFound("Không tìm thấy hồ sơ danh nhân cần xóa", {
        code: "CMS_NOT_FOUND",
      });
    }

    await cmsRepository.deleteFigure(id, tx);

    const auditLog = await adminAuditLogRepository.createLog(
      {
        adminId: actor?.id || null,
        action: "CMS_DELETED",
        targetType: "cms_figure",
        targetId: existing.id,
        metadata: {
          contentType: "figure",
          slug: existing.slug,
          name: existing.name,
          status: existing.status,
        },
        ip,
      },
      tx
    );

    return { deleted: existing, auditLogId: auditLog.id };
  });

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate([
    "/danh-nhan",
    `/danh-nhan/${result.deleted.slug}`,
    "/",
    "/sitemap.xml",
  ]);

  return { ...result, revalidate };
}

// ============================================================================
// ADMIN CRUD — NGÀY LỄ / SỰ KIỆN (HOLIDAYS)
// ============================================================================

async function listAdminHolidays({
  page = 1,
  limit = 15,
  search = null,
  status = null,
  calendarType = null,
  month = null,
} = {}) {
  const { items, total } = await cmsRepository.listAdminHolidays({
    page,
    limit,
    search,
    status,
    calendarType,
    month,
  });
  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function createAdminHoliday({ payload, actor, ip = null }) {
  let result;
  try {
    result = await prismaConfig.runInTransaction(async (tx) => {
      const holiday = await cmsRepository.createHoliday(
        {
          slug: payload.slug,
          title: payload.title,
          calendarType: payload.calendarType || "SOLAR",
          day: payload.day,
          month: payload.month,
          category: payload.category || "TRADITIONAL",
          isPublicHoliday: Boolean(payload.isPublicHoliday),
          description: payload.description ?? null,
          ritualGuide: payload.ritualGuide ?? null,
          status: payload.status || "PUBLISHED",
          updatedById: actor?.id || null,
        },
        tx
      );

      const auditLog = await adminAuditLogRepository.createLog(
        {
          adminId: actor?.id || null,
          action: "CMS_CREATED",
          targetType: "cms_holiday",
          targetId: holiday.id,
          metadata: {
            contentType: "holiday",
            slug: holiday.slug,
            title: holiday.title,
            calendarType: holiday.calendarType,
            day: holiday.day,
            month: holiday.month,
            status: holiday.status,
          },
          ip,
        },
        tx
      );

      return { holiday, auditLogId: auditLog.id };
    });
  } catch (err) {
    throw mapCmsDbError(err, "Ngày lễ / Sự kiện");
  }

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate(["/", "/ngay-le", "/lich-thang", "/sitemap.xml"]);

  return { ...result, revalidate };
}

async function updateAdminHoliday({ id, patch, actor, ip = null }) {
  let result;
  try {
    result = await prismaConfig.runInTransaction(async (tx) => {
      const before = await cmsRepository.findHolidayById(id, tx);
      if (!before) {
        throw ApiError.notFound("Không tìm thấy ngày lễ / sự kiện cần cập nhật", {
          code: "CMS_NOT_FOUND",
        });
      }

      const nextCalendarType = patch.calendarType ?? before.calendarType;
      const nextMonth = patch.month ?? before.month;
      const nextDay = patch.day ?? before.day;
      if (!validateDayForCalendar(nextCalendarType, nextMonth, nextDay)) {
        throw ApiError.badRequest(
          nextCalendarType === "LUNAR"
            ? "Ngày Âm lịch chỉ hợp lệ từ 1 đến 30"
            : `Ngày ${nextDay} không hợp lệ trong tháng ${nextMonth} Dương lịch`,
          { code: "VALIDATION_ERROR" }
        );
      }

      const updateData = { updatedById: actor?.id || null };
      for (const field of [
        "slug",
        "title",
        "calendarType",
        "day",
        "month",
        "category",
        "isPublicHoliday",
        "description",
        "ritualGuide",
        "status",
      ]) {
        if (patch[field] !== undefined) {
          updateData[field] = patch[field];
        }
      }

      const holiday = await cmsRepository.updateHoliday(id, updateData, tx);
      const changedFields = diffChangedFields(before, patch);

      const auditLog = await adminAuditLogRepository.createLog(
        {
          adminId: actor?.id || null,
          action: "CMS_UPDATED",
          targetType: "cms_holiday",
          targetId: holiday.id,
          metadata: {
            contentType: "holiday",
            slug: holiday.slug,
            previousSlug: before.slug !== holiday.slug ? before.slug : undefined,
            title: holiday.title,
            previousStatus: before.status,
            nextStatus: holiday.status,
            changedFields,
          },
          ip,
        },
        tx
      );

      return { holiday, auditLogId: auditLog.id };
    });
  } catch (err) {
    throw mapCmsDbError(err, "Ngày lễ / Sự kiện");
  }

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate(["/", "/ngay-le", "/lich-thang", "/sitemap.xml"]);

  return { ...result, revalidate };
}

async function deleteAdminHoliday({ id, actor, ip = null }) {
  const result = await prismaConfig.runInTransaction(async (tx) => {
    const existing = await cmsRepository.findHolidayById(id, tx);
    if (!existing) {
      throw ApiError.notFound("Không tìm thấy ngày lễ / sự kiện cần xóa", {
        code: "CMS_NOT_FOUND",
      });
    }

    await cmsRepository.deleteHoliday(id, tx);

    const auditLog = await adminAuditLogRepository.createLog(
      {
        adminId: actor?.id || null,
        action: "CMS_DELETED",
        targetType: "cms_holiday",
        targetId: existing.id,
        metadata: {
          contentType: "holiday",
          slug: existing.slug,
          title: existing.title,
          status: existing.status,
        },
        ip,
      },
      tx
    );

    return { deleted: existing, auditLogId: auditLog.id };
  });

  invalidatePublicCmsCache();
  const revalidate = await triggerWebRevalidate(["/", "/ngay-le", "/lich-thang", "/sitemap.xml"]);

  return { ...result, revalidate };
}

// ============================================================================
// ADMIN ONE-CLICK IMPORT DEFAULTS (IDEMPOTENT)
// ============================================================================

async function importDefaults({ types = undefined, actor, ip = null } = {}) {
  const summary = await importDefaultCmsContent({
    types,
    updatedById: actor?.id || null,
  });

  const auditLog = await adminAuditLogRepository.createLog({
    adminId: actor?.id || null,
    action: "CMS_IMPORTED",
    targetType: "cms",
    targetId: Array.isArray(types) && types.length > 0 ? types.join(",") : "all",
    metadata: {
      created: summary.created,
      skipped: summary.skipped,
      prayers: { created: summary.prayers.created, skipped: summary.prayers.skipped },
      figures: { created: summary.figures.created, skipped: summary.figures.skipped },
      holidays: { created: summary.holidays.created, skipped: summary.holidays.skipped },
    },
    ip,
  });

  invalidatePublicCmsCache();
  const revalidate =
    summary.created > 0
      ? await triggerWebRevalidate([
          "/",
          "/van-khan",
          "/danh-nhan",
          "/ngay-le",
          "/lich-thang",
          "/sitemap.xml",
        ])
      : { ok: false, skipped: true, reason: "no_changes", paths: [] };

  return {
    ...summary,
    auditLogId: auditLog.id,
    revalidate,
  };
}

// ============================================================================
// PUBLIC CMS READS (PUBLISHED ONLY + RAM CACHE)
// ============================================================================

async function getPublicPrayers({ category = null } = {}) {
  const cacheKey = `prayers:list:${category || "all"}`;
  const cached = getCachedPublicValue(cacheKey);
  if (cached) return cached;

  if (!env.db.isConfigured) {
    return { items: [] };
  }

  const items = await cmsRepository.listPublicPrayers({ category });
  const payload = { items };
  setCachedPublicValue(cacheKey, payload);
  return payload;
}

async function getPublicPrayerBySlug(slug) {
  const cacheKey = `prayers:slug:${slug}`;
  const cached = getCachedPublicValue(cacheKey);
  if (cached) return cached;

  if (!env.db.isConfigured) {
    throw ApiError.notFound("Không tìm thấy bài văn khấn", { code: "CMS_NOT_FOUND" });
  }

  const prayer = await cmsRepository.findPublicPrayerBySlug(slug);
  if (!prayer) {
    throw ApiError.notFound("Không tìm thấy bài văn khấn", { code: "CMS_NOT_FOUND" });
  }
  const payload = { prayer };
  setCachedPublicValue(cacheKey, payload);
  return payload;
}

async function getPublicFigures({ birthMonth = null } = {}) {
  const cacheKey = `figures:list:${birthMonth || "all"}`;
  const cached = getCachedPublicValue(cacheKey);
  if (cached) return cached;

  if (!env.db.isConfigured) {
    return { items: [] };
  }

  const items = await cmsRepository.listPublicFigures({ birthMonth });
  const payload = { items };
  setCachedPublicValue(cacheKey, payload);
  return payload;
}

async function getPublicFigureBySlug(slug) {
  const cacheKey = `figures:slug:${slug}`;
  const cached = getCachedPublicValue(cacheKey);
  if (cached) return cached;

  if (!env.db.isConfigured) {
    throw ApiError.notFound("Không tìm thấy hồ sơ danh nhân", { code: "CMS_NOT_FOUND" });
  }

  const figure = await cmsRepository.findPublicFigureBySlug(slug);
  if (!figure) {
    throw ApiError.notFound("Không tìm thấy hồ sơ danh nhân", { code: "CMS_NOT_FOUND" });
  }
  const payload = { figure };
  setCachedPublicValue(cacheKey, payload);
  return payload;
}

async function getPublicHolidays({ calendarType = null, month = null } = {}) {
  const cacheKey = `holidays:list:${calendarType || "all"}:${month || "all"}`;
  const cached = getCachedPublicValue(cacheKey);
  if (cached) return cached;

  if (!env.db.isConfigured) {
    return { items: [] };
  }

  const items = await cmsRepository.listPublicHolidays({ calendarType, month });
  const payload = { items };
  setCachedPublicValue(cacheKey, payload);
  return payload;
}

module.exports = {
  invalidatePublicCmsCache,
  listAdminPrayers,
  createAdminPrayer,
  updateAdminPrayer,
  deleteAdminPrayer,
  listAdminFigures,
  createAdminFigure,
  updateAdminFigure,
  deleteAdminFigure,
  listAdminHolidays,
  createAdminHoliday,
  updateAdminHoliday,
  deleteAdminHoliday,
  importDefaults,
  getPublicPrayers,
  getPublicPrayerBySlug,
  getPublicFigures,
  getPublicFigureBySlug,
  getPublicHolidays,
};
