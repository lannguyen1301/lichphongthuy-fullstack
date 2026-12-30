"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SlidingPills } from "@/components/bento/index.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { getTooltipEdgeClass, getYearCanChi, toSlug } from "../utils/utilCore.js";
import {
  FENGSHUI_DICT,
  FS_FILTER_OPTIONS,
  filterFengShuiDict,
  findNapAmByYear,
  parseProfileBirthDate,
} from "../utils/exploreUtils.js";

/**
 * FengShuiToolsPanel — Mục 10: Từ Điển Bách Khoa Phong Thủy & Lục Thập Hoa Giáp (port 1:1 từ util-explore.js)
 * - 44 mục đầy đủ: 30 Nạp Âm Ngũ Hành (chuẩn màu el-icon + micro-animation theo hành),
 *   6 Khổng Minh Lục Diệu, 8 Bát Quái Hậu Thiên.
 * - Đồng bộ bộ lọc 2 chiều với Sub-Navbar (?tab=fengshui&tool=...) + highlight thuật ngữ (?napam=/?lucdieu=/?bagua=).
 * - Hỗ trợ nút nhỏ "Nạp từ Hồ sơ" khi user đăng nhập có ngày sinh để tìm nhanh Nạp Âm bản mệnh.
 */
export function FengShuiToolsPanel({
  activeSub = "fs-all",
  highlightTerm = "",
  onSelectSub,
  onOpenDetailModal,
}) {
  const { isAuthenticated, user } = useAuth();
  const profileBirth = useMemo(() => parseProfileBirthDate(user), [user]);
  const profileNapAm = useMemo(
    () => (profileBirth ? findNapAmByYear(profileBirth.year) : null),
    [profileBirth]
  );

  const [query, setQuery] = useState("");
  const [localHighlight, setLocalHighlight] = useState("");
  const highlightedCardRef = useRef(null);

  const effectiveFilter = FS_FILTER_OPTIONS.some((o) => o.value === activeSub)
    ? activeSub
    : "fs-all";

  const normHighlight = useMemo(
    () => toSlug(localHighlight || highlightTerm || ""),
    [localHighlight, highlightTerm]
  );

  const filteredItems = useMemo(
    () => filterFengShuiDict({ filterKey: effectiveFilter, query }),
    [effectiveFilter, query]
  );

  useEffect(() => {
    if (!normHighlight || !highlightedCardRef.current) return undefined;
    const timer = window.setTimeout(() => {
      highlightedCardRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "center",
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [normHighlight, effectiveFilter]);

  const handleFilterChange = (nextFilter) => {
    setLocalHighlight("");
    if (typeof onSelectSub === "function") {
      onSelectSub(nextFilter);
    }
  };

  const handleReset = () => {
    setQuery("");
    setLocalHighlight("");
    if (typeof onSelectSub === "function") {
      onSelectSub("fs-all");
    }
  };

  const handleFillFromProfile = () => {
    if (!profileBirth || !profileNapAm) return;
    const canChi = getYearCanChi(profileBirth.year);
    setQuery(canChi);
    setLocalHighlight(profileNapAm.slug);
    if (typeof onSelectSub === "function" && effectiveFilter !== "fs-napam") {
      onSelectSub("fs-napam");
    }
  };

  const openDictModal = (item) => {
    if (!item || !onOpenDetailModal) return;
    onOpenDetailModal({
      category: `Từ Điển Bách Khoa Phong Thủy • ${item.groupLabel}`,
      title: item.title,
      visual: {
        iconSrc: item.icon,
        label: item.sub.split("•")[0].trim(),
        isZodiacFiltered: item.isFiltered,
        isElementIcon: Boolean(item.elemKey),
        elementKey: item.elemKey || undefined,
      },
      pills: [item.sub, item.groupLabel],
      box1Title: "Ý nghĩa & Bản chất cổ học",
      desc: item.desc,
      box2Title: "Ứng dụng & Lời khuyên hài hòa",
      advice: item.advice,
      actionTo: "/bat-tu",
      actionLabel: "Phân tích chuyên sâu trên Bàn Bát Tự",
    });
  };

  return (
    <section
      className="util-panel"
      id="panel-fengshui"
      data-panel-cat="fengshui"
      aria-label="Từ điển Cổ học Phong Thủy"
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              Từ Điển Bách Khoa Phong Thủy &amp; Lục Thập Hoa Giáp
            </h2>
            <p className="util-card__sub">
              Lọc nhanh theo hệ thống Nạp Âm, Lục Diệu, Bát Quái hoặc bấm trực tiếp vào thẻ để mở
              luận giải ứng dụng
            </p>
          </div>

          <div className="util-fs-head-tools">
            {isAuthenticated && profileBirth && profileNapAm ? (
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={handleFillFromProfile}
                title={`Tra nhanh Nạp Âm năm ${getYearCanChi(profileBirth.year)} (${profileNapAm.title}) từ Hồ sơ bản mệnh`}
              >
                <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                <span>Nạp từ Hồ sơ</span>
              </button>
            ) : null}

            <div className="util-search-wrap" role="search">
              <input
                type="search"
                id="fs-search-input"
                className="util-field__input"
                aria-label="Tìm kiếm nhanh thuật ngữ trong Từ điển Phong Thủy"
                placeholder="Tìm nhanh: Hải Trung Kim, Tốc Hỷ, Quẻ Càn..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </header>

        {/* Thanh lọc nhóm trực quan đồng bộ SlidingPills */}
        <div className="util-fs-toolbar">
          <SlidingPills
            value={effectiveFilter}
            onChange={handleFilterChange}
            options={FS_FILTER_OPTIONS}
            size="sm"
            ariaLabel="Lọc nhóm thuật ngữ Từ điển Cổ học"
            idPrefix="fs-filter"
          />

          <span className="util-card__tag" id="fs-count-badge" aria-live="polite">
            {filteredItems.length} mục
          </span>
        </div>

        <div className="util-catalog-grid" id="fs-dict-grid">
          {filteredItems.length === 0 ? (
            <div className="util-fs-empty">
              <p>Không tìm thấy thuật ngữ phù hợp với từ khóa hiện tại.</p>
              <button
                type="button"
                className="util-fs-chip is-active"
                id="fs-reset-btn"
                onClick={handleReset}
              >
                Hiển thị lại toàn bộ {FENGSHUI_DICT.length} mục
              </button>
            </div>
          ) : (
            filteredItems.map((item, visibleIdx) => {
              const isSel = Boolean(
                normHighlight &&
                  (item.slug.includes(normHighlight) || normHighlight.includes(item.slug))
              );
              const edgeCls = getTooltipEdgeClass(visibleIdx, 3);

              return (
                <article
                  key={item.slug}
                  ref={isSel ? highlightedCardRef : undefined}
                  className={`util-bento-item util-fs-card${
                    isSel ? " is-current-highlight" : ""
                  } has-bento-tooltip${edgeCls}`}
                  data-fs-idx={item.index}
                  data-fs-group={item.groupCode}
                  data-fs-anim={item.animKind}
                  role="button"
                  tabIndex={0}
                  aria-label={`${item.title}, ${item.sub}`}
                  onClick={() => openDictModal(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openDictModal(item);
                    }
                  }}
                >
                  <span className="util-bento-item__bg-wrap" aria-hidden="true">
                    <img
                      src={item.icon}
                      alt=""
                      className={
                        item.elemKey
                          ? "util-bento-item__watermark el-icon"
                          : "util-bento-item__watermark"
                      }
                      data-element={item.elemKey || undefined}
                    />
                  </span>

                  <div className="util-bento-item__top">
                    <span
                      className={`util-bento-item__icon-box${
                        item.isFiltered ? " util-bento-item__icon-box--filtered" : ""
                      }`}
                    >
                      <img
                        src={item.icon}
                        alt=""
                        aria-hidden="true"
                        className={item.elemKey ? "el-icon" : undefined}
                        data-element={item.elemKey || undefined}
                      />
                    </span>
                    <span
                      className={`util-bento-item__badge util-fs-badge--${item.groupCode}`}
                    >
                      {item.groupLabel}
                    </span>
                  </div>

                  <div className="util-bento-item__body">
                    <strong className="util-bento-item__title">{item.title}</strong>
                    <span className="util-bento-item__sub">{item.sub}</span>
                  </div>

                  <p className="util-bento-item__desc">{item.desc}</p>

                  <footer className="util-bento-item__foot">
                    <span>Xem luận giải ứng dụng</span>
                    <i
                      className="util-ico util-ico--sm util-ico--arrow-right"
                      aria-hidden="true"
                    />
                  </footer>

                  <span className="bento-tooltip" role="tooltip">
                    <strong className="bento-tooltip__title">{item.title}</strong>
                    <span className="bento-tooltip__desc">
                      {item.desc} {item.advice}
                    </span>
                    <span className="bento-tooltip__tag">
                      Bấm để mở thẻ giải nghĩa {item.title}
                    </span>
                  </span>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}

export default FengShuiToolsPanel;
