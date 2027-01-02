const prismaConfig = require("#config/prisma.js");

const UPDATED_BY_INCLUDE = Object.freeze({
  updatedBy: {
    select: {
      id: true,
      email: true,
      fullName: true,
    },
  },
});

function formatUpdatedBy(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
  };
}

function toStringArray(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
}

function toPrayerDto(record, { includeAdminMeta = true } = {}) {
  if (!record) return null;
  const base = {
    id: record.id,
    slug: record.slug,
    title: record.title,
    category: record.category,
    occasion: record.occasion || "",
    summary: record.summary || "",
    content: record.content || "",
    offerings: toStringArray(record.offerings),
    status: record.status,
    sortOrder: Number(record.sortOrder) || 0,
    updatedAt: record.updatedAt,
  };
  if (includeAdminMeta) {
    base.createdAt = record.createdAt;
    base.updatedById = record.updatedById || null;
    base.updatedBy = formatUpdatedBy(record.updatedBy);
  }
  return base;
}

function toFigureDto(record, { includeAdminMeta = true } = {}) {
  if (!record) return null;
  const base = {
    id: record.id,
    slug: record.slug,
    name: record.name,
    otherNames: toStringArray(record.otherNames),
    birthDate: record.birthDate || "",
    birthYear: record.birthYear ?? null,
    deathDate: record.deathDate || "",
    deathYear: record.deathYear ?? null,
    birthMonth: record.birthMonth ?? null,
    hometown: record.hometown || "",
    field: record.field || "",
    categoryId: record.categoryId || "",
    summary: record.summary || "",
    biography: toStringArray(record.biography),
    quote: record.quote || "",
    coverImage: record.coverImage || "",
    sourceNote: record.sourceNote || "",
    status: record.status,
    updatedAt: record.updatedAt,
  };
  if (includeAdminMeta) {
    base.createdAt = record.createdAt;
    base.updatedById = record.updatedById || null;
    base.updatedBy = formatUpdatedBy(record.updatedBy);
  }
  return base;
}

function toHolidayDto(record, { includeAdminMeta = true } = {}) {
  if (!record) return null;
  const base = {
    id: record.id,
    slug: record.slug,
    title: record.title,
    calendarType: record.calendarType,
    day: Number(record.day),
    month: Number(record.month),
    category: record.category,
    isPublicHoliday: Boolean(record.isPublicHoliday),
    description: record.description || "",
    ritualGuide: record.ritualGuide || "",
    status: record.status,
    updatedAt: record.updatedAt,
  };
  if (includeAdminMeta) {
    base.createdAt = record.createdAt;
    base.updatedById = record.updatedById || null;
    base.updatedBy = formatUpdatedBy(record.updatedBy);
  }
  return base;
}

// ============================= PRAYERS (VĂN KHẤN) =============================

