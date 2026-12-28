"use client";

import { useState } from "react";
import {
  AppLink as Link,
  useAppNavigate as useNavigate,
} from "@/lib/navigation.jsx";
import ConfirmDialog from "@/components/common/ConfirmDialog.jsx";
import { FormAlert } from "@/components/forms/index.js";
import AvatarUploader from "@/features/profile/components/AvatarUploader.jsx";
import { useResendCooldown } from "@/features/auth/hooks/useResendCooldown.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useResendVerificationMutation } from "@/store/api/authApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

function formatAccountDate(isoStr) {
  if (!isoStr) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "medium",
    }).format(new Date(isoStr));
  } catch (_err) {
    return String(isoStr);
  }
}

export function AccountPanel({ profile }) {
  const navigate = useNavigate();
  const { logout, logoutAll, isLoading: isAuthBusy } = useAuth();
  const [resendVerification, { isLoading: isResending }] = useResendVerificationMutation();

  const email = profile?.email || "";
  const { secondsLeft, isCoolingDown, startCooldown } = useResendCooldown(
    `verify:${email.toLowerCase()}`
  );

  const [feedback, setFeedback] = useState({ type: "info", message: "" });
  const [confirmLogoutAllOpen, setConfirmLogoutAllOpen] = useState(false);

  const handleResendVerification = async () => {
    if (!email) return;
    setFeedback({ type: "info", message: "" });
    try {
      const res = await resendVerification({ email }).unwrap();
      startCooldown();
      setFeedback({
        type: "success",
        message: res?.message || "Đã gửi liên kết xác thực mới vào hộp thư của bạn.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err),
      });
    }
  };

  const handleLogoutCurrent = async () => {
    await logout();
    navigate("/dang-nhap", { replace: true });
  };

  const handleConfirmLogoutAll = async () => {
    setFeedback({ type: "info", message: "" });
    try {
      await logoutAll();
      setConfirmLogoutAllOpen(false);
      navigate("/dang-nhap", {
        replace: true,
        state: {
          resetSuccessMessage: "Đã đăng xuất an toàn khỏi tất cả thiết bị.",
        },
      });
    } catch (err) {
      setConfirmLogoutAllOpen(false);
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err),
      });
    }
  };

  return (
    <div className="profile-tabpanel" role="tabpanel" aria-labelledby="tab-btn-tai-khoan">
      <header className="profile-panel-head">
        <div>
          <h2 className="profile-panel-head__title">Tài khoản &amp; Bảo mật Phiên đăng nhập</h2>
          <p className="profile-panel-head__sub">
            Quản lý định danh email, xác thực tài khoản và thu hồi phiên đăng nhập đa thiết bị.
          </p>
        </div>
      </header>

      <FormAlert variant="profile" type={feedback.type} message={feedback.message} />

      <div className="profile-subcard">
        <div className="profile-subcard__head">
          <h3 className="profile-subcard__title">Thông tin Định danh</h3>
          <span
            className={`profile-completeness__chip ${
              profile?.isVerified ? "is-done" : "is-missing"
            }`}
          >
            {profile?.isVerified ? "✓ Email đã xác thực" : "• Email chưa xác thực"}
          </span>
        </div>

        <div className="profile-tuvi-grid">
          <div className="profile-tuvi-tile">
            <small>Địa chỉ Email</small>
            <strong style={{ wordBreak: "break-word" }}>{email || "—"}</strong>
            <span>Dùng để đăng nhập &amp; nhận nhắc lịch</span>
          </div>

          <div className="profile-tuvi-tile">
            <small>Vai trò hệ thống</small>
            <strong>{profile?.role === "admin" ? "Quản trị viên" : "Thành viên"}</strong>
            <span>Đồng bộ PostgreSQL 18</span>
          </div>

          <div className="profile-tuvi-tile">
            <small>Ngày tham gia</small>
            <strong>{formatAccountDate(profile?.createdAt)}</strong>
            <span>Lịch Phong Thủy v2</span>
          </div>
        </div>

        {!profile?.isVerified ? (
          <div className="bento-surface__chips">
            <button
              type="button"
              className="btn profile-btn-primary"
              onClick={handleResendVerification}
              disabled={isResending || isCoolingDown}
            >
              <span>
                {isResending
                  ? "Đang gửi..."
                  : isCoolingDown
                    ? `Gửi lại email xác thực sau ${secondsLeft}s`
                    : "Gửi lại email xác thực"}
              </span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="profile-subcard">
        <div className="profile-subcard__head">
          <h3 className="profile-subcard__title">Ảnh đại diện</h3>
        </div>
        <AvatarUploader profile={profile} />
      </div>

      <div className="profile-subcard">
        <div className="profile-subcard__head">
          <h3 className="profile-subcard__title">Mật khẩu &amp; Phiên thiết bị</h3>
        </div>

        <p className="profile-form__precision-note">
          Để đổi mật khẩu an toàn, bạn có thể yêu cầu liên kết đặt lại một lần qua hộp thư email đã
          đăng ký.
        </p>

        <div className="bento-surface__chips">
          <Link to="/quen-mat-khau" className="btn profile-btn-outline">
            <span>Đặt lại mật khẩu qua Email</span>
          </Link>

          <button
            type="button"
            className="btn profile-btn-outline"
            onClick={handleLogoutCurrent}
          >
            <span>Đăng xuất thiết bị này</span>
          </button>

          <button
            type="button"
            className="btn bento-confirm__danger-btn"
            onClick={() => setConfirmLogoutAllOpen(true)}
          >
            <span>Đăng xuất mọi thiết bị</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogoutAllOpen}
        onClose={() => setConfirmLogoutAllOpen(false)}
        onConfirm={handleConfirmLogoutAll}
        isLoading={isAuthBusy}
        category="Bảo mật Tài khoản"
        title="Đăng xuất khỏi tất cả thiết bị?"
        description="Toàn bộ Refresh Token đang hoạt động trên điện thoại, máy tính bảng và trình duyệt khác sẽ bị thu hồi ngay lập tức. Bạn sẽ cần đăng nhập lại."
        confirmLabel="Thu hồi mọi phiên & Đăng xuất"
      />
    </div>
  );
}

export default AccountPanel;
