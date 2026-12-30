import { SlidingPills } from "@/components/bento/index.js";

const DENSITY_OPTIONS = [
  { value: "full", label: "Đầy đủ" },
  { value: "compact", label: "Gọn" },
];

function toneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  if (tone === "info") return "is-info";
  return "";
}

export function KyMonBoardTab({
  chart,
  density = "full",
  onChangeDensity,
  onSelectCell,
}) {
  if (!chart) return null;

  const dayCell = (chart.cells || []).find((c) => c.hasDayStem) || null;
  const hourCell = (chart.cells || []).find((c) => c.hasHourStem) || null;

  return (
    <div className="km-panel is-anim-in">
      <div className="km-board-bar">
        <div className="km-legend">
          <span className="km-legend__item is-good">
            <i aria-hidden="true" />
            <span>Cát lợi mạnh</span>
          </span>
          <span className="km-legend__item is-bad">
            <i aria-hidden="true" />
            <span>Phạm Môn Bức / Kích Hình</span>
          </span>
          <span className="km-legend__item is-day">
            <i aria-hidden="true" />
            <span>Nhật Can (Chủ thể)</span>
          </span>
        </div>

        <div className="km-density" role="group" aria-label="Chọn mật độ hiển thị bảng 9 cung">
          <span className="km-density__label">Hiển thị ô:</span>
          <SlidingPills
            size="sm"
            options={DENSITY_OPTIONS}
            value={density}
            onChange={onChangeDensity}
            roleMode="radiogroup"
            ariaLabel="Chọn mật độ hiển thị bảng 9 cung"
            className="km-density__switch"
          />
        </div>
      </div>

      {/* KHUNG CỬU CUNG LẠC THƯ 3x3 (NAM TRÊN - BẮC DƯỚI) */}
      <div className="km-board-shell">
        <div className="km-board-axis km-board-axis--top" aria-hidden="true">
          <span>CHÍNH NAM (LY 9)</span>
        </div>

        <div
          className={`km-board${density === "compact" ? " is-compact" : ""}`}
          role="region"
          aria-label="Bàn Kỳ Môn Độn Giáp Cửu Cung 3 nhân 3"
        >
          {(chart.cells || []).map((cell) => {
            if (cell.isCenter) {
              return (
                <button
                  key={cell.palaceNum}
                  type="button"
                  className="km-cell km-cell--center"
                  aria-label={`Trung Cung 5 ký Khôn 2, Địa Bàn ${cell.earthStem}`}
                  onClick={() => onSelectCell?.(cell)}
                >
                  <span className="km-cell__palace-tag">Trung Cung 5</span>
                  <strong className="km-cell__center-ju">{chart.juLabel}</strong>
                  <span className="km-cell__center-stem">
                    Địa Bàn: <b>{cell.earthStem}</b>
                  </span>
                  <span className="km-cell__center-sub">Thiên Cầm ký Khôn 2</span>
                  <span className="km-cell__center-sub">
                    Đáp tại cung {chart.attachedCenterPalace}
                  </span>
                </button>
              );
            }

            const cellClasses = [
              "km-cell",
              toneClass(cell.tone),
              cell.hasDayStem ? "is-day-palace" : "",
            ]
              .filter(Boolean)
              .join(" ");

            const heavenLabel =
              cell.carriesCenter && cell.attachedStem
                ? `${cell.heavenStem}/${cell.attachedStem}`
                : cell.heavenStem;

            return (
              <button
                key={cell.palaceNum}
                type="button"
                className={cellClasses}
                aria-label={`Cung ${cell.palace?.trigram} ${cell.palaceNum}, ${cell.palace?.dir}, ${cell.gate?.name || "--"}, ${cell.star?.name || "--"}, điểm ${cell.score}`}
                onClick={() => onSelectCell?.(cell)}
              >
                <div className="km-cell__top">
                  <span className={`km-cell__deity ${toneClass(cell.deity?.nature)}`.trim()}>
                    {cell.deity?.name || "--"}
                  </span>
                  <span className="km-cell__score">{cell.score}đ</span>
                </div>

                <div className="km-cell__mid">
                  <div className="km-cell__left">
                    <span className={`km-cell__star ${toneClass(cell.star?.nature)}`.trim()}>
                      {cell.star?.name || "--"}
                      {cell.carriesCenter ? " + Cầm" : ""}
                    </span>
                    <strong className={`km-cell__gate ${toneClass(cell.gate?.nature)}`.trim()}>
                      {cell.gate?.name || "--"}
                    </strong>
                  </div>

                  <div className="km-cell__stems" title="Thiên Bàn / Địa Bàn">
                    <span className="km-cell__stem-top">{heavenLabel}</span>
                    <span className="km-cell__stem-bot">{cell.earthStem}</span>
                  </div>
                </div>

                <p className={`km-cell__inter ${toneClass(cell.interaction?.tone)}`.trim()}>
                  {cell.interaction?.name}
                </p>

                <div className="km-cell__foot">
                  <span className="km-cell__palace-tag">
                    {cell.palace?.trigram} {cell.palaceNum} • {cell.palace?.dir}
                  </span>

                  <div className="km-cell__badges">
                    {cell.hasDayStem ? <span className="km-marker is-day">Nhật Can</span> : null}
                    {cell.hasHourStem ? <span className="km-marker is-hour">Thời Can</span> : null}
                    {(cell.flags || []).map((fl) => (
                      <span key={fl.code} className={`km-flag ${toneClass(fl.tone)}`.trim()}>
                        {fl.label}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="km-board-axis km-board-axis--bottom" aria-hidden="true">
          <span>CHÍNH BẮC (KHẢM 1)</span>
        </div>
      </div>

      {/* LƯỚI 2 CỘT: XẾP HẠNG 8 CỬA & CÁCH CỤC NỔI BẬT */}
      <div className="km-two-col">
        <section className="km-card" aria-label="Xếp hạng 8 Cửa hiện tại">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Định lượng phương vị</span>
              <h2 className="km-card__title">Xếp hạng 8 Cửa hiện tại</h2>
            </div>
            <span className="km-card__hint">Bấm từng cửa để xem chi tiết</span>
          </div>

          <div className="km-gate-bars">
            {(chart.gateRankings || []).map((row) => {
              const toneCls = toneClass(row.tone);
              return (
                <button
                  key={row.palaceNum}
                  type="button"
                  className="km-gate-row"
                  onClick={() => {
                    const target = chart.palacesByNum?.[row.palaceNum];
                    if (target) onSelectCell?.(target);
                  }}
                >
                  <div className="km-gate-row__head">
                    <span className="km-gate-row__name">
                      <strong>{row.gateName}</strong> • {row.palaceName || row.dir}
                    </span>
                    <strong className={`km-gate-row__score ${toneCls}`.trim()}>
                      {row.score}/100
                    </strong>
                  </div>

                  <div className="km-gate-row__track">
                    <div
                      className={`km-gate-row__fill ${toneCls}`.trim()}
                      style={{ width: `${row.score}%` }}
                    />
                  </div>

                  <div className="km-gate-row__meta">
                    <span>
                      {row.starName} • {row.deityName}
                    </span>
                    <span className="km-gate-row__flags">
                      {(row.flags || []).map((fl) => (
                        <span key={fl.code} className={`km-flag ${toneClass(fl.tone)}`.trim()}>
                          {fl.label}
                        </span>
                      ))}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="km-card" aria-label="Cách Cục và Lưu ý nổi bật">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Điểm sáng &amp; Cảnh báo</span>
              <h2 className="km-card__title">Cách Cục &amp; Lưu ý nổi bật</h2>
            </div>
          </div>

          <div className="km-formations">
            <div className="km-quick-dirs">
              <div className="km-dir-box is-good">
                <h3>3 Phương vị đắc lợi</h3>
                <ul>
                  {(chart.bestDirections || []).map((d) => (
                    <li key={d.palaceNum}>
                      <strong>
                        {d.dir} ({d.gateName}):
                      </strong>{" "}
                      {d.score}đ — {d.starName}, {d.deityName}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="km-dir-box is-warn">
                <h3>2 Phương vị nên tránh</h3>
                <ul>
                  {(chart.avoidDirections || []).map((d) => (
                    <li key={d.palaceNum}>
                      <strong>
                        {d.dir} ({d.gateName}):
                      </strong>{" "}
                      {d.score}đ
                      {d.flags?.length
                        ? ` — ${d.flags.map((f) => f.label).join(", ")}`
                        : ""}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {chart.formations?.length > 0 ? (
              <div className="km-form-list">
                {chart.formations.slice(0, 6).map((fm) => (
                  <div key={fm.code || fm.label} className={`km-form-item ${toneClass(fm.tone)}`.trim()}>
                    <strong>{fm.label}</strong>
                    <p>{fm.desc}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="km-muted">
                Bàn hiện tại phân bố bình ổn, không phát sinh Phục Ngâm hay Phản Ngâm toàn bàn.
              </p>
            )}

            <div className="km-host-summary">
              <div className="km-host-summary__item">
                <span>Nhật Can ({chart.dayStem} • Chủ thể)</span>
                <strong>
                  {dayCell
                    ? `${dayCell.palace.trigram} ${dayCell.palaceNum} • ${dayCell.gate?.name}`
                    : "Ký Khôn 2"}
                </strong>
              </div>

              <div className="km-host-summary__item">
                <span>Thời Can ({chart.hourStem} • Sự việc)</span>
                <strong>
                  {hourCell
                    ? `${hourCell.palace.trigram} ${hourCell.palaceNum} • ${hourCell.gate?.name}`
                    : "Ký Khôn 2"}
                </strong>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default KyMonBoardTab;
