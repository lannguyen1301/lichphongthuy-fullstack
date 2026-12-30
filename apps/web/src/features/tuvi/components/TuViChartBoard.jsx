"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TuViData } from "../utils/tuvi-data.js";
import { TuViEngine } from "../utils/tuvi-engine.js";
import { TuViNarrator } from "../utils/tuvi-narrator.js";

const CENTER_ANCHORS = {
  5: [0, 0],
  6: [25, 0],
  7: [75, 0],
  8: [100, 0],
  9: [100, 25],
  10: [100, 75],
  11: [100, 100],
  0: [75, 100],
  1: [25, 100],
  2: [0, 100],
  3: [0, 75],
  4: [0, 25],
};

const CORE_STAR_IDS = new Set([
  "ta_phu",
  "huu_bat",
  "van_xuong",
  "van_khuc",
  "thien_khoi",
  "thien_viet",
  "loc_ton",
  "thien_ma",
  "hoa_loc",
  "hoa_quyen",
  "hoa_khoa",
  "hoa_ky",
  "kinh_duong",
  "da_la",
  "hoa_tinh",
  "linh_tinh",
  "dia_khong",
  "dia_kiep",
  "thien_hinh",
  "thien_rieu",
  "hong_loan",
  "dao_hoa",
  "thien_hy",
  "thai_tue",
  "tang_mon",
  "bach_ho",
  "co_than",
  "qua_tu",
  "dai_hao",
  "tieu_hao",
]);

function getScoreClass(score) {
  return score >= 76 ? "is-high" : score >= 62 ? "is-mid" : "is-low";
}

function useContainerGlider(activeKey, deps = []) {
  const containerRef = useRef(null);
  const gliderRef = useRef(null);

  const sync = useCallback(() => {
    const container = containerRef.current;
    const glider = gliderRef.current;
    if (!container || !glider) return;
    const activeBtn = container.querySelector(".is-active");
    if (!activeBtn) return;
    const w = activeBtn.offsetWidth;
    if (w <= 0) return;
    glider.style.width = `${w}px`;
    glider.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    container.classList.add("has-glider");
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const raf = window.requestAnimationFrame(sync);
    window.addEventListener("resize", sync);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, sync, ...deps]);

  return { containerRef, gliderRef };
}

