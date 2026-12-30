"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";
import { pad2 } from "../utils/baziCalculator.js";

export function BaziMasterCard({ chart }) {
  if (!chart) return null;

  const {
    subjectName,
    isoDate,
    baziYearNapAm,
    baziYearZodiac,
    isUnknownHour,
    dayInfo,
    dayMasterMeta,
    dayMasterProfile,
    thaiNguyenCanChi,
    trueSolarLabel,
    genderDestinyTag,
    cungPhi,
  } = chart;

  return (
    <article className="bazi-card bazi-master-card" aria-labelledby="heading-day-master">
      <div className="bazi-master-card__top">
        <div className="bazi-master-card__badges">
          <span className="bazi-master-card__pill" id="bazi-gender-destiny-tag">
            {genderDestinyTag}
          </span>
          <span className="bazi-master-card__term-pill" id="bazi-solar-term-badge">
            Tiết {dayInfo.solarTerm}
          </span>
        </div>

        <div className="bazi-master-card__hero">
          <div
            className="bazi-master-card__icon-box"
            id="bazi-daymaster-icon-box"
            data-element={dayMasterMeta.element}
          >
            <img
              src={`/assets/icons/${dayMasterMeta.icon}`}
              alt=""
              aria-hidden="true"
              className="bazi-master-card__elem-icon el-icon"
              id="bazi-daymaster-icon"
              data-element={dayMasterMeta.element}
              data-element-anim="always"
            />
          </div>

          <div className="bazi-master-card__title-group">
            <span className="bazi-master-card__label" id="heading-day-master">
              {subjectName ? `Nhật Chủ • ${subjectName}` : "Nhật Chủ (Bản Mệnh Cốt Lõi)"}
            </span>
            <h2 className="bazi-master-card__name" id="bazi-daymaster-name">
              {dayMasterProfile.title}
            </h2>
            <span className="bazi-master-card__archetype" id="bazi-daymaster-archetype">
              {dayMasterProfile.archetype}
            </span>
          </div>
        </div>

        <p className="bazi-master-card__desc" id="bazi-daymaster-desc">
          {dayMasterProfile.desc}
        </p>
      </div>

      <div className="bazi-master-card__meta-grid">
        <div className="bazi-master-card__meta-item">
          <span className="bazi-master-card__meta-label">Thời điểm Âm lịch</span>
          <strong className="bazi-master-card__meta-val" id="bazi-meta-lunar">
            {pad2(dayInfo.lunarDay)}/{pad2(dayInfo.lunarMonth)} {dayInfo.yearCanChi} (
            {dayInfo.isFullMonth ? "Đủ" : "Thiếu"})
          </strong>
        </div>

        <div className="bazi-master-card__meta-item">
          <span className="bazi-master-card__meta-label">Niên mệnh (Nạp âm năm)</span>
          <strong className="bazi-master-card__meta-val" id="bazi-meta-year-napam">
            {baziYearNapAm}
            {cungPhi?.cungName ? ` • Cung ${cungPhi.cungName}` : ""}
          </strong>
        </div>

        <div className="bazi-master-card__meta-item">
          <span className="bazi-master-card__meta-label">Thai Nguyên &amp; Trực Ngày</span>
          <strong className="bazi-master-card__meta-val" id="bazi-meta-thainguyen">
            {thaiNguyenCanChi} • Trực {dayInfo.trucObj?.name || "--"}
          </strong>
        </div>

        <div className="bazi-master-card__meta-item">
          <span className="bazi-master-card__meta-label">Chân Thái Dương Thời</span>
          <strong className="bazi-master-card__meta-val" id="bazi-meta-truesolar">
            {isUnknownHour ? "Chưa nhập giờ sinh" : trueSolarLabel}
          </strong>
        </div>
      </div>

      <footer className="bazi-master-card__footer">
        <Link
          to={`/lich-ngay/${isoDate}`}
          className="btn bazi-master-card__day-link"
          id="bazi-jump-day-link"
        >
          <img src="/assets/icons/calendarDay.svg" alt="" aria-hidden="true" />
          <span>Xem chi tiết Ngày này</span>
          <span aria-hidden="true">
            <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
          </span>
        </Link>

        <img
          src={`/assets/icons/zodiac/${baziYearZodiac}`}
          alt=""
          aria-hidden="true"
          className="bazi-master-card__watermark"
          id="bazi-master-watermark"
        />
      </footer>
    </article>
  );
}

export default BaziMasterCard;
