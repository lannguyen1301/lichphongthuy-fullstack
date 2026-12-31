"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NextLink from "next/link";
import { useAppNavigate } from "../../../lib/navigation.jsx";
import ShareModal from "@/components/bento/ShareModal.jsx";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import {
  buildDayDetailModel,
  buildTermModalPayload,
} from "@/features/day/utils/dayDetailUtils.js";
import HomeBlocCard from "@/features/home/components/HomeBlocCard.jsx";
import {
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  clampSolarDayInMonth,
  formatIsoDate,
  pad2,
} from "@/features/home/utils/homeCalendarUtils.js";
import {
  DEFAULT_QUOTE_AUTHOR,
  DEFAULT_QUOTE_TEXT,
  buildClientFallbackHistoryPayload,
} from "@/features/home/utils/homeHistoryFallback.js";
import { useAuth } from "@/hooks/useAuth.jsx";

const HOUR_FILTER_KEYS = ["all", "good", "bad"];

function resolveDefaultScope(payload) {
  if (payload?.vnEvents?.length > 0) return "vn";
  if (payload?.intlEvents?.length > 0) return "intl";
  return "vn";
}

function BentoTooltip({ title, desc, tagLabel }) {
  return (
    <span className="bento-tooltip" role="tooltip">
      <strong className="bento-tooltip__title">✦ {title}</strong>
      <span className="bento-tooltip__desc">{desc}</span>
      <span className="bento-tooltip__tag">{tagLabel} →</span>
    </span>
  );
}

function WuXingMiniSvg({ activeElements, hourElementKey, isLarge = false }) {
  const activeSet = useMemo(() => new Set(activeElements || []), [activeElements]);
  const nodeClass = (elKey) => {
    const state = activeSet.has(elKey) ? "is-active" : "is-dimmed";
    const hourCls = elKey === hourElementKey ? " is-hour-element" : "";
    return `wuxing-mini__node wuxing-mini__node--${elKey} ${state}${hourCls}`;
  };

  return (
    <svg
      className={`wuxing-mini${isLarge ? " wuxing-mini--lg" : ""}`}
      viewBox="0 0 120 120"
      role="img"
      aria-label="Biểu đồ Bát Tự Ngũ Hành"
    >
      <circle className="wuxing-mini__cycle" cx="60" cy="60" r="39" />
      <polygon className="wuxing-mini__star" points="60,21 83,91 23,48 97,48 37,91" />
      <g className={nodeClass("fire")}>
        <circle cx="60" cy="21" r="15.5" />
        <text x="60" y="21">
          Hỏa
        </text>
      </g>
      <g className={nodeClass("earth")}>
        <circle cx="97" cy="48" r="15.5" />
        <text x="97" y="48">
          Thổ
        </text>
      </g>
      <g className={nodeClass("metal")}>
        <circle cx="83" cy="91" r="15.5" />
        <text x="83" y="91">
          Kim
        </text>
      </g>
      <g className={nodeClass("water")}>
        <circle cx="37" cy="91" r="15.5" />
        <text x="37" y="91">
          Thủy
        </text>
      </g>
      <g className={nodeClass("wood")}>
        <circle cx="23" cy="48" r="15.5" />
        <text x="23" y="48">
          Mộc
        </text>
      </g>
    </svg>
  );
}

function DayHourChip({ rowData, alignRight = false, onOpenModal }) {
  const chipMod = rowData.isHoangDao ? "good" : "bad";
  const tooltipAlignClass = alignRight ? " has-bento-tooltip--right" : "";

  const handleClick = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) {
      return;
    }
    event.preventDefault();
    onOpenModal({ colType: "time", hourIdx: rowData.hIdx });
  };

  return (
    <a
      href={rowData.kyMonHref}
      onClick={handleClick}
      className={`fengshui-hours__chip fengshui-hours__chip--${chipMod} has-bento-tooltip${tooltipAlignClass}`}
      aria-label={`Giờ ${rowData.hCanChi} (${rowData.h.range}), ${rowData.daoLabel} sao ${rowData.hourStar.name}, hợp tuổi ${rowData.branchRel.good}, xung tuổi ${rowData.branchRel.clash}`}
    >
      <span>{rowData.shortChipLabel}</span>
      <span className="bento-tooltip" role="tooltip">
        <strong className="bento-tooltip__title">
          ✦ Giờ {rowData.hCanChi} ({rowData.h.range})
        </strong>
        <span className="bento-tooltip__meta">
          <b>Sao {rowData.hourStar.name}</b> ({rowData.daoLabel}) • {rowData.hNapAm} • Cung{" "}
          {rowData.starObj.name}
        </span>
        <span className="bento-tooltip__desc">{rowData.adviceLine}</span>
        <span className="bento-tooltip__ages">
          <span className="bento-tooltip__age bento-tooltip__age--good">
            Hợp tuổi: <b>{rowData.branchRel.good}</b>
          </span>
          <span className="bento-tooltip__age bento-tooltip__age--bad">
            Xung tuổi: <b>{rowData.branchRel.clash}</b>
          </span>
        </span>
        <span className="bento-tooltip__tag">Bấm xem luận giải canh giờ này →</span>
      </span>
    </a>
  );
}

