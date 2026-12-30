// apps/web/src/features/bazi/utils/baziConstants.js
// Hằng số & dữ liệu luận giải chuẩn Tử Bình Bát Tự (port 1:1 từ E:\lichphongthuy2\assets\js\bazi.js)

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;

export const ELEMENT_ORDER = ["metal", "wood", "water", "fire", "earth"];

export const REGIONS_LIST = [
  { lon: 106.6, label: "Miền Nam • TP.HCM (106.6°Đ)", note: "+06p 24s" },
  { lon: 105.8, label: "Miền Bắc • Hà Nội (105.8°Đ)", note: "+03p 12s" },
  { lon: 108.2, label: "Miền Trung • Đà Nẵng (108.2°Đ)", note: "+12p 48s" },
  { lon: 105.7, label: "Tây Nam Bộ • Cần Thơ (105.7°Đ)", note: "+02p 48s" },
];

export const SOLAR_MONTH_META = [
  "Đông • Sửu",
  "Xuân • Dần",
  "Xuân • Mão",
  "Xuân • Thìn",
  "Hạ • Tỵ",
  "Hạ • Ngọ",
  "Hạ • Mùi",
  "Thu • Thân",
  "Thu • Dậu",
  "Thu • Tuất",
  "Đông • Hợi",
  "Đông • Tý",
];

export const LUNAR_MONTH_META = [
  "Giêng • Dần",
  "Xuân • Mão",
  "Xuân • Thìn",
  "Hạ • Tỵ",
  "Hạ • Ngọ",
  "Hạ • Mùi",
  "Thu • Thân",
  "Thu • Dậu",
  "Thu • Tuất",
  "Đông • Hợi",
  "Đông • Tý",
  "Chạp • Sửu",
];

export const STEM_META = [
  { name: "Giáp", element: "wood", polarity: 1, vnElem: "Dương Mộc", icon: "wood.svg" },
  { name: "Ất", element: "wood", polarity: 0, vnElem: "Âm Mộc", icon: "wood.svg" },
  { name: "Bính", element: "fire", polarity: 1, vnElem: "Dương Hỏa", icon: "fire.svg" },
  { name: "Đinh", element: "fire", polarity: 0, vnElem: "Âm Hỏa", icon: "fire.svg" },
  { name: "Mậu", element: "earth", polarity: 1, vnElem: "Dương Thổ", icon: "earth.svg" },
  { name: "Kỷ", element: "earth", polarity: 0, vnElem: "Âm Thổ", icon: "earth.svg" },
  { name: "Canh", element: "metal", polarity: 1, vnElem: "Dương Kim", icon: "metal.svg" },
  { name: "Tân", element: "metal", polarity: 0, vnElem: "Âm Kim", icon: "metal.svg" },
  { name: "Nhâm", element: "water", polarity: 1, vnElem: "Dương Thủy", icon: "water.svg" },
  { name: "Quý", element: "water", polarity: 0, vnElem: "Âm Thủy", icon: "water.svg" },
];

