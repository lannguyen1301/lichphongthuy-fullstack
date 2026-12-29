import {
  resolveBlocDayStatus,
  resolveCellHolidayDisplay,
} from "@/features/home/data/holidaysCatalog.js";
import {
  HOUR_BRANCH_RELATIONS,
  HOUR_STARS_12,
  buildDailyFengShuiDetail,
  pad2,
} from "@/features/home/utils/homeCalendarUtils.js";
import { LunarEngine, normalizeAgeHarmony } from "@/services/enginesClient.js";

const THIEN_CAN_LIST = [
  "Giáp",
  "Ất",
  "Bính",
  "Đinh",
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
];

const VI_WEEKDAYS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

const STEM_TO_ELEMENT = [
  "wood",
  "wood",
  "fire",
  "fire",
  "earth",
  "earth",
  "metal",
  "metal",
  "water",
  "water",
];

const ELEMENT_VN_NAME = Object.freeze({
  fire: "Hỏa",
  earth: "Thổ",
  metal: "Kim",
  water: "Thủy",
  wood: "Mộc",
});

const ELEMENT_HARMONY_MAP = Object.freeze({
  metal: {
    good: "Thủy, Kim",
    bad: "Mộc",
    note: "Kim sinh Thủy và tương hợp mệnh Kim; người mệnh Mộc (Kim khắc Mộc) nên cẩn trọng việc lớn.",
  },
  wood: {
    good: "Hỏa, Mộc",
    bad: "Thổ",
    note: "Mộc sinh Hỏa và tương hợp mệnh Mộc; người mệnh Thổ (Mộc khắc Thổ) nên lưu ý khi cầu tài.",
  },
  water: {
    good: "Mộc, Thủy",
    bad: "Hỏa",
    note: "Thủy sinh Mộc và tương hợp mệnh Thủy; người mệnh Hỏa (Thủy khắc Hỏa) nên tránh nóng vội.",
  },
  fire: {
    good: "Thổ, Hỏa",
    bad: "Kim",
    note: "Hỏa sinh Thổ và tương hợp mệnh Hỏa; người mệnh Kim (Hỏa khắc Kim) cần thận trọng giao dịch.",
  },
  earth: {
    good: "Kim, Thổ",
    bad: "Thủy",
    note: "Thổ sinh Kim và tương hợp mệnh Thổ; người mệnh Thủy (Thổ khắc Thủy) nên ưu tiên sự ổn định.",
  },
});

const HY_THAN_BY_STEM = [
  "Đông Bắc",
  "Tây Bắc",
  "Tây Nam",
  "Chính Nam",
  "Đông Nam",
  "Đông Bắc",
  "Tây Bắc",
  "Tây Nam",
  "Chính Nam",
  "Đông Nam",
];

const TAI_THAN_BY_STEM = [
  "Đông Nam",
  "Đông Nam",
  "Chính Đông",
  "Chính Đông",
  "Chính Bắc",
  "Chính Nam",
  "Tây Nam",
  "Tây Nam",
  "Chính Tây",
  "Tây Bắc",
];

const HAC_THAN_DIRECTIONS = [
  "Đông Bắc",
  "Chính Đông",
  "Đông Nam",
  "Chính Nam",
  "Tây Nam",
  "Chính Tây",
  "Tây Bắc",
  "Chính Bắc",
];

export const DIRECTION_DEITIES = Object.freeze({
  hy: {
    key: "hy-than",
    name: "Hỷ Thần",
    status: "Cát Thần (Tốt)",
    icon: "/assets/icons/fengshui/hy-than.svg",
    sub: "Hướng niềm vui, cưới hỏi",
    desc: "Hỷ Thần là vị thần chủ quản niềm vui, cát khánh, nhân duyên và hỷ sự trong thuật chọn ngày giờ cổ học.",
    advice:
      "Khi xuất hành theo hướng Hỷ Thần sẽ rất thuận lợi cho việc cưới hỏi, cầu duyên, gặp gỡ đối tác, dự tiệc mừng hoặc đón nhận tin vui.",
  },
  tai: {
    key: "tai-than",
    name: "Tài Thần",
    status: "Cát Thần (Tốt)",
    icon: "/assets/icons/fengshui/tai-than.svg",
    sub: "Hướng cầu tài, khai trương",
    desc: "Tài Thần là vị thần chủ quản tiền bạc, lộc phát, thương mại và sự thịnh vượng tài chính.",
    advice:
      "Xuất hành theo hướng Tài Thần đại lợi cho việc mở hàng, khai trương, ký kết hợp đồng thương mại, giao dịch bất động sản và cầu tài lộc.",
  },
  hac: {
    key: "hac-than",
    name: "Hạc Thần",
    status: "Hung Thần (Cần tránh)",
    icon: "/assets/icons/fengshui/hac-than.svg",
    sub: "Hướng xấu cần tránh",
    desc: "Hạc Thần là phương vị hung sát tinh dịch chuyển theo chu kỳ Lục Thập Hoa Giáp trên bầu trời.",
    advice:
      "Trong ngày này, nếu xuất hành đi xa hoặc khởi sự việc đại sự thì nên tránh đi thẳng về hướng Hạc Thần, ưu tiên chọn hướng Tài Thần hoặc Hỷ Thần.",
  },
});

export const LUC_DIEU_6 = Object.freeze([
  {
    name: "Đại An",
    slug: "dai-an",
    icon: "/assets/icons/fengshui/lucdieu-daian.svg",
    isGood: true,
    desc: "Mọi việc đều tốt lành, cầu tài đi hướng Tây Nam, nhà cửa yên ổn.",
    advice:
      "Rất hợp để khởi sự việc quan trọng, ký kết hợp đồng, xuất hành hoặc cầu bình an cho gia đạo.",
  },
  {
    name: "Lưu Niên",
    slug: "luu-nien",
    icon: "/assets/icons/fengshui/lucdieu-luunien.svg",
    isGood: false,
    desc: "Mưu sự dễ chậm trễ, cầu lộc chưa thông, cần đề phòng khẩu thiệt.",
    advice:
      "Nên ưu tiên xử lý các công việc tồn đọng, rà soát kỹ hồ sơ pháp lý và tránh vội vàng quyết định lớn.",
  },
  {
    name: "Tốc Hỷ",
    slug: "toc-hy",
    icon: "/assets/icons/fengshui/lucdieu-tochy.svg",
    isGood: true,
    desc: "Tin vui đến nhanh, mưu sự đại cát, thuận lợi cho việc gặp gỡ, ký kết.",
    advice:
      "Thời điểm vàng để thương thảo, ra mắt sản phẩm, gửi lời mời hợp tác hoặc kết nối quý nhân.",
  },
  {
    name: "Xích Khẩu",
    slug: "xich-khau",
    icon: "/assets/icons/fengshui/lucdieu-xichkhau.svg",
    isGood: false,
    desc: "Dễ xảy ra bất hòa, tranh cãi; nên cẩn trọng lời ăn tiếng nói và hợp đồng.",
    advice:
      "Giữ thái độ hòa nhã trong giao tiếp, hạn chế tranh luận gay gắt hoặc ký kết các cam kết nhạy cảm.",
  },
  {
    name: "Tiểu Cát",
    slug: "tieu-cat",
    icon: "/assets/icons/fengshui/lucdieu-tieucat.svg",
    isGood: true,
    desc: "Cát lành, hòa hợp, mưu sự suôn sẻ và dễ gặp quý nhân phù trợ.",
    advice:
      "Thuận lợi cho giao dịch tài chính, mở hàng, cầu tài lộc và vun đắp các mối quan hệ đối tác.",
  },
  {
    name: "Không Vong",
    slug: "khong-vong",
    icon: "/assets/icons/fengshui/lucdieu-khongvong.svg",
    isGood: false,
    desc: "Cầu tài không lợi, mưu sự dễ trắc trở, không nên tiến hành việc đại sự.",
    advice:
      "Thích hợp để nghỉ ngơi, học tập, lập kế hoạch nội bộ hoặc làm việc thiện nguyện hơn là đầu tư mạo hiểm.",
  },
]);

