const COMPARE_SAMPLE_PAIRS = [
  { label: "0914.913.187 vs 0913.586.019", a: "0914.913.187", b: "0913.586.019" },
  { label: "0988.886.819 vs 0912.181.710", a: "0988.886.819", b: "0912.181.710" },
];

function toneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  return "is-neutral";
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
    <section id="sim-panel-compare" className="sim-panel is-anim-in" role="tabpanel">
      <form
        className="sim-search-card sim-search-card--compare"
        onSubmit={handleFormSubmit}
        noValidate
      >
        <div className="sim-compare-inputs">
          <div className="sim-input-wrap">
            <label htmlFor="sim-phone-a" className="sim-field__label">
              Số SIM 1
            </label>
            <div className="sim-input-box">
              <input
                id="sim-phone-a"
                type="tel"
                inputMode="tel"
                maxLength={18}
                value={phoneA}
                onChange={(e) => onChangePhoneA?.(e.target.value)}
                placeholder="Ví dụ: 0914.913.187"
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

          <div className="sim-input-wrap">
            <label htmlFor="sim-phone-b" className="sim-field__label">
              Số SIM 2
            </label>
            <div className="sim-input-box">
              <input
                id="sim-phone-b"
                type="tel"
                inputMode="tel"
                maxLength={18}
                value={phoneB}
                onChange={(e) => onChangePhoneB?.(e.target.value)}
                placeholder="Ví dụ: 0913.586.019"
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
            <span>{isLoading ? "Đang so sánh..." : "So sánh ngay"}</span>
          </button>
        </div>

        {errorMessage ? (
          <p id="sim-compare-error" role="alert" className="sim-error">
            {errorMessage}
          </p>
        ) : null}

        <div className="sim-samples" aria-label="Thử nhanh cặp SIM mẫu">
          <span className="sim-samples__label">Thử nhanh:</span>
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
        <div className="sim-compare-result" aria-live="polite">
          <section className="sim-card sim-compare-verdict" aria-label="Kết luận so sánh trực tiếp">
            <div className="sim-compare-verdict__head">
              <div>
                <span className="sim-card__eyebrow">Kết luận so sánh trực tiếp</span>
                <h2 className="sim-compare-verdict__title">{comparison.verdict}</h2>
              </div>

              <div className="sim-compare-verdict__actions">
                <button type="button" className="ai-trigger-btn" onClick={onAskAiCompare}>
                  <span className="ai-trigger-btn__dot" aria-hidden="true" />
                  <span>Hỏi AI luận sâu</span>
                </button>

                <button type="button" className="sim-btn sim-btn--primary" onClick={onSaveCompare}>
                  <span className="sim-sym sim-sym--sparkle" aria-hidden="true" />
                  <span>Lưu so sánh</span>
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
                      <span className="sim-pill">
                        {label} • {data.carrier}
                      </span>
                      {isWinner ? <span className="sim-pill is-good">Ưu thế hơn</span> : null}
                    </div>

                    <h3>{data.formatted}</h3>

                    <div className={`sim-compare-card__score ${toneClass(data.grade?.tone)}`}>
                      <strong>{data.totalScore}</strong>
                      <span>
                        / 100đ • {data.grade?.label}
                      </span>
                    </div>

                    <ul className="sim-compare-card__facts">
                      <li>
                        Bát Cực:{" "}
                        <strong>
                          {data.layers.batCuc.goodCount} Cát / {data.layers.batCuc.badCount} Hung
                        </strong>
                      </li>
                      <li>
                        Quẻ Mai Hoa: <strong>{data.layers.iching.primaryHex?.name}</strong> (Hỗ:{" "}
                        {data.layers.iching.nuclearHex?.name})
                      </li>
                      <li>
                        Linh Động Số #{data.layers.van9LinhDong.linhDongKey}:{" "}
                        <strong>{data.layers.van9LinhDong.linhDong?.title}</strong>
                      </li>
                    </ul>

                    <button
                      type="button"
                      className="sim-btn sim-btn--ghost"
                      onClick={() => onInspectSingle?.(data.digits)}
                    >
                      <span>Xem chi tiết &amp; hóa giải {label}</span>
                    </button>
                  </article>
                );
              })}
            </div>

            <div className="sim-compare-table-wrap">
              <table className="sim-compare-table">
                <thead>
                  <tr>
                    <th>Hạng mục</th>
                    <th>SIM 1 ({comparison.phoneA.formatted})</th>
                    <th>SIM 2 ({comparison.phoneB.formatted})</th>
                    <th>Đánh giá</th>
                  </tr>
                </thead>
                <tbody>
                  {(comparison.layerComparison || []).map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td className={row.winner === "A" ? "is-win" : undefined}>
                        <strong>{row.scoreA}</strong> / {row.maxScore}đ
                      </td>
                      <td className={row.winner === "B" ? "is-win" : undefined}>
                        <strong>{row.scoreB}</strong> / {row.maxScore}đ
                      </td>
                      <td>
                        <span
                          className={`sim-pill ${row.winner === "tie" ? "is-neutral" : "is-good"}`}
                        >
                          {row.winner === "A"
                            ? "SIM 1 hơn"
                            : row.winner === "B"
                              ? "SIM 2 hơn"
                              : "Ngang nhau"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <strong>Tổng điểm chuẩn hóa</strong>
                    </td>
                    <td className={comparison.winner === "A" ? "is-win" : undefined}>
                      <strong>{comparison.phoneA.totalScore}</strong> / 100đ
                    </td>
                    <td className={comparison.winner === "B" ? "is-win" : undefined}>
                      <strong>{comparison.phoneB.totalScore}</strong> / 100đ
                    </td>
                    <td>
                      <span
                        className={`sim-pill ${
                          comparison.winner === "tie" ? "is-neutral" : "is-good"
                        }`}
                      >
                        {comparison.winner === "tie"
                          ? "Tương đương"
                          : comparison.winner === "A"
                            ? `SIM 1 +${Math.abs(comparison.scoreDiff)}đ`
                            : `SIM 2 +${Math.abs(comparison.scoreDiff)}đ`}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

export default SimCompareSection;
