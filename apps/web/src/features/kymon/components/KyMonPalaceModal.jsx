import { BentoModal } from "@/components/bento/index.js";

export function KyMonPalaceModal({ open = false, onClose, cell = null, chart = null }) {
  if (!cell) return null;

  const title = cell.isCenter
    ? `Trung Cung 5 — ${chart?.juLabel || ""}`
    : `Cung ${cell.palace?.trigram} ${cell.palaceNum} (${cell.palace?.dir})`;

  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Chi tiết Cung Kỳ Môn"
      title={title}
      maxWidth="66rem"
    >
      {cell.isCenter ? (
        <div className="km-modal-block">
          <h4>Quy tắc Trung Cung 5 Ký Khôn Nhị Cung</h4>
          <p>
            Trong Thời Gia Chuyển Bàn, Trung Cung 5 giữ Địa Bàn Can{" "}
            <strong>{cell.earthStem}</strong> và sao gốc <strong>Thiên Cầm</strong>. Khi xoay bàn,
            Thiên Cầm cùng Thiên Can cung 5 được gửi sang đi kèm với sao Thiên Nhuế (tại Cung{" "}
            <strong>{chart?.attachedCenterPalace}</strong> trên bàn hiện tại).
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
          <div className="km-modal-flags">
            <span className="km-pill is-accent">Điểm cung: {cell.score}/100</span>
            {cell.hasDayStem ? (
              <span className="km-pill is-good">Nhật Can ({chart?.dayStem}) đóng tại đây</span>
            ) : null}
            {cell.hasHourStem ? (
              <span className="km-pill is-info">Thời Can ({chart?.hourStem}) đóng tại đây</span>
            ) : null}
            {(cell.flags || []).map((fl) => (
              <span key={fl.code} className={`km-pill is-${fl.tone}`}>
                {fl.label}
              </span>
            ))}
          </div>

          <div
            className={`km-modal-block ${
              cell.interaction?.tone === "good"
                ? "is-good"
                : cell.interaction?.tone === "bad"
                  ? "is-bad"
                  : ""
            }`.trim()}
          >
            <span className="km-card__eyebrow">
              Thập Can Khắc Ứng • Thiên Bàn {cell.heavenStem} gia Địa Bàn {cell.earthStem}
            </span>
            <h4>{cell.interaction?.name}</h4>
            <p>{cell.interaction?.desc}</p>

            {cell.carriesCenter && cell.attachedInteraction ? (
              <p style={{ marginTop: "0.7rem" }}>
                <strong>Ký cung Thiên Cầm ({cell.attachedStem}/{cell.earthStem}):</strong>{" "}
                {cell.attachedInteraction.name} — {cell.attachedInteraction.desc}
              </p>
            ) : null}
          </div>

          <div className="km-modal-grid">
            <div
              className={`km-modal-card ${
                cell.gate?.nature === "good"
                  ? "is-good"
                  : cell.gate?.nature === "bad"
                    ? "is-bad"
                    : ""
              }`.trim()}
            >
              <span className="km-card__eyebrow">Bát Môn (Nhân Hòa)</span>
              <h4>{cell.gate?.name}</h4>
              <p>{cell.gate?.meaning || cell.gate?.summary || "Đại diện phương thức hành động."}</p>
            </div>

            <div className={`km-modal-card ${cell.star?.nature === "good" ? "is-good" : ""}`.trim()}>
              <span className="km-card__eyebrow">Cửu Tinh (Thiên Thời)</span>
              <h4>
                {cell.star?.name}
                {cell.carriesCenter ? " + Thiên Cầm" : ""}
              </h4>
              <p>{cell.star?.meaning || cell.star?.summary || "Đại diện xu thế khách quan."}</p>
            </div>

            <div
              className={`km-modal-card ${
                cell.deity?.nature === "good"
                  ? "is-good"
                  : cell.deity?.nature === "bad"
                    ? "is-bad"
                    : ""
              }`.trim()}
            >
              <span className="km-card__eyebrow">Bát Thần (Trợ Lực)</span>
              <h4>{cell.deity?.name}</h4>
              <p>{cell.deity?.meaning || cell.deity?.summary || "Đại diện biến số vô hình."}</p>
            </div>

            <div className="km-modal-card">
              <span className="km-card__eyebrow">Địa Lý Lạc Thư</span>
              <h4>
                {cell.palace?.trigram} {cell.palaceNum} • {cell.palace?.dir}
              </h4>
              <p>
                Bản cung hành <strong>{cell.palace?.element}</strong>. Dùng để định phương vị thực
                tế hoặc đối chiếu 4 số đuôi SĐT rơi vào cung {cell.palaceNum}.
              </p>
            </div>
          </div>
        </div>
      )}
    </BentoModal>
  );
}

export default KyMonPalaceModal;