export const BRANCH_META = [
  {
    name: "Tý",
    key: "ty",
    range: "23:00 - 01:00",
    element: "water",
    vnElem: "Thủy",
    zodiac: "mouse.svg",
    animal: "Chuột",
    hiddenStems: [9],
  },
  {
    name: "Sửu",
    key: "suu",
    range: "01:00 - 03:00",
    element: "earth",
    vnElem: "Thổ",
    zodiac: "buffalo.svg",
    animal: "Trâu",
    hiddenStems: [5, 9, 7],
  },
  {
    name: "Dần",
    key: "dan",
    range: "03:00 - 05:00",
    element: "wood",
    vnElem: "Mộc",
    zodiac: "tiger.svg",
    animal: "Hổ",
    hiddenStems: [0, 2, 4],
  },
  {
    name: "Mão",
    key: "mao",
    range: "05:00 - 07:00",
    element: "wood",
    vnElem: "Mộc",
    zodiac: "cat.svg",
    animal: "Mèo",
    hiddenStems: [1],
  },
  {
    name: "Thìn",
    key: "thin",
    range: "07:00 - 09:00",
    element: "earth",
    vnElem: "Thổ",
    zodiac: "dragon.svg",
    animal: "Rồng",
    hiddenStems: [4, 1, 9],
  },
  {
    name: "Tỵ",
    key: "ty_snake",
    range: "09:00 - 11:00",
    element: "fire",
    vnElem: "Hỏa",
    zodiac: "snake.svg",
    animal: "Rắn",
    hiddenStems: [2, 4, 6],
  },
  {
    name: "Ngọ",
    key: "ngo",
    range: "11:00 - 13:00",
    element: "fire",
    vnElem: "Hỏa",
    zodiac: "horse.svg",
    animal: "Ngựa",
    hiddenStems: [3, 5],
  },
  {
    name: "Mùi",
    key: "mui",
    range: "13:00 - 15:00",
    element: "earth",
    vnElem: "Thổ",
    zodiac: "goat.svg",
    animal: "Dê",
    hiddenStems: [5, 3, 1],
  },
  {
    name: "Thân",
    key: "than",
    range: "15:00 - 17:00",
    element: "metal",
    vnElem: "Kim",
    zodiac: "monkey.svg",
    animal: "Khỉ",
    hiddenStems: [6, 8, 4],
  },
  {
    name: "Dậu",
    key: "dau",
    range: "17:00 - 19:00",
    element: "metal",
    vnElem: "Kim",
    zodiac: "rooster.svg",
    animal: "Gà",
    hiddenStems: [7],
  },
  {
    name: "Tuất",
    key: "tuat",
    range: "19:00 - 21:00",
    element: "earth",
    vnElem: "Thổ",
    zodiac: "dog.svg",
    animal: "Chó",
    hiddenStems: [4, 7, 3],
  },
  {
    name: "Hợi",
    key: "hoi",
    range: "21:00 - 23:00",
    element: "water",
    vnElem: "Thủy",
    zodiac: "pig.svg",
    animal: "Hợi",
    hiddenStems: [8, 0],
  },
];

export const DAY_MASTER_PROFILES = [
  {
    title: "Giáp Mộc (Dương Mộc)",
    archetype: "Hình tượng: Cây đại thụ vươn thẳng giữa rừng",
    desc: "Người Nhật Chủ Giáp Mộc có tố chất lãnh đạo bẩm sinh, chính trực, nhân hậu và giàu ý chí vươn lên. Hợp đảm nhận vai trò tiên phong và xây dựng nền tảng.",
  },
  {
    title: "Ất Mộc (Âm Mộc)",
    archetype: "Hình tượng: Cỏ hoa, dây leo mềm mại mà dẻo dai",
    desc: "Người Nhật Chủ Ất Mộc khéo léo, linh hoạt, giàu lòng trắc ẩn và có khả năng thích nghi tuyệt vời trước mọi biến động của hoàn cảnh.",
  },
  {
    title: "Bính Hỏa (Dương Hỏa)",
    archetype: "Hình tượng: Ánh mặt trời rực rỡ quang minh",
    desc: "Người Nhật Chủ Bính Hỏa nhiệt huyết, hào sảng, truyền cảm hứng mạnh mẽ và luôn tỏa năng lượng tích cực đến tập thể xung quanh.",
  },
  {
    title: "Đinh Hỏa (Âm Hỏa)",
    archetype: "Hình tượng: Ngọn đèn ấm áp, ánh sao đêm tinh anh",
    desc: "Người Nhật Chủ Đinh Hỏa sâu sắc, tinh tế, trực giác nhạy bén và luôn giữ được ngọn lửa đam mê bền bỉ trong nghiên cứu, sáng tạo.",
  },
  {
    title: "Mậu Thổ (Dương Thổ)",
    archetype: "Hình tượng: Núi lớn, tường thành vững chãi",
    desc: "Người Nhật Chủ Mậu Thổ điềm đạm, trọng chữ tín, bao dung và là điểm tựa vững chắc đáng tin cậy trong công việc lẫn gia đình.",
  },
  {
    title: "Kỷ Thổ (Âm Thổ)",
    archetype: "Hình tượng: Đất phù sa màu mỡ nuôi dưỡng vạn vật",
    desc: "Người Nhật Chủ Kỷ Thổ chu đáo, tỉ mỉ, giàu nội lực và có biệt tài tổ chức, điều phối nguồn lực êm thấm, hiệu quả.",
  },
  {
    title: "Canh Kim (Dương Kim)",
    archetype: "Hình tượng: Thanh kiếm báu, kim loại nguyên khối",
    desc: "Người Nhật Chủ Canh Kim quyết đoán, nghĩa khí, thẳng thắn và có năng lực giải quyết dứt điểm những thử thách gai góc nhất.",
  },
  {
    title: "Tân Kim (Âm Kim)",
    archetype: "Hình tượng: Châu ngọc, vàng trang sức tinh xảo",
    desc: "Người Nhật Chủ Tân Kim tinh tế, trọng danh dự, sắc sảo và có gu thẩm mỹ cao. Bề ngoài ôn nhu nhưng nội tâm cực kỳ kiên định.",
  },
  {
    title: "Nhâm Thủy (Dương Thủy)",
    archetype: "Hình tượng: Đại dương bao la, dòng sông lớn",
    desc: "Người Nhật Chủ Nhâm Thủy thông tuệ, tầm nhìn phóng khoáng, tư duy chiến lược sắc bén và không ngừng vươn ra biển lớn.",
  },
  {
    title: "Quý Thủy (Âm Thủy)",
    archetype: "Hình tượng: Mưa xuân, sương sớm thuần khiết",
    desc: "Người Nhật Chủ Quý Thủy mưu lược, nhẹ nhàng, giàu trí tưởng tượng và thấu hiểu tâm lý người khác một cách tự nhiên.",
  },
];

