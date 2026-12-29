import { LunarEngine } from "@/services/enginesClient.js";
import { toHolidaySlug } from "@/features/home/data/holidaysCatalog.js";

export const USER_STORAGE_KEY = "feng_shui_user_session";
export const WEEK_TASKS_STORAGE_KEY = "feng_shui_week_tasks_v1";
export const FESTIVAL_REMINDER_STORAGE_KEY = "feng_shui_festival_reminders_v1";

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;

export const WEEKDAY_VN = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

export const WEEKDAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export const CHI_NAMES = [
  "Tý",
  "Sửu",
  "Dần",
  "Mão",
  "Thìn",
  "Tỵ",
  "Ngọ",
  "Mùi",
  "Thân",
  "Dậu",
  "Tuất",
  "Hợi",
];

export const ELEMENT_VN = {
  metal: "Kim",
  wood: "Mộc",
  water: "Thủy",
  fire: "Hỏa",
  earth: "Thổ",
};

export const ELEMENT_GENERATES = {
  wood: "fire",
  fire: "earth",
  earth: "metal",
  metal: "water",
  water: "wood",
};

export const ELEMENT_CONQUERS = {
  wood: "earth",
  earth: "water",
  water: "fire",
  fire: "metal",
  metal: "wood",
};

export const LUC_HOP_MAP = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

export function getTamTaiYears(birthChiIdx) {
  if ([8, 0, 4].includes(birthChiIdx)) return [2, 3, 4];
  if ([2, 6, 10].includes(birthChiIdx)) return [8, 9, 10];
  if ([5, 9, 1].includes(birthChiIdx)) return [11, 0, 1];
  return [5, 6, 7];
}

export const TRUC_ACTIONS_MAP = {
  Kiến: {
    doList: ["Xuất hành", "Khai trương", "Giá thú", "Nhậm chức"],
    dontList: ["Động thổ", "Đào đất", "Mở kho"],
  },
  Trừ: {
    doList: ["Cầu an", "Giải trừ xấu", "Dọn dẹp", "Khám chữa bệnh"],
    dontList: ["Khai trương lớn", "Đi xa", "Ký kết"],
  },
  Mãn: {
    doList: ["Tế tự", "Cầu tài", "Khai trương", "Sửa kho"],
    dontList: ["Động thổ", "Kiện tụng", "Nhậm chức"],
  },
  Bình: {
    doList: ["Tu tạo", "Nhập trạch", "Cưới gả", "Giao dịch"],
    dontList: ["Đào kênh", "Chôn cất", "Thưa kiện"],
  },
  Định: {
    doList: ["Ký kết", "Thương lượng", "Cầu danh", "Nhập học"],
    dontList: ["Thưa kiện", "Xuất hành xa", "Động thổ"],
  },
  Chấp: {
    doList: ["Xây dựng", "Tu bổ", "Tuyển dụng", "Tế tự"],
    dontList: ["Xuất hành xa", "Mở kho", "Di chuyển"],
  },
  Phá: {
    doList: ["Dỡ bỏ cũ", "Chữa bệnh", "Dọn dẹp", "Giải hạn"],
    dontList: ["Khai trương", "Cưới hỏi", "Ký hợp đồng"],
  },
  Nguy: {
    doList: ["Cầu phúc", "Tế tự", "Tu dưỡng", "Nghỉ ngơi"],
    dontList: ["Khai trương", "Xuất hành xa", "Động thổ"],
  },
  Thành: {
    doList: ["Khai trương", "Nhập học", "Cưới gả", "Nhập trạch"],
    dontList: ["Kiện tụng", "Tranh chấp", "Đập phá"],
  },
  Thu: {
    doList: ["Thu hoạch", "Cất trữ", "Mua tài sản", "Cầu tài"],
    dontList: ["An táng", "Khởi công lớn", "Xuất tiền"],
  },
  Khai: {
    doList: ["Khai trương", "Động thổ", "Cưới hỏi", "Xuất hành"],
    dontList: ["An táng", "Chôn cất", "Kiện tụng"],
  },
  Bế: {
    doList: ["Cầu phúc", "Tế tự", "Sửa kho", "Lấp lỗ"],
    dontList: ["Khai trương", "Xuất hành", "Nhậm chức"],
  },
};

