"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";

const RING_RADIUS = 50;
const RING_CIRCUMFERENCE = Number((2 * Math.PI * RING_RADIUS).toFixed(2));

function mapToneClass(tone) {
  if (tone === "good") return "is-good";
  if (tone === "bad") return "is-bad";
  if (tone === "warn") return "is-warn";
  return "";
}

function mapMeterTone(score, maxScore) {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.72) return "is-good";
  if (ratio < 0.5) return "is-warn";
  return "";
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
  const dashOffset = Number((RING_CIRCUMFERENCE * (1 - clampedScore / 100)).toFixed(2));
  const ringTone =
    analysis.grade?.tone === "good"
      ? "is-good"
      : analysis.grade?.tone === "bad"
        ? "is-bad"
        : "is-warn";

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
      label: "2. Ngũ Hành & Âm Dương",
      score: nguHanh?.score ?? 0,
      max: nguHanh?.maxScore ?? 20,
    },
    {
      key: "iching",
      label: "3. Quẻ Kinh Dịch Mai Hoa",
      score: iching?.score ?? 0,
      max: iching?.maxScore ?? 20,
    },
    {
      key: "van9",
      label: "4. Vận 9 & 80 Linh Động",
      score: van9LinhDong?.score ?? 0,
      max: van9LinhDong?.maxScore ?? 10,
    },
  ];

  const subjectName = personalization?.subject?.fullName || "Bản mệnh đã chọn";

  return (
    <div className="sim-bento-hero">
      <article className="sim-card sim-score-card" aria-label="Tổng điểm Phong Thủy SIM">
        <div className="sim-score-card__top">
          <div className={`sim-ring ${ringTone}`} aria-hidden="true">
            <svg viewBox="0 0 120 120" className="sim-ring__svg">
              <circle cx="60" cy="60" r={RING_RADIUS} className="sim-ring__track" />
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className="sim-ring__fill"
              />
            </svg>
            <div className="sim-ring__center">
              <span className="sim-ring__value">{analysis.totalScore}</span>
              <span className="sim-ring__max">/ 100 điểm</span>
            </div>
          </div>

          <div className="sim-score-card__info">
            <div className="sim-score-card__badges">
              <span className={`sim-pill ${mapToneClass(analysis.grade?.tone)}`}>
                {analysis.grade?.label}
              </span>
              <span className="sim-pill">{analysis.carrier}</span>
              <span className="sim-pill">Hệ {nguHanh?.systemShortLabel || "Lạc Thư"}</span>
            </div>

            <h2 className="sim-score-card__phone">{analysis.formatted}</h2>

            {analysis.lacThuPalace ? (
              <span className="sim-score-card__palace">
                Cung Lạc Thư 4 số đuôi: {analysis.lacThuPalace.label}
              </span>
            ) : null}
          </div>
        </div>

        <p className="sim-score-card__note">
          {nguHanh?.hasProfile ? (
            <>
              Đã cá nhân hóa theo <strong>{subjectName}</strong> (Dụng Thần:{" "}
              <strong>{nguHanh.profileMatch?.dungThanVi || "Bản mệnh"}</strong>) —{" "}
              {nguHanh.relation?.label}.
            </>
          ) : (
            <>
              Chấm khách quan trên thang gốc <strong>{analysis.rawMax} điểm</strong> (quy chuẩn về
              100). Bật khai báo ngày giờ sinh ở thanh trên để đối chiếu thêm{" "}
              <strong>Dụng Thần Bát Tự</strong> (+10đ trọng số mệnh chủ).
            </>
          )}
        </p>

        <div className="sim-score-card__actions">
          <button type="button" className="ai-trigger-btn" onClick={onAskAiClick}>
            <span className="ai-trigger-btn__dot" aria-hidden="true" />
            <span>Hỏi AI luận sâu</span>
          </button>

          <button type="button" className="sim-btn sim-btn--primary" onClick={onSaveClick}>
            <span className="sim-sym sim-sym--sparkle" aria-hidden="true" />
            <span>{isSaved ? "Đã lưu • Lưu bản mới" : "Lưu kết quả SIM"}</span>
          </button>

          <button type="button" className="sim-btn sim-btn--ghost" onClick={onShareClick}>
            <span className="sim-sym sim-sym--share" aria-hidden="true" />
            <span>Chia sẻ</span>
          </button>

          <Link
            to={`/ky-mon?tab=purpose&phone=${encodeURIComponent(analysis.digits)}`}
            className="sim-btn sim-btn--ghost"
          >
            <span>Soi cung Kỳ Môn</span>
            <span className="sim-sym sim-sym--arrow-right" aria-hidden="true" />
          </Link>
        </div>
      </article>

      <div className="sim-bento-hero__right">
        <article className="sim-card sim-card--compact">
          <div className="sim-card__head sim-card__head--tight">
            <div>
              <span className="sim-card__eyebrow">Cấu trúc 4 tầng điểm</span>
              <h3 className="sim-card__title">Trọng số Học thuật Deterministic</h3>
            </div>
            <span className="sim-card__score">
              {analysis.rawTotal} / {analysis.rawMax} đ gốc
            </span>
          </div>

          <div className="sim-meters--grid">
            {meters.map((m) => {
              const pct = Math.min(100, Math.max(0, Math.round((m.score / Math.max(1, m.max)) * 100)));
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
        </article>

        <article className="sim-card sim-card--compact">
          <div className="sim-card__head sim-card__head--tight">
            <div>
              <span className="sim-card__eyebrow">Đối chiếu đa chiều</span>
              <h3 className="sim-card__title">Góc nhìn 3 Trường phái Cổ học</h3>
            </div>
          </div>

          <div className="sim-perspectives">
            {(analysis.perspectives || []).map((p) => (
              <div key={p.key} className="sim-persp-item">
                <div className="sim-persp-item__head">
                  <span className="sim-persp-item__school">{p.school}</span>
                  <span className={`sim-pill ${mapToneClass(p.tone)}`}>{p.verdict}</span>
                </div>
                <p className="sim-persp-item__desc">{p.summary}</p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}

export default SimHeroSection;
