"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";
import { BentoModal } from "@/components/bento/index.js";
import { getCanChiYear } from "../utils/saohan-engine.js";

function toStarSlug(star) {
  return String(star?.name || star?.id || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "");
}

export function SaoHanDetailModal({ row, onClose }) {
  if (!row) return null;

  const canChi = getCanChiYear(row.viewYear);
  const star = row.star;
  const han = row.han;

  const metaPills = row.isUnderAge
    ? [{ label: "Dưới 10 tuổi mụ", highlight: true }]
    : [
        {
          label: `Sao ${star.name} (${star.levelLabel})`,
          highlight: star.level === "good",
        },
        { label: `Hành ${star.elementVn}` },
        { label: `Hạn ${han.name}` },
      ];

  const starSlug = star ? toStarSlug(star) : "";
  const starTone =
    star?.level === "good" ? "sh-detail-box--good" : star?.level === "bad" ? "sh-detail-box--bad" : "";
  const hanTone = han?.level === "bad" ? "sh-detail-box--bad" : "";

  return (
    <BentoModal
      open={Boolean(row)}
      onClose={onClose}
      category={`Năm ${row.viewYear} (${canChi}) • ${row.genderLabel} • ${row.tuoiMu} tuổi mụ`}
      title={`${row.name} — ${row.birth.displayBirth}`}
      metaPills={metaPills}
    >
      <div className="sh-modal-content">
        {row.isUnderAge ? (
          <div className="sh-detail-box sh-detail-box--good">
            <h4>
              <i className="sh-sym sh-sym--sparkle" aria-hidden="true" />
              <span>Chưa đến tuổi tính Sao Cửu Diệu (dưới 10 tuổi mụ)</span>
            </h4>
            <p>
              Theo lệ cổ truyền, trẻ từ 1 đến 9 tuổi mụ chưa tính Cửu Diệu và Bát Hạn; gia đình chỉ
              cần chú ý chăm sóc sức khỏe, ăn ngủ điều độ theo thời tiết.
            </p>
          </div>
        ) : (
          <>
            <div className={`sh-detail-box ${starTone}`.trim()}>
              <h4>
                <i
                  className={`sh-sym sh-sym--${star.level === "bad" ? "warn" : "sparkle"}`}
                  aria-hidden="true"
                />
                <span>
                  Sao chiếu mệnh: {star.name} (Hành {star.elementVn} • {star.levelLabel})
                </span>
              </h4>
              <p>{star.summary}</p>
              <p>
                <strong>Tháng lưu ý:</strong> {star.badMonths} • <strong>Tháng thuận lợi:</strong>{" "}
                {star.goodMonths}
              </p>
              <p>
                <strong>Lời khuyên ứng dụng:</strong> {star.advice}
              </p>
            </div>

            <div className="sh-detail-box">
              <h4>
                <i className="sh-sym sh-sym--sparkle" aria-hidden="true" />
                <span>Hướng dẫn lễ cúng Sao {star.name} (Tham khảo dân gian)</span>
              </h4>
              <div className="sh-ritual-grid">
                <div>
                  <small>Ngày cúng Âm lịch</small>
                  <strong>{star.ritual.lunarDay}</strong>
                </div>
                <div>
                  <small>Khung giờ lễ</small>
                  <strong>{star.ritual.time}</strong>
                </div>
                <div>
                  <small>Hướng quay lạy</small>
                  <strong>{star.ritual.direction}</strong>
                </div>
                <div>
                  <small>Số đèn &amp; Màu bài vị</small>
                  <strong>
                    {star.ritual.lamps} • {star.ritual.tabletColor}
                  </strong>
                </div>
              </div>
              <p>
                <strong>Danh hiệu bài vị:</strong> {star.ritual.title}.
              </p>
              <div style={{ marginTop: "0.4rem" }}>
                <Link
                  to={`/van-khan/cung-sao-giai-han?star=${encodeURIComponent(starSlug)}`}
                  className="sh-btn sh-btn--ghost sh-btn--sm"
                  onClick={onClose}
                >
                  <span>Mở bài Văn Khấn Sao {star.name}</span>
                  <i className="sh-sym sh-sym--arrow-right" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className={`sh-detail-box ${hanTone}`.trim()}>
              <h4>
                <i className="sh-sym sh-sym--warn" aria-hidden="true" />
                <span>
                  Niên hạn (Bát Hạn 8 năm): {han.name} ({han.levelLabel})
                </span>
              </h4>
              <p>
                <strong>Trọng tâm:</strong> {han.focus}. {han.summary}
              </p>
              <p>
                <strong>Cách phòng tránh:</strong> {han.advice}
              </p>
            </div>

            <div className="sh-detail-box">
              <h4>
                <i className="sh-sym sh-sym--sparkle" aria-hidden="true" />
                <span>Đối chiếu 5 đại hạn &amp; xây dựng năm {row.viewYear}</span>
              </h4>
              <div className="sh-ritual-grid">
                <div>
                  <small>Hạn Tam Tai</small>
                  <strong>{row.tamTai.label}</strong>
                </div>
                <div>
                  <small>Hạn Kim Lâu</small>
                  <strong>{row.kimLau.label}</strong>
                </div>
                <div>
                  <small>Hạn Hoang Ốc</small>
                  <strong>{row.hoangOc.label}</strong>
                </div>
                <div>
                  <small>Hạn Thái Tuế</small>
                  <strong>{row.thaiTue?.label || "Không phạm"}</strong>
                </div>
              </div>
              <p>
                <strong>Mốc quy đổi năm sinh:</strong> {row.birth.note}.
              </p>
            </div>
          </>
        )}
      </div>
    </BentoModal>
  );
}

export default SaoHanDetailModal;
