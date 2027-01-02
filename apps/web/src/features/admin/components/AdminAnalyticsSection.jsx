"use client";

import { useMemo, useState } from "react";
import { FormAlert } from "@/components/forms/index.js";
import { useGetAdminAnalyticsOverviewQuery } from "@/store/api/adminApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import {
  ANALYTICS_DAY_OPTIONS,
  FEATURE_LABELS,
  formatFullDayVi,
  formatNumberVi,
  formatShortDayVi,
  getAuditActionMeta,
} from "@/features/admin/utils/adminFormatters.js";

const CMS_GROUPS = Object.freeze([
  { key: "prayers", label: "Văn khấn" },
  { key: "figures", label: "Danh nhân" },
  { key: "holidays", label: "Ngày lễ / Sự kiện" },
]);

const CHART_WIDTH = 640;
const CHART_HEIGHT = 232;
const PAD_LEFT = 42;
const PAD_RIGHT = 16;
const PAD_TOP = 20;
const PAD_BOTTOM = 36;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
const BASELINE_Y = PAD_TOP + PLOT_HEIGHT;

function computeXAxisTickIndices(totalPoints) {
  if (totalPoints <= 0) return [];
  if (totalPoints <= 7) {
    return Array.from({ length: totalPoints }, (_, idx) => idx);
  }
  const desiredTicks = 6;
  const indices = new Set([0, totalPoints - 1]);
  const step = (totalPoints - 1) / (desiredTicks - 1);
  for (let i = 1; i < desiredTicks - 1; i += 1) {
    indices.add(Math.round(step * i));
  }
  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Biểu đồ cột + đường xu hướng tăng trưởng người dùng bằng SVG thuần (không cài thư viện chart ngoài).
 * Hỗ trợ tương tác hover / focus bàn phím / chạm trên Mobile và tương phản chuẩn Light/Dark × 5 hành.
 */
export function UserGrowthSvgChart({
  usersByDay = [],
  days = 30,
  activeIndex = null,
  onSelectIndex = null,
}) {
  const series = Array.isArray(usersByDay) ? usersByDay : [];

  const geometry = useMemo(() => {
    const n = series.length;
    if (n === 0) {
      return {
        points: [],
        yMax: 4,
        yTicks: [0, 1, 2, 3, 4],
        xTickIndices: [],
        polylinePoints: "",
        areaPath: "",
        peakPoint: null,
      };
    }

    const maxCount = series.reduce((acc, item) => Math.max(acc, Number(item?.count) || 0), 0);
    const yMax = Math.max(4, Math.ceil(maxCount / 4) * 4);
    const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

    const slotW = PLOT_WIDTH / n;
    const barW =
      n <= 7
        ? Math.min(38, slotW * 0.46)
        : n <= 30
          ? Math.max(6, Math.min(14, slotW * 0.62))
          : Math.max(3, Math.min(5.2, slotW * 0.68));

    let peakPoint = null;
    const points = series.map((item, idx) => {
      const count = Math.max(0, Number(item?.count) || 0);
      const date = String(item?.date || "");
      const cx = PAD_LEFT + slotW * (idx + 0.5);
      const valueY = BASELINE_Y - (count / yMax) * PLOT_HEIGHT;
      const barH = count > 0 ? Math.max(4, (count / yMax) * PLOT_HEIGHT) : 2;
      const barY = BASELINE_Y - barH;

      const point = {
        idx,
        date,
        count,
        cx: Number(cx.toFixed(2)),
        valueY: Number(valueY.toFixed(2)),
        barX: Number((cx - barW / 2).toFixed(2)),
        barY: Number(barY.toFixed(2)),
        barW: Number(barW.toFixed(2)),
        barH: Number(barH.toFixed(2)),
        hitX: Number((PAD_LEFT + slotW * idx).toFixed(2)),
        hitW: Number(slotW.toFixed(2)),
      };

      if (!peakPoint || point.count > peakPoint.count) {
        peakPoint = point;
      }
      return point;
    });

    const polylinePoints = points.map((p) => `${p.cx},${p.valueY}`).join(" ");
    const first = points[0];
    const last = points[points.length - 1];
    const areaPath =
      points.length > 1
        ? `M ${first.cx} ${BASELINE_Y} L ${points.map((p) => `${p.cx} ${p.valueY}`).join(" L ")} L ${last.cx} ${BASELINE_Y} Z`
        : "";

    return {
      points,
      yMax,
      yTicks,
      xTickIndices: computeXAxisTickIndices(n),
      polylinePoints,
      areaPath,
      peakPoint,
    };
  }, [series]);

  if (geometry.points.length === 0) {
    return (
      <div className="admin-chart admin-chart--empty">
        <p className="admin-chart__empty-text">Chưa có dữ liệu chuỗi ngày cho khoảng thời gian này.</p>
      </div>
    );
  }

  const hasPositivePeak = Boolean(geometry.peakPoint && geometry.peakPoint.count > 0);
  const focusedPoint =
    activeIndex !== null && geometry.points[activeIndex]
      ? geometry.points[activeIndex]
      : hasPositivePeak
        ? geometry.peakPoint
        : geometry.points[geometry.points.length - 1];
  const isHovering = activeIndex !== null && Boolean(geometry.points[activeIndex]);
  const tooltipBadgeLabel = isHovering
    ? "Đang xem ngày"
    : hasPositivePeak
      ? "Đỉnh trong kỳ"
      : "Ngày gần nhất";

  return (
    <div className="admin-chart" data-testid="admin-user-growth-chart">
      <div
        className="admin-chart__tooltip"
        data-testid="admin-chart-tooltip"
        aria-live="polite"
      >
        <span className="admin-chart__tooltip-badge">{tooltipBadgeLabel}</span>
        <strong className="admin-chart__tooltip-date">
          {formatFullDayVi(focusedPoint.date)}
        </strong>
        <span className="admin-chart__tooltip-val">
          {formatNumberVi(focusedPoint.count)} người dùng mới
        </span>
      </div>

      <div className="admin-chart__canvas">
        <svg
          className="admin-chart__svg"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={`Biểu đồ tăng trưởng người dùng mới theo ngày trong ${days} ngày gần nhất`}
          onMouseLeave={() => onSelectIndex?.(null)}
        >
          <title>{`Tăng trưởng người dùng mới (${days} ngày)`}</title>

          {/* Lưới ngang & nhãn trục Y */}
          {geometry.yTicks.map((tickVal) => {
            const y = Number((BASELINE_Y - (tickVal / geometry.yMax) * PLOT_HEIGHT).toFixed(2));
            return (
              <g key={`y-${tickVal}`}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={CHART_WIDTH - PAD_RIGHT}
                  y2={y}
                  className={
                    tickVal === 0 ? "admin-chart__axis-line" : "admin-chart__grid-line"
                  }
                />
                <text
                  x={PAD_LEFT - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="admin-chart__axis-label"
                >
                  {formatNumberVi(Math.round(tickVal))}
                </text>
              </g>
            );
          })}

          {/* Vùng phủ mờ & đường xu hướng */}
          {geometry.areaPath ? (
            <path d={geometry.areaPath} className="admin-chart__area" />
          ) : null}

          {/* Cột dữ liệu từng ngày + vùng tương tác rộng */}
          {geometry.points.map((pt) => {
            const isSelected = activeIndex === pt.idx;
            const dayTooltip = `${formatFullDayVi(pt.date)}: ${formatNumberVi(pt.count)} người dùng mới`;
            return (
              <g
                key={pt.date || pt.idx}
                className={`admin-chart__bar-group${isSelected ? " is-active" : ""}`}
                tabIndex={0}
                role="button"
                aria-label={dayTooltip}
                onMouseEnter={() => onSelectIndex?.(pt.idx)}
                onFocus={() => onSelectIndex?.(pt.idx)}
                onClick={() => onSelectIndex?.(pt.idx)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectIndex?.(pt.idx);
                  }
                }}
              >
                <title>{dayTooltip}</title>
                <rect
                  x={pt.hitX}
                  y={PAD_TOP}
                  width={pt.hitW}
                  height={PLOT_HEIGHT}
                  className="admin-chart__hit-area"
                />
                <rect
                  x={pt.barX}
                  y={pt.barY}
                  width={pt.barW}
                  height={pt.barH}
                  rx={Math.min(4, pt.barW / 2)}
                  data-chart-bar={pt.date}
                  data-count={pt.count}
                  className={`admin-chart__bar${pt.count === 0 ? " is-zero" : ""}${
                    isSelected ? " is-active" : ""
                  }`}
                />
                {geometry.points.length <= 7 && pt.count > 0 ? (
                  <text
                    x={pt.cx}
                    y={Math.max(PAD_TOP - 4, pt.barY - 6)}
                    textAnchor="middle"
                    className="admin-chart__value-label"
                  >
                    {formatNumberVi(pt.count)}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* Đường xu hướng nối đỉnh các ngày */}
          {geometry.polylinePoints ? (
            <polyline
              points={geometry.polylinePoints}
              className="admin-chart__trend-line"
              fill="none"
            />
          ) : null}

          {/* Điểm nhấn cho ngày đang chọn hoặc ngày có đăng ký (khi <= 30 ngày) */}
          {geometry.points.map((pt) => {
            const isSelected = activeIndex === pt.idx;
            if (!isSelected && (geometry.points.length > 30 || pt.count === 0)) {
              return null;
            }
            return (
              <circle
                key={`dot-${pt.date || pt.idx}`}
                cx={pt.cx}
                cy={pt.valueY}
                r={isSelected ? 5 : 3}
                className={`admin-chart__point-dot${isSelected ? " is-active" : ""}`}
              />
            );
          })}

          {/* Nhãn trục X cách đều để không đè chữ trên Mobile 360px */}
          {geometry.xTickIndices.map((idx) => {
            const pt = geometry.points[idx];
            if (!pt) return null;
            const anchor =
              idx === 0
                ? "start"
                : idx === geometry.points.length - 1
                  ? "end"
                  : "middle";
            const xPos =
              idx === 0
                ? Math.max(PAD_LEFT, pt.cx - 8)
                : idx === geometry.points.length - 1
                  ? Math.min(CHART_WIDTH - PAD_RIGHT, pt.cx + 8)
                  : pt.cx;
            return (
              <text
                key={`x-${pt.date}`}
                x={xPos}
                y={CHART_HEIGHT - 10}
                textAnchor={anchor}
                className="admin-chart__axis-label"
              >
                {formatShortDayVi(pt.date)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function AdminAnalyticsSection({
  initialDays = 30,
  onNavigateTab = null,
}) {
  const safeInitialDays = ANALYTICS_DAY_OPTIONS.some((o) => o.days === initialDays)
    ? initialDays
    : 30;
  const [days, setDays] = useState(safeInitialDays);
  const [activeIndex, setActiveIndex] = useState(null);

  const { data, isLoading, isFetching, error, refetch } = useGetAdminAnalyticsOverviewQuery({
    days,
  });

  const handleSelectDays = (nextDays) => {
    setDays(nextDays);
    setActiveIndex(null);
  };

  const users = data?.users || { total: 0, active: 0, suspended: 0, newInPeriod: 0 };
  const usersByDay = Array.isArray(data?.usersByDay) ? data.usersByDay : [];
  const range = data?.range || { days, from: "", to: "", timeZone: "Asia/Ho_Chi_Minh" };
  const cms = data?.cms || {
    prayers: { total: 0, published: 0, draft: 0 },
    figures: { total: 0, published: 0, draft: 0 },
    holidays: { total: 0, published: 0, draft: 0 },
    totals: { total: 0, published: 0, draft: 0 },
  };
  const auditActivity = data?.auditActivity || { totalInPeriod: 0, byAction: [] };
  const ai = data?.ai || {
    aiEnabled: true,
    hasUsageLogs: false,
    sessionsInPeriod: 0,
    userTurnsInPeriod: 0,
    assistantRepliesInPeriod: 0,
    totalSessions: 0,
    totalMessages: 0,
    cacheEntries: 0,
    cacheTotalHits: 0,
    byFeature: [],
    note: "",
  };

  const peakCount = usersByDay.reduce((max, item) => Math.max(max, Number(item?.count) || 0), 0);
  const topAuditActions = (auditActivity.byAction || []).slice(0, 6);
  const maxAuditActionCount = topAuditActions.reduce(
    (max, item) => Math.max(max, Number(item?.count) || 0),
    1
  );

  return (
    <section
      className="admin-analytics-section"
      aria-labelledby="admin-analytics-heading"
      data-testid="admin-analytics-section"
      data-analytics-range-days={days}
    >
      {/* Khối 1: Biểu đồ tăng trưởng người dùng + bộ chọn 7/30/90 ngày */}
      <article className="admin-surface">
        <header className="admin-surface__head">
          <div>
            <h3 id="admin-analytics-heading" className="admin-surface__title">
              Biểu đồ tăng trưởng người dùng ({days} ngày)
            </h3>
            <p className="admin-surface__sub">
              {range.from && range.to
                ? `Từ ${formatFullDayVi(range.from)} đến ${formatFullDayVi(range.to)} (GMT+7)`
                : "Thống kê tài khoản đăng ký mới theo từng ngày (GMT+7)."}
              {isFetching ? " • Đang tải..." : ""}
            </p>
          </div>

          <div
            className="admin-range-switcher"
            role="group"
            aria-label="Chọn khoảng thời gian phân tích"
          >
            {ANALYTICS_DAY_OPTIONS.map((opt) => {
              const isSelected = days === opt.days;
              return (
                <button
                  key={opt.days}
                  type="button"
                  data-analytics-days={opt.days}
                  aria-pressed={isSelected}
                  className={`admin-range-switcher__btn${isSelected ? " is-active" : ""}`}
                  onClick={() => handleSelectDays(opt.days)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </header>

        {error ? (
          <div className="admin-analytics-error">
            <FormAlert
              type="error"
              message={resolveErrorMessage(error, "Không thể tải dữ liệu phân tích vận hành.")}
            />
            <button
              type="button"
              className="btn admin-btn admin-btn--outline admin-btn--sm"
              onClick={refetch}
            >
              Thử tải lại phân tích
            </button>
          </div>
        ) : (
          <>
            <div className="admin-analytics-summary">
              <div className="admin-analytics-stat">
                <span className="admin-analytics-stat__label">Đăng ký mới ({days} ngày)</span>
                <strong className="admin-analytics-stat__val">
                  +{formatNumberVi(users.newInPeriod)}
                </strong>
              </div>
              <div className="admin-analytics-stat">
                <span className="admin-analytics-stat__label">Đang hoạt động (ACTIVE)</span>
                <strong className="admin-analytics-stat__val">
                  {formatNumberVi(users.active)}
                </strong>
              </div>
              <div className="admin-analytics-stat">
                <span className="admin-analytics-stat__label">Đang tạm khóa (SUSPENDED)</span>
                <strong className="admin-analytics-stat__val">
                  {formatNumberVi(users.suspended)}
                </strong>
              </div>
              <div className="admin-analytics-stat">
                <span className="admin-analytics-stat__label">Cao nhất / ngày</span>
                <strong className="admin-analytics-stat__val">
                  {formatNumberVi(peakCount)}
                </strong>
              </div>
            </div>

            {isLoading && usersByDay.length === 0 ? (
              <div className="admin-chart admin-chart--loading" aria-busy="true">
                <span className="admin-skeleton admin-skeleton--md" />
              </div>
            ) : (
              <UserGrowthSvgChart
                usersByDay={usersByDay}
                days={days}
                activeIndex={activeIndex}
                onSelectIndex={setActiveIndex}
              />
            )}
          </>
        )}
      </article>

      {/* Khối 2: Tiến độ Nội dung CMS & Hoạt động Quản trị / AI */}
      <div className="admin-analytics-grid">
        <article className="admin-surface" aria-labelledby="admin-cms-progress-title">
          <header className="admin-surface__head">
            <div>
              <h3 id="admin-cms-progress-title" className="admin-surface__title">
                Tiến độ Nội dung (CMS)
              </h3>
              <p className="admin-surface__sub">
                Tổng <strong>{formatNumberVi(cms.totals?.total)}</strong> mục:{" "}
                <strong>{formatNumberVi(cms.totals?.published)}</strong> đã xuất bản,{" "}
                <strong>{formatNumberVi(cms.totals?.draft)}</strong> bản nháp.
              </p>
            </div>
            <button
              type="button"
              className="btn admin-btn admin-btn--outline admin-btn--sm"
              data-jump-cms="all"
              onClick={() => onNavigateTab?.("cms")}
            >
              Mở Nội dung (CMS) →
            </button>
          </header>

          <ul className="admin-cms-progress-list">
            {CMS_GROUPS.map((group) => {
              const bucket = cms[group.key] || { total: 0, published: 0, draft: 0 };
              const pct =
                bucket.total > 0
                  ? Math.round((bucket.published / bucket.total) * 100)
                  : 0;
              return (
                <li key={group.key} className="admin-cms-progress-item">
                  <div className="admin-cms-progress-item__top">
                    <div className="admin-cms-progress-item__info">
                      <strong>{group.label}</strong>
                      <div className="admin-cms-progress-item__badges">
                        <span className="admin-badge admin-badge--good">
                          Đã xuất bản: {formatNumberVi(bucket.published)}
                        </span>
                        <span
                          className={`admin-badge ${
                            bucket.draft > 0 ? "admin-badge--warn" : "admin-badge--neutral"
                          }`}
                        >
                          Bản nháp: {formatNumberVi(bucket.draft)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn admin-btn admin-btn--outline admin-btn--sm"
                      data-jump-cms={group.key}
                      onClick={() => onNavigateTab?.("cms", { subTab: group.key })}
                    >
                      Quản lý
                    </button>
                  </div>

                  <div
                    className="admin-progress-bar"
                    role="progressbar"
                    aria-label={`Tỷ lệ xuất bản ${group.label}`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span
                      className="admin-progress-bar__fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </article>

        <article className="admin-surface" aria-labelledby="admin-activity-analytics-title">
          <header className="admin-surface__head">
            <div>
              <h3 id="admin-activity-analytics-title" className="admin-surface__title">
                Hoạt động Quản trị &amp; Trợ lý AI ({days} ngày)
              </h3>
              <p className="admin-surface__sub">
                Ghi nhận <strong>{formatNumberVi(auditActivity.totalInPeriod)}</strong> thao tác
                quản trị trong kỳ.
              </p>
            </div>
            <button
              type="button"
              className="btn admin-btn admin-btn--outline admin-btn--sm"
              data-jump-audit="true"
              onClick={() => onNavigateTab?.("audit")}
            >
              Mở Nhật ký →
            </button>
          </header>

          {topAuditActions.length === 0 ? (
            <p className="admin-activity-empty">
              Chưa có thao tác quản trị nào phát sinh trong {days} ngày gần nhất.
            </p>
          ) : (
            <ul className="admin-activity-list">
              {topAuditActions.map((item) => {
                const meta = getAuditActionMeta(item.action);
                const widthPct = Math.max(
                  8,
                  Math.round((Number(item.count) / maxAuditActionCount) * 100)
                );
                const badgeCls =
                  meta.tone === "bad"
                    ? "admin-badge--bad"
                    : meta.tone === "good"
                      ? "admin-badge--good"
                      : meta.tone === "warn"
                        ? "admin-badge--warn"
                        : meta.tone === "info"
                          ? "admin-badge--info"
                          : "admin-badge--neutral";
                return (
                  <li key={item.action} className="admin-activity-row">
                    <div className="admin-activity-row__head">
                      <span className={`admin-badge ${badgeCls}`}>{meta.label}</span>
                      <strong className="admin-activity-row__count">
                        {formatNumberVi(item.count)}
                      </strong>
                    </div>
                    <div className="admin-progress-bar admin-progress-bar--slim">
                      <span
                        className="admin-progress-bar__fill"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="admin-ai-period-box" data-testid="admin-analytics-ai-box">
            <div className="admin-ai-period-box__head">
              <strong>Tình hình Trợ lý AI ({days} ngày)</strong>
              <span
                className={`admin-badge ${
                  ai.aiEnabled ? "admin-badge--good" : "admin-badge--warn"
                }`}
              >
                {ai.aiEnabled ? "AI đang bật" : "AI đang tắt bảo trì"}
              </span>
            </div>

            {ai.hasUsageLogs ? (
              <div className="admin-ai-period-box__metrics">
                <span className="admin-kpi-card__chip">
                  Phiên AI mới: {formatNumberVi(ai.sessionsInPeriod)}
                </span>
                <span className="admin-kpi-card__chip">
                  Lượt hỏi: {formatNumberVi(ai.userTurnsInPeriod)}
                </span>
                <span className="admin-kpi-card__chip">
                  Phản hồi: {formatNumberVi(ai.assistantRepliesInPeriod)}
                </span>
                {(ai.byFeature || []).slice(0, 3).map((feat) => (
                  <span key={feat.feature} className="admin-kpi-card__chip">
                    {FEATURE_LABELS[feat.feature] || feat.feature}:{" "}
                    {formatNumberVi(feat.sessions)}
                  </span>
                ))}
              </div>
            ) : null}

            {ai.note ? <p className="admin-ai-period-box__note">{ai.note}</p> : null}
          </div>
        </article>
      </div>
    </section>
  );
}

export default AdminAnalyticsSection;