export const HOUR_LABELS_12 = Object.freeze([
  {
    chi: "Tý",
    key: "ty",
    midHour: 0,
    short: "23–1",
    range: "23:00 – 01:00",
    icon: "mouse.svg",
    animalName: "Linh vật Chuột (Tý)",
    bagua: "Khảm • Chính Bắc",
    baguaDesc: "Quẻ Khảm tượng trưng cho Nước & Trí tuệ sâu sắc, phương vị Chính Bắc.",
    baguaAdvice:
      "Giờ Tý âm khí đạt cực điểm rồi bắt đầu sinh dương khí, hợp tĩnh dưỡng và suy ngẫm chiến lược.",
  },
  {
    chi: "Sửu",
    key: "suu",
    midHour: 2,
    short: "1–3",
    range: "01:00 – 03:00",
    icon: "buffalo.svg",
    animalName: "Linh vật Trâu (Sửu)",
    bagua: "Cấn • Đông Bắc",
    baguaDesc: "Quẻ Cấn tượng trưng cho Núi vững chãi & Sự tĩnh tâm, phương vị Đông Bắc.",
    baguaAdvice:
      "Năng lượng trầm ổn, bền bỉ như đất đá; hợp cho sự chuẩn bị kỹ lưỡng trước bình minh.",
  },
  {
    chi: "Dần",
    key: "dan",
    midHour: 4,
    short: "3–5",
    range: "03:00 – 05:00",
    icon: "tiger.svg",
    animalName: "Linh vật Hổ (Dần)",
    bagua: "Cấn • Đông Bắc",
    baguaDesc: "Quẻ Cấn tượng trưng cho Núi cao & Ý chí khởi đầu mạnh mẽ, phương vị Đông Bắc.",
    baguaAdvice:
      "Dương khí chớm nở, thích hợp thức dậy sớm rèn luyện sức khỏe, lên mục tiêu ngày mới.",
  },
  {
    chi: "Mão",
    key: "mao",
    midHour: 6,
    short: "5–7",
    range: "05:00 – 07:00",
    icon: "cat.svg",
    animalName: "Linh vật Mèo (Mão)",
    bagua: "Chấn • Chính Đông",
    baguaDesc: "Quẻ Chấn tượng trưng cho Sấm động & Sinh khí bừng tỉnh, phương vị Chính Đông.",
    baguaAdvice:
      "Mặt trời mọc ở hướng Đông, rất tốt để xuất hành buổi sớm, khai mở công việc đầu ngày.",
  },
  {
    chi: "Thìn",
    key: "thin",
    midHour: 8,
    short: "7–9",
    range: "07:00 – 09:00",
    icon: "dragon.svg",
    animalName: "Linh vật Rồng (Thìn)",
    bagua: "Tốn • Đông Nam",
    baguaDesc: "Quẻ Tốn tượng trưng cho Gió thuận & Giao thương hanh thông, phương vị Đông Nam.",
    baguaAdvice:
      "Khung giờ vượng khí nhất buổi sáng để khai trương, họp bàn, ký kết và đón tài lộc.",
  },
  {
    chi: "Tỵ",
    key: "ty_snake",
    midHour: 10,
    short: "9–11",
    range: "09:00 – 11:00",
    icon: "snake.svg",
    animalName: "Linh vật Rắn (Tỵ)",
    bagua: "Tốn • Đông Nam",
    baguaDesc: "Quẻ Tốn tượng trưng cho Sự uyển chuyển & Tài lộc lan tỏa, phương vị Đông Nam.",
    baguaAdvice:
      "Trí tuệ minh mẫn, giao tiếp sắc sảo; rất hợp đàm phán, thuyết trình và chốt giao dịch.",
  },
  {
    chi: "Ngọ",
    key: "ngo",
    midHour: 12,
    short: "11–13",
    range: "11:00 – 13:00",
    icon: "horse.svg",
    animalName: "Linh vật Ngựa (Ngọ)",
    bagua: "Ly • Chính Nam",
    baguaDesc: "Quẻ Ly tượng trưng cho Lửa sáng, Danh vọng & Nhiệt huyết, phương vị Chính Nam.",
    baguaAdvice:
      "Dương khí cực thịnh giữa trưa, hợp kết nối thân tình, nạp lại năng lượng và giữ tâm bình hòa.",
  },
  {
    chi: "Mùi",
    key: "mui",
    midHour: 14,
    short: "13–15",
    range: "13:00 – 15:00",
    icon: "goat.svg",
    animalName: "Linh vật Dê (Mùi)",
    bagua: "Khôn • Tây Nam",
    baguaDesc: "Quẻ Khôn tượng trưng cho Đất mẹ bao dung & Sự nuôi dưỡng, phương vị Tây Nam.",
    baguaAdvice:
      "Khung giờ ổn định đầu giờ chiều để triển khai công việc nhóm, chăm sóc khách hàng và đối tác.",
  },
  {
    chi: "Thân",
    key: "than",
    midHour: 16,
    short: "15–17",
    range: "15:00 – 17:00",
    icon: "monkey.svg",
    animalName: "Linh vật Khỉ (Thân)",
    bagua: "Khôn • Tây Nam",
    baguaDesc: "Quẻ Khôn kết hợp linh vật Khỉ nhạy bén, thuận lợi cho ứng biến, phương vị Tây Nam.",
    baguaAdvice:
      "Hiệu suất làm việc và xử lý số liệu cao, hợp hoàn tất các tác vụ quan trọng trong ngày.",
  },
  {
    chi: "Dậu",
    key: "dau",
    midHour: 18,
    short: "17–19",
    range: "17:00 – 19:00",
    icon: "rooster.svg",
    animalName: "Linh vật Gà (Dậu)",
    bagua: "Đoài • Chính Tây",
    baguaDesc: "Quẻ Đoài tượng trưng cho Đầm nước, Niềm vui & Giao tiếp, phương vị Chính Tây.",
    baguaAdvice:
      "Thuận lợi cho việc tổng kết cuối ngày, gặp gỡ thân mật, tiệc mừng và gắn kết gia đình.",
  },
  {
    chi: "Tuất",
    key: "tuat",
    midHour: 20,
    short: "19–21",
    range: "19:00 – 21:00",
    icon: "dog.svg",
    animalName: "Linh vật Chó (Tuất)",
    bagua: "Càn • Tây Bắc",
    baguaDesc: "Quẻ Càn tượng trưng cho Trời lớn, Uy quyền & Sự trung tín, phương vị Tây Bắc.",
    baguaAdvice:
      "Thích hợp học tập, đọc sách, hoạch định tầm nhìn dài hạn và sum họp bên người thân.",
  },
  {
    chi: "Hợi",
    key: "hoi",
    midHour: 22,
    short: "21–23",
    range: "21:00 – 23:00",
    icon: "pig.svg",
    animalName: "Linh vật Hợi (Lợn)",
    bagua: "Càn • Tây Bắc",
    baguaDesc: "Quẻ Càn tượng trưng cho Sự viên mãn, sung túc & Nghỉ ngơi, phương vị Tây Bắc.",
    baguaAdvice:
      "Thời điểm thư giãn tâm trí, buông bỏ lo âu để chuẩn bị cho giấc ngủ sâu tái tạo sinh lực.",
  },
]);

