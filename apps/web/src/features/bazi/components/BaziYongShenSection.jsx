"use client";

import { ELEMENT_INFO_MAP } from "../utils/baziConstants.js";

export function BaziYongShenSection({ chart, onOpenGod, onOpenRemedy }) {
  if (!chart) return null;

  const { strengthState, strengthAdvice, yongShinKey, xiShinKey, jiShinKey, remedies } = chart;

  const godItems = [
    {
      mod: "yong",
      role: "Dụng Thần (Chủ đạo)",
      key: yongShinKey,
      obj: ELEMENT_INFO_MAP[yongShinKey],
      desc: "Nguyên tố quan trọng nhất giúp điều hầu và cân bằng toàn bộ lá số Bát Tự.",
    },
    {
      mod: "xi",
      role: "Hỷ Thần (Trợ lực)",
      key: xiShinKey,
      obj: ELEMENT_INFO_MAP[xiShinKey],
      desc: "Nguyên tố cát lành tương trợ cho Dụng Thần, mang lại quý nhân và cơ hội thuận lợi.",
    },
    {
      mod: "ji",
      role: "Kỵ Thần (Cần tiết chế)",
      key: jiShinKey,
      obj: ELEMENT_INFO_MAP[jiShinKey],
      desc: "Nguyên tố dễ gây mất cân bằng mệnh cục; nên tiết chế màu sắc hoặc phương vị thuộc hành này.",
    },
  ];

  const handleKey = (event, fn) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fn();
    }
  };

  return (
    <section
      className="bazi-card bazi-card--grow bazi-yongshin-card"
      aria-labelledby="heading-yongshin"
    >
      <header className="bazi-card__head">
        <div>
          <h2 className="bazi-card__title" id="heading-yongshin">
            Dụng Thần, Hỷ Thần &amp; Phương Pháp Cân Bằng Mệnh Cục
          </h2>
          <p className="bazi-card__sub" id="bazi-strength-subtitle">
            {strengthAdvice}
          </p>
        </div>
        <span className="bazi-card__tag" id="bazi-strength-badge">
          {strengthState}
        </span>
      </header>

      {/* 3 Thẻ Cốt Lõi: Dụng Thần | Hỷ Thần | Kỵ Thần */}
      <div className="bazi-gods-grid" id="bazi-gods-grid">
        {godItems.map((g) => (
          <article
            key={g.mod}
            className={`bazi-god-box bazi-god-box--${g.mod} has-bento-tooltip has-el-icon-hover`}
            role="button"
            tabIndex={0}
            aria-haspopup="dialog"
            onClick={() => onOpenGod?.(g.role, g.key)}
            onKeyDown={(e) => handleKey(e, () => onOpenGod?.(g.role, g.key))}
          >
            <span className="bazi-god-box__bg-wrap" aria-hidden="true">
              <img
                src={`/assets/icons/${g.obj.icon}`}
                alt=""
                className="bazi-god-box__watermark"
              />
            </span>
            <div className="bazi-god-box__top">
              <span className="bazi-god-box__icon-wrap">
                <img
                  src={`/assets/icons/${g.obj.icon}`}
                  alt=""
                  aria-hidden="true"
                  className="el-icon"
                  data-element={g.key}
                  data-element-anim="hover"
                />
              </span>
              <span className="bazi-god-box__role">{g.role}</span>
            </div>
            <strong className="bazi-god-box__elem">{g.obj.name}</strong>
            <p className="bazi-god-box__desc">{g.desc}</p>
            <span className="bento-tooltip" role="tooltip">
              <strong className="bento-tooltip__title">
                ✦ {g.role}: {g.obj.name}
              </strong>
              <span className="bento-tooltip__desc">
                {g.desc} Hướng hợp: {g.obj.directions}.
              </span>
              <span className="bento-tooltip__tag">
                ✦ Bấm để mở thẻ phân tích {g.role} &#8594;
              </span>
            </span>
          </article>
        ))}
      </div>

      {/* 4 Hộp Ứng Dụng Cải Vận Thực Tiễn */}
      <div className="bazi-remedy-grid" id="bazi-remedy-grid">
        {remedies.map((r, idx) => (
          <article
            key={r.label}
            className="bazi-remedy-box has-bento-tooltip"
            role="button"
            tabIndex={0}
            aria-haspopup="dialog"
            onClick={() => onOpenRemedy?.(idx)}
            onKeyDown={(e) => handleKey(e, () => onOpenRemedy?.(idx))}
          >
            <span className="bazi-remedy-box__bg-wrap" aria-hidden="true">
              <img src={r.icon} alt="" className="bazi-remedy-box__watermark" />
            </span>
            <div className="bazi-remedy-box__head">
              <div className="bazi-remedy-box__title-wrap">
                <span className="bazi-remedy-box__icon-wrap">
                  <img src={r.icon} alt="" aria-hidden="true" />
                </span>
                <span className="bazi-remedy-box__label">{r.label}</span>
              </div>
              <span className="bazi-remedy-box__tag">{r.tag}</span>
            </div>
            <strong className="bazi-remedy-box__val">{r.val}</strong>
            <p className="bazi-remedy-box__sub">{r.sub}</p>
            <span className="bento-tooltip" role="tooltip">
              <strong className="bento-tooltip__title">✦ {r.label}</strong>
              <span className="bento-tooltip__desc">
                {r.val}. {r.sub}
              </span>
              <span className="bento-tooltip__tag">
                ✦ Bấm để xem hướng dẫn ứng dụng chi tiết &#8594;
              </span>
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}

export default BaziYongShenSection;