export const HOUR_STARS_12 = [
  { name: "Thanh Long", isGood: true, note: "Cát tinh bậc nhất, rất tốt cho khởi sự, xuất hành, ký kết." },
  { name: "Minh Đường", isGood: true, note: "Quý nhân phù trợ, hợp gặp gỡ đối tác, bàn việc công danh." },
  { name: "Thiên Hình", isGood: false, note: "Dễ phát sinh tranh cãi, trở ngại; tránh kiện tụng, việc lớn." },
  { name: "Chu Tước", isGood: false, note: "Dễ gặp thị phi khẩu thiệt; nên giữ lời ăn tiếng nói cẩn trọng." },
  { name: "Kim Quỹ", isGood: true, note: "Vượng tài lộc và hôn nhân, hợp giao dịch, cầu tài, đính ước." },
  { name: "Bảo Quang", isGood: true, note: "Cát khí ôn hòa, thuận lợi cho học tập, chữa bệnh, việc gia đạo." },
  { name: "Bạch Hổ", isGood: false, note: "Sát khí mạnh, nên tránh động thổ, khởi công, đi xa mạo hiểm." },
  { name: "Ngọc Đường", isGood: true, note: "Cát tinh hanh thông, hợp khai trương, chuyển nhà, ký hợp đồng." },
  { name: "Thiên Lao", isGood: false, note: "Dễ bị ràng buộc, chậm tiến độ; chỉ hợp xử lý việc nội bộ." },
  { name: "Huyền Vũ", isGood: false, note: "Dễ hao tổn, thất thoát; cẩn trọng giấy tờ, tiền bạc khi giao dịch." },
  { name: "Tư Mệnh", isGood: true, note: "Khí vận ổn định, hợp làm việc vào buổi chiều tối, tổng kết." },
  { name: "Câu Trần", isGood: false, note: "Dễ chậm trễ, vướng mắc; nên ưu tiên nghỉ ngơi hoặc việc nhẹ." },
];

export const HOUR_BRANCH_RELATIONS = [
  { good: "Thìn, Thân, Sửu", clash: "Ngọ" },
  { good: "Tỵ, Dậu, Tý", clash: "Mùi" },
  { good: "Ngọ, Tuất, Hợi", clash: "Thân" },
  { good: "Mùi, Hợi, Tuất", clash: "Dậu" },
  { good: "Tý, Thân, Dậu", clash: "Tuất" },
  { good: "Sửu, Dậu, Thân", clash: "Hợi" },
  { good: "Dần, Tuất, Mùi", clash: "Tý" },
  { good: "Mão, Hợi, Ngọ", clash: "Sửu" },
  { good: "Tý, Thìn, Tỵ", clash: "Dần" },
  { good: "Sửu, Tỵ, Thìn", clash: "Mão" },
  { good: "Dần, Ngọ, Mão", clash: "Thìn" },
  { good: "Mão, Mùi, Dần", clash: "Tỵ" },
];

export const NHI_THAP_BAT_TU_GOOD = [
  true, false, false, true, false, true, true,
  true, false, false, false, false, true, true,
  false, true, true, false, true, false, true,
  true, false, false, false, true, false, true,
];

export const NHI_THAP_BAT_TU_NAMES = [
  "Giác", "Cang", "Đê", "Phòng", "Tâm", "Vĩ", "Cơ",
  "Đẩu", "Ngưu", "Nữ", "Hư", "Nguy", "Thất", "Bích",
  "Khuê", "Lâu", "Vị", "Mão", "Tất", "Chủy", "Sâm",
  "Tỉnh", "Quỷ", "Liễu", "Tinh", "Trương", "Dực", "Chẩn",
];

export const SEASONS_4 = [
  { key: "spring", title: "Mùa Xuân", elementLabel: "Hành Mộc • Sinh sôi" },
  { key: "summer", title: "Mùa Hạ", elementLabel: "Hành Hỏa • Trưởng thành" },
  { key: "autumn", title: "Mùa Thu", elementLabel: "Hành Kim • Thu hoạch" },
  { key: "winter", title: "Mùa Đông", elementLabel: "Hành Thủy • Tàng trữ" },
];

