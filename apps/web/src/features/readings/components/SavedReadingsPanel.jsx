"use client";

import { useMemo, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { BentoPicker, SlidingPills } from "@/components/bento/index.js";
import ConfirmDialog from "@/components/common/ConfirmDialog.jsx";
import { FormAlert } from "@/components/forms/index.js";
import RenameReadingModal from "@/features/readings/components/RenameReadingModal.jsx";
import {
  READING_FEATURE_META,
  READING_FILTER_PILLS,
  READING_SORT_OPTIONS,
  buildReadingReplayUrl,
  formatReadingTimestamp,
  summarizeSavedReadingInput,
} from "@/features/readings/schemas/reading.schema.js";
import { useDebounce } from "@/hooks/useDebounce.js";
import {
  MAX_PINNED_READINGS,
  MAX_SAVED_READINGS,
  useDeleteReadingMutation,
  useGetReadingStatsQuery,
  useListReadingsQuery,
  useUpdateReadingMutation,
} from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

/**
 * SavedReadingsPanel — Tab "Lịch sử đã lưu" (`/ho-so?tab=lich-su`) quản lý tập trung tối đa 100 bản ghi.
 * Hỗ trợ: Thống kê Quota, Lọc công cụ, Lọc Đã ghim, Tìm kiếm tiêu đề, Sắp xếp, Phân trang,
 * Xem lại trực tiếp, Ghim/Bỏ ghim, Đổi tên và Xóa có xác nhận.
 */
export function SavedReadingsPanel() {
  const [featureFilter, setFeatureFilter] = useState("all");
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [sort, setSort] = useState("pinnedFirst");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState({ type: "info", message: "" });
  const [renamingReading, setRenamingReading] = useState(null);
  const [deletingReading, setDeletingReading] = useState(null);

  const debouncedQuery = useDebounce(searchInput, 250);

  const queryArgs = useMemo(
    () => ({
      page,
      limit: 10,
      feature: featureFilter === "all" ? undefined : featureFilter,
      isPinned: onlyPinned ? true : undefined,
      q: debouncedQuery.trim() || undefined,
      sort,
    }),
    [page, featureFilter, onlyPinned, debouncedQuery, sort]
  );

  const {
    data: listData,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useListReadingsQuery(queryArgs);

  const { data: statsData } = useGetReadingStatsQuery();
  const [updateReading, { isLoading: isUpdating }] = useUpdateReadingMutation();
  const [deleteReading, { isLoading: isDeleting }] = useDeleteReadingMutation();

  const stats = statsData?.stats || { total: 0, pinnedCount: 0, byFeature: [] };
  const limits = statsData?.limits || {
    maxTotal: MAX_SAVED_READINGS,
    maxPinned: MAX_PINNED_READINGS,
  };

  const items = listData?.items || [];
  const meta = listData?.meta || { page: 1, limit: 10, total: 0, totalPages: 1 };

  const totalPct = Math.min(100, Math.round((stats.total / Math.max(1, limits.maxTotal)) * 100));
  const pinnedPct = Math.min(
    100,
    Math.round((stats.pinnedCount / Math.max(1, limits.maxPinned)) * 100)
  );

  const featureCountSummary = useMemo(() => {
    const map = new Map((stats.byFeature || []).map((row) => [row.feature, row.count]));
    return `SIM: ${map.get("sim") || 0} • Kỳ Môn: ${map.get("kymon") || 0} • Phi Tinh: ${
      map.get("phitinh") || 0
    } • Bát Tự: ${map.get("bazi") || 0} • Tử Vi: ${map.get("tuvi") || 0} • Kinh Dịch: ${
      map.get("iching") || 0
    }`;
  }, [stats.byFeature]);

  const handleTogglePin = async (item) => {
    setFeedback({ type: "info", message: "" });
    try {
      const res = await updateReading({
        id: item.id,
        patch: { isPinned: !item.isPinned },
      }).unwrap();
      setFeedback({
        type: "success",
        message: res?.reading?.isPinned
          ? `Đã ghim "${item.title}" lên đầu danh sách.`
          : `Đã bỏ ghim "${item.title}".`,
      });
    } catch (err) {
      setFeedback({ type: "error", message: resolveErrorMessage(err) });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReading?.id) return;
    setFeedback({ type: "info", message: "" });
    try {
      await deleteReading(deletingReading.id).unwrap();
      const deletedTitle = deletingReading.title;
      setDeletingReading(null);
      if (items.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      setFeedback({
        type: "success",
        message: `Đã xóa bản ghi "${deletedTitle}".`,
      });
    } catch (err) {
      setDeletingReading(null);
      setFeedback({ type: "error", message: resolveErrorMessage(err) });
    }
  };

  return (
    <div className="profile-tabpanel" role="tabpanel" aria-labelledby="tab-btn-lich-su">
      <header className="profile-panel-head">
        <div>
          <h2 className="profile-panel-head__title">Lịch sử Tra cứu &amp; Lá số Đã lưu</h2>
          <p className="profile-panel-head__sub">
            Quản lý trọn bộ 6 phân hệ đã lưu (SIM, Kỳ Môn, Phi Tinh, Bát Tự, Tử Vi và Kinh Dịch).
            Bấm <strong>Xem lại kết quả</strong> để mở ngay trạng thái chuẩn mà không cần nhập lại.
          </p>
        </div>

        <div className="saved-readings__quick-links">
          <Link to="/phong-thuy-sim" className="btn profile-btn-outline">
            <span>+ Tra SIM</span>
          </Link>
          <Link to="/bat-tu" className="btn profile-btn-outline">
            <span>+ Bát Tự</span>
          </Link>
          <Link to="/tu-vi" className="btn profile-btn-outline">
            <span>+ Tử Vi</span>
          </Link>
          <Link to="/tien-ich?tab=divination&tool=iching" className="btn profile-btn-outline">
            <span>+ Gieo Quẻ</span>
          </Link>
        </div>
      </header>

      <div className="saved-readings">
        <div className="saved-readings__stats" aria-label="Thống kê hạn mức lưu trữ">
          <div className="saved-readings__stat-card">
            <small>Tổng bản lưu</small>
            <strong>
              {stats.total} <span>/ {limits.maxTotal}</span>
            </strong>
            <div className="saved-readings__stat-bar" aria-hidden="true">
              <span style={{ width: `${totalPct}%` }} />
            </div>
          </div>

          <div className="saved-readings__stat-card">
            <small>Mục Yêu thích đã ghim</small>
            <strong>
              {stats.pinnedCount} <span>/ {limits.maxPinned}</span>
            </strong>
            <div className="saved-readings__stat-bar" aria-hidden="true">
              <span style={{ width: `${pinnedPct}%` }} />
            </div>
          </div>

          <div className="saved-readings__stat-card">
            <small>Phân bổ theo phân hệ</small>
            <strong style={{ fontSize: "1.48rem", lineHeight: 1.4 }}>{featureCountSummary}</strong>
          </div>
        </div>

        <FormAlert variant="profile" type={feedback.type} message={feedback.message} />

        {error ? (
          <div>
            <FormAlert variant="profile" type="error" message={resolveErrorMessage(error)} />
            <button type="button" className="btn profile-btn-outline" onClick={() => refetch()}>
              Thử tải lại danh sách
            </button>
          </div>
        ) : null}

        <div className="saved-readings__toolbar">
          <div className="saved-readings__filter-row">
            <SlidingPills
              size="sm"
              roleMode="group"
              className="saved-readings__filter-pills"
              ariaLabel="Lọc theo phân hệ Huyền học"
              options={READING_FILTER_PILLS}
              value={featureFilter}
              onChange={(val) => {
                setFeatureFilter(val);
                setPage(1);
              }}
            />

            <button
              type="button"
              aria-pressed={onlyPinned}
              className={`saved-readings__pin-filter${onlyPinned ? " is-active" : ""}`}
              onClick={() => {
                setOnlyPinned((prev) => !prev);
                setPage(1);
              }}
            >
              <span>★ Chỉ mục Đã ghim</span>
            </button>
          </div>

          <div className="saved-readings__search-row">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tiêu đề bản lưu (ví dụ: SIM 0912, Dương Độn, Vận 9...)"
              aria-label="Tìm kiếm bản ghi lịch sử theo tiêu đề"
              className="profile-form__input"
              style={{ height: "4.4rem" }}
            />

            <BentoPicker
              value={sort}
              options={READING_SORT_OPTIONS}
              align="right"
              headerTitle="Thứ Tự Sắp Xếp"
              ariaLabel="Chọn thứ tự sắp xếp lịch sử tra cứu"
              onChange={(val) => {
                setSort(val);
                setPage(1);
              }}
            />
          </div>
        </div>

        {isLoading ? (
          <p className="profile-form__hint">Đang đồng bộ danh sách lịch sử tra cứu...</p>
        ) : items.length === 0 ? (
          <div className="saved-readings__empty">
            <p>
              {debouncedQuery.trim() || featureFilter !== "all" || onlyPinned
                ? "Không tìm thấy bản ghi nào khớp với bộ lọc hiện tại."
                : "Bạn chưa lưu kết quả tra cứu nào. Hãy mở một trong 6 công cụ bên dưới và bấm 'Lưu' để theo dõi lâu dài."}
            </p>
            <div className="saved-readings__empty-links">
              <Link to="/phong-thuy-sim" className="btn profile-btn-outline">
                Phong Thủy SIM
              </Link>
              <Link to="/ky-mon" className="btn profile-btn-outline">
                Kỳ Môn Độn Giáp
              </Link>
              <Link to="/phi-tinh" className="btn profile-btn-outline">
                Huyền Không Phi Tinh
              </Link>
              <Link to="/bat-tu" className="btn profile-btn-outline">
                Bát Tự Tứ Trụ
              </Link>
              <Link to="/tu-vi" className="btn profile-btn-outline">
                Tử Vi Nam Phái
              </Link>
              <Link to="/tien-ich?tab=divination&tool=iching" className="btn profile-btn-outline">
                Gieo Quẻ Kinh Dịch
              </Link>
            </div>
          </div>
        ) : (
          <div className="saved-readings__list" aria-busy={isFetching ? "true" : "false"}>
            {items.map((item) => {
              const fMeta = READING_FEATURE_META[item.feature] || READING_FEATURE_META.sim;
              return (
                <article
                  key={item.id}
                  className={`saved-reading-card${item.isPinned ? " is-pinned" : ""}`}
                >
                  <div className="saved-reading-card__body">
                    <div className="saved-reading-card__badges">
                      <span
                        className={`saved-reading-card__badge saved-reading-card__badge--${fMeta.badgeTone || item.feature}`}
                      >
                        {fMeta.symbol ? <span aria-hidden="true">{fMeta.symbol}</span> : null}
                        <span>{fMeta.shortLabel}</span>
                      </span>
                      {item.isPinned ? (
                        <span className="saved-reading-card__badge saved-reading-card__badge--pin">
                          ★ Yêu thích
                        </span>
                      ) : null}
                      <span className="saved-reading-card__time">
                        {formatReadingTimestamp(item.createdAt)}
                      </span>
                    </div>

                    <h3 className="saved-reading-card__title">{item.title}</h3>
                    <p className="saved-reading-card__sub">{summarizeSavedReadingInput(item)}</p>
                  </div>

                  <div className="saved-reading-card__actions">
                    <Link
                      to={buildReadingReplayUrl(item)}
                      className="saved-reading-card__btn saved-reading-card__btn--primary"
                    >
                      Xem lại kết quả
                    </Link>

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

        {meta.totalPages > 1 ? (
          <div className="saved-readings__pager">
            <span>
              Trang {meta.page} / {meta.totalPages} ({meta.total} bản lưu)
            </span>
            <div className="saved-readings__pager-btns">
              <button
                type="button"
                className="saved-reading-card__btn"
                disabled={meta.page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Trang trước
              </button>
              <button
                type="button"
                className="saved-reading-card__btn"
                disabled={meta.page >= meta.totalPages || isFetching}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                Trang sau →
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <RenameReadingModal
        open={Boolean(renamingReading)}
        reading={renamingReading}
        onClose={() => setRenamingReading(null)}
        onRenamed={(_updated, msg) =>
          setFeedback({ type: "success", message: msg || "Đã đổi tên bản lưu thành công." })
        }
      />

      <ConfirmDialog
        open={Boolean(deletingReading)}
        onClose={() => setDeletingReading(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        category="Xóa lịch sử tra cứu"
        title="Xóa bản lưu này khỏi tài khoản?"
        description={
          deletingReading
            ? `Bản lưu "${deletingReading.title}" sẽ bị xóa vĩnh viễn và không thể khôi phục.`
            : ""
        }
        confirmLabel="Xóa vĩnh viễn"
      />
    </div>
  );
}

export default SavedReadingsPanel;
