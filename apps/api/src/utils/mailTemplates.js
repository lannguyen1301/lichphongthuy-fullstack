/**
 * Bộ mẫu Email HTML & Plain-text chuẩn Luxury Minimalist cho Lịch Phong Thủy v2.
 * - Mọi dữ liệu đầu vào từ người dùng đều được escape HTML nghiêm ngặt chống XSS.
 * - Giọng văn trung lập, thực dụng, không hù dọa mê tín (tuân thủ GEMINI.md Mục 3.2).
 */

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function sanitizeActionUrl(rawUrl) {
  const trimmed = String(rawUrl ?? "").trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return "http://localhost:5173";
}

function renderBaseEmailLayout({ preheader, heading, greetingName, bodyHtml, footerNote }) {
  const safePreheader = escapeHtml(preheader);
  const safeHeading = escapeHtml(heading);
  const safeName = escapeHtml(greetingName || "Quý khách");
  const safeFooter = escapeHtml(
    footerNote ||
      "Email tự động từ hệ thống Lịch Phong Thủy. Vui lòng không trả lời trực tiếp thư này."
  );

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeading}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F4EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2C2621;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F4EF;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E6DFD3;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;background-color:#FAF8F4;border-bottom:1px solid #EFE9DF;">
              <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#8C6D46;font-weight:600;">LỊCH PHONG THỦY</div>
              <h1 style="margin:8px 0 0;font-size:20px;line-height:1.4;color:#2C2621;font-weight:700;">${safeHeading}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:15px;line-height:1.65;color:#3D352E;">
              <p style="margin:0 0 16px;">Xin chào <strong>${safeName}</strong>,</p>
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#FAF8F4;border-top:1px solid #EFE9DF;font-size:12px;line-height:1.5;color:#7A7067;">
              ${safeFooter}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. Mẫu email xác thực tài khoản mới đăng ký
 */
