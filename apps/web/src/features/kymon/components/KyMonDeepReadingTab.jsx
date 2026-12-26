import { useMemo } from "react";

const TAM_CAT_IDS = ["khai", "huu", "sinh"];

export function KyMonDeepReadingTab({ chart, onSelectCell, onSaveChart }) {
  const tamCatCells = useMemo(() => {
    if (!chart?.cells) return [];
    const list = chart.cells.filter((c) => !c.isCenter && TAM_CAT_IDS.includes(c.gate?.id));
    return [...list].sort((a, b) => b.score - a.score);
  }, [chart]);

  const warningCells = useMemo(() => {
    if (!chart?.cells) return [];
    return chart.cells.filter(
      (c) => !c.isCenter && (c.isMonBuc || c.isKichHinh || c.isNhapMo || c.isHourVoid)
    );
  }, [chart]);

  if (!chart) return null;

  const dayCell = (chart.cells || []).find((c) => c.hasDayStem) || null;
  const hourCell = (chart.cells || []).find((c) => c.hasHourStem) || null;
  const topTamCat = tamCatCells[0] || null;

  return (
    <div className="km-panel is-anim-in">
      <div className="km-reading-bento">
        <section className="km-card">
          <div className="km-reading-bar">
            <div>
              <span className="km-card__eyebrow">Tổng luận Thời Gia Kỳ Môn</span>
              <h2 className="km-card__title">
                Bản Luận Giải 4 Tầng — {chart.juLabel} ({chart.pillars?.hour?.label})
              </h2>
            </div>

            <div className="km-reading-actions">
              <button
                type="button"
                className="km-btn km-btn--ghost km-btn--sm"
                onClick={() => {
                  if (typeof window !== "undefined" && typeof window.print === "function") {
                    window.print();
                  }
                }}
              >
                <span>In lá số</span>
              </button>

              <button
                type="button"
                className="km-btn km-btn--primary km-btn--sm"
                onClick={onSaveChart}
              >
                <span className="km-sym km-sym--sparkle" aria-hidden="true" />
                <span>Lưu bàn Kỳ Môn</span>
              </button>
            </div>
          </div>
        </section>

        {/* HÀNG 1: 4 Ô KPI */}
        <div className="km-read-kpis">
          <article className="km-card km-read-kpi">
            <span className="km-card__eyebrow">1. Tứ Trụ Thời Không</span>
            <div className="km-read-pillar-grid">
              <span>
                <b>Năm:</b>
                {chart.pillars?.year?.label}
              </span>
              <span>
                <b>Tháng:</b>
                {chart.pillars?.month?.label}
              </span>
              <span>
                <b>Ngày:</b>
                {chart.pillars?.day?.label}
              </span>
              <span>
                <b>Giờ:</b>
                {chart.pillars?.hour?.label}
              </span>
            </div>
          </article>

          <article className="km-card km-read-kpi">
            <span className="km-card__eyebrow">2. Định Cục Sách Bổ</span>
            <strong className="km-read-kpi__val">{chart.juLabel}</strong>
            <p>
              Tiết {chart.solarTerm?.name} • {chart.yuanLabel} • Phù đầu {chart.fuTou}
            </p>
          </article>

          <article className="km-card km-read-kpi">
            <span className="km-card__eyebrow">3. Đầu Tàu Trực Phù – Trực Sử</span>
            <strong className="km-read-kpi__val">
              {chart.zhiFu?.star?.name} • {chart.zhiShi?.gate?.name}
            </strong>
            <p>
              Tuần thủ {chart.xunLead?.name} (ẩn {chart.xunLead?.stem}) → Phù rơi Cung{" "}
              {chart.zhiFu?.targetPalace}, Sử rơi Cung {chart.zhiShi?.targetPalace}
            </p>
          </article>

          <article className="km-card km-read-kpi">
            <span className="km-card__eyebrow">4. Không Vong &amp; Dịch Mã</span>
            <strong className="km-read-kpi__val">
              Không: {chart.hourVoid?.branches?.join("–")} • Mã: {chart.horse?.branch}
            </strong>
            <p>
              Tuần không tại Cung {chart.hourVoid?.palaces?.join(", ")} • Dịch Mã động tại{" "}
              {chart.horse?.dir}
            </p>
          </article>
        </div>

        {/* HÀNG 2: ĐỐI TRỌNG CHỦ - KHÁCH (NHẬT CAN VS THỜI CAN) */}
        <div className="km-read-duo">
          {[
            {
              role: "Bản Thân / Thế Chủ",
              eyebrow: `Cung Nhật Can (${chart.dayStem})`,
              cell: dayCell,
            },
            {
              role: "Sự Việc / Đối Phương",
              eyebrow: `Cung Thời Can (${chart.hourStem})`,
              cell: hourCell,
            },
          ].map(({ role, eyebrow, cell }) => (
            <article key={role} className="km-card km-read-host-card">
              <div className="km-read-host-card__head">
                <div>
                  <span className="km-card__eyebrow">{eyebrow}</span>
                  <h3>
                    {role}:{" "}
                    {cell
                      ? `${cell.palace.trigram} ${cell.palaceNum} (${cell.palace.dir})`
                      : "Trung Cung 5"}
                  </h3>
                </div>
                {cell ? (
                  <span
                    className={`km-pill ${
                      cell.tone === "good"
                        ? "is-good"
                        : cell.tone === "bad"
                          ? "is-bad"
                          : "is-warn"
                    }`}
                  >
                    {cell.score}/100đ
                  </span>
                ) : null}
              </div>

              {cell ? (
                <>
                  <div className="km-read-tags">
                    <span className="km-pill">{cell.gate?.name}</span>
                    <span className="km-pill">{cell.star?.name}</span>
                    <span className="km-pill">{cell.deity?.name}</span>
                    <span className="km-pill">
                      Thiên {cell.heavenStem} / Địa {cell.earthStem}
                    </span>
                  </div>

                  <div className={`km-read-inter is-${cell.interaction?.tone || "neutral"}`}>
                    <strong>{cell.interaction?.name}</strong>
                    <p>{cell.interaction?.desc}</p>
                  </div>
                </>
              ) : null}
            </article>
          ))}
        </div>

        {/* HÀNG 3: TAM CÁT MÔN (KHAI - HƯU - SINH) */}
        <div className="km-read-section-head">
          <span className="km-card__eyebrow">Tọa độ 3 cửa cát tường</span>
          <h3>Vị Trí Tam Cát Môn (Khai • Hưu • Sinh) Trong Canh Giờ</h3>
        </div>

        <div className="km-read-tamcat">
          {tamCatCells.map((cell) => {
            const isTop = topTamCat && topTamCat.palaceNum === cell.palaceNum;
            return (
              <article
                key={cell.palaceNum}
                className={`km-card km-read-tamcat-card${isTop ? " is-top-pick" : ""}`}
              >
                <div className="km-read-tamcat-card__head">
                  <div>
                    <span className="km-card__eyebrow">
                      {cell.palace.dir} ({cell.palace.trigram} {cell.palaceNum})
                    </span>
                    <h3>{cell.gate?.name}</h3>
                  </div>
                  <span className="km-pill is-good">{cell.score}đ</span>
                </div>

                <p className="km-muted">
                  Đi cùng <strong>{cell.star?.name}</strong> &amp;{" "}
                  <strong>{cell.deity?.name}</strong> • Khắc ứng:{" "}
                  <strong>{cell.interaction?.name}</strong>.
                </p>

                <div className="km-read-flags">
                  {(cell.flags || []).length > 0 ? (
                    cell.flags.map((fl) => (
                      <span key={fl.code} className={`km-flag is-${fl.tone}`}>
                        {fl.label}
                      </span>
                    ))
                  ) : (
                    <span className="km-pill is-good">Sạch cách • Không phạm</span>
                  )}
                </div>

                <div className="km-read-tamcat-card__foot">
                  <span className="km-card__hint">
                    Can {cell.heavenStem}/{cell.earthStem}
                  </span>
                  <button
                    type="button"
                    className="km-read-link"
                    onClick={() => onSelectCell?.(cell)}
                  >
                    <span>Xem chi tiết cung</span>
                    <span className="km-sym km-sym--arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* HÀNG 4: CẢNH BÁO PHẠM CÁCH & CHIẾN LƯỢC HÀNH ĐỘNG */}
        <div className="km-read-duo">
          <section className="km-card">
            <div className="km-card__head">
              <div>
                <span className="km-card__eyebrow">Kiểm soát rủi ro</span>
                <h3 className="km-card__title">Các Cung Đang Gặp Môn Bức / Kích Hình / Mộ / Không</h3>
              </div>
            </div>

            {warningCells.length === 0 ? (
              <p className="km-muted">Không có cung ngoại vi nào vướng phạm cách nặng.</p>
            ) : (
              <div className="km-read-warn-list">
                {warningCells.map((cell) => (
                  <button
                    key={cell.palaceNum}
                    type="button"
                    className="km-read-warn-row"
                    onClick={() => onSelectCell?.(cell)}
                  >
                    <div className="km-read-warn-row__top">
                      <strong>
                        {cell.palace.trigram} {cell.palaceNum} ({cell.palace.dir}) •{" "}
                        {cell.gate?.name}
                      </strong>
                      <div className="km-read-flags">
                        {(cell.flags || []).map((fl) => (
                          <span key={fl.code} className={`km-flag is-${fl.tone}`}>
                            {fl.label}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p>{cell.interaction?.desc}</p>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="km-card">
            <div className="km-card__head">
              <div>
                <span className="km-card__eyebrow">Gợi ý ứng xử thực tế</span>
                <h3 className="km-card__title">Chiến Lược Hành Động Cho Khung Giờ Này</h3>
              </div>
            </div>

            <div className="km-read-strategy">
              {topTamCat ? (
                <div className="km-read-strat-tile is-good">
                  <span>Hướng ưu tiên xuất phát / hướng mặt khi trao đổi</span>
                  <strong>
                    {topTamCat.palace.dir} ({topTamCat.gate?.name} • {topTamCat.score}đ)
                  </strong>
                  <p>{topTamCat.interaction?.desc}</p>
                </div>
              ) : null}

              <div className="km-read-strat-tile">
                <span>Nhịp độ triển khai theo cách cục</span>
                <strong>
                  {chart.specialPatterns?.isGateFuYin || chart.specialPatterns?.isStarFuYin
                    ? "Thế Phục Ngâm — Nên chuẩn bị kỹ nội bộ, tránh thúc ép gấp"
                    : chart.specialPatterns?.isGateFanYin || chart.specialPatterns?.isStarFanYin
                      ? "Thế Phản Ngâm — Nhịp biến động nhanh, ưu tiên phương án linh hoạt"
                      : `Nhịp Chuyển Bàn ổn định theo ${chart.juLabel}`}
                </strong>
                <p>
                  Dịch Mã động tại <strong>{chart.horse?.dir}</strong> ({chart.horse?.branch}) — phù
                  hợp cho các đầu việc cần luân chuyển, gửi thông điệp hoặc di chuyển nhanh.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default KyMonDeepReadingTab;