const NAP_AM_30_INFO = Object.freeze([
  { name: "Hải Trung Kim", meaning: "Vàng dưới biển — Nội lực tiềm ẩn, sâu sắc và bền bỉ." },
  { name: "Lư Trung Hỏa", meaning: "Lửa trong lò — Nhiệt huyết được tôi luyện, ấm áp và kiên định." },
  { name: "Đại Lâm Mộc", meaning: "Gỗ rừng già — Vững chãi, che chở và giàu sức sống." },
  { name: "Lộ Bàng Thổ", meaning: "Đất ven đường — Bằng phẳng, gắn kết và thực tế." },
  { name: "Kiếm Phong Kim", meaning: "Vàng mũi kiếm — Sắc bén, quyết đoán và mạnh mẽ." },
  { name: "Sơn Đầu Hỏa", meaning: "Lửa đầu núi — Rực rỡ, lan tỏa và giàu cảm hứng." },
  { name: "Giản Hạ Thủy", meaning: "Nước dưới khe — Dòng chảy ngầm tĩnh lặng, tinh tế và linh hoạt." },
  { name: "Thành Đầu Thổ", meaning: "Đất tường thành — Bảo vệ vững chắc, kỷ luật và đáng tin cậy." },
  { name: "Bạch Lạp Kim", meaning: "Vàng chân đèn — Tinh khiết, đang trong quá trình rèn giũa thành tài." },
  { name: "Dương Liễu Mộc", meaning: "Gỗ cây dương liễu — Mềm mại, uyển chuyển và khéo léo ứng biến." },
  { name: "Tuyền Trung Thủy", meaning: "Nước trong suối — Nguồn nước mát lành, trí tuệ và dồi dào." },
  { name: "Ốc Thượng Thổ", meaning: "Đất ngói lợp nhà — Che chở, ổn định và giữ gìn gia đạo." },
  { name: "Tích Lịch Hỏa", meaning: "Lửa sấm sét — Nguồn năng lượng bùng nổ, quyết liệt và đột phá." },
  { name: "Tùng Bách Mộc", meaning: "Gỗ tùng bách — Bất khuất trước gió sương, trường thọ và chính trực." },
  { name: "Trường Lưu Thủy", meaning: "Nước chảy dài — Kiên trì, vươn xa và không ngừng vận động." },
  { name: "Sa Trung Kim", meaning: "Vàng trong cát — Quý giá, cần sự đãi lọc để tỏa sáng." },
  { name: "Sơn Hạ Hỏa", meaning: "Lửa chân núi — Ấm áp, gần gũi và nuôi dưỡng thực chất." },
  { name: "Bình Địa Mộc", meaning: "Cây đất bằng — Ôn hòa, phát triển thuận lợi và dễ gần." },
  { name: "Bích Thượng Thổ", meaning: "Đất vách tường — Điểm tựa an toàn, tỉ mỉ và chu đáo." },
  { name: "Kim Bạch Kim", meaning: "Vàng pha bạc — Sang trọng, tinh tế và sắc sảo." },
  { name: "Phú Đăng Hỏa", meaning: "Lửa đèn lớn — Soi sáng trí tuệ, ấm cúng và dẫn đường." },
  { name: "Thiên Hà Thủy", meaning: "Nước mưa trên trời — Thanh khiết, rộng lớn và nuôi dưỡng vạn vật." },
  { name: "Đại Trạch Thổ", meaning: "Đất đầm lớn — Phì nhiêu, bao dung và giàu tiềm năng." },
  { name: "Thoa Xuyến Kim", meaning: "Vàng trang sức — Quý phái, thẩm mỹ cao và được trân trọng." },
  { name: "Tang Đố Mộc", meaning: "Gỗ cây dâu — Hữu ích, bền bỉ và mang lại giá trị thiết thực." },
  { name: "Đại Khê Thủy", meaning: "Nước khe lớn — Mạnh mẽ, khoáng đạt và giàu năng lượng." },
  { name: "Sa Trung Thổ", meaning: "Đất pha cát — Linh hoạt, dễ thích nghi với mọi hoàn cảnh." },
  { name: "Thiên Thượng Hỏa", meaning: "Lửa trên trời (Mặt trời) — Quang minh, chính đại và tràn đầy sinh lực." },
  { name: "Thạch Lựu Mộc", meaning: "Gỗ cây thạch lựu — Dẻo dai, kiên cường và kết trái ngọt lành." },
  { name: "Đại Hải Thủy", meaning: "Nước biển lớn — Bao la, hùng vĩ và dung nạp trăm sông." },
]);