function buildVerifyEmailTemplate({ fullName, verifyUrl, expiresHours = 24 }) {
  const safeUrl = sanitizeActionUrl(verifyUrl);
  const escapedUrl = escapeHtml(safeUrl);
  const safeHours = Number(expiresHours) || 24;

  const subject = "[Lịch Phong Thủy] Xác thực địa chỉ email tài khoản của bạn";
  const text = [
    `Xin chào ${fullName || "Quý khách"},`,
    "",
    "Cảm ơn bạn đã đăng ký tài khoản tại Lịch Phong Thủy.",
    "Vui lòng mở liên kết dưới đây để hoàn tất xác thực địa chỉ email:",
    safeUrl,
    "",
    `Liên kết này có hiệu lực trong ${safeHours} giờ và chỉ sử dụng 1 lần.`,
    "Nếu bạn không thực hiện đăng ký này, vui lòng bỏ qua email.",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px;">Cảm ơn bạn đã khởi tạo tài khoản tại <strong>Lịch Phong Thủy</strong> để lưu trữ hồ sơ bản mệnh, lịch sử tra cứu và cài đặt nhắc lịch Âm/Dương cá nhân.</p>
    <p style="margin:0 0 24px;">Vui lòng nhấn vào nút bên dưới để xác thực địa chỉ email của bạn:</p>
    <p style="margin:0 0 24px;text-align:center;">
      <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 28px;background-color:#8C6D46;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;border-radius:10px;">Xác thực Email</a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#6E655D;">Hoặc sao chép liên kết sau vào trình duyệt:</p>
    <p style="margin:0 0 16px;word-break:break-all;font-size:13px;color:#8C6D46;">${escapedUrl}</p>
    <p style="margin:0;font-size:13px;color:#6E655D;">Liên kết xác thực có hiệu lực trong <strong>${safeHours} giờ</strong> và chỉ sử dụng một lần. Nếu bạn không yêu cầu tạo tài khoản, hãy bỏ qua thư này.</p>
  `;

  const html = renderBaseEmailLayout({
    preheader: `Hoàn tất xác thực email tài khoản Lịch Phong Thủy (hiệu lực ${safeHours} giờ).`,
    heading: "Xác thực địa chỉ Email",
    greetingName: fullName,
    bodyHtml,
  });

  return { subject, text, html };
}

/**
 * 2. Mẫu email đặt lại mật khẩu (Forgot / Reset Password)
 */
function buildResetPasswordTemplate({ fullName, resetUrl, expiresMinutes = 15 }) {
  const safeUrl = sanitizeActionUrl(resetUrl);
  const escapedUrl = escapeHtml(safeUrl);
  const safeMinutes = Number(expiresMinutes) || 15;

  const subject = "[Lịch Phong Thủy] Yêu cầu đặt lại mật khẩu tài khoản";
  const text = [
    `Xin chào ${fullName || "Quý khách"},`,
    "",
    "Hệ thống nhận được yêu cầu đặt lại mật khẩu cho tài khoản Lịch Phong Thủy của bạn.",
    "Vui lòng mở liên kết dưới đây để thiết lập mật khẩu mới:",
    safeUrl,
    "",
    `Liên kết này có hiệu lực trong ${safeMinutes} phút và chỉ sử dụng 1 lần.`,
    "Sau khi đổi mật khẩu thành công, toàn bộ phiên đăng nhập cũ trên các thiết bị khác sẽ tự động đăng xuất để bảo vệ tài khoản.",
    "Nếu bạn không gửi yêu cầu này, mật khẩu hiện tại của bạn vẫn an toàn — vui lòng bỏ qua email.",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px;">Hệ thống vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
    <p style="margin:0 0 24px;text-align:center;">
      <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 28px;background-color:#2C2621;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;border-radius:10px;">Đặt lại mật khẩu</a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#6E655D;">Hoặc sao chép liên kết sau vào trình duyệt:</p>
    <p style="margin:0 0 16px;word-break:break-all;font-size:13px;color:#8C6D46;">${escapedUrl}</p>
    <p style="margin:0;font-size:13px;color:#6E655D;">Liên kết chỉ có hiệu lực trong <strong>${safeMinutes} phút</strong>. Sau khi cập nhật mật khẩu, toàn bộ thiết bị đang đăng nhập cũ sẽ được thu hồi phiên tự động. Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua thư này.</p>
  `;

  const html = renderBaseEmailLayout({
    preheader: `Liên kết đặt lại mật khẩu Lịch Phong Thủy (hiệu lực ${safeMinutes} phút).`,
    heading: "Đặt lại mật khẩu tài khoản",
    greetingName: fullName,
    bodyHtml,
  });

  return { subject, text, html };
}

/**
 * 3. Mẫu email nhắc lịch Rằm / Mùng 1 / Ngày ăn chay (phục vụ Queue Chặng 1.5 & Cronjob Chặng 1.6)
 * @param {{
 *   fullName?: string,
 *   reminderType?: 'ram' | 'mung_1' | 'vegan',
 *   lunarDateText: string,
 *   solarDateText: string,
 *   note?: string,
 *   calendarUrl?: string
 * }} params
 */
function buildLunarReminderTemplate({
  fullName,
  reminderType = "ram",
  lunarDateText,
  solarDateText,
  note = "",
  calendarUrl = "http://localhost:5173",
  isAdvanceNotice = false,
}) {
  const REMINDER_LABELS = {
    ram: {
      badge: "Ngày Rằm (15 Âm lịch)",
      subjectPrefix: "Nhắc lịch Ngày Rằm",
      suggestion:
        "Thời điểm phù hợp để tổng kết nửa tháng, dọn dẹp không gian sống gọn gàng, dùng bữa thanh đạm và giữ tâm trí cân bằng.",
    },
    mung_1: {
      badge: "Mùng 1 Đầu Tháng Âm lịch",
      subjectPrefix: "Nhắc lịch Mùng 1 Âm lịch",
      suggestion:
        "Khởi đầu tháng Âm lịch mới — thích hợp để lên kế hoạch công việc trọng tâm, sắp xếp bàn làm việc sáng thoáng và duy trì thói quen tích cực.",
    },
    vegan: {
      badge: "Lịch Ăn Chay Cá Nhân",
      subjectPrefix: "Nhắc lịch Ngày Ăn Chay",
      suggestion:
        "Nhắc bạn chuẩn bị thực đơn chay đủ dinh dưỡng, uống đủ nước và nghỉ ngơi điều độ theo lịch bạn đã đăng ký.",
    },
  };

  const meta = REMINDER_LABELS[reminderType] || REMINDER_LABELS.ram;
  const safeLunar = String(lunarDateText || "").trim() || "Hôm nay";
  const safeSolar = String(solarDateText || "").trim() || "";
  const safeNote = String(note || "").trim();
  const safeUrl = sanitizeActionUrl(calendarUrl);
  const timingBanner = isAdvanceNotice ? "Nhắc trước cho ngày mai" : "";

  const subject = `[Lịch Phong Thủy] ${meta.subjectPrefix} (${safeLunar})`;
  const textLines = [`Xin chào ${fullName || "Quý khách"},`, ""];
  if (timingBanner) {
    textLines.push(`[${timingBanner}]`);
  }
  textLines.push(
    `${meta.badge}: ${safeLunar}${safeSolar ? ` (Dương lịch: ${safeSolar})` : ""}`,
    "",
    `Gợi ý thực hành: ${meta.suggestion}`
  );
  if (safeNote) {
    textLines.push(`Ghi chú: ${safeNote}`);
  }
  textLines.push("", `Xem chi tiết Lịch Vạn Niên tại: ${safeUrl}`);
  const text = textLines.join("\n");

  const bodyHtml = `
    <div style="margin:0 0 20px;padding:16px 20px;background-color:#FAF8F4;border-left:4px solid #8C6D46;border-radius:8px;">
      <div style="font-size:12px;font-weight:600;color:#8C6D46;text-transform:uppercase;letter-spacing:0.8px;">${escapeHtml(meta.badge)}${timingBanner ? ` • ${escapeHtml(timingBanner)}` : ""}</div>
      <div style="margin-top:6px;font-size:18px;font-weight:700;color:#2C2621;">Âm lịch: ${escapeHtml(safeLunar)}</div>
      ${
        safeSolar
          ? `<div style="margin-top:4px;font-size:14px;color:#6E655D;">Dương lịch: ${escapeHtml(safeSolar)}</div>`
          : ""
      }
    </div>
    <p style="margin:0 0 16px;">${escapeHtml(meta.suggestion)}</p>
    ${
      safeNote
        ? `<p style="margin:0 0 16px;font-size:14px;color:#5C534A;"><strong>Ghi chú:</strong> ${escapeHtml(safeNote)}</p>`
        : ""
    }
    <p style="margin:20px 0 0;text-align:center;">
      <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 24px;background-color:#8C6D46;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;border-radius:10px;">Xem Lịch Vạn Niên</a>
    </p>
  `;

  const html = renderBaseEmailLayout({
    preheader: `${meta.badge}${timingBanner ? ` (${timingBanner})` : ""} — Âm lịch ${safeLunar}${safeSolar ? ` (${safeSolar})` : ""}.`,
    heading: meta.badge,
    greetingName: fullName,
    bodyHtml,
  });

  return { subject, text, html };
}

/**
 * 4. Mẫu email Nhắc thời vận mỗi sáng (Cronjob 06:00 sáng Chặng 1.6)
 * Dữ liệu tính 100% deterministic từ LunarEngine; giọng văn trung lập, thực dụng.
 */
function buildDailyFortuneTemplate({
  fullName,
  solarDateText,
  lunarDateText,
  dayCanChi,
  dayNapAm,
  solarTerm,
  fortuneLabel,
  trucName,
  trucDesc,
  goodHoursText,
  directionsText,
  personalNote = "",
  calendarUrl = "http://localhost:5173",
}) {
  const safeSolar = String(solarDateText || "").trim() || "Hôm nay";
  const safeLunar = String(lunarDateText || "").trim() || "";
  const safeCanChi = String(dayCanChi || "").trim();
  const safeNapAm = String(dayNapAm || "").trim();
  const safeTerm = String(solarTerm || "").trim();
  const safeFortune = String(fortuneLabel || "").trim();
  const safeTrucName = String(trucName || "").trim();
  const safeTrucDesc = String(trucDesc || "").trim();
  const safeGoodHours = String(goodHoursText || "").trim();
  const safeDirections = String(directionsText || "").trim();
  const safePersonal = String(personalNote || "").trim();
  const safeUrl = sanitizeActionUrl(calendarUrl);

  const subject = `[Lịch Phong Thủy] Thời vận ngày mới (${safeSolar})`;

  const textLines = [
    `Xin chào ${fullName || "Quý khách"},`,
    "",
    `Điểm tin Lịch Vạn Niên & Thời vận ngày ${safeSolar}:`,
    safeLunar ? `- Âm lịch: ${safeLunar}` : null,
    safeCanChi ? `- Can Chi: ${safeCanChi}` : null,
    safeNapAm ? `- Ngũ hành Nạp Âm: ${safeNapAm}` : null,
    safeTerm || safeFortune
      ? `- Tiết khí & Sao trực: ${[safeTerm ? `Tiết ${safeTerm}` : "", safeFortune].filter(Boolean).join(" • ")}`
      : null,
    safeTrucName ? `- Trực ${safeTrucName}: ${safeTrucDesc}` : null,
    safeGoodHours ? `- Khung giờ Hoàng Đạo: ${safeGoodHours}` : null,
    safeDirections ? `- Hướng thuận lợi: ${safeDirections}` : null,
    safePersonal ? `\nGóc nhìn cá nhân: ${safePersonal}` : null,
    "",
    `Xem chi tiết Lịch Ngày & Giờ tốt tại: ${safeUrl}`,
  ].filter((line) => line !== null);

  const text = textLines.join("\n");

  const detailRowsHtml = [
    safeCanChi
      ? `<tr><td style="padding:6px 0;color:#7A7067;width:140px;vertical-align:top;">Can Chi</td><td style="padding:6px 0;color:#2C2621;font-weight:600;">${escapeHtml(safeCanChi)}</td></tr>`
      : "",
    safeNapAm
      ? `<tr><td style="padding:6px 0;color:#7A7067;vertical-align:top;">Nạp Âm</td><td style="padding:6px 0;color:#2C2621;">${escapeHtml(safeNapAm)}</td></tr>`
      : "",
    safeTerm || safeFortune
      ? `<tr><td style="padding:6px 0;color:#7A7067;vertical-align:top;">Tiết khí • Sao</td><td style="padding:6px 0;color:#2C2621;">${escapeHtml([safeTerm ? `Tiết ${safeTerm}` : "", safeFortune].filter(Boolean).join(" • "))}</td></tr>`
      : "",
    safeTrucName
      ? `<tr><td style="padding:6px 0;color:#7A7067;vertical-align:top;">Trực ${escapeHtml(safeTrucName)}</td><td style="padding:6px 0;color:#2C2621;">${escapeHtml(safeTrucDesc)}</td></tr>`
      : "",
    safeGoodHours
      ? `<tr><td style="padding:6px 0;color:#7A7067;vertical-align:top;">Giờ Hoàng Đạo</td><td style="padding:6px 0;color:#2C2621;">${escapeHtml(safeGoodHours)}</td></tr>`
      : "",
    safeDirections
      ? `<tr><td style="padding:6px 0;color:#7A7067;vertical-align:top;">Hướng xuất hành</td><td style="padding:6px 0;color:#2C2621;">${escapeHtml(safeDirections)}</td></tr>`
      : "",
  ].join("");

  const bodyHtml = `
    <div style="margin:0 0 20px;padding:16px 20px;background-color:#FAF8F4;border-left:4px solid #8C6D46;border-radius:8px;">
      <div style="font-size:12px;font-weight:600;color:#8C6D46;text-transform:uppercase;letter-spacing:0.8px;">THỜI VẬN NGÀY MỚI</div>
      <div style="margin-top:6px;font-size:18px;font-weight:700;color:#2C2621;">${escapeHtml(safeSolar)}</div>
      ${
        safeLunar
          ? `<div style="margin-top:4px;font-size:14px;color:#6E655D;">Âm lịch: ${escapeHtml(safeLunar)}</div>`
          : ""
      }
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;font-size:14px;line-height:1.55;border-collapse:collapse;">
      ${detailRowsHtml}
    </table>
    ${
      safePersonal
        ? `<div style="margin:0 0 18px;padding:14px 16px;background-color:#F5F1E8;border-radius:10px;font-size:14px;color:#3D352E;"><strong>Gợi ý thực hành cho bạn:</strong> ${escapeHtml(safePersonal)}</div>`
        : ""
    }
    <p style="margin:20px 0 0;text-align:center;">
      <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 24px;background-color:#8C6D46;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;border-radius:10px;">Mở Lịch Vạn Niên Hôm Nay</a>
    </p>
  `;

  const html = renderBaseEmailLayout({
    preheader: `Thời vận ${safeSolar}${safeLunar ? ` (Âm lịch ${safeLunar})` : ""} — ${safeFortune || safeTrucName}.`,
    heading: "Điểm tin Thời vận Buổi sáng",
    greetingName: fullName,
    bodyHtml,
  });

  return { subject, text, html };
}

module.exports = {
  escapeHtml,
  sanitizeActionUrl,
  buildVerifyEmailTemplate,
  buildResetPasswordTemplate,
  buildLunarReminderTemplate,
  buildDailyFortuneTemplate,
};
