"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AppLink as Link,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import {
  ArticleTtsBar,
  BentoModal,
  ConverterModal,
  ShareModal,
  SlidingPills,
} from "@/components/bento/index.js";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import {
  DEFAULT_CAT,
  DEFAULT_COVER_IMG,
  DEFAULT_SUB,
  SUB_NAV_MAP,
  UTILITY_CATEGORIES,
  normalizeUtilitySelection,
  resolveUtilityRoute,
} from "../utils/utilCore.js";
import ClockPanel from "../components/ClockPanel.jsx";
import ConverterPanel from "../components/ConverterPanel.jsx";
import SolarTermsPanel from "../components/SolarTermsPanel.jsx";
import DateDiffPanel from "../components/DateDiffPanel.jsx";
import IChingPanel from "../components/IChingPanel.jsx";
import TarotPanel from "../components/TarotPanel.jsx";
import NumerologyPanel from "../components/NumerologyPanel.jsx";
import CardLightbox from "../components/CardLightbox.jsx";
import HistoryPanel from "../components/HistoryPanel.jsx";
import HoroscopePanel from "../components/HoroscopePanel.jsx";
import BiorhythmPanel from "../components/BiorhythmPanel.jsx";
import FengShuiToolsPanel from "../components/FengShuiToolsPanel.jsx";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * UtilitiesView — Trung tâm Tiện Ích Vạn Niên Đa Năng (/tien-ich) khớp 1:1 utilities.html & _util-base.scss:
 * - Header Bento 2 tầng: Brand row + Modal Đổi Ngày + Hamburger Mobile + Primary Navbar 10 mục trượt mượt + Sub-Navbar SlidingPills.
 * - Đồng bộ 2 chiều với URL Query (?tab=...&tool=...&term=...) và hash legacy (#cat/sub).
 * - Hoàn thiện 10/10 chuyên mục: Đồng hồ, Đổi ngày, 24 Tiết Khí, Tính thời gian (3D-1),
 *   Kinh Dịch & Tarot, Thần số học (3D-2), Ngày Này Năm Xưa, 12 Cung Hoàng Đạo, Nhịp sinh học & Từ điển Cổ học (3D-3).
 */
export function UtilitiesView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [anchorParts, setAnchorParts] = useState(() => readSsrAnchoredVietnamParts());

  // Đồng bộ ngày thực tế sau mount (chống Hydration Error #418)
  useEffect(() => {
    const liveParts = getVietnamDateParts();
    setAnchorParts((prev) =>
      prev.isoDate === liveParts.isoDate && prev.hour === liveParts.hour ? prev : liveParts
    );
  }, []);

  const routeFromQuery = useMemo(
    () => resolveUtilityRoute(searchParams, ""),
    [searchParams]
  );

  const [hashRouteOverride, setHashRouteOverride] = useState(null);

  const activeCat = hashRouteOverride?.cat || routeFromQuery.cat;
  const activeSub = hashRouteOverride?.cat ? hashRouteOverride.sub : routeFromQuery.sub;
  const activeHighlight = hashRouteOverride?.highlight || routeFromQuery.highlight || "";

  // Hỗ trợ hash legacy (#clock/timer, #datediff/add, #converter...) trên client
  useEffect(() => {
    const syncHash = () => {
      if (typeof window === "undefined" || !window.location.hash) {
        setHashRouteOverride(null);
        return;
      }
      const parsed = resolveUtilityRoute(searchParams, window.location.hash);
      if (parsed.hasExplicitUrl) {
        setHashRouteOverride(parsed);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [searchParams]);

  const handleSelectRoute = useCallback(
    (nextCatKey, nextSubKey = "") => {
      const normalized = normalizeUtilitySelection(nextCatKey, nextSubKey);
      setHashRouteOverride(null);
      setIsMobileMenuOpen(false);

      if (typeof window !== "undefined" && window.location.hash) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`
        );
      }

      const nextParams = new URLSearchParams();
      const isDefault =
        normalized.cat === DEFAULT_CAT && normalized.sub === DEFAULT_SUB;
      if (!isDefault) {
        nextParams.set("tab", normalized.cat);
        if (normalized.sub) {
          nextParams.set("tool", normalized.sub);
        }
      }
      setSearchParams(nextParams, { replace: true, scroll: false });
    },
    [setSearchParams]
  );

  // ==================== HEADER STICKY, MOBILE MENU & PRIMARY NAV SLIDING INDICATOR ====================
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [detailModal, setDetailModal] = useState(null);
  const [lightboxPayload, setLightboxPayload] = useState(null);
  const [sharePayload, setSharePayload] = useState(null);

  const navListRef = useRef(null);
  const navLinkRefs = useRef(new Map());
  const dragStateRef = useRef({
    isDown: false,
    isDragged: false,
    startX: 0,
    scrollLeft: 0,
  });

  const [navIndicator, setNavIndicator] = useState({
    left: 0,
    width: 0,
    ready: false,
    instant: true,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  const measurePrimaryIndicator = useCallback(
    ({ instant = false } = {}) => {
      if (typeof window === "undefined") return;
      const list = navListRef.current;
      if (!list || window.innerWidth <= 767) {
        setNavIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }

      const activeLink = navLinkRefs.current.get(activeCat);
      if (!activeLink) return;

      const listRect = list.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      if (!linkRect.width) return;

      const left = linkRect.left - listRect.left + list.scrollLeft;
      const width = linkRect.width;

      setNavIndicator((prev) => ({
        left,
        width,
        ready: true,
        instant: instant || !prev.ready,
      }));
    },
    [activeCat]
  );

  useIsomorphicLayoutEffect(() => {
    const activeLink = navLinkRefs.current.get(activeCat);
    if (activeLink && typeof window !== "undefined" && window.innerWidth > 767) {
      activeLink.scrollIntoView?.({ inline: "nearest", block: "nearest", behavior: "smooth" });
    }
    const rafId = window.requestAnimationFrame(() => measurePrimaryIndicator({ instant: false }));
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCat, measurePrimaryIndicator]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onResize = () => measurePrimaryIndicator({ instant: true });
    window.addEventListener("resize", onResize);
    document.fonts?.ready?.then(() => measurePrimaryIndicator({ instant: true }));
    return () => window.removeEventListener("resize", onResize);
  }, [measurePrimaryIndicator]);

  const handleNavMouseDown = (e) => {
    if (e.button !== 0 || !navListRef.current) return;
    dragStateRef.current = {
      isDown: true,
      isDragged: false,
      startX: e.pageX - navListRef.current.offsetLeft,
      scrollLeft: navListRef.current.scrollLeft,
    };
  };

  const handleNavMouseMove = (e) => {
    const state = dragStateRef.current;
    const slider = navListRef.current;
    if (!state.isDown || !slider) return;
    const x = e.pageX - slider.offsetLeft;
    const walk = (x - state.startX) * 1.6;
    if (Math.abs(walk) > 6) {
      state.isDragged = true;
      slider.classList.add("is-dragging");
      e.preventDefault();
      slider.scrollLeft = state.scrollLeft - walk;
    }
  };

  const stopNavDrag = () => {
    dragStateRef.current.isDown = false;
    window.setTimeout(() => {
      navListRef.current?.classList.remove("is-dragging");
    }, 40);
  };

  const subItems = SUB_NAV_MAP[activeCat] || [];
  const subPillOptions = useMemo(
    () => subItems.map((item) => ({ value: item.id, label: item.label })),
    [subItems]
  );

  const openShareFromDetail = () => {
    if (!detailModal) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://lichphongthuy.vn";
    const targetUrl = detailModal.actionTo
      ? `${origin}${detailModal.actionTo}`
      : typeof window !== "undefined"
        ? window.location.href
        : `${origin}/tien-ich`;

    setSharePayload({
      title: detailModal.title || "Tiện Ích Vạn Niên — Lịch Phong Thủy",
      text: detailModal.desc || detailModal.advice || "",
      url: targetUrl,
    });
  };

  return (
    <div
      className="util-page"
      data-active-cat={activeCat}
      data-active-sub={activeSub}
    >
      <div className="container">
        {/* ==================== HEADER & BENTO DUAL-NAVBAR 2 TẦNG ==================== */}
        <header
          className={`util-header${isScrolled ? " util-header--scrolled" : ""}`}
          id="util-sticky-header"
        >
          <div className="util-header__top-card">
            {/* Tầng Brand & Cụm nút thao tác nhanh */}
            <div className="util-header__brand-row">
              <Link
                to="/tien-ich"
                className="util-header__brand-link"
                aria-label="Trung tâm Tiện ích Vạn Niên - Trang chính"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute(DEFAULT_CAT, DEFAULT_SUB);
                }}
              >
                <span className="util-header__logo-box">
                  <img
                    src="/assets/icons/utilities.svg"
                    alt=""
                    aria-hidden="true"
                    className="util-header__logo-img icon"
                  />
                </span>
                <div className="util-header__title-group">
                  <span className="util-header__eyebrow">
                    Tổ Hợp 10 Công Cụ Cổ Học &amp; Đời Sống
                  </span>
                  <h1 className="util-header__title">Tiện Ích Vạn Niên Đa Năng</h1>
                </div>
              </Link>

              <div className="util-header__actions">
                <button
                  type="button"
                  className="btn util-header__modal-trigger"
                  id="util-open-modal-btn"
                  aria-label="Mở hộp thoại Đổi Ngày Âm Dương"
                  aria-haspopup="dialog"
                  aria-controls="converter-modal"
                  title="Mở hộp thoại Đổi Ngày Âm Dương toàn màn hình"
                  onClick={() => setIsConverterOpen(true)}
                >
                  <img src="/assets/icons/sparkle.svg" alt="" aria-hidden="true" className="icon" />
                  <span>Mở Modal Đổi Ngày</span>
                </button>

                <button
                  type="button"
                  className={`util-header__burger${isMobileMenuOpen ? " is-active" : ""}`}
                  id="util-burger-btn"
                  aria-label="Mở danh mục 10 công cụ tiện ích"
                  aria-expanded={isMobileMenuOpen}
                  aria-controls="util-primary-nav"
                  onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                >
                  <span className="util-header__burger-bar" aria-hidden="true" />
                  <span className="util-header__burger-bar" aria-hidden="true" />
                  <span className="util-header__burger-bar" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* TẦNG 1: PRIMARY UTILITY NAVBAR (10 CHUYÊN MỤC) */}
            <div className="util-primary-nav-shell">
              <button
                type="button"
                className="util-primary-nav__step"
                id="util-nav-prev"
                aria-label="Cuộn danh mục sang trái"
                title="Cuộn trái"
                onClick={() => navListRef.current?.scrollBy({ left: -260, behavior: "smooth" })}
              >
                <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
              </button>

              <nav
                className={`util-primary-nav${isMobileMenuOpen ? " is-open" : ""}`}
                id="util-primary-nav"
                aria-label="Danh mục 10 tiện ích vạn niên"
              >
                <ul
                  ref={navListRef}
                  className={`util-primary-nav__list${navIndicator.ready ? " has-indicator" : ""}`}
                  id="util-primary-nav-list"
                  onMouseDown={handleNavMouseDown}
                  onMouseMove={handleNavMouseMove}
                  onMouseUp={stopNavDrag}
                  onMouseLeave={stopNavDrag}
                >
                  {navIndicator.ready ? (
                    <span
                      id="util-primary-nav-indicator"
                      className={`util-primary-nav__indicator is-ready${
                        navIndicator.instant ? " is-instant" : ""
                      }`}
                      aria-hidden="true"
                      style={{
                        width: `${navIndicator.width}px`,
                        transform: `translate3d(${navIndicator.left}px, 0, 0)`,
                      }}
                    />
                  ) : null}

                  {UTILITY_CATEGORIES.map((cat) => {
                    const isMatch = cat.id === activeCat;
                    const defaultSub = SUB_NAV_MAP[cat.id]?.[0]?.id || "";
                    const targetHref =
                      cat.id === DEFAULT_CAT && defaultSub === DEFAULT_SUB
                        ? "/tien-ich"
                        : defaultSub
                          ? `/tien-ich?tab=${cat.id}&tool=${defaultSub}`
                          : `/tien-ich?tab=${cat.id}`;

                    return (
                      <li key={cat.id} className="util-primary-nav__item">
                        <Link
                          ref={(node) => {
                            if (node) navLinkRefs.current.set(cat.id, node);
                            else navLinkRefs.current.delete(cat.id);
                          }}
                          to={targetHref}
                          className={`util-primary-nav__link${isMatch ? " is-active" : ""}`}
                          aria-current={isMatch ? "page" : undefined}
                          data-util-cat={cat.id}
                          onClick={(e) => {
                            if (dragStateRef.current.isDragged) {
                              e.preventDefault();
                              dragStateRef.current.isDragged = false;
                              return;
                            }
                            e.preventDefault();
                            handleSelectRoute(cat.id);
                          }}
                        >
                          <span className="util-primary-nav__icon-box" aria-hidden="true">
                            <img
                              src={cat.icon}
                              alt=""
                              className={`util-primary-nav__icon${
                                cat.isFilteredIcon ? " util-primary-nav__icon--filtered" : " icon"
                              }`}
                            />
                          </span>
                          <span>{cat.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <button
                type="button"
                className="util-primary-nav__step"
                id="util-nav-next"
                aria-label="Cuộn danh mục sang phải"
                title="Cuộn phải"
                onClick={() => navListRef.current?.scrollBy({ left: 260, behavior: "smooth" })}
              >
                <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* TẦNG 2: SEGMENTED SUB-NAVBAR (SLIDING PILLS) */}
          <div className="util-header__sub-bar" id="util-subnav-bar" hidden={subItems.length === 0}>
            {subItems.length > 0 ? (
              <nav className="util-sub-nav" aria-label="Chế độ công cụ con">
                <SlidingPills
                  key={activeCat}
                  value={activeSub}
                  onChange={(nextSub) => handleSelectRoute(activeCat, nextSub)}
                  options={subPillOptions}
                  ariaLabel="Chọn công cụ con"
                  className="util-sub-nav__segmented"
                  idPrefix={`util-sub-${activeCat}`}
                />
              </nav>
            ) : null}
          </div>
        </header>

        {/* Lớp phủ mờ khi mở menu tiện ích trên Mobile */}
        <div
          className={`util-mobile-backdrop${isMobileMenuOpen ? " is-active" : ""}`}
          id="util-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setIsMobileMenuOpen(false)}
        />

        {/* ==================== WORKSPACE HIỂN THỊ CÔNG CỤ ==================== */}
        <div className="util-workspace">
          {activeCat === "clock" ? (
            <ClockPanel
              activeSub={activeSub}
              isActive={activeCat === "clock"}
              anchorParts={anchorParts}
            />
          ) : activeCat === "converter" ? (
            <ConverterPanel
              anchorParts={anchorParts}
              onOpenDetailModal={setDetailModal}
            />
          ) : activeCat === "solarterm" ? (
            <SolarTermsPanel
              anchorParts={anchorParts}
              highlightTerm={activeHighlight}
              onOpenDetailModal={setDetailModal}
            />
          ) : activeCat === "datediff" ? (
            <DateDiffPanel activeSub={activeSub} anchorParts={anchorParts} />
          ) : activeCat === "divination" ? (
            activeSub === "tarot" ? (
              <TarotPanel
                onOpenDetailModal={setDetailModal}
                onOpenLightbox={setLightboxPayload}
              />
            ) : (
              <IChingPanel
                onOpenDetailModal={setDetailModal}
                onOpenLightbox={setLightboxPayload}
              />
            )
          ) : activeCat === "numerology" ? (
            <NumerologyPanel
              activeSub={activeSub}
              anchorParts={anchorParts}
              onOpenDetailModal={setDetailModal}
              onOpenLightbox={setLightboxPayload}
            />
          ) : activeCat === "history" ? (
            <HistoryPanel
              anchorParts={anchorParts}
              initialMonth={routeFromQuery.historyMonth}
              initialDay={routeFromQuery.historyDay}
              onOpenDetailModal={setDetailModal}
            />
          ) : activeCat === "horoscope" ? (
            <HoroscopePanel
              anchorParts={anchorParts}
              onOpenDetailModal={setDetailModal}
            />
          ) : activeCat === "biorhythm" ? (
            <BiorhythmPanel
              anchorParts={anchorParts}
              onOpenDetailModal={setDetailModal}
            />
          ) : (
            <FengShuiToolsPanel
              activeSub={activeSub}
              highlightTerm={activeHighlight}
              onSelectSub={(nextSub) => handleSelectRoute("fengshui", nextSub)}
              onOpenDetailModal={setDetailModal}
            />
          )}
        </div>
      </div>

      {/* HỘP THOẠI ĐỔI NGÀY ÂM DƯƠNG TOÀN MÀN HÌNH */}
      <ConverterModal open={isConverterOpen} onClose={() => setIsConverterOpen(false)} />

      {/* SINGLETON BENTO MODAL DÙNG CHUNG CHO CÁC THẺ TIỆN ÍCH */}
      <BentoModal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        category={detailModal?.category || "Tiện Ích Vạn Niên"}
        title={detailModal?.title || "Chi tiết"}
        visual={detailModal?.visual || null}
        metaPills={(detailModal?.pills || []).map((label, idx) => ({
          label,
          highlight: idx === 0,
        }))}
        maxWidth="78rem"
        footer={
          <>
            <button
              type="button"
              className="btn day-term-modal__btn-close"
              onClick={() => setDetailModal(null)}
            >
              Đóng lại
            </button>
            <button
              type="button"
              className="btn day-term-modal__btn-close day-term-modal__btn-share"
              aria-haspopup="dialog"
              title="Chia sẻ nội dung này qua mạng xã hội hoặc sao chép liên kết"
              onClick={openShareFromDetail}
            >
              <i className="ui-ico ui-ico--share" aria-hidden="true" />
              <span>Chia sẻ</span>
            </button>
            {detailModal?.actionTo ? (
              <Link
                to={detailModal.actionTo}
                className="btn day-term-modal__btn-seo"
                onClick={() => setDetailModal(null)}
              >
                <span>{detailModal.actionLabel || "Xem chi tiết"}</span>
                <span aria-hidden="true">
                  <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                </span>
              </Link>
            ) : null}
          </>
        }
      >
        {detailModal ? (
          <>
            {detailModal.mediaCover ? (
              <div className="util-modal-media util-modal-media--inline">
                <img
                  src={detailModal.mediaCover}
                  alt={detailModal.mediaAlt || detailModal.title || ""}
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fbApplied) return;
                    e.currentTarget.dataset.fbApplied = "1";
                    e.currentTarget.src = DEFAULT_COVER_IMG;
                  }}
                />
              </div>
            ) : null}
            {detailModal.customVisualNode ? (
              <div className="util-modal-custom-visual">{detailModal.customVisualNode}</div>
            ) : null}
            {detailModal.enableTts ? (
              <ArticleTtsBar
                compact
                elevated
                title={detailModal.title || "Luận giải thẻ bài"}
                text={buildReadableNarration([
                  detailModal.title,
                  { heading: detailModal.box1Title || "Ý nghĩa chi tiết", text: detailModal.desc },
                  detailModal.advice
                    ? {
                        heading: detailModal.box2Title || "Lời khuyên ứng dụng",
                        text: detailModal.advice,
                      }
                    : null,
                ])}
                label="Nghe luận giải thẻ bài"
                sourceKey={`modal-${detailModal.category || ""}-${detailModal.title || ""}`}
              />
            ) : null}
            <div className="day-term-modal__box">
              <h4 className="day-term-modal__box-title">
                {detailModal.box1Title || "Ý nghĩa & Nội dung chi tiết"}
              </h4>
              <p className="day-term-modal__desc">{detailModal.desc}</p>
            </div>
            {detailModal.advice ? (
              <div className="day-term-modal__box day-term-modal__box--advice">
                <h4 className="day-term-modal__box-title">
                  {detailModal.box2Title || "Lời khuyên ứng dụng & Ghi chú"}
                </h4>
                <p className="day-term-modal__advice">{detailModal.advice}</p>
              </div>
            ) : null}
            {Array.isArray(detailModal.relatedFigures) && detailModal.relatedFigures.length > 0 ? (
              <div className="util-modal-figures">
                <span className="util-modal-figures__label">Hồ sơ Danh Nhân liên quan:</span>
                <div className="util-modal-figures__list">
                  {detailModal.relatedFigures.map((fig) => (
                    <Link
                      key={fig.slug}
                      to={fig.href}
                      className="util-modal-figures__chip"
                      onClick={() => setDetailModal(null)}
                    >
                      Hồ sơ: {fig.name} →
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </BentoModal>

      {/* SHARE MODAL DÙNG CHUNG */}
      <ShareModal
        open={Boolean(sharePayload)}
        onClose={() => setSharePayload(null)}
        url={sharePayload?.url}
        title={sharePayload?.title}
        text={sharePayload?.text}
      />

      {/* LIGHTBOX PHÓNG TO LÁ BÀI DÙNG CHUNG (KINH DỊCH / TAROT / THẦN SỐ HỌC) */}
      <CardLightbox
        open={Boolean(lightboxPayload)}
        src={lightboxPayload?.src}
        alt={lightboxPayload?.alt}
        caption={lightboxPayload?.caption}
        reversed={Boolean(lightboxPayload?.reversed)}
        onClose={() => setLightboxPayload(null)}
      />
    </div>
  );
}

export default UtilitiesView;