const TERMS_24 = Object.freeze([
  {
    slug: "lap-xuan",
    name: "Lập Xuân",
    icon: "term-spring.svg",
    animGroup: "sprout",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Khởi đầu mùa xuân — Dương khí bừng dậy, cây cối đâm chồi nảy lộc, vạn vật sinh sôi.",
    advice: "Đại cát cho việc lập kế hoạch năm mới, xuất hành đầu xuân, trồng cây và mở rộng giao kết.",
    m1: 2,
    d1: 4,
    m2: 2,
    d2: 18,
  },
  {
    slug: "vu-thuy",
    name: "Vũ Thủy",
    icon: "term-rain.svg",
    animGroup: "rain",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Mưa xuân — Hơi ẩm tăng dần, những cơn mưa phùn ấm áp tưới tắm cho mùa màng tươi tốt.",
    advice: "Thuận lợi cho việc gieo trồng, học tập, bồi đắp tri thức và chăm sóc sức khỏe gan mật.",
    m1: 2,
    d1: 19,
    m2: 3,
    d2: 4,
  },
  {
    slug: "kinh-trap",
    name: "Kinh Trập",
    icon: "term-thunder.svg",
    animGroup: "thunder",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Sấm xuân thức tỉnh — Tiếng sấm đầu mùa vang lên đánh thức vạn vật sau kỳ ngủ đông.",
    advice: "Thời điểm rất tốt để bứt phá, triển khai dự án mới và hành động quyết đoán.",
    m1: 3,
    d1: 5,
    m2: 3,
    d2: 20,
  },
  {
    slug: "xuan-phan",
    name: "Xuân Phân",
    icon: "term-spring-equinox.svg",
    animGroup: "snow",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Giữa xuân cân bằng — Ngày và đêm dài bằng nhau, âm dương điều hòa, tiết trời ôn ấm.",
    advice: "Rất tốt cho việc hòa giải, ký kết hợp tác đôi bên cùng có lợi và cân bằng nhịp sống.",
    m1: 3,
    d1: 21,
    m2: 4,
    d2: 4,
  },
  {
    slug: "thanh-minh",
    name: "Thanh Minh",
    icon: "term-spring-clear.svg",
    animGroup: "sprout",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Trời trong sáng — Khí trời quang đãng, mát mẻ, gắn liền với truyền thống tảo mộ, hướng về cội nguồn.",
    advice: "Hợp đi tảo mộ, tri ân tổ tiên, du xuân ngoài trời và khởi sự việc thiện lành.",
    m1: 4,
    d1: 5,
    m2: 4,
    d2: 19,
  },
  {
    slug: "coc-vu",
    name: "Cốc Vũ",
    icon: "term-grain-rain.svg",
    animGroup: "rain",
    season: "Cuối Xuân • Hành Mộc",
    meaning: "Mưa rào nuôi ngũ cốc — Lượng mưa dồi dào giúp lúa màu và cây trồng phát triển vượt bậc.",
    advice: "Thuận lợi cho việc tích lũy tài chính, đầu tư dài hạn và chăm sóc gia đình.",
    m1: 4,
    d1: 20,
    m2: 5,
    d2: 4,
  },
  {
    slug: "lap-ha",
    name: "Lập Hạ",
    icon: "term-summer-sun.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Bắt đầu mùa hạ — Nắng vàng rực rỡ, nhiệt độ tăng cao, vạn vật bước vào kỳ trưởng thành mạnh mẽ.",
    advice: "Hợp đẩy mạnh kinh doanh, quảng bá thương hiệu và giữ tâm thái bình hòa dưới nắng nóng.",
    m1: 5,
    d1: 5,
    m2: 5,
    d2: 20,
  },
  {
    slug: "tieu-man",
    name: "Tiểu Mãn",
    icon: "term-grain.svg",
    animGroup: "sprout",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Lúa trổ đòng chắc hạt — Hạt ngũ cốc bắt đầu căng mẩy, báo hiệu mùa màng sắp thu hoạch.",
    advice: "Nên kiên trì hoàn thiện các công việc đang dang dở để chuẩn bị gặt hái thành quả.",
    m1: 5,
    d1: 21,
    m2: 6,
    d2: 5,
  },
  {
    slug: "mang-chung",
    name: "Mang Chủng",
    icon: "term-grain-ear.svg",
    animGroup: "sprout",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Lúa chín có râu — Thời điểm thu hoạch vụ chiêm và gieo cấy vụ mùa nhộn nhịp.",
    advice: "Rất tốt cho việc thu hồi công nợ, chốt doanh số và tái đầu tư xoay vòng vốn.",
    m1: 6,
    d1: 6,
    m2: 6,
    d2: 20,
  },
  {
    slug: "ha-chi",
    name: "Hạ Chí",
    icon: "term-summer-solstice.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Đỉnh điểm mùa hạ — Ngày dài nhất trong năm, dương khí đạt cực thịnh.",
    advice: "Nên uống nhiều nước mát, nghỉ trưa hợp lý và tránh làm việc quá sức ngoài trời nắng gắt.",
    m1: 6,
    d1: 21,
    m2: 7,
    d2: 6,
  },
  {
    slug: "tieu-thu",
    name: "Tiểu Thử",
    icon: "term-summer-minor-heat.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Nóng nhẹ — Khí trời oi bức bắt đầu lan tỏa kèm theo những cơn mưa dông mùa hạ.",
    advice: "Hợp làm việc nơi thoáng mát, kiểm soát cảm xúc và giữ gìn sức khỏe tim mạch.",
    m1: 7,
    d1: 7,
    m2: 7,
    d2: 22,
  },
  {
    slug: "dai-thu",
    name: "Đại Thử",
    icon: "term-summer-major-heat.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Nóng oi ả cực độ — Giai đoạn nhiệt độ cao nhất trong năm, năng lượng Hỏa vượng.",
    advice: "Thích hợp dưỡng tâm, ăn thực phẩm thanh nhiệt và cẩn trọng phòng chống cháy nổ.",
    m1: 7,
    d1: 23,
    m2: 8,
    d2: 6,
  },
  {
    slug: "lap-thu",
    name: "Lập Thu",
    icon: "term-autumn-wind.svg",
    animGroup: "wind",
    season: "Mùa Thu • Hành Kim",
    meaning: "Khởi đầu mùa thu — Gió heo may chớm về, bầu trời cao trong và dịu mát dần.",
    advice: "Thời điểm lý tưởng để hoạch định mục tiêu nửa cuối năm, khai trương và thu hoạch.",
    m1: 8,
    d1: 7,
    m2: 8,
    d2: 22,
  },
  {
    slug: "xu-thu",
    name: "Xử Thử",
    icon: "term-autumn-cool.svg",
    animGroup: "wind",
    season: "Mùa Thu • Hành Kim",
    meaning: "Dứt nắng nóng (Mưa ngâu) — Cái oi bức mùa hè chấm dứt, nhường chỗ cho tiết trời thu mát mẻ.",
    advice: "Rất tốt cho việc nghỉ ngơi phục hồi sức lực, gắn kết gia đình và sắp xếp lại công việc.",
    m1: 8,
    d1: 23,
    m2: 9,
    d2: 7,
  },
  {
    slug: "bach-lo",
    name: "Bạch Lộ",
    icon: "term-dew.svg",
    animGroup: "rain",
    season: "Mùa Thu • Hành Kim",
    meaning: "Sương trắng — Đêm về se lạnh khiến hơi nước ngưng tụ thành những giọt sương trắng trên lá.",
    advice: "Nên giữ ấm khi sáng sớm, thuận lợi cho việc học hành, thi cử và sáng tạo.",
    m1: 9,
    d1: 8,
    m2: 9,
    d2: 22,
  },
  {
    slug: "thu-phan",
    name: "Thu Phân",
    icon: "term-autumn-day-night.svg",
    animGroup: "snow",
    season: "Mùa Thu • Hành Kim",
    meaning: "Giữa thu cân bằng — Thời lượng ngày và đêm bằng nhau, tiết trời thu trong trẻo nhất trong năm.",
    advice: "Đại lợi cho việc hội họp, đoàn viên, ký kết giao ước và thưởng ngoạn mùa thu.",
    m1: 9,
    d1: 23,
    m2: 10,
    d2: 7,
  },
  {
    slug: "han-lo",
    name: "Hàn Lộ",
    icon: "term-cold-dew.svg",
    animGroup: "rain",
    season: "Cuối Thu • Hành Kim",
    meaning: "Sương lạnh — Khí trời chuyển lạnh sâu hơn, sương đêm ngưng tụ dày và lạnh buốt trên cây cỏ.",
    advice: "Hợp thu vén tài sản, củng cố nội lực và chăm sóc hệ hô hấp khi giao mùa.",
    m1: 10,
    d1: 8,
    m2: 10,
    d2: 22,
  },
  {
    slug: "suong-giang",
    name: "Sương Giáng",
    icon: "term-frost.svg",
    animGroup: "rain",
    season: "Cuối Thu • Hành Kim",
    meaning: "Sương mù & Giá lạnh — Tiết khí cuối cùng của mùa thu trước khi bước sang mùa đông.",
    advice: "Nên hoàn tất các kế hoạch mùa thu, chuẩn bị tích trữ nguồn lực cho mùa đông.",
    m1: 10,
    d1: 23,
    m2: 11,
    d2: 6,
  },
  {
    slug: "lap-dong",
    name: "Lập Đông",
    icon: "term-winter-snow.svg",
    animGroup: "wind",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Bắt đầu mùa đông — Gió mùa đông bắc tràn về, vạn vật thu mình tích trữ năng lượng.",
    advice: "Rất tốt cho việc bồi bổ sức khỏe, cất trữ tài sản và sum họp gia đình ấm cúng.",
    m1: 11,
    d1: 7,
    m2: 11,
    d2: 21,
  },
  {
    slug: "tieu-tuyet",
    name: "Tiểu Tuyết",
    icon: "term-winter-minor-snow.svg",
    animGroup: "snow",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Tuyết nhẹ / Rét đầu đông — Nhiệt độ giảm thấp, không khí khô lạnh rõ rệt.",
    advice: "Thích hợp nghiên cứu chuyên sâu, làm việc nội bộ và giữ ấm cơ thể.",
    m1: 11,
    d1: 22,
    m2: 12,
    d2: 6,
  },
  {
    slug: "dai-tuyet",
    name: "Đại Tuyết",
    icon: "term-winter-major-snow.svg",
    animGroup: "snow",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Tuyết dày / Rét đậm — Hàn khí bao phủ mạnh mẽ, đêm dài ngày ngắn.",
    advice: "Nên hạn chế đi xa mạo hiểm, ưu tiên củng cố tài chính và chăm sóc người thân.",
    m1: 12,
    d1: 7,
    m2: 12,
    d2: 21,
  },
  {
    slug: "dong-chi",
    name: "Đông Chí",
    icon: "term-winter-solstice.svg",
    animGroup: "snow",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Giữa đông — Ngày ngắn nhất và đêm dài nhất trong năm; từ sau Đông Chí dương khí bắt đầu hồi sinh.",
    advice: "Thời điểm cát lành để cầu phúc, đoàn viên và chuẩn bị đón vận hội mới.",
    m1: 12,
    d1: 22,
    m2: 1,
    d2: 4,
  },
  {
    slug: "tieu-han",
    name: "Tiểu Hàn",
    icon: "term-winter-minor-cold.svg",
    animGroup: "sun",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Chớm lạnh — Khí trời bắt đầu rét đậm, chuẩn bị bước vào giai đoạn lạnh nhất cuối năm.",
    advice: "Nên giữ ấm cơ thể, bồi bổ dinh dưỡng và hoàn tất các kế hoạch cuối năm.",
    m1: 1,
    d1: 5,
    m2: 1,
    d2: 19,
  },
  {
    slug: "dai-han",
    name: "Đại Hàn",
    icon: "term-winter-major-cold.svg",
    animGroup: "sun",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Rét cực điểm — Tiết khí cuối cùng của năm âm lịch, hàn khí đạt đỉnh trước khi mầm xuân trỗi dậy.",
    advice: "Thích hợp tổng kết năm cũ, dọn dẹp nhà cửa đón Tết và giữ ấm vùng cổ, bàn chân.",
    m1: 1,
    d1: 20,
    m2: 2,
    d2: 3,
  },
]);

