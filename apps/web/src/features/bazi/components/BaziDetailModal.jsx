"use client";

import { BentoModal } from "@/components/bento/index.js";
import { ELEMENT_INFO_MAP, TEN_GODS_DESC } from "../utils/baziConstants.js";

function buildModalPayload(modalState, chart) {
  if (!modalState || !chart) return null;

  if (modalState.type === "pillar") {
    const p = chart.pillars?.[modalState.index];
    if (!p) return null;

    if (p.isUnknown) {
      return {
        category: "Chế Độ Tam Trụ (Khuyết Giờ Sinh)",
        title: "Trụ Giờ (Thời Trụ) • Chưa xác định",
        visual: {
          iconSrc: "/assets/icons/clock.svg",
          label: "Tam Trụ (6 chữ)",
          modalKind: "time",
        },
        metaPills: [
          { label: "Đang lập theo 3 trụ", highlight: true },
          { label: "Năm · Tháng · Ngày" },
        ],
        desc: "Khi chưa rõ giờ sinh chính xác, không nên chọn đại một canh giờ vì có thể làm lệch tỷ lệ Ngũ Hành và Dụng Thần. Chế độ Tam Trụ giúp bạn xem đúng cốt lõi Nhật Chủ và Nguyệt Lệnh dựa trên 6 chữ đã biết.",
        advice:
          "Bạn có thể hỏi lại người thân về khung buổi sinh (sáng sớm, trưa, chiều hay tối khuya) hoặc kiểm tra giấy chứng sinh gốc để đối chiếu chọn đúng 1 trong 12 Canh Giờ.",
      };
    }

    const hiddenSummary = p.hiddenDetails.map((h) => `${h.stemName} (${h.tenGod})`).join(", ");
    const shenShaNote =
      p.shenSha?.length > 0 ? ` Thần Sát hội tụ tại trụ này: ${p.shenSha.join(", ")}.` : "";

    return {
      category: p.fullTitle,
      title: `${p.canchi} • ${p.napAm}`,
      visual: {
        iconSrc: `/assets/icons/zodiac/${p.branchObj.zodiac}`,
        label: `Linh vật ${p.branchObj.animal} (${p.branchObj.name})`,
        isZodiacFiltered: true,
      },
      metaPills: [
        { label: `Thập Thần: ${p.tenGod}`, highlight: true },
        { label: `Trường sinh: ${p.lifeStage}` },
        { label: `Nạp âm: ${p.napAm}` },
        ...(p.shenSha || []).map((star) => ({ label: `Thần Sát: ${star}` })),
      ],
      desc: `${p.fullTitle} (${p.subRole}) gồm Thiên Can ${p.stemObj.name} (${p.stemObj.vnElem}) kết hợp Địa Chi ${p.branchObj.name} (${p.branchObj.vnElem}). ${TEN_GODS_DESC[p.tenGod] || ""}`,
      advice: `Bên trong Địa Chi ${p.branchObj.name} tàng ẩn các Thiên Can: ${hiddenSummary}. Trạng thái năng lượng trên Vòng Trường Sinh đạt ngưỡng "${p.lifeStage}".${shenShaNote}`,
    };
  }

  if (modalState.type === "god") {
    const info = ELEMENT_INFO_MAP[modalState.elementKey] || ELEMENT_INFO_MAP.earth;
    return {
      category: "Phân Tích Dụng Thần & Cải Vận",
      title: `${modalState.role} • ${info.name}`,
      visual: {
        iconSrc: `/assets/icons/${info.icon}`,
        label: info.name,
        isElementIcon: true,
      },
      metaPills: [
        { label: chart.strengthState, highlight: true },
        { label: `Hướng: ${info.directions}` },
        { label: info.numbers },
      ],
      desc: chart.strengthAdvice,
      advice: `Ứng dụng ${info.name}: Ưu tiên màu sắc (${info.colors}), phương hướng (${info.directions}) và các ngành nghề/hoạt động gắn với ${info.career}.`,
    };
  }

  if (modalState.type === "remedy") {
    const r = chart.remedies?.[modalState.index];
    if (!r) return null;

    return {
      category: r.modalCat,
      title: r.label,
      visual: {
        iconSrc: r.icon,
        label: r.tag,
        isZodiacFiltered: true,
        modalKind: "remedy",
      },
      metaPills: r.modalPills.map((text, idx) => ({ label: text, highlight: idx === 0 })),
      desc: r.modalDesc,
      advice: r.modalAdvice,
    };
  }

  if (modalState.type === "luck") {
    const lk = chart.luckCycles8?.[modalState.index];
    if (!lk) return null;

    return {
      category: `Chu Kỳ Đại Vận 10 Năm (Đại Vận ${lk.step})`,
      title: `Đại Vận ${lk.canchi} (${lk.ageRange})`,
      visual: {
        iconSrc: `/assets/icons/zodiac/${lk.branchObj.zodiac}`,
        label: lk.yearRange,
        isZodiacFiltered: true,
      },
      metaPills: [
        { label: `Sao chủ vận: ${lk.tenGod}`, highlight: true },
        { label: `Nạp âm: ${lk.napAm}` },
        { label: `Vận: ${lk.lifeStage}` },
      ],
      desc: `Trong 10 năm từ ${lk.ageRange} (${lk.yearRange}), đại vận đi qua can chi ${lk.canchi} với sao ${lk.tenGod} làm chủ đạo. ${TEN_GODS_DESC[lk.tenGod] || ""}`,
      advice: `Giai đoạn này mang nạp âm ${lk.napAm} và khí vận ${lk.lifeStage}. Hãy kết hợp năng lượng Dụng Thần (${ELEMENT_INFO_MAP[chart.yongShinKey].name}) để tối ưu hóa quyết định sự nghiệp và tài chính.`,
    };
  }

  return null;
}

export function BaziDetailModal({ modalState, chart, onClose }) {
  const payload = buildModalPayload(modalState, chart);

  return (
    <BentoModal
      open={Boolean(payload)}
      onClose={onClose}
      category={payload?.category}
      title={payload?.title || ""}
      visual={payload?.visual || null}
      metaPills={payload?.metaPills || []}
      closeLabel="Đóng lại"
      primaryAction={{
        label: "Tra cứu 64 Quẻ & Cổ học",
        to: "/kinh-dich",
      }}
    >
      {payload ? (
        <>
          <div className="day-term-modal__box">
            <h4 className="day-term-modal__box-title">Ý nghĩa &amp; Cấu trúc Mệnh lý</h4>
            <p className="day-term-modal__desc">{payload.desc}</p>
          </div>

          <div className="day-term-modal__box day-term-modal__box--advice">
            <h4 className="day-term-modal__box-title">
              Lời khuyên ứng dụng &amp; Cân bằng Ngũ Hành
            </h4>
            <p className="day-term-modal__advice">{payload.advice}</p>
          </div>
        </>
      ) : null}
    </BentoModal>
  );
}

export default BaziDetailModal;
