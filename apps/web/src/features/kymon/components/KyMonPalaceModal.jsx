import { BentoModal } from "@/components/bento/index.js";

const ELEMENTS_VI = {
  wood: "Mộc",
  fire: "Hỏa",
  earth: "Thổ",
  metal: "Kim",
  water: "Thủy",
};

function toneClass(tone) {
  if (tone === "good" || tone === "dai_cat" || tone === "cat") return "is-good";
  if (tone === "bad" || tone === "hung") return "is-bad";
  if (tone === "warn") return "is-warn";
  if (tone === "info") return "is-info";
  return "";
}

export function KyMonPalaceModal({ open = false, onClose, cell = null, chart = null }) {
  if (!cell) return null;

  const attachedCell = chart?.palacesByNum?.[chart?.attachedCenterPalace];
  const elementLabel = ELEMENTS_VI[cell.palace?.element] || cell.palace?.element || "";

  const category = cell.isCenter
    ? "Trung Cung 5 • Quy tắc Ký Khôn Nhị Cung"
    : `Cung ${cell.palace?.trigram} ${cell.palaceNum}${elementLabel ? ` • Hành ${elementLabel}` : ""} • Điểm ${cell.score}/100`;

  const title = cell.isCenter
    ? `Trung Cung 5 — Địa Bàn ${cell.earthStem}`
    : `${cell.palace?.dir} — ${cell.gate?.name || "--"} • ${cell.star?.name || "--"}`;

  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category={category}
      title={title}
      maxWidth="68rem"
    >
      {cell.isCenter ? (
        <div className="km-modal-block">
          <p>
            Trong Thời Gia Kỳ Môn Chuyển Bàn, <strong>Trung Cung 5</strong> không đứng riêng Bát Môn
            hay Bát Thần mà gửi toàn bộ Thiên Cầm (5) và Địa Bàn <strong>{cell.earthStem}</strong>{" "}
            đi đồng hành cùng Thiên Nhuế (gốc Khôn 2).
          </p>
          <p>
            Ở khung giờ hiện tại, Thiên Cầm và Can Trung Cung đang đáp tại{" "}
            <strong>
              cung {chart?.attachedCenterPalace}
              {attachedCell?.palace?.dir ? ` (${attachedCell.palace.dir})` : ""}
            </strong>
            .
          </p>
        </div>
      ) : (
        <div className="km-modal-stack">
          {(cell.flags || []).length > 0 || cell.hasDayStem || cell.hasHourStem ? (
            <div className="km-modal-flags">
              {cell.hasDayStem ? (
                <span className="km-pill is-accent">Nhật Can ({chart?.dayStem})</span>
              ) : null}
              {cell.hasHourStem ? (
                <span className="km-pill is-info">Thời Can ({chart?.hourStem})</span>
              ) : null}
              {(cell.flags || []).map((fl) => (
                <span key={fl.code} className={`km-pill ${toneClass(fl.tone)}`.trim()}>
                  {fl.label}
                </span>
              ))}
            </div>
          ) : (
            <p className="km-muted">
              Cung này không gặp cờ Không Vong, Môn Bức, Kích Hình hay Nhập Mộ.
            </p>
          )}

          <div className="km-modal-grid">
            <div className={`km-modal-card ${toneClass(cell.gate?.nature)}`.trim()}>
              <span className="km-mini-box__lbl">Bát Môn</span>
              <h4>
                {cell.gate?.name}
                {cell.gate?.hanzi ? ` (${cell.gate.hanzi})` : ""}
              </h4>
              <p>
                {cell.gate?.desc ||
                  cell.gate?.meaning ||
                  cell.gate?.summary ||
                  "Đại diện phương thức hành động."}
              </p>
              {cell.gate?.suitable ? (
                <p>
                  <strong>Nên:</strong> {cell.gate.suitable}
                </p>
              ) : null}
              {cell.gate?.avoid ? (
                <p>
                  <strong>Tránh:</strong> {cell.gate.avoid}
                </p>
              ) : null}
            </div>

            <div className={`km-modal-card ${toneClass(cell.star?.nature)}`.trim()}>
              <span className="km-mini-box__lbl">Cửu Tinh &amp; Bát Thần</span>
              <h4>
                {cell.star?.name}
                {cell.carriesCenter ? " + Thiên Cầm" : ""} • {cell.deity?.name}
              </h4>
              <p>
                <strong>{cell.star?.name}:</strong>{" "}
                {cell.star?.desc ||
                  cell.star?.meaning ||
                  cell.star?.summary ||
                  "Đại diện xu thế khách quan."}
              </p>
              <p>
                <strong>{cell.deity?.name}:</strong>{" "}
                {cell.deity?.desc ||
                  cell.deity?.meaning ||
                  cell.deity?.summary ||
                  "Đại diện biến số vô hình."}
              </p>
            </div>
          </div>

          <div className={`km-modal-block ${toneClass(cell.interaction?.tone)}`.trim()}>
            <h4>
              Thập Can Khắc Ứng ({cell.heavenStem} gia {cell.earthStem}): {cell.interaction?.name}
            </h4>
            <p>{cell.interaction?.desc}</p>
          </div>

          {cell.carriesCenter && cell.attachedInteraction ? (
            <div className="km-modal-block">
              <h4>
                Can Trung Cung ký kèm ({cell.attachedStem} gia {cell.earthStem}):{" "}
                {cell.attachedInteraction.name}
              </h4>
              <p>{cell.attachedInteraction.desc}</p>
            </div>
          ) : null}
        </div>
      )}
    </BentoModal>
  );
}

export default KyMonPalaceModal;