function mod(n, m) {
  return ((n % m) + m) % m;
}

function resolveStemIndexFromCanChi(canChiStr, fallbackIdx) {
  const firstWord = String(canChiStr || "")
    .trim()
    .split(/\s+/)[0];
  const found = THIEN_CAN_LIST.indexOf(firstWord);
  return found >= 0 ? found : mod(fallbackIdx, 10);
}

export function formatVietnameseToolbarHeading(day, month, year) {
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const weekday = VI_WEEKDAYS[dow] || "Thứ Hai";
  return `${weekday}, ${pad2(day)}/${pad2(month)}/${year}`;
}

export function resolveSolarTermRangeInfo(day, month, year, solarTermName) {
  const matched =
    TERMS_24.find((t) => t.name === solarTermName) || TERMS_24[0];

  let startUtc = null;
  let endUtc = null;

  if (solarTermName && typeof LunarEngine?.getFullDayInfo === "function") {
    for (let offset = 0; offset >= -18; offset -= 1) {
      const probe = new Date(Date.UTC(year, month - 1, day + offset));
      const py = probe.getUTCFullYear();
      const pm = probe.getUTCMonth() + 1;
      const pd = probe.getUTCDate();
      const pInfo = LunarEngine.getFullDayInfo(pd, pm, py, 12);
      if (pInfo?.solarTerm === solarTermName) {
        startUtc = probe;
      } else {
        break;
      }
    }

    for (let offset = 0; offset <= 18; offset += 1) {
      const probe = new Date(Date.UTC(year, month - 1, day + offset));
      const py = probe.getUTCFullYear();
      const pm = probe.getUTCMonth() + 1;
      const pd = probe.getUTCDate();
      const pInfo = LunarEngine.getFullDayInfo(pd, pm, py, 12);
      if (pInfo?.solarTerm === solarTermName) {
        endUtc = probe;
      } else {
        break;
      }
    }
  }

  let startStr;
  let endStr;

  if (startUtc && endUtc) {
    startStr = `${pad2(startUtc.getUTCDate())}/${pad2(startUtc.getUTCMonth() + 1)}/${startUtc.getUTCFullYear()}`;
    endStr = `${pad2(endUtc.getUTCDate())}/${pad2(endUtc.getUTCMonth() + 1)}/${endUtc.getUTCFullYear()}`;
  } else {
    let startYear = year;
    let endYear = year;
    if (matched.m1 > matched.m2) {
      if (month === 1) startYear = year - 1;
      else endYear = year + 1;
    }
    startStr = `${pad2(matched.d1)}/${pad2(matched.m1)}/${startYear}`;
    endStr = `${pad2(matched.d2)}/${pad2(matched.m2)}/${endYear}`;
  }

  return {
    ...matched,
    iconPath: `/assets/icons/weather/${matched.icon}`,
    start: startStr,
    end: endStr,
  };
}

