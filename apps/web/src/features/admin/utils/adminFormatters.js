export const FEATURE_LABELS = Object.freeze({
  sim: "Phong Thủy SIM",
  kymon: "Kỳ Môn Độn Giáp",
  phitinh: "Huyền Không Phi Tinh",
  bazi: "Bát Tự Tử Bình",
  tuvi: "Tử Vi Nam Phái",
  iching: "Kinh Dịch 64 Quẻ",
});

export const AUDIT_ACTION_META = Object.freeze({
  USER_SUSPENDED: { label: "Khóa tài khoản", tone: "bad" },
  USER_ACTIVATED: { label: "Mở khóa tài khoản", tone: "good" },
  SETTINGS_UPDATED: { label: "Cập nhật hệ thống", tone: "info" },
  USER_PROMOTED_ADMIN: { label: "Cấp quyền Admin", tone: "warn" },
  CMS_CREATED: { label: "Tạo nội dung CMS", tone: "good" },
  CMS_UPDATED: { label: "Cập nhật CMS", tone: "info" },
  CMS_DELETED: { label: "Xóa nội dung CMS", tone: "bad" },
  CMS_IMPORTED: { label: "Đồng bộ CMS gốc", tone: "warn" },
  AUDIT_EXPORTED: { label: "Xuất báo cáo CSV", tone: "info" },
});

export const ANALYTICS_DAY_OPTIONS = Object.freeze([
  { days: 7, label: "7 ngày" },
  { days: 30, label: "30 ngày" },
  { days: 90, label: "90 ngày" },
]);

export const CMS_PRAYER_CATEGORIES = Object.freeze([
  { id: "dinh-ky", label: "Mùng 1 & Rằm" },
  { id: "tet", label: "Tết Nguyên Đán" },
  { id: "tai-loc", label: "Tài Lộc & Khai Trương" },
  { id: "nha-cua", label: "Nhà Cửa" },
  { id: "sao-han", label: "Sao Hạn & Cầu An" },
  { id: "gia-dao", label: "Gia Đạo & Giỗ Chạp" },
  { id: "khac", label: "Chuyên mục khác" },
]);

export const CMS_HOLIDAY_CATEGORIES = Object.freeze([
  { id: "NATIONAL", label: "Quốc lễ / Kỷ niệm" },
  { id: "TRADITIONAL", label: "Lễ Tết Cổ truyền" },
  { id: "RELIGIOUS", label: "Phật giáo / Tôn giáo" },
  { id: "SEASONAL", label: "Tiết khí / Mùa vụ" },
]);

export const CMS_CALENDAR_TYPES = Object.freeze([
  { id: "SOLAR", label: "Dương lịch" },
  { id: "LUNAR", label: "Âm lịch" },
]);

export function slugifyVietnamese(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 160);
}

export function getPrayerCategoryLabel(categoryId) {
  const found = CMS_PRAYER_CATEGORIES.find((c) => c.id === categoryId);
  return found ? found.label : categoryId || "Khác";
}

export function getHolidayCategoryLabel(categoryId) {
  const found = CMS_HOLIDAY_CATEGORIES.find((c) => c.id === categoryId);
  return found ? found.label : categoryId || "Cổ truyền";
}

export function getAuditActionMeta(action) {
  const key = String(action || "").trim().toUpperCase();
  return AUDIT_ACTION_META[key] || { label: key || "Thao tác", tone: "neutral" };
}

