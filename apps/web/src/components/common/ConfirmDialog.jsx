import { BentoModal } from "@/components/bento/index.js";

/**
 * Hộp thoại xác nhận thao tác quan trọng (Xóa thông tin bản mệnh, Xóa người thân, Đăng xuất mọi thiết bị).
 * Tái sử dụng 100% BentoModal để đảm bảo focus trap, phím Esc và chuẩn ARIA dialog.
 */
export function ConfirmDialog({
  open = false,
  onClose,
  onConfirm,
  category = "Xác nhận thao tác",
  title = "Bạn có chắc chắn muốn tiếp tục?",
  description = "",
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy bỏ",
  tone = "danger",
  isLoading = false,
  disablePortal = false,
}) {
  const confirmCls =
    tone === "danger"
      ? "btn bento-confirm__danger-btn"
      : "btn profile-btn-primary";

  return (
    <BentoModal
      open={open}
      onClose={isLoading ? () => {} : onClose}
      category={category}
      title={title}
      maxWidth="46rem"
      disablePortal={disablePortal}
      closeOnBackdrop={!isLoading}
      closeOnEsc={!isLoading}
      footer={
        <div className="bento-confirm__actions">
          <button
            type="button"
            className="btn profile-btn-outline"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={confirmCls}
            onClick={onConfirm}
            disabled={isLoading}
            aria-busy={isLoading ? "true" : "false"}
          >
            {isLoading ? <span className="form-spinner" aria-hidden="true" /> : null}
            <span>{isLoading ? "Đang xử lý..." : confirmLabel}</span>
          </button>
        </div>
      }
    >
      <div className="bento-confirm">
        {description ? <p className="bento-confirm__desc">{description}</p> : null}
      </div>
    </BentoModal>
  );
}

export default ConfirmDialog;
