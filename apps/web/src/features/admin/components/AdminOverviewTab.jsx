"use client";

import { FormAlert } from "@/components/forms/index.js";
import AdminAnalyticsSection from "@/features/admin/components/AdminAnalyticsSection.jsx";
import { useGetAdminOverviewQuery } from "@/store/api/adminApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import {
  FEATURE_LABELS,
  formatAdminUptime,
  formatNumberVi,
} from "@/features/admin/utils/adminFormatters.js";

function StatusBadge({ status, label }) {
  const toneClass =
    status === "good"
      ? "admin-badge--good"
      : status === "warn"
        ? "admin-badge--warn"
        : status === "bad"
          ? "admin-badge--bad"
          : "admin-badge--info";
  return <span className={`admin-badge ${toneClass}`}>{label}</span>;
}

export function AdminOverviewTab({ onNavigateTab = null } = {}) {
  const { data, isLoading, isFetching, error, refetch } = useGetAdminOverviewQuery();

  if (isLoading && !data) {
    return (
      <div className="admin-panel" aria-busy="true">
        <div className="admin-kpi-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="admin-kpi-card admin-kpi-card--skeleton">
              <span className="admin-skeleton admin-skeleton--sm" />
              <span className="admin-skeleton admin-skeleton--lg" />
              <span className="admin-skeleton admin-skeleton--md" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-panel">
        <FormAlert
          type="error"
          message={resolveErrorMessage(error, "Không thể tải dữ liệu tổng quan vận hành.")}
        />
        <button type="button" className="btn admin-btn admin-btn--outline" onClick={refetch}>
          Thử tải lại
        </button>
      </div>
    );
  }

  const users = data?.users || {
    total: 0,
    active: 0,
    suspended: 0,
    admins: 0,
    newLast7Days: 0,
    newLast30Days: 0,
  };
  const readings = data?.readings || { total: 0, byFeature: {} };
  const ai = data?.ai || {
    enabled: true,
    activeProvider: "gemini",
    activeModel: "",
    totalSessions: 0,
    totalCalls: 0,
    totalErrors: 0,
    errorRate: 0,
    cacheEntries: 0,
    cacheTotalHits: 0,
    providers: [],
  };
  const system = data?.system || {
    status: "up",
    uptimeSeconds: 0,
    database: { status: "up" },
    redis: { status: "disabled", driver: "memory" },
    ai: { enabled: true, status: "ready", provider: "gemini" },
  };

  const readingBreakdownEntries = Object.entries(readings.byFeature || {}).sort(
    (a, b) => b[1] - a[1]
  );

  const dbStatusTone = system.database?.status === "up" ? "good" : "bad";
  const dbStatusLabel =
    system.database?.status === "up" ? "PostgreSQL kết nối tốt" : "Mất kết nối DB";

  const aiHealthTone = !system.ai?.enabled
    ? "warn"
    : system.ai?.status === "ready"
      ? "good"
      : "bad";
  const aiHealthLabel = !system.ai?.enabled
    ? "Đang tạm bảo trì"
    : system.ai?.status === "ready"
      ? "Sẵn sàng phục vụ"
      : "Chưa cấu hình khóa API";

  const redisTone =
    system.redis?.status === "up"
      ? "good"
      : system.redis?.driver === "memory"
        ? "info"
        : "warn";
  const redisLabel =
    system.redis?.status === "up"
      ? "Redis hoạt động"
      : system.redis?.driver === "memory"
        ? "Bộ nhớ đệm nội bộ"
        : "Dự phòng Memory";

  return (
    <div className="admin-panel" data-admin-tab-panel="overview">
      <div className="admin-panel__bar">
        <div>
          <h2 className="admin-panel__title">Tổng quan vận hành hệ thống</h2>
          <p className="admin-panel__sub">
            Dữ liệu thời gian thực từ PostgreSQL, bộ đếm Trợ lý AI và trạng thái hạ tầng.
          </p>
        </div>
        <button
          type="button"
          className="btn admin-btn admin-btn--outline"
          onClick={refetch}
          disabled={isFetching}
        >
          {isFetching ? "Đang cập nhật..." : "Làm mới KPI"}
        </button>
      </div>

      {/* 4 thẻ KPI chính */}
      <div className="admin-kpi-grid">
        <article className="admin-kpi-card">
          <span className="admin-kpi-card__label">Tổng người dùng</span>
          <strong className="admin-kpi-card__value">{formatNumberVi(users.total)}</strong>
          <div className="admin-kpi-card__meta">
            <span className="admin-badge admin-badge--good">
              +{formatNumberVi(users.newLast7Days)} trong 7 ngày
            </span>
            <span className="admin-kpi-card__hint">
              +{formatNumberVi(users.newLast30Days)} trong 30 ngày
            </span>
          </div>
        </article>

        <article className="admin-kpi-card">
          <span className="admin-kpi-card__label">Trạng thái tài khoản</span>
          <strong className="admin-kpi-card__value">{formatNumberVi(users.active)}</strong>
          <div className="admin-kpi-card__meta">
            <span
              className={`admin-badge ${
                users.suspended > 0 ? "admin-badge--bad" : "admin-badge--good"
              }`}
            >
              {formatNumberVi(users.suspended)} đang bị khóa
            </span>
            <span className="admin-kpi-card__hint">
              {formatNumberVi(users.admins)} quản trị viên
            </span>
          </div>
        </article>

        <article className="admin-kpi-card">
          <span className="admin-kpi-card__label">Luận giải đã lưu (SavedReading)</span>
          <strong className="admin-kpi-card__value">{formatNumberVi(readings.total)}</strong>
          <div className="admin-kpi-card__meta">
            {readingBreakdownEntries.length > 0 ? (
              readingBreakdownEntries.slice(0, 3).map(([featureKey, count]) => (
                <span key={featureKey} className="admin-kpi-card__chip">
                  {FEATURE_LABELS[featureKey] || featureKey}: {formatNumberVi(count)}
                </span>
              ))
            ) : (
              <span className="admin-kpi-card__hint">Chưa có bản lưu nào</span>
            )}
          </div>
        </article>

        <article className="admin-kpi-card">
          <span className="admin-kpi-card__label">Lượt gọi Trợ lý AI</span>
          <strong className="admin-kpi-card__value">{formatNumberVi(ai.totalCalls)}</strong>
          <div className="admin-kpi-card__meta">
            <span
              className={`admin-badge ${
                ai.errorRate >= 10
                  ? "admin-badge--bad"
                  : ai.errorRate > 0
                    ? "admin-badge--warn"
                    : "admin-badge--good"
              }`}
            >
              Tỷ lệ lỗi: {ai.errorRate}% ({formatNumberVi(ai.totalErrors)})
            </span>
            <span className="admin-kpi-card__hint">
              {formatNumberVi(ai.cacheTotalHits)} lượt trúng cache
            </span>
          </div>
        </article>
      </div>

      {/* Hàng 2: Phân tích tăng trưởng SVG thuần (7/30/90 ngày), Tiến độ CMS & Hoạt động Quản trị */}
      <AdminAnalyticsSection onNavigateTab={onNavigateTab} />

      {/* Hàng 3: Thống kê theo Provider Gemini / OpenRouter + Trạng thái kết nối DB/AI */}
      <div className="admin-overview-split">
        <section className="admin-surface" aria-labelledby="admin-ai-providers-title">
          <header className="admin-surface__head">
            <div>
              <h3 id="admin-ai-providers-title" className="admin-surface__title">
                Hiệu năng AI theo Provider (Gemini &amp; OpenRouter)
              </h3>
              <p className="admin-surface__sub">
                Provider đang kích hoạt: <strong>{ai.activeProvider}</strong>
                {ai.activeModel ? ` (${ai.activeModel})` : ""} • Tổng{" "}
                {formatNumberVi(ai.totalSessions)} phiên hội thoại.
              </p>
            </div>
            <StatusBadge
              status={ai.enabled ? "good" : "warn"}
              label={ai.enabled ? "AI đang bật" : "AI đang tắt"}
            />
          </header>

          <div className="admin-provider-grid">
            {(ai.providers || []).map((item) => {
              const isPrimary =
                String(ai.activeProvider || "").toLowerCase() === item.provider;
              const rateTone =
                item.errorRate >= 10
                  ? "bad"
                  : item.errorRate > 0
                    ? "warn"
                    : "good";
              return (
                <article key={item.provider} className="admin-provider-card">
                  <div className="admin-provider-card__top">
                    <div className="admin-provider-card__title-wrap">
                      <strong className="admin-provider-card__name">{item.label}</strong>
                      {isPrimary ? (
                        <span className="admin-badge admin-badge--info">Mặc định</span>
                      ) : null}
                    </div>
                    <StatusBadge
                      status={item.configured ? "good" : "warn"}
                      label={item.configured ? "Đã cấu hình key" : "Chưa có key"}
                    />
                  </div>

                  <dl className="admin-provider-card__stats">
                    <div>
                      <dt>Lượt gọi</dt>
                      <dd>{formatNumberVi(item.totalCalls)}</dd>
                    </div>
                    <div>
                      <dt>Thành công</dt>
                      <dd>{formatNumberVi(item.successCalls)}</dd>
                    </div>
                    <div>
                      <dt>Lỗi</dt>
                      <dd>{formatNumberVi(item.errorCalls)}</dd>
                    </div>
                    <div>
                      <dt>Tỷ lệ lỗi</dt>
                      <dd>
                        <StatusBadge status={rateTone} label={`${item.errorRate}%`} />
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </section>

        <section className="admin-surface" aria-labelledby="admin-system-health-title">
          <header className="admin-surface__head">
            <div>
              <h3 id="admin-system-health-title" className="admin-surface__title">
                Trạng thái kết nối DB &amp; AI
              </h3>
              <p className="admin-surface__sub">
                Uptime tiến trình API: <strong>{formatAdminUptime(system.uptimeSeconds)}</strong>
              </p>
            </div>
            <StatusBadge
              status={system.status === "up" ? "good" : "warn"}
              label={system.status === "up" ? "Hệ thống ổn định" : "Cần kiểm tra"}
            />
          </header>

          <ul className="admin-health-list">
            <li className="admin-health-list__item">
              <div>
                <strong>Cơ sở dữ liệu PostgreSQL</strong>
                <span>
                  {system.database?.name
                    ? `CSDL: ${system.database.name}`
                    : "Kết nối Prisma ORM"}
                  {system.database?.version
                    ? ` • v${String(system.database.version).split(" ")[0]}`
                    : ""}
                </span>
              </div>
              <StatusBadge status={dbStatusTone} label={dbStatusLabel} />
            </li>

            <li className="admin-health-list__item">
              <div>
                <strong>Trợ lý AI toàn hệ thống</strong>
                <span>
                  Driver: {system.ai?.provider || ai.activeProvider} • Model:{" "}
                  {system.ai?.model || ai.activeModel || "—"}
                </span>
              </div>
              <StatusBadge status={aiHealthTone} label={aiHealthLabel} />
            </li>

            <li className="admin-health-list__item">
              <div>
                <strong>Cache &amp; Rate-Limit Store</strong>
                <span>
                  {formatNumberVi(ai.cacheEntries)} mục AI Cache • Driver:{" "}
                  {system.redis?.driver || "memory"}
                </span>
              </div>
              <StatusBadge status={redisTone} label={redisLabel} />
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}

export default AdminOverviewTab;
