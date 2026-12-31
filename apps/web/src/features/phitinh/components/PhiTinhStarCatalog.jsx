import { useMemo, useState } from "react";
import phitinhCatalogData from "@lichphongthuy/shared-engines/data/phitinh-data.json" with { type: "json" };
import { BentoModal, SlidingPills } from "@/components/bento/index.js";
import PhiTinhStarArtwork from "@/features/phitinh/components/PhiTinhStarArtwork.jsx";

const CATALOG_FILTERS = [
  { value: "all", label: "Tất cả (9)" },
  { value: "good", label: "Cát tinh (5)" },
  { value: "bad", label: "Cần hóa giải (4)" },
];

const ELEMENT_CLASS_MAP = {
  metal: "is-kim",
  wood: "is-moc",
  water: "is-thuy",
  fire: "is-hoa",
  earth: "is-tho",
};

const pad2 = (n) => String(n ?? 0).padStart(2, "0");
const wrapStarNum = (n) => ((((Number(n) || 1) - 1) % 9) + 9) % 9 + 1;

export function getPhiTinhStarsCatalog() {
  return Array.isArray(phitinhCatalogData?.stars) ? phitinhCatalogData.stars : [];
}

export function getPhiTinhCombinations81() {
  return phitinhCatalogData?.combinations81 || {};
}

