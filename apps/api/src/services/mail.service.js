const crypto = require("node:crypto");
const nodemailer = require("nodemailer");
const env = require("#config/env.js");
const { redactSensitiveTokens } = require("#utils/sanitize.js");
const {
  buildVerifyEmailTemplate,
  buildResetPasswordTemplate,
  buildLunarReminderTemplate,
  buildDailyFortuneTemplate,
} = require("#utils/mailTemplates.js");

const MAX_OUTBOX_SIZE = 200;

let activeDriver = env.mail.driver; // "smtp" | "console" | "memory"
let smtpTransporter = null;
let customTransporter = null;
const sentOutbox = [];

function formatFromHeader() {
  const safeName = (env.mail.fromName || "Lịch Phong Thủy").replace(/"/g, "");
  const safeAddr = env.mail.fromAddress || "no-reply@lichphongthuy.vn";
  return `"${safeName}" <${safeAddr}>`;
}

function getSmtpTransporter() {
  if (customTransporter) {
    return customTransporter;
  }

  if (!smtpTransporter) {
    const authConfig = env.mail.smtp.user
      ? {
          user: env.mail.smtp.user,
          pass: env.mail.smtp.pass,
        }
      : undefined;

    smtpTransporter = nodemailer.createTransport({
      host: env.mail.smtp.host,
      port: env.mail.smtp.port,
      secure: env.mail.smtp.secure,
      auth: authConfig,
    });
  }

  return smtpTransporter;
}

/**
 * Hàm gửi email trung tâm hỗ trợ 3 chế độ:
 * - "smtp": Gửi thật qua Nodemailer SMTP
 * - "console": In hộp thư preview ra terminal khi dev local chưa cấu hình SMTP
 * - "memory": Lưu vào bộ nhớ tạm để kiểm thử tự động 100% không phụ thuộc mạng ngoài
 */
async function sendMail({ to, subject, text, html, category = "general", meta = {} }) {
  const recipient = String(to || "").trim();
  if (!recipient) {
    throw new Error("Địa chỉ email người nhận (to) không được để trống");
  }
  if (!subject) {
    throw new Error("Tiêu đề email (subject) không được để trống");
  }

  const from = formatFromHeader();
  const timestamp = new Date().toISOString();

  if (activeDriver === "memory") {
    const messageId = `<mem-${crypto.randomUUID()}@lichphongthuy.local>`;
    const record = {
      messageId,
      driver: "memory",
      from,
      to: recipient,
      subject,
      text,
      html,
      category,
      meta,
      sentAt: timestamp,
    };
    if (sentOutbox.length >= MAX_OUTBOX_SIZE) {
      sentOutbox.shift();
    }
    sentOutbox.push(record);
    return {
      messageId,
      driver: "memory",
      accepted: [recipient],
    };
  }

  if (activeDriver === "console") {
    const messageId = `<console-${crypto.randomUUID()}@lichphongthuy.local>`;
    const previewBody = env.isProd ? redactSensitiveTokens(text) : text;
    console.info(
      [
        "============================================================",
        `[Mail Console Preview] (${category}) ${timestamp}`,
        `From   : ${from}`,
        `To     : ${recipient}`,
        `Subject: ${subject}`,
        "------------------------------------------------------------",
        previewBody,
        "============================================================",
      ].join("\n")
    );
    return {
      messageId,
      driver: "console",
      accepted: [recipient],
    };
  }

  const transporter = getSmtpTransporter();
  const info = await transporter.sendMail({
    from,
    to: recipient,
    subject,
    text,
    html,
  });

  return {
    messageId: info.messageId,
    driver: "smtp",
    accepted: info.accepted || [recipient],
  };
}

async function sendVerifyEmail({
  to,
  fullName,
  verifyUrl,
  expiresHours = env.emailToken.verifyExpiresHours,
}) {
  const { subject, text, html } = buildVerifyEmailTemplate({
    fullName,
    verifyUrl,
    expiresHours,
  });

  return sendMail({
    to,
    subject,
    text,
    html,
    category: "verify_email",
    meta: { verifyUrl, expiresHours },
  });
}

async function sendResetPasswordEmail({
  to,
  fullName,
  resetUrl,
  expiresMinutes = env.emailToken.resetExpiresMinutes,
}) {
  const { subject, text, html } = buildResetPasswordTemplate({
    fullName,
    resetUrl,
    expiresMinutes,
  });

  return sendMail({
    to,
    subject,
    text,
    html,
    category: "reset_password",
    meta: { resetUrl, expiresMinutes },
  });
}

async function sendLunarReminderEmail({
  to,
  fullName,
  reminderType = "ram",
  lunarDateText,
  solarDateText,
  note = "",
  calendarUrl = env.app.frontendUrl,
  isAdvanceNotice = false,
}) {
  const { subject, text, html } = buildLunarReminderTemplate({
    fullName,
    reminderType,
    lunarDateText,
    solarDateText,
    note,
    calendarUrl,
    isAdvanceNotice,
  });

  return sendMail({
    to,
    subject,
    text,
    html,
    category: "lunar_reminder",
    meta: { reminderType, lunarDateText, solarDateText, isAdvanceNotice },
  });
}

async function sendDailyFortuneEmail({
  to,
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
  calendarUrl = env.app.frontendUrl,
}) {
  const { subject, text, html } = buildDailyFortuneTemplate({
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
    personalNote,
    calendarUrl,
  });

  return sendMail({
    to,
    subject,
    text,
    html,
    category: "daily_fortune",
    meta: { solarDateText, lunarDateText, dayCanChi },
  });
}

// --- Helpers phục vụ kiểm thử & đóng kết nối an toàn ---
function getOutbox() {
  return sentOutbox.map((item) => structuredClone(item));
}

function clearOutbox() {
  sentOutbox.length = 0;
}

function setMailDriver(driver) {
  if (!["smtp", "console", "memory"].includes(driver)) {
    throw new Error(`Mail driver không hợp lệ: ${driver}`);
  }
  activeDriver = driver;
}

function setCustomTransporter(transporter) {
  customTransporter = transporter;
}

function closeMailTransporter() {
  if (smtpTransporter && typeof smtpTransporter.close === "function") {
    smtpTransporter.close();
  }
  smtpTransporter = null;
  customTransporter = null;
  activeDriver = env.mail.driver;
}

module.exports = {
  sendMail,
  sendVerifyEmail,
  sendResetPasswordEmail,
  sendLunarReminderEmail,
  sendDailyFortuneEmail,
  getOutbox,
  clearOutbox,
  setMailDriver,
  setCustomTransporter,
  closeMailTransporter,
};
