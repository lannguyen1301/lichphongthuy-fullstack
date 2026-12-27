const COMPARE_SAMPLE_PAIRS = [
  { label: "0912.345.678 vs 0988.686.868", a: "0912345678", b: "0988686868" },
  { label: "0909.136.868 vs 0979.397.979", a: "0909136868", b: "0979397979" },
];

function tonePill(tone) {
  if (tone === "good") return "is-good";
  if (tone === "bad") return "is-bad";
  return "is-warn";
}

export function SimCompareSection({
  phoneA = "",
  phoneB = "",
  onChangePhoneA,
  onChangePhoneB,
  onSubmitCompare,
  isLoading = false,
  errorMessage = "",
  comparison = null,
  onSaveCompare,
  onAskAiCompare,
  onInspectSingle,
}) {
  const handleFormSubmit = (event) => {
    event.preventDefault();
    onSubmitCompare?.(phoneA, phoneB);
  };

  return (
    <div className="sim-panel is-anim-in">
      <form className="sim-search-card" onSubmit={handleFormSubmit} noValidate>
        <div className="sim-compare-inputs">
          <div className="sim-field">
            <label htmlFor="sim-compare-a" className="sim-field__label">
              Số điện thoại 1 (SIM A)
            </label>
            <div className="sim-input-box">
              <input
                id="sim-compare-a"
                type="tel"
                inputMode="tel"
                value={phoneA}
                onChange={(e) => onChangePhoneA?.(e.target.value)}
                placeholder="Ví dụ: 0912.345.678"
                className="sim-input"
              />
              {phoneA ? (
                <button
                  type="button"
                  className="sim-input-clear"
                  aria-label="Xóa số SIM 1"
                  onClick={() => onChangePhoneA?.("")}
                >
                  <span className="sim-sym sim-sym--close" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <span className="sim-compare-vs" aria-hidden="true">
            VS
          </span>

          <div className="sim-field">
            <label htmlFor="sim-compare-b" className="sim-field__label">
              Số điện thoại 2 (SIM B)
            </label>
            <div className="sim-input-box">
              <input
                id="sim-compare-b"
                type="tel"
                inputMode="tel"
                value={phoneB}
                onChange={(e) => onChangePhoneB?.(e.target.value)}
                placeholder="Ví dụ: 0988.686.868"
                className="sim-input"
              />
              {phoneB ? (
                <button
                  type="button"
                  className="sim-input-clear"
                  aria-label="Xóa số SIM 2"
                  onClick={() => onChangePhoneB?.("")}
                >
                  <span className="sim-sym sim-sym--close" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <button
            type="submit"
            className="sim-btn sim-btn--primary sim-btn--lg"
            disabled={isLoading}
          >
            <span>{isLoading ? "Đang đối chiếu..." : "Đối chiếu 2 SIM"}</span>
          </button>
        </div>

        {errorMessage ? (
          <p role="alert" className="sim-error">
            {errorMessage}
          </p>
        ) : null}

        <div className="sim-samples">
          <span className="sim-samples__label">Thử cặp mẫu:</span>
          {COMPARE_SAMPLE_PAIRS.map((pair) => (
            <button
              key={pair.label}
              type="button"
              className="sim-sample-chip"
              onClick={() => {
                onChangePhoneA?.(pair.a);
                onChangePhoneB?.(pair.b);
                onSubmitCompare?.(pair.a, pair.b);
              }}
            >
              {pair.label}
            </button>
          ))}
        </div>
      </form>

      {comparison?.valid ? (
        <div className="sim-compare-result">
          <section className="sim-card" aria-label="Kết quả đối chiếu 2 SIM">
            <div className="sim-card__head">
              <div>
                <span className="sim-card__eyebrow">Bàn cân 4 tầng học thuật</span>
                <h2 className="sim-compare-verdict__title">{comparison.verdict}</h2>
              </div>

              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.8rem" }}>
                <button type="button" className="ai-trigger-btn" onClick={onAskAiCompare}>
                  <span className="ai-trigger-btn__dot" aria-hidden="true" />
                  <span>Hỏi AI luận sâu</span>
                </button>

                <button type="button" className="sim-btn sim-btn--primary" onClick={onSaveCompare}>
                  <span className="sim-sym sim-sym--sparkle" aria-hidden="true" />
                  <span>Lưu bản đối chiếu</span>
                </button>
              </div>
            </div>

            <div className="sim-compare-cards">
              {[
                { key: "A", label: "SIM 1", data: comparison.phoneA },
                { key: "B", label: "SIM 2", data: comparison.phoneB },
              ].map(({ key, label, data }) => {
                const isWinner = comparison.winner === key;
                return (
                  <article
                    key={key}
                    className={`sim-compare-card${isWinner ? " is-winner" : ""}`}
                  >
                    <div className="sim-compare-card__head">
                      <div>
                        <span className="sim-card__eyebrow">
                          {label} {isWinner ? "• Ưu thế hơn" : ""}
                        </span>
                        <h3>{data.formatted}</h3>
                      </div>
                      <span className={`sim-pill ${tonePill(data.grade?.tone)}`}>
                        {data.grade?.label}
                      </span>
                    </div>

                    <div className="sim-compare-card__score">
                      <strong>{data.totalScore}</strong>
                      <span>/ 100 điểm ({data.carrier})</span>
                    </div>

                    <ul className="sim-compare-card__facts">
                      <li>
                        • Bát Cực: <strong>{data.layers.batCuc.goodCount} Cát</strong> /{" "}
                        {data.layers.batCuc.badCount} Hung ({data.layers.batCuc.score}/40đ)
                      </li>
                      <li>
                        • Ngũ Hành: Vượng <strong>{data.layers.nguHanh.dominantElementVi}</strong> —{" "}
                        {data.layers.nguHanh.relation?.label}
                      </li>
                      <li>
                        • Quẻ Dịch: Chủ <strong>{data.layers.iching.primaryHex?.name}</strong> → Biến{" "}
                        <strong>{data.layers.iching.transformedHex?.name}</strong>
                      </li>
                      <li>
                        • Số lý 80: <strong>#{data.layers.van9LinhDong.linhDongKey}</strong> —{" "}
                        {data.layers.van9LinhDong.linhDong?.title}
                      </li>
                    </ul>

                    <div>
                      <button
                        type="button"
                        className="sim-btn sim-btn--ghost"
                        onClick={() => onInspectSingle?.(data.digits)}
                      >
                        <span>Phân tích sâu {data.formatted}</span>
                        <span className="sim-sym sim-sym--arrow-right" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="sim-compare-table-wrap">
              <table className="sim-compare-table">
                <thead>
                  <tr>
                    <th>Tầng chấm điểm</th>
                    <th>SIM 1 ({comparison.phoneA.formatted})</th>
                    <th>SIM 2 ({comparison.phoneB.formatted})</th>
                    <th>Chênh lệch</th>
                  </tr>
                </thead>
                <tbody>
                  {(comparison.layerComparison || []).map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td className={row.winner === "A" ? "is-win" : undefined}>
                        <strong>
                          {row.scoreA}/{row.maxScore}đ
                        </strong>
                      </td>
                      <td className={row.winner === "B" ? "is-win" : undefined}>
                        <strong>
                          {row.scoreB}/{row.maxScore}đ
                        </strong>
                      </td>
                      <td>
                        {row.winner === "tie"
                          ? "Ngang nhau"
                          : row.winner === "A"
                            ? `SIM 1 +${Math.abs(row.diff)}đ`
                            : `SIM 2 +${Math.abs(row.diff)}đ`}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <strong>Tổng điểm quy chuẩn</strong>
                    </td>
                    <td className={comparison.winner === "A" ? "is-win" : undefined}>
                      <strong>{comparison.phoneA.totalScore} / 100</strong>
                    </td>
                    <td className={comparison.winner === "B" ? "is-win" : undefined}>
                      <strong>{comparison.phoneB.totalScore} / 100</strong>
                    </td>
                    <td>
                      <strong>
                        {comparison.winner === "tie"
                          ? "Tương đương"
                          : comparison.winner === "A"
                            ? `SIM 1 +${Math.abs(comparison.scoreDiff)}đ`
                            : `SIM 2 +${Math.abs(comparison.scoreDiff)}đ`}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default SimCompareSection;