export function PhiTinhStarCatalog({
  selectedStarNum = null,
  onOpenStarNum,
  onCloseStarModal,
}) {
  const [filter, setFilter] = useState("all");
  const [comboRole, setComboRole] = useState("host"); // "host" (Sơn/Chủ) | "guest" (Hướng/Khách)

  const stars = useMemo(() => getPhiTinhStarsCatalog(), []);
  const combos81 = useMemo(() => getPhiTinhCombinations81(), []);

  const filteredStars = useMemo(() => {
    if (filter === "good") return stars.filter((s) => s.nature === "good");
    if (filter === "bad") return stars.filter((s) => s.nature === "bad");
    return stars;
  }, [stars, filter]);

  const activeStar = useMemo(
    () => (selectedStarNum ? stars.find((s) => s.num === Number(selectedStarNum)) || null : null),
    [stars, selectedStarNum]
  );

  const activeStarCombos = useMemo(() => {
    if (!activeStar) return [];
    const list = [];
    for (let other = 1; other <= 9; other += 1) {
      const key =
        comboRole === "host" ? `${activeStar.num}-${other}` : `${other}-${activeStar.num}`;
      const entry = combos81[key];
      if (entry) {
        const otherMeta = stars.find((s) => s.num === other);
        list.push({
          key,
          otherNum: other,
          otherName: otherMeta?.name || `Sao ${other}`,
          ...entry,
        });
      }
    }
    return list;
  }, [activeStar, comboRole, combos81, stars]);

  const activeElCls = activeStar ? ELEMENT_CLASS_MAP[activeStar.element] || "" : "";

  return (
    <>
      <section className="pt-catalog" aria-labelledby="pt-catalog-heading">
        <div className="pt-catalog__head">
          <div>
            <span className="pt-catalog__eyebrow">Thư viện Cửu Tinh Vận 9</span>
            <h2 className="pt-catalog__title" id="pt-catalog-heading">
              Bộ 9 Thẻ Bài Huyền Không Phi Tinh
            </h2>
            <p className="pt-catalog__sub">
              Bấm vào từng lá bài để phóng to tranh thiên văn tương tác, xem cách kích hoạt cát khí,
              hóa giải hung tinh và tra cứu 81 tổ hợp Nhị Tinh.
            </p>
          </div>

          <SlidingPills
            size="sm"
            className="pt-catalog__filters"
            roleMode="radiogroup"
            ariaLabel="Lọc 9 ngôi sao"
            options={CATALOG_FILTERS}
            value={filter}
            onChange={setFilter}
          />
        </div>

        <div className="pt-catalog__grid">
          {filteredStars.map((star) => {
            const elCls = ELEMENT_CLASS_MAP[star.element] || "";
            const isGood = star.nature === "good";
            const actionLabel = isGood ? "Kích hoạt" : "Hóa giải";
            const actionText = isGood ? star.activate : star.remedy;

            return (
              <button
                key={star.num}
                type="button"
                className="pt-star-card"
                aria-label={`Mở thẻ bài chi tiết ${star.fullName}`}
                onClick={() => onOpenStarNum?.(star.num)}
              >
                <div className="pt-star-card__media">
                  <PhiTinhStarArtwork star={star} />

                  <div className="pt-star-card__hover-pop" aria-hidden="true">
                    <span
                      className={`pt-star-card__hover-badge pt-star-card__hover-badge--${
                        isGood ? "good" : "bad"
                      }`}
                    >
                      {star.period9Status}
                    </span>
                    <strong className="pt-star-card__hover-domain">{star.domain}</strong>
                    <p className="pt-star-card__hover-desc">{star.shortDesc}</p>
                    {actionText ? (
                      <p className="pt-star-card__hover-tip">
                        <strong>{actionLabel}:</strong> {actionText}
                      </p>
                    ) : null}
                    <span className="pt-star-card__hover-cta">
                      <span>Phóng to thẻ &amp; xem chuyên sâu</span>
                      <span className="pt-sym pt-sym--arrow-right" />
                    </span>
                  </div>
                </div>

                <div className="pt-star-card__meta">
                  <div className="pt-star-card__name-group">
                    <span className={`pt-star-card__ico-box ${elCls}`.trim()} aria-hidden="true">
                      <span className={`pt-ico pt-ico--star-${star.num}`} />
                    </span>
                    <div>
                      <strong className="pt-star-card__title">
                        {pad2(star.num)}. {star.name}
                      </strong>
                      <span className="pt-star-card__sub">
                        {star.elementVn} • {star.period9Status}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`pt-star-card__nature pt-star-card__nature--${
                      isGood ? "good" : "bad"
                    }`}
                  >
                    {isGood ? "Cát tinh" : "Cần hóa giải"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* MODAL SOI THẺ BÀI CỬU TINH & 9 TỔ HỢP NHỊ TINH */}
      <BentoModal
        open={Boolean(activeStar)}
        onClose={onCloseStarModal}
        category={
          activeStar
            ? `${pad2(activeStar.num)}/09 • ${activeStar.hanzi} • Hành ${activeStar.elementVn}`
            : "Cửu Tinh"
        }
        title={activeStar ? activeStar.fullName : ""}
        maxWidth="88rem"
      >
        {activeStar ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
            {/* DẢI CHUYỂN NHANH 9 SAO */}
            <div className="ptd-star-strip" role="tablist" aria-label="Chuyển nhanh 9 ngôi sao">
              {stars.map((st) => {
                const isCurrent = st.num === activeStar.num;
                return (
                  <button
                    key={st.num}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    className={`ptd-star-pill${isCurrent ? " is-active" : ""}`}
                    onClick={() => onOpenStarNum?.(st.num)}
                  >
                    <span className={`pt-ico pt-ico--star-${st.num}`} aria-hidden="true" />
                    <span>
                      {st.num}. {st.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-star-showcase">
              <div className="pt-star-showcase__frame">
                <PhiTinhStarArtwork star={activeStar} priority />
              </div>

              <div className="pt-star-showcase__info">
                <div className="pt-star-showcase__pills">
                  <span className={`pt-pill ${activeElCls}`.trim()}>
                    <span className={`pt-ico pt-ico--star-${activeStar.num}`} aria-hidden="true" />
                    <span>
                      Hành {activeStar.elementVn} • Quẻ {activeStar.trigram}
                    </span>
                  </span>
                  <span
                    className={`pt-pill ${
                      activeStar.nature === "good" ? "pt-pill--accent" : "pt-pill--warn"
                    }`}
                  >
                    Vận 9: {activeStar.period9Status}
                  </span>
                </div>

                <p className="pt-star-showcase__desc">{activeStar.shortDesc}</p>

                {Array.isArray(activeStar.keywords) && activeStar.keywords.length > 0 ? (
                  <div className="pt-star-showcase__pills">
                    {activeStar.keywords.map((kw) => (
                      <span key={kw} className="pt-pill pt-pill--accent">
                        {kw}
                      </span>
                    ))}
                  </div>
                ) : null}

                {activeStar.period9Shift ? (
                  <p className="km-muted">{activeStar.period9Shift}</p>
                ) : null}

                <div className="pt-star-showcase__box pt-star-showcase__box--activate">
                  <strong>
                    <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
                    <span>Chủ quản &amp; Cách kích hoạt cát khí</span>
                  </strong>
                  <p>
                    <strong>Chủ quản:</strong> {activeStar.domain}.
                  </p>
                  <p style={{ marginTop: "0.45rem" }}>{activeStar.activate}</p>
                </div>

                <div className="pt-star-showcase__box pt-star-showcase__box--remedy">
                  <strong>
                    <span className="pt-sym pt-sym--warn" aria-hidden="true" />
                    <span>Lưu ý &amp; Cách hóa giải Ngũ Hành</span>
                  </strong>
                  <p>{activeStar.remedy}</p>
                </div>

                <div className="pt-star-showcase__nav">
                  <button
                    type="button"
                    className="pt-btn pt-btn--ghost pt-btn--sm"
                    onClick={() => onOpenStarNum?.(wrapStarNum(activeStar.num - 1))}
                  >
                    <span className="pt-sym pt-sym--arrow-left" aria-hidden="true" />
                    <span>Sao trước</span>
                  </button>
                  <button
                    type="button"
                    className="pt-btn pt-btn--ghost pt-btn--sm"
                    onClick={() => onOpenStarNum?.(wrapStarNum(activeStar.num + 1))}
                  >
                    <span>Sao kế tiếp</span>
                    <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* BẢNG 9 TỔ HỢP NHỊ TINH CỦA NGÔI SAO ĐANG SOI */}
            <div className="ptd-combos">
              <div className="ptd-combos__head">
                <div className="ptd-section-head">
                  <span className="ptd-section-head__eyebrow">Huyền Không Tử Bạch Quyết</span>
                  <h3 className="ptd-section-head__title">
                    9 Cặp Tổ Hợp Nhị Tinh của {activeStar.name}
                  </h3>
                </div>

                <div className="ptd-rating-filters" role="group" aria-label="Vai trò Sơn hoặc Hướng">
                  <button
                    type="button"
                    className={`pt-filter-chip${comboRole === "host" ? " is-active" : ""}`}
                    onClick={() => setComboRole("host")}
                  >
                    {activeStar.num} làm Chủ / Sơn tinh ({activeStar.num}–X)
                  </button>
                  <button
                    type="button"
                    className={`pt-filter-chip${comboRole === "guest" ? " is-active" : ""}`}
                    onClick={() => setComboRole("guest")}
                  >
                    {activeStar.num} làm Khách / Hướng tinh (X–{activeStar.num})
                  </button>
                </div>
              </div>

              <div className="ptd-combos__grid">
                {activeStarCombos.map((cb) => {
                  const ratingMod =
                    cb.rating === "good"
                      ? "good"
                      : cb.rating === "bad"
                        ? "bad"
                        : "neutral";
                  return (
                    <article
                      key={cb.key}
                      className={`ptd-combo-card ptd-combo-card--${ratingMod}`}
                    >
                      <div>
                        <div className="ptd-combo-card__top">
                          <span className="ptd-combo-card__pair">Cặp {cb.key}</span>
                          <span
                            className={`ptd-combo-card__rating ptd-combo-card__rating--${ratingMod}`}
                          >
                            {ratingMod === "good"
                              ? "Cát hợp"
                              : ratingMod === "bad"
                                ? "Cần hóa giải"
                                : "Trung hòa"}
                          </span>
                        </div>

                        <h4 className="ptd-combo-card__title" style={{ marginTop: "0.9rem" }}>
                          {cb.title}
                        </h4>
                        <p className="ptd-combo-card__summary" style={{ marginTop: "0.5rem" }}>
                          {cb.summary}
                        </p>
                      </div>

                      {cb.advice ? (
                        <div className="ptd-combo-card__advice">
                          <strong>Gợi ý bài trí:</strong> {cb.advice}
                        </div>
                      ) : null}

                      <div className="ptd-combo-card__foot">
                        <button
                          type="button"
                          className="ptd-combo-card__partner-link"
                          style={{ background: "transparent", border: 0, cursor: "pointer" }}
                          onClick={() => onOpenStarNum?.(cb.otherNum)}
                        >
                          <span>Xem sao {cb.otherName}</span>
                          <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </BentoModal>
    </>
  );
}

export default PhiTinhStarCatalog;