export const ELEMENT_INFO_MAP = {
  metal: {
    name: "Hành Kim",
    short: "Kim",
    icon: "metal.svg",
    genBy: "earth",
    generates: "water",
    ctrlBy: "fire",
    controls: "wood",
    directions: "Chính Tây, Tây Bắc",
    colors: "Trắng, Bạc, Vàng kim, Xám ánh kim",
    numbers: "Số 6, Số 7 (Lạc Thư) • 4, 9 (Hà Đồ)",
    career: "Tài chính, Công nghệ, Kỹ thuật, Cơ khí, Quản trị hệ thống",
  },
  wood: {
    name: "Hành Mộc",
    short: "Mộc",
    icon: "wood.svg",
    genBy: "water",
    generates: "fire",
    ctrlBy: "metal",
    controls: "earth",
    directions: "Chính Đông, Đông Nam",
    colors: "Xanh lục bảo, Xanh lá cây, Xanh ngọc",
    numbers: "Số 3, Số 4 (Lạc Thư) • 3, 8 (Hà Đồ)",
    career: "Giáo dục, Kiến trúc, Nội thất, Y dược, Sáng tạo nội dung",
  },
  water: {
    name: "Hành Thủy",
    short: "Thủy",
    icon: "water.svg",
    genBy: "metal",
    generates: "wood",
    ctrlBy: "earth",
    controls: "fire",
    directions: "Chính Bắc",
    colors: "Xanh đại dương, Đen, Xanh lam đậm",
    numbers: "Số 0, Số 1 (Lạc Thư) • 1, 6 (Hà Đồ)",
    career: "Thương mại, Logistics, Truyền thông, Phần mềm, Ngoại giao",
  },
  fire: {
    name: "Hành Hỏa",
    short: "Hỏa",
    icon: "fire.svg",
    genBy: "wood",
    generates: "earth",
    ctrlBy: "water",
    controls: "metal",
    directions: "Chính Nam",
    colors: "Đỏ chu sa, Cam ấm, Hồng, Tím",
    numbers: "Số 9 (Lạc Thư) • 2, 7 (Hà Đồ)",
    career: "Marketing, Năng lượng, Nghệ thuật, Ẩm thực, Lãnh đạo",
  },
  earth: {
    name: "Hành Thổ",
    short: "Thổ",
    icon: "earth.svg",
    genBy: "fire",
    generates: "metal",
    ctrlBy: "wood",
    controls: "water",
    directions: "Trung Cung, Đông Bắc, Tây Nam",
    colors: "Vàng đất, Nâu trầm, Cam đất, Be",
    numbers: "Số 2, 5, 8 (Lạc Thư) • 0, 5 (Hà Đồ)",
    career: "Bất động sản, Xây dựng, Quản lý dự án, Nông nghiệp, Tư vấn",
  },
};

