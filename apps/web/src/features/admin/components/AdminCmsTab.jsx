"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/common/ConfirmDialog.jsx";
import { FormAlert } from "@/components/forms/index.js";
import AdminCmsFormModal from "@/features/admin/components/AdminCmsFormModal.jsx";
import {
  CMS_CALENDAR_TYPES,
  CMS_PRAYER_CATEGORIES,
  formatAdminDateTime,
  formatNumberVi,
  getHolidayCategoryLabel,
  getPrayerCategoryLabel,
} from "@/features/admin/utils/adminFormatters.js";
import { useDebounce } from "@/hooks/useDebounce.js";
import {
  useCreateAdminCmsFigureMutation,
  useCreateAdminCmsHolidayMutation,
  useCreateAdminCmsPrayerMutation,
  useDeleteAdminCmsFigureMutation,
  useDeleteAdminCmsHolidayMutation,
  useDeleteAdminCmsPrayerMutation,
  useGetAdminCmsFiguresQuery,
  useGetAdminCmsHolidaysQuery,
  useGetAdminCmsPrayersQuery,
  useImportAdminCmsDefaultsMutation,
  useUpdateAdminCmsFigureMutation,
  useUpdateAdminCmsHolidayMutation,
  useUpdateAdminCmsPrayerMutation,
} from "@/store/api/adminApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

export const CMS_SUBTABS = [
  { id: "prayers", label: "Văn khấn", singular: "bài văn khấn" },
  { id: "figures", label: "Danh nhân", singular: "hồ sơ danh nhân" },
  { id: "holidays", label: "Ngày lễ / Sự kiện", singular: "ngày lễ / sự kiện" },
];

const PAGE_SIZE = 12;

