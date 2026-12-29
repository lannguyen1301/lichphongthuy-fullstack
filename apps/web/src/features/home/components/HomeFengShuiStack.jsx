"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";
import {
  DEFAULT_QUOTE_AUTHOR,
  DEFAULT_QUOTE_TEXT,
} from "@/features/home/utils/homeHistoryFallback.js";

function HourChip({ hourItem, dayHref, alignRight = false }) {
  const chipMod = hourItem.isGood ? "good" : "bad";
  const tooltipAlignClass = alignRight ? " has-bento-tooltip--right" : "";

  return (
    <Link
      to={dayHref}
      className={`fengshui-hours__chip fengshui-hours__chip--${chipMod} has-bento-tooltip${tooltipAlignClass}`}
      aria-label={hourItem.ariaLabel}
    >
      <span>{hourItem.shortTime}</span>
      <span className="bento-tooltip" role="tooltip">
        <strong className="bento-tooltip__title">
          ✦ Giờ {hourItem.canchi} ({hourItem.range})
        </strong>
        <span className="bento-tooltip__meta">
          <b>Sao {hourItem.starName}</b> ({hourItem.daoLabel}) • {hourItem.napAm} • Cung{" "}
          {hourItem.lucDieuName}
        </span>
        <span className="bento-tooltip__desc">{hourItem.adviceLine}</span>
        <span className="bento-tooltip__ages">
          <span className="bento-tooltip__age bento-tooltip__age--good">
            Hợp tuổi: <b>{hourItem.goodAges}</b>
          </span>
          <span className="bento-tooltip__age bento-tooltip__age--bad">
            Xung tuổi: <b>{hourItem.clashAge}</b>
          </span>
        </span>
        <span className="bento-tooltip__tag">Bấm xem trọn 12 canh giờ →</span>
      </span>
    </Link>
  );
}