export const SOLAR_TERMS_24 = [
  {
    name: "Lập Xuân",
    seasonKey: "spring",
    icon: "term-spring.svg",
    animGroup: "sprout",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Khởi đầu mùa xuân — Dương khí bừng dậy, cây cối đâm chồi nảy lộc, vạn vật sinh sôi.",
    advice: "Đại cát cho việc lập kế hoạch năm mới, xuất hành đầu xuân, trồng cây và mở rộng giao kết.",
    m1: 2, d1: 4, m2: 2, d2: 18,
  },
  {
    name: "Vũ Thủy",
    seasonKey: "spring",
    icon: "term-rain.svg",
    animGroup: "rain",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Mưa xuân — Hơi ẩm tăng dần, những cơn mưa phùn ấm áp tưới tắm cho mùa màng tươi tốt.",
    advice: "Thuận lợi cho việc gieo trồng, học tập, bồi đắp tri thức và chăm sóc sức khỏe gan mật.",
    m1: 2, d1: 19, m2: 3, d2: 4,
  },
  {
    name: "Kinh Trập",
    seasonKey: "spring",
    icon: "term-thunder.svg",
    animGroup: "thunder",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Sấm xuân thức tỉnh — Tiếng sấm đầu mùa vang lên đánh thức vạn vật sau kỳ ngủ đông.",
    advice: "Thời điểm rất tốt để bứt phá, triển khai dự án mới và hành động quyết đoán.",
    m1: 3, d1: 5, m2: 3, d2: 20,
  },
  {
    name: "Xuân Phân",
    seasonKey: "spring",
    icon: "term-spring-equinox.svg",
    animGroup: "snow",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Giữa xuân cân bằng — Ngày và đêm dài bằng nhau, âm dương điều hòa, tiết trời ôn ấm.",
    advice: "Rất tốt cho việc hòa giải, ký kết hợp tác đôi bên cùng có lợi và cân bằng nhịp sống.",
    m1: 3, d1: 21, m2: 4, d2: 4,
  },
  {
    name: "Thanh Minh",
    seasonKey: "spring",
    icon: "term-spring-clear.svg",
    animGroup: "sprout",
    season: "Mùa Xuân • Hành Mộc",
    meaning: "Trời trong sáng — Khí trời quang đãng, mát mẻ, gắn liền với truyền thống tảo mộ, hướng về cội nguồn.",
    advice: "Hợp đi tảo mộ, tri ân tổ tiên, du xuân ngoài trời và khởi sự việc thiện lành.",
    m1: 4, d1: 5, m2: 4, d2: 19,
  },
  {
    name: "Cốc Vũ",
    seasonKey: "spring",
    icon: "term-grain-rain.svg",
    animGroup: "rain",
    season: "Cuối Xuân • Hành Mộc",
    meaning: "Mưa rào nuôi ngũ cốc — Lượng mưa dồi dào giúp lúa màu và cây trồng phát triển vượt bậc.",
    advice: "Thuận lợi cho việc tích lũy tài chính, đầu tư dài hạn và chăm sóc gia đình.",
    m1: 4, d1: 20, m2: 5, d2: 4,
  },
  {
    name: "Lập Hạ",
    seasonKey: "summer",
    icon: "term-summer-sun.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Bắt đầu mùa hạ — Nắng vàng rực rỡ, nhiệt độ tăng cao, vạn vật bước vào kỳ trưởng thành mạnh mẽ.",
    advice: "Hợp đẩy mạnh kinh doanh, quảng bá thương hiệu và giữ tâm thái bình hòa dưới nắng nóng.",
    m1: 5, d1: 5, m2: 5, d2: 20,
  },
  {
    name: "Tiểu Mãn",
    seasonKey: "summer",
    icon: "term-grain.svg",
    animGroup: "sprout",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Lúa trổ đòng chắc hạt — Hạt ngũ cốc bắt đầu căng mẩy, báo hiệu mùa màng sắp thu hoạch.",
    advice: "Nên kiên trì hoàn thiện các công việc đang dang dở để chuẩn bị gặt hái thành quả.",
    m1: 5, d1: 21, m2: 6, d2: 5,
  },
  {
    name: "Mang Chủng",
    seasonKey: "summer",
    icon: "term-grain-ear.svg",
    animGroup: "sprout",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Lúa chín có râu — Thời điểm thu hoạch vụ chiêm và gieo cấy vụ mùa nhộn nhịp.",
    advice: "Rất tốt cho việc thu hồi công nợ, chốt doanh số và tái đầu tư xoay vòng vốn.",
    m1: 6, d1: 6, m2: 6, d2: 20,
  },
  {
    name: "Hạ Chí",
    seasonKey: "summer",
    icon: "term-summer-solstice.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Đỉnh điểm mùa hạ — Ngày dài nhất trong năm, dương khí đạt cực thịnh.",
    advice: "Nên uống nhiều nước mát, nghỉ trưa hợp lý và tránh làm việc quá sức ngoài trời nắng gắt.",
    m1: 6, d1: 21, m2: 7, d2: 6,
  },
  {
    name: "Tiểu Thử",
    seasonKey: "summer",
    icon: "term-summer-minor-heat.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Nóng nhẹ — Khí trời oi bức bắt đầu lan tỏa kèm theo những cơn mưa dông mùa hạ.",
    advice: "Hợp làm việc nơi thoáng mát, kiểm soát cảm xúc và giữ gìn sức khỏe tim mạch.",
    m1: 7, d1: 7, m2: 7, d2: 22,
  },
  {
    name: "Đại Thử",
    seasonKey: "summer",
    icon: "term-summer-major-heat.svg",
    animGroup: "sun",
    season: "Mùa Hạ • Hành Hỏa",
    meaning: "Nóng oi ả cực độ — Giai đoạn nhiệt độ cao nhất trong năm, năng lượng Hỏa vượng.",
    advice: "Thích hợp dưỡng tâm, ăn thực phẩm thanh nhiệt và cẩn trọng phòng chống cháy nổ.",
    m1: 7, d1: 23, m2: 8, d2: 6,
  },
  {
    name: "Lập Thu",
    seasonKey: "autumn",
    icon: "term-autumn-wind.svg",
    animGroup: "wind",
    season: "Mùa Thu • Hành Kim",
    meaning: "Khởi đầu mùa thu — Gió heo may chớm về, bầu trời cao trong và dịu mát dần.",
    advice: "Thời điểm lý tưởng để hoạch định mục tiêu nửa cuối năm, khai trương và thu hoạch.",
    m1: 8, d1: 7, m2: 8, d2: 22,
  },
  {
    name: "Xử Thử",
    seasonKey: "autumn",
    icon: "term-autumn-cool.svg",
    animGroup: "wind",
    season: "Mùa Thu • Hành Kim",
    meaning: "Dứt nắng nóng (Mưa ngâu) — Cái oi bức mùa hè chấm dứt, nhường chỗ cho tiết trời thu mát mẻ.",
    advice: "Rất tốt cho việc nghỉ ngơi phục hồi sức lực, gắn kết gia đình và sắp xếp lại công việc.",
    m1: 8, d1: 23, m2: 9, d2: 7,
  },
  {
    name: "Bạch Lộ",
    seasonKey: "autumn",
    icon: "term-dew.svg",
    animGroup: "rain",
    season: "Mùa Thu • Hành Kim",
    meaning: "Sương trắng — Đêm về se lạnh khiến hơi nước ngưng tụ thành những giọt sương trắng trên lá.",
    advice: "Nên giữ ấm khi sáng sớm, thuận lợi cho việc học hành, thi cử và sáng tạo.",
    m1: 9, d1: 8, m2: 9, d2: 22,
  },
  {
    name: "Thu Phân",
    seasonKey: "autumn",
    icon: "term-autumn-day-night.svg",
    animGroup: "snow",
    season: "Mùa Thu • Hành Kim",
    meaning: "Giữa thu cân bằng — Thời lượng ngày và đêm bằng nhau, tiết trời thu trong trẻo nhất trong năm.",
    advice: "Đại lợi cho việc hội họp, đoàn viên, ký kết giao ước và thưởng ngoạn mùa thu.",
    m1: 9, d1: 23, m2: 10, d2: 7,
  },
  {
    name: "Hàn Lộ",
    seasonKey: "autumn",
    icon: "term-cold-dew.svg",
    animGroup: "rain",
    season: "Cuối Thu • Hành Kim",
    meaning: "Sương lạnh — Khí trời chuyển lạnh sâu hơn, sương đêm ngưng tụ dày và lạnh buốt trên cây cỏ.",
    advice: "Hợp thu vén tài sản, củng cố nội lực và chăm sóc hệ hô hấp khi giao mùa.",
    m1: 10, d1: 8, m2: 10, d2: 22,
  },
  {
    name: "Sương Giáng",
    seasonKey: "autumn",
    icon: "term-frost.svg",
    animGroup: "rain",
    season: "Cuối Thu • Hành Kim",
    meaning: "Sương mù & Giá lạnh — Tiết khí cuối cùng của mùa thu trước khi bước sang mùa đông.",
    advice: "Nên hoàn tất các kế hoạch mùa thu, chuẩn bị tích trữ nguồn lực cho mùa đông.",
    m1: 10, d1: 23, m2: 11, d2: 6,
  },
  {
    name: "Lập Đông",
    seasonKey: "winter",
    icon: "term-winter-snow.svg",
    animGroup: "wind",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Bắt đầu mùa đông — Gió mùa đông bắc tràn về, vạn vật thu mình tích trữ năng lượng.",
    advice: "Rất tốt cho việc bồi bổ sức khỏe, cất trữ tài sản và sum họp gia đình ấm cúng.",
    m1: 11, d1: 7, m2: 11, d2: 21,
  },
  {
    name: "Tiểu Tuyết",
    seasonKey: "winter",
    icon: "term-winter-minor-snow.svg",
    animGroup: "snow",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Tuyết nhẹ / Rét đầu đông — Nhiệt độ giảm thấp, không khí khô lạnh rõ rệt.",
    advice: "Thích hợp nghiên cứu chuyên sâu, làm việc nội bộ và giữ ấm cơ thể.",
    m1: 11, d1: 22, m2: 12, d2: 6,
  },
  {
    name: "Đại Tuyết",
    seasonKey: "winter",
    icon: "term-winter-major-snow.svg",
    animGroup: "snow",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Tuyết dày / Rét đậm — Hàn khí bao phủ mạnh mẽ, đêm dài ngày ngắn.",
    advice: "Nên hạn chế đi xa mạo hiểm, ưu tiên củng cố tài chính và chăm sóc người thân.",
    m1: 12, d1: 7, m2: 12, d2: 21,
  },
  {
    name: "Đông Chí",
    seasonKey: "winter",
    icon: "term-winter-solstice.svg",
    animGroup: "snow",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Giữa đông — Ngày ngắn nhất và đêm dài nhất trong năm; từ sau Đông Chí dương khí bắt đầu hồi sinh.",
    advice: "Thời điểm cát lành để cầu phúc, đoàn viên và chuẩn bị đón vận hội mới.",
    m1: 12, d1: 22, m2: 1, d2: 4,
  },
  {
    name: "Tiểu Hàn",
    seasonKey: "winter",
    icon: "term-winter-minor-cold.svg",
    animGroup: "sun",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Chớm lạnh — Khí trời bắt đầu rét đậm, chuẩn bị bước vào giai đoạn lạnh nhất cuối năm.",
    advice: "Nên giữ ấm cơ thể, bồi bổ dinh dưỡng và hoàn tất các kế hoạch cuối năm.",
    m1: 1, d1: 5, m2: 1, d2: 19,
  },
  {
    name: "Đại Hàn",
    seasonKey: "winter",
    icon: "term-winter-major-cold.svg",
    animGroup: "sun",
    season: "Mùa Đông • Hành Thủy",
    meaning: "Rét cực điểm — Tiết khí cuối cùng của năm âm lịch, hàn khí đạt đỉnh trước khi mầm xuân trỗi dậy.",
    advice: "Thích hợp tổng kết năm cũ, dọn dẹp nhà cửa đón Tết và giữ ấm vùng cổ, bàn chân.",
    m1: 1, d1: 20, m2: 2, d2: 3,
  },
];