export const LIFE_STAGES_12 = [
  "Trường Sinh",
  "Mộc Dục",
  "Quan Đới",
  "Lâm Quan",
  "Đế Vượng",
  "Suy",
  "Bệnh",
  "Tử",
  "Mộ",
  "Tuyệt",
  "Thai",
  "Dưỡng",
];

// Địa chi khởi Trường Sinh cho 10 Thiên Can (Giáp..Quý)
export const CHANGSHENG_START_BRANCH = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];

export const NAP_AM_30 = [
  "Hải Trung Kim",
  "Lư Trung Hỏa",
  "Đại Lâm Mộc",
  "Lộ Bàng Thổ",
  "Kiếm Phong Kim",
  "Sơn Đầu Hỏa",
  "Giản Hạ Thủy",
  "Thành Đầu Thổ",
  "Bạch Lạp Kim",
  "Dương Liễu Mộc",
  "Tuyền Trung Thủy",
  "Ốc Thượng Thổ",
  "Tích Lịch Hỏa",
  "Tùng Bách Mộc",
  "Trường Lưu Thủy",
  "Sa Trung Kim",
  "Sơn Hạ Hỏa",
  "Bình Địa Mộc",
  "Bích Thượng Thổ",
  "Kim Bạch Kim",
  "Phú Đăng Hỏa",
  "Thiên Hà Thủy",
  "Đại Trạch Thổ",
  "Thoa Xuyến Kim",
  "Tang Đố Mộc",
  "Đại Khê Thủy",
  "Sa Trung Thổ",
  "Thiên Thượng Hỏa",
  "Thạch Lựu Mộc",
  "Đại Hải Thủy",
];

export const TEN_GODS_DESC = {
  "Nhật Chủ":
    "Ngôi vị trung tâm đại diện cho chính bản thân người xem (Nhật Nguyên) trong lá số Bát Tự Tử Bình.",
  "Tỷ Kiên":
    "Đại diện cho bạn bè đồng trang lứa, ý chí tự lập, lòng tự trọng và sự kiên định giữ vững lập trường.",
  "Kiếp Tài":
    "Đại diện cho sự quyết liệt, nhạy bén nắm bắt cơ hội, tinh thần cạnh tranh nhưng cần quản lý tài chính chặt chẽ.",
  "Thực Thần":
    "Cát tinh của phúc lộc, tài năng nghệ thuật, tư duy thông tuệ, sống lạc quan và tạo ra giá trị bền vững.",
  "Thương Quan":
    "Đại diện cho sự sáng tạo đột phá, tài hùng biện sắc sảo, dám nghĩ dám làm và phá vỡ lối mòn cũ.",
  "Thiên Tài":
    "Đại diện cho tài lộc mở rộng, nhạy bén đầu tư, kinh doanh thương mại, giao tế rộng rãi và hào phóng.",
  "Chính Tài":
    "Đại diện cho nguồn tài chính vững chắc, sự cần mẫn, thực tế, trọng chữ tín và quản lý tài sản an toàn.",
  "Thất Sát":
    "Đại diện cho quyền uy, bản lĩnh vượt khó, tinh thần kỷ luật thép và khả năng xoay chuyển cục diện lớn.",
  "Chính Quan":
    "Cát tinh của danh tiếng, chức vị, sự chuẩn mực, thượng tôn pháp luật và tinh thần trách nhiệm cao.",
  "Thiên Ấn":
    "Đại diện cho trực giác nhạy bén, tư duy độc lập, chiều sâu tâm linh và năng lực nghiên cứu chuyên biệt.",
  "Chính Ấn":
    "Cát tinh của học vấn, quý nhân phù trợ, lòng nhân từ, sự che chở và uy tín học thuật.",
};

