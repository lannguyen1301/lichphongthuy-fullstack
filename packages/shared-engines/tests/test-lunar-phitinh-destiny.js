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

  // 7. 4 mốc lịch sử lệch lịch Âm Việt Nam (UTC+7) so với Trung Quốc (UTC+8)
  const vnVsCnDivergenceCases = [
    {
      iso: "1985-01-21",
      vn: { day: 1, month: 1, year: 1985, leap: 0 }, // Mùng 1 Tết Ất Sửu VN (sớm hơn TQ 1 tháng)
      cn: { day: 1, month: 12, year: 1984, leap: 0 },
    },
    {
      iso: "2007-02-17",
      vn: { day: 1, month: 1, year: 2007, leap: 0 }, // Mùng 1 Tết Đinh Hợi VN (TQ là 30/12/2006)
      cn: { day: 30, month: 12, year: 2006, leap: 0 },
    },
    {
      iso: "2020-12-14",
      vn: { day: 1, month: 11, year: 2020, leap: 0 }, // Mùng 1/11 Canh Tý VN (TQ là 30/10/2020)
      cn: { day: 30, month: 10, year: 2020, leap: 0 },
    },
    {
      iso: "2030-02-02",
      vn: { day: 1, month: 1, year: 2030, leap: 0 }, // Mùng 1 Tết Canh Tuất VN (TQ là 30/12/2029)
      cn: { day: 30, month: 12, year: 2029, leap: 0 },
    },
  ];

  for (const tc of vnVsCnDivergenceCases) {
    const [sy, sm, sd] = tc.iso.split("-").map(Number);
    const vnRes = LunarEngine.convertSolar2Lunar(sd, sm, sy, 7);
    const cnRes = LunarEngine.convertSolar2Lunar(sd, sm, sy, 8);
    const vnlRef = vnLunar.getLunarDate(sd, sm, sy);

    assert.strictEqual(vnRes.lunarDay, tc.vn.day, `VN ngày ÂL sai tại ${tc.iso}`);
    assert.strictEqual(vnRes.lunarMonth, tc.vn.month, `VN tháng ÂL sai tại ${tc.iso}`);
    assert.strictEqual(vnRes.lunarYear, tc.vn.year, `VN năm ÂL sai tại ${tc.iso}`);
    assert.strictEqual(vnRes.lunarLeap, tc.vn.leap, `VN nhuận ÂL sai tại ${tc.iso}`);

    assert.strictEqual(vnRes.lunarDay, vnlRef.day, `Lệch @dqcai/vn-lunar tại ${tc.iso}`);
    assert.strictEqual(vnRes.lunarMonth, vnlRef.month, `Lệch @dqcai/vn-lunar tại ${tc.iso}`);
    assert.strictEqual(vnRes.lunarYear, vnlRef.year, `Lệch @dqcai/vn-lunar tại ${tc.iso}`);

    assert.strictEqual(cnRes.lunarDay, tc.cn.day, `Đối chứng UTC+8 ngày ÂL sai tại ${tc.iso}`);
    assert.strictEqual(cnRes.lunarMonth, tc.cn.month, `Đối chứng UTC+8 tháng ÂL sai tại ${tc.iso}`);
    assert.strictEqual(cnRes.lunarYear, tc.cn.year, `Đối chứng UTC+8 năm ÂL sai tại ${tc.iso}`);

    const roundTrip = LunarEngine.convertLunar2Solar(tc.vn.day, tc.vn.month, tc.vn.year, tc.vn.leap, 7);
    assert.deepStrictEqual(
      roundTrip,
      { sDay: sd, sMonth: sm, sYear: sy },
      `Đổi ngược Lunar->Solar lệch tại ${tc.iso}`
    );
  }

  // 8. [qa-2] DestinyEngine quanh mốc Lập Xuân 04/02/2027 08:46 +07:00
  const lxBefore0840 = DestinyEngine.buildDestinyProfile({
    birthDate: "2027-02-04",
    birthHour: 8,
    birthMinute: 40,
    gender: "male",
  });
  const lxBefore0845 = DestinyEngine.buildDestinyProfile({
    birthDate: new Date("2027-02-04T08:45:00+07:00"),
    gender: "male",
  });
  const lxBeforeKeyThin = DestinyEngine.buildDestinyProfile({
    birthDate: "2027-02-04",
    birthHourKnown: true,
    birthHourKey: "thin",
    gender: "male",
  });
  const phiTinh0840 = PhiTinhEngine.buildTimeChart({ year: 2027, month: 2, day: 4 }, 8, 40);

  assert.strictEqual(lxBefore0840.pillars.year.label, "Bính Ngọ", "04/02/2027 08:40 (trước Lập Xuân 08:46) phải giữ năm Bính Ngọ");
  assert.strictEqual(lxBefore0840.yearCanChi, "Bính Ngọ");
  assert.strictEqual(lxBefore0840.pillars.month.label, "Tân Sửu", "Trước Lập Xuân phải giữ tháng Tân Sửu");
  assert.strictEqual(lxBefore0840.pillars.day.label, "Giáp Dần");
  assert.strictEqual(lxBefore0840.pillars.hour.label, "Mậu Thìn", "08:40 GMT+7 phải giữ giờ Mậu Thìn");
  assert.deepStrictEqual(lxBefore0840.lunar, { year: 2026, month: 12, day: 28, isLeap: false });
  assert.strictEqual(lxBefore0840.pillars.year.label, phiTinh0840.pillars.year, "DestinyEngine và PhiTinhEngine phải đồng bộ năm Bính Ngọ lúc 08:40");
  assert.strictEqual(lxBefore0845.pillars.year.label, "Bính Ngọ", "04/02/2027 08:45 (1 phút trước Lập Xuân) vẫn phải là Bính Ngọ");
  assert.strictEqual(lxBeforeKeyThin.pillars.year.label, "Bính Ngọ", "birthHourKey='thin' (08:00) trước 08:46 vẫn là Bính Ngọ");

  const lxAt0846 = DestinyEngine.buildDestinyProfile({
    birthDate: "2027-02-04",
    birthHour: 8,
    birthMinute: 46,
    gender: "male",
  });
  const lxAt0846Date = DestinyEngine.buildDestinyProfile({
    birthDate: new Date("2027-02-04T08:46:00+07:00"),
    gender: "male",
  });
  const lxAfterKeyTy = DestinyEngine.buildDestinyProfile({
    birthDate: "2027-02-04",
    birthHourKnown: true,
    birthHourKey: "ty_snake",
    gender: "male",
  });
  const phiTinh0846 = PhiTinhEngine.buildTimeChart({ year: 2027, month: 2, day: 4 }, 8, 46);

  assert.strictEqual(lxAt0846.pillars.year.label, "Đinh Mùi", "Từ 04/02/2027 08:46 trở đi phải chuyển sang năm Đinh Mùi");
  assert.strictEqual(lxAt0846.yearCanChi, "Đinh Mùi");
  assert.strictEqual(lxAt0846.pillars.month.label, "Nhâm Dần", "Từ Lập Xuân 08:46 phải chuyển sang tháng Nhâm Dần");
  assert.strictEqual(lxAt0846.pillars.day.label, "Giáp Dần");
  assert.strictEqual(lxAt0846.pillars.hour.label, "Mậu Thìn", "08:46 GMT+7 vẫn thuộc giờ Mậu Thìn");
  assert.strictEqual(lxAt0846.pillars.year.label, phiTinh0846.pillars.year, "DestinyEngine và PhiTinhEngine phải đồng bộ năm Đinh Mùi lúc 08:46");
  assert.strictEqual(lxAt0846Date.pillars.year.label, "Đinh Mùi", "Date object tại 08:46+07:00 dưới TZ=UTC phải chuyển sang Đinh Mùi");
  assert.strictEqual(lxAfterKeyTy.pillars.year.label, "Đinh Mùi", "birthHourKey='ty_snake' (10:00) sau 08:46 phải là Đinh Mùi");

  // 9. [db-1] LunarEngine.convertLunar2Solar(30, 12, 2026, 0) (tháng Chạp Bính Ngọ thiếu 29 ngày)
  assert.strictEqual(LunarEngine.getLunarMonthDays(12, 2026, 0), 29, "Tháng 12/2026 ÂL phải là tháng thiếu 29 ngày");
  assert.strictEqual(LunarEngine.getLunarMonthDays(1, 2027, 0), 30, "Tháng 01/2027 ÂL phải là tháng đủ 30 ngày");

  const chap29 = LunarEngine.convertLunar2Solar(29, 12, 2026, 0);
  assert.deepStrictEqual(chap29, { sDay: 5, sMonth: 2, sYear: 2027 }, "29/12/2026 ÂL phải là 05/02/2027 DL");

  const chap30Clamped = LunarEngine.convertLunar2Solar(30, 12, 2026, 0);
  assert.strictEqual(chap30Clamped.sDay, 5, "30/12/2026 ÂL không được tràn sang 06/02/2027 (Mùng 1 Tết)");
  assert.strictEqual(chap30Clamped.sMonth, 2);
  assert.strictEqual(chap30Clamped.sYear, 2027);
  assert.strictEqual(chap30Clamped.clamped, true, "Phải đánh dấu clamped: true khi kẹp 30 -> 29 ở tháng thiếu");
  assert.strictEqual(chap30Clamped.effectiveLunarDay, 29);
  assert.strictEqual(chap30Clamped.monthDays, 29);

  const chap30Strict = LunarEngine.convertLunar2Solar(30, 12, 2026, 0, 7, { strict: true });
  assert.deepStrictEqual(chap30Strict, { sDay: 0, sMonth: 0, sYear: 0 }, "Chế độ strict phải từ chối ngày 30 của tháng thiếu");
  const chap30NoClamp = LunarEngine.convertLunar2Solar(30, 12, 2026, 0, { clamp: false });
  assert.deepStrictEqual(chap30NoClamp, { sDay: 0, sMonth: 0, sYear: 0 }, "Tùy chọn clamp:false phải trả sentinel 0/0/0");

  const gieng30Valid = LunarEngine.convertLunar2Solar(30, 1, 2027, 0);
  assert.deepStrictEqual(gieng30Valid, { sDay: 7, sMonth: 3, sYear: 2027 }, "Tháng đủ 30 ngày phải giữ nguyên kết quả chuẩn không gắn clamped");

  // 10. Đồng bộ entry Browser ESM (browser.mjs) với Node CJS (index.js) dưới TZ=UTC
  const browserEntry = await import("../browser.mjs");
  await browserEntry.ensureEnginesReadyAsync();
  const browserKyMon = browserEntry.KyMonEngine.buildChart(new Date("2026-12-22T04:00:00+07:00"));
  assert.strictEqual(browserKyMon.isYangDun, true, "browser.mjs KyMonEngine phải chuyển Dương Độn sau Đông Chí dưới TZ=UTC");
  const browserDestiny = browserEntry.DestinyEngine.buildDestinyProfile({
    birthDate: "2027-02-04",
    birthHour: 8,
    birthMinute: 40,
  });
  assert.strictEqual(browserDestiny.pillars.year.label, "Bính Ngọ", "browser.mjs DestinyEngine phải giữ Bính Ngọ trước 08:46");
  const browserLunar = browserEntry.LunarEngine.convertLunar2Solar(30, 12, 2026, 0);
  assert.strictEqual(browserLunar.sDay, 5, "browser.mjs LunarEngine phải kẹp 30/12/2026 ÂL về 05/02/2027");
  assert.strictEqual(browserLunar.clamped, true);

  // 11. Ca biên Đợt 5: Giao năm Dương/Âm, Tháng nhuận 2023/2025, Giờ Tý sớm/muộn & Ngày không hợp lệ
  // 11a. Giao năm Dương / Âm: 13/01/1987 DL = 14/12/1986 ÂL (Bính Dần)
  const jan1987 = LunarEngine.convertSolar2Lunar(13, 1, 1987, 7);
  assert.strictEqual(jan1987.lunarDay, 14, "13/01/1987 DL phải là 14/12/1986 ÂL");
  assert.strictEqual(jan1987.lunarMonth, 12);
  assert.strictEqual(jan1987.lunarYear, 1986);
  assert.strictEqual(jan1987.lunarLeap, 0);
  const jan1987Full = LunarEngine.getFullDayInfo(13, 1, 1987, 12);
  assert.strictEqual(jan1987Full.yearCanChi, "Bính Dần", "13/01/1987 DL phải mang năm Âm lịch Bính Dần");

  // 11b. Tháng nhuận Âm lịch: 2023 nhuận tháng 2, 2025 nhuận tháng 6
  assert.strictEqual(LunarEngine.getLunarMonthDays(2, 2023, 1), 29, "Năm 2023 có tháng 2 nhuận (29 ngày)");
  const leap2023Solar = LunarEngine.convertLunar2Solar(15, 2, 2023, 1);
  assert.deepStrictEqual(leap2023Solar, { sDay: 5, sMonth: 4, sYear: 2023 }, "15/02 nhuận 2023 ÂL = 05/04/2023 DL");
  const leap2023Back = LunarEngine.convertSolar2Lunar(5, 4, 2023, 7);
  assert.strictEqual(leap2023Back.lunarLeap, 1);
  assert.strictEqual(leap2023Back.lunarMonth, 2);

  assert.strictEqual(LunarEngine.getLunarMonthDays(6, 2025, 1), 29, "Năm 2025 có tháng 6 nhuận (29 ngày)");
  const leap2025Solar = LunarEngine.convertLunar2Solar(15, 6, 2025, 1);
  assert.deepStrictEqual(leap2025Solar, { sDay: 8, sMonth: 8, sYear: 2025 }, "15/06 nhuận 2025 ÂL = 08/08/2025 DL");
  const leap2025Back = LunarEngine.convertSolar2Lunar(8, 8, 2025, 7);
  assert.strictEqual(leap2025Back.lunarLeap, 1);
  assert.strictEqual(leap2025Back.lunarMonth, 6);
  assert.strictEqual(LunarEngine.getLunarMonthDays(6, 2024, 1), 0, "Năm 2024 không có tháng 6 nhuận");

  // 11c. Giờ Tý sớm (00:00-00:59) vs Giờ Tý muộn (23:00-23:59) & chuẩn hóa getBranchIndexFromHour
  assert.strictEqual(LunarEngine.getBranchIndexFromHour(0), 0);
  assert.strictEqual(LunarEngine.getBranchIndexFromHour(0.5), 0);
  assert.strictEqual(LunarEngine.getBranchIndexFromHour(23), 0);
  assert.strictEqual(LunarEngine.getBranchIndexFromHour(23.5), 0, "23:30 phải về Chi Tý (0), không tràn thành 12");
  assert.strictEqual(LunarEngine.getBranchIndexFromHour(-3), 11, "Giờ âm phải chuẩn hóa modulo 24 về chỉ số hợp lệ");
  assert.strictEqual(LunarEngine.getBranchIndexFromHour(Number.NaN), 0, "NaN phải fallback an toàn về 0");

  const earlyTy = DestinyEngine.buildDestinyProfile({
    birthDate: "2026-06-15",
    birthHour: 0,
    birthMinute: 30,
    gender: "male",
  });
  const lateTy = DestinyEngine.buildDestinyProfile({
    birthDate: "2026-06-15",
    birthHour: 23,
    birthMinute: 30,
    gender: "male",
  });
  const nextEarlyTy = DestinyEngine.buildDestinyProfile({
    birthDate: "2026-06-16",
    birthHour: 0,
    birthMinute: 30,
    gender: "male",
  });
  assert.strictEqual(earlyTy.pillars.day.label, "Canh Thân");
  assert.strictEqual(earlyTy.pillars.hour.label, "Bính Tý", "00:30 (Tý sớm ngày Canh Thân) là giờ Bính Tý");
  assert.strictEqual(lateTy.pillars.day.label, "Canh Thân", "23:30 (Tý muộn Sect 2) giữ Trụ Ngày Canh Thân");
  assert.strictEqual(lateTy.pillars.hour.label, "Mậu Tý", "23:30 (Tý muộn) khởi Can Giờ theo ngày hôm sau (Tân -> Mậu Tý)");
  assert.strictEqual(nextEarlyTy.pillars.day.label, "Tân Dậu");
  assert.strictEqual(nextEarlyTy.pillars.hour.label, "Mậu Tý");

  // 11d. Ngày không hợp lệ (30/02, 31/04, NaN, ngoài biên) -> không trả NaN hay crash
  assert.strictEqual(LunarEngine.isValidSolarDate(30, 2, 2025), false);
  assert.strictEqual(LunarEngine.isValidSolarDate(31, 4, 2025), false);
  assert.strictEqual(LunarEngine.isValidSolarDate(29, 2, 2024), true);
  assert.strictEqual(LunarEngine.isValidSolarDate(29, 2, 2025), false);

  const invalidFeb30 = LunarEngine.convertSolar2Lunar(30, 2, 2025, 7);
  assert.strictEqual(invalidFeb30.invalid, true);
  assert.strictEqual(invalidFeb30.lunarDay, 0);
  const invalidApr31 = LunarEngine.convertSolar2Lunar(31, 4, 2025, 7);
  assert.strictEqual(invalidApr31.invalid, true);

  const safeFullFeb30 = LunarEngine.getFullDayInfo(30, 2, 2025, 12);
  assert.strictEqual(safeFullFeb30.clamped, true);
  assert.strictEqual(safeFullFeb30.sDay, 28, "getFullDayInfo(30, 2, 2025) phải kẹp gọn về 28/02/2025");
  assert.strictEqual(Number.isNaN(safeFullFeb30.lunarDay), false);

  const safeFullNan = LunarEngine.getFullDayInfo(Number.NaN, Number.NaN, Number.NaN, Number.NaN);
  assert.strictEqual(safeFullNan.clamped, true);
  assert.strictEqual(Number.isNaN(safeFullNan.lunarDay), false);
  assert.strictEqual(typeof safeFullNan.dayCanChi, "string");
  assert(!safeFullNan.dayCanChi.includes("undefined"), "Không được xuất 'undefined' khi đầu vào NaN");

  assert.strictEqual(DestinyEngine.buildDestinyProfile({ birthDate: "2025-02-30" }), null);
  assert.strictEqual(DestinyEngine.buildDestinyProfile({ birthDate: "2025-04-31" }), null);
  assert.strictEqual(DestinyEngine.buildDestinyProfile({ birthDate: "0000-01-01" }), null);

  console.log("PASS 11/11 nhóm kiểm thử LunarEngine • PhiTinhEngine • DestinyEngine (CJS & Browser ESM)!");
}

runTests().catch((err) => {
  console.error("KIỂM THỬ THẤT BẠI:", err);
  process.exit(1);
});