export function TuViChartBoard({
  chart,
  selectedChiIdx,
  onSelectPalace,
  onOpenStarModal,
  onOpenDeepPalace,
  isVisible = true,
}) {
  const [density, setDensity] = useState("compact"); // "compact" | "full"
  const [showLuuNien, setShowLuuNien] = useState(true);
  const [showLines, setShowLines] = useState(true);
  const [hoveredChiIdx, setHoveredChiIdx] = useState(null);
  const [activeDetailTab, setActiveDetailTab] = useState("core");
  const [activeSideTab, setActiveSideTab] = useState("patterns");
  const [tooltip, setTooltip] = useState(null);

  const boardRef = useRef(null);
  const densityGlider = useContainerGlider(density, [isVisible]);
  const sideTabGlider = useContainerGlider(activeSideTab, [isVisible, chart?.patterns?.length]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const clearTip = () => setTooltip(null);
    window.addEventListener("scroll", clearTip, { passive: true });
    return () => window.removeEventListener("scroll", clearTip);
  }, []);

  const orderedPalaces = useMemo(() => {
    if (!chart?.palaces) return [];
    return [...chart.palaces].sort((a, b) => a.palaceOffset - b.palaceOffset);
  }, [chart]);

  const orderedByAge = useMemo(() => {
    if (!chart?.palaces) return [];
    return [...chart.palaces].sort((a, b) => a.daiVanStart - b.daiVanStart);
  }, [chart]);

  const topPalace = useMemo(() => {
    if (!chart?.palaces?.length) return null;
    return [...chart.palaces].sort((a, b) => b.score - a.score)[0];
  }, [chart]);

  const luuItems = useMemo(() => {
    if (!chart?.palaces) return [];
    const list = [];
    chart.palaces.forEach((p) => {
      const plain = TuViNarrator.getPalacePlainMeta(p.key).plain;
      p.luuNien.forEach((s) => {
        list.push({
          id: `${s.id}-${p.chiIdx}`,
          starName: s.name,
          plainPalace: plain,
          chiIdx: p.chiIdx,
        });
      });
    });
    return list;
  }, [chart]);

  if (!chart) return null;

  const m = chart.meta;
  const activeFocusChi = hoveredChiIdx !== null ? hoveredChiIdx : selectedChiIdx;
  const relFocus = TuViEngine.getRelatedPalaces(activeFocusChi);
  const relSelected = TuViEngine.getRelatedPalaces(selectedChiIdx);

  const pSelf = CENTER_ANCHORS[relFocus.self];
  const pOpp = CENTER_ANCHORS[relFocus.opposite];
  const pT1 = CENTER_ANCHORS[relFocus.triads[0]];
  const pT2 = CENTER_ANCHORS[relFocus.triads[1]];

  const focusPalace = chart.palaces[activeFocusChi];
  const focusPlainMeta = TuViNarrator.getPalacePlainMeta(focusPalace.key);
  const focusOneLiner = TuViNarrator.getPalaceOneLiner(chart, activeFocusChi);

  const focusOppPlain = TuViNarrator.getPalacePlainMeta(chart.palaces[relFocus.opposite].key).plain;
  const focusT1Plain = TuViNarrator.getPalacePlainMeta(chart.palaces[relFocus.triads[0]].key).plain;
  const focusT2Plain = TuViNarrator.getPalacePlainMeta(chart.palaces[relFocus.triads[1]].key).plain;

  const selectedPalace = chart.palaces[selectedChiIdx];
  const selectedPlainMeta = TuViNarrator.getPalacePlainMeta(selectedPalace.key);
  const selectedOpp = chart.palaces[relSelected.opposite];
  const selectedT1 = chart.palaces[relSelected.triads[0]];
  const selectedT2 = chart.palaces[relSelected.triads[1]];
  const selectedOneLiner =
    TuViNarrator.getPalaceOneLiner(chart, selectedChiIdx) || selectedPalace.role;

  const coreList = [...selectedPalace.chinhTinh, ...selectedPalace.catTinh];
  const cautionList = [...selectedPalace.satTinh, ...selectedPalace.luuNien];
  const allList = [
    ...selectedPalace.chinhTinh,
    ...selectedPalace.catTinh,
    ...selectedPalace.satTinh,
    ...selectedPalace.trungTinh,
    ...selectedPalace.luuNien,
  ];
  const activeStarList =
    activeDetailTab === "caution" ? cautionList : activeDetailTab === "all" ? allList : coreList;

  const dvPalace = chart.palaces[m.activeDaiVanChi];
  const tvPalace = chart.palaces[m.activeTieuVanChi];
  const thanPlain = TuViNarrator.getPalacePlainMeta(chart.palaces[m.thanPos].key).plain;

  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(100, selectedPalace.score)) / 100);

  const handleJumpPalace = (chiIdx, { scroll = false } = {}) => {
    setHoveredChiIdx(null);
    onSelectPalace?.(chiIdx);
    if (scroll && typeof window !== "undefined") {
      const target =
        window.innerWidth < 992
          ? boardRef.current?.querySelector(`.tuvi-palace[data-tuvi-chi="${chiIdx}"]`)
          : boardRef.current;
      target?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    }
  };

  const handleStarMouseEnter = (e, starId, chiIdx) => {
    if (typeof window === "undefined") return;
    if (!window.matchMedia?.("(hover: hover)")?.matches) return;
    const def = TuViData.STARS[starId];
    if (!def) return;
    const bArr = TuViData.STAR_BRIGHTNESS[starId];
    const bCode = bArr && Number.isFinite(chiIdx) ? bArr[chiIdx] : "";
    const bMeta = bCode ? TuViData.BRIGHTNESS_LABELS[bCode] : null;
    const rect = e.currentTarget.getBoundingClientRect();
    const tipWidth = Math.min(300, window.innerWidth - 24);
    const left = Math.max(
      12,
      Math.min(window.innerWidth - tipWidth - 12, rect.left + rect.width / 2 - tipWidth / 2)
    );
    const top = rect.top > 130 ? rect.top - 110 : rect.bottom + 10;

    setTooltip({
      name: def.name,
      tag: bMeta ? `${bMeta.name} (${bMeta.code})` : def.group,
      text:
        def.category === "truongsinh"
          ? `Nhịp năng lượng Vòng Trường Sinh (không phải bệnh tật): ${def.short}.`
          : def.short,
      top: Math.round(top),
      left: Math.round(left),
    });
  };

  const renderStarButton = (star, palaceChi, roleClass) => {
    const elClass = star.category === "luu" ? "is-luu" : `is-${star.element}`;
    const isMinor = roleClass === "sub" && !CORE_STAR_IDS.has(star.id) && star.category !== "luu";
    const isLuu = star.category === "luu";
    const classes = [
      "tuvi-star",
      `tuvi-star--${roleClass}`,
      isMinor ? "tuvi-star--minor" : "",
      isLuu ? "tuvi-star--luu" : "",
      elClass,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button
        key={`${star.id}-${palaceChi}`}
        type="button"
        className={classes}
        data-tuvi-star={star.id}
        data-tuvi-star-chi={palaceChi}
        onMouseEnter={(e) => handleStarMouseEnter(e, star.id, palaceChi)}
        onMouseLeave={() => setTooltip(null)}
        onClick={(e) => {
          e.stopPropagation();
          setTooltip(null);
          onOpenStarModal?.(star.id, palaceChi);
        }}
      >
        <span>{star.name}</span>
        {star.brightnessLabel ? (
          <span className="tuvi-star__bright">({star.brightnessLabel})</span>
        ) : null}
      </button>
    );
  };

  const boardClasses = [
    "tuvi-board",
    density !== "full" ? "hide-phutinh" : "",
    !showLuuNien ? "hide-luunien" : "",
    !showLines ? "hide-lines" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div className="tuvi-strip">
        <div className="tuvi-legend" aria-label="Chú thích màu và biểu tượng Ngũ Hành sao">
          <span className="tuvi-legend__item is-kim">
            <span className="tuvi-legend__ico tuvi-legend__ico--kim" aria-hidden="true" />
            Kim
          </span>
          <span className="tuvi-legend__item is-moc">
            <span className="tuvi-legend__ico tuvi-legend__ico--moc" aria-hidden="true" />
            Mộc
          </span>
          <span className="tuvi-legend__item is-thuy">
            <span className="tuvi-legend__ico tuvi-legend__ico--thuy" aria-hidden="true" />
            Thủy
          </span>
          <span className="tuvi-legend__item is-hoa">
            <span className="tuvi-legend__ico tuvi-legend__ico--hoa" aria-hidden="true" />
            Hỏa
          </span>
          <span className="tuvi-legend__item is-tho">
            <span className="tuvi-legend__ico tuvi-legend__ico--tho" aria-hidden="true" />
            Thổ
          </span>
          <span className="tuvi-legend__item is-luu">
            <span className="tuvi-legend__ico tuvi-legend__ico--luu" aria-hidden="true" />
            Lưu Niên
          </span>
        </div>

        <div className="tuvi-strip__controls">
          <div
            ref={densityGlider.containerRef}
            className="tuvi-density"
            id="tuvi-density-seg"
            role="radiogroup"
            aria-label="Mật độ sao hiển thị"
          >
            <span
              ref={densityGlider.gliderRef}
              className="tuvi-glider"
              role="presentation"
              aria-hidden="true"
            />
            <button
              type="button"
              role="radio"
              className={`tuvi-density__btn${density === "compact" ? " is-active" : ""}`}
              aria-checked={density === "compact"}
              onClick={() => setDensity("compact")}
            >
              Tinh gọn
            </button>
            <button
              type="button"
              role="radio"
              className={`tuvi-density__btn${density === "full" ? " is-active" : ""}`}
              aria-checked={density === "full"}
              onClick={() => setDensity("full")}
            >
              Full 110 sao
            </button>
          </div>

          <button
            type="button"
            className={`tuvi-chip-toggle${showLuuNien ? " is-active" : ""}`}
            id="tuvi-toggle-luunien"
            aria-pressed={showLuuNien}
            onClick={() => setShowLuuNien((prev) => !prev)}
          >
            9 sao Lưu Niên
          </button>
          <button
            type="button"
            className={`tuvi-chip-toggle tuvi-chip-toggle--desktop${showLines ? " is-active" : ""}`}
            id="tuvi-toggle-lines"
            aria-pressed={showLines}
            onClick={() => setShowLines((prev) => !prev)}
          >
            Tia Tam Hợp
          </button>
        </div>
      </div>

      {/* Pills chọn nhanh 12 cung trên di động */}
      <div
        className="tuvi-palace-pills"
        id="tuvi-palace-pills"
        role="group"
        aria-label="Chọn nhanh 12 cung trên di động"
      >
        {orderedPalaces.map((p) => {
          const pm = TuViNarrator.getPalacePlainMeta(p.key);
          const isAct = p.chiIdx === selectedChiIdx;
          return (
            <button
              key={p.chiIdx}
              type="button"
              className={`tuvi-palace-pills__btn${isAct ? " is-active" : ""}`}
              onClick={() => handleJumpPalace(p.chiIdx, { scroll: true })}
            >
              <span>{pm.plain}</span>
              {p.isThan ? <span className="tuvi-palace-pills__than">Thân</span> : null}
            </button>
          );
        })}
      </div>

      {/* Bàn Lá Số 12 Cung + Thiên Bàn Tương Tác */}
      <section className="tuvi-board-wrap" aria-label="Bàn Lá Số Tử Vi 12 Cung">
        <div ref={boardRef} className={boardClasses} id="tuvi-board-grid">
          <article className="tuvi-center" id="tuvi-center-panel">
            <div className="tuvi-center__orbit" aria-hidden="true" />
            <svg
              className="tuvi-center__svg"
              id="tuvi-tamhop-svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon
                points={`${pSelf[0]},${pSelf[1]} ${pT1[0]},${pT1[1]} ${pT2[0]},${pT2[1]}`}
                fill="var(--primary-color)"
                fillOpacity="0.06"
                stroke="var(--primary-color)"
                strokeOpacity="0.52"
                strokeWidth="0.5"
                strokeDasharray="2.4 1.6"
                className="tuvi-line-flow"
              />
              <line
                x1={pSelf[0]}
                y1={pSelf[1]}
                x2={pOpp[0]}
                y2={pOpp[1]}
                stroke="var(--color-danger)"
                strokeOpacity="0.58"
                strokeWidth="0.55"
                strokeDasharray="1.8 1.2"
                className="tuvi-line-flow"
              />
              <circle
                cx={pSelf[0]}
                cy={pSelf[1]}
                r="1.9"
                fill="var(--primary-color)"
                className="tuvi-node-beat"
              />
            </svg>

            <div className="tuvi-center__bento">
              <header className="tuvi-center__glass tuvi-center__head">
                <span className="tuvi-center__eyebrow">BẢN ĐỒ TỬ VI NAM PHÁI</span>
                <h2 className="tuvi-center__name" id="tuvi-meta-name">
                  {m.name}
                </h2>
                <div className="tuvi-center__chips" id="tuvi-meta-chips">
                  <span className="tuvi-center__chip tuvi-center__chip--accent">{m.napAm}</span>
                  <span className="tuvi-center__chip">
                    {m.yinYangGender} • {m.yearCanChi}
                  </span>
                  <span className="tuvi-center__chip">Sau 30t: {thanPlain}</span>
                </div>
              </header>

              <div className="tuvi-center__glass tuvi-center__focus" id="tuvi-center-focus">
                <div className="tuvi-center__focus-head">
                  <span className="tuvi-center__focus-title">
                    <img
                      src={TuViNarrator.getPalaceIconSrc(focusPalace.key)}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="tuvi-ico-img"
                    />
                    <span>
                      {focusPlainMeta.plain} <small>({focusPalace.name})</small>
                    </span>
                  </span>
                  <span className="tuvi-center__focus-score">
                    {focusPalace.score}/100 • {focusPalace.rating}
                  </span>
                </div>
                <p className="tuvi-center__focus-desc">{focusOneLiner}</p>
                <div className="tuvi-center__focus-foot">
                  <span className="tuvi-center__focus-meta">
                    ĐV: {focusPalace.daiVanStart}–{focusPalace.daiVanEnd} tuổi • {focusPalace.canChi}
                  </span>
                  <button
                    type="button"
                    className="tuvi-center__focus-btn tuvi-inline-cta"
                    onClick={() => onOpenDeepPalace?.(focusPalace.chiIdx)}
                  >
                    <span>Xem phân tích sâu</span>{" "}
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="tuvi-center__glass tuvi-center__bottom">
                <div className="tuvi-center__tuhoa-list" id="tuvi-meta-tuhoa">
                  {chart.tuHoa.map((item) => {
                    const plainLabel = TuViNarrator.getPalacePlainMeta(
                      chart.palaces[item.chiIdx].key
                    ).plain;
                    return (
                      <button
                        key={item.hoaId}
                        type="button"
                        className="tuvi-center__tuhoa-pill"
                        title={`Chiếu cung ${item.palaceName}`}
                        onClick={() => handleJumpPalace(item.chiIdx)}
                      >
                        <span className={item.hoaId === "hoa_ky" ? "is-hoa" : "is-moc"}>
                          {TuViNarrator.HOA_PLAIN[item.hoaId] || item.hoaName}:
                        </span>
                        <span>{plainLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="tuvi-center__han" id="tuvi-meta-han">
                  Năm{" "}
                  <strong>
                    {m.viewYear} ({m.tuoiMu}t)
                  </strong>
                  : Chặng 10 năm{" "}
                  <strong>{TuViNarrator.getPalacePlainMeta(dvPalace.key).plain}</strong> (
                  {dvPalace.daiVanStart}–{dvPalace.daiVanEnd}) • Trọng tâm năm:{" "}
                  <strong>{TuViNarrator.getPalacePlainMeta(tvPalace.key).plain}</strong>
                </div>

                <div
                  className="tuvi-center__ray-legend"
                  id="tuvi-ray-legend"
                  role="note"
                  aria-label="Giải thích đường nối Tam Hợp và Xung Chiếu"
                >
                  <span className="tuvi-center__ray-item">
                    <span className="tuvi-center__ray-swatch" aria-hidden="true" />
                    Tam hợp:{" "}
                    <strong>
                      {focusT1Plain}, {focusT2Plain}
                    </strong>
                  </span>
                  <span className="tuvi-center__ray-item">
                    <span
                      className="tuvi-center__ray-swatch tuvi-center__ray-swatch--opp"
                      aria-hidden="true"
                    />
                    Xung chiếu: <strong>{focusOppPlain}</strong>
                  </span>
                </div>
              </div>
            </div>
          </article>

          {orderedPalaces.map((p) => {
            const pm = TuViNarrator.getPalacePlainMeta(p.key);
            const isSelected = p.chiIdx === relFocus.self;
            const isOpposite = p.chiIdx === relFocus.opposite;
            const isTriad = relFocus.triads.includes(p.chiIdx);

            const palaceClasses = [
              "tuvi-palace",
              p.isMenh ? "is-menh" : "",
              isSelected ? "is-selected" : "",
              isOpposite ? "is-opposite" : "",
              isTriad ? "is-triad" : "",
            ]
              .filter(Boolean)
              .join(" ");

            const rightStars = [...p.satTinh, ...p.trungTinh, ...p.luuNien];
            const hasBadges =
              p.hasTuan ||
              p.hasTriet ||
              p.chiIdx === m.activeDaiVanChi ||
              p.chiIdx === m.activeTieuVanChi;

            return (
              <article
                key={p.chiIdx}
                className={palaceClasses}
                data-tuvi-chi={p.chiIdx}
                tabIndex={0}
                role="button"
                aria-label={`Mảng ${pm.plain}, cung ${p.name} tại ${p.canChi}`}
                onClick={() => handleJumpPalace(p.chiIdx)}
                onMouseEnter={() => setHoveredChiIdx(p.chiIdx)}
                onMouseLeave={() => setHoveredChiIdx(null)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                    e.preventDefault();
                    handleJumpPalace(p.chiIdx);
                  }
                }}
              >
                <header className="tuvi-palace__head">
                  <div className="tuvi-palace__head-top">
                    <div className="tuvi-palace__title-line">
                      <img
                        src={TuViNarrator.getPalaceIconSrc(p.key)}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="tuvi-palace__ico"
                      />
                      <strong
                        className="tuvi-palace__name"
                        title={`${pm.plain} - ${p.name}`}
                      >
                        {pm.plain} <span className="tuvi-palace__classical">- {p.name}</span>
                      </strong>
                    </div>
                    <span className="tuvi-palace__zodiac" title={`Địa Chi cung: ${p.canChi}`}>
                      <img
                        src={TuViNarrator.getZodiacIconSrc(p.chiIdx)}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                      />
                      <span>{p.chiName}</span>
                    </span>
                  </div>
                  <div className="tuvi-palace__head-meta">
                    <span
                      className="tuvi-palace__daivan"
                      title={`Giai đoạn Đại Vận 10 năm từ ${p.daiVanStart} đến ${p.daiVanEnd} tuổi`}
                    >
                      ĐV: {p.daiVanStart}–{p.daiVanEnd} tuổi
                    </span>
                    {p.isThan ? <span className="tuvi-palace__than-tag">THÂN</span> : null}
                  </div>
                </header>

                <div className="tuvi-palace__chinh">
                  {p.chinhTinh.length ? (
                    p.chinhTinh.map((s) => renderStarButton(s, p.chiIdx, "chinh"))
                  ) : (
                    <span className="tuvi-palace__vcd">Mượn sao đối diện</span>
                  )}
                </div>

                <div className="tuvi-palace__body">
                  <div className="tuvi-palace__col tuvi-palace__col--good">
                    {p.catTinh.length ? (
                      p.catTinh.map((s) => renderStarButton(s, p.chiIdx, "sub"))
                    ) : (
                      <span className="tuvi-palace__col-empty">—</span>
                    )}
                  </div>
                  <div className="tuvi-palace__col tuvi-palace__col--challenge">
                    {rightStars.length ? (
                      rightStars.map((s) => renderStarButton(s, p.chiIdx, "sub"))
                    ) : (
                      <span className="tuvi-palace__col-empty">—</span>
                    )}
                  </div>
                </div>

                <footer className="tuvi-palace__foot">
                  {hasBadges ? (
                    <div className="tuvi-palace__badges">
                      {p.hasTuan ? (
                        <button
                          type="button"
                          className="tuvi-palace__tag tuvi-palace__tag--tuan"
                          data-tuvi-star="tuan"
                          data-tuvi-star-chi={p.chiIdx}
                          onMouseEnter={(e) => handleStarMouseEnter(e, "tuan", p.chiIdx)}
                          onMouseLeave={() => setTooltip(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setTooltip(null);
                            onOpenStarModal?.("tuan", p.chiIdx);
                          }}
                        >
                          Tuần
                        </button>
                      ) : null}
                      {p.hasTriet ? (
                        <button
                          type="button"
                          className="tuvi-palace__tag tuvi-palace__tag--triet"
                          data-tuvi-star="triet"
                          data-tuvi-star-chi={p.chiIdx}
                          onMouseEnter={(e) => handleStarMouseEnter(e, "triet", p.chiIdx)}
                          onMouseLeave={() => setTooltip(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setTooltip(null);
                            onOpenStarModal?.("triet", p.chiIdx);
                          }}
                        >
                          Triệt
                        </button>
                      ) : null}
                      {p.chiIdx === m.activeDaiVanChi ? (
                        <span className="tuvi-palace__tag tuvi-palace__tag--han">Chặng 10 năm</span>
                      ) : null}
                      {p.chiIdx === m.activeTieuVanChi ? (
                        <span className="tuvi-palace__tag tuvi-palace__tag--han">
                          Hạn {m.viewYear}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="tuvi-palace__foot-row">
                    <span title={`Tiểu Vận năm địa chi ${p.tieuVanChi}`}>Hạn {p.tieuVanChi}</span>
                    {p.truongSinh ? (
                      <button
                        type="button"
                        className="tuvi-palace__ts tuvi-star"
                        data-tuvi-star={p.truongSinh.id}
                        data-tuvi-star-chi={p.chiIdx}
                        onMouseEnter={(e) => handleStarMouseEnter(e, p.truongSinh.id, p.chiIdx)}
                        onMouseLeave={() => setTooltip(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setTooltip(null);
                          onOpenStarModal?.(p.truongSinh.id, p.chiIdx);
                        }}
                      >
                        {p.truongSinh.name}
                      </button>
                    ) : null}
                    <span title={`Lưu Nguyệt Tháng ${p.luuNguyet} Âm lịch`}>Th.{p.luuNguyet}</span>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bento Dashboard Chuyên Sâu */}
      <section className="tuvi-dashboard" aria-label="Tổng quan và phân tích 12 cung">
        <div className="tuvi-kpi-grid" id="tuvi-kpi-grid">
          <article className="tuvi-kpi">
            <span className="tuvi-kpi__label">1. Khí Chất &amp; Nền Tảng</span>
            <strong className="tuvi-kpi__value">{m.napAm}</strong>
            <span className="tuvi-kpi__pill">{m.menhCucRelation.label}</span>
            <p className="tuvi-kpi__sub">{m.menhCucRelation.summary}</p>
          </article>

          <article className="tuvi-kpi">
            <span className="tuvi-kpi__label">2. Trọng Tâm Sau Tuổi 30</span>
            <strong className="tuvi-kpi__value">
              {thanPlain} ({m.thanCuPalace})
            </strong>
            <span className="tuvi-kpi__pill">
              Chủ tinh: {m.menhChu} • {m.thanChu}
            </span>
            <p className="tuvi-kpi__sub">{m.thanCuNote}</p>
          </article>

          {topPalace ? (
            <article className="tuvi-kpi">
              <span className="tuvi-kpi__label">3. Mảng Vượng Nhất Lá Số</span>
              <strong className="tuvi-kpi__value">
                {TuViNarrator.getPalacePlainMeta(topPalace.key).plain} ({topPalace.score}/100)
              </strong>
              <div className="tuvi-kpi__pills-wrap">
                <button
                  type="button"
                  className="tuvi-kpi__mini-btn"
                  onClick={() => handleJumpPalace(topPalace.chiIdx, { scroll: true })}
                >
                  Soi cung {topPalace.name}
                </button>
                <button
                  type="button"
                  className="tuvi-kpi__mini-btn tuvi-inline-cta"
                  onClick={() => onOpenDeepPalace?.(topPalace.chiIdx)}
                >
                  <span>Đọc phân tích sâu</span>{" "}
                  <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                </button>
              </div>
              <p className="tuvi-kpi__sub">
                Lĩnh vực bạn dễ tạo lợi thế tự nhiên và đạt kết quả rõ rệt nhất.
              </p>
            </article>
          ) : null}

          <article className="tuvi-kpi">
            <span className="tuvi-kpi__label">4. Từ Khóa Năm {m.viewYear}</span>
            <strong className="tuvi-kpi__value">
              {TuViNarrator.getPalacePlainMeta(tvPalace.key).plain} ({m.tuoiMu}t)
            </strong>
            <div className="tuvi-kpi__pills-wrap">
              <button
                type="button"
                className="tuvi-kpi__mini-btn"
                onClick={() => handleJumpPalace(dvPalace.chiIdx, { scroll: true })}
              >
                10 năm: {TuViNarrator.getPalacePlainMeta(dvPalace.key).plain}
              </button>
              <button
                type="button"
                className="tuvi-kpi__mini-btn"
                onClick={() => handleJumpPalace(tvPalace.chiIdx, { scroll: true })}
              >
                Năm {m.viewYear}: {tvPalace.score}/100
              </button>
            </div>
            <p className="tuvi-kpi__sub">
              Chặng 10 năm định hướng dài hạn, Tiểu Vận định rõ tâm điểm năm nay.
            </p>
          </article>
        </div>

        {/* 12 Chặng Đại Vận */}
        <article className="tuvi-card tuvi-timeline-card">
          <header className="tuvi-card__head">
            <div>
              <h2 className="tuvi-card__title">Dòng Chảy Cuộc Đời — 12 Chặng 10 Năm (Đại Vận)</h2>
              <p className="tuvi-card__sub">
                Mỗi chặng gắn với một chủ đề chính của cuộc đời. Bấm vào mốc tuổi để chiếu thẳng lên
                bàn lá số.
              </p>
            </div>
            <span className="tuvi-card__badge" id="tuvi-timeline-current-badge">
              Hiện tại ({m.tuoiMu}t): {TuViNarrator.getPalacePlainMeta(dvPalace.key).plain} (
              {dvPalace.daiVanStart}–{dvPalace.daiVanEnd})
            </span>
          </header>

          <div className="tuvi-timeline" id="tuvi-daivan-timeline" role="list">
            {orderedByAge.map((p, idx) => {
              const pm = TuViNarrator.getPalacePlainMeta(p.key);
              const isCurr = p.chiIdx === m.activeDaiVanChi;
              const isSel = p.chiIdx === selectedChiIdx;
              const scoreCls = getScoreClass(p.score);
              return (
                <button
                  key={p.chiIdx}
                  type="button"
                  className={`tuvi-timeline__item tuvi-anim-rise${isCurr ? " is-current" : ""}${
                    isSel ? " is-selected" : ""
                  }`}
                  style={{ animationDelay: `${(idx * 0.035).toFixed(3)}s` }}
                  role="listitem"
                  onClick={() => handleJumpPalace(p.chiIdx, { scroll: true })}
                >
                  <div className="tuvi-timeline__top">
                    <span className="tuvi-timeline__age">
                      {p.daiVanStart}–{p.daiVanEnd} tuổi
                    </span>
                    <span className={`tuvi-timeline__score ${scoreCls}`}>{p.score}đ</span>
                  </div>
                  <div className="tuvi-timeline__main">
                    <span className="tuvi-timeline__ico-box">
                      <img
                        src={TuViNarrator.getPalaceIconSrc(p.key)}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                      />
                    </span>
                    <div>
                      <strong className="tuvi-timeline__palace">{pm.plain}</strong>
                      <span className="tuvi-timeline__meta">
                        {p.name} • {p.chiName}
                      </span>
                    </div>
                  </div>
                  <div className="tuvi-timeline__bar">
                    <span className={scoreCls} style={{ width: `${p.score}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </article>

        {/* Chi tiết cung đang chọn + Cách Cục / Lưu Niên */}
        <div className="tuvi-insights">
          <article className="tuvi-card tuvi-card--palace" id="tuvi-selected-palace-card">
            <header className="tuvi-card__head">
              <div>
                <h2 className="tuvi-card__title">
                  {selectedPlainMeta.plain} - {selectedPalace.name} ({selectedPalace.canChi})
                  {selectedPalace.isThan ? " • Thân Cư" : ""}
                </h2>
                <p className="tuvi-card__sub">
                  {selectedPlainMeta.theme} • Lưu Nguyệt Tháng {selectedPalace.luuNguyet}
                </p>
              </div>
              <span className="tuvi-card__badge">
                ĐV: {selectedPalace.daiVanStart}–{selectedPalace.daiVanEnd} tuổi
              </span>
            </header>

            <div className="tuvi-detail__hero">
              <div
                className={`tuvi-detail__ring ${getScoreClass(selectedPalace.score)}`}
                aria-label={`Điểm năng lượng ${selectedPalace.score} trên 100`}
              >
                <svg viewBox="0 0 100 100">
                  <circle className="tuvi-detail__ring-track" cx="50" cy="50" r={ringRadius} />
                  <circle
                    className="tuvi-detail__ring-progress"
                    id="tuvi-detail-ring-progress"
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    strokeDasharray={ringCircumference.toFixed(1)}
                    strokeDashoffset={ringOffset.toFixed(1)}
                  />
                </svg>
                <div className="tuvi-detail__ring-center">
                  <span className="tuvi-detail__ring-val" id="tuvi-detail-ring-val">
                    {selectedPalace.score}
                  </span>
                  <span className="tuvi-detail__ring-max">/100</span>
                </div>
              </div>
              <div className="tuvi-detail__hero-info">
                <span className="tuvi-detail__rating">{selectedPalace.rating}</span>
                <p className="tuvi-detail__role">{selectedOneLiner}</p>
              </div>
            </div>

            <div className="tuvi-detail__deep-bar">
              <div className="tuvi-detail__rel-chips">
                <button
                  type="button"
                  className="tuvi-detail__rel-chip"
                  onClick={() => handleJumpPalace(selectedOpp.chiIdx)}
                >
                  Đối diện: {TuViNarrator.getPalacePlainMeta(selectedOpp.key).plain}
                </button>
                <button
                  type="button"
                  className="tuvi-detail__rel-chip"
                  onClick={() => handleJumpPalace(selectedT1.chiIdx)}
                >
                  Bổ trợ: {TuViNarrator.getPalacePlainMeta(selectedT1.key).plain}
                </button>
                <button
                  type="button"
                  className="tuvi-detail__rel-chip"
                  onClick={() => handleJumpPalace(selectedT2.chiIdx)}
                >
                  Bổ trợ: {TuViNarrator.getPalacePlainMeta(selectedT2.key).plain}
                </button>
              </div>
              <button
                type="button"
                className="tuvi-btn tuvi-btn--soft"
                onClick={() => onOpenDeepPalace?.(selectedPalace.chiIdx)}
              >
                <span>Phân tích chuyên sâu {selectedPlainMeta.plain}</span>{" "}
                <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              </button>
            </div>

            <div className="tuvi-detail__tabs" role="tablist" aria-label="Lọc danh sách sao trong cung">
              <button
                type="button"
                role="tab"
                aria-selected={activeDetailTab === "core"}
                className={`tuvi-detail__tab${activeDetailTab === "core" ? " is-active" : ""}`}
                onClick={() => setActiveDetailTab("core")}
              >
                Sao Hỗ Trợ ({coreList.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDetailTab === "caution"}
                className={`tuvi-detail__tab${activeDetailTab === "caution" ? " is-active" : ""}`}
                onClick={() => setActiveDetailTab("caution")}
              >
                Thử Thách &amp; Năm ({cautionList.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDetailTab === "all"}
                className={`tuvi-detail__tab${activeDetailTab === "all" ? " is-active" : ""}`}
                onClick={() => setActiveDetailTab("all")}
              >
                Tất cả ({allList.length})
              </button>
            </div>

            <div className="tuvi-detail__star-grid">
              {activeStarList.length ? (
                activeStarList.map((s) => {
                  const def = TuViData.STARS[s.id];
                  const bName = s.brightness
                    ? TuViData.BRIGHTNESS_LABELS[s.brightness]?.name
                    : "";
                  const elClass = s.category === "luu" ? "is-luu" : `is-${s.element}`;
                  return (
                    <button
                      key={`${s.id}-${selectedPalace.chiIdx}`}
                      type="button"
                      className="tuvi-detail__star-card"
                      onClick={() => onOpenStarModal?.(s.id, selectedPalace.chiIdx)}
                    >
                      <div className="tuvi-detail__star-card-head">
                        <strong className={elClass}>{s.name}</strong>
                        <span>{bName || def?.group || ""}</span>
                      </div>
                      <p>{def?.short || ""}</p>
                    </button>
                  );
                })
              ) : (
                <p className="tuvi-detail__role">
                  Không có sao thuộc nhóm này tại mảng {selectedPlainMeta.plain}.
                </p>
              )}
            </div>
          </article>

          <div className="tuvi-insights__side">
            <article className="tuvi-card">
              <header className="tuvi-card__head">
                <div
                  ref={sideTabGlider.containerRef}
                  className="tuvi-side-tabs"
                  id="tuvi-side-tabs"
                  role="tablist"
                  aria-label="Chuyển đổi Cách Cục và Lưu Niên"
                >
                  <span
                    ref={sideTabGlider.gliderRef}
                    className="tuvi-glider"
                    role="presentation"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    id="tuvi-side-tab-patterns"
                    role="tab"
                    aria-selected={activeSideTab === "patterns"}
                    aria-controls="tuvi-side-pane-patterns"
                    className={`tuvi-side-tabs__btn${activeSideTab === "patterns" ? " is-active" : ""}`}
                    onClick={() => setActiveSideTab("patterns")}
                  >
                    Cách Cục (<span id="tuvi-pattern-count">{chart.patterns.length}</span>)
                  </button>
                  <button
                    type="button"
                    id="tuvi-side-tab-luunien"
                    role="tab"
                    aria-selected={activeSideTab === "luunien"}
                    aria-controls="tuvi-side-pane-luunien"
                    className={`tuvi-side-tabs__btn${activeSideTab === "luunien" ? " is-active" : ""}`}
                    onClick={() => setActiveSideTab("luunien")}
                  >
                    Hạn <span id="tuvi-year-summary-title">{m.viewYear}</span>
                  </button>
                </div>
                <span className="tuvi-card__badge" id="tuvi-year-summary-age">
                  {m.tuoiMu} tuổi mụ • {m.viewYearCanChi}
                </span>
              </header>

              <div
                className="tuvi-side-pane"
                id="tuvi-side-pane-patterns"
                role="tabpanel"
                aria-labelledby="tuvi-side-tab-patterns"
                hidden={activeSideTab !== "patterns"}
              >
                <div className="tuvi-pattern-list" id="tuvi-pattern-list">
                  {chart.patterns.length ? (
                    chart.patterns.map((pat, idx) => (
                      <div key={idx} className={`tuvi-pattern tuvi-pattern--${pat.type}`}>
                        <h3 className="tuvi-pattern__name">{pat.name}</h3>
                        <p className="tuvi-pattern__desc">{pat.desc}</p>
                      </div>
                    ))
                  ) : (
                    <p className="tuvi-detail__role">
                      Lá số cân bằng ôn hòa, không thiên lệch cực đoan theo một cách cục đơn lẻ.
                    </p>
                  )}
                </div>
              </div>

              <div
                className="tuvi-side-pane"
                id="tuvi-side-pane-luunien"
                role="tabpanel"
                aria-labelledby="tuvi-side-tab-luunien"
                hidden={activeSideTab !== "luunien"}
              >
                <div className="tuvi-han-summary" id="tuvi-han-summary">
                  <p className="tuvi-han-summary__note">
                    Năm <strong>{m.viewYear}</strong>, trọng tâm biến động rơi vào mảng{" "}
                    <strong>{TuViNarrator.getPalacePlainMeta(tvPalace.key).plain}</strong> (cung{" "}
                    {tvPalace.name}). Bấm từng sao Lưu Niên để chiếu thẳng lên bàn:
                  </p>
                  <div className="tuvi-han-summary__luu-grid">
                    {luuItems.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        className="tuvi-han-summary__luu-btn"
                        onClick={() => handleJumpPalace(it.chiIdx, { scroll: true })}
                      >
                        <strong>{it.starName}</strong>
                        <span>{it.plainPalace}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Popup tooltip giải nghĩa sao tức thời khi rê chuột trên Desktop */}
      {tooltip ? (
        <div
          className="tuvi-star-tooltip"
          id="tuvi-star-tooltip"
          role="tooltip"
          style={{ top: `${tooltip.top}px`, left: `${tooltip.left}px` }}
        >
          <div className="tuvi-star-tooltip__head">
            <strong className="tuvi-star-tooltip__name">{tooltip.name}</strong>
            <span className="tuvi-star-tooltip__tag">{tooltip.tag}</span>
          </div>
          <p className="tuvi-star-tooltip__text">{tooltip.text}</p>
          <span className="tuvi-star-tooltip__hint">
            Bấm vào tên sao để xem chi tiết theo ngữ cảnh cung
          </span>
        </div>
      ) : null}
    </>
  );
}

export default TuViChartBoard;
