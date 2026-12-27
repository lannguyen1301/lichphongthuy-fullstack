export const AI_FEATURE_LABELS = {
  sim: "Phong Thủy SIM 4 Tầng",
  kymon: "Kỳ Môn Độn Giáp",
  phitinh: "Huyền Không Phi Tinh",
  bazi: "Bát Tự & Thời Vận",
};

const PROMPT_CHIPS = {
  sim_analyze: [
    {
      id: "sim_overview",
      label: "Điểm mạnh & điểm cần lưu ý",
      prompt:
        "Phân tích ngắn gọn điểm mạnh nổi bật và những tổ hợp cần lưu ý của số SIM này theo kết quả 4 tầng vừa chấm.",
    },
    {
      id: "sim_career",
      label: "Độ hợp công việc & giao tiếp",
      prompt:
        "Đối chiếu số SIM này với nhóm ngành nghề đang chọn và gợi ý phong cách giao tiếp giúp phát huy tốt nhất.",
    },
    {
      id: "sim_balance",
      label: "Cách cân bằng thực tế (không đổi SIM)",
      prompt:
        "Gợi ý các giải pháp cân bằng Ngũ Hành thực dụng trong thói quen, bàn làm việc và giao tiếp hàng ngày mà không cần đổi số SIM.",
    },
  ],
  sim_compare: [
    {
      id: "cmp_verdict",
      label: "So sánh thực tế 2 số SIM",
      prompt:
        "Đặt lên bàn cân ưu nhược điểm thực tế giữa 2 số SIM này dựa trên 4 tầng điểm số đã tính.",
    },
    {
      id: "cmp_business",
      label: "Chọn số dùng lâu dài cho công việc",
      prompt:
        "Giữa 2 số SIM đang đối chiếu, số nào phù hợp hơn để gắn bó lâu dài trong giao tiếp công việc và kinh doanh?",
    },
    {
      id: "cmp_habit",
      label: "Cách bổ trợ cho số được chọn",
      prompt:
        "Nếu tôi chọn số đang chiếm ưu thế hơn, tôi nên kết hợp thói quen làm việc và màu sắc nào để hài hòa Ngũ Hành?",
    },
  ],
  kymon: [
    {
      id: "km_overview",
      label: "Tóm tắt cục thế & phương vị cát",
      prompt:
        "Tóm tắt cục thế bàn Kỳ Môn hiện tại, vị trí Tam Cát Môn (Khai, Hưu, Sinh) và phương vị thuận lợi nhất.",
    },
    {
      id: "km_strategy",
      label: "Chiến lược cho mục đích đang chọn",
      prompt:
        "Dựa trên Dụng Thần sự việc đang chọn trong bàn Kỳ Môn này, hãy gợi ý cách chuẩn bị và hành động thực tế hiệu quả nhất.",
    },
    {
      id: "km_caution",
      label: "Lưu ý giữ thế chủ động",
      prompt:
        "Những cung hoặc phương vị nào đang vướng Không Vong / Môn Bức trong giờ này và cần lưu ý gì trong giao tiếp, di chuyển?",
    },
  ],
  phitinh_time: [
    {
      id: "pt_time_focus",
      label: "Tổ hợp sao Thời Không nổi bật",
      prompt:
        "Phân tích các tổ hợp sao Thời Không nổi bật trong khung giờ này và ý nghĩa thực tế đối với nhịp làm việc.",
    },
    {
      id: "pt_time_seat",
      label: "Chọn góc ngồi làm việc thuận lợi",
      prompt:
        "Trong khung giờ này, nên ưu tiên ngồi làm việc hoặc trao đổi công việc ở phương vị nào để tinh thần tập trung, minh mẫn?",
    },
    {
      id: "pt_time_calm",
      label: "Giữ cân bằng các cung sao động",
      prompt:
        "Gợi ý cách giữ yên tĩnh, gọn gàng và thông thoáng thực tế cho các khu vực có sao Nhị Hắc hoặc Ngũ Hoàng ghé qua.",
    },
  ],
  phitinh_house: [
    {
      id: "pt_house_layout",
      label: "Đánh giá Tọa - Hướng nhà Vận 9",
      prompt:
        "Phân tích bố cục Tọa Sơn và Hướng Tinh của ngôi nhà này trong Hạ Nguyên Vận 9 hiện tại.",
    },
    {
      id: "pt_house_space",
      label: "Tối ưu ánh sáng, thông gió & nội thất",
      prompt:
        "Gợi ý cách sắp xếp ánh sáng, thông gió, cây xanh và trật tự không gian sống thực dụng theo tinh bàn 24 Sơn này.",
    },
    {
      id: "pt_house_owner",
      label: "Đối chiếu Cung Phi gia chủ",
      prompt:
        "Đối chiếu hướng nhà và các cung vượng khí trên tinh bàn với Cung Phi Bát Trạch của bản mệnh đang chọn.",
    },
  ],
  bazi: [
    {
      id: "bazi_balance",
      label: "Cân bằng Ngũ Hành & Dụng Thần",
      prompt:
        "Phân tích sự cân bằng Ngũ Hành, thế Thân Vượng/Nhược và vai trò Dụng Thần, Hỷ Thần từ dữ liệu Tứ Trụ hiện tại.",
    },
    {
      id: "bazi_today",
      label: "Nhịp công việc & khung giờ thuận hôm nay",
      prompt:
        "Đối chiếu thông số lịch pháp ngày hôm nay để gợi ý nhịp sắp xếp công việc và các khung giờ Hoàng Đạo thuận lợi.",
    },
    {
      id: "bazi_lifestyle",
      label: "Thói quen & không gian bổ trợ bản mệnh",
      prompt:
        "Gợi ý thói quen sinh hoạt, quản trị năng lượng cá nhân và cách bài trí góc làm việc thực tế giúp bổ trợ Dụng Thần.",
    },
  ],
};

export function getPromptChipsForContext(feature = "sim", mode = "") {
  if (feature === "sim") {
    return mode === "compare" ? PROMPT_CHIPS.sim_compare : PROMPT_CHIPS.sim_analyze;
  }
  if (feature === "phitinh") {
    return mode === "house" ? PROMPT_CHIPS.phitinh_house : PROMPT_CHIPS.phitinh_time;
  }
  if (feature === "kymon") {
    return PROMPT_CHIPS.kymon;
  }
  return PROMPT_CHIPS.bazi;
}

export default getPromptChipsForContext;