export const TASK_FILTER_META = {
  all: { label: "Tất cả 7 ngày", keywords: [] },
  good: { label: "Ngày Hoàng Đạo", keywords: [] },
  "khai-truong": { label: "Khai trương", keywords: ["khai trương", "nhậm chức"] },
  "ky-ket": { label: "Ký kết • Giao dịch", keywords: ["ký kết", "thương lượng", "giao dịch", "tuyển dụng"] },
  "xuat-hanh": { label: "Xuất hành", keywords: ["xuất hành", "di chuyển"] },
  "cuoi-hoi": { label: "Cưới hỏi", keywords: ["cưới", "giá thú", "đính hôn", "nhập trạch"] },
  "dong-tho": { label: "Động thổ • Xây dựng", keywords: ["động thổ", "xây dựng", "tu tạo", "tu bổ", "sửa kho"] },
  "cau-tai": {
    label: "Cầu tài • Cầu an",
    keywords: ["cầu tài", "cầu an", "cầu phúc", "tế tự", "thu hoạch", "mua tài sản"],
  },
};

export const HERO_SLUGS = new Set([
  "tet-nguyen-dan-mung-1",
  "gio-to-hung-vuong",
  "dai-le-phat-dan",
  "quoc-khanh-viet-nam",
]);

export const HIGHLIGHT_SLUGS = new Set([
  "tet-duong-lich",
  "le-tinh-nhan-valentine",
  "tet-nguyen-tieu",
  "ngay-gia-dinh-viet-nam",
  "dai-le-vu-lan-bao-hieu",
  "nha-giao-viet-nam",
  "tet-dong-chi",
]);

