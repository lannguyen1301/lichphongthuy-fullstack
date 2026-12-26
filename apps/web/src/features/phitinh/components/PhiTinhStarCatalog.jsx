import { useMemo, useState } from "react";
import phitinhCatalogData from "@lichphongthuy/shared-engines/data/phitinh-data.json" with { type: "json" };
import { BentoModal } from "@/components/bento/index.js";
import PhiTinhStarArtwork from "@/features/phitinh/components/PhiTinhStarArtwork.jsx";

const CATALOG_FILTERS = [
  { key: "all", label: "Tất cả 9 Sao" },
  { key: "good", label: "Cát Tinh Vận 9" },
  { key: "bad", label: "Sao Cần Giữ Tĩnh" },
];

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

  return (
    <>
      <section className="pt-catalog" aria-label="Kho 9 Thẻ Cửu Tinh Huyền Không">
        <div className="pt-catalog__head">
          <div>
            <span className="pt-catalog__eyebrow">Cẩm nang Hạ Nguyên Vận 9 (2024–2043)</span>
            <h2 className="pt-catalog__title">Kho 9 Thẻ Bài Cửu Tinh &amp; 81 Tổ Hợp Nhị Tinh</h2>
            <p className="pt-catalog__sub">
              Chạm vào từng lá bài để soi trọn bộ ý nghĩa chuyển vận, cách kích hoạt – tiết chế
              thực dụng và tra cứu 9 cặp tổ hợp Sơn – Hướng tương ứng.
            </p>
          </div>

          <div className="pt-catalog__filters" role="group" aria-label="Lọc danh mục 9 sao">
            {CATALOG_FILTERS.map((f) => {
              const isActive = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={isActive}
                  className={`pt-filter-chip${isActive ? " is-active" : ""}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-catalog__grid">
          {filteredStars.map((star) => (
            <button
              key={star.num}
              type="button"
              className="pt-star-card"
              onClick={() => onOpenStarNum?.(star.num)}
            >
              <div className="pt-star-card__media">
                <PhiTinhStarArtwork star={star} />

                <div className="pt-star-card__hover-pop" aria-hidden="true">
                  <span
                    className={`pt-star-card__hover-badge pt-star-card__hover-badge--${
                      star.nature === "good" ? "good" : "bad"
                    }`}
                  >
                    {star.period9Status}
                  </span>
                  <strong className="pt-star-card__hover-domain">{star.domain}</strong>
                  <p className="pt-star-card__hover-desc">{star.shortDesc}</p>
                  <span className="pt-star-card__hover-cta">
                    <span>Soi thẻ &amp; 9 tổ hợp Nhị Tinh</span>
                    <span className="pt-sym pt-sym--arrow-right" />
                  </span>
                </div>
              </div>

              <div className="pt-star-card__meta">
                <div className="pt-star-card__name-group">
                  <span className="pt-star-card__ico-box" aria-hidden="true">
                    <span className={`pt-ico pt-ico--star-${star.num}`} />
                  </span>
                  <div>
                    <strong className="pt-star-card__title">{star.fullName}</strong>
                    <span className="pt-star-card__sub">
                      Hành {star.elementVn} • Cung {star.trigram}
                    </span>
                  </div>
                </div>

                <span
                  className={`pt-star-card__nature pt-star-card__nature--${
                    star.nature === "good" ? "good" : "bad"
                  }`}
                >
                  {star.nature === "good" ? "Cát" : "Tĩnh"}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* MODAL SOI THẺ BÀI CỬU TINH & 9 TỔ HỢP NHỊ TINH */}
      <BentoModal
        open={Boolean(activeStar)}
        onClose={onCloseStarModal}
        category={activeStar ? `Cửu Tinh Đồ • Sao số ${activeStar.num}` : "Cửu Tinh"}
        title={activeStar ? `${activeStar.fullName} (${activeStar.hanzi})` : ""}
        maxWidth="84rem"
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
                <PhiTinhStarArtwork star={activeStar} />
              </div>

              <div className="pt-star-showcase__info">
                <div className="pt-star-showcase__pills">
                  <span className="pt-pill pt-pill--accent">{activeStar.period9Status}</span>
                  <span className="pt-pill">
                    Hành {activeStar.elementVn} • Quái {activeStar.trigram}
                  </span>
                  <span className="pt-pill">{activeStar.domain}</span>
                </div>

                <p className="pt-star-showcase__desc">{activeStar.shortDesc}</p>

                {activeStar.period9Shift ? (
                  <p className="km-muted">{activeStar.period9Shift}</p>
                ) : null}

                <div className="pt-star-showcase__box pt-star-showcase__box--activate">
                  <strong>
                    <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
                    <span>Cách kích hoạt &amp; ứng dụng thuận</span>
                  </strong>
                  <p>{activeStar.activate}</p>
                </div>

                <div className="pt-star-showcase__box pt-star-showcase__box--remedy">
                  <strong>
                    <span className="pt-sym pt-sym--warn" aria-hidden="true" />
                    <span>Nguyên tắc tiết chế &amp; hóa giải thực dụng</span>
                  </strong>
                  <p>{activeStar.remedy}</p>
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
