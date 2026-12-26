import { SlidingPills } from "@/components/bento/index.js";
import { SimEngine } from "@/services/enginesClient.js";

const ELEMENT_ORDER = ["wood", "fire", "earth", "metal", "water"];

const ELEMENT_SYSTEM_OPTIONS = [
  { value: "lacthu", label: "Hậu Thiên Lạc Thư" },
  { value: "hado", label: "Tiên Thiên Hà Đồ" },
];

function hexRatingTone(rating) {
  if (rating === "dai_cat" || rating === "cat") return "is-good";
  if (rating === "hung") return "is-bad";
  return "is-warn";
}

function modifierLabel(modifier) {
  if (modifier === "amplified") return "Kẹp 5 khuếch đại";
  if (modifier === "hidden") return "Kẹp 0 ẩn tàng";
  if (modifier === "mixed") return "Kẹp 0 & 5";
  return "";
}

function HexagramCard({ role, weightLabel, hex }) {
  if (!hex) return null;
  return (
    <article className="sim-hex-card">
      <div className="sim-hex-card__top">
        <span className="sim-hex-card__role">
          {role} ({weightLabel})
        </span>
        <span className={`sim-pill ${hexRatingTone(hex.rating)}`}>{hex.ratingLabel}</span>
      </div>

      <div className="sim-hex-card__head">
        <span className="sim-hex-card__symbol" aria-hidden="true">
          {hex.unicode || hex.upperTrigram?.symbol || "☰"}
        </span>
        <div>
          <h4 className="sim-hex-card__name">
            #{hex.num} • {hex.name}
          </h4>
          <p className="sim-hex-card__trigrams">
            Thượng {hex.upperTrigram?.name} ({hex.upperTrigram?.symbol}) • Hạ{" "}
            {hex.lowerTrigram?.name} ({hex.lowerTrigram?.symbol})
          </p>
        </div>
      </div>

      {hex.summary ? <p className="sim-hex-card__summary">{hex.summary}</p> : null}

      {hex.advice ? (
        <p className="sim-hex-card__advice">
          <strong>Lời khuyên:</strong> {hex.advice}
        </p>
      ) : null}

      {Array.isArray(hex.keywords) && hex.keywords.length > 0 ? (
        <div className="sim-hex-card__keywords">
          {hex.keywords.slice(0, 4).map((kw, idx) => (
            <span key={`${kw}-${idx}`}>{kw}</span>
          ))}
        </div>
      ) : null}

      <div className="sim-hex-card__foot">
        <small>Văn Vương #{hex.num}</small>
        {hex.hanzi ? <small>{hex.hanzi}</small> : null}
      </div>
    </article>
  );
}

