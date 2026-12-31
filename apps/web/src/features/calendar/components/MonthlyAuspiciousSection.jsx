"use client";

import { useCallback, useRef, useState } from "react";
import NextLink from "next/link";
import BentoModal from "@/components/bento/BentoModal.jsx";

export const HOANG_DAO_STAR_GLOSSARY = Object.freeze({
  "Thanh Long": {
    name: "Thanh Long Hoàng Đạo",
    short: "Thanh Long",
    rank: "Đại Cát tinh bậc nhất",
    summary:
      "Thanh Long tượng trưng cho sinh khí khởi phát, sự hanh thông và quý nhân tương trợ trong mọi khởi sự mới.",
    suitable: "Khai trương, ký kết hợp đồng, xuất hành, động thổ, cưới hỏi, mở đầu dự án mới.",
    advice:
      "Dù là ngày đại cát, vẫn nên ưu tiên chọn khung giờ Hoàng Đạo trùng khớp với lịch rảnh thực tế của các thành viên.",
  },
  "Minh Đường": {
    name: "Minh Đường Hoàng Đạo",
    short: "Minh Đường",
    rank: "Cát tinh công danh & quý nhân",
    summary:
      "Minh Đường là cung sáng sủa, minh bạch, chủ về gặp gỡ quý nhân, thuận lợi cho đối thoại, học tập và xây dựng uy tín.",
    suitable: "Gặp gỡ đối tác, đàm phán, nhập học, ra mắt sản phẩm, họp bàn kế hoạch quan trọng.",
    advice:
      "Rất hợp cho những việc cần sự rõ ràng, minh bạch về thỏa thuận và giấy tờ hành chính.",
  },
  "Kim Quỹ": {
    name: "Kim Quỹ Hoàng Đạo",
    short: "Kim Quỹ",
    rank: "Cát tinh tài lộc & gia đạo",
    summary:
      "Kim Quỹ (tủ vàng) chủ về tích lũy tài sản bền vững, sự ấm êm trong gia đạo và những giao dịch có giá trị lâu dài.",
    suitable: "Cưới hỏi, đính hôn, nhập trạch, mở tài khoản, giao dịch mua bán tài sản lớn.",
    advice:
      "Phù hợp các kế hoạch tích sản dài hạn; nên chuẩn bị chu đáo giấy tờ pháp lý trước khi ký kết.",
  },
  "Bảo Quang": {
    name: "Bảo Quang Hoàng Đạo",
    short: "Bảo Quang",
    rank: "Cát tinh ôn hòa & trí tuệ",
    summary:
      "Bảo Quang mang nguồn năng lượng ấm áp, hài hòa, giúp hóa giải bớt căng thẳng và hỗ trợ sự tập trung, sáng suốt.",
    suitable: "Học tập, thi cử, thăm khám sức khỏe, cầu phúc, hàn gắn mối quan hệ, sửa sang nhà cửa.",
    advice:
      "Thích hợp cho những việc cần sự bền bỉ, tỉ mỉ và trao đổi nhẹ nhàng thay vì vội vàng.",
  },
  "Ngọc Đường": {
    name: "Ngọc Đường Hoàng Đạo",
    short: "Ngọc Đường",
    rank: "Cát tinh hanh thông & toàn diện",
    summary:
      "Ngọc Đường thuộc nhóm sao Hoàng Đạo sáng đẹp, thường được ưa chuộng nhờ tính linh hoạt, ít xung khắc và dễ ứng dụng.",
    suitable: "Khai trương, chuyển nhà, cưới hỏi, ký kết, xuất hành công tác hoặc du lịch xa.",
    advice:
      "Có thể kết hợp thêm Trực ngày và hướng xuất hành Hỷ Thần / Tài Thần để sắp xếp lịch trình trọn vẹn hơn.",
  },
  "Tư Mệnh": {
    name: "Tư Mệnh Hoàng Đạo",
    short: "Tư Mệnh",
    rank: "Cát tinh bảo hộ & ổn định",
    summary:
      "Tư Mệnh chủ về sự che chở, giữ nhịp ổn định và kết thúc trọn vẹn những hạng mục đang triển khai.",
    suitable: "Hoàn thiện dự án, tổng kết, cúng lễ gia tiên, giao dịch thường nhật, ký kết ngắn hạn.",
    advice:
      "Đặc biệt hài hòa vào khung giờ ban ngày đến đầu chiều; giữ tâm thế điềm tĩnh giúp mọi việc suôn sẻ.",
  },
});

