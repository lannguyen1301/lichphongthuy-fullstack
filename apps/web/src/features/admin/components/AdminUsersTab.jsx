"use client";

import { useState } from "react";
import { BentoModal } from "@/components/bento/index.js";
import UserAvatar from "@/components/common/UserAvatar.jsx";
import { FormAlert } from "@/components/forms/index.js";
import { useAuth, computeUserInitials } from "@/hooks/useAuth.jsx";
import { useDebounce } from "@/hooks/useDebounce.js";
import {
  useGetAdminUsersQuery,
  useUpdateAdminUserStatusMutation,
} from "@/store/api/adminApi.js";
import { isAdminRole } from "@/utils/adminRole.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import { formatAdminDateTime, formatNumberVi } from "@/features/admin/utils/adminFormatters.js";

const PAGE_SIZE = 10;

export function AdminUsersTab() {
  const { user: currentAdmin } = useAuth();

  const [searchInput, setSearchInput] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState({ type: "success", message: "" });
  const [pendingAction, setPendingAction] = useState(null);
  const [suspendReason, setSuspendReason] = useState("");

  const debouncedSearch = useDebounce(searchInput, 260);

  const { data, isLoading, isFetching, error, refetch } = useGetAdminUsersQuery({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch,
    role: roleFilter,
    status: statusFilter,
  });

  const [updateUserStatus, { isLoading: isMutating }] = useUpdateAdminUserStatusMutation();

  const items = data?.items || [];
  const meta = data?.meta || { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 };

  const openConfirmModal = (targetUser, nextStatus) => {
    setFeedback({ type: "success", message: "" });
    setSuspendReason("");
    setPendingAction({ user: targetUser, nextStatus });
  };

  const closeConfirmModal = () => {
    if (isMutating) return;
    setPendingAction(null);
    setSuspendReason("");
  };

  const handleConfirmStatusChange = async () => {
    if (!pendingAction) return;
    const { user: targetUser, nextStatus } = pendingAction;

    try {
      const result = await updateUserStatus({
        userId: targetUser.id,
        status: nextStatus,
        reason: nextStatus === "SUSPENDED" ? suspendReason.trim() : undefined,
      }).unwrap();

      setPendingAction(null);
      setSuspendReason("");
      setFeedback({
        type: "success",
        message:
          result?.message ||
          (nextStatus === "SUSPENDED"
            ? `Đã khóa tài khoản ${targetUser.email}.`
            : `Đã mở khóa tài khoản ${targetUser.email}.`),
      });
    } catch (err) {
      setPendingAction(null);
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err, "Không thể cập nhật trạng thái tài khoản."),
      });
    }
  };

  const handleSearchChange = (event) => {
    setSearchInput(event.target.value);
    setPage(1);
  };

  const handleRoleChange = (event) => {
    setRoleFilter(event.target.value);
    setPage(1);
  };

  const handleStatusChange = (event) => {
    setStatusFilter(event.target.value);
    setPage(1);
  };

  const isSuspending = pendingAction?.nextStatus === "SUSPENDED";

  return (
    <div className="admin-panel" data-admin-tab-panel="users">
      <header className="admin-page-header">
        <div className="admin-page-header__copy">
          <h1 className="admin-page-header__title">Người dùng</h1>
          <p className="admin-page-header__desc">
            Tìm kiếm theo email hoặc họ tên, lọc vai trò và quản lý trạng thái khóa/mở tài khoản.
          </p>
        </div>

        <div className="admin-page-header__actions">
          <span className="admin-badge admin-badge--info">
            Tổng: {formatNumberVi(meta.total)} tài khoản
          </span>
        </div>
      </header>

      <FormAlert type={feedback.type} message={feedback.message} />

      {/* Toolbar 1 hàng 40px chuẩn Control Center */}
      <div className="admin-toolbar" role="search" aria-label="Tìm kiếm và lọc người dùng">
        <div className="admin-toolbar__search">
          <label htmlFor="admin-users-search" className="sr-only">
            Tìm theo email hoặc họ tên
          </label>
          <input
            id="admin-users-search"
            type="search"
            className="admin-input"
            placeholder="Tìm theo email hoặc họ tên..."
            value={searchInput}
            onChange={handleSearchChange}
          />
        </div>

        <div className="admin-toolbar__controls">
          <select
            aria-label="Lọc theo vai trò"
            className="admin-select"
            value={roleFilter}
            onChange={handleRoleChange}
          >
            <option value="all">Mọi vai trò</option>
            <option value="user">Người dùng (USER)</option>
            <option value="admin">Quản trị viên (ADMIN)</option>
          </select>

          <select
            aria-label="Lọc theo trạng thái"
            className="admin-select"
            value={statusFilter}
            onChange={handleStatusChange}
          >
            <option value="all">Mọi trạng thái</option>
            <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
            <option value="SUSPENDED">Đang bị khóa (SUSPENDED)</option>
          </select>
        </div>

        <div className="admin-toolbar__actions">
          <button
            type="button"
            className="btn admin-btn admin-btn--outline"
            onClick={refetch}
            disabled={isFetching}
          >
            {isFetching ? "Đang tải..." : "Làm mới"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="admin-surface">
          <FormAlert
            type="error"
            message={resolveErrorMessage(error, "Không thể tải danh sách người dùng.")}
          />
          <div>
            <button type="button" className="btn admin-btn admin-btn--outline" onClick={refetch}>
              Thử lại
            </button>
          </div>
        </div>
      ) : isLoading && items.length === 0 ? (
        <div className="admin-surface admin-empty" aria-busy="true">
          Đang tải danh sách người dùng...
        </div>
      ) : items.length === 0 ? (
        <div className="admin-surface admin-empty">
          Không tìm thấy tài khoản nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <>
          {/* Bảng Desktop (>= 992px) */}
          <div className="admin-table-wrap" aria-busy={isFetching ? "true" : "false"}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Dữ liệu</th>
                  <th>Ngày tạo</th>
                  <th className="admin-table__actions-col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isSelf = currentAdmin?.id && item.id === currentAdmin.id;
                  const isSuspended = item.status === "SUSPENDED";
                  const isAdmin = isAdminRole(item.role);

                  return (
                    <tr key={item.id} className={isSuspended ? "is-suspended" : ""}>
                      <td>
                        <div className="admin-user-cell">
                          <UserAvatar
                            user={item}
                            initials={computeUserInitials(item)}
                            className="admin-user-cell__avatar"
                          />
                          <div className="admin-user-cell__copy">
                            <strong>
                              {item.fullName}
                              {isSelf ? (
                                <span className="admin-badge admin-badge--info">Bạn</span>
                              ) : null}
                            </strong>
                            <span>{item.email}</span>
                            {isSuspended && item.suspendedReason ? (
                              <small className="admin-user-cell__reason">
                                Lý do khóa: {item.suspendedReason}
                              </small>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`admin-badge ${
                            isAdmin ? "admin-badge--warn" : "admin-badge--neutral"
                          }`}
                        >
                          {isAdmin ? "ADMIN" : "USER"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-badge ${
                            isSuspended ? "admin-badge--bad" : "admin-badge--good"
                          }`}
                        >
                          {isSuspended ? "Đang khóa" : "Hoạt động"}
                        </span>
                      </td>
                      <td>
                        <span className="admin-user-metrics">
                          {formatNumberVi(item.savedReadingsCount)} lưu •{" "}
                          {formatNumberVi(item.aiSessionsCount)} AI
                        </span>
                      </td>
                      <td>{formatAdminDateTime(item.createdAt)}</td>
                      <td className="admin-table__actions-col">
                        {isSuspended ? (
                          <button
                            type="button"
                            className="btn admin-btn admin-btn--sm admin-btn--success"
                            onClick={() => openConfirmModal(item, "ACTIVE")}
                            disabled={isMutating}
                          >
                            Mở khóa
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn admin-btn admin-btn--sm admin-btn--danger"
                            onClick={() => openConfirmModal(item, "SUSPENDED")}
                            disabled={isSelf || isMutating}
                            title={
                              isSelf
                                ? "Không thể tự khóa tài khoản quản trị của chính mình"
                                : "Tạm khóa tài khoản này"
                            }
                          >
                            {isSelf ? "Tài khoản bạn" : "Khóa"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Thẻ Mobile/Tablet (< 992px) */}
          <div className="admin-user-cards">
            {items.map((item) => {
              const isSelf = currentAdmin?.id && item.id === currentAdmin.id;
              const isSuspended = item.status === "SUSPENDED";
              const isAdmin = isAdminRole(item.role);

              return (
                <article
                  key={item.id}
                  className={`admin-user-card${isSuspended ? " is-suspended" : ""}`}
                >
                  <div className="admin-user-card__head">
                    <div className="admin-user-cell">
                      <UserAvatar
                        user={item}
                        initials={computeUserInitials(item)}
                        className="admin-user-cell__avatar"
                      />
                      <div className="admin-user-cell__copy">
                        <strong>
                          {item.fullName}
                          {isSelf ? (
                            <span className="admin-badge admin-badge--info">Bạn</span>
                          ) : null}
                        </strong>
                        <span>{item.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className="admin-user-card__badges">
                    <span
                      className={`admin-badge ${
                        isAdmin ? "admin-badge--warn" : "admin-badge--neutral"
                      }`}
                    >
                      {isAdmin ? "ADMIN" : "USER"}
                    </span>
                    <span
                      className={`admin-badge ${
                        isSuspended ? "admin-badge--bad" : "admin-badge--good"
                      }`}
                    >
                      {isSuspended ? "Đang khóa" : "Hoạt động"}
                    </span>
                    <span className="admin-kpi-card__chip">
                      {formatNumberVi(item.savedReadingsCount)} lưu •{" "}
                      {formatNumberVi(item.aiSessionsCount)} AI
                    </span>
                  </div>

                  {isSuspended && item.suspendedReason ? (
                    <p className="admin-user-cell__reason">
                      Lý do khóa: {item.suspendedReason}
                    </p>
                  ) : null}

                  <div className="admin-user-card__foot">
                    <span className="admin-user-card__date">
                      Tạo: {formatAdminDateTime(item.createdAt)}
                    </span>
                    {isSuspended ? (
                      <button
                        type="button"
                        className="btn admin-btn admin-btn--sm admin-btn--success"
                        onClick={() => openConfirmModal(item, "ACTIVE")}
                        disabled={isMutating}
                      >
                        Mở khóa
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn admin-btn admin-btn--sm admin-btn--danger"
                        onClick={() => openConfirmModal(item, "SUSPENDED")}
                        disabled={isSelf || isMutating}
                      >
                        {isSelf ? "Tài khoản bạn" : "Khóa tài khoản"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {meta.totalPages > 1 ? (
            <nav className="admin-pagination" aria-label="Phân trang danh sách người dùng">
              <button
                type="button"
                className="btn admin-btn admin-btn--outline admin-btn--sm"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Trang trước
              </button>
              <span className="admin-pagination__info">
                Trang <strong>{meta.page}</strong> / {meta.totalPages}
              </span>
              <button
                type="button"
                className="btn admin-btn admin-btn--outline admin-btn--sm"
                disabled={page >= meta.totalPages || isFetching}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                Trang sau →
              </button>
            </nav>
          ) : null}
        </>
      )}

      {/* Hộp thoại xác nhận Khóa / Mở khóa */}
      <BentoModal
        open={Boolean(pendingAction)}
        onClose={closeConfirmModal}
        category={isSuspending ? "Tạm khóa tài khoản" : "Mở khóa tài khoản"}
        title={
          isSuspending
            ? `Khóa tài khoản ${pendingAction?.user?.fullName || ""}?`
            : `Mở khóa tài khoản ${pendingAction?.user?.fullName || ""}?`
        }
        maxWidth="48rem"
        closeOnBackdrop={!isMutating}
        closeOnEsc={!isMutating}
        footer={
          <div className="bento-confirm__actions">
            <button
              type="button"
              className="btn admin-btn admin-btn--outline"
              onClick={closeConfirmModal}
              disabled={isMutating}
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              className={`btn admin-btn ${
                isSuspending ? "admin-btn--danger-solid" : "admin-btn--primary"
              }`}
              onClick={handleConfirmStatusChange}
              disabled={isMutating}
            >
              {isMutating
                ? "Đang xử lý..."
                : isSuspending
                  ? "Xác nhận khóa"
                  : "Xác nhận mở khóa"}
            </button>
          </div>
        }
      >
        <div className="admin-modal-body">
          <p className="admin-modal-body__desc">
            {isSuspending ? (
              <>
                Tài khoản <strong>{pendingAction?.user?.email}</strong> sẽ bị đăng xuất khỏi mọi
                thiết bị, không thể đăng nhập lại và mọi yêu cầu cá nhân sẽ bị từ chối (HTTP 403).
              </>
            ) : (
              <>
                Tài khoản <strong>{pendingAction?.user?.email}</strong> sẽ được khôi phục trạng thái
                hoạt động bình thường và có thể đăng nhập lại ngay.
              </>
            )}
          </p>

          {isSuspending ? (
            <div className="admin-field">
              <label htmlFor="admin-suspend-reason" className="admin-field__label">
                Lý do tạm khóa (tùy chọn — lưu vào nhật ký quản trị)
              </label>
              <textarea
                id="admin-suspend-reason"
                className="admin-textarea"
                rows={3}
                maxLength={300}
                placeholder="Ví dụ: Vi phạm điều khoản sử dụng hoặc yêu cầu hỗ trợ tạm khóa..."
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                disabled={isMutating}
              />
            </div>
          ) : null}
        </div>
      </BentoModal>
    </div>
  );
}

export default AdminUsersTab;