// Bảng tra Thần Sát cổ điển theo Thiên Can Nhật Chủ & Địa Chi Năm/Ngày (Deterministic 100%)
export const THIEN_AT_QUY_NHAN_BY_STEM = {
  0: [1, 7], // Giáp -> Sửu, Mùi
  1: [0, 8], // Ất -> Tý, Thân
  2: [11, 9], // Bính -> Hợi, Dậu
  3: [11, 9], // Đinh -> Hợi, Dậu
  4: [1, 7], // Mậu -> Sửu, Mùi
  5: [0, 8], // Kỷ -> Tý, Thân
  6: [1, 7], // Canh -> Sửu, Mùi
  7: [2, 6], // Tân -> Dần, Ngọ
  8: [3, 5], // Nhâm -> Mão, Tỵ
  9: [3, 5], // Quý -> Mão, Tỵ
};

export const VAN_XUONG_BY_STEM = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];

export const TAM_HOP_SHEN_SHA_BY_BRANCH = {
  // Thân (8), Tý (0), Thìn (4) -> Dịch Mã: Dần (2), Đào Hoa: Dậu (9), Hoa Cái: Thìn (4)
  8: { dichMa: 2, daoHoa: 9, hoaCai: 4 },
  0: { dichMa: 2, daoHoa: 9, hoaCai: 4 },
  4: { dichMa: 2, daoHoa: 9, hoaCai: 4 },
  // Dần (2), Ngọ (6), Tuất (10) -> Dịch Mã: Thân (8), Đào Hoa: Mão (3), Hoa Cái: Tuất (10)
  2: { dichMa: 8, daoHoa: 3, hoaCai: 10 },
  6: { dichMa: 8, daoHoa: 3, hoaCai: 10 },
  10: { dichMa: 8, daoHoa: 3, hoaCai: 10 },
  // Tỵ (5), Dậu (9), Sửu (1) -> Dịch Mã: Hợi (11), Đào Hoa: Ngọ (6), Hoa Cái: Sửu (1)
  5: { dichMa: 11, daoHoa: 6, hoaCai: 1 },
  9: { dichMa: 11, daoHoa: 6, hoaCai: 1 },
  1: { dichMa: 11, daoHoa: 6, hoaCai: 1 },
  // Hợi (11), Mão (3), Mùi (7) -> Dịch Mã: Tỵ (5), Đào Hoa: Tý (0), Hoa Cái: Mùi (7)
  11: { dichMa: 5, daoHoa: 0, hoaCai: 7 },
  3: { dichMa: 5, daoHoa: 0, hoaCai: 7 },
  7: { dichMa: 5, daoHoa: 0, hoaCai: 7 },
};