function resolveStarInfo(rawStarName) {
  const clean = String(rawStarName || "").trim();
  for (const [key, info] of Object.entries(HOANG_DAO_STAR_GLOSSARY)) {
    if (clean.includes(key)) return info;
  }
  return {
    name: clean || "Ngày Hoàng Đạo",
    short: clean || "Hoàng Đạo",
    rank: "Cát tinh trực nhật",
    summary:
      "Ngày có sao Hoàng Đạo trực nhật theo lịch cổ truyền, mang ý nghĩa thuận lợi và dễ tạo tâm lý an tâm khi khởi sự.",
    suitable: "Xuất hành, gặp gỡ, ký kết, triển khai kế hoạch đã chuẩn bị kỹ.",
    advice:
      "Thông tin mang tính tham khảo truyền thống; nên ưu tiên tính khả thi và sự chu đáo trong thực tế.",
  };
}

export default function MonthlyAuspiciousSection({
  monthStr,
  year,
  auspiciousDays = [],
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeStarModal, setActiveStarModal] = useState(null);
  const [mobileIndex, setMobileIndex] = useState(0);
  const trackRef = useRef(null);

  const totalCount = auspiciousDays.length;
  const hiddenDesktopCount = Math.max(0, totalCount - 6);

  const handleTrackScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el || totalCount <= 1) return;
    const firstCard = el.querySelector(".monthly-cal__auspicious-card");
    const stepW = firstCard ? firstCard.getBoundingClientRect().width + 12 : el.clientWidth * 0.85;
    if (stepW <= 0) return;
    const nextIdx = Math.min(totalCount - 1, Math.max(0, Math.round(el.scrollLeft / stepW)));
    setMobileIndex(nextIdx);
  }, [totalCount]);

  const scrollCarouselBy = useCallback(
    (delta) => {
      const el = trackRef.current;
      if (!el || totalCount <= 1) return;
      const targetIdx = Math.min(totalCount - 1, Math.max(0, mobileIndex + delta));
      const cards = el.querySelectorAll(".monthly-cal__auspicious-card");
      const targetCard = cards[targetIdx];
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
        setMobileIndex(targetIdx);
      }
    },
    [mobileIndex, totalCount]
  );

  return (
    <section
      className="bento-surface monthly-cal__auspicious"
      aria-labelledby="monthly-auspicious-heading"
    >
      <div className="bento-surface__row">
        <span className="bento-surface__eyebrow">Tổng Hợp Ngày Cát Trong Tháng</span>
        <span className="bento-surface__status bento-surface__status--good">
          {totalCount} Ngày Hoàng Đạo
        </span>
      </div>

      <h2 id="monthly-auspicious-heading" className="bento-surface__subtitle">
        Danh Sách Ngày Hoàng Đạo Đẹp Tháng {monthStr}/{year}
      </h2>
      <p className="bento-surface__desc">
        Các ngày có Cát tinh Hoàng Đạo trực nhật. Bấm vào tên sao có ký hiệu{" "}
        <strong>(?)</strong> trên từng thẻ để xem giải nghĩa chi tiết của 6 sao Hoàng Đạo
        (Thanh Long, Minh Đường, Kim Quỹ, Bảo Quang, Ngọc Đường, Tư Mệnh).
      </p>

      {/* Thanh điều hướng Carousel dành riêng cho Mobile (< 768px) */}
      {totalCount > 1 ? (
        <div
          className="monthly-cal__auspicious-mobile-bar"
          aria-label="Điều hướng trượt ngang danh sách ngày Hoàng Đạo"
        >
          <span className="monthly-cal__auspicious-counter">
            Ngày {mobileIndex + 1} / {totalCount}
          </span>
          <div className="monthly-cal__auspicious-arrows">
            <button
              type="button"
              className="monthly-cal__auspicious-arrow-btn"
              aria-label="Thẻ ngày Hoàng Đạo trước"
              disabled={mobileIndex <= 0}
              onClick={() => scrollCarouselBy(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="monthly-cal__auspicious-arrow-btn"
              aria-label="Thẻ ngày Hoàng Đạo tiếp theo"
              disabled={mobileIndex >= totalCount - 1}
              onClick={() => scrollCarouselBy(1)}
            >
              ›
            </button>
          </div>
        </div>
      ) : null}

      <div
        ref={trackRef}
        className={`monthly-cal__auspicious-grid${isExpanded ? " is-expanded" : ""}`}
        onScroll={handleTrackScroll}
      >
        {auspiciousDays.map((dayItem, idx) => {
          const isExtraDesktop = idx >= 6;
          const starInfo = resolveStarInfo(dayItem.hoangDaoStar);
          return (
            <article
              key={`hd-${dayItem.iso}`}
              className={`monthly-cal__auspicious-card${
                isExtraDesktop ? " monthly-cal__auspicious-card--extra" : ""
              }`}
            >
              <div className="monthly-cal__auspicious-top">
                <NextLink
                  href={dayItem.detailHref}
                  className="monthly-cal__auspicious-date"
                >
                  {dayItem.solarShortStr} • {dayItem.weekdayFull}
                </NextLink>
                <button
                  type="button"
                  className="monthly-cal__auspicious-star"
                  aria-label={`Giải nghĩa sao ${dayItem.hoangDaoStar}`}
                  title={`Xem ý nghĩa sao ${dayItem.hoangDaoStar}`}
                  onClick={() =>
                    setActiveStarModal({
                      ...starInfo,
                      daySolarStr: dayItem.solarStr,
                      dayHref: dayItem.detailHref,
                    })
                  }
                >
                  <span>{dayItem.hoangDaoStar}</span>
                  <span className="monthly-cal__auspicious-help" aria-hidden="true">
                    ?
                  </span>
                </button>
              </div>

              <NextLink
                href={dayItem.detailHref}
                className="monthly-cal__auspicious-body-link"
              >
                <span className="monthly-cal__auspicious-lunar">
                  Âm lịch {dayItem.lunarFullLabel} • Ngày {dayItem.dayCanChi}
                </span>
                <span className="monthly-cal__auspicious-meta">
                  {dayItem.dayNapAm} • Trực {dayItem.trucName} • Hỷ Thần:{" "}
                  {dayItem.directions?.hy}
                </span>
              </NextLink>
            </article>
          );
        })}
      </div>

      {hiddenDesktopCount > 0 ? (
        <div className="monthly-cal__auspicious-toggle-wrap">
          <button
            type="button"
            className="monthly-cal__auspicious-toggle"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((prev) => !prev)}
          >
            {isExpanded
              ? "Thu gọn danh sách"
              : `Xem thêm ${hiddenDesktopCount} ngày Hoàng Đạo trong tháng`}
          </button>
        </div>
      ) : null}

      <BentoModal
        open={Boolean(activeStarModal)}
        onClose={() => setActiveStarModal(null)}
        category="Giải nghĩa 6 Sao Hoàng Đạo"
        title={activeStarModal?.name || ""}
        metaPills={
          activeStarModal
            ? [
                { label: activeStarModal.rank, highlight: true },
                ...(activeStarModal.daySolarStr
                  ? [{ label: `Ngày ${activeStarModal.daySolarStr}` }]
                  : []),
              ]
            : []
        }
        primaryAction={
          activeStarModal?.dayHref
            ? {
                label: `Xem chi tiết ngày ${activeStarModal.daySolarStr} →`,
                to: activeStarModal.dayHref,
              }
            : null
        }
      >
        {activeStarModal ? (
          <div className="monthly-cal__star-modal-body">
            <p className="day-term-modal__desc">{activeStarModal.summary}</p>
            <div className="monthly-cal__star-modal-box">
              <strong>Việc thường tham khảo chọn ngày này</strong>
              <p>{activeStarModal.suitable}</p>
            </div>
            <div className="monthly-cal__star-modal-box">
              <strong>Lưu ý ứng dụng thực tế</strong>
              <p>{activeStarModal.advice}</p>
            </div>
          </div>
        ) : null}
      </BentoModal>
    </section>
  );
}
