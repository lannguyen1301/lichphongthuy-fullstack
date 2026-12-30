"use client";

import { BentoModal } from "@/components/bento/index.js";

export function XongDatDetailModal({ evaluation, onClose }) {
  if (!evaluation) return null;

  const { guest, target, score, grade, gradeLabel, tuoiMu, warnings, criteria, personName } =
    evaluation;
  const namePrefix = personName ? `${personName} — ` : "";

  return (
    <BentoModal
      open={Boolean(evaluation)}
      onClose={onClose}
      category={`Điểm xông đất năm ${target.year} (${target.canChi}): ${score}/100 • ${gradeLabel}`}
      title={`${namePrefix}${guest.year} (${guest.canChi} • ${guest.napAm})`}
      visual={{
        iconSrc: `/assets/icons/zodiac/${guest.zodiacFile}.svg`,
        label: guest.canChi,
        isZodiacFiltered: true,
      }}
      metaPills={[
        {
          label: `${score}/100 • ${gradeLabel}`,
          highlight: grade === "great" || grade === "good",
        },
        { label: `Mệnh ${guest.napAm}` },
        { label: `${tuoiMu} tuổi mụ` },
      ]}
    >
      <div className="xd-modal-content">
        {warnings?.length ? (
          <div className="xd-criteria-item xd-criteria-item--bad">
            <div className="xd-criteria-item__top">
              <strong>
                <i className="xd-sym xd-sym--warn" aria-hidden="true" /> Lưu ý đặc biệt năm{" "}
                {target.year}
              </strong>
              <span>Cần cân nhắc</span>
            </div>
            <p>
              Tuổi {guest.canChi} trong năm {target.canChi} gặp:{" "}
              <strong>{warnings.join(" • ")}</strong>. Nên ưu tiên người không phạm hạn để lấy vía
              nhẹ nhàng nhất.
            </p>
          </div>
        ) : null}

        {criteria.map((c) => (
          <div key={c.key} className={`xd-criteria-item xd-criteria-item--${c.status}`}>
            <div className="xd-criteria-item__top">
              <strong>{c.title}</strong>
              <span>
                {c.label} ({c.score}/{c.max}đ)
              </span>
            </div>
            <p>{c.desc}</p>
          </div>
        ))}
      </div>
    </BentoModal>
  );
}

export default XongDatDetailModal;
