/**
 * Mẫu mặt bằng SVG tham chiếu dùng chung cho Kỳ Môn (La bàn & Mặt bằng) và Phi Tinh (Tinh bàn nhà ở).
 * Class `km-floor-svg` / `km-fl-*` được định nghĩa trong `_kymon.scss` (SCSS toàn cục).
 */
export const FLOOR_TEMPLATES = [
  { key: "house", label: "Nhà phố" },
  { key: "apartment", label: "Căn hộ" },
  { key: "office", label: "Văn phòng" },
];

export function FloorBlueprintSvg({ template = "house" }) {
  if (template === "office") {
    return (
      <svg viewBox="0 0 300 300" className="km-floor-svg" aria-hidden="true">
        <rect x="16" y="16" width="268" height="268" rx="12" className="km-fl-wall" />
        <rect x="34" y="34" width="95" height="72" rx="6" className="km-fl-desk" />
        <text x="81" y="74" className="km-fl-txt">
          PHÒNG HỌP
        </text>
        <rect x="170" y="34" width="96" height="72" rx="6" className="km-fl-desk" />
        <text x="218" y="74" className="km-fl-txt">
          GIÁM ĐỐC
        </text>
        <rect x="44" y="140" width="212" height="58" rx="8" className="km-fl-desk" />
        <text x="150" y="173" className="km-fl-txt">
          KHU LÀM VIỆC CHUNG
        </text>
        <text x="150" y="274" className="km-fl-door">
          CỬA CHÍNH SẢNH
        </text>
      </svg>
    );
  }

  if (template === "apartment") {
    return (
      <svg viewBox="0 0 300 300" className="km-floor-svg" aria-hidden="true">
        <rect x="16" y="16" width="268" height="268" rx="12" className="km-fl-wall" />
        <line x1="150" y1="16" x2="150" y2="145" className="km-fl-wall" />
        <line x1="16" y1="145" x2="284" y2="145" className="km-fl-wall" />
        <text x="82" y="84" className="km-fl-txt">
          PHÒNG NGỦ 1
        </text>
        <text x="218" y="84" className="km-fl-txt">
          PHÒNG NGỦ 2
        </text>
        <rect x="34" y="170" width="96" height="76" rx="8" className="km-fl-desk" />
        <text x="82" y="212" className="km-fl-txt">
          BẾP &amp; BÀN ĂN
        </text>
        <rect x="166" y="170" width="98" height="76" rx="8" className="km-fl-desk" />
        <text x="215" y="212" className="km-fl-txt">
          PHÒNG KHÁCH
        </text>
        <text x="150" y="34" className="km-fl-door">
          BAN CÔNG ĐÓN KHÍ
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 300 300" className="km-floor-svg" aria-hidden="true">
      <rect x="16" y="16" width="268" height="268" rx="12" className="km-fl-wall" />
      <line x1="16" y1="112" x2="284" y2="112" className="km-fl-wall" />
      <line x1="16" y1="202" x2="284" y2="202" className="km-fl-wall" />
      <text x="150" y="68" className="km-fl-txt">
        MẶT TIỀN • PHÒNG KHÁCH
      </text>
      <text x="150" y="162" className="km-fl-txt">
        CẦU THANG • TRUNG CUNG
      </text>
      <text x="150" y="248" className="km-fl-txt">
        BẾP &amp; HẬU PHƯƠNG
      </text>
      <text x="150" y="34" className="km-fl-door">
        CỬA CHÍNH (HƯỚNG NAM TRÊN)
      </text>
    </svg>
  );
}

export default FloorBlueprintSvg;
