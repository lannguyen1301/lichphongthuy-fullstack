"use client";

import { useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { BentoModal } from "@/components/bento/index.js";
import ConfirmDialog from "@/components/common/ConfirmDialog.jsx";
import { FormAlert } from "@/components/forms/index.js";
import RenameReadingModal from "@/features/readings/components/RenameReadingModal.jsx";
import {
  READING_FEATURE_META,
  formatReadingTimestamp,
  summarizeSavedReadingInput,
} from "@/features/readings/schemas/reading.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  useDeleteReadingMutation,
  useGetReadingStatsQuery,
  useListReadingsQuery,
  useUpdateReadingMutation,
} from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

/**
 * SavedReadingsDrawer — Hộp thoại mở nhanh các bản ghi đã lưu ngay trên trang công cụ
 * (6/6 phân hệ: SIM, Kỳ Môn, Phi Tinh, Bát Tự, Tử Vi, Kinh Dịch) để nạp lại chỉ với 1 cú nhấp.
 */
export function SavedReadingsDrawer({
  open = false,
  onClose,
  feature = "sim",
  activeReadingId = "",
  onSelectReading,
  disablePortal = false,
}) {
  const { isAuthenticated } = useAuth();
  const [feedback, setFeedback] = useState({ type: "info", message: "" });
  const [renamingReading, setRenamingReading] = useState(null);
  const [deletingReading, setDeletingReading] = useState(null);

  const shouldFetch = Boolean(open && isAuthenticated);

  const { data, isLoading, error } = useListReadingsQuery(
    { page: 1, limit: 15, feature, sort: "pinnedFirst" },
    { skip: !shouldFetch }
  );

  const { data: statsData } = useGetReadingStatsQuery(undefined, {
    skip: !shouldFetch,
  });

  const [updateReading, { isLoading: isUpdating }] = useUpdateReadingMutation();
  const [deleteReading, { isLoading: isDeleting }] = useDeleteReadingMutation();

  const featureMeta = READING_FEATURE_META[feature] || READING_FEATURE_META.sim;
  const items = data?.items || [];

  const handleTogglePin = async (item) => {
    setFeedback({ type: "info", message: "" });
    try {
      await updateReading({
        id: item.id,
        patch: { isPinned: !item.isPinned },
      }).unwrap();
    } catch (err) {
      setFeedback({ type: "error", message: resolveErrorMessage(err) });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReading?.id) return;
    setFeedback({ type: "info", message: "" });
    try {
      await deleteReading(deletingReading.id).unwrap();
      setDeletingReading(null);
    } catch (err) {
      setFeedback({ type: "error", message: resolveErrorMessage(err) });
      setDeletingReading(null);
    }
  };

  return (
    <>
      <BentoModal
        open={open}
        onClose={onClose}
        category={`Lịch sử đã lưu • ${featureMeta.label}`}
        title={`Các bản lưu ${featureMeta.shortLabel} gần đây`}
        maxWidth="68rem"
        disablePortal={disablePortal}
        primaryAction={
          isAuthenticated
            ? {
                label: "Quản lý toàn bộ Lịch sử →",
                to: "/ho-so?tab=lich-su",
              }
            : {
                label: "Đăng nhập ngay",
                to: `/dang-nhap?from=${encodeURIComponent(featureMeta.route)}`,
              }
        }
      >
        {!isAuthenticated ? (
          <div className="saved-readings__empty">
            <p>
              Đăng nhập tài khoản để lưu trữ tới <strong>100 kết quả tra cứu</strong>, ghim số SIM,
              lá số Bát Tự / Tử Vi hoặc quẻ Kinh Dịch yêu thích và đồng bộ xuyên suốt nhiều thiết bị.
            </p>
          </div>
        ) : (
          <div className="saved-readings">
            {statsData ? (
              <div className="day-term-modal__meta-pills">
                <span className="day-term-modal__pill day-term-modal__pill--highlight">
                  <span>
                    Tổng đã lưu: {statsData.stats.total}/{statsData.limits.maxTotal}
                  </span>
                </span>
                <span className="day-term-modal__pill">
                  <span>
                    Đã ghim: {statsData.stats.pinnedCount}/{statsData.limits.maxPinned}
                  </span>
                </span>
              </div>
            ) : null}

            <FormAlert variant="profile" type={feedback.type} message={feedback.message} />

            {error ? (
              <FormAlert variant="profile" type="error" message={resolveErrorMessage(error)} />
            ) : null}

            {isLoading ? (
              <p className="profile-form__hint">Đang tải danh sách lịch sử đã lưu...</p>
            ) : items.length === 0 ? (
              <div className="saved-readings__empty">
                <p>
                  Bạn chưa có bản lưu nào trong mục <strong>{featureMeta.label}</strong>. Sau khi tra
                  cứu, hãy bấm nút <strong>Lưu kết quả</strong> trên thẻ kết quả.
                </p>
              </div>
            ) : (
              <div className="saved-readings__list">
                {items.map((item) => {
                  const isCurrent = activeReadingId && activeReadingId === item.id;
                  return (
                    <article
                      key={item.id}
                      className={`saved-reading-card${item.isPinned ? " is-pinned" : ""}`}
                    >
                      <div className="saved-reading-card__body">
                        <div className="saved-reading-card__badges">
                          <span
                            className={`saved-reading-card__badge saved-reading-card__badge--${featureMeta.badgeTone || item.feature}`}
                          >
                            {featureMeta.symbol ? (
                              <span aria-hidden="true">{featureMeta.symbol}</span>
                            ) : null}
                            <span>{featureMeta.shortLabel}</span>
                          </span>
                          {item.isPinned ? (
                            <span className="saved-reading-card__badge saved-reading-card__badge--pin">
                              Đã ghim
                            </span>
                          ) : null}
                          {isCurrent ? (
                            <span className="saved-reading-card__badge">Đang mở</span>
                          ) : null}
                          <span className="saved-reading-card__time">
                            {formatReadingTimestamp(item.createdAt)}
                          </span>
                        </div>

                        <h3 className="saved-reading-card__title">{item.title}</h3>
                        <p className="saved-reading-card__sub">
                          {summarizeSavedReadingInput(item)}
                        </p>
                      </div>

                      <div className="saved-reading-card__actions">
                        <button
                          type="button"
                          className="saved-reading-card__btn saved-reading-card__btn--primary"
                          onClick={() => {
                            onSelectReading?.(item);
                            onClose?.();
                          }}
                        >
                          {isCurrent ? "Đang xem" : "Xem lại"}
                        </button>

                        <button
                          type="button"
                          className="saved-reading-card__btn"
                          disabled={isUpdating}
                          onClick={() => handleTogglePin(item)}
                        >
                          {item.isPinned ? "Bỏ ghim" : "Ghim"}
                        </button>

                        <button
                          type="button"
                          className="saved-reading-card__btn"
                          onClick={() => setRenamingReading(item)}
                        >
                          Đổi tên
                        </button>

                        <button
                          type="button"
                          className="saved-reading-card__btn saved-reading-card__btn--danger"
                          disabled={isDeleting}
                          onClick={() => setDeletingReading(item)}
                        >
                          Xóa
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {data?.meta?.total > items.length ? (
              <p className="profile-form__hint">
                Đang hiển thị {items.length}/{data.meta.total} bản lưu của {featureMeta.shortLabel}.{" "}
                <Link to="/ho-so?tab=lich-su" onClick={onClose}>
                  Mở trang Quản lý đầy đủ →
                </Link>
              </p>
            ) : null}
          </div>
        )}
      </BentoModal>

      <RenameReadingModal
        open={Boolean(renamingReading)}
        reading={renamingReading}
        disablePortal={disablePortal}
        onClose={() => setRenamingReading(null)}
        onRenamed={(_updated, msg) =>
          setFeedback({ type: "success", message: msg || "Đã cập nhật tên bản lưu." })
        }
      />

      <ConfirmDialog
        open={Boolean(deletingReading)}
        disablePortal={disablePortal}
        isLoading={isDeleting}
        onClose={() => setDeletingReading(null)}
        onConfirm={handleConfirmDelete}
        category="Xóa bản lưu"
        title="Xóa kết quả tra cứu này?"
        description={
          deletingReading
            ? `Bản lưu "${deletingReading.title}" sẽ bị xóa vĩnh viễn khỏi lịch sử tài khoản của bạn.`
            : ""
        }
        confirmLabel="Xóa bản lưu"
      />
    </>
  );
}

export default SavedReadingsDrawer;
