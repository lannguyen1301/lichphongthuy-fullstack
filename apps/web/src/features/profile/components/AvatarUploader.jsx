import { useRef, useState } from "react";
import UserAvatar from "@/components/common/UserAvatar.jsx";
import { FormAlert } from "@/components/forms/index.js";
import { UPLOAD_LIMITS } from "@/config/env.js";
import { useDeleteAvatarMutation, useUploadAvatarMutation } from "@/store/api/profileApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import { validateImageFile } from "@/utils/imageFile.js";

/**
 * AvatarUploader — chọn / thay / gỡ ảnh đại diện (JPEG, PNG, WebP ≤ 2MB).
 * Backend kiểm định Magic Bytes, đổi tên <uuid>.<ext> và tự xóa file avatar cũ.
 */
export function AvatarUploader({ profile }) {
  const inputRef = useRef(null);
  const [feedback, setFeedback] = useState({ type: "info", message: "" });
  const [uploadAvatar, { isLoading: isUploading }] = useUploadAvatarMutation();
  const [deleteAvatar, { isLoading: isDeleting }] = useDeleteAvatarMutation();
  const isBusy = isUploading || isDeleting;

  const handlePickFile = async (event) => {
    const file = event.target.files?.[0] || null;
    // Cho phép chọn lại đúng tệp đó ở lần sau
    event.target.value = "";
    if (!file) return;

    const invalid = validateImageFile(file, UPLOAD_LIMITS.avatarMaxBytes);
    if (invalid) {
      setFeedback({ type: "error", message: invalid });
      return;
    }

    setFeedback({ type: "info", message: "" });
    try {
      const res = await uploadAvatar(file).unwrap();
      setFeedback({ type: "success", message: res?.message || "Cập nhật ảnh đại diện thành công" });
    } catch (err) {
      setFeedback({ type: "error", message: resolveErrorMessage(err) });
    }
  };

  const handleDelete = async () => {
    setFeedback({ type: "info", message: "" });
    try {
      const res = await deleteAvatar().unwrap();
      setFeedback({ type: "success", message: res?.message || "Đã gỡ ảnh đại diện" });
    } catch (err) {
      setFeedback({ type: "error", message: resolveErrorMessage(err) });
    }
  };

  return (
    <div className="avatar-uploader">
      <div className="avatar-uploader__row">
        <UserAvatar user={profile} className="avatar-uploader__preview" />

        <div className="avatar-uploader__body">
          <p className="profile-form__precision-note avatar-uploader__note">
            Ảnh JPEG, PNG hoặc WebP, tối đa {Math.round(UPLOAD_LIMITS.avatarMaxBytes / (1024 * 1024))}
            MB, kích thước từ 32×32 đến 4096×4096 px. Không hỗ trợ SVG/GIF.
          </p>

          <div className="bento-surface__chips">
            <input
              ref={inputRef}
              type="file"
              accept={UPLOAD_LIMITS.acceptAttr}
              className="avatar-uploader__input"
              aria-label="Chọn ảnh đại diện"
              onChange={handlePickFile}
              disabled={isBusy}
              hidden
            />
            <button
              type="button"
              className="btn profile-btn-primary"
              onClick={() => inputRef.current?.click()}
              disabled={isBusy}
            >
              <span>
                {isUploading
                  ? "Đang tải ảnh..."
                  : profile?.avatarUrl
                    ? "Đổi ảnh đại diện"
                    : "Tải ảnh đại diện"}
              </span>
            </button>

            {profile?.avatarUrl ? (
              <button
                type="button"
                className="btn profile-btn-outline"
                onClick={handleDelete}
                disabled={isBusy}
              >
                <span>{isDeleting ? "Đang gỡ..." : "Gỡ ảnh"}</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <FormAlert variant="profile" type={feedback.type} message={feedback.message} />
    </div>
  );
}

export default AvatarUploader;