export function buildRemediesList(yongObj, xiObj, jiObj) {
  return [
    {
      label: "Phương vị & Hướng đại lợi",
      tag: `Theo ${yongObj.short} & ${xiObj.short}`,
      icon: "/assets/icons/weather/region-compass.svg",
      val: `${yongObj.directions} • ${xiObj.directions}`,
      sub: "Ưu tiên chọn hướng bàn làm việc, hướng nhà hoặc xuất hành theo phương vị Dụng Thần.",
      modalCat: "Ứng Dụng Phương Vị Cải Vận",
      modalPills: [
        `Dụng Thần: ${yongObj.directions}`,
        `Hỷ Thần: ${xiObj.directions}`,
        `Tiết chế: ${jiObj.directions}`,
      ],
      modalDesc: `Hướng ${yongObj.directions} thuộc năng lượng ${yongObj.name} (Dụng Thần chủ đạo), kết hợp hướng ${xiObj.directions} của ${xiObj.name} (Hỷ Thần) giúp dẫn khí cát lành và nâng cao sự tập trung.`,
      modalAdvice: `Bố trí lưng ghế vững chắc và xoay mặt bàn làm việc, hướng ngồi họp hoặc hướng xuất hành mở đầu công việc về ${yongObj.directions}. Hạn chế ngồi quay lâu về hướng ${jiObj.directions} (${jiObj.name} – Kỵ Thần).`,
    },
    {
      label: "Màu sắc & Trang phục bổ khuyết",
      tag: "Năng lượng Dụng Thần",
      icon: "/assets/icons/theme.svg",
      val: yongObj.colors,
      sub: `Có thể kết hợp thêm gam màu ${xiObj.colors.toLowerCase()} của Hỷ Thần trong không gian sống.`,
      modalCat: "Ứng Dụng Màu Sắc Bản Mệnh",
      modalPills: [
        `Màu chủ đạo: ${yongObj.name}`,
        `Màu phụ trợ: ${xiObj.name}`,
        `Hạn chế: ${jiObj.name}`,
      ],
      modalDesc: `Nhóm màu ${yongObj.colors} mang tần số ${yongObj.name} giúp cân bằng trực tiếp phần khí đang thiếu hụt trong mệnh cục, phối cùng ${xiObj.colors.toLowerCase()} tạo cảm giác hài hòa và tăng sức hút cá nhân.`,
      modalAdvice: `Ưu tiên gam màu này cho trang phục những dịp quan trọng (ký kết, phỏng vấn), phụ kiện cá nhân, hình nền thiết bị và vật dụng trên bàn làm việc. Nên tiết chế gam màu ${jiObj.colors.toLowerCase()} làm màu chủ đạo diện tích lớn.`,
    },
    {
      label: "Con số Ngũ Hành may mắn",
      tag: "Tần số tương hợp",
      icon: "/assets/icons/sparkle.svg",
      val: `${yongObj.numbers}`,
      sub: `Bổ trợ thêm ${xiObj.numbers} khi chọn số tầng, số phòng hoặc các mốc khởi sự quan trọng.`,
      modalCat: "Ứng Dụng Con Số Ngũ Hành",
      modalPills: [yongObj.numbers, xiObj.numbers, `Bổ trợ ${yongObj.short} – ${xiObj.short}`],
      modalDesc: `Theo quy luật Hậu Thiên Lạc Thư (và đối chiếu Hà Đồ), ${yongObj.numbers} tương ứng với ${yongObj.name} và ${xiObj.numbers} tương ứng với ${xiObj.name} — hai nhóm số tạo cộng hưởng tích cực với Dụng – Hỷ Thần của lá số.`,
      modalAdvice: `Có thể tham khảo ưu tiên các con số này khi chọn số tầng căn hộ, số phòng làm việc, biển số hoặc chia nhóm mục tiêu nhỏ trong kế hoạch công việc hàng tháng.`,
    },
    {
      label: "Lĩnh vực & Thói quen vượng khí",
      tag: "Ứng dụng đời sống",
      icon: "/assets/icons/fengshui/tai-than.svg",
      val: yongObj.career,
      sub: `Chủ động kết nối với đối tác hoặc quý nhân có bản mệnh vượng ${yongObj.name} và ${xiObj.name}.`,
      modalCat: "Định Hướng Lĩnh Vực & Thói Quen",
      modalPills: [`Ngành vượng ${yongObj.short}`, `Trợ lực ${xiObj.short}`, "Ứng dụng thực tế"],
      modalDesc: `Các lĩnh vực thuộc tính ${yongObj.name} như ${yongObj.career} cùng nhóm ngành hỗ trợ của ${xiObj.name} (${xiObj.career}) giúp bạn dễ phát huy đúng thế mạnh và gặp nhiều quý nhân hơn.`,
      modalAdvice: `Ngay cả khi đang làm lĩnh vực khác, bạn vẫn có thể lồng ghép yếu tố ${yongObj.name} vào vai trò công việc, môi trường làm việc hoặc hợp tác với cộng sự vượng ${yongObj.name} – ${xiObj.name} để tạo đội ngũ cân bằng.`,
    },
  ];
}