export const DEFAULT_FEATURED_SLUGS = new Set([
  "tet-duong-lich",
  "ong-cong-ong-tao",
  "dem-giao-thua",
  "tet-nguyen-dan-mung-1",
  "tet-nguyen-dan-mung-2",
  "ngay-via-than-tai",
  "tet-nguyen-tieu",
  "quoc-te-phu-nu",
  "tet-thanh-minh",
  "tet-han-thuc",
  "gio-to-hung-vuong",
  "ngay-giai-phong-mien-nam",
  "ngay-quoc-te-lao-dong",
  "ngay-sinh-chu-tich-ho-chi-minh",
  "dai-le-phat-dan",
  "tet-doan-ngo",
  "ngay-thuong-binh-liet-si",
  "dai-le-vu-lan-bao-hieu",
  "quoc-khanh-viet-nam",
  "tet-trung-thu",
  "ngay-phu-nu-viet-nam",
  "nha-giao-viet-nam",
  "ngay-thanh-lap-qdnd-viet-nam",
]);

export const HOLIDAY_GUIDES_MAP = {
  "tet-nguyen-dan-mung-1": {
    majorTag: "Đại Lễ Cổ Truyền",
    customs:
      "Cúng gia tiên sáng Mùng 1, chúc Tết ông bà cha mẹ, mừng tuổi đầu xuân, xuất hành theo hướng Hỷ Thần – Tài Thần và giữ lời nói hòa ái mở vận cả năm.",
    wishes: [
      "Chúc mừng năm mới An Khang Thịnh Vượng, Vạn Sự Như Ý, gia đạo bình an và tài lộc hanh thông!",
      "Đầu xuân năm mới kính chúc ông bà, cha mẹ bách niên giai lão, sức khỏe dồi dào, trọn niềm vui sum vầy!",
      "Chúc năm mới khai xuân đại cát, công danh thuận buồm xuôi gió, tâm an trí sáng suốt bốn mùa!",
    ],
  },
  "tet-duong-lich": {
    majorTag: "Đại Lễ Quốc Gia",
    customs:
      "Tổng kết hành trình năm cũ, thiết lập mục tiêu năm mới, sum họp gia đình và dành thời gian nghỉ ngơi tái tạo năng lượng.",
    wishes: [
      "Happy New Year! Chúc bạn và gia đình một năm mới tràn đầy sức khỏe, may mắn và bứt phá thành công!",
      "Chào đón năm mới Dương lịch với thật nhiều năng lượng tích cực, bình an và vạn sự hanh thông!",
    ],
  },
  "dem-giao-thua": {
    majorTag: "Đêm Trừ Tịch",
    customs:
      "Làm lễ cúng Tất niên chiều cuối năm, lễ cúng Giao thừa ngoài trời và trong nhà đón Tân niên, quây quần bên mâm cơm đoàn viên.",
    wishes: [
      "Khoảnh khắc Giao thừa thiêng liêng, chúc mọi điều muộn phiền khép lại để đón năm mới rực rỡ bình an!",
      "Chúc gia đình mình đêm Tất niên ấm áp sum vầy, bước sang năm mới phúc lộc tràn đầy!",
    ],
  },
  "ong-cong-ong-tao": {
    customs:
      "Lau dọn bàn thờ sạch sẽ, sắm lễ tiễn Táo Quân chầu trời trước giờ Ngọ (11h–13h) ngày 23 tháng Chạp và phóng sinh cá chép nhẹ nhàng nơi sông hồ sạch.",
    wishes: [
      "Nhân ngày 23 tháng Chạp tiễn Ông Công Ông Táo, chúc mỗi mái ấm luôn đỏ lửa yêu thương và sung túc!",
      "Chúc gia đình bạn mùa cuối năm hanh thông, thu vén trọn vẹn để đón xuân mới an lành!",
    ],
  },
  "ngay-via-than-tai": {
    customs:
      "Lau dọn ban thờ Thần Tài – Thổ Địa bằng nước thơm, dâng hương hoa quả tươi vào khung giờ Hoàng Đạo buổi sáng để cầu tài lộc và kỷ luật tích lũy đầu năm.",
    wishes: [
      "Mùng 10 Vía Thần Tài chúc quý đối tác và gia đình khai lộc hồng phát, buôn may bán đắt suốt cả năm!",
      "Chúc ngày Vía Thần Tài đón cát khí dồi dào, công việc kinh doanh thuận lợi, tiền bạc hanh thông!",
    ],
  },
  "tet-nguyen-tieu": {
    customs:
      "Lễ chùa cầu bình an đầu năm, dâng mâm cỗ chay hoặc mặn cúng gia tiên ngày Rằm tháng Giêng và giữ tâm hướng thiện.",
    wishes: [
      "Rằm tháng Giêng trăng tròn viên mãn, kính chúc gia đạo bình an, tâm tịnh phước dày suốt cả năm!",
      "Chúc mùa Tết Nguyên Tiêu an lạc, mọi ước nguyện thiện lành đầu năm đều thành tựu!",
    ],
  },
  "gio-to-hung-vuong": {
    majorTag: "Quốc Lễ Việt Nam",
    customs:
      "Dâng lễ bánh chưng, bánh giầy tưởng nhớ công đức các Vua Hùng dựng nước, hướng về cội nguồn dân tộc và sum họp gia đình.",
    wishes: [
      "Dù ai đi ngược về xuôi, nhớ ngày Giỗ Tổ mùng mười tháng ba — Chúc kỳ nghỉ lễ bình an, ấm áp bên người thân!",
      "Nhân ngày Quốc lễ Giỗ Tổ Hùng Vương, kính chúc mọi gia đình Việt Nam đoàn kết, hưng thịnh và an khang!",
    ],
  },
  "ngay-giai-phong-mien-nam": {
    majorTag: "Đại Lễ Quốc Gia",
    customs:
      "Treo cờ Tổ quốc, tri ân các thế hệ cha anh hy sinh vì hòa bình thống nhất, kết hợp du lịch nghỉ dưỡng và thăm hỏi người thân.",
    wishes: [
      "Mừng đại lễ 30/4 – 1/5! Chúc bạn cùng gia đình kỳ nghỉ lễ thật vui tươi, thượng lộ bình an và tràn đầy năng lượng!",
      "Chúc kỳ nghỉ lễ Thống nhất đất nước ấm áp niềm vui, hạnh phúc bên những người thân yêu!",
    ],
  },
  "dai-le-phat-dan": {
    majorTag: "Đại Lễ Phật Giáo",
    customs:
      "Tham dự nghi lễ Tắm Phật tại tự viện, ăn chay, phóng sinh đúng pháp, làm việc thiện lành và nuôi dưỡng lòng từ bi, trí tuệ.",
    wishes: [
      "Kính mừng Đại lễ Phật Đản Vesak! Chúc quý vị và gia quyến thân tâm thường an lạc, trí tuệ sáng ngời!",
      "Mùa Phật Đản về, cầu chúc muôn nhà bình an, từ bi hỷ xả, cát tường như ý!",
    ],
  },
  "dai-le-vu-lan-bao-hieu": {
    majorTag: "Đại Lễ Báo Hiếu",
    customs:
      "Tham dự lễ Bông hồng cài áo, thăm hỏi chăm sóc cha mẹ ông bà, cúng gia tiên ngày Rằm tháng Bảy và làm việc thiện hồi hướng công đức.",
    wishes: [
      "Mùa Vu Lan Báo Hiếu, kính chúc đấng sinh thành luôn mạnh khỏe, an vui và sống lâu trăm tuổi cùng con cháu!",
      "Chúc mùa Vu Lan ấm áp hiếu đạo, tâm bình an và trọn vẹn yêu thương bên gia đình!",
    ],
  },
  "quoc-khanh-viet-nam": {
    majorTag: "Đại Lễ Quốc Gia",
    customs:
      "Treo cờ Tổ quốc mừng Tết Độc lập 2/9, ôn lại truyền thống lịch sử hào hùng và tận hưởng kỳ nghỉ lễ đoàn viên bên gia đình.",
    wishes: [
      "Chào mừng Quốc khánh 2/9! Chúc bạn và gia đình kỳ nghỉ lễ bình an, ngập tràn niềm vui và hạnh phúc!",
      "Mừng ngày Tết Độc lập, chúc quê hương đất nước ngày càng phồn vinh, mọi nhà ấm no an lạc!",
    ],
  },
  "tet-trung-thu": {
    customs:
      "Bày mâm cỗ trông trăng gồm bánh nướng, bánh dẻo, bưởi, hồng; rước đèn ông sao cho thiếu nhi và quây quần thưởng trà đoàn viên.",
    wishes: [
      "Chúc Tết Trung Thu trăng tròn viên mãn, gia đình sum vầy ấm áp và các bé luôn chăm ngoan, rạng rỡ niềm vui!",
      "Đêm Rằm tháng Tám kính chúc người thân, bạn bè sức khỏe dồi dào, trọn vẹn tình thân!",
    ],
  },
  "nha-giao-viet-nam": {
    customs:
      "Gửi lời tri ân, thăm hỏi các thầy cô giáo đã dạy dỗ, phát huy truyền thống Tôn sư trọng đạo tốt đẹp của dân tộc.",
    wishes: [
      "Nhân ngày Nhà giáo Việt Nam 20/11, kính chúc quý Thầy Cô luôn dồi dào sức khỏe, hạnh phúc và giữ mãi ngọn lửa nhiệt huyết!",
      "Tri ân công ơn Thầy Cô — Chúc Thầy Cô luôn bình an, vững tay chèo trên hành trình gieo chữ trồng người!",
    ],
  },
};

