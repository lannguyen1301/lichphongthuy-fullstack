/**
 * Bộ kiểm thử Node.js cho LunarEngine, PhiTinhEngine (UMD không window/localStorage),
 * DestinyEngine (lunar-javascript + @dqcai/vn-lunar) và tích hợp SimEngine.
 */
const assert = require("assert");
const {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  PhiTinhEngine,
  DestinyEngine,
  LunarJs,
  loadVnLunar,
  ensureEnginesReady,
} = require("../index.js");

async function runTests() {
  console.log("=== BẮT ĐẦU KIỂM THỬ LunarEngine • PhiTinhEngine • DestinyEngine ===");

  // 1. Môi trường Node.js thuần không có window / localStorage mà nạp và khởi tạo không lỗi
  assert.strictEqual(typeof window, "undefined", "Test phải chạy trên Node.js không có window");
  assert.strictEqual(typeof localStorage, "undefined", "Test phải chạy trên Node.js không có localStorage");

  ensureEnginesReady();
  assert.strictEqual(SimEngine.isReady(), true);
  assert.strictEqual(KyMonEngine.isReady(), true);
  assert.strictEqual(PhiTinhEngine.isReady(), true);

  // 2. Đối chiếu LunarEngine (GMT+7) với @dqcai/vn-lunar
  const vnLunar = await loadVnLunar();
  assert.strictEqual(typeof vnLunar.getLunarDate, "function");
  const sampleDates = [
    [18, 6, 1994],
    [10, 2, 2024], // Mùng 1 Tết Giáp Thìn
    [17, 2, 2026], // Mùng 1 Tết Bính Ngọ
    [26, 12, 2026],
  ];
  for (const [d, m, y] of sampleDates) {
    const a = LunarEngine.convertSolar2Lunar(d, m, y, 7);
    const b = vnLunar.getLunarDate(d, m, y);
    assert.strictEqual(a.lunarDay, b.day, `Ngày ÂL lệch tại ${d}/${m}/${y}`);
    assert.strictEqual(a.lunarMonth, b.month, `Tháng ÂL lệch tại ${d}/${m}/${y}`);
    assert.strictEqual(a.lunarYear, b.year, `Năm ÂL lệch tại ${d}/${m}/${y}`);
    assert.strictEqual(Boolean(a.lunarLeap), Boolean(b.leap), `Tháng nhuận lệch tại ${d}/${m}/${y}`);
  }

  // 3. Kiểm thử PhiTinhEngine Chế độ 1 (Thời Không Phi Tinh 4 lớp) độc lập timezone bằng plain object
  const timeChartGuest = PhiTinhEngine.buildTimeChart(
    { year: 2026, month: 12, day: 26 },
    9,
    30,
    null,
    { year: true, month: true, day: true, hour: true }
  );
  assert.strictEqual(timeChartGuest.cells.length, 9, "Thời Không Phi Tinh phải đủ 9 cung");
  assert.strictEqual(timeChartGuest.userCungPhi, null, "Khách không truyền profile trên Node.js phải trả userCungPhi = null");
  assert(timeChartGuest.quickActions.wealth && timeChartGuest.quickActions.study && timeChartGuest.quickActions.danger);
  assert.strictEqual(timeChartGuest.centers.year, 1, "Năm 2026 Bính Ngọ phải có Niên Tinh Nhất Bạch (1) nhập Trung");

  // 4. Kiểm thử PhiTinhEngine cá nhân hóa Cung Phi (xử lý chuẩn cả ngày sinh trước Tết Âm lịch)
  // Nam sinh 25/01/1995 Dương lịch -> vẫn thuộc năm Giáp Tuất 1994 Âm lịch (1+9+9+4=23->5; nam: (11-5)%9 = 6 Càn Tây Tứ Mệnh)
  const cungPhiBeforeTet = PhiTinhEngine.computeCungPhi({
    fullName: "Nam Trước Tết",
    birthDate: "1995-01-25",
    gender: "male",
  });
  assert(cungPhiBeforeTet, "Phải tính được Cung Phi");
  assert.strictEqual(cungPhiBeforeTet.lunarYear, 1994, "25/01/1995 DL phải quy về năm ÂL 1994");
  assert.strictEqual(cungPhiBeforeTet.quai, "Càn", "Nam 1994 ÂL phải thuộc cung Càn");
  assert.strictEqual(cungPhiBeforeTet.group, "Tây Tứ Mệnh");

  const timeChartPersonal = PhiTinhEngine.buildTimeChart(
    { year: 2026, month: 12, day: 26 },
    9,
    30,
    null,
    { year: true, month: true, day: true, hour: true },
    { userProfile: { fullName: "Nguyễn Minh An", birthDate: "1994-06-18", gender: "male" } }
  );
  assert(timeChartPersonal.userCungPhi && timeChartPersonal.userCungPhi.quai === "Càn");
  assert.strictEqual(
    timeChartPersonal.cells.filter((c) => c.isUserGoodDir).length,
    4,
    "Phải đánh dấu đúng 4 hướng tốt Bát Trạch trên cửu cung"
  );

  // 5. Kiểm thử PhiTinhEngine Chế độ 2 (Tinh Bàn Nhà Ở Vận 9: Hạ Quái vs Thế Quái Kiêm hướng)
  const houseHaQuai = PhiTinhEngine.buildHouseChart({
    period: 9,
    degree: 180, // Chính Ngọ (Tọa Tý Hướng Ngọ)
    useSubstitute: "auto",
    annualYear: 2026,
    userProfile: { fullName: "Chủ Nhà", birthDate: "1994-06-18", gender: "male" },
  });
  assert.strictEqual(houseHaQuai.isSubstitute, false, "180° tâm sơn Ngọ phải là Hạ Quái");
  assert.strictEqual(houseHaQuai.cells.length, 9);
  assert.strictEqual(houseHaQuai.resolved.facing.name, "Ngọ");
  assert.strictEqual(houseHaQuai.resolved.sitting.name, "Tý");

  const houseTheQuai = PhiTinhEngine.buildHouseChart({
    period: 9,
    degree: 185.5, // Lệch > 3° khỏi tâm Ngọ -> Kiêm hướng -> Thế Quái khi auto
    useSubstitute: "auto",
    annualYear: 2026,
  });
  assert.strictEqual(houseTheQuai.resolved.isKiem, true);
  assert.strictEqual(houseTheQuai.isSubstitute, true, "Lệch > 3° với auto phải bật Thế Quái");

  // 6. Kiểm thử DestinyEngine (kết nối lunar-javascript + Dụng Thần Bát Tự + SimEngine)
  assert(LunarJs && LunarJs.Solar, "lunar-javascript phải được nạp thành công");
  const destiny = DestinyEngine.buildDestinyProfile({
    fullName: "Nguyễn Minh An",
    birthDate: "1994-06-18",
    birthHourKnown: true,
    birthHourKey: "mao",
    gender: "male",
  });
  assert(destiny, "Phải dựng được hồ sơ bản mệnh Bát Tự");
  assert.strictEqual(destiny.pillars.year.label, "Giáp Tuất");
  assert.strictEqual(destiny.pillars.month.label, "Canh Ngọ");
  assert.strictEqual(destiny.pillars.day.label, "Ất Hợi");
  assert.strictEqual(destiny.pillars.hour.label, "Kỷ Mão");
  assert.strictEqual(destiny.menhElement, "fire", "Giáp Tuất Sơn Đầu Hỏa -> menhElement = fire");
  assert(["wood", "fire", "earth", "metal", "water"].includes(destiny.simUserProfile.dungThan));
  assert(["wood", "fire", "earth", "metal", "water"].includes(destiny.simUserProfile.hyThan));
  assert(["wood", "fire", "earth", "metal", "water"].includes(destiny.simUserProfile.kyThan));

  // Trường hợp không rõ giờ sinh -> trụ giờ = null, vẫn tính đủ 3 trụ & simUserProfile
  const destinyNoHour = DestinyEngine.buildDestinyProfile({
    birthDate: "1996-09-22",
    birthHourKnown: false,
    birthHourKey: null,
    gender: "female",
  });
  assert(destinyNoHour && destinyNoHour.pillars.hour === null);
  assert(destinyNoHour.cungPhi && destinyNoHour.cungPhi.quai === "Khôn", "Nữ 1996 Bính Tý cung Khôn");

  // Đưa simUserProfile vào SimEngine -> chấm đủ thang 100
  const simWithDestiny = SimEngine.analyzePhone("0914681913", {
    userProfile: destiny.simUserProfile,
  });
  assert.strictEqual(simWithDestiny.valid, true);
  assert.strictEqual(simWithDestiny.rawMax, 100);
  assert.strictEqual(simWithDestiny.layers.nguHanh.hasProfile, true);

  console.log("PASS 6/6 nhóm kiểm thử LunarEngine • PhiTinhEngine • DestinyEngine!");
}

runTests().catch((err) => {
  console.error("KIỂM THỬ THẤT BẠI:", err);
  process.exit(1);
});