async function listAdminPrayers(
  { page = 1, limit = 15, search = null, status = null, category = null } = {},
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 15));

  const where = {};
  if (status) where.status = status;
  if (category) where.category = category;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
      { occasion: { contains: search, mode: "insensitive" } },
    ];
  }

  const [records, total, distinctCategories] = await Promise.all([
    executor.cmsPrayer.findMany({
      where,
      include: UPDATED_BY_INCLUDE,
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }, { id: "asc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    executor.cmsPrayer.count({ where }),
    executor.cmsPrayer.findMany({
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
  ]);

  return {
    items: records.map((row) => toPrayerDto(row, { includeAdminMeta: true })),
    total,
    availableCategories: distinctCategories.map((r) => r.category).filter(Boolean),
  };
}

async function findPrayerById(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsPrayer.findUnique({
    where: { id },
    include: UPDATED_BY_INCLUDE,
  });
  return toPrayerDto(record, { includeAdminMeta: true });
}

async function createPrayer(data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsPrayer.create({
    data,
    include: UPDATED_BY_INCLUDE,
  });
  return toPrayerDto(record, { includeAdminMeta: true });
}

async function updatePrayer(id, data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsPrayer.update({
    where: { id },
    data,
    include: UPDATED_BY_INCLUDE,
  });
  return toPrayerDto(record, { includeAdminMeta: true });
}

async function deletePrayer(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsPrayer.delete({
    where: { id },
    include: UPDATED_BY_INCLUDE,
  });
  return toPrayerDto(record, { includeAdminMeta: true });
}

async function listPublicPrayers({ category = null } = {}, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const where = { status: "PUBLISHED" };
  if (category) where.category = category;

  const records = await executor.cmsPrayer.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return records.map((row) => toPrayerDto(row, { includeAdminMeta: false }));
}

async function findPublicPrayerBySlug(slug, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsPrayer.findFirst({
    where: { slug, status: "PUBLISHED" },
  });
  return toPrayerDto(record, { includeAdminMeta: false });
}

// ============================= FIGURES (DANH NHÂN) =============================

async function listAdminFigures(
  { page = 1, limit = 15, search = null, status = null, birthMonth = null } = {},
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 15));

  const where = {};
  if (status) where.status = status;
  if (Number.isInteger(birthMonth)) where.birthMonth = birthMonth;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
      { field: { contains: search, mode: "insensitive" } },
    ];
  }

  const [records, total] = await Promise.all([
    executor.cmsFigure.findMany({
      where,
      include: UPDATED_BY_INCLUDE,
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    executor.cmsFigure.count({ where }),
  ]);

  return {
    items: records.map((row) => toFigureDto(row, { includeAdminMeta: true })),
    total,
  };
}

async function findFigureById(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsFigure.findUnique({
    where: { id },
    include: UPDATED_BY_INCLUDE,
  });
  return toFigureDto(record, { includeAdminMeta: true });
}

async function createFigure(data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsFigure.create({
    data,
    include: UPDATED_BY_INCLUDE,
  });
  return toFigureDto(record, { includeAdminMeta: true });
}

async function updateFigure(id, data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsFigure.update({
    where: { id },
    data,
    include: UPDATED_BY_INCLUDE,
  });
  return toFigureDto(record, { includeAdminMeta: true });
}

async function deleteFigure(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsFigure.delete({
    where: { id },
    include: UPDATED_BY_INCLUDE,
  });
  return toFigureDto(record, { includeAdminMeta: true });
}

async function listPublicFigures({ birthMonth = null } = {}, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const where = { status: "PUBLISHED" };
  if (Number.isInteger(birthMonth)) where.birthMonth = birthMonth;

  const records = await executor.cmsFigure.findMany({
    where,
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
  });
  return records.map((row) => toFigureDto(row, { includeAdminMeta: false }));
}

async function findPublicFigureBySlug(slug, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsFigure.findFirst({
    where: { slug, status: "PUBLISHED" },
  });
  return toFigureDto(record, { includeAdminMeta: false });
}

// ============================= HOLIDAYS (NGÀY LỄ) =============================

async function listAdminHolidays(
  { page = 1, limit = 15, search = null, status = null, calendarType = null, month = null } = {},
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 15));

  const where = {};
  if (status) where.status = status;
  if (calendarType) where.calendarType = calendarType;
  if (Number.isInteger(month)) where.month = month;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
    ];
  }

  const [records, total] = await Promise.all([
    executor.cmsHoliday.findMany({
      where,
      include: UPDATED_BY_INCLUDE,
      orderBy: [{ month: "asc" }, { day: "asc" }, { title: "asc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    executor.cmsHoliday.count({ where }),
  ]);

  return {
    items: records.map((row) => toHolidayDto(row, { includeAdminMeta: true })),
    total,
  };
}

async function findHolidayById(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsHoliday.findUnique({
    where: { id },
    include: UPDATED_BY_INCLUDE,
  });
  return toHolidayDto(record, { includeAdminMeta: true });
}

async function createHoliday(data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsHoliday.create({
    data,
    include: UPDATED_BY_INCLUDE,
  });
  return toHolidayDto(record, { includeAdminMeta: true });
}

async function updateHoliday(id, data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsHoliday.update({
    where: { id },
    data,
    include: UPDATED_BY_INCLUDE,
  });
  return toHolidayDto(record, { includeAdminMeta: true });
}

async function deleteHoliday(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.cmsHoliday.delete({
    where: { id },
    include: UPDATED_BY_INCLUDE,
  });
  return toHolidayDto(record, { includeAdminMeta: true });
}

async function listPublicHolidays({ calendarType = null, month = null } = {}, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const where = { status: "PUBLISHED" };
  if (calendarType) where.calendarType = calendarType;
  if (Number.isInteger(month)) where.month = month;

  const records = await executor.cmsHoliday.findMany({
    where,
    orderBy: [{ month: "asc" }, { day: "asc" }, { title: "asc" }],
  });
  return records.map((row) => toHolidayDto(row, { includeAdminMeta: false }));
}

function summarizeCmsStatusRows(rows) {
  let published = 0;
  let draft = 0;
  for (const row of rows || []) {
    const count = Number(row._count?._all) || 0;
    if (row.status === "PUBLISHED") published += count;
    else if (row.status === "DRAFT") draft += count;
  }
  return {
    total: published + draft,
    published,
    draft,
  };
}

/**
 * Tổng hợp số lượng nội dung CMS theo trạng thái PUBLISHED / DRAFT cho Văn khấn, Danh nhân, Ngày lễ.
 */
async function getCmsStatusSummary(tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const [prayerRows, figureRows, holidayRows] = await Promise.all([
    executor.cmsPrayer.groupBy({ by: ["status"], _count: { _all: true } }),
    executor.cmsFigure.groupBy({ by: ["status"], _count: { _all: true } }),
    executor.cmsHoliday.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const prayers = summarizeCmsStatusRows(prayerRows);
  const figures = summarizeCmsStatusRows(figureRows);
  const holidays = summarizeCmsStatusRows(holidayRows);

  return {
    prayers,
    figures,
    holidays,
    totals: {
      total: prayers.total + figures.total + holidays.total,
      published: prayers.published + figures.published + holidays.published,
      draft: prayers.draft + figures.draft + holidays.draft,
    },
  };
}

module.exports = {
  toPrayerDto,
  toFigureDto,
  toHolidayDto,
  listAdminPrayers,
  findPrayerById,
  createPrayer,
  updatePrayer,
  deletePrayer,
  listPublicPrayers,
  findPublicPrayerBySlug,
  listAdminFigures,
  findFigureById,
  createFigure,
  updateFigure,
  deleteFigure,
  listPublicFigures,
  findPublicFigureBySlug,
  listAdminHolidays,
  findHolidayById,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  listPublicHolidays,
  getCmsStatusSummary,
};
