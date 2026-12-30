"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";

function toneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  if (tone === "info") return "is-info";
  return "";
}

function formatPalaceLoc(cell, includeScore = false) {
  if (!cell) return "--";
  const base = `Cung ${cell.palace?.trigram} ${cell.palaceNum} (${cell.palace?.dir})`;
  return includeScore ? `${base} • ${cell.score}đ` : base;
}

export function KyMonPurposePhoneTab({
  chart,
  purposeId,
  onSelectPurpose,
  purposeAnalysis,
  phoneInput = "",
  onChangePhoneInput,
  onSubmitMatchPhone,
  isMatchingPhone = false,
  phoneMatchError = "",
  phoneMatch = null,
  onSelectCell,
  onSavePurpose,
  onSavePhoneMatch,
}) {
  if (!chart) return null;

  const purposes = chart.purposeMap || [];
  const pa = purposeAnalysis;
  const cleanDigitsPhone = String(phoneInput || "").replace(/\D/g, "");

  return (
    <div className="km-panel is-anim-in">
      <div className="km-two-col km-two-col--balanced">
        {/* CỘT TRÁI: 10 DỤNG THẦN SỰ VIỆC */}
        <section className="km-card" aria-label="Chọn 10 Dụng Thần sự việc">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Chiêm sự theo việc cần làm</span>
              <h2 className="km-card__title">Chọn 10 Dụng Thần sự việc</h2>
            </div>

            {pa ? (
              <button
                type="button"
                className="km-btn km-btn--ghost km-btn--sm"
                onClick={onSavePurpose}
              >
                <span className="km-sym km-sym--sparkle" aria-hidden="true" />
                <span>Lưu mục này</span>
              </button>
            ) : null}
          </div>

          <div className="km-purpose-chips" role="group" aria-label="Chọn loại sự việc cần xem">
            {purposes.map((item) => {
              const isActive = item.id === (pa?.purpose?.id || purposeId);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`km-chip${isActive ? " is-active" : ""}`}
                  onClick={() => onSelectPurpose?.(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {pa ? (
            <div className="km-purpose-detail" aria-live="polite">
              <div className={`km-purpose-verdict ${toneClass(pa.verdictTone)}`.trim()}>
                <div className="km-purpose-verdict__head">
                  <strong>{pa.purpose?.label}</strong>
                  <span className={`km-pill ${toneClass(pa.verdictTone)}`.trim()}>
                    {pa.verdictLabel}
                  </span>
                </div>
                <p>{pa.purpose?.rule}</p>
              </div>

              <div className="km-purpose-compare">
                <div className="km-mini-box">
                  <span className="km-mini-box__lbl">Cung Nhật Can ({chart.dayStem})</span>
                  <strong>
                    {pa.dayCell
                      ? `${pa.dayCell.palace.trigram} ${pa.dayCell.palaceNum} (${pa.dayCell.palace.dir})`
                      : "Ký Khôn 2"}
                  </strong>
                  <small>
                    {pa.dayCell?.gate
                      ? `${pa.dayCell.gate.name} • ${pa.dayCell.star?.name || ""}`
                      : ""}
                  </small>
                </div>

                <div className="km-mini-box">
                  <span className="km-mini-box__lbl">Cung Dụng Thần chính</span>
                  <strong>
                    {pa.primaryCell
                      ? `${pa.primaryCell.palace.trigram} ${pa.primaryCell.palaceNum} (${pa.primaryCell.palace.dir})`
                      : "--"}
                  </strong>
                  <small>Quan hệ với Nhật Can: {pa.relationToDay?.label}</small>
                </div>
              </div>

              <ul className="km-purpose-locs">
                {pa.gateCell ? (
                  <li>
                    <strong>Cửa Dụng Thần ({pa.gateCell.gate?.name}):</strong>{" "}
                    {formatPalaceLoc(pa.gateCell, true)}
                  </li>
                ) : null}
                {pa.starCell ? (
                  <li>
                    <strong>Sao hỗ trợ ({pa.starCell.star?.name}):</strong>{" "}
                    {formatPalaceLoc(pa.starCell)}
                  </li>
                ) : null}
                {pa.deityCell ? (
                  <li>
                    <strong>Thần trợ lực ({pa.deityCell.deity?.name}):</strong>{" "}
                    {formatPalaceLoc(pa.deityCell)}
                  </li>
                ) : null}
                {pa.stemCell && pa.stemVi ? (
                  <li>
                    <strong>Thiên Can ({pa.stemVi}):</strong> {formatPalaceLoc(pa.stemCell)}
                  </li>
                ) : null}
              </ul>

              <div className="km-signs-grid">
                <div className="km-sign-box is-good">
                  <h4>Dấu hiệu thuận lợi</h4>
                  <p>{pa.purpose?.goodSigns}</p>
                </div>
                <div className="km-sign-box is-warn">
                  <h4>Dấu hiệu cần đề phòng</h4>
                  <p>{pa.purpose?.badSigns}</p>
                </div>
              </div>

              {pa.primaryCell ? (
                <button
                  type="button"
                  className="km-btn km-btn--ghost"
                  onClick={() => onSelectCell?.(pa.primaryCell)}
                >
                  <span>
                    Mở chi tiết cung {pa.primaryCell.palace?.trigram} {pa.primaryCell.palaceNum}
                  </span>
                  <span className="km-sym km-sym--arrow-right" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* CỘT PHẢI: ĐỐI CHIẾU SỐ ĐIỆN THOẠI TRÊN BÀN KỲ MÔN */}
        <section className="km-card" aria-label="Đối chiếu Số Điện Thoại">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Kỳ Môn × Phong Thủy SIM</span>
              <h2 className="km-card__title">Đối chiếu Số Điện Thoại</h2>
            </div>
          </div>

          <form
            className="km-phone-form"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitMatchPhone?.(phoneInput);
            }}
            noValidate
          >
            <label htmlFor="km-phone-input" className="km-field__label">
              Nhập SĐT (10 số hoặc 4 số cuối) để định vị cung Lạc Thư
            </label>
            <div className="km-phone-form__row">
              <input
                id="km-phone-input"
                type="tel"
                inputMode="tel"
                maxLength={18}
                value={phoneInput}
                onChange={(e) => onChangePhoneInput?.(e.target.value)}
                placeholder="Ví dụ: 0914.913.187"
                className="km-input"
              />
              <button
                type="submit"
                className="km-btn km-btn--primary"
                disabled={isMatchingPhone}
              >
                <span>{isMatchingPhone ? "Đang soi..." : "Soi ngay"}</span>
              </button>
            </div>

            {phoneMatchError ? (
              <p role="alert" className="km-error">
                {phoneMatchError}
              </p>
            ) : null}
          </form>

          <div className="km-phone-result" aria-live="polite">
            {!phoneMatch?.valid ? (
              <div className="km-phone-placeholder">
                <p>
                  Nhập số điện thoại ở trên để đối chiếu <strong>4 số cuối chia 9</strong> sang cung
                  Lạc Thư trên bàn Kỳ Môn hiện tại, đồng thời chấm điểm nhanh qua lõi{" "}
                  <strong>SimEngine</strong>.
                </p>
              </div>
            ) : (
              <>
                <div className={`km-phone-palace ${toneClass(phoneMatch.cell?.tone)}`.trim()}>
                  <div className="km-phone-palace__head">
                    <div>
                      <span className="km-mini-box__lbl">
                        4 số cuối {phoneMatch.tail4} chia 9 dư{" "}
                        {phoneMatch.rawPalace ?? phoneMatch.activePalace}
                      </span>
                      <h3>
                        Cung {phoneMatch.cell?.palace?.trigram}{" "}
                        {phoneMatch.cell?.palaceNum ?? phoneMatch.activePalace} (
                        {phoneMatch.cell?.palace?.dir})
                      </h3>
                    </div>
                    <span className={`km-pill ${toneClass(phoneMatch.cell?.tone)}`.trim()}>
                      {phoneMatch.cell?.score}/100đ
                    </span>
                  </div>

                  {phoneMatch.mappedToKhon2 ? (
                    <p className="km-note-inline">
                      Số dư rơi vào Trung Cung 5 nên theo phép Chuyển Bàn được{" "}
                      <strong>ký gửi sang cung Khôn 2</strong>.
                    </p>
                  ) : null}

                  <ul className="km-purpose-locs">
                    <li>
                      <strong>Cửa – Sao – Thần:</strong> {phoneMatch.cell?.gate?.name} •{" "}
                      {phoneMatch.cell?.star?.name} • {phoneMatch.cell?.deity?.name}
                    </li>
                    <li>
                      <strong>
                        Thập Can Khắc Ứng (
                        {phoneMatch.cell?.interactionKey ||
                          `${phoneMatch.cell?.heavenStem}/${phoneMatch.cell?.earthStem}`}
                        ):
                      </strong>{" "}
                      {phoneMatch.cell?.interaction?.name}
                      {phoneMatch.cell?.interaction?.desc
                        ? ` — ${phoneMatch.cell.interaction.desc}`
                        : ""}
                    </li>
                    <li>
                      <strong>Quan hệ với Nhật Can ({chart.dayStem}):</strong>{" "}
                      {phoneMatch.relationToDay?.label || "Bình hòa"}
                    </li>
                  </ul>

                  <div className="km-phone-actions">
                    {phoneMatch.cell ? (
                      <button
                        type="button"
                        className="km-btn km-btn--ghost km-btn--sm"
                        onClick={() => onSelectCell?.(phoneMatch.cell)}
                      >
                        <span>
                          Xem sâu cung {phoneMatch.cell.palace?.trigram}{" "}
                          {phoneMatch.cell.palaceNum}
                        </span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      className="km-btn km-btn--ghost km-btn--sm"
                      onClick={onSavePhoneMatch}
                    >
                      <span className="km-sym km-sym--sparkle" aria-hidden="true" />
                      <span>Lưu đối chiếu</span>
                    </button>

                    <Link
                      to={`/phong-thuy-sim?phone=${encodeURIComponent(cleanDigitsPhone || phoneInput.trim())}`}
                      className="km-btn km-btn--primary km-btn--sm"
                    >
                      <span>Mở phân tích SIM &amp; Hóa giải</span>
                      <span className="km-sym km-sym--arrow-right" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {phoneMatch.simAnalysis?.valid ? (
                  <div className="km-phone-sim-box">
                    <div className="km-phone-sim-box__head">
                      <span>Điểm Phong Thủy SIM 4 tầng</span>
                      <span
                        className={`km-pill ${toneClass(phoneMatch.simAnalysis.grade?.tone)}`.trim()}
                      >
                        {phoneMatch.simAnalysis.totalScore}/100đ •{" "}
                        {phoneMatch.simAnalysis.grade?.label}
                      </span>
                    </div>
                    <ul className="km-purpose-locs">
                      {phoneMatch.simAnalysis.layers?.batCuc ? (
                        <li>
                          <strong>Bát Cực Linh Số:</strong>{" "}
                          {phoneMatch.simAnalysis.layers.batCuc.goodCount} cặp Cát /{" "}
                          {phoneMatch.simAnalysis.layers.batCuc.badCount} cặp Hung (
                          {phoneMatch.simAnalysis.layers.batCuc.score}/40đ)
                        </li>
                      ) : null}
                      {phoneMatch.simAnalysis.layers?.iching?.primaryHex ? (
                        <li>
                          <strong>Quẻ Mai Hoa:</strong>{" "}
                          {phoneMatch.simAnalysis.layers.iching.primaryHex.name}
                          {phoneMatch.simAnalysis.layers.iching.primaryHex.ratingLabel
                            ? ` (${phoneMatch.simAnalysis.layers.iching.primaryHex.ratingLabel})`
                            : ""}
                        </li>
                      ) : null}
                      {phoneMatch.simAnalysis.layers?.van9LinhDong?.linhDong ? (
                        <li>
                          <strong>
                            80 Linh Động Số (#{phoneMatch.simAnalysis.layers.van9LinhDong.linhDongKey}
                            ):
                          </strong>{" "}
                          {phoneMatch.simAnalysis.layers.van9LinhDong.linhDong.title}
                        </li>
                      ) : null}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default KyMonPurposePhoneTab;
