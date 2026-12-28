"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";

function verdictPillClass(tone) {
  if (tone === "good") return "is-good";
  if (tone === "bad") return "is-bad";
  return "is-warn";
}

function formatCellBrief(cell) {
  if (!cell) return "Chưa xác định";
  return `${cell.palace?.trigram} ${cell.palaceNum} (${cell.palace?.dir}) • ${
    cell.gate?.name || "Trung Cung"
  } • ${cell.score}đ`;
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

  return (
    <div className="km-panel is-anim-in">
      <div className="km-two-col">
        {/* CỘT TRÁI: 10 DỤNG THẦN SỰ VIỆC */}
        <section className="km-card" aria-label="Phân tích 10 Dụng Thần sự việc">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Ứng dụng mưu sự theo canh giờ</span>
              <h2 className="km-card__title">Chọn Mục Đích &amp; Soi Dụng Thần</h2>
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

          <div className="km-purpose-chips" role="group" aria-label="Danh sách 10 sự việc">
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
            <>
              <div
                className={`km-purpose-verdict ${
                  pa.verdictTone === "good"
                    ? "is-good"
                    : pa.verdictTone === "bad"
                      ? "is-bad"
                      : ""
                }`.trim()}
              >
                <div className="km-purpose-verdict__head">
                  <strong>{pa.purpose?.label}</strong>
                  <span className={`km-pill ${verdictPillClass(pa.verdictTone)}`}>
                    {pa.verdictLabel}
                  </span>
                </div>
                <p>{pa.purpose?.rule}</p>
              </div>

              <div className="km-purpose-compare">
                <div className="km-mini-box">
                  <span className="km-mini-box__lbl">Bản thân (Nhật Can {chart.dayStem})</span>
                  <strong>
                    {pa.dayCell
                      ? `${pa.dayCell.palace.trigram} ${pa.dayCell.palaceNum} • ${pa.dayCell.palace.dir}`
                      : "Trung Cung"}
                  </strong>
                  <small>
                    {pa.dayCell
                      ? `${pa.dayCell.gate?.name} • ${pa.dayCell.star?.name} (${pa.dayCell.score}đ)`
                      : ""}
                  </small>
                </div>

                <div className="km-mini-box">
                  <span className="km-mini-box__lbl">Cung Dụng Thần Chính</span>
                  <strong>
                    {pa.primaryCell
                      ? `${pa.primaryCell.palace.trigram} ${pa.primaryCell.palaceNum} • ${pa.primaryCell.palace.dir}`
                      : "Chưa định vị"}
                  </strong>
                  <small>Quan hệ với Bản thân: {pa.relationToDay?.label}</small>
                </div>
              </div>

              <ul className="km-purpose-locs">
                {pa.gateCell ? (
                  <li>
                    <strong>Môn Dụng Thần ({pa.gateCell.gate?.name}):</strong>{" "}
                    {formatCellBrief(pa.gateCell)}
                  </li>
                ) : null}
                {pa.starCell ? (
                  <li>
                    <strong>Tinh Dụng Thần ({pa.starCell.star?.name}):</strong>{" "}
                    {formatCellBrief(pa.starCell)}
                  </li>
                ) : null}
                {pa.deityCell ? (
                  <li>
                    <strong>Thần Dụng Thần ({pa.deityCell.deity?.name}):</strong>{" "}
                    {formatCellBrief(pa.deityCell)}
                  </li>
                ) : null}
                {pa.stemCell && pa.stemVi ? (
                  <li>
                    <strong>Can Dụng Thần ({pa.stemVi}):</strong> {formatCellBrief(pa.stemCell)}
                  </li>
                ) : null}
              </ul>

              <div className="km-signs-grid">
                <div className="km-sign-box is-good">
                  <h4>Tín hiệu cát lợi</h4>
                  <p>{pa.purpose?.goodSigns}</p>
                </div>
                <div className="km-sign-box is-warn">
                  <h4>Điểm cần lưu tâm</h4>
                  <p>{pa.purpose?.badSigns}</p>
                </div>
              </div>
            </>
          ) : null}
        </section>

        {/* CỘT PHẢI: ĐỐI CHIẾU SỐ ĐIỆN THOẠI TRÊN BÀN KỲ MÔN */}
        <section className="km-card" aria-label="Đối chiếu số điện thoại trên bàn Kỳ Môn">
          <div className="km-card__head">
            <div>
              <span className="km-card__eyebrow">Giao thoa Lạc Thư SIM &amp; Thời Gia</span>
              <h2 className="km-card__title">Đối Chiếu Số Điện Thoại Với Bàn Hiện Tại</h2>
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
              Nhập 10 số di động hoặc 4–6 số đuôi cần định cung
            </label>
            <div className="km-phone-form__row">
              <input
                id="km-phone-input"
                type="tel"
                inputMode="tel"
                value={phoneInput}
                onChange={(e) => onChangePhoneInput?.(e.target.value)}
                placeholder="Ví dụ: 0912.345.678 hoặc 6868"
                className="km-input"
              />
              <button
                type="submit"
                className="km-btn km-btn--primary"
                disabled={isMatchingPhone}
              >
                <span>{isMatchingPhone ? "Đang đối chiếu..." : "Soi cung SĐT"}</span>
              </button>
            </div>

            {phoneMatchError ? (
              <p role="alert" className="km-error">
                {phoneMatchError}
              </p>
            ) : null}
          </form>

          {!phoneMatch?.valid ? (
            <div className="km-phone-placeholder">
              <p>
                Nhập số điện thoại để xác định <strong>Cung Lạc Thư 4 số đuôi</strong> (theo phép Ký
                Khôn Nhị Cung khi dư 5) đang đón Cửa, Sao, Thần nào trong canh giờ này và tương
                tác sinh khắc ra sao với cung Nhật Can của bạn.
              </p>
            </div>
          ) : (
            <div>
              <div className="km-phone-palace">
                <div className="km-phone-palace__head">
                  <div>
                    <span className="km-card__eyebrow">4 số đuôi *{phoneMatch.tail4}</span>
                    <h3>
                      Cung {phoneMatch.cell?.palace?.trigram} {phoneMatch.activePalace} •{" "}
                      {phoneMatch.cell?.palace?.dir}
                    </h3>
                  </div>
                  <span
                    className={`km-pill ${verdictPillClass(phoneMatch.cell?.tone || "neutral")}`}
                  >
                    {phoneMatch.cell?.score} / 100đ
                  </span>
                </div>

                {phoneMatch.mappedToKhon2 ? (
                  <p className="km-note-inline">
                    4 số đuôi chia 9 dư 5 (Trung Cung) — áp dụng phép{" "}
                    <strong>Ký Khôn Nhị Cung</strong> chuyển về xét tại Khôn 2 (Tây Nam).
                  </p>
                ) : null}

                <ul className="km-purpose-locs">
                  <li>
                    <strong>Tổ hợp tại cung:</strong> {phoneMatch.cell?.gate?.name} •{" "}
                    {phoneMatch.cell?.star?.name} • {phoneMatch.cell?.deity?.name}
                  </li>
                  <li>
                    <strong>Khắc ứng Thiên/Địa:</strong> {phoneMatch.cell?.heavenStem}/
                    {phoneMatch.cell?.earthStem} — {phoneMatch.cell?.interaction?.name}
                  </li>
                  {phoneMatch.relationToDay ? (
                    <li>
                      <strong>So với Nhật Can ({chart.dayStem}):</strong>{" "}
                      {phoneMatch.relationToDay.label}
                    </li>
                  ) : null}
                </ul>
              </div>

              {phoneMatch.simAnalysis?.valid ? (
                <div className="km-phone-sim-box">
                  <div className="km-phone-sim-box__head">
                    <div>
                      <span className="km-card__eyebrow">Điểm nội tại 4 tầng SimEngine</span>
                      <h3>
                        {phoneMatch.simAnalysis.formatted} — {phoneMatch.simAnalysis.totalScore}/100
                      </h3>
                    </div>
                    <span
                      className={`km-pill ${verdictPillClass(
                        phoneMatch.simAnalysis.grade?.tone
                      )}`}
                    >
                      {phoneMatch.simAnalysis.grade?.label}
                    </span>
                  </div>
                  <p className="km-muted">
                    Quẻ Chủ: <strong>{phoneMatch.simAnalysis.layers?.iching?.primaryHex?.name}</strong>{" "}
                    → Quẻ Biến:{" "}
                    <strong>{phoneMatch.simAnalysis.layers?.iching?.transformedHex?.name}</strong>
                  </p>
                </div>
              ) : null}

              <div className="km-phone-actions">
                {phoneMatch.cell ? (
                  <button
                    type="button"
                    className="km-btn km-btn--ghost km-btn--sm"
                    onClick={() => onSelectCell?.(phoneMatch.cell)}
                  >
                    <span>Chi tiết Cung {phoneMatch.activePalace}</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  className="km-btn km-btn--ghost km-btn--sm"
                  onClick={onSavePhoneMatch}
                >
                  <span className="km-sym km-sym--sparkle" aria-hidden="true" />
                  <span>Lưu đối chiếu SĐT</span>
                </button>

                <Link
                  to={`/phong-thuy-sim?phone=${encodeURIComponent(phoneInput.trim())}`}
                  className="km-btn km-btn--primary km-btn--sm"
                >
                  <span>Chấm sâu 4 tầng SIM</span>
                  <span className="km-sym km-sym--arrow-right" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default KyMonPurposePhoneTab;
