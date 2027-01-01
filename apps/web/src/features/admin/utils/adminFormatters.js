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
});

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

  try {
    const compact = JSON.stringify(meta);
    return compact.length > 140 ? `${compact.slice(0, 137)}...` : compact;
  } catch (_err) {
    return "—";
  }
}