export function formatAdminDateTime(isoValue) {
  if (!isoValue) return "—";
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch (_err) {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

export function formatAdminUptime(totalSeconds) {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(secs / 86400);
  const hours = Math.floor((secs % 86400) / 3600);
  const minutes = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;

  if (days > 0) return `${days} ngày ${hours} giờ`;
  if (hours > 0) return `${hours} giờ ${minutes} phút`;
  if (minutes > 0) return `${minutes} phút ${remSecs} giây`;
  return `${remSecs} giây`;
}

export function formatNumberVi(value) {
  const num = Number(value) || 0;
  try {
    return new Intl.NumberFormat("vi-VN").format(num);
  } catch (_err) {
    return String(num);
  }
}

export function formatShortDayVi(dateStr) {
  const raw = String(dateStr || "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw || "—";
  return `${match[3]}/${match[2]}`;
}

export function formatFullDayVi(dateStr) {
  const raw = String(dateStr || "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw || "—";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function extractCsvFilename(disposition, fallbackFilename = "audit-logs.csv") {
  const raw = String(disposition || "");
  const match = raw.match(/filename\*?=(?:UTF-8''|")?([^";\r\n]+)"?/i);
  if (match && match[1]) {
    const cleaned = match[1]
      .trim()
      .replace(/[/\\?%*:|"<>]/g, "-")
      .slice(0, 120);
    if (cleaned) return cleaned;
  }
  return fallbackFilename;
}

export function triggerCsvDownload({
  csvText,
  filename = "audit-logs.csv",
  doc = typeof document !== "undefined" ? document : null,
  urlApi = typeof URL !== "undefined" ? URL : null,
} = {}) {
  if (!doc || !urlApi || typeof urlApi.createObjectURL !== "function") {
    return false;
  }
  const content = String(csvText ?? "");
  const withBom = content.startsWith("\uFEFF") ? content : `\uFEFF${content}`;
  const blob = new Blob([withBom], { type: "text/csv;charset=utf-8;" });
  const objectUrl = urlApi.createObjectURL(blob);
  const link = doc.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.style.display = "none";
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
  if (typeof urlApi.revokeObjectURL === "function") {
    setTimeout(() => urlApi.revokeObjectURL(objectUrl), 100);
  }
  return true;
}

export function formatAuditMetadataSummary(log) {
  const meta = log?.metadata;
  if (!meta || typeof meta !== "object") return "—";

  const action = String(log?.action || "").toUpperCase();

  if (action === "USER_SUSPENDED" || action === "USER_ACTIVATED") {
    const parts = [];
    if (meta.email) parts.push(`Tài khoản: ${meta.email}`);
    if (meta.reason) parts.push(`Lý do: ${meta.reason}`);
    if (action === "USER_SUSPENDED" && Number(meta.revokedSessions) > 0) {
      parts.push(`Thu hồi ${meta.revokedSessions} phiên`);
    }
    return parts.join(" • ") || "Cập nhật trạng thái tài khoản";
  }

  if (action === "SETTINGS_UPDATED") {
    const after = meta.after || {};
    const changed = Array.isArray(meta.changedFields) ? meta.changedFields : [];
    const parts = [];
    if (changed.includes("aiEnabled") || after.aiEnabled !== undefined) {
      parts.push(`Trợ lý AI: ${after.aiEnabled ? "Bật" : "Tắt bảo trì"}`);
    }
    if (
      changed.includes("announcementEnabled") ||
      changed.includes("announcementText") ||
      changed.includes("announcementTone")
    ) {
      const toneMap = { info: "Thông tin", warning: "Cảnh báo", danger: "Khẩn cấp" };
      const toneLabel = toneMap[after.announcementTone] || after.announcementTone || "Thông tin";
      parts.push(
        after.announcementEnabled
          ? `Banner (${toneLabel}): "${String(after.announcementText || "").slice(0, 70)}"`
          : "Banner thông báo: Đã tắt"
      );
    }
    return parts.join(" • ") || "Lưu cấu hình vận hành hệ thống";
  }

  if (action === "USER_PROMOTED_ADMIN") {
    const viaLabel = meta.via === "cli" ? "qua CLI" : "tự động";
    return `${meta.email || log.targetId || "Tài khoản"} nâng lên ADMIN (${viaLabel})`;
  }

  if (action === "CMS_CREATED" || action === "CMS_UPDATED" || action === "CMS_DELETED") {
    const typeLabelMap = {
      prayer: "Văn khấn",
      figure: "Danh nhân",
      holiday: "Ngày lễ",
    };
    const typeLabel = typeLabelMap[meta.contentType] || log.targetType || "CMS";
    const nameOrTitle = meta.title || meta.name || meta.slug || "";
    const parts = [`${typeLabel}: "${nameOrTitle}"`];
    if (meta.slug) parts.push(`slug: ${meta.slug}`);
    if (action === "CMS_UPDATED" && meta.previousStatus && meta.nextStatus && meta.previousStatus !== meta.nextStatus) {
      parts.push(`trạng thái ${meta.previousStatus} → ${meta.nextStatus}`);
    } else if (meta.status) {
      parts.push(`trạng thái: ${meta.status}`);
    }
    return parts.join(" • ");
  }

  if (action === "CMS_IMPORTED") {
    return `Đồng bộ dữ liệu gốc CMS: thêm mới ${formatNumberVi(meta.created)}, bỏ qua ${formatNumberVi(meta.skipped)} bản ghi đã tồn tại`;
  }

  if (action === "AUDIT_EXPORTED") {
    const filters = meta.filters && typeof meta.filters === "object" ? meta.filters : {};
    const parts = [`Xuất ${formatNumberVi(meta.rowCount)} dòng nhật ký CSV`];
    if (filters.action) {
      parts.push(`Lọc hành động: ${getAuditActionMeta(filters.action).label}`);
    }
    if (filters.from || filters.to) {
      parts.push(`Khoảng ngày: ${filters.from || "..."} → ${filters.to || "..."}`);
    }
    if (meta.truncated) {
      parts.push(`Giới hạn tối đa ${formatNumberVi(meta.maxRows || 2000)} dòng`);
    }
    return parts.join(" • ");
  }

  try {
    const compact = JSON.stringify(meta);
    return compact.length > 140 ? `${compact.slice(0, 137)}...` : compact;
  } catch (_err) {
    return "—";
  }
}