export function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export function toIsoDate(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function dateToIso(dateObj) {
  return toIsoDate(dateObj.getFullYear(), dateObj.getMonth() + 1, dateObj.getDate());
}

export function isSolarLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function normalizeSearchText(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function getMondayOfWeek(dateObj) {
  const res = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const day = res.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  res.setDate(res.getDate() + diff);
  return res;
}

export function getIsoWeekNumber(dateObj) {
  const temp = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  return Math.ceil(((temp - yearStart) / 86400000 + 1) / 7);
}

export function getYearCanChi(year) {
  if (!LunarEngine?.THIEN_CAN || !LunarEngine?.DIA_CHI) return "";
  return `${LunarEngine.THIEN_CAN[((year + 6) % 10 + 10) % 10]} ${
    LunarEngine.DIA_CHI[((year + 8) % 12 + 12) % 12]
  }`;
}

export function getElementFromNapAm(napAmStr) {
  const s = String(napAmStr || "").trim();
  if (s.endsWith("Kim")) return { key: "metal", name: "Kim" };
  if (s.endsWith("Mộc")) return { key: "wood", name: "Mộc" };
  if (s.endsWith("Thủy")) return { key: "water", name: "Thủy" };
  if (s.endsWith("Hỏa")) return { key: "fire", name: "Hỏa" };
  if (s.endsWith("Thổ")) return { key: "earth", name: "Thổ" };
  return { key: "earth", name: "Thổ" };
}

export function getSolarTermMeta(termName) {
  return (
    SOLAR_TERMS_24.find((t) => t.name === termName) ||
    SOLAR_TERMS_24.find((t) => toHolidaySlug(t.name) === toHolidaySlug(termName)) ||
    SOLAR_TERMS_24[0]
  );
}

export function getSolarTermRangeInfo(dd, mm, yy) {
  const code = mm * 100 + dd;
  for (const t of SOLAR_TERMS_24) {
    const c1 = t.m1 * 100 + t.d1;
    const c2 = t.m2 * 100 + t.d2;
    if (c1 <= c2) {
      if (code >= c1 && code <= c2) {
        return {
          ...t,
          start: `${pad2(t.d1)}/${pad2(t.m1)}/${yy}`,
          end: `${pad2(t.d2)}/${pad2(t.m2)}/${yy}`,
        };
      }
    } else if (code >= c1 || code <= c2) {
      const startYear = mm === 1 ? yy - 1 : yy;
      const endYear = mm === 12 ? yy + 1 : yy;
      return {
        ...t,
        start: `${pad2(t.d1)}/${pad2(t.m1)}/${startYear}`,
        end: `${pad2(t.d2)}/${pad2(t.m2)}/${endYear}`,
      };
    }
  }
  return {
    ...SOLAR_TERMS_24[18],
    start: `07/11/${yy}`,
    end: `21/11/${yy}`,
  };
}

export function extractUserProfileMeta(authUser = null, allowLocalStorage = false) {
  let rawUser = authUser && typeof authUser === "object" ? authUser : null;

  if (!rawUser && allowLocalStorage && typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(USER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          rawUser = parsed;
        }
      }
    } catch (_err) {
      // Bỏ qua lỗi localStorage
    }
  }

  if (!rawUser) return null;

  const rawBirth =
    rawUser.birthdate ||
    rawUser.birthDate ||
    (typeof rawUser.dob === "string" ? rawUser.dob.slice(0, 10) : "");

  let elementKey = ELEMENT_VN[rawUser.element] ? rawUser.element : "";
  let chiIdx = -1;
  let yearCanChi = "";

  if (rawBirth && /^\d{4}-\d{2}-\d{2}$/.test(rawBirth)) {
    const [by, bm, bd] = rawBirth.split("-").map(Number);
    if (LunarEngine?.getFullDayInfo) {
      const bInfo = LunarEngine.getFullDayInfo(bd, bm, by);
      chiIdx = bInfo.yearChiIdx;
      yearCanChi = bInfo.yearCanChi || `Tuổi ${CHI_NAMES[chiIdx]}`;
      if (!elementKey && bInfo.yearNapAm) {
        elementKey = getElementFromNapAm(bInfo.yearNapAm).key;
      }
    } else {
      chiIdx = (((by + 8) % 12) + 12) % 12;
      yearCanChi = `Tuổi ${CHI_NAMES[chiIdx]}`;
    }
  }

  if (!elementKey) elementKey = "earth";

  const displayName = String(
    rawUser.fullName || rawUser.name || rawUser.displayName || rawUser.email || "Bạn"
  ).trim();
  const shortName = displayName.split(/\s+/).slice(-2).join(" ") || "Bạn";

  return {
    shortName,
    elementKey,
    elementName: ELEMENT_VN[elementKey] || "Thổ",
    chiIdx,
    chiName: chiIdx >= 0 ? CHI_NAMES[chiIdx] : "",
    yearCanChi,
    birthdate: rawBirth || "",
  };
}