export function DayDetailView({
  day,
  month,
  year,
  isoDate,
  prevIso,
  nextIso,
  initialDayInfo,
  initialHistory = null,
  onThisDaySlot = null,
  bottomAdSlot = null,
}) {
  const navigate = useAppNavigate();
  const { isAuthenticated, user } = useAuth();

  const model = useMemo(
    () =>
      buildDayDetailModel({
        day,
        month,
        year,
        isoDate,
        rawDayInfo: initialDayInfo,
      }),
    [day, month, year, isoDate, initialDayInfo]
  );

  const { dayInfo, dayStatus, fengShuiDetail } = model;
  const { mansion, actions } = fengShuiDetail;

  const [activeScope, setActiveScope] = useState(() =>
    resolveDefaultScope(initialHistory)
  );
  const [vnIndex, setVnIndex] = useState(0);
  const [intlIndex, setIntlIndex] = useState(0);
  const [isSwapping, setIsSwapping] = useState(false);

  const [hourFilter, setHourFilter] = useState("all");
  const [hourSlideIdx, setHourSlideIdx] = useState(0);
  const [modalRequest, setModalRequest] = useState(null);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);

  const swapTimerRef = useRef(null);
  const closeModalBtnRef = useRef(null);
  const hourlyListRef = useRef(null);
  const hourSliderLockUntilRef = useRef(0);

  const visibleHourRows = useMemo(
    () =>
      hourFilter === "all"
        ? model.hours12Data
        : model.hours12Data.filter((row) => row.fortuneKey === hourFilter),
    [hourFilter, model.hours12Data]
  );

  const safeHourSlideIdx = Math.min(
    hourSlideIdx,
    Math.max(0, visibleHourRows.length - 1)
  );
  const activeSlideHour =
    visibleHourRows[safeHourSlideIdx] || visibleHourRows[0] || null;

  useEffect(() => {
    setHourSlideIdx(0);
    hourSliderLockUntilRef.current = 0;
    if (hourlyListRef.current) {
      hourlyListRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [hourFilter, isoDate]);

  const stepHourSlide = useCallback(
    (delta) => {
      const total = visibleHourRows.length;
      if (total <= 0) return;
      const nextIdx = Math.max(0, Math.min(total - 1, safeHourSlideIdx + delta));
      setHourSlideIdx(nextIdx);

      const listEl = hourlyListRef.current;
      if (!listEl) return;
      const visibleCards = Array.from(
        listEl.querySelectorAll(".day-hour-row:not(.is-dimmed)")
      );
      const targetCard = visibleCards[nextIdx];
      if (!targetCard) return;

      hourSliderLockUntilRef.current = Date.now() + 450;
      const firstLeft = visibleCards[0]?.offsetLeft || 0;
      const targetLeft = Math.max(0, targetCard.offsetLeft - firstLeft);
      listEl.scrollTo({ left: targetLeft, behavior: "smooth" });
    },
    [visibleHourRows.length, safeHourSlideIdx]
  );

  const handleHourlyListScroll = useCallback(() => {
    if (Date.now() < hourSliderLockUntilRef.current) return;
    const listEl = hourlyListRef.current;
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 4) return;

    const visibleCards = Array.from(
      listEl.querySelectorAll(".day-hour-row:not(.is-dimmed)")
    );
    if (visibleCards.length === 0) return;

    if (listEl.scrollLeft + listEl.clientWidth >= listEl.scrollWidth - 4) {
      setHourSlideIdx(visibleCards.length - 1);
      return;
    }

    const firstLeft = visibleCards[0]?.offsetLeft || 0;
    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < visibleCards.length; i += 1) {
      const cardLeft = Math.max(0, visibleCards[i].offsetLeft - firstLeft);
      const dist = Math.abs(cardLeft - listEl.scrollLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setHourSlideIdx(closestIdx);
  }, []);

  useEffect(() => {
    setActiveScope(resolveDefaultScope(initialHistory));
    setVnIndex(0);
    setIntlIndex(0);
    setModalRequest(null);
  }, [isoDate, initialHistory]);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current) {
        clearTimeout(swapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleConverterJump = (event) => {
      const detail = event?.detail;
      if (!detail) return;
      const targetYear = Math.min(
        MAX_CALENDAR_YEAR,
        Math.max(MIN_CALENDAR_YEAR, Number(detail.year) || year)
      );
      const targetMonth = Math.min(12, Math.max(1, Number(detail.month) || month));
      const targetDay = clampSolarDayInMonth(detail.day || day, targetMonth, targetYear);
      const nextTargetIso = formatIsoDate(targetYear, targetMonth, targetDay);
      navigate(`/lich-ngay/${nextTargetIso}`);
    };

    window.addEventListener("converter-jump-to-date", handleConverterJump);
    return () => {
      window.removeEventListener("converter-jump-to-date", handleConverterJump);
    };
  }, [navigate, day, month, year]);

  const modalPayload = useMemo(
    () => buildTermModalPayload(modalRequest, model),
    [modalRequest, model]
  );

  useEffect(() => {
    if (!modalPayload) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeModalBtnRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setModalRequest(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalPayload]);

  const triggerSwapFeedback = useCallback(() => {
    if (swapTimerRef.current) {
      clearTimeout(swapTimerRef.current);
    }
    setIsSwapping(true);
    swapTimerRef.current = setTimeout(() => {
      setIsSwapping(false);
      swapTimerRef.current = null;
    }, 420);
  }, []);

  const vnEvents = initialHistory?.vnEvents || [];
  const intlEvents = initialHistory?.intlEvents || [];

  const activeHistoryItem = useMemo(() => {
    let rawItem = null;
    if (activeScope === "intl" && intlEvents.length > 0) {
      rawItem = intlEvents[intlIndex % intlEvents.length];
    } else if (vnEvents.length > 0) {
      rawItem = vnEvents[vnIndex % vnEvents.length];
    } else if (intlEvents.length > 0) {
      rawItem = intlEvents[intlIndex % intlEvents.length];
    } else {
      rawItem =
        initialHistory?.fallbackItem ||
        buildClientFallbackHistoryPayload(year, month, day).fallbackItem;
    }

    if (!rawItem) return null;
    const selfPath = `/lich-ngay/${isoDate}`;
    return {
      ...rawItem,
      detailHref:
        !rawItem.detailHref || rawItem.detailHref === selfPath
          ? "#on-this-day-anchor"
          : rawItem.detailHref,
    };
  }, [activeScope, intlEvents, intlIndex, vnEvents, vnIndex, initialHistory, year, month, day, isoDate]);

  const handleSelectVnEvent = useCallback(() => {
    if (!vnEvents.length) return;
    if (activeScope === "vn" && vnEvents.length > 1) {
      setVnIndex((prev) => (prev + 1) % vnEvents.length);
    }
    setActiveScope("vn");
    triggerSwapFeedback();
  }, [vnEvents.length, activeScope, triggerSwapFeedback]);

  const handleSelectIntlEvent = useCallback(() => {
    if (!intlEvents.length) return;
    if (activeScope === "intl" && intlEvents.length > 1) {
      setIntlIndex((prev) => (prev + 1) % intlEvents.length);
    }
    setActiveScope("intl");
    triggerSwapFeedback();
  }, [intlEvents.length, activeScope, triggerSwapFeedback]);

  const handleModalLinkClick = useCallback((event, req) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) {
      return;
    }
    event.preventDefault();
    setModalRequest(req);
  }, []);

  const sharePayload = useMemo(() => {
    const dd = pad2(day);
    const mm = pad2(month);
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    const url = `${origin}/lich-ngay/${isoDate}`;
    const title = `Lịch Ngày ${dd}/${mm}/${year}`;
    const metaParts = [
      `ÂL ${dayInfo.lunarDay} ${dayInfo.lunarMonthFullLabel}`,
      `Ngày ${dayInfo.dayCanChi}`,
      dayStatus.text,
    ]
      .filter(Boolean)
      .join(" • ");

    return {
      badge: `Lịch Ngày • ${dd}/${mm}`,
      url,
      title,
      shareText: metaParts ? `${title} (${metaParts})` : title,
    };
  }, [day, month, year, isoDate, dayInfo, dayStatus.text]);

  const segIndex = Math.max(0, HOUR_FILTER_KEYS.indexOf(hourFilter));
  const harmonySummaryTitle = `Tam hợp: ${dayInfo.ageHarmony?.tamHop} • Lục hợp: ${dayInfo.ageHarmony?.lucHop} • Xung: ${dayInfo.ageHarmony?.xung}`;

  return (
    <div id="main-day-page" className="main day-page">
      <div className="container">
        {/* THANH ĐIỀU HƯỚNG NGÀY TRƯỚC / HÔM NAY / NGÀY SAU */}
        <nav className="day-page__toolbar" aria-label="Điều hướng ngày âm dương">
          {prevIso ? (
            <NextLink
              href={`/lich-ngay/${prevIso}`}
              className="btn day-page__nav-btn"
              id="day-prev-btn"
            >
              <span aria-hidden="true">
                <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
              </span>
              <span>Ngày trước</span>
            </NextLink>
          ) : (
            <button
              type="button"
              className="btn day-page__nav-btn"
              id="day-prev-btn"
              disabled
            >
              <span aria-hidden="true">
                <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
              </span>
              <span>Ngày trước</span>
            </button>
          )}

          <div className="day-page__center-group">
            <NextLink
              href="/lich-ngay"
              className="btn day-page__today-btn"
              id="day-today-btn"
            >
              Hôm nay
            </NextLink>
            <h1 className="day-page__current-heading" id="day-toolbar-heading">
              {model.toolbarHeading}
            </h1>
          </div>

          {nextIso ? (
            <NextLink
              href={`/lich-ngay/${nextIso}`}
              className="btn day-page__nav-btn"
              id="day-next-btn"
            >
              <span>Ngày sau</span>
              <span aria-hidden="true">
                <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
              </span>
            </NextLink>
          ) : (
            <button
              type="button"
              className="btn day-page__nav-btn"
              id="day-next-btn"
              disabled
            >
              <span>Ngày sau</span>
              <span aria-hidden="true">
                <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
              </span>
            </button>
          )}
        </nav>

        {/* ==================== TẦNG 1: KHÓA 3 CẶP HÀNG NGANG ĐỘC LẬP ==================== */}
        <div className="day-page__pairs-wrapper" id="day-right-interactive">
          {/* CẶP NGANG 1: TỜ LỊCH BLOC (TRÁI) <-> HƯỚNG XUẤT HÀNH + TIẾT KHÍ (PHẢI) */}
          <div className="row day-page__pair-row">
            <div className="col-5 col-lg-12 day-page__pair-col">
              <HomeBlocCard
                className="day-page__fill-card"
                shareBtnId="day-share-btn"
                dayInfo={dayInfo}
                dayStatus={dayStatus}
                activeItem={activeHistoryItem}
                vnCount={vnEvents.length}
                intlCount={intlEvents.length}
                activeScope={activeScope}
                isHistoryLoading={false}
                isSwapping={isSwapping}
                onSelectVnEvent={handleSelectVnEvent}
                onSelectIntlEvent={handleSelectIntlEvent}
                onOpenShare={() => setIsShareOpen(true)}
              />
            </div>

            <div className="col-7 col-lg-12 day-page__pair-col">
              <section
                className="day-bento-card day-bento-card--grow"
                aria-labelledby="heading-directions"
              >
                <header className="day-bento-card__head">
                  <div>
                    <h2 className="day-bento-card__title" id="heading-directions">
                      Hướng Xuất Hành
                    </h2>
                    <p className="day-bento-card__sub">
                      Chọn phương vị cát thần theo Thiên Can ngày để đón hỷ sự và tài lộc
                    </p>
                  </div>
                  <span className="day-bento-card__tag">Theo Thiên Can Ngày</span>
                </header>

                <div className="day-directions-grid" id="day-directions-grid">
                  {model.directionCards.map(({ code, mod, dirVal, deity }) => (
                    <a
                      key={code}
                      href={`/ky-mon?date=${isoDate}&hour=9`}
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "direction",
                          extraKey: code,
                        })
                      }
                      className={`day-dir-box day-dir-box--${mod} has-bento-tooltip`}
                      data-dir-code={code}
                    >
                      <span className="day-dir-box__card-bg" aria-hidden="true">
                        <img src={deity.icon} alt="" className="day-dir-box__watermark" />
                      </span>

                      <div className="day-dir-box__top">
                        <span className="day-dir-box__icon-wrap">
                          <img src={deity.icon} alt="" aria-hidden="true" />
                        </span>
                        <span className="day-dir-box__label">
                          {deity.name} ({code === "hac" ? "Xấu" : "Tốt"})
                        </span>
                      </div>

                      <div className="day-dir-box__body">
                        <strong className="day-dir-box__value">{dirVal}</strong>
                        <span className="day-dir-box__sub">{deity.sub}</span>
                      </div>

                      <BentoTooltip
                        title={`${deity.name} • Hướng ${dirVal}`}
                        desc={`${deity.desc} ${deity.advice}`}
                        tagLabel={`Bấm để mở thẻ giải nghĩa ${deity.name}`}
                      />
                    </a>
                  ))}
                </div>
              </section>

              <section
                className="day-bento-card day-bento-card--grow"
                aria-labelledby="heading-solarterm"
              >
                <header className="day-bento-card__head">
                  <div>
                    <h2 className="day-bento-card__title" id="heading-solarterm">
                      Thông Tin Tiết Khí
                    </h2>
                    <p className="day-bento-card__sub" id="day-term-summary-sub">
                      Tiết {model.termRange.name} ({model.termRange.season}) —{" "}
                      {model.termRange.meaning}
                    </p>
                  </div>
                  <span className="day-bento-card__tag">24 Tiết Khí</span>
                </header>

                <div className="day-solarterm-grid" id="day-solarterm-grid">
                  {model.termBoxes.map((b) => (
                    <a
                      key={b.key}
                      href={model.monthHref}
                      onClick={(e) => handleModalLinkClick(e, { colType: "solarterm" })}
                      className={`day-solarterm-box${
                        b.isPrimary ? " day-solarterm-box--primary" : ""
                      } has-bento-tooltip`}
                      data-term-anim={model.termRange.animGroup || "wind"}
                    >
                      <span className="day-solarterm-box__card-bg" aria-hidden="true">
                        <img
                          src={model.termRange.iconPath}
                          alt=""
                          className="day-solarterm-box__watermark"
                        />
                      </span>

                      <div className="day-solarterm-box__top">
                        <span className="day-solarterm-box__icon-wrap">
                          <img src={model.termRange.iconPath} alt="" aria-hidden="true" />
                        </span>
                        <span className="day-solarterm-box__label">{b.label}</span>
                      </div>

                      <div className="day-solarterm-box__body">
                        <strong className="day-solarterm-box__val">{b.val}</strong>
                        <span className="day-solarterm-box__sub">{b.sub}</span>
                      </div>

                      <BentoTooltip
                        title={b.tipTitle}
                        desc={b.tipDesc}
                        tagLabel={`Bấm để mở thẻ giải nghĩa Tiết ${model.termRange.name}`}
                      />
                    </a>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {/* CẶP NGANG 2: GIỜ HOÀNG/HẮC ĐẠO + TRỰC/SAO (TRÁI) <-> KHỔNG MINH LỤC DIỆU (PHẢI) */}
          <div className="row day-page__pair-row">
            <div className="col-5 col-lg-12 day-page__pair-col">
              <div className="fengshui-hours day-page__hours-boxes">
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
                        <strong className="bento-tooltip__title">
                          ✦ Giờ Hoàng Đạo tốt cho ai?
                        </strong>
                        <span className="bento-tooltip__desc">
                          Đây là khung giờ cát lành chung theo Thiên thời trong ngày. Tuy nhiên,
                          người có tuổi Lục Xung với Địa Chi giờ đó vẫn nên thận trọng khi làm việc
                          đại sự. Rê chuột vào từng giờ bên dưới để xem tuổi hợp &amp; tuổi xung cụ
                          thể.
                        </span>
                        <span className="bento-tooltip__tag">
                          Bấm từng chip giờ để mở chi tiết
                        </span>
                      </span>
                    </button>
                  </div>
                  <div
                    className="fengshui-hours__list fengshui-hours__chips"
                    id="detail-good-hours"
                    role="group"
                    aria-label="6 khung Giờ Hoàng Đạo trong ngày"
                  >
                    {model.goodHourRows.map((rowData) => (
                      <DayHourChip
                        key={rowData.h.key}
                        rowData={rowData}
                        onOpenModal={setModalRequest}
                      />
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
                          Giờ Hắc Đạo mang sát khí chung nên tránh khởi sự việc lớn (động thổ, khai
                          trương, cưới hỏi). Với việc thường ngày, người có tuổi Tam Hợp hoặc Lục
                          Hợp với giờ đó vẫn dùng bình thường. Rê chuột từng giờ để kiểm tra tuổi
                          hợp/xung.
                        </span>
                        <span className="bento-tooltip__tag">
                          Bấm từng chip giờ để mở chi tiết
                        </span>
                      </span>
                    </button>
                  </div>
                  <div
                    className="fengshui-hours__list fengshui-hours__chips"
                    id="detail-bad-hours"
                    role="group"
                    aria-label="6 khung Giờ Hắc Đạo trong ngày"
                  >
                    {model.badHourRows.map((rowData, idx) => (
                      <DayHourChip
                        key={rowData.h.key}
                        rowData={rowData}
                        alignRight={idx % 2 === 1}
                        onOpenModal={setModalRequest}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="fengshui-card day-page__fill-card">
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
                        mansion.isGood
                          ? "fengshui-card__badge--good"
                          : "fengshui-card__badge--bad"
                      }`}
                      id="detail-star-badge"
                    >
                      {mansion.isGood ? "Kiết" : "Hung"}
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
                    <span>Tuổi hợp:</span>
                    <strong id="detail-age-good">{dayInfo.ageHarmony?.good || ""}</strong>
                  </div>
                  <div
                    className="fengshui-card__age-chip fengshui-card__age-chip--bad"
                    title={harmonySummaryTitle}
                  >
                    <span>Tuổi xung:</span>
                    <strong id="detail-age-bad">{dayInfo.ageHarmony?.bad || ""}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-7 col-lg-12 day-page__pair-col">
              <section
                className="day-bento-card day-bento-card--grow"
                aria-labelledby="heading-lucdieu"
              >
                <header className="day-bento-card__head">
                  <div>
                    <h2 className="day-bento-card__title" id="heading-lucdieu">
                      Khổng Minh Lục Diệu (12 Canh Giờ)
                    </h2>
                    <p className="day-bento-card__sub" id="day-lucdieu-summary">
                      Ngày {model.dayLucDieuObj.name} — {model.dayLucDieuObj.desc}
                    </p>
                  </div>
                  <span className="day-bento-card__badge" id="day-lucdieu-day-badge">
                    {model.dayLucDieuObj.name}
                  </span>
                </header>

                <div className="day-lucdieu-grid" id="day-lucdieu-grid">
                  {model.hours12Data.map((rowData) => (
                    <a
                      key={rowData.h.key}
                      href={rowData.kyMonHref}
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "lucdieu",
                          hourIdx: rowData.hIdx,
                        })
                      }
                      className={`day-lucdieu-cell ${
                        rowData.starObj.isGood
                          ? "day-lucdieu-cell--good"
                          : "day-lucdieu-cell--bad"
                      } has-bento-tooltip`}
                      data-lucdieu-slug={rowData.starObj.slug}
                    >
                      <span className="day-lucdieu-cell__card-bg" aria-hidden="true">
                        <img
                          src={rowData.starObj.icon}
                          alt=""
                          className="day-lucdieu-cell__watermark"
                        />
                      </span>

                      <div className="day-lucdieu-cell__head">
                        <strong className="day-lucdieu-cell__name">
                          {rowData.starObj.name}
                        </strong>
                        <img
                          src={rowData.starObj.icon}
                          alt=""
                          aria-hidden="true"
                          className="day-lucdieu-cell__icon"
                        />
                      </div>

                      <span className="day-lucdieu-cell__time">
                        Giờ {rowData.h.chi} ({rowData.h.short}h)
                      </span>

                      <span className="day-lucdieu-cell__harmony">
                        Hợp: <strong>{rowData.harmonyObj.good}</strong>
                      </span>

                      <BentoTooltip
                        title={`Sao ${rowData.starObj.name} • Giờ ${rowData.hCanChi}`}
                        desc={`${rowData.starObj.desc} Giờ thuộc ${rowData.elemShort}: Tốt cho người mệnh ${rowData.harmonyObj.good}, lưu ý mệnh ${rowData.harmonyObj.bad}.`}
                        tagLabel={`Bấm để xem luận giải cung ${rowData.starObj.name}`}
                      />
                    </a>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {/* CẶP NGANG 3: VIỆC NÊN LÀM & QUOTE + HỎI AI (TRÁI) <-> MẶT TRỜI 4 MIỀN (PHẢI) */}
          <div className="row day-page__pair-row">
            <div className="col-5 col-lg-12 day-page__pair-col">
              <div className="fengshui-card day-page__actions-card">
                <h2 className="fengshui-card__section-title">
                  Việc nên làm / Không nên làm
                </h2>

                <div className="fengshui-actions day-page__actions-grid">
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

                <blockquote
                  className="fengshui-quote day-page__quote-box"
                  id="detail-quote-box"
                >
                  <p className="fengshui-quote__text" id="detail-quote-text">
                    {activeHistoryItem?.quote || DEFAULT_QUOTE_TEXT}
                  </p>
                  <cite className="fengshui-quote__author" id="detail-quote-author">
                    {activeHistoryItem?.quoteAuthor || DEFAULT_QUOTE_AUTHOR}
                  </cite>
                </blockquote>

                <div className="fengshui-card__ai-footer">
                  <button
                    type="button"
                    className="ai-trigger-btn"
                    onClick={() => setIsAiOpen(true)}
                  >
                    <span className="ai-trigger-btn__dot" aria-hidden="true" />
                    <span>Hỏi AI luận sâu</span>
                  </button>

                  <NextLink href={model.monthHref} className="fengshui-card__seo-link">
                    <span>
                      Lịch Tháng {pad2(month)}/{year}
                    </span>
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </NextLink>
                </div>
              </div>
            </div>

            <div className="col-7 col-lg-12 day-page__pair-col">
              <section
                className="day-bento-card day-bento-card--grow day-page__sun-card"
                aria-labelledby="heading-sun"
              >
                <header className="day-bento-card__head">
                  <h2 className="day-bento-card__title" id="heading-sun">
                    Mặt Trời &amp; Độ Dài Ban Ngày
                  </h2>
                  <span className="day-bento-card__tag">Múi giờ UTC+7</span>
                </header>

                <div className="day-sun-summary">
                  <div className="day-sun-summary__pill">
                    <span>Ngày Dương lịch:</span>
                    <strong id="day-sun-date-label">{model.sunInfo.dateLabel}</strong>
                  </div>
                  <div className="day-sun-summary__pill">
                    <span>Độ dài ban ngày TB:</span>
                    <strong id="day-sun-length-label">
                      {model.sunInfo.dayLengthLabel}
                    </strong>
                  </div>
                </div>

                <div
                  className="day-sun-table"
                  role="table"
                  aria-label="Giờ mặt trời mọc và lặn theo 4 miền"
                >
                  <div className="day-sun-table__head" role="row">
                    <span className="day-sun-table__th" role="columnheader">
                      <img
                        src="/assets/icons/weather/region-compass.svg"
                        alt=""
                        aria-hidden="true"
                        className="day-sun-table__th-icon"
                      />
                      <span>Miền</span>
                    </span>
                    <span className="day-sun-table__th" role="columnheader">
                      <img
                        src="/assets/icons/weather/location-pin.svg"
                        alt=""
                        aria-hidden="true"
                        className="day-sun-table__th-icon"
                      />
                      <span>Địa điểm đại diện</span>
                    </span>
                    <span className="day-sun-table__th" role="columnheader">
                      <img
                        src="/assets/icons/weather/sun-rise.svg"
                        alt=""
                        aria-hidden="true"
                        className="day-sun-table__th-icon"
                      />
                      <span>Mọc</span>
                    </span>
                    <span className="day-sun-table__th" role="columnheader">
                      <img
                        src="/assets/icons/weather/sun-set.svg"
                        alt=""
                        aria-hidden="true"
                        className="day-sun-table__th-icon"
                      />
                      <span>Lặn</span>
                    </span>
                  </div>

                  <div className="day-sun-rows-wrap" id="day-sun-rows">
                    {model.sunInfo.rows.map((r) => (
                      <div key={r.region} className="day-sun-table__row" role="row">
                        <span className="day-sun-table__region" role="cell">
                          {r.region}
                        </span>
                        <span className="day-sun-table__place" role="cell">
                          {r.place}
                        </span>
                        <span className="day-sun-table__time" role="cell">
                          <img
                            src="/assets/icons/weather/sun-rise.svg"
                            alt=""
                            aria-hidden="true"
                            className="day-sun-table__time-icon"
                          />
                          <span>{r.riseStr}</span>
                        </span>
                        <span className="day-sun-table__time" role="cell">
                          <img
                            src="/assets/icons/weather/sun-set.svg"
                            alt=""
                            aria-hidden="true"
                            className="day-sun-table__time-icon"
                          />
                          <span>{r.setStr}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* ==================== TẦNG 2 (1 CỘT LỚN FULL-WIDTH 12 DÒNG) ==================== */}
        <section
          className="day-bento-card day-hourly-section"
          aria-labelledby="heading-hourly-detail"
        >
          <header className="day-hourly-section__header">
            <div>
              <h2 className="day-bento-card__title" id="heading-hourly-detail">
                Thông Tin Chi Tiết Theo 12 Giờ Trong Ngày
              </h2>
              <p className="day-bento-card__sub" id="day-bazi-pillars-note">
                Rê chuột vào từng mục để xem nhanh giải nghĩa hoặc bấm trực tiếp để mở thẻ luận giải
                chuyên sâu.
              </p>
            </div>

            <div
              className="segmented-control segmented-control--sm day-hourly-section__segmented"
              id="day-hour-filter"
              role="tablist"
              aria-label="Lọc danh sách 12 canh giờ"
              style={{
                "--seg-count": 3,
                "--seg-index": segIndex,
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={hourFilter === "all"}
                className={`segmented-control__item${
                  hourFilter === "all" ? " is-active" : ""
                }`}
                data-day-hour-filter="all"
                onClick={() => setHourFilter("all")}
              >
                <span className="day-hourly-section__tab-label">
                  Tất cả (12
                  <span className="day-hourly-section__tab-extra"> giờ</span>)
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={hourFilter === "good"}
                className={`segmented-control__item${
                  hourFilter === "good" ? " is-active" : ""
                }`}
                data-day-hour-filter="good"
                onClick={() => setHourFilter("good")}
              >
                <img
                  src="/assets/icons/fengshui/hoang-dao.svg"
                  alt=""
                  aria-hidden="true"
                  className="day-hourly-section__dao-icon"
                />
                <span className="day-hourly-section__tab-label">
                  <span className="day-hourly-section__tab-extra">Giờ </span>
                  Hoàng Đạo ({model.goodHourRows.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={hourFilter === "bad"}
                className={`segmented-control__item${
                  hourFilter === "bad" ? " is-active" : ""
                }`}
                data-day-hour-filter="bad"
                onClick={() => setHourFilter("bad")}
              >
                <img
                  src="/assets/icons/fengshui/hac-dao.svg"
                  alt=""
                  aria-hidden="true"
                  className="day-hourly-section__dao-icon"
                />
                <span className="day-hourly-section__tab-label">
                  <span className="day-hourly-section__tab-extra">Giờ </span>
                  Hắc Đạo ({model.badHourRows.length})
                </span>
              </button>
            </div>
          </header>

          <div className="day-hourly-table">
            <div className="day-hourly-table__head">
              <span>Canh Giờ</span>
              <span>Nạp Âm Ngũ Hành</span>
              <span>Khổng Minh Lục Diệu</span>
              <span>Bát Tự Ngũ Hành (Tứ Trụ)</span>
              <span>Linh Vật &amp; Quẻ Bát Quái</span>
            </div>

            <div
              className="day-hourly-slider-nav"
              id="day-hourly-slider-nav"
              aria-label="Điều hướng trượt 12 canh giờ trên di động"
            >
              <button
                type="button"
                className="day-hourly-slider-nav__btn"
                id="day-hourly-slide-prev"
                aria-label="Canh giờ trước"
                disabled={safeHourSlideIdx <= 0}
                onClick={() => stepHourSlide(-1)}
              >
                <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
              </button>

              <div
                className="day-hourly-slider-nav__status"
                id="day-hourly-slide-status"
                aria-live="polite"
              >
                <strong className="day-hourly-slider-nav__counter">
                  {visibleHourRows.length > 0
                    ? `${safeHourSlideIdx + 1} / ${visibleHourRows.length}`
                    : "0 / 0"}
                </strong>
                {activeSlideHour ? (
                  <span className="day-hourly-slider-nav__label">
                    • Giờ {activeSlideHour.h.chi} ({activeSlideHour.h.short}h)
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                className="day-hourly-slider-nav__btn"
                id="day-hourly-slide-next"
                aria-label="Canh giờ tiếp theo"
                disabled={safeHourSlideIdx >= visibleHourRows.length - 1}
                onClick={() => stepHourSlide(1)}
              >
                <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
              </button>
            </div>

            <div
              ref={hourlyListRef}
              className="day-hourly-table__list"
              id="day-hourly-list"
              onScroll={handleHourlyListScroll}
            >
              {model.hours12Data.map((rowData) => {
                const isDimmed =
                  hourFilter !== "all" && hourFilter !== rowData.fortuneKey;
                const daoIconPath = rowData.isHoangDao
                  ? "/assets/icons/fengshui/hoang-dao.svg"
                  : "/assets/icons/fengshui/hac-dao.svg";

                return (
                  <article
                    key={rowData.h.key}
                    className={`day-hour-row${isDimmed ? " is-dimmed" : ""}`}
                    data-hour-fortune={rowData.fortuneKey}
                  >
                    <a
                      href={rowData.kyMonHref}
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "time",
                          hourIdx: rowData.hIdx,
                        })
                      }
                      className="day-hour-row__col-link day-hour-row__col-time has-bento-tooltip"
                    >
                      <strong>{rowData.hCanChi}</strong>
                      <span>{rowData.h.range}</span>
                      <BentoTooltip
                        title={`Giờ ${rowData.hCanChi} (${rowData.h.range})`}
                        desc={`Sao ${rowData.hourStar.name} (${rowData.daoLabel}). Hợp tuổi ${rowData.branchRel.good}, xung tuổi ${rowData.branchRel.clash}.`}
                        tagLabel="Bấm để mở thẻ luận giải Canh Giờ"
                      />
                    </a>

                    <a
                      href={rowData.phiTinhHref}
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "napam",
                          hourIdx: rowData.hIdx,
                        })
                      }
                      className="day-hour-row__col-link day-hour-row__col-napam has-bento-tooltip"
                    >
                      <span className="day-hour-row__napam-icon-box">
                        <img
                          src={`/assets/icons/${rowData.elemIcon}`}
                          alt=""
                          aria-hidden="true"
                        />
                      </span>
                      <span className="day-hour-row__napam-info">
                        <strong>{rowData.hNapAm}</strong>
                        <small>
                          {rowData.elemShort} • Hợp: {rowData.harmonyObj.good}
                        </small>
                      </span>
                      <BentoTooltip
                        title={rowData.hNapAm}
                        desc={`${rowData.napAmObj.meaning} Rất tốt cho người mệnh ${rowData.harmonyObj.good}.`}
                        tagLabel="Bấm để mở thẻ giải nghĩa Nạp Âm"
                      />
                    </a>

                    <a
                      href={rowData.kyMonHref}
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "lucdieu",
                          hourIdx: rowData.hIdx,
                        })
                      }
                      className="day-hour-row__col-link day-hour-row__col-lucdieu has-bento-tooltip"
                    >
                      <span
                        className={`day-hour-row__badge ${
                          rowData.starObj.isGood
                            ? "day-hour-row__badge--good"
                            : "day-hour-row__badge--bad"
                        }`}
                        data-lucdieu-slug={rowData.starObj.slug}
                      >
                        <img src={rowData.starObj.icon} alt="" aria-hidden="true" />
                        <span>{rowData.starObj.name}</span>
                      </span>
                      <span className="day-hour-row__dao-sub">
                        <img
                          src={daoIconPath}
                          alt=""
                          aria-hidden="true"
                          className="day-hour-row__dao-icon"
                          data-dao-type={rowData.fortuneKey}
                        />
                        <span>
                          {rowData.isHoangDao ? "Giờ Hoàng Đạo" : "Giờ Hắc Đạo"}
                        </span>
                      </span>
                      <BentoTooltip
                        title={`Sao ${rowData.starObj.name}`}
                        desc={`${rowData.starObj.desc} ${rowData.starObj.advice}`}
                        tagLabel="Bấm để mở thẻ lời khuyên Lục Diệu"
                      />
                    </a>

                    <a
                      href={rowData.phiTinhHref}
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "wuxing",
                          hourIdx: rowData.hIdx,
                        })
                      }
                      className="day-hour-row__col-link day-hour-row__col-wuxing has-bento-tooltip"
                    >
                      <WuXingMiniSvg
                        activeElements={rowData.activeElements}
                        hourElementKey={rowData.hourElementKey}
                        isLarge={false}
                      />
                      <BentoTooltip
                        title={`Ngũ Hành Tứ Trụ Giờ ${rowData.hCanChi}`}
                        desc={`Hội tụ (Sáng): ${rowData.activeNames} • Đang khuyết (Chìm): ${rowData.missingNames}.`}
                        tagLabel="Bấm để mở biểu đồ Bát Tự Tứ Trụ"
                      />
                    </a>

                    <a
                      href="/kinh-dich"
                      onClick={(e) =>
                        handleModalLinkClick(e, {
                          colType: "bagua",
                          hourIdx: rowData.hIdx,
                        })
                      }
                      className="day-hour-row__col-link day-hour-row__col-bagua has-bento-tooltip"
                    >
                      <span className="day-hour-row__bagua-ring">
                        <img
                          src={`/assets/icons/zodiac/${rowData.h.icon}`}
                          alt=""
                          aria-hidden="true"
                        />
                      </span>
                      <span className="day-hour-row__bagua-text">
                        <strong>Quẻ {rowData.baguaName}</strong>
                        <small>Hướng {rowData.baguaDir}</small>
                      </span>
                      <BentoTooltip
                        title={`Quẻ ${rowData.baguaName} • Hướng ${rowData.baguaDir}`}
                        desc={`${rowData.h.baguaDesc} (${rowData.h.animalName}).`}
                        tagLabel="Bấm để mở thẻ phương vị Bát Quái"
                      />
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* TƯ LIỆU LỊCH SỬ NGÀY NÀY NĂM XƯA */}
        {onThisDaySlot ? (
          <div id="on-this-day-anchor" style={{ marginTop: "2.4rem" }}>
            {onThisDaySlot}
          </div>
        ) : null}

        {bottomAdSlot ? (
          <div style={{ marginTop: "2rem" }}>{bottomAdSlot}</div>
        ) : null}

        {/* Lưu ý tham khảo văn hóa & tranh minh họa AI */}
        <aside
          className="page-disclaimer"
          aria-label="Lưu ý tham khảo văn hóa và bản quyền"
        >
          <p className="page-disclaimer__text">
            <strong>Lưu ý tham khảo &amp; văn hóa:</strong> Các chỉ số Can Chi, Trực, Nhị Thập Bát
            Tú, Giờ Hoàng Đạo/Hắc Đạo, Bát Tự, Tử Vi và Ngũ Hành trên hệ thống chỉ mang tính chất{" "}
            <strong>tham khảo văn hóa – dân gian và nghiên cứu lịch sử</strong>, không cổ súy mê tín
            dị đoan và không thay thế tư vấn chuyên môn. Ảnh bìa phong cách thủy mặc là tranh minh
            họa AI tái hiện tư liệu lịch sử.
          </p>
        </aside>
      </div>

      {/* ==================== BENTO MODAL QUICK-VIEW GIẢI NGHĨA THUẬT NGỮ ==================== */}
      <div
        className="day-term-modal"
        id="day-term-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-term-modal-title"
        hidden={!modalPayload}
      >
        <div
          className="day-term-modal__backdrop"
          id="day-term-modal-backdrop"
          aria-hidden="true"
          onClick={() => setModalRequest(null)}
        />

        {modalPayload ? (
          <div className="day-term-modal__dialog" role="document">
            <header className="day-term-modal__header">
              <div className="day-term-modal__title-group">
                <span className="day-term-modal__category" id="day-term-modal-category">
                  {modalPayload.category}
                </span>
                <h3 className="day-term-modal__title" id="day-term-modal-title">
                  {modalPayload.title}
                </h3>
              </div>

              <button
                ref={closeModalBtnRef}
                type="button"
                className="day-term-modal__close"
                id="day-term-modal-close"
                aria-label="Đóng hộp thoại giải nghĩa"
                title="Đóng (Esc)"
                onClick={() => setModalRequest(null)}
              >
                <i className="ui-ico ui-ico--close" aria-hidden="true" />
              </button>
            </header>

            <div className="day-term-modal__body">
              <div
                className={`day-term-modal__visual${
                  modalPayload.isZodiacFiltered ? " is-zodiac-filtered" : ""
                }`}
                id="day-term-modal-visual"
                data-dir-code={modalPayload.dirCode || undefined}
                data-term-anim={modalPayload.termAnim || undefined}
                data-lucdieu-slug={modalPayload.lucdieuSlug || undefined}
                data-modal-kind={modalPayload.modalKind || undefined}
              >
                {modalPayload.visualType === "wuxing" ? (
                  <WuXingMiniSvg
                    activeElements={modalPayload.activeElements}
                    hourElementKey={modalPayload.hourElementKey}
                    isLarge={true}
                  />
                ) : (
                  <>
                    <img src={modalPayload.iconSrc} alt="" />
                    <strong>{modalPayload.iconLabel}</strong>
                  </>
                )}
              </div>

              <div className="day-term-modal__content">
                <div className="day-term-modal__meta-pills" id="day-term-modal-pills">
                  {modalPayload.pills.map((pill) => (
                    <span
                      key={pill.text}
                      className={`day-term-modal__pill${
                        pill.highlight ? " day-term-modal__pill--highlight" : ""
                      }`}
                    >
                      {pill.iconSrc ? <img src={pill.iconSrc} alt="" /> : null}
                      <span>{pill.text}</span>
                    </span>
                  ))}
                </div>

                <div className="day-term-modal__box">
                  <h4 className="day-term-modal__box-title">
                    Ý nghĩa &amp; Bản chất Cổ học
                  </h4>
                  <p className="day-term-modal__desc" id="day-term-modal-desc">
                    {modalPayload.desc}
                  </p>
                </div>

                <div className="day-term-modal__box day-term-modal__box--advice">
                  <h4 className="day-term-modal__box-title">
                    Lời khuyên ứng dụng &amp; Bản mệnh phù hợp
                  </h4>
                  <p className="day-term-modal__advice" id="day-term-modal-advice">
                    {modalPayload.advice}
                  </p>
                </div>
              </div>
            </div>

            <footer className="day-term-modal__footer">
              <button
                type="button"
                className="btn day-term-modal__btn-close"
                id="day-term-modal-cancel"
                onClick={() => setModalRequest(null)}
              >
                Đóng lại
              </button>

              <NextLink
                href={modalPayload.seoHref}
                className="btn day-term-modal__btn-seo"
                id="day-term-modal-seo-link"
                onClick={() => setModalRequest(null)}
              >
                <span id="day-term-modal-seo-label">{modalPayload.seoLabel}</span>
                <span aria-hidden="true">
                  <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                </span>
              </NextLink>
            </footer>
          </div>
        ) : null}
      </div>

      <ShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        badge={sharePayload.badge}
        url={sharePayload.url}
        title={sharePayload.title}
        shareText={sharePayload.shareText}
      />

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="bazi"
        contextTitle={`Thời vận ngày ${pad2(dayInfo.sDay)}/${pad2(dayInfo.sMonth)}/${dayInfo.sYear} (${dayInfo.dayCanChi})`}
        contextSummary={`Âm lịch ${pad2(dayInfo.lunarDay)}/${pad2(dayInfo.lunarMonth)} • Tiết ${dayInfo.solarTerm} • Trực ${dayInfo.trucObj?.name || ""}`}
        contextInput={{
          targetDate: isoDate,
          ...(isAuthenticated && user?.birthDate ? { useMyProfile: true } : {}),
        }}
      />
    </div>
  );
}

export default DayDetailView;
