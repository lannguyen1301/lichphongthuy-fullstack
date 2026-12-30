"use client";

export function BaziLuckCyclesSection({ chart, onOpenLuck }) {
  if (!chart) return null;

  const { genderDestinyTag, pillars, currentLiuNianLabel, luckCycles8 } = chart;

  const handleKeyDown = (event, idx) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenLuck?.(idx);
    }
  };

  return (
    <section className="bazi-card bazi-luck-section" aria-labelledby="heading-major-luck">
      <header className="bazi-card__head">
        <div>
          <h2 className="bazi-card__title" id="heading-major-luck">
            Chu Kỳ 8 Đại Vận (10 Năm) &amp; Vận Trình Lưu Niên
          </h2>
          <p className="bazi-card__sub" id="bazi-luck-direction-note">
            Mệnh {genderDestinyTag} — Đại Vận khởi từ Trụ Tháng ({pillars[1]?.canchi}), mỗi đại vận
            cai quản 10 năm cuộc đời.
          </p>
        </div>

        <div className="bazi-luck-section__meta">
          <span className="bazi-card__tag" id="bazi-current-liunian-pill">
            {currentLiuNianLabel}
          </span>
        </div>
      </header>

      {/* Lưới Bento Sole 3 - 4 - 1 */}
      <div className="bazi-luck-grid" id="bazi-luck-grid">
        {luckCycles8.map((lk, idx) => {
          const zodiacImgPath = `/assets/icons/zodiac/${lk.branchObj.zodiac}`;
          const isWide = idx === 7;

          if (isWide) {
            return (
              <article
                key={lk.step}
                className={`bazi-luck-card bazi-luck-card--wide${lk.isCurrentLuck ? " is-current-luck" : ""} has-bento-tooltip`}
                role="button"
                tabIndex={0}
                aria-haspopup="dialog"
                onClick={() => onOpenLuck?.(idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              >
                <span className="bazi-luck-card__bg-wrap" aria-hidden="true">
                  <img src={zodiacImgPath} alt="" className="bazi-luck-card__watermark" />
                </span>
                <div className="bazi-luck-card__wide-left">
                  <div className="bazi-luck-card__top">
                    <span className="bazi-luck-card__step">
                      Đại Vận {lk.step} • Hậu Vận Viên Mãn
                    </span>
                    <span className="bazi-luck-card__ages">
                      {lk.ageRange} ({lk.yearRange})
                    </span>
                  </div>
                  <div className="bazi-luck-card__mid">
                    <span className="bazi-luck-card__zodiac-box">
                      <img src={zodiacImgPath} alt="" aria-hidden="true" />
                    </span>
                    <div className="bazi-luck-card__canchi-group">
                      <strong className="bazi-luck-card__canchi">{lk.canchi}</strong>
                      <span className="bazi-luck-card__tengod">Sao chủ vận: {lk.tenGod}</span>
                    </div>
                  </div>
                  <div className="bazi-luck-card__foot">
                    <span className="bazi-luck-card__napam">Nạp âm: {lk.napAm}</span>
                    <span className="bazi-luck-card__stage">Vận: {lk.lifeStage}</span>
                  </div>
                </div>
                <div className="bazi-luck-card__wide-right">
                  <strong>Tổng kết Hậu Vận &amp; Lời khuyên Dưỡng Sinh</strong>
                  <p>
                    Giai đoạn {lk.ageRange} đi qua đại vận <b>{lk.canchi}</b> ({lk.napAm}), sao chủ
                    đạo là <b>{lk.tenGod}</b>. Đây là thời kỳ thu hoạch phúc đức, an hưởng gia đạo
                    và truyền trao kinh nghiệm cho thế hệ kế thừa.
                  </p>
                </div>
                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">
                    ✦ Đại Vận {lk.step}: {lk.canchi} ({lk.yearRange})
                  </strong>
                  <span className="bento-tooltip__desc">
                    Giai đoạn {lk.ageRange}. Sao chủ vận: {lk.tenGod}, Nạp âm {lk.napAm}, Vòng
                    trường sinh: {lk.lifeStage}.
                  </span>
                  <span className="bento-tooltip__tag">
                    ✦ Bấm để xem chi tiết Đại Vận {lk.canchi} &#8594;
                  </span>
                </span>
              </article>
            );
          }

          return (
            <article
              key={lk.step}
              className={`bazi-luck-card${lk.isCurrentLuck ? " is-current-luck" : ""} has-bento-tooltip`}
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              onClick={() => onOpenLuck?.(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="bazi-luck-card__bg-wrap" aria-hidden="true">
                <img src={zodiacImgPath} alt="" className="bazi-luck-card__watermark" />
              </span>
              <div className="bazi-luck-card__top">
                <span className="bazi-luck-card__step">Đại Vận {lk.step}</span>
                <span className="bazi-luck-card__ages">{lk.ageRange}</span>
              </div>
              <div className="bazi-luck-card__mid">
                <span className="bazi-luck-card__zodiac-box">
                  <img src={zodiacImgPath} alt="" aria-hidden="true" />
                </span>
                <div className="bazi-luck-card__canchi-group">
                  <strong className="bazi-luck-card__canchi">{lk.canchi}</strong>
                  <span className="bazi-luck-card__tengod">{lk.tenGod}</span>
                </div>
              </div>
              <div className="bazi-luck-card__foot">
                <span className="bazi-luck-card__napam">{lk.napAm}</span>
                <span className="bazi-luck-card__stage">{lk.lifeStage}</span>
              </div>
              <span className="bento-tooltip" role="tooltip">
                <strong className="bento-tooltip__title">
                  ✦ Đại Vận {lk.step}: {lk.canchi} ({lk.yearRange})
                </strong>
                <span className="bento-tooltip__desc">
                  Giai đoạn {lk.ageRange}. Sao chủ vận: {lk.tenGod}, Nạp âm {lk.napAm}, Vòng trường
                  sinh: {lk.lifeStage}.
                </span>
                <span className="bento-tooltip__tag">
                  ✦ Bấm để xem chi tiết Đại Vận {lk.canchi} &#8594;
                </span>
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default BaziLuckCyclesSection;
