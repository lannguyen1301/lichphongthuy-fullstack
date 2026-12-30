import { useEffect, useMemo, useRef, useState } from "react";

const TAM_CAT_IDS = ["khai", "huu", "sinh"];

function toneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  if (tone === "info") return "is-info";
  return "";
}

const pad2 = (n) => String(n ?? 0).padStart(2, "0");

export function KyMonDeepReadingTab({ chart, onSelectCell, onSaveChart }) {
  const readingRef = useRef(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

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

  const dayCell = (chart.cells || []).find((c) => c.hasDayStem) || chart.palacesByNum?.[2] || null;
  const hourCell =
    (chart.cells || []).find((c) => c.hasHourStem) || chart.palacesByNum?.[2] || null;
  const topTamCat = tamCatCells[0] || null;

  const dtStr = chart.solar
    ? `${pad2(chart.solar.day)}/${pad2(chart.solar.month)}/${chart.solar.year} lúc ${pad2(chart.solar.hour)}:${pad2(chart.solar.minute)}`
    : chart.pillars?.hour?.label || "";

  const patternText =
    chart.specialPatterns?.isStarFuYin || chart.specialPatterns?.isGateFuYin
      ? "Bàn mang thế Phục Ngâm — ưu tiên giữ nguyên hiện trạng, rà soát nội bộ và chờ thời cơ chín muồi."
      : chart.specialPatterns?.isStarFanYin || chart.specialPatterns?.isGateFanYin
        ? "Bàn mang thế Phản Ngâm — nhịp biến động nhanh, sự việc dễ đổi hướng bất ngờ nên chốt việc ngắn hạn, linh hoạt."
        : "Nhịp bàn lưu chuyển bình ổn — thích hợp triển khai công việc theo đúng phương vị Tam Cát Môn.";

  const best0 = chart.bestDirections?.[0] || null;
  const best1 = chart.bestDirections?.[1] || null;
  const avoid0 = chart.avoidDirections?.[0] || null;

  const handleToggleTts = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = readingRef.current?.innerText?.trim();
    if (!text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "vi-VN";
    utter.rate = 0.98;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleCopyReading = async () => {
    const text = readingRef.current?.innerText?.trim();
    if (!text || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div className="km-panel is-anim-in">
      <div className="km-card km-reading-bar">
        <div className="km-reading-bar__info">
          <span className="km-card__eyebrow">Bản luận giải toàn văn • Cấu trúc Bento</span>
          <h2 className="km-card__title">
            Luận giải Kỳ Môn {chart.juLabel} — {dtStr}
          </h2>
        </div>

        <div className="km-reading-actions">
          <button
            type="button"
            className="km-btn km-btn--ghost km-btn--sm"
            onClick={handleToggleTts}
          >
            <span className="km-sym km-sym--sparkle" aria-hidden="true" />
            <span>{isSpeaking ? "Dừng đọc" : "Nghe đọc"}</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--ghost km-btn--sm"
            onClick={handleCopyReading}
          >
            <span>{copied ? "Đã sao chép" : "Sao chép"}</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--ghost km-btn--sm"
            onClick={onSaveChart}
          >
            <span>Lưu bàn</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--primary km-btn--sm"
            onClick={() => {
              if (typeof window !== "undefined" && typeof window.print === "function") {
                window.print();
              }
            }}
          >
            <span>In bản A4</span>
          </button>
        </div>
      </div>

      <article ref={readingRef} className="km-reading-bento">
        {/* TẦNG 1: 4 Ô KPI TỔNG QUAN CỤC SỐ & TIẾT KHÍ */}
        <div className="km-read-kpis">
          <div className="km-card km-read-kpi">
            <span className="km-card__eyebrow">Cục số &amp; Tiết khí</span>
            <strong className="km-read-kpi__val">{chart.juLabel}</strong>
            <p>
              {chart.solarTerm?.name} • {chart.yuanLabel} (Phù Đầu {chart.fuTou})
            </p>
          </div>

          <div className="km-card km-read-kpi">
            <span className="km-card__eyebrow">Tứ Trụ thời điểm</span>
            <div className="km-read-pillar-grid">
              <span>
                <b>Năm</b> {chart.pillars?.year?.label}
              </span>
              <span>
                <b>Tháng</b> {chart.pillars?.month?.label}
              </span>
              <span>
                <b>Ngày</b> {chart.pillars?.day?.label}
              </span>
              <span>
                <b>Giờ</b> {chart.pillars?.hour?.label}
              </span>
            </div>
          </div>

          <div className="km-card km-read-kpi">
            <span className="km-card__eyebrow">Tuần Thủ • Trực Phù • Trực Sử</span>
            <strong className="km-read-kpi__val">
              {chart.zhiFu?.star?.name} • {chart.zhiShi?.gate?.name}
            </strong>
            <p>
              Tuần Thủ {chart.xunLead?.name} ({chart.xunLead?.stem}) • Phù đáp cung{" "}
              {chart.zhiFu?.targetPalace}, Sử đáp cung {chart.zhiShi?.targetPalace}
            </p>
          </div>

          <div className="km-card km-read-kpi">
            <span className="km-card__eyebrow">Không Vong &amp; Dịch Mã</span>
            <strong className="km-read-kpi__val">
              KV: {chart.hourVoid?.branches?.join(" – ")}
            </strong>
            <p>
              Dịch Mã tại phương{" "}
              <strong>
                {chart.horse?.dir} ({chart.horse?.branch})
              </strong>
            </p>
          </div>
        </div>

        {/* TẦNG 2: NHẬT CAN (CHỦ THỂ) VS THỜI CAN (SỰ VIỆC) */}
        <div className="km-read-duo">
          {[
            {
              eyebrow: "Vị thế Chủ thể",
              title: `Nhật Can (${chart.dayStem})`,
              roleDesc: "Đại diện cho bản thân người hỏi, tâm thế và nội lực hiện tại.",
              cell: dayCell,
            },
            {
              eyebrow: "Vị thế Sự việc",
              title: `Thời Can (${chart.hourStem})`,
              roleDesc: "Đại diện cho diễn biến sự việc, đối tác và kết quả khách quan.",
              cell: hourCell,
            },
          ].map(({ eyebrow, title, roleDesc, cell }) => (
            <section key={title} className="km-card km-read-host-card">
              <div className="km-read-host-card__head">
                <div>
                  <span className="km-card__eyebrow">{eyebrow}</span>
                  <h3>{title}</h3>
                </div>
                {cell ? (
                  <span className={`km-pill ${toneClass(cell.tone)}`.trim()}>
                    {cell.palace?.trigram} {cell.palaceNum} • {cell.palace?.dir}
                  </span>
                ) : null}
              </div>

              <p className="km-muted">{roleDesc}</p>

              {cell ? (
                <>
                  <div className="km-read-tags">
                    <span className="km-pill">{cell.gate?.name}</span>
                    <span className="km-pill">{cell.star?.name}</span>
                    <span className="km-pill">{cell.deity?.name}</span>
                    <span className="km-pill is-accent">{cell.score}/100đ</span>
                  </div>

                  <div className={`km-read-inter ${toneClass(cell.interaction?.tone)}`.trim()}>
                    <strong>
                      Thập Can Khắc Ứng (
                      {cell.interactionKey || `${cell.heavenStem}/${cell.earthStem}`}):{" "}
                      {cell.interaction?.name}
                    </strong>
                    <p>{cell.interaction?.desc}</p>
                  </div>
                </>
              ) : null}
            </section>
          ))}
        </div>

        {/* TẦNG 3: 3 THẺ TAM CÁT MÔN (KHAI - HƯU - SINH) */}
        <div className="km-read-section-head">
          <span className="km-card__eyebrow">3 Phương vị cát lợi nhất trong khung giờ</span>
          <h3>Tam Cát Môn (Khai – Hưu – Sinh)</h3>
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
                      {cell.palace?.trigram} {cell.palaceNum} • {cell.palace?.dir}
                    </span>
                    <h3>{cell.gate?.name}</h3>
                  </div>
                  <span className={`km-pill ${toneClass(cell.tone)}`.trim()}>
                    {cell.score}/100đ
                  </span>
                </div>

                <div className="km-read-tags">
                  {isTop ? <span className="km-pill is-accent">Ưu tiên số 1</span> : null}
                  <span className="km-pill">{cell.star?.name}</span>
                  <span className="km-pill">{cell.deity?.name}</span>
                </div>

                <div className={`km-read-inter ${toneClass(cell.interaction?.tone)}`.trim()}>
                  <strong>
                    {cell.interaction?.name} (
                    {cell.interactionKey || `${cell.heavenStem}/${cell.earthStem}`})
                  </strong>
                  <p>{cell.interaction?.desc}</p>
                </div>

                <div className="km-read-tamcat-card__foot">
                  <div className="km-read-flags">
                    {(cell.flags || []).length > 0 ? (
                      cell.flags.map((fl) => (
                        <span key={fl.code} className={`km-flag ${toneClass(fl.tone)}`.trim()}>
                          {fl.label}
                        </span>
                      ))
                    ) : (
                      <span className="km-pill is-good">Thuận khí</span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="km-read-link"
                    onClick={() => onSelectCell?.(cell)}
                  >
                    <span>Chi tiết</span>
                    <span className="km-sym km-sym--arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* TẦNG 4: LƯU Ý PHƯƠNG VỊ & CHIẾN LƯỢC HÀNH SỰ */}
        <div className="km-read-duo">
          <section className="km-card km-read-block">
            <div className="km-card__head">
              <div>
                <span className="km-card__eyebrow">Cảnh báo phương vị</span>
                <h3 className="km-card__title">Các cung có cờ cần lưu ý</h3>
              </div>
            </div>

            <div className="km-read-warn-list">
              {warningCells.length === 0 ? (
                <div className="km-read-inter is-good">
                  <strong>Bàn tương đối sạch cờ cản trở</strong>
                  <p>Khung giờ này các cung ngoại vi không gặp phạm nặng Môn Bức hay Kích Hình.</p>
                </div>
              ) : (
                warningCells.map((cell) => (
                  <button
                    key={cell.palaceNum}
                    type="button"
                    className="km-read-warn-row"
                    onClick={() => onSelectCell?.(cell)}
                  >
                    <div className="km-read-warn-row__top">
                      <strong>
                        {cell.palace?.trigram} {cell.palaceNum} ({cell.palace?.dir}) •{" "}
                        {cell.gate?.name}
                      </strong>
                      <span className="km-read-flags">
                        {(cell.flags || []).map((fl) => (
                          <span key={fl.code} className={`km-flag ${toneClass(fl.tone)}`.trim()}>
                            {fl.label}
                          </span>
                        ))}
                      </span>
                    </div>
                    <p>
                      Nên hành sự chậm rãi, kiểm tra kỹ giấy tờ và tránh nóng vội về phương vị này.
                    </p>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="km-card km-read-block">
            <div className="km-card__head">
              <div>
                <span className="km-card__eyebrow">Ứng dụng ngay trong khung giờ</span>
                <h3 className="km-card__title">Chiến lược hành sự thực tế</h3>
              </div>
            </div>

            <div className="km-read-strategy">
              {best0 ? (
                <div className="km-read-strat-tile is-good">
                  <span>Hướng nên ngồi / xuất hành ưu tiên</span>
                  <strong>
                    {best0.dir} ({best0.gateName} • {best0.score}đ)
                  </strong>
                  {best1 ? (
                    <p>
                      Phương án dự phòng: {best1.dir} ({best1.gateName}).
                    </p>
                  ) : null}
                </div>
              ) : null}

              {avoid0 ? (
                <div className="km-read-strat-tile is-warn">
                  <span>Phương vị nên tránh khởi sự gấp</span>
                  <strong>
                    {avoid0.dir} ({avoid0.gateName} • {avoid0.score}đ)
                  </strong>
                  <p>Hạn chế chốt giao dịch lớn hoặc quay mặt trực diện về hướng này.</p>
                </div>
              ) : null}

              <div className="km-read-strat-tile">
                <span>Nhịp vận động của toàn bàn</span>
                <p>{patternText}</p>
              </div>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}

export default KyMonDeepReadingTab;