export function resolveCatalogHolidayDateInYear(item, solarYear) {
  const type = item.calendar_type;

  if (type === "solar") {
    const m = Number(item.month);
    const d = Number(item.day);
    if (!m || !d || d > new Date(solarYear, m, 0).getDate()) return null;
    return { sYear: solarYear, sMonth: m, sDay: d };
  }

  if (type === "nth_weekday" && item.rule) {
    const m = Number(item.month);
    const firstDay = new Date(solarYear, m - 1, 1);
    const offset = (Number(item.rule.weekday) - firstDay.getDay() + 7) % 7;
    const day = 1 + offset + (Math.max(1, Number(item.rule.nth)) - 1) * 7;
    if (day > new Date(solarYear, m, 0).getDate()) return null;
    return { sYear: solarYear, sMonth: m, sDay: day };
  }

  if (type === "solar_term") {
    const targetSlug = item.rule?.slug || "";
    if (!targetSlug) {
      return item.month && item.day
        ? { sYear: solarYear, sMonth: Number(item.month), sDay: Number(item.day) }
        : null;
    }
    const mStart = item.month ? Math.max(1, Number(item.month) - 1) : 1;
    const mEnd = item.month ? Math.min(12, Number(item.month) + 1) : 12;
    let prevSlug = "";

    for (let m = mStart; m <= mEnd; m += 1) {
      const maxD = new Date(solarYear, m, 0).getDate();
      for (let d = 1; d <= maxD; d += 1) {
        const curSlug = toHolidaySlug(LunarEngine.getFullDayInfo(d, m, solarYear).solarTerm);
        if (curSlug === targetSlug && prevSlug && prevSlug !== targetSlug) {
          return { sYear: solarYear, sMonth: m, sDay: d };
        }
        prevSlug = curSlug;
      }
    }
    return item.month && item.day
      ? { sYear: solarYear, sMonth: Number(item.month), sDay: Number(item.day) }
      : null;
  }

  if (type === "lunar" && LunarEngine?.convertLunar2Solar) {
    if (item.rule?.type === "last_day_of_lunar_year") {
      const tet = LunarEngine.convertLunar2Solar(1, 1, solarYear, 0);
      if (tet && tet.sDay > 0) {
        const eve = new Date(tet.sYear, tet.sMonth - 1, tet.sDay - 1);
        return {
          sYear: eve.getFullYear(),
          sMonth: eve.getMonth() + 1,
          sDay: eve.getDate(),
        };
      }
      return null;
    }

    if (item.rule?.type === "last_day_of_lunar_month") {
      const lMonth = Number(item.month);
      const nextM = lMonth === 12 ? 1 : lMonth + 1;
      for (const lYear of [solarYear, solarYear - 1]) {
        const nextStart = LunarEngine.convertLunar2Solar(
          1,
          nextM,
          lMonth === 12 ? lYear + 1 : lYear,
          0
        );
        if (nextStart && nextStart.sDay > 0) {
          const lastDate = new Date(
            nextStart.sYear,
            nextStart.sMonth - 1,
            nextStart.sDay - 1
          );
          if (lastDate.getFullYear() === solarYear) {
            return {
              sYear: lastDate.getFullYear(),
              sMonth: lastDate.getMonth() + 1,
              sDay: lastDate.getDate(),
            };
          }
        }
      }
      return null;
    }

    const lMonth = Number(item.month);
    const lDay = Number(item.day);
    if (!lMonth || !lDay) return null;

    const tryYears = lMonth >= 11 ? [solarYear - 1, solarYear] : [solarYear, solarYear - 1];
    for (const lYear of tryYears) {
      const conv = LunarEngine.convertLunar2Solar(lDay, lMonth, lYear, 0);
      if (conv && conv.sDay > 0 && conv.sYear === solarYear) {
        return conv;
      }
    }
  }

  return null;
}