export function SimAcademicAccordions({
  analysis,
  elementSystem = "lacthu",
  onSwitchElementSystem,
  isSwitchingSystem = false,
}) {
  if (!analysis?.layers) return null;

  const { batCuc, nguHanh, iching, van9LinhDong } = analysis.layers;
  const totalDigits = Math.max(1, (nguHanh?.yinCount || 0) + (nguHanh?.yangCount || 0));
  const yinPct = Math.round(((nguHanh?.yinCount || 0) / totalDigits) * 100);
  const yangPct = 100 - yinPct;

  return (
    <div className="sim-academic-stack">
      {/* TẦNG 1: BÁT CỰC LINH SỐ */}
      <details className="sim-accordion" open>
        <summary className="sim-accordion__summary">
          <div className="sim-accordion__head">
            <span className="sim-card__eyebrow">Tầng 1 • Trọng số 40 điểm</span>
            <h3 className="sim-card__title">Bát Cực Linh Số &amp; Quy Tắc Chế Hóa Kẹp 0/5</h3>
          </div>
          <div className="sim-accordion__right">
            <span className="sim-card__score">
              {batCuc.score} / {batCuc.maxScore}đ
            </span>
            <span className="sim-accordion__chev-wrap" aria-hidden="true">
              <span className="sim-sym sim-sym--chev-down sim-accordion__chev" />
            </span>
          </div>
        </summary>

        <div className="sim-accordion__body">
          <div className="sim-stat-row">
            <span className="sim-stat-chip is-good">
              Cát tinh: <strong>{batCuc.goodCount} cặp</strong>
            </span>
            <span className="sim-stat-chip is-bad">
              Hung tinh: <strong>{batCuc.badCount} cặp</strong>
            </span>
            <span className="sim-stat-chip">
              Tổ hợp Chế/Phản hóa: <strong>{batCuc.combinations?.length || 0}</strong>
            </span>
            <span className="sim-stat-chip">
              Chuỗi xét: <strong>{batCuc.activeDigits}</strong>
            </span>
          </div>

          <h4 className="sim-subhead">Các cặp từ trường trượt theo thứ tự trước → sau</h4>
          {batCuc.tokens?.length > 0 ? (
            <div className="sim-tokens-grid">
              {batCuc.tokens.map((tk, idx) => {
                const modLbl = modifierLabel(tk.modifier);
                return (
                  <div
                    key={`${tk.raw}-${idx}`}
                    className={`sim-token ${tk.nature === "good" ? "is-good" : "is-bad"}${
                      tk.isTailZone ? " is-tail" : ""
                    }`}
                  >
                    <div className="sim-token__top">
                      <span className="sim-token__digits">{tk.raw}</span>
                      <span className="sim-token__lvl">Cấp {tk.level}</span>
                    </div>
                    <strong className="sim-token__star">{tk.starName}</strong>
                    <p className="sim-token__domain">{tk.domain}</p>
                    <div className="sim-token__tags">
                      {tk.isTailZone ? <span className="sim-token__tail">Vùng đuôi 60%</span> : null}
                      {modLbl ? <span className="sim-token__mod">{modLbl}</span> : null}
                      {tk.isRepeatedRun ? (
                        <span className="sim-token__mod">Lặp x{tk.repeatCount}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="sim-empty-note">Dãy số chưa đủ cặp neo khác 0/5 để lập từ trường Bát Cực.</p>
          )}

          {batCuc.combinations?.length > 0 ? (
            <>
              <h4 className="sim-subhead">Tổ hợp Chế Hóa &amp; Liên Kết Liền Kề</h4>
              <div className="sim-combo-list">
                {batCuc.combinations.map((cb, idx) => (
                  <div
                    key={`${cb.code}-${idx}`}
                    className={`sim-combo-item ${cb.tone === "good" ? "is-good" : "is-bad"}`}
                  >
                    <div className="sim-combo-item__head">
                      <strong>{cb.label}</strong>
                      <span className="sim-combo-item__pairs">
                        {cb.fromPair} ({cb.fromStar}) → {cb.toPair} ({cb.toStar})
                      </span>
                    </div>
                    <p>{cb.desc}</p>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {batCuc.highlights?.length > 0 || batCuc.warnings?.length > 0 ? (
            <div className="sim-callouts">
              {(batCuc.highlights || []).map((hl, idx) => (
                <div key={`hl-${idx}`} className="sim-callout is-good">
                  ✦ {hl}
                </div>
              ))}
              {(batCuc.warnings || []).map((wn, idx) => (
                <div key={`wn-${idx}`} className="sim-callout is-warn">
                  ▲ {wn}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </details>

      {/* TẦNG 3: QUẺ KINH DỊCH MAI HOA (CHỦ – HỖ – BIẾN) */}
      <details className="sim-accordion" open>
        <summary className="sim-accordion__summary">
          <div className="sim-accordion__head">
            <span className="sim-card__eyebrow">Tầng 3 • Trọng số 20 điểm</span>
            <h3 className="sim-card__title">Quẻ Kinh Dịch Mai Hoa (Chủ – Hỗ – Biến)</h3>
          </div>
          <div className="sim-accordion__right">
            <span className="sim-card__score">
              {iching.score} / {iching.maxScore}đ
            </span>
            <span className="sim-accordion__chev-wrap" aria-hidden="true">
              <span className="sim-sym sim-sym--chev-down sim-accordion__chev" />
            </span>
          </div>
        </summary>

        <div className="sim-accordion__body">
          <div className="sim-stat-row">
            <span className="sim-stat-chip">
              Nửa đầu (Thượng quái): <strong>{iching.upperPart}</strong> (Tổng {iching.upperSum})
            </span>
            <span className="sim-stat-chip">
              Nửa sau (Hạ quái): <strong>{iching.lowerPart}</strong> (Tổng {iching.lowerSum})
            </span>
            <span className="sim-stat-chip">
              Hào động: <strong>Hào {iching.movingLine}</strong>
            </span>
          </div>

          <div className="sim-hex-grid--3">
            <HexagramCard role="Quẻ Chủ • Nền tảng" weightLabel="10đ" hex={iching.primaryHex} />
            <HexagramCard role="Quẻ Hỗ • Quá trình" weightLabel="4đ" hex={iching.nuclearHex} />
            <HexagramCard role="Quẻ Biến • Xu hướng" weightLabel="6đ" hex={iching.transformedHex} />
          </div>
        </div>
      </details>

      {/* HÀNG ĐÔI: TẦNG 2 (NGŨ HÀNH) & TẦNG 4 (VẬN 9 + 80 LINH ĐỘNG) */}
      <div className="sim-two-col">
        <details className="sim-accordion" open>
          <summary className="sim-accordion__summary">
            <div className="sim-accordion__head">
              <span className="sim-card__eyebrow">
                Tầng 2 • Trọng số {nguHanh.maxScore} điểm
              </span>
              <h3 className="sim-card__title">Ngũ Hành Số, Dụng Thần &amp; Âm Dương</h3>
            </div>
            <div className="sim-accordion__right">
              <span className="sim-card__score">
                {nguHanh.score} / {nguHanh.maxScore}đ
              </span>
              <span className="sim-accordion__chev-wrap" aria-hidden="true">
                <span className="sim-sym sim-sym--chev-down sim-accordion__chev" />
              </span>
            </div>
          </summary>

          <div className="sim-accordion__body">
            <div className="sim-sys-bar">
              <span className="sim-sys-bar__label">Hệ quy chiếu Ngũ Hành số:</span>
              <SlidingPills
                size="sm"
                options={ELEMENT_SYSTEM_OPTIONS}
                value={elementSystem}
                onChange={(sys) => {
                  if (!isSwitchingSystem && sys !== elementSystem) {
                    onSwitchElementSystem?.(sys);
                  }
                }}
                roleMode="radiogroup"
                ariaLabel="Chọn hệ quy chiếu Ngũ Hành số"
                className="sim-sys-switch"
              />
            </div>

            <p className="sim-sys-desc">{nguHanh.systemDesc}</p>

            <div className="sim-yinyang">
              <div className="sim-yinyang__head">
                <span>Số chẵn (Âm): {nguHanh.yinCount}</span>
                <strong>{nguHanh.yinYangScore}/10đ</strong>
                <span>Số lẻ (Dương): {nguHanh.yangCount}</span>
              </div>
              <div className="sim-yinyang__bar" aria-hidden="true">
                <div className="sim-yinyang__yin" style={{ width: `${yinPct}%` }} />
                <div className="sim-yinyang__yang" style={{ width: `${yangPct}%` }} />
              </div>
              <p className="sim-yinyang__note">{nguHanh.yinYangLabel}</p>
            </div>

            <div className="sim-el-summary">
              <span>Hành chủ đạo (4 số cuối x2):</span>
              <span className={`sim-el-tag sim-el-tag--${nguHanh.dominantElement}`}>
                Hành {nguHanh.dominantElementVi}
              </span>
              <span className="sim-el-rel">• {nguHanh.relation?.label}</span>
            </div>

            <div className="sim-el-chart">
              {ELEMENT_ORDER.map((elKey) => {
                const count = nguHanh.elementCounts?.[elKey] || 0;
                const pct = Math.round((count / totalDigits) * 100);
                const isDom = nguHanh.dominantElement === elKey;
                return (
                  <div
                    key={elKey}
                    className={`sim-el-row${isDom ? " is-dominant" : ""}`}
                  >
                    <span className={`sim-el-tag sim-el-tag--${elKey}`}>
                      {SimEngine.ELEMENTS_VI[elKey]}
                    </span>
                    <div className="sim-el-row__track">
                      <div
                        className={`sim-el-row__fill sim-el-fill--${elKey}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="sim-el-row__val">
                      {count} số ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="sim-flow-row">
              <span className="sim-stat-chip is-good">
                Liền kề Tương sinh: <strong>{nguHanh.adjacentFlow?.sinhCount ?? 0}</strong>
              </span>
              <span className="sim-stat-chip is-bad">
                Liền kề Tương khắc: <strong>{nguHanh.adjacentFlow?.khacCount ?? 0}</strong>
              </span>
              <span className="sim-stat-chip">
                Bình hòa / Tỷ hòa: <strong>{nguHanh.adjacentFlow?.neutralCount ?? 0}</strong>
              </span>
            </div>
          </div>
        </details>

        <details className="sim-accordion" open>
          <summary className="sim-accordion__summary">
            <div className="sim-accordion__head">
              <span className="sim-card__eyebrow">Tầng 4 • Trọng số 10 điểm</span>
              <h3 className="sim-card__title">Cửu Tử Vận 9, Tổng Nút &amp; 80 Linh Động Số</h3>
            </div>
            <div className="sim-accordion__right">
              <span className="sim-card__score">
                {van9LinhDong.score} / {van9LinhDong.maxScore}đ
              </span>
              <span className="sim-accordion__chev-wrap" aria-hidden="true">
                <span className="sim-sym sim-sym--chev-down sim-accordion__chev" />
              </span>
            </div>
          </summary>

          <div className="sim-accordion__body">
            <div className="sim-kpi-grid">
              <div className="sim-kpi">
                <span className="sim-kpi__label">Khí Hạ Nguyên Vận 9 (2024–2043)</span>
                <strong className="sim-kpi__val">
                  {van9LinhDong.van9?.count9 || 0} số 9 • {van9LinhDong.van9?.count1 || 0} số 1
                </strong>
                <small>
                  Đương Vận Cửu Tử &amp; Sinh Khí Nhất Bạch: {van9LinhDong.van9?.score}/3đ
                </small>
              </div>

              <div className="sim-kpi">
                <span className="sim-kpi__label">Tổng Nút Dân Gian</span>
                <strong className="sim-kpi__val">
                  {van9LinhDong.nut} nút (Tổng {van9LinhDong.digitSum})
                </strong>
                <small>Điểm tổng nút: {van9LinhDong.nutScore}/3đ</small>
              </div>
            </div>

            <div
              className={`sim-linhdong ${
                van9LinhDong.linhDong?.tone === "good"
                  ? "is-good"
                  : van9LinhDong.linhDong?.tone === "bad"
                    ? "is-bad"
                    : ""
              }`.trim()}
            >
              <div className="sim-linhdong__head">
                <span className="sim-linhdong__num">
                  80 Linh Động Số • Số lý #{van9LinhDong.linhDongKey} (4 số cuối:{" "}
                  {van9LinhDong.tail4})
                </span>
                <span
                  className={`sim-pill ${
                    van9LinhDong.linhDong?.tone === "good"
                      ? "is-good"
                      : van9LinhDong.linhDong?.tone === "bad"
                        ? "is-bad"
                        : "is-warn"
                  }`}
                >
                  {van9LinhDong.linhDongScore}/{van9LinhDong.linhDongMaxScore}đ
                </span>
              </div>
              <h4 className="sim-linhdong__title">{van9LinhDong.linhDong?.title}</h4>
              <p className="sim-linhdong__desc">{van9LinhDong.linhDong?.meaning}</p>
            </div>

            <div className="sim-van9-insight">
              <div className="sim-van9-insight__row">
                <span>Công thức Số lý 80</span>
                <strong>
                  {van9LinhDong.tail4} mod 80 = {van9LinhDong.linhDongKey}
                </strong>
              </div>
              <div className="sim-van9-insight__row">
                <span>Cung Lạc Thư 4 số đuôi</span>
                <strong>{analysis.lacThuPalace?.label}</strong>
              </div>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}

export default SimAcademicAccordions;
