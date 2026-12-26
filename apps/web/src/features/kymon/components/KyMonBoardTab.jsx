import { SlidingPills } from "@/components/bento/index.js";

const DENSITY_OPTIONS = [
  { value: "full", label: "Đầy đủ" },
  { value: "compact", label: "Thu gọn" },
];

export function KyMonBoardTab({
  chart,
  density = "full",
  onChangeDensity,
  onSelectCell,
}) {
  if (!chart) return null;

  const dayCell = (chart.cells || []).find((c) => c.hasDayStem) || null;
  const hourCell = (chart.cells || []).find((c) => c.hasHourStem) || null;
  const attachedHost = chart.palacesByNum?.[chart.attachedCenterPalace];

  return (
    <div className="km-panel is-anim-in">
      <div className="km-board-bar">
        <div className="km-legend">
          <span className="km-legend__item is-good">
            <i aria-hidden="true" />
            <span>Cát cung (≥ 70đ)</span>
          </span>
          <span className="km-legend__item is-bad">
            <i aria-hidden="true" />
            <span>Hung / Phạm cách</span>
          </span>
          <span className="km-legend__item is-day">
            <i aria-hidden="true" />
            <span>Cung Nhật Can ({chart.dayStem})</span>
          </span>
        </div>

        <div className="km-density">
          <span className="km-density__label">Chế độ bàn:</span>
          <SlidingPills
            size="sm"
            options={DENSITY_OPTIONS}
            value={density}
            onChange={onChangeDensity}
            roleMode="radiogroup"
            ariaLabel="Chọn mật độ hiển thị bàn Cửu Cung"
            className="km-density__switch"
          />
        </div>
      </div>

      {/* KHUNG CỬU CUNG LẠC THƯ 3x3 (NAM TRÊN - BẮC DƯỚI) */}
      <div className="km-board-shell">
        <div className="km-board-axis">▲ PHƯƠNG NAM (LY 9) — ĐỊNH HƯỚNG CỔ HỌC</div>

        <div
          className={`km-board${density === "compact" ? " is-compact" : ""}`}
          role="grid"
          aria-label="Bàn Cửu Cung Kỳ Môn Độn Giáp"
        >
          {(chart.cells || []).map((cell) => {
            if (cell.isCenter) {
              return (
                <button
                  key={cell.palaceNum}
                  type="button"
                  className="km-cell km-cell--center"
                  onClick={() => onSelectCell?.(cell)}
                >
                  <strong className="km-cell__center-ju">{chart.juLabel}</strong>
                  <span className="km-cell__center-stem">
                    Trung Cung 5 • Địa bàn <strong>{cell.earthStem}</strong>
                  </span>
                  <span className="km-cell__center-sub">
                    Thiên Cầm &amp; Can {cell.earthStem} ký sang{" "}
                    {attachedHost
                      ? `${attachedHost.palace.trigram} ${attachedHost.palaceNum} (${attachedHost.palace.dir})`
                      : "Khôn 2"}
                  </span>
                </button>
              );
            }

            const cellClasses = [
              "km-cell",
              cell.tone === "good" ? "is-good" : cell.tone === "bad" ? "is-bad" : "",
              cell.hasDayStem ? "is-day-palace" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={cell.palaceNum}
                type="button"
                className={cellClasses}
                onClick={() => onSelectCell?.(cell)}
              >
                <div className="km-cell__top">
                  <span
                    className={`km-cell__deity${
                      cell.deity?.nature === "good"
                        ? " is-good"
                        : cell.deity?.nature === "bad"
                          ? " is-bad"
                          : ""
                    }`}
                  >
                    {cell.deity?.name}
                  </span>
                  <span className="km-cell__score">{cell.score}đ</span>
                </div>

                <div className="km-cell__mid">
                  <div className="km-cell__left">
                    <span
                      className={`km-cell__star${cell.star?.nature === "good" ? " is-good" : ""}`}
                    >
                      {cell.star?.name}
                      {cell.carriesCenter ? " + Thiên Cầm" : ""}
                    </span>
                    <strong
                      className={`km-cell__gate${
                        cell.gate?.nature === "good"
                          ? " is-good"
                          : cell.gate?.nature === "bad"
                            ? " is-bad"
                            : ""
                      }`}
                    >
                      {cell.gate?.name}
                    </strong>
                  </div>

                  <div className="km-cell__stems" title="Thiên Bàn / Địa Bàn">
                    <span className="km-cell__stem-top">
                      {cell.heavenStem}
                      {cell.carriesCenter && cell.attachedStem ? `·${cell.attachedStem}` : ""}
                    </span>
                    <span className="km-cell__stem-bot">{cell.earthStem}</span>
                  </div>
                </div>

                <p
                  className={`km-cell__inter${
                    cell.interaction?.tone === "good"
                      ? " is-good"
                      : cell.interaction?.tone === "bad"
                        ? " is-bad"
                        : ""
                  }`}
                >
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
                      <span key={fl.code} className={`km-flag is-${fl.tone}`}>
                        {fl.label}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="km-board-axis">▼ PHƯƠNG BẮC (KHẢM 1) — NHẤP VÀO Ô CUNG ĐỂ SOI CHI TIẾT</div>
      </div>

      {/* LƯỚI 2 CỘT: XẾP HẠNG 8 CỬA & CÁCH CỤC NỔI BẬT */}
      <div className="km-two-col">
        <section className="km-card" aria-label="Xếp hạng 8 Cửa trong canh giờ">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Chấm điểm 8 phương ngoại vi</span>
              <h2 className="km-card__title">Xếp Hạng Bát Môn &amp; Phương Vị</h2>
            </div>
            <span className="km-card__hint">Nhấp vào dòng để mở cung</span>
          </div>

          <div className="km-gate-bars">
            {(chart.gateRankings || []).map((row) => {
              const toneCls =
                row.tone === "good" ? "is-good" : row.tone === "bad" ? "is-bad" : "";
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
                    <strong>
                      {row.gateName} • {row.dir}
                    </strong>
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
                        <span key={fl.code} className={`km-flag is-${fl.tone}`}>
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

        <section className="km-card" aria-label="Cách cục và hướng hành động nhanh">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Tổng hợp Cát – Hung</span>
              <h2 className="km-card__title">Phương Vị Hành Động &amp; Cách Cục</h2>
            </div>
          </div>

          <div className="km-formations">
            <div className="km-quick-dirs">
              <div className="km-dir-box is-good">
                <h3>Phương vị thuận lợi nhất</h3>
                <ul>
                  {(chart.bestDirections || []).map((d) => (
                    <li key={d.palaceNum}>
                      <strong>{d.dir}</strong> ({d.gateName} • {d.score}đ)
                    </li>
                  ))}
                </ul>
              </div>

              <div className="km-dir-box is-warn">
                <h3>Phương vị nên giữ tĩnh</h3>
                <ul>
                  {(chart.avoidDirections || []).map((d) => (
                    <li key={d.palaceNum}>
                      <strong>{d.dir}</strong> ({d.gateName} • {d.score}đ)
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {chart.formations?.length > 0 ? (
              <div className="km-form-list">
                {chart.formations.slice(0, 4).map((fm) => (
                  <div key={fm.code} className={`km-form-item is-${fm.tone}`}>
                    <strong>{fm.label}</strong>
                    <p>{fm.desc}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="km-muted">
                Bàn hiện tại không phạm Toàn bàn Phục Ngâm / Phản Ngâm — trường khí vận hành ổn
                định theo cục {chart.juLabel}.
              </p>
            )}

            <div className="km-host-summary">
              <div className="km-host-summary__item">
                <span>Cung Bản thân (Nhật Can {chart.dayStem})</span>
                <strong>
                  {dayCell
                    ? `${dayCell.palace.trigram} ${dayCell.palaceNum} • ${dayCell.palace.dir} (${dayCell.gate?.name})`
                    : "Trung Cung"}
                </strong>
              </div>

              <div className="km-host-summary__item">
                <span>Cung Sự việc (Thời Can {chart.hourStem})</span>
                <strong>
                  {hourCell
                    ? `${hourCell.palace.trigram} ${hourCell.palaceNum} • ${hourCell.palace.dir} (${hourCell.gate?.name})`
                    : "Trung Cung"}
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
