"use client";

import { ELEM_CLASS } from "../utils/xemtuoi-engine.js";

export default function XemTuoiPairResult({ result }) {
  if (!result) return null;

  const ringTone =
    result.grade === "great" ? "is-great" : result.grade === "bad" ? "is-bad" : "";

  return (
    <section className="xt-result-workspace" id="xt-pair-result" aria-live="polite">
      <div className="xt-score-hero">
        <div className="xt-profile-mini">
          <span className="xt-profile-mini__avatar" aria-hidden="true">
            <img src={`/assets/icons/zodiac/${result.pA.zodiacFile}.svg`} alt="" />
          </span>
          <div className="xt-profile-mini__info">
            <small>
              {result.pA.displayName} • {result.pA.genderLabel}
            </small>
            <strong>
              {result.pA.year} — {result.pA.canChi}
            </strong>
            <span className={ELEM_CLASS[result.pA.element] || ""}>
              {result.pA.napAm} • Cung {result.pA.kua.name} ({result.pA.kua.groupLabel})
            </span>
          </div>
        </div>

        <div className="xt-score-center">
          <div className={`xt-score-center__ring ${ringTone}`.trim()}>
            <strong>{result.score}</strong>
            <small>/ 100 điểm</small>
          </div>
          <span className={`xt-score-pill xt-score-pill--${result.grade}`}>
            {result.gradeLabel}
          </span>
        </div>

        <div className="xt-profile-mini">
          <span className="xt-profile-mini__avatar" aria-hidden="true">
            <img src={`/assets/icons/zodiac/${result.pB.zodiacFile}.svg`} alt="" />
          </span>
          <div className="xt-profile-mini__info">
            <small>
              {result.pB.displayName} • {result.pB.genderLabel}
            </small>
            <strong>
              {result.pB.year} — {result.pB.canChi}
            </strong>
            <span className={ELEM_CLASS[result.pB.element] || ""}>
              {result.pB.napAm} • Cung {result.pB.kua.name} ({result.pB.kua.groupLabel})
            </span>
          </div>
        </div>
      </div>

      <div className="xt-card">
        <header className="xt-card__head">
          <div>
            <h2 className="xt-card__title">
              Phân Tích Chi Tiết {result.criteria.length} Tiêu Chí
            </h2>
            <p className="xt-card__sub">
              Đánh giá minh bạch từng tầng Ngũ Hành, Can Chi và Cung Phi Bát Trạch.
            </p>
          </div>
        </header>
        <div className="xt-criteria-grid">
          {result.criteria.map((c) => (
            <article key={c.key} className={`xt-crit-card xt-crit-card--${c.tone}`}>
              <div className="xt-crit-card__top">
                <strong>{c.title}</strong>
                <span>
                  {c.score}/{c.max}đ
                </span>
              </div>
              <div className="xt-crit-card__label">{c.label}</div>
              <p>{c.desc}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="xt-card">
        <h2 className="xt-card__title">Lời Khuyên Ứng Dụng &amp; Hóa Giải</h2>
        <ul className="xt-advice-list">
          {result.adviceList.map((advice, idx) => (
            <li key={idx}>{advice}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