export function computeSunTimes4Regions(day, month, year) {
  const startOfYearUtc = Date.UTC(year, 0, 0);
  const currentUtc = Date.UTC(year, month - 1, day);
  const dayOfYear = Math.floor((currentUtc - startOfYearUtc) / 86400000);
  const seasonalWave = Math.sin(((dayOfYear - 80) / 365) * 2 * Math.PI);

  const regions = [
    {
      region: "Bắc",
      place: "Hà Nội - Hải Phòng (Duyên hải Bắc Bộ)",
      baseRiseMin: 350,
      baseSetMin: 1055,
      amp: 24,
    },
    {
      region: "Trung",
      place: "Đà Nẵng - Huế (Bắc & Nam Trung Bộ)",
      baseRiseMin: 344,
      baseSetMin: 1054,
      amp: 16,
    },
    {
      region: "Nam",
      place: "TP. Hồ Chí Minh (Đông Nam Bộ)",
      baseRiseMin: 345,
      baseSetMin: 1062,
      amp: 11,
    },
    {
      region: "ĐBSCL",
      place: "Cần Thơ - Cà Mau (Tây Nam Bộ)",
      baseRiseMin: 349,
      baseSetMin: 1067,
      amp: 10,
    },
  ];

  const formatMins = (totalMins) => {
    const h = Math.floor(totalMins / 60);
    const m = Math.round(totalMins % 60);
    return `${pad2(h)}:${pad2(m)}:20`;
  };

  const rows = regions.map((r) => {
    const rise = Math.round(r.baseRiseMin - seasonalWave * r.amp);
    const set = Math.round(r.baseSetMin + seasonalWave * r.amp);
    return {
      region: r.region,
      place: r.place,
      riseStr: formatMins(rise),
      setStr: formatMins(set),
      dayLengthMins: set - rise,
    };
  });

  const avgLen = Math.round(
    rows.reduce((acc, r) => acc + r.dayLengthMins, 0) / rows.length
  );

  return {
    dateLabel: `${pad2(day)}/${pad2(month)}/${year}`,
    dayLengthLabel: `${Math.floor(avgLen / 60)} giờ ${pad2(avgLen % 60)} phút`,
    rows,
  };
}

