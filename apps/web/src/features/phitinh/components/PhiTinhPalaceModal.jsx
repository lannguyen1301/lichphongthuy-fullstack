import { BentoModal } from "@/components/bento/index.js";

const ELEMENT_CLASS_MAP = {
  metal: "is-kim",
  wood: "is-moc",
  water: "is-thuy",
  fire: "is-hoa",
  earth: "is-tho",
};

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
        {
          key: "mountain",
          label: "Sơn tinh (Nhân đinh • Sức khỏe)",
          num: cell.stars?.mountain,
          meta: cell.starMeta?.mountain,
        },
        {
          key: "facing",
          label: "Hướng tinh (Tài lộc • Dòng tiền)",
          num: cell.stars?.facing,
          meta: cell.starMeta?.facing,
        },
        {
          key: "period",
          label: "Vận tinh (Nền năng lượng)",
          num: cell.stars?.period,
          meta: cell.starMeta?.period,
        },
        {
          key: "annual",
          label: "Lưu Niên (Ngòi kích hoạt)",
          num: cell.stars?.annual,
          meta: cell.starMeta?.annual,
        },
      ]
    : [
        {
          key: "year",
          label: "Niên tinh (Ảnh hưởng cả năm)",
          num: cell.stars?.year,
          meta: cell.starMeta?.year,
        },
        {
          key: "month",
          label: "Nguyệt tinh (Ảnh hưởng tháng)",
          num: cell.stars?.month,
          meta: cell.starMeta?.month,
        },
        {
          key: "day",
          label: "Nhật tinh (Ảnh hưởng ngày)",
          num: cell.stars?.day,
          meta: cell.starMeta?.day,
        },
        {
          key: "hour",
          label: "Thời tinh (Ảnh hưởng canh giờ)",
          num: cell.stars?.hour,
          meta: cell.starMeta?.hour,
        },
      ];

  const primaryCombo = isHouse ? cell.mfCombo : cell.ymCombo;
  const secondaryCombo = isHouse ? null : cell.dhCombo;
  const hanziPart = cell.palace?.hanzi ? ` (${cell.palace.hanzi})` : "";

  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category={
        isHouse
          ? `Trạch Bàn Nhà Ở • Cung ${cell.palace?.trigram || ""} (${cell.luoshu})`
          : `Thời Không Phi Tinh • Cung ${cell.palace?.trigram || ""} (${cell.luoshu})`
      }
      title={`${cell.palace?.name} — ${cell.palace?.trigram}${hanziPart}`}
      maxWidth="72rem"
    >
      <div className="pt-detail-stack">
        <p className="pt-control__summary">
          <strong>Không gian tương ứng:</strong>{" "}
          {cell.palace?.rooms || "Khu vực theo phương vị từ tâm nhà."}
        </p>

        <div className="pt-detail-stars">
          {starSlots.map((slot) => {
            const elCls = ELEMENT_CLASS_MAP[slot.meta?.element] || "";
            const nameWithEl = slot.meta?.elementVn
              ? `${slot.meta?.fullName || slot.meta?.name || `Sao ${slot.num}`} (${slot.meta.elementVn})`
              : slot.meta?.fullName || slot.meta?.name || `Sao ${slot.num}`;
            return (
              <button
                key={slot.key}
                type="button"
                className="pt-detail-star-btn"
                title={`Bấm để mở lá bài động ${slot.meta?.fullName || `Sao ${slot.num}`}`}
                onClick={() => {
                  if (slot.num) {
                    onClose?.();
                    onInspectStar?.(slot.num);
                  }
                }}
              >
                <span className={`pt-detail-star-btn__num ${elCls}`.trim()}>{slot.num}</span>
                <div className="pt-detail-star-btn__info">
                  <small>{slot.label}</small>
                  <strong>{nameWithEl}</strong>
                  <span>
                    <span>
                      {slot.meta?.period9Status
                        ? `${slot.meta.period9Status} • Soi thẻ bài`
                        : "Soi thẻ bài Cửu Tinh"}
                    </span>
                    <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {primaryCombo ? (
          <div className={`pt-combo-box ${comboBoxMod(primaryCombo.rating)}`.trim()}>
            <span className="pt-combo-box__eyebrow">
              {isHouse
                ? `Tương tác Sơn (${cell.stars?.mountain}) – Hướng (${cell.stars?.facing})`
                : `Tương tác chủ đạo Niên (${cell.stars?.year}) – Nguyệt (${cell.stars?.month})`}
            </span>
            <h4>{primaryCombo.title}</h4>
            <p>{primaryCombo.summary}</p>
            {primaryCombo.advice ? (
              <div className="pt-combo-box__advice">
                <strong>Gợi ý ứng dụng:</strong> {primaryCombo.advice}
              </div>
            ) : null}
          </div>
        ) : null}

        {secondaryCombo ? (
          <div className={`pt-combo-box ${comboBoxMod(secondaryCombo.rating)}`.trim()}>
            <span className="pt-combo-box__eyebrow">
              Nhịp ngắn hạn Nhật ({cell.stars?.day}) – Thời ({cell.stars?.hour})
            </span>
            <h4>{secondaryCombo.title}</h4>
            <p>{secondaryCombo.summary}</p>
            {secondaryCombo.advice ? (
              <div className="pt-combo-box__advice">
                <strong>Hành sự trong giờ:</strong> {secondaryCombo.advice}
              </div>
            ) : null}
          </div>
        ) : null}

        {cell.isUserGoodDir ? (
          <div className="pt-combo-box pt-combo-box--good">
            <span className="pt-combo-box__eyebrow">
              <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
              <span>Đối chiếu Cung Phi cá nhân</span>
            </span>
            <h4>
              {cell.isDoubleLucky
                ? "Phương vị Đại Cát Kép dành cho bạn"
                : `Thuộc nhóm hướng tốt (${cell.userGoodStarLabel})`}
            </h4>
            <p>
              {cell.palace?.name} là cung <strong>{cell.userGoodStarLabel}</strong> trong Bát Trạch
              của bạn
              {cell.isDoubleLucky
                ? ", đồng thời đang hội tụ Cát tinh Vận 9 — rất lý tưởng để ưu tiên ngồi làm việc, tiếp khách hoặc kích hoạt tài khí."
                : ". Hãy kết hợp tránh kích động nếu đang có hung tinh bay tới."}
            </p>
          </div>
        ) : null}
      </div>
    </BentoModal>
  );
}

export default PhiTinhPalaceModal;
