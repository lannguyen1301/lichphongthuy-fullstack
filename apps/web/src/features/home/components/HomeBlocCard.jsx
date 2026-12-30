"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";
import ProtectedArtwork from "@/components/media/ProtectedArtwork.jsx";
import { FALLBACK_HISTORY_COVER_PATH } from "@/features/home/utils/homeHistoryFallback.js";

export function HomeBlocCard({
  dayInfo,
  dayStatus,
  activeItem,
  vnCount = 0,
  intlCount = 0,
  activeScope = "vn",
  isHistoryLoading = false,
  isSwapping = false,
  onSelectVnEvent,
  onSelectIntlEvent,
  onOpenShare,
  className = "",
  shareBtnId = "home-share-btn",
}) {
  const showVnBtn = vnCount > 1 || (vnCount === 1 && intlCount > 0);
  const showIntlBtn = intlCount > 0;
  const vnBtnLabel =
    vnCount > 1 ? `Sự kiện cùng ngày (${vnCount})` : "Sự kiện Việt Nam (1)";
  const intlBtnLabel = `Sự kiện quốc tế (${intlCount})`;

  const coverSrc = activeItem?.cover || FALLBACK_HISTORY_COVER_PATH;
  const captionText =
    activeItem?.caption || "Sự kiện & Nhân vật lịch sử tiêu biểu trong ngày";
  const detailHref = activeItem?.detailHref || "/lich-ngay";
  const relatedFigures = Array.isArray(activeItem?.relatedFigures)
    ? activeItem.relatedFigures.slice(0, 2)
    : [];

  const rootClassName = className ? `bloc-card ${className}` : "bloc-card";

  return (
    <article className={rootClassName} aria-label="Tờ lịch chi tiết trong ngày">
      <div className="bloc-card__top">
        <div className="bloc-card__month-box">
          <span className="bloc-card__year-badge" id="detail-solar-year">
            {dayInfo.sYear}
          </span>
          <strong className="bloc-card__month-vn" id="detail-solar-month-vn">
            {dayInfo.solarMonthVnLabel}
          </strong>
          <span className="bloc-card__month-en" id="detail-solar-month-en">
            {dayInfo.solarMonthEnLabel}
          </span>
        </div>

        <div className="bloc-card__date-hero">
          <button
            type="button"
            className="bloc-card__share-btn"
            id={shareBtnId}
            aria-label="Chia sẻ ngày này"
            aria-haspopup="dialog"
            title="Chia sẻ ngày đang xem"
            onClick={onOpenShare}
          >
            <i className="ui-ico ui-ico--share" aria-hidden="true" />
          </button>
          <span className="bloc-card__solar-num" id="detail-solar-day">
            {dayInfo.sDay}
          </span>
        </div>
      </div>

      <div className="bloc-card__status-row">
        <span
          className="bloc-card__day-status"
          id="detail-day-status"
          title={dayStatus.title}
        >
          {dayStatus.text}
        </span>
      </div>

      <figure
        className={`bloc-card__media${isHistoryLoading ? " is-loading" : ""}`}
        id="bloc-media-box"
      >
        <Link
          to={detailHref}
          className="bloc-card__media-link"
          id="detail-history-link"
          title="Xem chi tiết sự kiện và nhân vật lịch sử"
        >
          <ProtectedArtwork
            src={coverSrc}
            fallbackSrc={FALLBACK_HISTORY_COVER_PATH}
            alt={captionText}
            mode="shield"
            aspectRatio="16 / 9"
            watermarkText="lichphongthuy.vn"
            priority={true}
            width={1280}
            height={720}
            className="bloc-card__artwork"
            imgClassName={`bloc-card__img${isSwapping ? " is-entering" : ""}`}
          />
        </Link>

        <figcaption className="bloc-card__overlay">
          {showVnBtn || showIntlBtn ? (
            <div className="bloc-card__event-pills" id="detail-event-pills">
              {showVnBtn ? (
                <button
                  type="button"
                  className={`bloc-card__event-btn${
                    activeScope === "vn" ? " is-active" : ""
                  }`}
                  id="btn-same-day-events"
                  title="Xem sự kiện lịch sử khác trong cùng ngày"
                  onClick={onSelectVnEvent}
                >
                  <span className="bloc-card__event-dot" aria-hidden="true" />
                  <span id="label-same-day-events">{vnBtnLabel}</span>
                </button>
              ) : null}

              {showIntlBtn ? (
                <button
                  type="button"
                  className={`bloc-card__event-btn bloc-card__event-btn--intl${
                    activeScope === "intl" ? " is-active" : ""
                  }`}
                  id="btn-intl-events"
                  title="Xem sự kiện quốc tế diễn ra cùng ngày"
                  onClick={onSelectIntlEvent}
                >
                  <span className="bloc-card__event-dot" aria-hidden="true" />
                  <span id="label-intl-events">{intlBtnLabel}</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {relatedFigures.length > 0 ? (
            <div className="bloc-card__figure-chips" aria-label="Hồ sơ danh nhân liên quan">
              {relatedFigures.map((fig) => (
                <Link
                  key={fig.slug}
                  to={fig.href}
                  className="bloc-card__figure-chip"
                  title={`Xem hồ sơ tiểu sử ${fig.name}`}
                >
                  Hồ sơ: {fig.shortName || fig.name} →
                </Link>
              ))}
            </div>
          ) : null}

          <Link
            to={detailHref}
            className="bloc-card__caption-btn"
            id="detail-history-caption"
            title="Bấm để xem chi tiết tiểu sử và sự kiện"
          >
            <span className="bloc-card__caption-badge" aria-hidden="true">
              Chi tiết
            </span>
            <span
              className={`bloc-card__caption-text${
                isSwapping ? " is-swapping" : ""
              }`}
              id="detail-history-caption-text"
            >
              {captionText}
            </span>
          </Link>
        </figcaption>
      </figure>

      <div className="bloc-card__ribbon">
        <span className="bloc-card__ribbon-year" id="detail-lunar-year">
          NĂM {String(dayInfo.yearCanChi || "").toUpperCase()}
        </span>
        <span className="bloc-card__ribbon-weekday" id="detail-weekday">
          {dayInfo.bilingualWeekday}
        </span>
      </div>

      <div className="bloc-card__bottom">
        <div className="bloc-card__lunar-num-box">
          <span className="bloc-card__lunar-label">Âm lịch</span>
          <strong className="bloc-card__lunar-num" id="detail-lunar-day">
            {dayInfo.lunarDay}
          </strong>
        </div>

        <div className="bloc-card__canchi-list">
          <strong className="bloc-card__lunar-month" id="detail-lunar-month">
            {dayInfo.lunarMonthFullLabel}
          </strong>
          <span className="bloc-card__canchi-item" id="detail-canchi-month">
            Tháng {dayInfo.monthCanChi}
          </span>
          <span className="bloc-card__canchi-item" id="detail-canchi-day">
            Ngày {dayInfo.dayCanChi}
          </span>
          <span className="bloc-card__canchi-item" id="detail-canchi-hour">
            Giờ {dayInfo.ratHourCanChi}
          </span>
        </div>

        <div className="bloc-card__quick-fengshui">
          <span className="bloc-card__meta-line">
            <b>Hành:</b> <span id="detail-element">{dayInfo.dayNapAm}</span>
          </span>
          <span className="bloc-card__meta-line">
            <b>Tiết khí:</b> <span id="detail-solar-term">{dayInfo.solarTerm}</span>
          </span>
          <span className="bloc-card__meta-line">
            <b>Trực:</b>{" "}
            <span id="detail-truc-name">{dayInfo.trucObj?.name || ""}</span>
          </span>
        </div>
      </div>
    </article>
  );
}

export default HomeBlocCard;