export function buildDayDetailModel({ day, month, year, isoDate, rawDayInfo }) {
  const baseInfo =
    rawDayInfo || LunarEngine.getFullDayInfo(day, month, year, 9);
  const dayInfo = {
    ...baseInfo,
    ageHarmony: normalizeAgeHarmony(baseInfo?.ageHarmony),
  };

  const holidayDisplay = resolveCellHolidayDisplay(
    day,
    month,
    year,
    dayInfo,
    LunarEngine.getFullDayInfo
  );
  const dayStatus = resolveBlocDayStatus(dayInfo, holidayDisplay);
  const fengShuiDetail = buildDailyFengShuiDetail(dayInfo);

  const yearStemIdx = resolveStemIndexFromCanChi(
    dayInfo.yearCanChi,
    (dayInfo.lunarYear ?? year) + 6
  );
  const monthStemIdx = resolveStemIndexFromCanChi(
    dayInfo.monthCanChi,
    yearStemIdx * 2 + Math.abs(dayInfo.lunarMonth || 1) + 1
  );
  const dayStemIdx = resolveStemIndexFromCanChi(
    dayInfo.dayCanChi,
    (dayInfo.jd ?? 0) + 9
  );
  const dayChiIdx = mod(dayInfo.dayChiIdx ?? 0, 12);
  const ratHourStemIdx = mod((dayStemIdx % 5) * 2, 10);
  const thanhLongStart = mod((dayChiIdx % 6) * 2 + 8, 12);

  const sexagenaryIdx = mod(6 * dayStemIdx - 5 * dayChiIdx, 60);
  const hyDir =
    dayInfo.directions?.hy || HY_THAN_BY_STEM[dayStemIdx] || "Tây Bắc";
  const taiDir =
    dayInfo.directions?.tai || TAI_THAN_BY_STEM[dayStemIdx] || "Đông Nam";
  const hacDir =
    dayInfo.directions?.hac ||
    HAC_THAN_DIRECTIONS[Math.floor(sexagenaryIdx / 7) % 8] ||
    "Chính Nam";

  const directions = { hy: hyDir, tai: taiDir, hac: hacDir };
  const directionCards = [
    { code: "hy", mod: "hy", dirVal: hyDir, deity: DIRECTION_DEITIES.hy },
    { code: "tai", mod: "tai", dirVal: taiDir, deity: DIRECTION_DEITIES.tai },
    { code: "hac", mod: "hac", dirVal: hacDir, deity: DIRECTION_DEITIES.hac },
  ];

  const termRange = resolveSolarTermRangeInfo(
    day,
    month,
    year,
    dayInfo.solarTerm
  );
  const monthHref = `/lich-thang/${String(year).padStart(4, "0")}/${pad2(month)}`;

  const termBoxes = [
    {
      key: "current",
      label: "Tiết khí hiện tại",
      val: termRange.name,
      sub: termRange.season,
      isPrimary: true,
      tipTitle: `Tiết ${termRange.name}`,
      tipDesc: `${termRange.meaning} ${termRange.advice}`,
    },
    {
      key: "start",
      label: "Ngày bắt đầu",
      val: termRange.start,
      sub: `Khởi tiết ${termRange.name}`,
      isPrimary: false,
      tipTitle: `Khởi đầu tiết ${termRange.name}`,
      tipDesc: `Tiết ${termRange.name} bắt đầu từ ngày ${termRange.start}. ${termRange.meaning}`,
    },
    {
      key: "end",
      label: "Ngày kết thúc",
      val: termRange.end,
      sub: "Chuyển sang tiết kế tiếp",
      isPrimary: false,
      tipTitle: `Chu kỳ tiết ${termRange.name}`,
      tipDesc: `Tiết ${termRange.name} kéo dài từ ${termRange.start} đến hết ngày ${termRange.end}. ${termRange.advice}`,
    },
  ];

  const dayLucDieuIdx = mod(
    Math.abs(dayInfo.lunarMonth || 1) + (dayInfo.lunarDay || 1) - 2,
    6
  );
  const dayLucDieuObj = LUC_DIEU_6[dayLucDieuIdx] || LUC_DIEU_6[0];

  const goodHourSet = new Set(
    String(dayInfo.goodHoursStr || "")
      .split(",")
      .map((s) => s.trim().split(" ")[0])
      .filter(Boolean)
  );

  const baseThreeElements = [
    STEM_TO_ELEMENT[yearStemIdx],
    STEM_TO_ELEMENT[monthStemIdx],
    STEM_TO_ELEMENT[dayStemIdx],
  ];
  const allFiveKeys = ["fire", "earth", "metal", "water", "wood"];
  const canTable = LunarEngine?.THIEN_CAN || THIEN_CAN_LIST;

  const hours12Data = HOUR_LABELS_12.map((h, hIdx) => {
    const hStemIdx = mod(ratHourStemIdx + hIdx, 10);
    const hStemName = canTable[hStemIdx] || THIEN_CAN_LIST[hStemIdx];
    const hCanChi = `${hStemName} ${h.chi}`;
    const hSexagenary = mod(6 * hStemIdx - 5 * hIdx, 60);
    const napAmObj =
      NAP_AM_30_INFO[Math.floor(hSexagenary / 2)] || NAP_AM_30_INFO[6];
    const hNapAm = napAmObj.name;

    let elemIcon = "earth.svg";
    let elemShort = "Hành Thổ";
    let napAmElementKey = "earth";
    if (hNapAm.endsWith("Kim")) {
      elemIcon = "metal.svg";
      elemShort = "Hành Kim";
      napAmElementKey = "metal";
    } else if (hNapAm.endsWith("Mộc")) {
      elemIcon = "wood.svg";
      elemShort = "Hành Mộc";
      napAmElementKey = "wood";
    } else if (hNapAm.endsWith("Thủy")) {
      elemIcon = "water.svg";
      elemShort = "Hành Thủy";
      napAmElementKey = "water";
    } else if (hNapAm.endsWith("Hỏa")) {
      elemIcon = "fire.svg";
      elemShort = "Hành Hỏa";
      napAmElementKey = "fire";
    }

    const harmonyObj =
      ELEMENT_HARMONY_MAP[napAmElementKey] || ELEMENT_HARMONY_MAP.earth;
    const starObj = LUC_DIEU_6[mod(dayLucDieuIdx + hIdx, 6)];
    const hourStarIdx = mod(hIdx - thanhLongStart, 12);
    const hourStar = HOUR_STARS_12[hourStarIdx] || HOUR_STARS_12[0];
    const branchRel = HOUR_BRANCH_RELATIONS[hIdx] || HOUR_BRANCH_RELATIONS[0];
    const isHoangDao = goodHourSet.size > 0 ? goodHourSet.has(h.chi) : hourStar.isGood;
    const fortuneKey = isHoangDao ? "good" : "bad";
    const daoLabel = isHoangDao ? "Hoàng Đạo" : "Hắc Đạo";

    const hourElementKey = STEM_TO_ELEMENT[hStemIdx];
    const activeElementsSet = new Set([...baseThreeElements, hourElementKey]);
    const activeNames = allFiveKeys
      .filter((k) => activeElementsSet.has(k))
      .map((k) => ELEMENT_VN_NAME[k])
      .join(", ");
    const missingNames =
      allFiveKeys
        .filter((k) => !activeElementsSet.has(k))
        .map((k) => ELEMENT_VN_NAME[k])
        .join(", ") || "Không khuyết";

    const baguaParts = h.bagua.split("•");
    const baguaName = (baguaParts[0] || "").trim();
    const baguaDir = (baguaParts[1] || "").trim();

    const adviceLine = isHoangDao
      ? `Cát chung theo ngày (${hourStar.note}) Riêng tuổi ${branchRel.clash} (Lục Xung) nên thận trọng việc đại sự.`
      : `Hung chung theo ngày (${hourStar.note}) Tuổi hợp (${branchRel.good}) vẫn có thể xử lý việc thường ngày nhẹ nhàng.`;

    return {
      h,
      hIdx,
      hStemName,
      hCanChi,
      napAmObj,
      hNapAm,
      elemIcon,
      elemShort,
      napAmElementKey,
      harmonyObj,
      starObj,
      hourStar,
      branchRel,
      isHoangDao,
      fortuneKey,
      daoLabel,
      adviceLine,
      shortChipLabel: `${h.chi} (${h.short})`,
      hourElementKey,
      activeElements: Array.from(activeElementsSet),
      activeNames,
      missingNames,
      baguaName,
      baguaDir,
      yearCanChi: dayInfo.yearCanChi,
      monthCanChi: dayInfo.monthCanChi,
      dayCanChi: dayInfo.dayCanChi,
      dayNapAm: dayInfo.dayNapAm,
      kyMonHref: `/ky-mon?date=${isoDate}&hour=${h.midHour}`,
      phiTinhHref: `/phi-tinh?date=${isoDate}&hour=${h.midHour}`,
    };
  });

  const sunInfo = computeSunTimes4Regions(day, month, year);

  return {
    day,
    month,
    year,
    isoDate,
    monthHref,
    toolbarHeading: formatVietnameseToolbarHeading(day, month, year),
    dayInfo,
    dayStatus,
    fengShuiDetail,
    directions,
    directionCards,
    termRange,
    termBoxes,
    dayLucDieuObj,
    hours12Data,
    goodHourRows: hours12Data.filter((r) => r.isHoangDao),
    badHourRows: hours12Data.filter((r) => !r.isHoangDao),
    sunInfo,
  };
}

