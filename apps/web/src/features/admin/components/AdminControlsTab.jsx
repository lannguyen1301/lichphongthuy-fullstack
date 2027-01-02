"use client";

import { useEffect, useState } from "react";
import { SiteAnnouncementBannerView } from "@/components/bento/SiteAnnouncementBanner.jsx";
import { FormAlert } from "@/components/forms/index.js";
import {
  useGetAdminSettingsQuery,
  useUpdateAdminSettingsMutation,
} from "@/store/api/adminApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import { formatAdminDateTime } from "@/features/admin/utils/adminFormatters.js";

const TONE_OPTIONS = [
  { key: "info", label: "Thông tin", desc: "Thông báo lịch bảo trì hoặc tính năng mới" },
  { key: "warning", label: "Cảnh báo", desc: "Lưu ý chậm tạm thời hoặc giới hạn dịch vụ" },
  { key: "danger", label: "Khẩn cấp", desc: "Sự cố nghiêm trọng cần người dùng chú ý ngay" },
];

export function AdminControlsTab() {
  const { data: settings, isLoading, error, refetch } = useGetAdminSettingsQuery();
  const [updateSettings, { isLoading: isSaving }] = useUpdateAdminSettingsMutation();

  const [aiEnabled, setAiEnabled] = useState(true);
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementTone, setAnnouncementTone] = useState("info");
  const [announcementText, setAnnouncementText] = useState("");
  const [feedback, setFeedback] = useState({ type: "success", message: "" });

  useEffect(() => {
    if (!settings) return;
    setAiEnabled(Boolean(settings.aiEnabled));
    setAnnouncementEnabled(Boolean(settings.announcementEnabled));
    setAnnouncementTone(settings.announcementTone || "info");
    setAnnouncementText(String(settings.announcementText || ""));
  }, [settings]);

  const trimmedText = announcementText.trim();
  const hasChanges = settings
    ? aiEnabled !== Boolean(settings.aiEnabled) ||
      announcementEnabled !== Boolean(settings.announcementEnabled) ||
      announcementTone !== (settings.announcementTone || "info") ||
      trimmedText !== String(settings.announcementText || "").trim()
    : false;

  const handleReset = () => {
    if (!settings) return;
    setAiEnabled(Boolean(settings.aiEnabled));
    setAnnouncementEnabled(Boolean(settings.announcementEnabled));
    setAnnouncementTone(settings.announcementTone || "info");
    setAnnouncementText(String(settings.announcementText || ""));
    setFeedback({ type: "success", message: "" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback({ type: "success", message: "" });

    if (announcementEnabled && !trimmedText) {
      setFeedback({
        type: "error",
        message: "Vui lòng nhập nội dung thông báo trước khi bật Banner thông báo khẩn toàn site.",
      });
      return;
    }

    try {
      const result = await updateSettings({
        aiEnabled,
        announcementEnabled,
        announcementTone,
        announcementText: trimmedText,
      }).unwrap();

      setFeedback({
        type: "success",
        message: result?.message || "Đã lưu cấu hình hệ thống và áp dụng toàn site.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err, "Không thể lưu cấu hình hệ thống."),
      });
    }
  };

  if (isLoading && !settings) {
    return (
      <div className="admin-panel" data-admin-tab-panel="controls" aria-busy="true">
        <header className="admin-page-header">
          <div className="admin-page-header__copy">
            <h1 className="admin-page-header__title">Điều khiển Hệ thống</h1>
            <p className="admin-page-header__desc">
              Bật/tắt Trợ lý AI khẩn cấp và cấu hình Banner thông báo toàn site theo thời gian thực.
            </p>
          </div>
        </header>
        <div className="admin-surface admin-empty">Đang tải cấu hình hệ thống...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-panel" data-admin-tab-panel="controls">
        <header className="admin-page-header">
          <div className="admin-page-header__copy">
            <h1 className="admin-page-header__title">Điều khiển Hệ thống</h1>
            <p className="admin-page-header__desc">
              Bật/tắt Trợ lý AI khẩn cấp và cấu hình Banner thông báo toàn site theo thời gian thực.
            </p>
          </div>
        </header>
        <div className="admin-surface">
          <FormAlert
            type="error"
            message={resolveErrorMessage(error, "Không thể tải cấu hình điều khiển hệ thống.")}
          />
          <div>
            <button type="button" className="btn admin-btn admin-btn--outline" onClick={refetch}>
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="admin-panel" data-admin-tab-panel="controls" onSubmit={handleSubmit} noValidate>
      <header className="admin-page-header">
        <div className="admin-page-header__copy">
          <h1 className="admin-page-header__title">Điều khiển Hệ thống</h1>
          <p className="admin-page-header__desc">
            Mọi thay đổi có hiệu lực ngay trên API công khai và được ghi nhận vào Nhật ký Quản trị.
          </p>
        </div>

        {settings?.updatedAt ? (
          <div className="admin-page-header__actions">
            <span className="admin-panel__meta">
              Cập nhật: {formatAdminDateTime(settings.updatedAt)}
              {settings.updatedBy?.email ? ` • ${settings.updatedBy.email}` : ""}
            </span>
          </div>
        ) : null}
      </header>

      <FormAlert type={feedback.type} message={feedback.message} />

      <div className="admin-controls-grid">
        {/* Khối 1: Công tắc bật/tắt Trợ lý AI */}
        <section className="admin-surface" aria-labelledby="admin-ai-switch-heading">
          <header className="admin-surface__head">
            <div>
              <h2 id="admin-ai-switch-heading" className="admin-surface__title">
                Công tắc Trợ lý AI toàn site
              </h2>
              <p className="admin-surface__sub">
                Khi tắt, mọi yêu cầu gọi Gemini / OpenRouter tại <code>/api/v1/ai/consult</code>{" "}
                sẽ lập tức trả HTTP 503 thông báo bảo trì để bảo vệ ngân sách và trải nghiệm.
              </p>
            </div>
            <span
              className={`admin-badge ${aiEnabled ? "admin-badge--good" : "admin-badge--warn"}`}
            >
              {aiEnabled ? "Đang bật" : "Đang bảo trì"}
            </span>
          </header>

          <div className="admin-toggle-row">
            <div className="admin-toggle-row__copy">
              <strong>Kích hoạt Trợ lý AI luận giải</strong>
              <span>
                {aiEnabled
                  ? "Người dùng và khách có thể sử dụng ngăn Hỏi AI Luận Sâu bình thường."
                  : "Trợ lý AI đang tạm dừng: Frontend sẽ hiển thị thông báo bảo trì mượt mà."}
              </span>
            </div>
            <button
              type="button"
              id="admin-toggle-ai"
              role="switch"
              aria-checked={aiEnabled}
              aria-label="Bật hoặc tắt Trợ lý AI toàn site"
              className={`admin-switch${aiEnabled ? " is-checked" : ""}`}
              onClick={() => setAiEnabled((prev) => !prev)}
            >
              <span className="admin-switch__thumb" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Khối 2: Cấu hình Banner thông báo khẩn toàn site */}
        <section className="admin-surface" aria-labelledby="admin-banner-heading">
          <header className="admin-surface__head">
            <div>
              <h2 id="admin-banner-heading" className="admin-surface__title">
                Banner thông báo khẩn toàn site
              </h2>
              <p className="admin-surface__sub">
                Hiển thị thanh thông báo gọn ngay bên dưới Header trên mọi trang công khai, hỗ trợ
                người dùng đóng tạm trong phiên duyệt web.
              </p>
            </div>
            <span
              className={`admin-badge ${
                announcementEnabled ? "admin-badge--info" : "admin-badge--neutral"
              }`}
            >
              {announcementEnabled ? "Đang hiển thị" : "Đang ẩn"}
            </span>
          </header>

          <div className="admin-toggle-row">
            <div className="admin-toggle-row__copy">
              <strong>Bật Banner thông báo trên toàn trang</strong>
              <span>Chỉ hiển thị ra ngoài khi công tắc bật và có nội dung hợp lệ.</span>
            </div>
            <button
              type="button"
              id="admin-toggle-announcement"
              role="switch"
              aria-checked={announcementEnabled}
              aria-label="Bật hoặc tắt Banner thông báo khẩn toàn site"
              className={`admin-switch${announcementEnabled ? " is-checked" : ""}`}
              onClick={() => setAnnouncementEnabled((prev) => !prev)}
            >
              <span className="admin-switch__thumb" aria-hidden="true" />
            </button>
          </div>

          <div className="admin-field">
            <span className="admin-field__label">Mức độ hiển thị</span>
            <div className="admin-tone-pills" role="radiogroup" aria-label="Chọn mức độ thông báo">
              {TONE_OPTIONS.map((opt) => {
                const active = announcementTone === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-tone-option={opt.key}
                    className={`admin-tone-pill admin-tone-pill--${opt.key}${
                      active ? " is-active" : ""
                    }`}
                    onClick={() => setAnnouncementTone(opt.key)}
                  >
                    <strong>{opt.label}</strong>
                    <span>{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="admin-field">
            <div className="admin-field__label-row">
              <label htmlFor="admin-announcement-text" className="admin-field__label">
                Nội dung thông báo
              </label>
              <span className="admin-field__counter">{announcementText.length}/400</span>
            </div>
            <textarea
              id="admin-announcement-text"
              className="admin-textarea"
              rows={3}
              maxLength={400}
              placeholder="Ví dụ: Hệ thống bảo trì nâng cấp Trợ lý AI từ 23:00 đến 23:30 hôm nay. Lịch Vạn Niên và tra cứu vẫn hoạt động bình thường."
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
            />
          </div>

          <div className="admin-preview-box">
            <span className="admin-preview-box__label">Xem trước trực tiếp trên giao diện hiện tại</span>
            {trimmedText ? (
              <SiteAnnouncementBannerView
                announcement={{
                  enabled: true,
                  text: trimmedText,
                  tone: announcementTone,
                }}
                dismissible
                onDismiss={() => {}}
                preview
              />
            ) : (
              <p className="admin-preview-box__empty">
                Nhập nội dung thông báo phía trên để xem trước giao diện Banner theo 5 hành × Light/Dark.
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="admin-controls-actions">
        <button
          type="button"
          className="btn admin-btn admin-btn--outline"
          onClick={handleReset}
          disabled={!hasChanges || isSaving}
        >
          Hoàn tác thay đổi
        </button>
        <button
          type="submit"
          id="admin-save-settings-btn"
          className="btn admin-btn admin-btn--primary"
          disabled={isSaving}
        >
          {isSaving ? "Đang lưu cấu hình..." : "Lưu cấu hình hệ thống"}
        </button>
      </div>
    </form>
  );
}

export default AdminControlsTab;
