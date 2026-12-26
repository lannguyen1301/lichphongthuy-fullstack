import { BentoModal } from "@/components/bento/index.js";

function comboBoxMod(rating) {
  if (rating === "good") return "pt-combo-box--good";
  if (rating === "bad") return "pt-combo-box--bad";
  return "";
}

export function PhiTinhPalaceModal({
  open = false,
  onClose,
  mode = "time",
  cell = null,
  onInspectStar,
}) {
  if (!cell) return null;

  const isHouse = mode === "house";
  const starSlots = isHouse
    ? [
        { key: "mountain", label: "Sơn Tinh (Nhân đinh)", num: cell.stars?.mountain, meta: cell.starMeta?.mountain },
        { key: "facing", label: "Hướng Tinh (Tài lộc)", num: cell.stars?.facing, meta: cell.starMeta?.facing },
        { key: "period", label: "Vận Tinh (Nền tảng)", num: cell.stars?.period, meta: cell.starMeta?.period },
        { key: "annual", label: "Lưu Niên Tinh", num: cell.stars?.annual, meta: cell.starMeta?.annual },
      ]
    : [
        { key: "year", label: "Niên Tinh (Năm)", num: cell.stars?.year, meta: cell.starMeta?.year },
        { key: "month", label: "Nguyệt Tinh (Tháng)", num: cell.stars?.month, meta: cell.starMeta?.month },
        { key: "day", label: "Nhật Tinh (Ngày)", num: cell.stars?.day, meta: cell.starMeta?.day },
        { key: "hour", label: "Thời Tinh (Giờ)", num: cell.stars?.hour, meta: cell.starMeta?.hour },
      ];

  const primaryCombo = isHouse ? cell.mfCombo : cell.ymCombo;
  const secondaryCombo = isHouse ? null : cell.dhCombo;

  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category={
        isHouse
          ? `Chi tiết Trạch Bàn • Cung ${cell.luoshu}`
          : `Chi tiết Thời Không • Cung ${cell.luoshu}`
      }
      title={`${cell.palace?.name} (${cell.palace?.trigram} ${cell.luoshu})`}
      maxWidth="66rem"
    >
      <div className="pt-detail-stack">
        {cell.isDoubleLucky ? (
          <div className="pt-combo-box pt-combo-box--good">
            <span className="pt-combo-box__eyebrow">
              <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
              <span>Đại Cát Kép (Cung Phi + Đương Vận Phi Tinh)</span>
            </span>
            <h4>Phương vị cộng hưởng hoàn hảo với Bản mệnh ({cell.userGoodStarLabel})</h4>
            <p>
              Khu vực này vừa thuộc 1 trong 4 hướng Cát Bát Trạch của bạn (
              <strong>{cell.userGoodStarLabel}</strong>), vừa đón Cát tinh Vận 9 chiếu tới mà không
              phạm Ngũ Hoàng — rất thuận làm vị trí ngồi chính, mở sáng và đón gió lành.
            </p>
          </div>
        ) : null}

        <div className="pt-detail-stars">
          {starSlots.map((slot) => (
            <button
              key={slot.key}
              type="button"
              className="pt-detail-star-btn"
              onClick={() => {
                if (slot.num) {
                  onClose?.();
                  onInspectStar?.(slot.num);
                }
              }}
            >
              <span className="pt-detail-star-btn__num">{slot.num}</span>
              <div className="pt-detail-star-btn__info">
                <small>{slot.label}</small>
                <strong>{slot.meta?.fullName || slot.meta?.name || `Sao ${slot.num}`}</strong>
                <span>
                  Soi thẻ bài Cửu Tinh
                  <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {primaryCombo ? (
          <div className={`pt-combo-box ${comboBoxMod(primaryCombo.rating)}`.trim()}>
            <span className="pt-combo-box__eyebrow">
              {isHouse
                ? `Tổ hợp Sơn ${cell.stars?.mountain} – Hướng ${cell.stars?.facing}`
                : `Tổ hợp Niên ${cell.stars?.year} – Nguyệt ${cell.stars?.month}`}
            </span>
            <h4>{primaryCombo.title}</h4>
            <p>{primaryCombo.summary}</p>
            {primaryCombo.advice ? (
              <div className="pt-combo-box__advice">
                <strong>Bài trí &amp; điều hòa:</strong> {primaryCombo.advice}
              </div>
            ) : null}
          </div>
        ) : null}

        {secondaryCombo ? (
          <div className={`pt-combo-box ${comboBoxMod(secondaryCombo.rating)}`.trim()}>
            <span className="pt-combo-box__eyebrow">
              Tổ hợp ngắn hạn Nhật {cell.stars?.day} – Thời {cell.stars?.hour}
            </span>
            <h4>{secondaryCombo.title}</h4>
            <p>{secondaryCombo.summary}</p>
          </div>
        ) : null}
      </div>
    </BentoModal>
  );
}

export default PhiTinhPalaceModal;