export function buildTermModalPayload(request, model) {
  if (!request || !model) return null;
  const { colType, hourIdx = 0, extraKey = "" } = request;

  if (colType === "direction") {
    const deityCode = extraKey || "hy";
    const deity = DIRECTION_DEITIES[deityCode] || DIRECTION_DEITIES.hy;
    const dirVal = model.directions[deityCode] || "Đông Nam";
    return {
      category: "Hướng Xuất Hành Theo Thiên Can",
      title: `${deity.name} • Hướng ${dirVal}`,
      visualType: "icon",
      isZodiacFiltered: true,
      dirCode: deityCode,
      iconSrc: deity.icon,
      iconLabel: `Hướng ${dirVal}`,
      pills: [
        { text: deity.status, highlight: true },
        { text: `Ngày: ${model.dayInfo.dayCanChi}` },
        { text: `Phương vị: ${dirVal}` },
      ],
      desc: deity.desc,
      advice: `${deity.advice} (Trong ngày ${model.dayInfo.dayCanChi} - ${model.dayInfo.dayNapAm}, hướng ${deity.name} nằm tại phương ${dirVal}).`,
      seoHref: `/ky-mon?date=${model.isoDate}&hour=9`,
      seoLabel: "Đối chiếu phương vị trên bàn Kỳ Môn",
    };
  }

  if (colType === "solarterm") {
    const term = model.termRange;
    return {
      category: "Nhị Thập Tứ Tiết Khí",
      title: `Tiết ${term.name}`,
      visualType: "icon",
      isZodiacFiltered: false,
      termAnim: term.animGroup,
      iconSrc: term.iconPath,
      iconLabel: term.season,
      pills: [
        { text: term.season, highlight: true },
        { text: `Bắt đầu: ${term.start}` },
        { text: `Kết thúc: ${term.end}` },
      ],
      desc: term.meaning,
      advice: term.advice,
      seoHref: model.monthHref,
      seoLabel: `Xem Lịch Tháng ${pad2(model.month)}/${model.year}`,
    };
  }

  const rowData = model.hours12Data[hourIdx];
  if (!rowData) return null;

  const daoImgPath = rowData.isHoangDao
    ? "/assets/icons/fengshui/hoang-dao.svg"
    : "/assets/icons/fengshui/hac-dao.svg";

  if (colType === "time") {
    return {
      category: "Canh Giờ Âm Lịch",
      title: `Giờ ${rowData.hCanChi} (${rowData.h.range})`,
      visualType: "icon",
      isZodiacFiltered: true,
      modalKind: "time",
      iconSrc: `/assets/icons/zodiac/${rowData.h.icon}`,
      iconLabel: rowData.h.animalName,
      pills: [
        {
          text: `Sao ${rowData.hourStar.name} • ${rowData.daoLabel}`,
          iconSrc: daoImgPath,
          highlight: true,
        },
        { text: `Hợp tuổi: ${rowData.branchRel.good}` },
        { text: `Xung tuổi: ${rowData.branchRel.clash}` },
      ],
      desc: `Canh giờ ${rowData.hCanChi} (${rowData.h.range}) ứng với sao ${rowData.hourStar.name} (${rowData.daoLabel}). ${rowData.hourStar.note}`,
      advice: `${rowData.h.baguaAdvice} • Hợp tuổi: ${rowData.branchRel.good}; riêng tuổi ${rowData.branchRel.clash} (Lục Xung) nên thận trọng việc đại sự. ${rowData.harmonyObj.note}`,
      seoHref: rowData.kyMonHref,
      seoLabel: "Lập bàn Kỳ Môn theo canh giờ này",
    };
  }

  if (colType === "napam") {
    return {
      category: "Nạp Âm Lục Thập Hoa Giáp",
      title: rowData.hNapAm,
      visualType: "icon",
      isZodiacFiltered: false,
      modalKind: "napam",
      iconSrc: `/assets/icons/${rowData.elemIcon}`,
      iconLabel: rowData.elemShort,
      pills: [
        { text: rowData.elemShort, highlight: true },
        { text: `Hợp mệnh: ${rowData.harmonyObj.good}` },
        { text: `Kỵ mệnh: ${rowData.harmonyObj.bad}` },
      ],
      desc: rowData.napAmObj.meaning,
      advice: `Giờ ${rowData.hCanChi} mang nạp âm ${rowData.hNapAm} (${rowData.elemShort}). ${rowData.harmonyObj.note}`,
      seoHref: rowData.phiTinhHref,
      seoLabel: "Xem Tinh Bàn Thời Không giờ này",
    };
  }

  if (colType === "lucdieu") {
    return {
      category: "Khổng Minh Lục Diệu",
      title: `Sao ${rowData.starObj.name} • Giờ ${rowData.hCanChi}`,
      visualType: "icon",
      isZodiacFiltered: true,
      lucdieuSlug: rowData.starObj.slug,
      iconSrc: rowData.starObj.icon,
      iconLabel: `Giờ ${rowData.h.chi} (${rowData.h.short}h)`,
      pills: [
        {
          text: rowData.starObj.isGood ? "Cát Tinh (Tốt)" : "Hung Tinh (Xấu)",
          highlight: true,
        },
        { text: `Hợp mệnh: ${rowData.harmonyObj.good}` },
        { text: `Lưu ý mệnh: ${rowData.harmonyObj.bad}` },
      ],
      desc: rowData.starObj.desc,
      advice: `${rowData.starObj.advice} • Ngũ hành giờ thuộc ${rowData.elemShort}: Rất tốt cho người mệnh ${rowData.harmonyObj.good}, người mệnh ${rowData.harmonyObj.bad} nên lưu ý.`,
      seoHref: rowData.kyMonHref,
      seoLabel: "Đối chiếu trên bàn Kỳ Môn Độn Giáp",
    };
  }

  if (colType === "wuxing") {
    return {
      category: "Bát Tự Ngũ Hành Tứ Trụ",
      title: `Ngũ Hành Giờ ${rowData.hCanChi}`,
      visualType: "wuxing",
      activeElements: rowData.activeElements,
      hourElementKey: rowData.hourElementKey,
      pills: [
        { text: `Hội tụ (Sáng): ${rowData.activeNames}`, highlight: true },
        { text: `Đang khuyết (Chìm): ${rowData.missingNames}` },
      ],
      desc: `Tứ Trụ tại thời điểm này gồm: Năm ${rowData.yearCanChi} • Tháng ${rowData.monthCanChi} • Ngày ${rowData.dayCanChi} • Giờ ${rowData.hCanChi}. Các đỉnh sáng trên biểu đồ là các hành xuất hiện trong Thiên Can của 4 trụ.`,
      advice:
        rowData.missingNames === "Không khuyết"
          ? "Khung giờ này hội tụ đầy đủ Ngũ Hành cân bằng, rất tốt cho các hoạt động tổng hợp."
          : `Khung giờ này đang khuyết hành ${rowData.missingNames}. Người có Dụng Thần hoặc bản mệnh hợp với ${rowData.harmonyObj.good} sẽ rất vượng khí khi hành sự vào giờ này.`,
      seoHref: rowData.phiTinhHref,
      seoLabel: "Xem Tinh Bàn Thời Không 4 Lớp",
    };
  }

  return {
    category: "Phương Vị Bát Quái & Linh Vật",
    title: `Quẻ ${rowData.baguaName} • Hướng ${rowData.baguaDir}`,
    visualType: "icon",
    isZodiacFiltered: true,
    modalKind: "bagua",
    iconSrc: `/assets/icons/zodiac/${rowData.h.icon}`,
    iconLabel: rowData.h.animalName,
    pills: [
      { text: `Quẻ ${rowData.baguaName}`, highlight: true },
      { text: `Phương vị: ${rowData.baguaDir}` },
      { text: `Hợp mệnh: ${rowData.harmonyObj.good}` },
    ],
    desc: rowData.h.baguaDesc,
    advice: `${rowData.h.baguaAdvice} (${rowData.harmonyObj.note})`,
    seoHref: "/kinh-dich",
    seoLabel: "Tra cứu 64 Quẻ Kinh Dịch & Bát Quái",
  };
}