export function AdminCmsTab({ initialSubTab = "prayers" }) {
  const [subTab, setSubTab] = useState(
    CMS_SUBTABS.some((t) => t.id === initialSubTab) ? initialSubTab : "prayers"
  );
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [prayerCategoryFilter, setPrayerCategoryFilter] = useState("all");
  const [figureMonthFilter, setFigureMonthFilter] = useState("all");
  const [holidayCalFilter, setHolidayCalFilter] = useState("all");
  const [holidayMonthFilter, setHolidayMonthFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState({ type: "success", message: "" });
  const [modalState, setModalState] = useState({ open: false, item: null, error: "" });
  const [pendingDelete, setPendingDelete] = useState(null);

  const debouncedSearch = useDebounce(searchInput, 260);

  const prayersQuery = useGetAdminCmsPrayersQuery(
    {
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch,
      status: statusFilter,
      category: prayerCategoryFilter,
    },
    { skip: subTab !== "prayers" }
  );

  const figuresQuery = useGetAdminCmsFiguresQuery(
    {
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch,
      status: statusFilter,
      birthMonth: figureMonthFilter,
    },
    { skip: subTab !== "figures" }
  );

  const holidaysQuery = useGetAdminCmsHolidaysQuery(
    {
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch,
      status: statusFilter,
      calendarType: holidayCalFilter,
      month: holidayMonthFilter,
    },
    { skip: subTab !== "holidays" }
  );

  const [createPrayer, { isLoading: isCreatingPrayer }] = useCreateAdminCmsPrayerMutation();
  const [updatePrayer, { isLoading: isUpdatingPrayer }] = useUpdateAdminCmsPrayerMutation();
  const [deletePrayer, { isLoading: isDeletingPrayer }] = useDeleteAdminCmsPrayerMutation();

  const [createFigure, { isLoading: isCreatingFigure }] = useCreateAdminCmsFigureMutation();
  const [updateFigure, { isLoading: isUpdatingFigure }] = useUpdateAdminCmsFigureMutation();
  const [deleteFigure, { isLoading: isDeletingFigure }] = useDeleteAdminCmsFigureMutation();

  const [createHoliday, { isLoading: isCreatingHoliday }] = useCreateAdminCmsHolidayMutation();
  const [updateHoliday, { isLoading: isUpdatingHoliday }] = useUpdateAdminCmsHolidayMutation();
  const [deleteHoliday, { isLoading: isDeletingHoliday }] = useDeleteAdminCmsHolidayMutation();

  const [importDefaults, { isLoading: isImporting }] = useImportAdminCmsDefaultsMutation();

  const activeQuery =
    subTab === "prayers" ? prayersQuery : subTab === "figures" ? figuresQuery : holidaysQuery;

  const isSaving =
    isCreatingPrayer ||
    isUpdatingPrayer ||
    isCreatingFigure ||
    isUpdatingFigure ||
    isCreatingHoliday ||
    isUpdatingHoliday;
  const isDeleting = isDeletingPrayer || isDeletingFigure || isDeletingHoliday;

  const items = activeQuery.data?.items || [];
  const meta = activeQuery.data?.meta || { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 };
  const activeTabInfo = CMS_SUBTABS.find((t) => t.id === subTab) || CMS_SUBTABS[0];

  const handleSwitchSubTab = (nextSubTab) => {
    setSubTab(nextSubTab);
    setPage(1);
    setSearchInput("");
    setStatusFilter("all");
    setFeedback({ type: "success", message: "" });
  };

  const openCreateModal = () => {
    setFeedback({ type: "success", message: "" });
    setModalState({ open: true, item: null, error: "" });
  };

  const openEditModal = (item) => {
    setFeedback({ type: "success", message: "" });
    setModalState({ open: true, item, error: "" });
  };

  const closeEditorModal = () => {
    if (isSaving) return;
    setModalState({ open: false, item: null, error: "" });
  };

  const handleSaveItem = async (payload) => {
    setModalState((prev) => ({ ...prev, error: "" }));
    const editingId = modalState.item?.id;

    try {
      let result;
      if (subTab === "prayers") {
        result = editingId
          ? await updatePrayer({ id: editingId, ...payload }).unwrap()
          : await createPrayer(payload).unwrap();
      } else if (subTab === "figures") {
        result = editingId
          ? await updateFigure({ id: editingId, ...payload }).unwrap()
          : await createFigure(payload).unwrap();
      } else {
        result = editingId
          ? await updateHoliday({ id: editingId, ...payload }).unwrap()
          : await createHoliday(payload).unwrap();
      }

      setModalState({ open: false, item: null, error: "" });
      setFeedback({
        type: "success",
        message: result?.message || "Đã lưu & làm mới trang công khai",
      });
    } catch (err) {
      setModalState((prev) => ({
        ...prev,
        error: resolveErrorMessage(err, "Không thể lưu nội dung CMS. Vui lòng kiểm tra lại dữ liệu."),
      }));
    }
  };

  const handleQuickToggleStatus = async (item) => {
    setFeedback({ type: "success", message: "" });
    const nextStatus = item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";

    try {
      let result;
      if (subTab === "prayers") {
        result = await updatePrayer({ id: item.id, status: nextStatus }).unwrap();
      } else if (subTab === "figures") {
        result = await updateFigure({ id: item.id, status: nextStatus }).unwrap();
      } else {
        result = await updateHoliday({ id: item.id, status: nextStatus }).unwrap();
      }

      setFeedback({
        type: "success",
        message:
          result?.message ||
          `Đã chuyển sang ${nextStatus === "PUBLISHED" ? "Đã xuất bản" : "Bản nháp"} & làm mới trang công khai`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err, "Không thể đổi trạng thái hiển thị."),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;

    try {
      let result;
      if (subTab === "prayers") {
        result = await deletePrayer(target.id).unwrap();
      } else if (subTab === "figures") {
        result = await deleteFigure(target.id).unwrap();
      } else {
        result = await deleteHoliday(target.id).unwrap();
      }

      setPendingDelete(null);
      setFeedback({
        type: "success",
        message: result?.message || "Đã xóa bản ghi & làm mới trang công khai",
      });
    } catch (err) {
      setPendingDelete(null);
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err, "Không thể xóa bản ghi CMS."),
      });
    }
  };

  const handleImportDefaults = async () => {
    setFeedback({ type: "success", message: "" });
    try {
      const result = await importDefaults({ types: [subTab] }).unwrap();
      setFeedback({
        type: "success",
        message:
          result?.message ||
          `Đồng bộ dữ liệu gốc hoàn tất: thêm mới ${result?.created ?? 0}, bỏ qua ${result?.skipped ?? 0}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err, "Không thể đồng bộ dữ liệu gốc CMS."),
      });
    }
  };

  const getItemDisplayName = (item) => item?.title || item?.name || item?.slug || "";

  return (
    <div className="admin-panel" data-admin-tab-panel="cms">
      <header className="admin-page-header">
        <div className="admin-page-header__copy">
          <h1 className="admin-page-header__title">Nội dung (CMS)</h1>
          <p className="admin-page-header__desc">
            Biên tập Văn khấn, Danh nhân và Ngày lễ — tự động đồng bộ trang công khai và ghi nhật ký.
          </p>
        </div>

        {/* 3 mục con dạng segmented control gọn thẳng hàng bên phải */}
        <div className="admin-cms-subtabs" role="tablist" aria-label="Loại nội dung CMS">
          {CMS_SUBTABS.map((tab) => {
            const isActive = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-cms-subtab={tab.id}
                className={`admin-cms-subtabs__btn${isActive ? " is-active" : ""}`}
                onClick={() => handleSwitchSubTab(tab.id)}
              >
                <span>{tab.label}</span>
                {isActive ? (
                  <span className="admin-cms-subtabs__count">{formatNumberVi(meta.total)}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </header>

      <FormAlert type={feedback.type} message={feedback.message} />

      {/* Toolbar 1 hàng 40px: Tìm kiếm + Lọc + Đồng bộ dữ liệu gốc + Thêm mới */}
      <div
        className="admin-toolbar admin-toolbar--cms"
        role="search"
        aria-label={`Tìm kiếm và lọc ${activeTabInfo.label}`}
      >
        <div className="admin-toolbar__search">
          <label htmlFor="admin-cms-search" className="sr-only">
            Tìm theo tiêu đề hoặc slug
          </label>
          <input
            id="admin-cms-search"
            type="search"
            className="admin-input"
            placeholder={
              subTab === "figures"
                ? "Tìm theo tên danh nhân hoặc slug..."
                : "Tìm theo tiêu đề hoặc slug..."
            }
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="admin-toolbar__controls">
          <select
            aria-label="Lọc theo trạng thái xuất bản"
            className="admin-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Mọi trạng thái</option>
            <option value="PUBLISHED">Đã xuất bản</option>
            <option value="DRAFT">Bản nháp</option>
          </select>

          {subTab === "prayers" ? (
            <select
              aria-label="Lọc theo chuyên mục văn khấn"
              className="admin-select"
              value={prayerCategoryFilter}
              onChange={(e) => {
                setPrayerCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Mọi chuyên mục</option>
              {CMS_PRAYER_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          ) : null}

          {subTab === "figures" ? (
            <select
              aria-label="Lọc theo tháng sinh"
              className="admin-select"
              value={figureMonthFilter}
              onChange={(e) => {
                setFigureMonthFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Mọi tháng sinh</option>
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={String(m)}>
                  Tháng {m}
                </option>
              ))}
            </select>
          ) : null}

          {subTab === "holidays" ? (
            <>
              <select
                aria-label="Lọc theo loại lịch"
                className="admin-select"
                value={holidayCalFilter}
                onChange={(e) => {
                  setHolidayCalFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Dương &amp; Âm lịch</option>
                {CMS_CALENDAR_TYPES.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc theo tháng diễn ra"
                className="admin-select"
                value={holidayMonthFilter}
                onChange={(e) => {
                  setHolidayMonthFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Mọi tháng</option>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    Tháng {m}
                  </option>
                ))}
              </select>
            </>
          ) : null}
        </div>

        <div className="admin-toolbar__actions">
          <button
            type="button"
            id="admin-cms-import-btn"
            className="btn admin-btn admin-btn--outline"
            onClick={handleImportDefaults}
            disabled={isImporting}
          >
            {isImporting ? "Đang đồng bộ..." : "Đồng bộ dữ liệu gốc"}
          </button>
          <button
            type="button"
            id="admin-cms-create-btn"
            className="btn admin-btn admin-btn--primary"
            onClick={openCreateModal}
          >
            + Thêm mới
          </button>
        </div>
      </div>

      {/* Danh sách dữ liệu */}
      {activeQuery.error ? (
        <div className="admin-surface">
          <FormAlert
            type="error"
            message={resolveErrorMessage(activeQuery.error, "Không thể tải danh sách nội dung CMS.")}
          />
          <div>
            <button
              type="button"
              className="btn admin-btn admin-btn--outline"
              onClick={activeQuery.refetch}
            >
              Thử lại
            </button>
          </div>
        </div>
      ) : activeQuery.isLoading && items.length === 0 ? (
        <div className="admin-surface admin-empty" aria-busy="true">
          Đang tải danh sách {activeTabInfo.label}...
        </div>
      ) : items.length === 0 ? (
        <div className="admin-surface admin-empty">
          <p>
            Chưa có bản ghi {activeTabInfo.label} nào trong cơ sở dữ liệu khớp bộ lọc hiện tại.
          </p>
          <p className="admin-cms-empty-hint">
            Bạn có thể bấm <strong>&ldquo;Đồng bộ dữ liệu gốc&rdquo;</strong> để nhập nhanh dữ liệu
            mặc định hoặc bấm <strong>&ldquo;+ Thêm mới&rdquo;</strong>.
          </p>
        </div>
      ) : (
        <>
          {/* Bảng Desktop (>= 992px) */}
          <div className="admin-table-wrap" aria-busy={activeQuery.isFetching ? "true" : "false"}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{subTab === "figures" ? "Danh nhân & Slug" : "Tiêu đề & Slug"}</th>
                  <th>
                    {subTab === "prayers"
                      ? "Chuyên mục"
                      : subTab === "figures"
                        ? "Niên biểu / Lĩnh vực"
                        : "Ngày & Phân loại"}
                  </th>
                  <th>Trạng thái</th>
                  <th>Cập nhật</th>
                  <th className="admin-table__actions-col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isPublished = item.status === "PUBLISHED";
                  return (
                    <tr key={item.id} data-cms-row-slug={item.slug}>
                      <td>
                        <div className="admin-cms-title-cell">
                          <strong>{getItemDisplayName(item)}</strong>
                          <code>/{item.slug}</code>
                        </div>
                      </td>

                      <td>
                        {subTab === "prayers" ? (
                          <div className="admin-cms-meta-cell">
                            <span className="admin-badge admin-badge--neutral">
                              {getPrayerCategoryLabel(item.category)}
                            </span>
                            <small>Thứ tự: {item.sortOrder}</small>
                          </div>
                        ) : subTab === "figures" ? (
                          <div className="admin-cms-meta-cell">
                            <span>
                              {[
                                item.birthDate || item.birthYear
                                  ? `Sinh ${[item.birthDate, item.birthYear].filter(Boolean).join("/")}`
                                  : "",
                                item.deathDate || item.deathYear
                                  ? `Mất ${[item.deathDate, item.deathYear].filter(Boolean).join("/")}`
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" • ") || "Chưa rõ niên đại"}
                            </span>
                            {item.field ? <small>{item.field}</small> : null}
                          </div>
                        ) : (
                          <div className="admin-cms-meta-cell">
                            <span className="admin-badge admin-badge--info">
                              {item.calendarType === "LUNAR" ? "ÂL" : "DL"}{" "}
                              {String(item.day).padStart(2, "0")}/
                              {String(item.month).padStart(2, "0")}
                            </span>
                            <small>
                              {getHolidayCategoryLabel(item.category)}
                              {item.isPublicHoliday ? " • Nghỉ lễ" : ""}
                            </small>
                          </div>
                        )}
                      </td>

                      <td>
                        <span
                          className={`admin-badge ${
                            isPublished ? "admin-badge--good" : "admin-badge--warn"
                          }`}
                        >
                          {isPublished ? "Đã xuất bản" : "Bản nháp"}
                        </span>
                      </td>

                      <td>{formatAdminDateTime(item.updatedAt)}</td>

                      <td className="admin-table__actions-col">
                        <div className="admin-cms-row-actions">
                          <button
                            type="button"
                            className="btn admin-btn admin-btn--sm admin-btn--outline"
                            data-cms-action="edit"
                            onClick={() => openEditModal(item)}
                            disabled={isSaving || isDeleting}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className={`btn admin-btn admin-btn--sm ${
                              isPublished ? "admin-btn--outline" : "admin-btn--success"
                            }`}
                            data-cms-action="toggle-status"
                            onClick={() => handleQuickToggleStatus(item)}
                            disabled={isSaving || isDeleting}
                          >
                            {isPublished ? "Chuyển nháp" : "Xuất bản"}
                          </button>
                          <button
                            type="button"
                            className="btn admin-btn admin-btn--sm admin-btn--danger"
                            data-cms-action="delete"
                            onClick={() => setPendingDelete(item)}
                            disabled={isSaving || isDeleting}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Thẻ Mobile / Tablet (< 992px) */}
          <div className="admin-cms-cards">
            {items.map((item) => {
              const isPublished = item.status === "PUBLISHED";
              return (
                <article
                  key={item.id}
                  className="admin-cms-card"
                  data-cms-card-slug={item.slug}
                >
                  <div className="admin-cms-card__top">
                    <div className="admin-cms-title-cell">
                      <strong>{getItemDisplayName(item)}</strong>
                      <code>/{item.slug}</code>
                    </div>
                    <span
                      className={`admin-badge ${
                        isPublished ? "admin-badge--good" : "admin-badge--warn"
                      }`}
                    >
                      {isPublished ? "Đã xuất bản" : "Bản nháp"}
                    </span>
                  </div>

                  <div className="admin-cms-card__meta">
                    {subTab === "prayers" ? (
                      <>
                        <span className="admin-badge admin-badge--neutral">
                          {getPrayerCategoryLabel(item.category)}
                        </span>
                        <span className="admin-kpi-card__chip">Thứ tự: {item.sortOrder}</span>
                      </>
                    ) : subTab === "figures" ? (
                      <>
                        {item.birthMonth ? (
                          <span className="admin-badge admin-badge--info">
                            Tháng {item.birthMonth}
                          </span>
                        ) : null}
                        {item.field ? (
                          <span className="admin-kpi-card__chip">{item.field}</span>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span className="admin-badge admin-badge--info">
                          {item.calendarType === "LUNAR" ? "Âm lịch" : "Dương lịch"}{" "}
                          {String(item.day).padStart(2, "0")}/{String(item.month).padStart(2, "0")}
                        </span>
                        <span className="admin-badge admin-badge--neutral">
                          {getHolidayCategoryLabel(item.category)}
                        </span>
                        {item.isPublicHoliday ? (
                          <span className="admin-badge admin-badge--good">Nghỉ lễ</span>
                        ) : null}
                      </>
                    )}
                  </div>

                  <div className="admin-cms-card__foot">
                    <span className="admin-user-card__date">
                      Cập nhật: {formatAdminDateTime(item.updatedAt)}
                    </span>
                    <div className="admin-cms-card__actions">
                      <button
                        type="button"
                        className="btn admin-btn admin-btn--sm admin-btn--outline"
                        data-cms-action="edit"
                        onClick={() => openEditModal(item)}
                        disabled={isSaving || isDeleting}
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        className={`btn admin-btn admin-btn--sm ${
                          isPublished ? "admin-btn--outline" : "admin-btn--success"
                        }`}
                        data-cms-action="toggle-status"
                        onClick={() => handleQuickToggleStatus(item)}
                        disabled={isSaving || isDeleting}
                      >
                        {isPublished ? "Nháp" : "Xuất bản"}
                      </button>
                      <button
                        type="button"
                        className="btn admin-btn admin-btn--sm admin-btn--danger"
                        data-cms-action="delete"
                        onClick={() => setPendingDelete(item)}
                        disabled={isSaving || isDeleting}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {meta.totalPages > 1 ? (
            <nav className="admin-pagination" aria-label={`Phân trang ${activeTabInfo.label}`}>
              <button
                type="button"
                className="btn admin-btn admin-btn--outline admin-btn--sm"
                disabled={page <= 1 || activeQuery.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Trang trước
              </button>
              <span className="admin-pagination__info">
                Trang <strong>{meta.page}</strong> / {meta.totalPages} ({formatNumberVi(meta.total)}{" "}
                mục)
              </span>
              <button
                type="button"
                className="btn admin-btn admin-btn--outline admin-btn--sm"
                disabled={page >= meta.totalPages || activeQuery.isFetching}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                Trang sau →
              </button>
            </nav>
          ) : null}
        </>
      )}

      {/* Slide-over Drawer Thêm / Sửa nội dung CMS */}
      <AdminCmsFormModal
        key={subTab}
        open={modalState.open}
        contentType={subTab}
        item={modalState.item}
        isSaving={isSaving}
        errorMessage={modalState.error}
        onClose={closeEditorModal}
        onSubmit={handleSaveItem}
      />

      {/* Hộp thoại xác nhận Xóa */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => {
          if (!isDeleting) setPendingDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        category="Xóa nội dung CMS"
        title={`Xóa ${activeTabInfo.singular} "${getItemDisplayName(pendingDelete)}"?`}
        description="Bản ghi sẽ bị xóa khỏi PostgreSQL, lưu vết vào Nhật ký Quản trị và làm mới lại cache trang công khai (nếu trùng slug gốc trong bộ dữ liệu tĩnh, trang sẽ tự động quay về dữ liệu tĩnh gốc)."
        confirmLabel="Xác nhận xóa"
        cancelLabel="Hủy bỏ"
        tone="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}

export default AdminCmsTab;