export function HomeFengShuiStack({
  dayInfo,
  isoDate,
  fengShuiDetail,
  quoteText,
  quoteAuthor,
  footerActions = null,
}) {
  const { goodHours, badHours, mansion, actions } = fengShuiDetail;
  const dayHref = `/lich-ngay/${isoDate}`;
  const harmonySummaryTitle = `Tam hợp: ${dayInfo.ageHarmony?.tamHop} • Lục hợp: ${dayInfo.ageHarmony?.lucHop} • Xung: ${dayInfo.ageHarmony?.xung}`;

  return (
    <section className="fengshui-stack" aria-label="Chi tiết Phong thủy trong ngày">
      <div className="fengshui-hours">
        <div className="fengshui-hours__box fengshui-hours__box--good">
          <div className="fengshui-hours__head">
            <h2 className="fengshui-hours__title">
              <img
                src="/assets/icons/fengshui/hoang-dao.svg"
                alt=""
                aria-hidden="true"
                className="fengshui-hours__icon"
              />
              <span>Giờ Hoàng Đạo (Tốt)</span>
            </h2>
            <button
              type="button"
              className="fengshui-hours__help has-bento-tooltip"
              aria-label="Giải thích cách hiểu Giờ Hoàng Đạo theo từng tuổi"
            >
              <span aria-hidden="true">?</span>
              <span className="bento-tooltip" role="tooltip">
                <strong className="bento-tooltip__title">✦ Giờ Hoàng Đạo tốt cho ai?</strong>
                <span className="bento-tooltip__desc">
                  Đây là khung giờ cát lành chung theo Thiên thời trong ngày. Tuy nhiên, người có
                  tuổi Lục Xung với Địa Chi giờ đó vẫn nên thận trọng khi làm việc đại sự. Rê chuột
                  vào từng giờ bên dưới để xem tuổi hợp &amp; tuổi xung cụ thể.
                </span>
                <span className="bento-tooltip__tag">Rê chuột từng chip giờ bên dưới</span>
              </span>
            </button>
          </div>

          <div
            className="fengshui-hours__list fengshui-hours__chips"
            id="detail-good-hours"
            role="group"
            aria-label="6 khung Giờ Hoàng Đạo trong ngày"
          >
            {goodHours.map((item) => (
              <HourChip key={item.key} hourItem={item} dayHref={dayHref} />
            ))}
          </div>
        </div>

        <div className="fengshui-hours__box fengshui-hours__box--bad">
          <div className="fengshui-hours__head">
            <h2 className="fengshui-hours__title">
              <img
                src="/assets/icons/fengshui/hac-dao.svg"
                alt=""
                aria-hidden="true"
                className="fengshui-hours__icon"
              />
              <span>Giờ Hắc Đạo (Xấu)</span>
            </h2>
            <button
              type="button"
              className="fengshui-hours__help has-bento-tooltip"
              aria-label="Giải thích cách hiểu Giờ Hắc Đạo theo từng tuổi"
            >
              <span aria-hidden="true">?</span>
              <span className="bento-tooltip" role="tooltip">
                <strong className="bento-tooltip__title">
                  ✦ Giờ Hắc Đạo có xấu với mọi người?
                </strong>
                <span className="bento-tooltip__desc">
                  Giờ Hắc Đạo mang sát khí chung nên tránh khởi sự việc lớn (động thổ, khai trương,
                  cưới hỏi). Với việc thường ngày, người có tuổi Tam Hợp hoặc Lục Hợp với giờ đó
                  vẫn dùng bình thường. Rê chuột từng giờ để kiểm tra tuổi hợp/xung.
                </span>
                <span className="bento-tooltip__tag">Rê chuột từng chip giờ bên dưới</span>
              </span>
            </button>
          </div>

          <div
            className="fengshui-hours__list fengshui-hours__chips"
            id="detail-bad-hours"
            role="group"
            aria-label="6 khung Giờ Hắc Đạo trong ngày"
          >
            {badHours.map((item, idx) => (
              <HourChip
                key={item.key}
                hourItem={item}
                dayHref={dayHref}
                alignRight={idx % 2 === 1}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="fengshui-card">
        <div className="fengshui-card__group">
          <div className="fengshui-card__head">
            <span className="fengshui-card__label">Trực:</span>
            <strong className="fengshui-card__val" id="detail-truc-title">
              {dayInfo.trucObj?.name || ""}
            </strong>
          </div>
          <p className="fengshui-card__desc" id="detail-truc-desc">
            {dayInfo.trucObj?.desc || ""}
          </p>
        </div>

        <div className="fengshui-card__group">
          <div className="fengshui-card__head">
            <span className="fengshui-card__label">Nhị Thập Bát Tú:</span>
            <strong className="fengshui-card__val" id="detail-star-title">
              {mansion.title}
            </strong>
            <span
              className={`fengshui-card__badge ${
                mansion.isGood ? "fengshui-card__badge--good" : "fengshui-card__badge--bad"
              }`}
              id="detail-star-badge"
            >
              {mansion.isGood ? "Cát" : "Hung"}
            </span>
          </div>
          <p className="fengshui-card__desc" id="detail-star-desc">
            {mansion.desc}
          </p>
        </div>

        <div className="fengshui-card__ages">
          <div
            className="fengshui-card__age-chip fengshui-card__age-chip--good"
            title={harmonySummaryTitle}
          >
            <span>Tuổi hợp: </span>
            <strong id="detail-age-good">{dayInfo.ageHarmony?.good || ""}</strong>
          </div>
          <div
            className="fengshui-card__age-chip fengshui-card__age-chip--bad"
            title={harmonySummaryTitle}
          >
            <span>Tuổi xung: </span>
            <strong id="detail-age-bad">{dayInfo.ageHarmony?.bad || ""}</strong>
          </div>
        </div>
      </div>

      <div className="fengshui-card">
        <h2 className="fengshui-card__section-title">Việc nên làm / Không nên làm</h2>

        <div className="fengshui-actions">
          <div className="fengshui-actions__box fengshui-actions__box--do">
            <div className="fengshui-actions__header">
              <span className="fengshui-actions__badge">Nên làm</span>
              <span className="fengshui-actions__icon" aria-hidden="true">
                <i className="ui-ico ui-ico--check" aria-hidden="true" />
              </span>
            </div>
            <ul className="fengshui-actions__list" id="detail-do-list">
              {actions.doList.map((item) => (
                <li key={item} className="fengshui-actions__chip">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="fengshui-actions__box fengshui-actions__box--dont">
            <div className="fengshui-actions__header">
              <span className="fengshui-actions__badge">Không nên</span>
              <span className="fengshui-actions__icon" aria-hidden="true">
                <i className="ui-ico ui-ico--close" aria-hidden="true" />
              </span>
            </div>
            <ul className="fengshui-actions__list" id="detail-dont-list">
              {actions.dontList.map((item) => (
                <li key={item} className="fengshui-actions__chip">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <blockquote className="fengshui-quote" id="detail-quote-box">
          <p className="fengshui-quote__text" id="detail-quote-text">
            {quoteText || DEFAULT_QUOTE_TEXT}
          </p>
          <cite className="fengshui-quote__author" id="detail-quote-author">
            {quoteAuthor || DEFAULT_QUOTE_AUTHOR}
          </cite>
        </blockquote>

        {footerActions ? (
          <div className="fengshui-card__ai-footer">{footerActions}</div>
        ) : null}
      </div>
    </section>
  );
}

export default HomeFengShuiStack;
