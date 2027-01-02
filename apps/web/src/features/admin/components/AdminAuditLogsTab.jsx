"use client";

import { useState } from "react";
import { FormAlert } from "@/components/forms/index.js";
import {
  useExportAdminAuditLogsCsvMutation,
  useGetAdminAuditLogsQuery,
} from "@/store/api/adminApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import {
  extractCsvFilename,
  formatAdminDateTime,
  formatAuditMetadataSummary,
  formatNumberVi,
  getAuditActionMeta,
  triggerCsvDownload,
} from "@/features/admin/utils/adminFormatters.js";

const DEFAULT_FILTER_ACTIONS = [
  "USER_SUSPENDED",
  "USER_ACTIVATED",
  "SETTINGS_UPDATED",
  "USER_PROMOTED_ADMIN",
  "CMS_CREATED",
  "CMS_UPDATED",
  "CMS_DELETED",
  "CMS_IMPORTED",
  "AUDIT_EXPORTED",
];

const PAGE_SIZE = 15;

export function AdminAuditLogsTab() {
  const [actionFilter, setActionFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [exportFeedback, setExportFeedback] = useState({ type: "success", message: "" });

  const { data, isLoading, isFetching, error, refetch } = useGetAdminAuditLogsQuery({
    page,
    limit: PAGE_SIZE,
    action: actionFilter,
  });
  const [exportCsv, { isLoading: isExporting }] = useExportAdminAuditLogsCsvMutation();

  const items = data?.items || [];
  const meta = data?.meta || {
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    availableActions: [],
  };

  const actionOptions = Array.from(
    new Set([...DEFAULT_FILTER_ACTIONS, ...(meta.availableActions || [])])
  );

  const handleSelectAction = (nextAction) => {
    setActionFilter(nextAction);
    setPage(1);
  };

  const handleExportCsv = async () => {
    setExportFeedback({ type: "success", message: "" });

    if (fromDate && toDate && fromDate > toDate) {
      setExportFeedback({
        type: "error",
        message: "Ngày bắt đầu không được lớn hơn ngày kết thúc.",
      });
      return;
    }

    try {
      const result = await exportCsv({
        action: actionFilter,
        from: fromDate,
        to: toDate,
      }).unwrap();

      const filename = extractCsvFilename(result?.disposition, "audit-logs.csv");
      triggerCsvDownload({
        csvText: result?.csvText || "",
        filename,
      });

      const truncatedNote = result?.truncated ? " (đạt giới hạn tối đa 2.000 dòng)" : "";
      setExportFeedback({
        type: "success",
        message: `Đã tải xuống tệp ${filename} (${formatNumberVi(result?.rowCount)} dòng)${truncatedNote}.`,
      });
    } catch (err) {
      setExportFeedback({
        type: "error",
        message: resolveErrorMessage(err, "Không thể xuất tệp CSV nhật ký quản trị."),
      });
    }
  };

  return (
    <div className="admin-panel" data-admin-tab-panel="audit">
      <header className="admin-page-header">
        <div className="admin-page-header__copy">
          <h1 className="admin-page-header__title">Nhật ký Quản trị</h1>
          <p className="admin-page-header__desc">
            Lịch sử bất biến mọi thao tác khóa/mở tài khoản, biên tập CMS và cấu hình hệ thống.
          </p>
        </div>

        <div className="admin-page-header__actions">
          <span className="admin-badge admin-badge--info">
            Tổng: {formatNumberVi(meta.total)} bản ghi
          </span>
        </div>
      </header>

      {/* Toolbar 1 hàng 40px: Lọc hành động + Chọn khoảng ngày CSV + Xuất CSV + Làm mới */}
      <div
        className="admin-toolbar admin-toolbar--audit admin-audit-export-bar"
        role="region"
        aria-label="Lọc nhật ký và xuất báo cáo CSV"
      >
        <div className="admin-toolbar__controls admin-toolbar__controls--audit">
          <select
            aria-label="Lọc nhật ký theo hành động"
            className="admin-select admin-toolbar__action-select"
            value={actionFilter}
            onChange={(e) => handleSelectAction(e.target.value)}
          >
            <option value="all">Tất cả hành động ({formatNumberVi(meta.total)})</option>
            {actionOptions.map((act) => {
              const info = getAuditActionMeta(act);
              return (
                <option key={act} value={act}>
                  {info.label}
                </option>
              );
            })}
          </select>

          <label className="admin-date-field">
            <span className="admin-date-field__prefix">Từ</span>
            <input
              type="date"
              className="admin-input"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="Từ ngày xuất CSV"
            />
          </label>

          <label className="admin-date-field">
            <span className="admin-date-field__prefix">Đến</span>
            <input
              type="date"
              className="admin-input"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="Đến ngày xuất CSV"
            />
          </label>

          {fromDate || toDate ? (
            <button
              type="button"
              className="btn admin-btn admin-btn--outline"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
            >
              Xóa ngày
            </button>
          ) : null}
        </div>

        <div className="admin-toolbar__actions">
          <button
            type="button"
            className="btn admin-btn admin-btn--primary"
            data-testid="admin-audit-export-btn"
            onClick={handleExportCsv}
            disabled={isExporting}
          >
            {isExporting ? "Đang xuất CSV..." : "Xuất CSV"}
          </button>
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

      <p className="admin-audit-export-bar__hint">
        Xuất tối đa 2.000 dòng theo bộ lọc hiện tại • Mã hóa UTF-8 BOM mở chuẩn trên Excel.
      </p>

      {exportFeedback.message ? (
        <FormAlert type={exportFeedback.type} message={exportFeedback.message} />
      ) : null}

      {error ? (
        <div className="admin-surface">
          <FormAlert
            type="error"
            message={resolveErrorMessage(error, "Không thể tải nhật ký thao tác quản trị.")}
          />
          <div>
            <button type="button" className="btn admin-btn admin-btn--outline" onClick={refetch}>
              Thử lại
            </button>
          </div>
        </div>
      ) : isLoading && items.length === 0 ? (
        <div className="admin-surface admin-empty" aria-busy="true">
          Đang tải nhật ký quản trị...
        </div>
      ) : items.length === 0 ? (
        <div className="admin-surface admin-empty">
          Chưa có bản ghi nhật ký nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <>
          <div className="admin-audit-feed" aria-busy={isFetching ? "true" : "false"}>
            <div className="admin-audit-list">
              {items.map((log) => {
                const actionMeta = getAuditActionMeta(log.action);
                const badgeCls =
                  actionMeta.tone === "bad"
                    ? "admin-badge--bad"
                    : actionMeta.tone === "good"
                      ? "admin-badge--good"
                      : actionMeta.tone === "warn"
                        ? "admin-badge--warn"
                        : actionMeta.tone === "info"
                          ? "admin-badge--info"
                          : "admin-badge--neutral";

                return (
                  <article key={log.id} className="admin-audit-item">
                    <div className="admin-audit-item__top">
                      <div className="admin-audit-item__left">
                        <span className={`admin-badge ${badgeCls}`}>{actionMeta.label}</span>
                        <code className="admin-audit-item__code">{log.action}</code>
                      </div>
                      <time className="admin-audit-item__time" dateTime={log.createdAt}>
                        {formatAdminDateTime(log.createdAt)}
                      </time>
                    </div>

                    <p className="admin-audit-item__detail">{formatAuditMetadataSummary(log)}</p>

                    <div className="admin-audit-item__meta">
                      <span>
                        Người thực hiện:{" "}
                        <strong>
                          {log.admin?.fullName || log.admin?.email || "Hệ thống / CLI"}
                        </strong>
                        {log.admin?.email ? ` (${log.admin.email})` : ""}
                      </span>
                      <span>
                        Đối tượng: <code>{log.targetType}</code>
                        {log.targetId ? ` #${String(log.targetId).slice(0, 12)}` : ""}
                      </span>
                      {log.ip ? <span>IP: {log.ip}</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {meta.totalPages > 1 ? (
            <nav className="admin-pagination" aria-label="Phân trang nhật ký quản trị">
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
    </div>
  );
}

export default AdminAuditLogsTab;
