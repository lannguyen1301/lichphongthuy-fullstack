"use client";

export function BaziPillarsBoard({ chart, onOpenPillar }) {
  if (!chart) return null;

  const { pillars, isUnknownHour } = chart;

  const handleKeyDown = (event, idx) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenPillar?.(idx);
    }
  };

  return (
    <section
      className="bazi-card bazi-card--grow bazi-pillars-board"
      aria-labelledby="heading-four-pillars"
    >
      <header className="bazi-card__head">
        <div>
          <h2 className="bazi-card__title" id="heading-four-pillars">
            {isUnknownHour
              ? "Bàn Lá Số Tam Trụ (Khuyết Trụ Giờ)"
              : "Bàn Lá Số Tứ Trụ Bát Tự (8 Chữ Can Chi)"}
          </h2>
          <p className="bazi-card__sub">
            Rê chuột để xem giải thích từng trụ hoặc bấm trực tiếp vào thẻ để mở luận giải Thập
            Thần, Tàng Can, Thần Sát và Vòng Trường Sinh
          </p>
        </div>
        <span className="bazi-card__tag">Tử Bình Tứ Trụ</span>
      </header>

      <div className="bazi-pillars-grid" id="bazi-pillars-grid">
        {pillars.map((p, idx) => {
          if (p.isUnknown) {
            return (
              <article
                key={p.id}
                className="bazi-pillar-col bazi-pillar-col--unknown has-bento-tooltip"
                role="button"
                tabIndex={0}
                aria-haspopup="dialog"
                onClick={() => onOpenPillar?.(idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              >
                <header className="bazi-pillar-col__head">
                  <span className="bazi-pillar-col__pillar-name">{p.shortTitle}</span>
                  <span className="bazi-pillar-col__ten-god">Khuyết giờ</span>
                </header>
                <div className="bazi-pillar-col__unknown-body">
                  <strong>Chưa rõ giờ sinh</strong>
                  <p>
                    Hệ thống đang lập Tam Trụ (Năm · Tháng · Ngày). Chọn canh giờ sinh để hoàn
                    thiện 8 chữ Tứ Trụ.
                  </p>
                </div>
                <footer className="bazi-pillar-col__foot">
                  <strong className="bazi-pillar-col__napam">Tam Trụ (6 chữ)</strong>
                  <span className="bazi-pillar-col__stage-pill">Bấm xem hướng dẫn</span>
                </footer>
                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">✦ Khuyết Trụ Giờ (Tam Trụ)</strong>
                  <span className="bento-tooltip__desc">
                    Bát Tự vẫn luận được bản chất Nhật Chủ và xu hướng Ngũ Hành qua 3 trụ Năm –
                    Tháng – Ngày.
                  </span>
                  <span className="bento-tooltip__tag">
                    ✦ Bấm xem cách xác định giờ sinh &#8594;
                  </span>
                </span>
              </article>
            );
          }

          return (
            <article
              key={p.id}
              className={`bazi-pillar-col${p.isDayMaster ? " bazi-pillar-col--daymaster" : ""} has-bento-tooltip`}
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              onClick={() => onOpenPillar?.(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="bazi-pillar-col__bg-wrap" aria-hidden="true">
                <img
                  src={`/assets/icons/zodiac/${p.branchObj.zodiac}`}
                  alt=""
                  className="bazi-pillar-col__watermark"
                />
              </span>

              <header className="bazi-pillar-col__head">
                <span className="bazi-pillar-col__pillar-name">{p.shortTitle}</span>
                <span
                  className={`bazi-pillar-col__ten-god${p.isDayMaster ? " bazi-pillar-col__ten-god--master" : ""}`}
                >
                  {p.tenGod}
                </span>
              </header>

              <div className="bazi-pillar-col__main-chars">
                <div className="bazi-pillar-col__stem-box">
                  <div className="bazi-pillar-col__char-info">
                    <small>Thiên Can ({p.stemObj.vnElem})</small>
                    <strong>{p.stemObj.name}</strong>
                  </div>
                  <span className="bazi-pillar-col__char-icon">
                    <img src={`/assets/icons/${p.stemObj.icon}`} alt="" aria-hidden="true" />
                  </span>
                </div>

                <div className="bazi-pillar-col__branch-box">
                  <div className="bazi-pillar-col__char-info">
                    <small>Địa Chi ({p.branchObj.vnElem})</small>
                    <strong>{p.branchObj.name}</strong>
                  </div>
                  <span className="bazi-pillar-col__char-icon bazi-pillar-col__char-icon--zodiac">
                    <img
                      src={`/assets/icons/zodiac/${p.branchObj.zodiac}`}
                      alt=""
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </div>

              <div className="bazi-pillar-col__hidden-stems">
                <span className="bazi-pillar-col__section-label">Tàng Can (Thập Thần)</span>
                <div className="bazi-pillar-col__hidden-list">
                  {p.hiddenDetails.map((h) => (
                    <span key={h.stemName} className="bazi-pillar-col__hidden-chip">
                      {h.stemName} <em>({h.tenGod})</em>
                    </span>
                  ))}
                </div>
              </div>

              <footer className="bazi-pillar-col__foot">
                <strong className="bazi-pillar-col__napam">{p.napAm}</strong>
                <span className="bazi-pillar-col__stage-pill">Trường sinh: {p.lifeStage}</span>
                {p.shenSha?.length > 0 ? (
                  <div className="bazi-pillar-col__shensha" aria-label="Thần Sát">
                    {p.shenSha.slice(0, 2).map((star) => (
                      <span key={star} className="bazi-pillar-col__shensha-tag">
                        {star}
                      </span>
                    ))}
                  </div>
                ) : null}
              </footer>

              <span className="bento-tooltip" role="tooltip">
                <strong className="bento-tooltip__title">
                  ✦ {p.fullTitle}: {p.canchi}
                </strong>
                <span className="bento-tooltip__desc">
                  {p.subRole}. Nạp âm {p.napAm}, sao {p.tenGod}, vận {p.lifeStage}
                  {p.shenSha?.length ? ` • Thần Sát: ${p.shenSha.join(", ")}` : ""}.
                </span>
                <span className="bento-tooltip__tag">
                  ✦ Bấm để mở luận giải {p.fullTitle} &#8594;
                </span>
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default BaziPillarsBoard;
