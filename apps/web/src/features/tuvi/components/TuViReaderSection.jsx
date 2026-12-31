"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TuViNarrator } from "../utils/tuvi-narrator.js";

const svgCache = new Map();

function fetchSanitizedSvg(url) {
  if (svgCache.has(url)) return svgCache.get(url);
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
  const promise = fetch(url, controller ? { signal: controller.signal } : undefined)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    })
    .then((raw) => {
      const cleaned = raw.replace(/@import\s+url\([^)]+\)\s*;?/gi, "");
      const doc = new DOMParser().parseFromString(cleaned, "image/svg+xml");
      if (doc.querySelector("parsererror")) throw new Error("SVG parse error");
      const root = doc.documentElement;
      if (!root || root.tagName.toLowerCase() !== "svg") throw new Error("Invalid SVG root");
      root.querySelectorAll("script").forEach((s) => s.remove());
      root.classList.add("tuvi-svg");
      return root.outerHTML;
    })
    .catch((err) => {
      svgCache.delete(url);
      throw err;
    })
    .finally(() => {
      if (timer) clearTimeout(timer);
    });
  svgCache.set(url, promise);
  return promise;
}

function autoFitSvgText(containerEl) {
  const svgEl = containerEl?.querySelector?.("svg");
  if (!svgEl) return;
  svgEl.querySelectorAll(".fit-pill-text, .fit-stats-text").forEach((textEl) => {
    const maxW = Number(textEl.getAttribute("data-max-w")) || 0;
    if (maxW <= 0 || typeof textEl.getComputedTextLength !== "function") return;
    if (!textEl.dataset.baseFontSize) {
      textEl.dataset.baseFontSize = textEl.getAttribute("font-size") || "12";
    }
    const baseSize = Number(textEl.dataset.baseFontSize) || 12;
    textEl.setAttribute("font-size", String(baseSize));
    textEl.removeAttribute("textLength");
    textEl.removeAttribute("lengthAdjust");

    const measured = textEl.getComputedTextLength();
    if (measured > maxW) {
      const scaled = Math.max(7.2, baseSize * (maxW / measured));
      textEl.setAttribute("font-size", scaled.toFixed(2));
      if (textEl.getComputedTextLength() > maxW) {
        textEl.setAttribute("textLength", String(maxW));
        textEl.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    }
  });
}

function HeroStarCard({ stars, activeIdx, onSelectStar }) {
  const activeStar = stars[activeIdx] || stars[0];
  const tiltRef = useRef(null);
  const [svgMarkup, setSvgMarkup] = useState("");
  const [loadError, setLoadError] = useState(false);

  const svgSrc = useMemo(
    () => TuViNarrator.getCardSvgSrc(activeStar?.id || "vo_chinh_dieu"),
    [activeStar?.id]
  );

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);

    fetchSanitizedSvg(svgSrc)
      .then((markup) => {
        if (!cancelled) {
          setSvgMarkup(markup);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSvgMarkup("");
          setLoadError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [svgSrc]);

  useEffect(() => {
    if (!svgMarkup || !tiltRef.current) return;
    autoFitSvgText(tiltRef.current);
    let active = true;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active && tiltRef.current) {
          autoFitSvgText(tiltRef.current);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [svgMarkup]);

  const handleMouseMove = (e) => {
    const el = tiltRef.current;
    if (!el || typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const canHover = window.matchMedia?.("(hover: hover)")?.matches;
    if (reduced || !canHover) return;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty("--tilt-x", `${((0.5 - py) * 11).toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${((px - 0.5) * 13).toFixed(2)}deg`);
    el.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
  };

  const handleMouseLeave = () => {
    const el = tiltRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.querySelector("svg.tuvi-svg")?.classList.remove("is-hovered");
  };

  const toggleAstrolabe = () => {
    tiltRef.current?.querySelector("svg.tuvi-svg")?.classList.toggle("is-hovered");
  };

  const slug = TuViNarrator.getCardSlug(activeStar?.id || "vo_chinh_dieu");

  return (
    <div className="tuvi-hero-card">
      <div className="tuvi-hero-card__stage">
        {svgMarkup ? (
          <div
            ref={tiltRef}
            className="tuvi-hero-card__tilt"
            id="tuvi-hero-card-tilt"
            role="button"
            tabIndex={0}
            aria-label={`Thẻ sao ${activeStar?.name || "Chính Tinh"}, rê chuột hoặc chạm để bật hiệu ứng`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={toggleAstrolabe}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleAstrolabe();
              }
            }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div
            ref={tiltRef}
            className="tuvi-hero-card__tilt"
            id="tuvi-hero-card-tilt"
            role="button"
            tabIndex={0}
            aria-label={`Thẻ sao ${activeStar?.name || "Chính Tinh"}, rê chuột hoặc chạm để bật hiệu ứng`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={toggleAstrolabe}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleAstrolabe();
              }
            }}
          >
            <div className="tuvi-hero-card__fallback">
              <strong>{String(activeStar?.name || "Chính Tinh").toUpperCase()}</strong>
              <span>
                {activeStar?.brightnessLabel
                  ? `Trạng thái: ${activeStar.brightnessLabel}`
                  : "Thẻ Sao Chủ Mệnh"}
              </span>
              {loadError ? (
                <small>Thiếu thẻ SVG tại /assets/images/tuvi-cards/{slug}.svg</small>
              ) : (
                <small>Tử Vi Nam Phái • Chủ Mệnh</small>
              )}
            </div>
          </div>
        )}
      </div>

      {stars.length > 1 ? (
        <div
          className="tuvi-hero-card__switcher"
          role="group"
          aria-label="Chuyển giữa các Chính Tinh đồng cung tại Mệnh"
        >
          {stars.map((st, idx) => {
            const isAct = idx === activeIdx;
            return (
              <button
                key={st.id || idx}
                type="button"
                className={`tuvi-hero-card__switch-btn${isAct ? " is-active" : ""}`}
                aria-pressed={isAct}
                onClick={() => onSelectStar(idx)}
              >
                {st.name}
              </button>
            );
          })}
        </div>
      ) : null}

      <span className="tuvi-hero-card__caption">
        {stars.length > 1 ? "Song Tinh đồng cung • Bấm đổi thẻ • " : ""}
        Rê chuột hoặc chạm thẻ để xoay
      </span>
    </div>
  );
}

export function TuViReaderSection({
  chart,
  plainReading,
  onOpenDeepPalace,
  onInspectBoardPalace,
  onSwitchToBoard,
  onOpenShare,
  onOpenAi,
  onSpeakPlain,
}) {
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);
  const [pillarSlideIdx, setPillarSlideIdx] = useState(0);
  const pillarsListRef = useRef(null);
  const pillarScrollLockUntilRef = useRef(0);

  const menhPalace = chart?.palaces?.[chart.meta.menhPos];
  const heroStars = useMemo(() => {
    if (menhPalace?.chinhTinh?.length) return menhPalace.chinhTinh;
    return [{ id: "vo_chinh_dieu", name: "Vô Chính Diệu", brightnessLabel: "Đặc biệt" }];
  }, [menhPalace]);

  useEffect(() => {
    setActiveHeroIdx(0);
    setPillarSlideIdx(0);
    pillarScrollLockUntilRef.current = 0;
    if (pillarsListRef.current) {
      pillarsListRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [chart?.meta?.solar?.formatted, chart?.meta?.hour?.chiIdx, chart?.meta?.gender]);

  const pillarsList = plainReading?.pillars || [];
  const safePillarSlideIdx = Math.min(pillarSlideIdx, Math.max(0, pillarsList.length - 1));
  const activeSlidePillar = pillarsList[safePillarSlideIdx] || pillarsList[0] || null;

  const stepPillarSlide = useCallback(
    (delta) => {
      const total = pillarsList.length;
      if (total <= 0) return;
      const nextIdx = Math.max(0, Math.min(total - 1, safePillarSlideIdx + delta));
      setPillarSlideIdx(nextIdx);
      const listEl = pillarsListRef.current;
      if (!listEl) return;
      const cards = Array.from(listEl.querySelectorAll(".tuvi-pillars__card"));
      const targetCard = cards[nextIdx];
      if (!targetCard) return;

      pillarScrollLockUntilRef.current = Date.now() + 450;
      const firstLeft = cards[0]?.offsetLeft || 0;
      const targetLeft = Math.max(0, targetCard.offsetLeft - firstLeft);
      listEl.scrollTo({ left: targetLeft, behavior: "smooth" });
    },
    [pillarsList.length, safePillarSlideIdx]
  );

  const handlePillarsScroll = useCallback(() => {
    if (Date.now() < pillarScrollLockUntilRef.current) return;
    const listEl = pillarsListRef.current;
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 4) return;

    const cards = Array.from(listEl.querySelectorAll(".tuvi-pillars__card"));
    if (cards.length === 0) return;

    if (listEl.scrollLeft + listEl.clientWidth >= listEl.scrollWidth - 4) {
      setPillarSlideIdx(cards.length - 1);
      return;
    }

    const firstLeft = cards[0]?.offsetLeft || 0;
    let closestIdx = 0;
    let closestDist = Infinity;
    cards.forEach((card, idx) => {
      const dist = Math.abs(card.offsetLeft - firstLeft - listEl.scrollLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setPillarSlideIdx(closestIdx);
  }, []);

  if (!chart || !plainReading) return null;

  const m = chart.meta;
  const thanPalace = chart.palaces[m.thanPos];
  const dvPalace = chart.palaces[m.activeDaiVanChi];
  const tvPalace = chart.palaces[m.activeTieuVanChi];
  const topPalace = [...chart.palaces].sort((a, b) => b.score - a.score)[0] || menhPalace;

  const thanPlain = TuViNarrator.getPalacePlainMeta(thanPalace.key).plain;
  const dvPlain = TuViNarrator.getPalacePlainMeta(dvPalace.key).plain;
  const tvPlain = TuViNarrator.getPalacePlainMeta(tvPalace.key).plain;
  const topPlain = TuViNarrator.getPalacePlainMeta(topPalace.key).plain;

  const safeHeroIdx = activeHeroIdx < heroStars.length ? activeHeroIdx : 0;

  return (
    <section
      className="tuvi-plain"
      id="tuvi-plain-container"
      aria-label="Tổng quan dễ hiểu cho người mới"
      data-tts-content=""
    >
      <header className="tuvi-plain__hero tuvi-anim-rise">
        <HeroStarCard
          stars={heroStars}
          activeIdx={safeHeroIdx}
          onSelectStar={setActiveHeroIdx}
        />

        <div className="tuvi-plain__hero-info">
          <div className="tuvi-plain__hero-head">
            <span className="tuvi-plain__eyebrow">Tóm Tắt 30 Giây • Dễ Hiểu Không Thuật Ngữ</span>
            <h2 className="tuvi-plain__title">
              {m.name} — Tuổi {m.yearCanChi}
            </h2>
            <div className="tuvi-plain__star-chips">
              {heroStars.map((st, idx) => (
                <span
                  key={st.id || idx}
                  className="tuvi-plain__star-chip tuvi-plain__star-chip--accent"
                >
                  Chủ Mệnh: {st.name}
                  {st.brightnessLabel ? ` (${st.brightnessLabel})` : ""}
                </span>
              ))}
              <span className="tuvi-plain__star-chip">{m.yinYangGender}</span>
              <span className="tuvi-plain__star-chip">{m.cuc.name}</span>
              <span className="tuvi-plain__star-chip">ÂL {m.lunar.formatted}</span>
            </div>
            <p className="tuvi-plain__lead">{m.menhCucRelation.summary}</p>
          </div>

          <div className="tuvi-plain__bento-grid" aria-label="4 điểm nhấn nhanh của lá số">
            <button
              type="button"
              className="tuvi-plain__bento-tile"
              onClick={() => onOpenDeepPalace?.(m.menhPos)}
            >
              <span className="tuvi-plain__bento-kicker">Bản Mệnh &amp; Hoàn Cảnh</span>
              <strong className="tuvi-plain__bento-val">{m.napAm}</strong>
              <span className="tuvi-plain__bento-sub">{m.menhCucRelation.label}</span>
            </button>

            <button
              type="button"
              className="tuvi-plain__bento-tile"
              onClick={() => onOpenDeepPalace?.(m.thanPos)}
            >
              <span className="tuvi-plain__bento-kicker">Trọng Tâm Sau Tuổi 30</span>
              <strong className="tuvi-plain__bento-val">
                {thanPlain} <small>({m.thanCuPalace})</small>
              </strong>
              <span className="tuvi-plain__bento-sub">
                Chủ tinh: {m.menhChu} • {m.thanChu}
              </span>
            </button>

            <button
              type="button"
              className="tuvi-plain__bento-tile tuvi-plain__bento-tile--good"
              onClick={() => onOpenDeepPalace?.(topPalace.chiIdx)}
            >
              <span className="tuvi-plain__bento-kicker">Mảng Vượng Nhất Lá Số</span>
              <strong className="tuvi-plain__bento-val">
                {topPlain} <em>{topPalace.score}/100</em>
              </strong>
              <span className="tuvi-plain__bento-sub tuvi-inline-cta">
                {topPalace.rating} • Bấm đọc chi tiết{" "}
                <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className="tuvi-plain__bento-tile tuvi-plain__bento-tile--accent"
              onClick={() => onOpenDeepPalace?.(m.activeTieuVanChi)}
            >
              <span className="tuvi-plain__bento-kicker">
                Hạn {m.viewYear} ({m.tuoiMu} Tuổi Mụ)
              </span>
              <strong className="tuvi-plain__bento-val">
                {tvPlain} <em>{tvPalace.score}/100</em>
              </strong>
              <span className="tuvi-plain__bento-sub">
                Chặng 10 năm: {dvPlain} ({dvPalace.daiVanStart}–{dvPalace.daiVanEnd}t)
              </span>
            </button>
          </div>

          <div className="tuvi-plain__tuhoa-bar" aria-label="4 dấu ấn Tứ Hóa trong lá số">
            <span className="tuvi-plain__tuhoa-label">Tứ Hóa:</span>
            <div className="tuvi-plain__tuhoa-list">
              {chart.tuHoa.map((item) => {
                const palacePlain = TuViNarrator.getPalacePlainMeta(
                  chart.palaces[item.chiIdx].key
                ).plain;
                return (
                  <button
                    key={item.hoaId}
                    type="button"
                    className="tuvi-plain__tuhoa-pill"
                    title={`Xem phân tích mảng ${palacePlain}`}
                    onClick={() => onOpenDeepPalace?.(item.chiIdx)}
                  >
                    <strong className={item.hoaId === "hoa_ky" ? "is-hoa" : "is-moc"}>
                      {TuViNarrator.HOA_PLAIN[item.hoaId] || item.hoaName}
                    </strong>
                    <span>{palacePlain}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="tuvi-plain__hero-actions">
            <button
              type="button"
              className="tuvi-btn tuvi-btn--primary"
              id="tuvi-btn-speak-plain"
              onClick={onSpeakPlain}
            >
              <span>Nghe trọn 5 phần</span>
            </button>
            <button
              type="button"
              className="tuvi-btn tuvi-btn--soft"
              onClick={onSwitchToBoard}
            >
              <span>Mở Bàn 12 Cung</span>
            </button>
            <button
              type="button"
              className="tuvi-btn tuvi-btn--ghost"
              aria-haspopup="dialog"
              onClick={onOpenShare}
            >
              <i className="ui-ico ui-ico--share" aria-hidden="true" />
              <span>Chia sẻ lá số</span>
            </button>
            <button
              type="button"
              className="tuvi-btn tuvi-btn--ghost"
              onClick={onOpenAi}
            >
              <span>Hỏi AI luận sâu</span>
            </button>
          </div>
        </div>
      </header>

      <div className="tuvi-pillars-wrap">
        {/* Thanh điều khiển slide ‹ X / N › cho các cung trên Mobile (< 768px) */}
        <div
          className="tuvi-pillars-slider-nav"
          role="group"
          aria-label="Điều hướng thẻ điểm các cung Tử Vi"
        >
          <button
            type="button"
            className="tuvi-pillars-slider-nav__btn"
            aria-label="Cung trước"
            disabled={safePillarSlideIdx <= 0}
            onClick={() => stepPillarSlide(-1)}
          >
            ‹
          </button>

          <div className="tuvi-pillars-slider-nav__status" aria-live="polite">
            <span className="tuvi-pillars-slider-nav__counter">
              {safePillarSlideIdx + 1} / {pillarsList.length}
            </span>
            {activeSlidePillar ? (
              <span className="tuvi-pillars-slider-nav__label">
                {activeSlidePillar.plain} ({activeSlidePillar.score}/100)
              </span>
            ) : null}
          </div>

          <button
            type="button"
            className="tuvi-pillars-slider-nav__btn"
            aria-label="Cung tiếp theo"
            disabled={safePillarSlideIdx >= pillarsList.length - 1}
            onClick={() => stepPillarSlide(1)}
          >
            ›
          </button>
        </div>

        <div
          ref={pillarsListRef}
          className="tuvi-pillars"
          onScroll={handlePillarsScroll}
        >
          {pillarsList.map((pil) => (
            <button
              key={pil.key}
              type="button"
              className="tuvi-pillars__card"
              title={`Xem phân tích chuyên sâu mảng ${pil.plain}`}
              onClick={() => onOpenDeepPalace?.(pil.chiIdx)}
            >
              <div className="tuvi-pillars__top">
                <div className="tuvi-pillars__brand">
                  <span className="tuvi-pillars__icon-box">
                    <img
                      src={pil.iconSrc}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="tuvi-ico-img"
                    />
                  </span>
                  <div>
                    <strong className="tuvi-pillars__name">{pil.plain}</strong>
                    <span className="tuvi-pillars__sub">
                      {pil.classicalName} • {pil.rating}
                    </span>
                  </div>
                </div>
                <span className="tuvi-pillars__score">{pil.score}</span>
              </div>
              <div className="tuvi-pillars__track">
                <span
                  className={`tuvi-pillars__fill ${pil.levelClass}`}
                  style={{ width: `${Math.max(0, Math.min(100, Number(pil.score) || 0))}%` }}
                />
              </div>
              <p className="tuvi-pillars__desc">{pil.oneLiner}</p>
              <span className="tuvi-pillars__cta tuvi-inline-cta">
                <span>Xem phân tích sâu</span>{" "}
                <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="tuvi-plain__grid">
        {plainReading.chapters.map((ch, idx) => {
          const isWide = idx === 0 || idx === plainReading.chapters.length - 1;
          return (
            <article
              key={ch.id}
              className={`tuvi-chapter${isWide ? " tuvi-chapter--wide" : ""}`}
            >
              <header className="tuvi-chapter__head">
                <div className="tuvi-chapter__title-wrap">
                  <span className="tuvi-chapter__num">
                    <img
                      src={ch.iconSrc}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="tuvi-ico-img"
                    />
                  </span>
                  <div>
                    <span className="tuvi-chapter__tag">{ch.tag}</span>
                    <h3 className="tuvi-chapter__title">{ch.title}</h3>
                  </div>
                </div>
                <span className="tuvi-chapter__score-pill">
                  <strong>{ch.score}/100</strong> • {ch.rating}
                </span>
              </header>
              <div className="tuvi-chapter__body">
                {ch.paragraphs.map((text, pIdx) => (
                  <p key={pIdx}>{text}</p>
                ))}
              </div>
              <div className="tuvi-chapter__takeaway">
                <strong>Gợi ý thực tế:</strong> {ch.takeaway}
              </div>
              <footer className="tuvi-chapter__foot">
                <span className="tuvi-chapter__source">{ch.palaceLabel}</span>
                <div className="tuvi-chapter__actions">
                  <button
                    type="button"
                    className="tuvi-btn tuvi-btn--ghost"
                    onClick={() => onInspectBoardPalace?.(ch.chiIdx)}
                  >
                    <span>Soi trên bàn 12 cung</span>
                  </button>
                  <button
                    type="button"
                    className="tuvi-btn tuvi-btn--soft"
                    onClick={() => onOpenDeepPalace?.(ch.chiIdx)}
                  >
                    <span>Phân tích chuyên sâu</span>{" "}
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default TuViReaderSection;
