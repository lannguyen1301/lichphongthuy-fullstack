"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = Number((2 * Math.PI * RING_RADIUS).toFixed(1));

function mapToneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  return "is-neutral";
}

function mapMeterTone(score, maxScore) {
  const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  if (pct >= 75) return "is-good";
  if (pct >= 55) return "is-neutral";
  return "is-warn";
}

export function SimHeroSection({
  analysis,
  personalization,
  onSaveClick,
  onShareClick,
  onAskAiClick,
  isSaved = false,
}) {
  if (!analysis) return null;

  const clampedScore = Math.max(0, Math.min(100, Number(analysis.totalScore) || 0));
  const dashOffset = Number((RING_CIRCUMFERENCE * (1 - clampedScore / 100)).toFixed(1));
  const ringTone = mapToneClass(analysis.grade?.tone);

  const { batCuc, nguHanh, iching, van9LinhDong } = analysis.layers || {};

  const meters = [
    {
      key: "batCuc",
      label: "1. Bát Cực Linh Số",
      score: batCuc?.score ?? 0,
      max: batCuc?.maxScore ?? 40,
    },
    {
      key: "nguHanh",
      label: nguHanh?.hasProfile ? "2. Ngũ Hành & Dụng Thần" : "2. Ngũ Hành & Âm Dương",
      score: nguHanh?.score ?? 0,
      max: nguHanh?.maxScore ?? 20,
    },
    {
      key: "iching",
      label: "3. Quẻ Kinh Dịch",
      score: iching?.score ?? 0,
      max: iching?.maxScore ?? 20,
    },
    {
      key: "van9",
      label: "4. Vận 9 & 80 Số",
      score: van9LinhDong?.score ?? 0,
      max: van9LinhDong?.maxScore ?? 10,
    },
  ];

  const subjectName = personalization?.subject?.fullName || "";

  return (
    <div className="sim-bento-hero">
      <section className="sim-card sim-score-card" aria-label="Điểm số tổng quan">
        <div className="sim-score-card__top">
          <div
            className={`sim-ring ${ringTone}`}
            role="img"
            aria-label={`Tổng điểm phong thủy ${clampedScore} trên 100, xếp loại ${analysis.grade?.label || ""}`}
          >
            <svg viewBox="0 0 128 128" className="sim-ring__svg" aria-hidden="true">
              <circle cx="64" cy="64" r={RING_RADIUS} className="sim-ring__track" />
              <circle
                cx="64"
                cy="64"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className="sim-ring__fill"
              />
            </svg>
            <div className="sim-ring__center">
              <strong className="sim-ring__value">{clampedScore}</strong>
              <span className="sim-ring__max">/ 100 điểm</span>
            </div>
          </div>

          <div className="sim-score-card__info">
            <div className="sim-score-card__badges">
              <span className={`sim-pill ${mapToneClass(analysis.grade?.tone)}`}>
                {analysis.grade?.label}
              </span>
              <span className="sim-pill">{analysis.carrier}</span>
            </div>

            <h2 className="sim-score-card__phone">{analysis.formatted}</h2>

            {analysis.lacThuPalace ? (
              <span className="sim-score-card__palace">Cung {analysis.lacThuPalace.label}</span>
            ) : null}
          </div>
        </div>

        <p className="sim-score-card__note">
          {nguHanh?.hasProfile ? (
            <>
              Đã đối chiếu Dụng Thần Bát Tự
              {subjectName ? (
                <>
                  {" "}
                  (<strong>{subjectName}</strong>)
                </>
              ) : null}{" "}
              — {nguHanh.relation?.label}.
            </>
          ) : (
            "Chấm theo thang chuẩn hóa 90đ → 100đ (nhập ngày & giờ sinh để soi đủ Tứ Trụ)."
          )}
        </p>

        <div className="sim-score-card__footer">
          <div className="sim-score-card__actions">
            <button type="button" className="sim-btn sim-btn--ghost" onClick={onShareClick}>
              <span className="sim-sym sim-sym--share" aria-hidden="true" />
              <span>Chia sẻ</span>
            </button>

            <Link
              to={`/ky-mon?tab=purpose&phone=${encodeURIComponent(analysis.digits)}`}
              className="sim-btn sim-btn--ghost"
            >
              <span>Soi trên Kỳ Môn</span>
              <span className="sim-sym sim-sym--arrow-right" aria-hidden="true" />
            </Link>
          </div>

          <div className="sim-score-card__fullstack">
            <button type="button" className="ai-trigger-btn" onClick={onAskAiClick}>
              <span className="ai-trigger-btn__dot" aria-hidden="true" />
              <span>Hỏi AI luận sâu</span>
            </button>

            <button type="button" className="sim-btn sim-btn--primary" onClick={onSaveClick}>
              <span className="sim-sym sim-sym--sparkle" aria-hidden="true" />
              <span>{isSaved ? "Đã lưu • Lưu mới" : "Lưu kết quả"}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="sim-bento-hero__right">
        <section className="sim-card sim-card--compact" aria-label="Phân bổ điểm 4 tầng">
          <div className="sim-card__head sim-card__head--tight">
            <span className="sim-card__eyebrow">Phân bổ điểm 4 tầng học thuật</span>
            <span className="sim-pill">Thang 100 điểm</span>
          </div>

          <div className="sim-meters sim-meters--grid">
            {meters.map((m) => {
              const pct = Math.min(
                100,
                Math.max(0, Math.round((m.score / Math.max(1, m.max)) * 100))
              );
              const fillTone = mapMeterTone(m.score, m.max);
              return (
                <div key={m.key} className="sim-meter">
                  <div className="sim-meter__head">
                    <span>{m.label}</span>
                    <strong>
                      {m.score}/{m.max}đ
                    </strong>
                  </div>
                  <div className="sim-meter__track">
                    <div
                      className={`sim-meter__fill ${fillTone}`.trim()}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="sim-card sim-card--compact" aria-label="Góc nhìn 3 trường phái">
          <div className="sim-card__head sim-card__head--tight">
            <span className="sim-card__eyebrow">Minh bạch góc nhìn 3 trường phái</span>
          </div>

          <div className="sim-perspectives">
            {(analysis.perspectives || []).map((p) => (
              <article key={p.key} className="sim-persp-item">
                <div className="sim-persp-item__head">
                  <span className="sim-persp-item__school">{p.school}</span>
                  <span className={`sim-pill ${mapToneClass(p.tone)}`}>{p.verdict}</span>
                </div>
                <p className="sim-persp-item__desc">{p.summary}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default SimHeroSection;
