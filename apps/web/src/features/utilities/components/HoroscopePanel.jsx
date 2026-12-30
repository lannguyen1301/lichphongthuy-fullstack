"use client";

import { useMemo, useState } from "react";
import { BentoPicker } from "@/components/bento/index.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { HOROSCOPE_ICON_DIR, pad } from "../utils/utilCore.js";
import {
  SOLAR_MONTH_OPTIONS,
  getHoroscopeSigns,
  getMaxDayOfMonth,
  getSignByMonthDay,
  parseProfileBirthDate,
} from "../utils/exploreUtils.js";

/**
 * HoroscopePanel — Mục 6: Khám Phá 12 Cung Hoàng Đạo (port 1:1 từ util-divination.js + horoscope.json)
 * - Chọn Ngày / Tháng sinh Dương lịch (kẹp ngày hợp lệ theo năm nhuận 2024 để hỗ trợ 29/02).
 * - Nút nhỏ "Nạp từ Hồ sơ" khi người dùng đăng nhập có ngày sinh trong Hồ sơ bản mệnh.
 * - Hero card nổi bật + lưới 12 cung 4 cột + hover Bento tooltip + mở BentoModal chi tiết (link sạch /bat-tu).
 */
export function HoroscopePanel({ anchorParts, onOpenDetailModal }) {
  const { isAuthenticated, user } = useAuth();
  const profileBirth = useMemo(() => parseProfileBirthDate(user), [user]);

  const signs = useMemo(() => getHoroscopeSigns(anchorParts), [anchorParts]);

  const [hsDay, setHsDay] = useState(13);
  const [hsMonth, setHsMonth] = useState(1);
  const [manualSignKey, setManualSignKey] = useState("");

  const maxDays = useMemo(() => getMaxDayOfMonth(hsMonth), [hsMonth]);
  const clampedDay = Math.min(Math.max(1, hsDay), maxDays);

  const dayOptions = useMemo(
    () =>
      Array.from({ length: maxDays }, (_, idx) => {
        const d = idx + 1;
        return { value: d, label: `Ngày ${pad(d)}` };
      }),
    [maxDays]
  );

  const activeSign = useMemo(() => {
    if (manualSignKey) {
      const found = signs.find((s) => s.key === manualSignKey);
      if (found) return found;
    }
    return getSignByMonthDay(signs, hsMonth, clampedDay) || signs[0] || null;
  }, [manualSignKey, signs, hsMonth, clampedDay]);

  const handleDayChange = (nextDay) => {
    setHsDay(Number(nextDay) || 1);
    setManualSignKey("");
  };

  const handleMonthChange = (nextMonth) => {
    const m = Number(nextMonth) || 1;
    const nextMax = getMaxDayOfMonth(m);
    setHsMonth(m);
    if (hsDay > nextMax) setHsDay(nextMax);
    setManualSignKey("");
  };

  const handleFillFromProfile = () => {
    if (!profileBirth) return;
    const nextMax = getMaxDayOfMonth(profileBirth.month);
    setHsMonth(profileBirth.month);
    setHsDay(Math.min(profileBirth.day, nextMax));
    setManualSignKey("");
  };

  const openSignModal = (sign) => {
    if (!sign) return;
    setManualSignKey(sign.key);
    if (!onOpenDetailModal) return;

    const adviceText = sign.luckySummary
      ? `${sign.daily} (${sign.luckySummary}).`
      : sign.daily;

    onOpenDetailModal({
      category: "Chiêm Tinh Học Horoscope",
      title: `${sign.name} • ${sign.mascot}`,
      visual: {
        iconSrc: `${HOROSCOPE_ICON_DIR}/${sign.key}.svg`,
        label: sign.dates,
        isZodiacFiltered: true,
      },
      pills: [sign.dates, sign.element, sign.mascot],
      box1Title: "Đặc trưng tính cách & Bản mệnh",
      desc: sign.traits,
      box2Title: "Thông điệp năng lượng trong ngày",
      advice: adviceText,
      actionTo: "/bat-tu",
      actionLabel: "Đối chiếu thêm Lá Số Bát Tự Phương Đông",
    });
  };

  if (!activeSign) return null;

  const dailyWithLucky = activeSign.luckySummary
    ? `${activeSign.daily} (${activeSign.luckySummary}).`
    : activeSign.daily;

  return (
    <section
      className="util-panel"
      id="panel-horoscope"
      data-panel-cat="horoscope"
      aria-labelledby="hs-panel-heading"
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title" id="hs-panel-heading">
              Khám Phá 12 Cung Hoàng Đạo (Horoscope)
            </h2>
            <p className="util-card__sub">
              Chọn ngày tháng sinh Dương lịch hoặc bấm trực tiếp vào từng thẻ Bento Cung Hoàng Đạo
              để xem luận giải chi tiết
            </p>
          </div>

          <div
            className="util-inline-birth-picker"
            role="group"
            aria-label="Chọn ngày và tháng sinh Dương lịch"
          >
            {isAuthenticated && profileBirth ? (
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={handleFillFromProfile}
                title={`Nạp nhanh ngày sinh ${pad(profileBirth.day)}/${pad(profileBirth.month)} từ Hồ sơ bản mệnh`}
              >
                <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                <span>Nạp từ Hồ sơ</span>
              </button>
            ) : null}

            <span className="util-field__label" id="hs-picker-label">
              Ngày sinh (DL):
            </span>

            <BentoPicker
              id="hs-day-picker"
              value={clampedDay}
              onChange={handleDayChange}
              options={dayOptions}
              variant="days"
              size="sm"
              align="right"
              headerTitle="Chọn Ngày Sinh"
              ariaLabel="Chọn ngày sinh Dương lịch"
            />

            <BentoPicker
              id="hs-month-picker"
              value={hsMonth}
              onChange={handleMonthChange}
              options={SOLAR_MONTH_OPTIONS}
              variant="months"
              size="sm"
              align="right"
              headerTitle="Chọn Tháng Sinh (1 – 12)"
              ariaLabel="Chọn tháng sinh Dương lịch"
            />
          </div>
        </header>

        <article className="util-horoscope-hero" id="hs-hero-box" aria-live="polite" aria-atomic="true">
          <span className="util-horoscope-hero__bg-wrap" aria-hidden="true" id="hs-hero-watermark">
            <img
              src={`${HOROSCOPE_ICON_DIR}/${activeSign.key}.svg`}
              alt=""
              width="128"
              height="128"
              decoding="async"
              className="util-horoscope-hero__watermark"
            />
          </span>

          <div className="util-horoscope-hero__badge" id="hs-sign-symbol" aria-hidden="true">
            <img
              src={`${HOROSCOPE_ICON_DIR}/${activeSign.key}.svg`}
              alt=""
              width="128"
              height="128"
              decoding="async"
            />
          </div>

          <div className="util-horoscope-hero__main">
            <div className="util-horoscope-hero__pills">
              <span className="util-horoscope-hero__pill" id="hs-sign-dates">
                {activeSign.dates}
              </span>
              <span className="util-horoscope-hero__pill" id="hs-sign-element">
                {activeSign.element} • Linh vật: {activeSign.mascot}
              </span>
            </div>

            <h3 className="util-horoscope-hero__name" id="hs-sign-name">
              {activeSign.name}
            </h3>

            <p className="util-horoscope-hero__traits" id="hs-sign-traits">
              {activeSign.traits}
            </p>

            <div className="util-horoscope-hero__daily" id="hs-sign-daily">
              <strong>Luận giải năng lượng hôm nay:</strong> {dailyWithLucky}
            </div>
          </div>
        </article>

        <h3 className="util-section-subtitle">Bảng 12 Cung Hoàng Đạo</h3>
        <div
          className="util-catalog-grid util-horoscope-grid"
          id="hs-signs-grid"
          role="group"
          aria-label="Danh sách 12 Cung Hoàng Đạo"
        >
          {signs.map((s, idx) => {
            const isSel = s.key === activeSign.key;
            const col = idx % 4;
            const edgeCls =
              col === 0
                ? " has-bento-tooltip--left"
                : col === 3
                  ? " has-bento-tooltip--right"
                  : "";

            return (
              <article
                key={s.key}
                className={`util-bento-item${
                  isSel ? " is-current-highlight" : ""
                } has-bento-tooltip${edgeCls}`}
                data-sign-key={s.key}
                role="button"
                tabIndex={0}
                aria-pressed={isSel}
                aria-label={`${s.name}, ${s.dates}, ${s.shortElement}`}
                onClick={() => openSignModal(s)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openSignModal(s);
                  }
                }}
              >
                <span className="util-bento-item__bg-wrap" aria-hidden="true">
                  <img
                    src={`${HOROSCOPE_ICON_DIR}/${s.key}.svg`}
                    alt=""
                    width="128"
                    height="128"
                    loading="lazy"
                    decoding="async"
                    className="util-bento-item__watermark"
                  />
                </span>

                <div className="util-bento-item__top">
                  <span
                    className="util-bento-item__icon-box util-bento-item__icon-box--filtered"
                    aria-hidden="true"
                  >
                    <img
                      src={`${HOROSCOPE_ICON_DIR}/${s.key}.svg`}
                      alt=""
                      width="128"
                      height="128"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="util-bento-item__badge">{s.dates}</span>
                </div>

                <div className="util-bento-item__body">
                  <strong className="util-bento-item__title">{s.shortName}</strong>
                  <span className="util-bento-item__sub">{s.mascot}</span>
                </div>

                <p className="util-bento-item__desc">{s.traits}</p>

                <footer className="util-bento-item__foot">
                  <span>{s.shortElement}</span>
                  <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
                </footer>

                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">{s.name}</strong>
                  <span className="bento-tooltip__desc">
                    {s.element}. {s.daily}
                  </span>
                  <span className="bento-tooltip__tag">Bấm để mở luận giải {s.name}</span>
                </span>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default HoroscopePanel;
