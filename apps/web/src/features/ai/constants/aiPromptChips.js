export const AI_FEATURE_LABELS = {
  sim: "Phong Thủy SIM 4 Tầng",
  kymon: "Kỳ Môn Độn Giáp",
  phitinh: "Huyền Không Phi Tinh",
  bazi: "Bát Tự & Thời Vận",
};

export const AI_SUBTOPIC_LABELS = {
  tuvi: "Tử Vi Đẩu Số Nam Phái",
  xemtuoi: "Xem Tuổi Hợp – Xung",
  battrach: "Phong Thủy Bát Trạch",
  saohan: "Cửu Diệu Sao Hạn",
  xongdat: "Tuổi Xông Đất Đầu Năm",
  dungsu: "Trạch Nhật Dụng Sự",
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
  tuvi: [
    {
      id: "tuvi_menh_than",
      label: "Luận Cung Mệnh – Thân & Cục thế",
      prompt:
        "Phân tích trọng tâm Cung Mệnh, Cung Thân, chính tinh thủ mệnh và tương quan Cục – Mệnh trên lá số Tử Vi đang xem.",
    },
    {
      id: "tuvi_tuhoa",
      label: "Cách cục & Tứ Hóa nổi bật",
      prompt:
        "Giải thích ý nghĩa thực tế của các bộ Tứ Hóa (Khoa, Quyền, Lộc, Kỵ) và cách cục chính tinh trong Tam Phương Tứ Chính của lá số này.",
    },
    {
      id: "tuvi_van_han",
      label: "Đại Vận & Tiểu Vận năm nay",
      prompt:
        "Luận giải nhịp vận trình của Đại Vận và Tiểu Vận trong năm đang xem, đâu là cơ hội cần nắm và điểm cần tiết chế?",
    },
    {
      id: "tuvi_career_balance",
      label: "Định hướng sự nghiệp & cân bằng thực tế",
      prompt:
        "Dựa trên cấu trúc lá số này, hãy gợi ý hướng phát huy thế mạnh công việc, quản trị tài chính và giữ cân bằng đời sống thực tế.",
    },
  ],
  xemtuoi: [
    {
      id: "xt_four_pillars",
      label: "Phân tích điểm Hợp – Xung 4 trụ cột",
      prompt:
        "Phân tích chi tiết điểm mạnh và điểm xung theo Thiên Can, Địa Chi, Ngũ Hành Nạp Âm và Cung Phi Bát Trạch từ kết quả đang xem.",
    },
    {
      id: "xt_challenges",
      label: "Thách thức dễ gặp & cách dung hòa",
      prompt:
        "Nếu có tiêu chí bị xung hoặc điểm trung bình, hãy gợi ý cách dung hòa thực tế trong giao tiếp, phân công vai trò và sinh hoạt chung.",
    },
    {
      id: "xt_strategy",
      label: "Lời khuyên đúng mục đích đang xem",
      prompt:
        "Dựa trên chế độ đang chọn (Vợ Chồng, Làm Ăn hoặc Sinh Con), hãy tóm tắt khuyến nghị thực dụng và khả thi nhất cho chúng tôi.",
    },
    {
      id: "xt_balance",
      label: "Yếu tố trung gian cân bằng Ngũ Hành",
      prompt:
        "Gợi ý các yếu tố trung gian về không gian sống, thời điểm triển khai hoặc màu sắc hài hòa giúp hai bản mệnh hỗ trợ nhau tốt hơn.",
    },
  ],
  battrach: [
    {
      id: "bt_direction",
      label: "Đánh giá hướng nhà theo Cung Phi",
      prompt:
        "Phân tích chi tiết độ số 24 Sơn, Mệnh Quái Đông/Tây Tứ Trạch và sao Du Niên tại hướng nhà, tọa nhà đang hiển thị trên la bàn.",
    },
    {
      id: "bt_rooms",
      label: "Bố trí Bếp, Bàn thờ & Giường ngủ",
      prompt:
        "Hướng dẫn cách bố trí Cổng chính, Bếp nấu, Bàn thờ và Giường ngủ theo đúng nguyên tắc tọa hung hướng cát của Mệnh Quái này.",
    },
    {
      id: "bt_remedy",
      label: "Cách hóa giải thực tế nếu gặp cung hung",
      prompt:
        "Nếu hướng nhà hoặc vị trí sinh hoạt chạm cung hung (Tuyệt Mệnh, Ngũ Quỷ, Lục Sát, Họa Hại), hãy gợi ý giải pháp điều chỉnh kiến trúc, ánh sáng và thông gió thực dụng.",
    },
    {
      id: "bt_workspace",
      label: "Chọn hướng bàn làm việc hợp Mệnh Quái",
      prompt:
        "Với Mệnh Quái hiện tại, tôi nên xoay hướng bàn làm việc và bài trí góc học tập/làm việc như thế nào để tập trung và bền sức?",
    },
  ],
  saohan: [
    {
      id: "sh_stars",
      label: "Phân tích Sao chiếu mệnh & Niên hạn",
      prompt:
        "Tóm tắt các thành viên có Sao chiếu mệnh Cửu Diệu và Niên Hạn 8 năm đáng chú ý nhất trong bảng Sao Hạn gia đình năm đang xem.",
    },
    {
      id: "sh_five_cycles",
      label: "Đánh giá Tam Tai, Kim Lâu, Hoang Ốc, Thái Tuế",
      prompt:
        "Phân tích rõ ai đang phạm Tam Tai, Kim Lâu, Hoang Ốc hay Thái Tuế trong năm nay và mức độ ảnh hưởng thực tế của từng hạn.",
    },
    {
      id: "sh_big_plans",
      label: "Năm nay có nên làm việc lớn không?",
      prompt:
        "Dựa trên bảng Sao Hạn và 5 Đại Hạn của cả nhà, năm nay có thuận lợi để làm nhà, cưới hỏi hay đầu tư lớn không? Nếu cần thì mượn tuổi/sắp xếp ra sao?",
    },
    {
      id: "sh_practical",
      label: "Cách ứng xử & hóa giải nhẹ nhàng, thực tế",
      prompt:
        "Gợi ý kế hoạch phòng tránh thực tế về sức khỏe, đi lại, tài chính và tinh thần cho các thành viên gặp hạn nặng mà không mê tín cực đoan.",
    },
  ],
  xongdat: [
    {
      id: "xd_top_pick",
      label: "So sánh Top tuổi xông đất đẹp nhất",
      prompt:
        "Phân tích lý do các tuổi đứng đầu bảng xếp hạng xông đất hợp với Gia chủ và Năm mới, đồng thời so sánh ưu điểm của Top 3.",
    },
    {
      id: "xd_real_criteria",
      label: "Tiêu chí chọn người thực tế trong nhóm tuổi hợp",
      prompt:
        "Ngoài điểm tuổi hợp trên bảng, gia đình nên ưu tiên phẩm chất và hoàn cảnh thực tế nào khi mời người thân hoặc bạn bè xông đất?",
    },
    {
      id: "xd_hours",
      label: "Giờ Hoàng Đạo & nghi thức xông nhà Mùng 1",
      prompt:
        "Gợi ý khung giờ Hoàng Đạo đẹp buổi sáng Mùng 1 Tết và trình tự xông đất gọn gàng, ấm cúng, giữ trọn không khí vui vẻ đầu xuân.",
    },
    {
      id: "xd_direction",
      label: "Hướng xuất hành Hỷ Thần & Tài Thần",
      prompt:
        "Hướng dẫn cách kết hợp giờ đẹp và hướng xuất hành đón Hỷ Thần / Tài Thần Mùng 1 Tết cho thuận tiện lịch chúc Tết gia đình.",
    },
  ],
  dungsu: [
    {
      id: "ds_top_days",
      label: "Phân tích Top ngày Đại Cát phù hợp nhất",
      prompt:
        "So sánh các ngày điểm cao nhất trong danh sách đang xem (về Trực, Hoàng Đạo, Nạp Âm và hợp tuổi) để giúp tôi chọn 1–2 ngày tối ưu nhất.",
    },
    {
      id: "ds_host_check",
      label: "Lưu ý Trực, Nhị Thập Bát Tú & kỵ tuổi",
      prompt:
        "Giải thích rõ ý nghĩa Kiến Trừ 12 Trực, Hoàng Đạo và mức độ hợp/kỵ tuổi gia chủ của những ngày tốt nổi bật cho mục đích đang chọn.",
    },
    {
      id: "ds_hours",
      label: "Chọn khung giờ Hoàng Đạo thực tế",
      prompt:
        "Trong các ngày tốt vừa lọc, nên chọn khung giờ Hoàng Đạo nào vừa hợp lịch pháp vừa thuận tiện cho công việc/nghi lễ thực tế?",
    },
    {
      id: "ds_fallback",
      label: "Cách xử lý điềm tĩnh khi kẹt lịch / xem Trùng Tang",
      prompt:
        "Nếu lịch thực tế khó khớp ngày Đại Cát hoặc đang tra cứu Trùng Tang hiếu sự, hãy tư vấn cách ứng xử điềm tĩnh, nhân văn và thực tế nhất.",
    },
  ],
};

export function getAiDomainLabel(feature = "sim", subTopic = "") {
  const cleanSub = typeof subTopic === "string" ? subTopic.trim().toLowerCase() : "";
  if (cleanSub && AI_SUBTOPIC_LABELS[cleanSub]) {
    return AI_SUBTOPIC_LABELS[cleanSub];
  }
  return AI_FEATURE_LABELS[feature] || "Trợ lý Phong Thủy";
}

export function getPromptChipsForContext(feature = "sim", mode = "", subTopic = "") {
  const cleanSub = typeof subTopic === "string" ? subTopic.trim().toLowerCase() : "";
  if (cleanSub && PROMPT_CHIPS[cleanSub]) {
    return PROMPT_CHIPS[cleanSub];
  }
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
