import { SlidingPills } from "@/components/bento/index.js";
import { SimEngine } from "@/services/enginesClient.js";

const ELEMENT_ORDER = ["wood", "fire", "earth", "metal", "water"];

const ELEMENT_SYSTEM_OPTIONS = [
  { value: "lacthu", label: "Lạc Thư" },
  { value: "hado", label: "Hà Đồ" },
];

function toneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  return "is-neutral";
}

function modifierLabel(modifier) {
  if (modifier === "amplified") return "Kẹp 5 • Khuếch đại";
  if (modifier === "hidden") return "Kẹp 0 • Ẩn tàng";
  if (modifier === "mixed") return "Kẹp 0 & 5";
  return "";
}

function HexagramCard({ roleLabel, subNote, hex }) {
  if (!hex) return null;
  return (
    <article className={`sim-hex-card ${toneClass(hex.rating)}`}>
      <div className="sim-hex-card__top">
        <span className="sim-hex-card__role">{roleLabel}</span>
        <span className={`sim-pill ${toneClass(hex.rating)}`}>{hex.ratingLabel}</span>
      </div>

      <div className="sim-hex-card__head">
        <span className="sim-hex-card__symbol" aria-hidden="true">
          {hex.unicode || hex.upperTrigram?.symbol || "☰"}
        </span>
        <div>
          <h4 className="sim-hex-card__name">
            Quẻ #{hex.num}: {hex.name}
          </h4>
          <p className="sim-hex-card__trigrams">
            {hex.upperTrigram?.name} {hex.upperTrigram?.symbol} / {hex.lowerTrigram?.name}{" "}
            {hex.lowerTrigram?.symbol}
            {hex.hanzi ? ` • ${hex.hanzi}` : ""}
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
          {hex.keywords.slice(0, 3).map((kw, idx) => (
            <span key={`${kw}-${idx}`}>{kw}</span>
          ))}
        </div>
      ) : null}

      <div className="sim-hex-card__foot">
        <small>{subNote}</small>
        <small>Văn Vương #{hex.num}</small>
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

  const linhDongTone = van9LinhDong.linhDong?.tone;
  const linhDongLabel =
    linhDongTone === "good" ? "Cát" : linhDongTone === "bad" ? "Hung" : "Bình hòa";

  const count9 = van9LinhDong.van9?.count9 || 0;
  const count1 = van9LinhDong.van9?.count1 || 0;

  return (
    <div className="sim-academic-stack" aria-label="Phân tích học thuật 4 tầng chi tiết">
      {/* TẦNG 1: BÁT CỰC LINH SỐ */}
      <details className="sim-accordion" open>
        <summary className="sim-accordion__summary">
          <div className="sim-accordion__head">
            <span className="sim-card__eyebrow">Tầng 1 • Trọng số 40%</span>
            <h3 className="sim-card__title">Bát Cực Linh Số &amp; Quy tắc Chế Hóa</h3>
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
              Cát tinh: <strong>{batCuc.goodCount}</strong> cặp
            </span>
            <span className="sim-stat-chip is-bad">
              Hung tinh: <strong>{batCuc.badCount}</strong> cặp
            </span>
            <span className="sim-stat-chip">
              Dãy phân tích: <strong>{batCuc.activeDigits}</strong>
            </span>
          </div>

          {batCuc.tokens?.length > 0 ? (
            <div className="sim-tokens-grid">
              {batCuc.tokens.map((tk, idx) => {
                const modLbl = modifierLabel(tk.modifier);
                const hasTags = Boolean(tk.isTailZone || modLbl || tk.isRepeatedRun);
                return (
                  <article
                    key={`${tk.raw}-${idx}`}
                    className={`sim-token ${toneClass(tk.nature)}${tk.isTailZone ? " is-tail" : ""}`}
                  >
                    <div className="sim-token__top">
                      <span className="sim-token__digits">{tk.raw}</span>
                      <span
                        className="sim-token__lvl"
                        title={`Cấp độ năng lượng ${tk.level}/4`}
                      >
                        Cấp {tk.level}
                      </span>
                    </div>
                    <strong className="sim-token__star">{tk.starName}</strong>
                    <p className="sim-token__domain">{tk.domain}</p>
                    {hasTags ? (
                      <div className="sim-token__tags">
                        {tk.isTailZone ? <span className="sim-token__tail">Vùng đuôi</span> : null}
                        {modLbl ? <span className="sim-token__mod">{modLbl}</span> : null}
                        {tk.isRepeatedRun ? (
                          <span className="sim-token__mod">Lặp ×{tk.repeatCount}</span>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="sim-empty-note">
              Dãy số không tạo đủ cặp trường năng lượng Bát Cực rõ ràng.
            </p>
          )}

          <h4 className="sim-subhead">Tổ hợp Chế Hóa &amp; Phản Hóa liền kề</h4>
          {batCuc.combinations?.length > 0 ? (
            <div className="sim-combo-list">
              {batCuc.combinations.map((cb, idx) => (
                <div
                  key={`${cb.code || cb.label}-${idx}`}
                  className={`sim-combo-item ${toneClass(cb.tone)}`}
                >
                  <div className="sim-combo-item__head">
                    <strong>{cb.label}</strong>
                    <span className="sim-combo-item__pairs">
                      {cb.fromPair} + {cb.toPair}
                    </span>
                  </div>
                  <p>{cb.desc}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="sim-empty-note">
              Không có cặp chuyển tiếp Chế Hóa / Phản Hóa đặc biệt trong dãy số này.
            </p>
          )}

          {batCuc.highlights?.length > 0 || batCuc.warnings?.length > 0 ? (
            <div className="sim-callouts">
              {(batCuc.highlights || []).map((hl, idx) => (
                <div key={`hl-${idx}`} className="sim-callout is-good">
                  <strong>Điểm sáng:</strong> {hl}
                </div>
              ))}
              {(batCuc.warnings || []).map((wn, idx) => (
                <div key={`wn-${idx}`} className="sim-callout is-warn">
                  <strong>Lưu ý:</strong> {wn}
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
            <span className="sim-card__eyebrow">
              Tầng 3 • Trọng số 20% • Hào động {iching.movingLine}
            </span>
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
          <div className="sim-hex-grid sim-hex-grid--3">
            <HexagramCard
              roleLabel="Quẻ Chủ (Nền tảng)"
              subNote={`${iching.upperPart} / ${iching.lowerPart}`}
              hex={iching.primaryHex}
            />
            <HexagramCard
              roleLabel="Quẻ Hỗ (Nội hàm quá trình)"
              subNote="Hào 2–3–4 & 3–4–5"
              hex={iching.nuclearHex}
            />
            <HexagramCard
              roleLabel={`Quẻ Biến (Hào động ${iching.movingLine})`}
              subNote="Xu hướng dài hạn"
              hex={iching.transformedHex}
            />
          </div>
        </div>
      </details>

      {/* HÀNG ĐÔI: TẦNG 2 (NGŨ HÀNH) & TẦNG 4 (VẬN 9 + 80 LINH ĐỘNG) */}
      <div className="sim-two-col">
        <details className="sim-accordion" open>
          <summary className="sim-accordion__summary">
            <div className="sim-accordion__head">
              <span className="sim-card__eyebrow">
                Tầng 2 • Trọng số {nguHanh.maxScore}%
              </span>
              <h3 className="sim-card__title">
                Ngũ Hành ({nguHanh.systemShortLabel || "Lạc Thư"}) &amp; Âm Dương
              </h3>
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
              <span className="sim-sys-bar__label">Hệ quy đổi số:</span>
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
                ariaLabel="Chọn hệ quy đổi Ngũ Hành"
                className="sim-sys-switch"
              />
            </div>

            {nguHanh.systemDesc ? <p className="sim-sys-desc">{nguHanh.systemDesc}</p> : null}

            <div className="sim-yinyang">
              <div className="sim-yinyang__head">
                <span>
                  Âm (Chẵn): <strong>{nguHanh.yinCount}</strong> ({yinPct}%)
                </span>
                <span>
                  Dương (Lẻ): <strong>{nguHanh.yangCount}</strong> ({yangPct}%)
                </span>
              </div>
              <div className="sim-yinyang__bar" aria-hidden="true">
                <span className="sim-yinyang__yin" style={{ width: `${yinPct}%` }} />
                <span className="sim-yinyang__yang" style={{ width: `${yangPct}%` }} />
              </div>
              <p className="sim-yinyang__note">{nguHanh.yinYangLabel}</p>
            </div>

            <div className="sim-el-summary">
              <span>Hành chủ đạo của SIM:</span>
              <strong className={`sim-el-tag sim-el-tag--${nguHanh.dominantElement}`}>
                Hành {nguHanh.dominantElementVi}
              </strong>
              <span className="sim-el-rel">({nguHanh.relation?.label})</span>
            </div>

            <div className="sim-el-chart">
              {ELEMENT_ORDER.map((elKey) => {
                const count = nguHanh.elementCounts?.[elKey] || 0;
                const pct = Math.round((count / totalDigits) * 100);
                const isDom = nguHanh.dominantElement === elKey;
                return (
                  <div key={elKey} className={`sim-el-row${isDom ? " is-dominant" : ""}`}>
                    <span className={`sim-el-row__name sim-el-tag sim-el-tag--${elKey}`}>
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
                Tương sinh liền kề: <strong>{nguHanh.adjacentFlow?.sinhCount ?? 0}</strong> cặp
              </span>
              <span className="sim-stat-chip is-bad">
                Tương khắc liền kề: <strong>{nguHanh.adjacentFlow?.khacCount ?? 0}</strong> cặp
              </span>
            </div>
          </div>
        </details>

        <details className="sim-accordion" open>
          <summary className="sim-accordion__summary">
            <div className="sim-accordion__head">
              <span className="sim-card__eyebrow">Tầng 4 • Trọng số 10%</span>
              <h3 className="sim-card__title">Vận 9, Tổng Nút &amp; 80 Linh Động Số</h3>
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
                <span className="sim-kpi__label">Khí Vận 9 (2024–2043)</span>
                <strong className="sim-kpi__val">
                  {count9} số 9 • {count1} số 1
                </strong>
                <small>
                  {van9LinhDong.van9?.score ?? 0} / {van9LinhDong.van9?.maxScore ?? 3}đ
                </small>
              </div>

              <div className="sim-kpi">
                <span className="sim-kpi__label">Tổng Nút dãy số</span>
                <strong className="sim-kpi__val">{van9LinhDong.nut} nút</strong>
                <small>
                  Tổng {van9LinhDong.digitSum} • {van9LinhDong.nutScore} /{" "}
                  {van9LinhDong.nutMaxScore ?? 3}đ
                </small>
              </div>
            </div>

            <div className={`sim-linhdong ${toneClass(linhDongTone)}`}>
              <div className="sim-linhdong__head">
                <span className="sim-linhdong__num">
                  Số lý #{van9LinhDong.linhDongKey} (từ {van9LinhDong.tail4} ÷ 80)
                </span>
                <span className={`sim-pill ${toneClass(linhDongTone)}`}>{linhDongLabel}</span>
              </div>
              <h4 className="sim-linhdong__title">{van9LinhDong.linhDong?.title}</h4>
              <p className="sim-linhdong__desc">{van9LinhDong.linhDong?.meaning}</p>
            </div>

            <div className="sim-van9-insight">
              <div className="sim-van9-insight__row">
                <span>Đương Vận 9 (số 9)</span>
                <strong>
                  {count9 > 0 ? `Có ${count9} số — Đón vượng khí` : "Chưa có số 9"}
                </strong>
              </div>
              <div className="sim-van9-insight__row">
                <span>Sinh Khí tương lai (số 1)</span>
                <strong>
                  {count1 > 0 ? `Có ${count1} số — Tốt dài hạn` : "Chưa có số 1"}
                </strong>
              </div>
              <div className="sim-van9-insight__row">
                <span>Cung Lạc Thư 4 số cuối</span>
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
