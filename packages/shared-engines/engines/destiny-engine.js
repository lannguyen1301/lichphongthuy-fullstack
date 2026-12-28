/**
 * DestinyEngine - Lõi tổng hợp Bản Mệnh Bát Tự & Cung Phi Bát Trạch (UMD: Node.js & Browser)
 * - Sử dụng `lunar-javascript` (Solar -> Lunar -> EightChar chuẩn Tiết Khí) kết hợp
 *   `LunarEngine` (Âm lịch VN GMT+7, Nạp Âm) và `PhiTinhEngine` (Cung Phi Bát Trạch).
 * - Đảm bảo nguyên tắc Deterministic First: chuyển đổi { birthDate, birthHourKnown, birthHourKey, gender }
 *   thành hồ sơ chuẩn { dungThan, hyThan, kyThan, menhElement } cho SimEngine và { cungPhi } cho PhiTinhEngine
 *   mà không phải viết lặp bất kỳ công thức huyền học nào ở tầng Backend hay Frontend.
 */
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        let lunarJs = null;
        try {
            lunarJs = require("lunar-javascript");
        } catch (_err) {
            lunarJs = null;
        }
        const lunarEngine = require("./lunar-engine.js");
        const phitinhEngine = require("./phitinh-engine.js");
        const kymonEngine = require("./kymon-engine.js");
        const exported = factory(lunarJs, lunarEngine, phitinhEngine, kymonEngine);
        module.exports = exported;
        if (typeof window !== "undefined") {
            window.DestinyEngine = exported;
        }
    } else if (typeof define === "function" && define.amd) {
        define(["./lunar-engine", "./phitinh-engine", "./kymon-engine"], function (le, pe, ke) {
            return factory(null, le, pe, ke);
        });
    } else if (root) {
        root.DestinyEngine = factory(
            root.Lunar && root.Solar ? root : null,
            root.LunarEngine || null,
            root.PhiTinhEngine || null,
            root.KyMonEngine || null
        );
    }
})(
    typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : this,
    function (lunarJs, LunarEngine, PhiTinhEngine, KyMonEngine) {
        "use strict";

        const ELEMENTS_VI = {
            wood: "Mộc",
            fire: "Hỏa",
            earth: "Thổ",
            metal: "Kim",
            water: "Thủy",
        };

        // Ngũ Hành tương sinh (A sinh B) & tương khắc (A khắc B)
        const GEN_MAP = {
            wood: "fire",
            fire: "earth",
            earth: "metal",
            metal: "water",
            water: "wood",
        };

        const GEN_BY_MAP = {
            fire: "wood",
            earth: "fire",
            metal: "earth",
            water: "metal",
            wood: "water",
        };

        const CTRL_MAP = {
            wood: "earth",
            earth: "water",
            water: "fire",
            fire: "metal",
            metal: "wood",
        };

        const CTRL_BY_MAP = {
            earth: "wood",
            water: "earth",
            fire: "water",
            metal: "fire",
            wood: "metal",
        };

        // Bảng quy đổi 12 birthHourKey chuẩn sang giờ đại diện trong ngày (0..22)
        // Riêng "ty" dùng 00:00 (Tý sớm) để giữ đúng ngày Dương lịch người dùng chọn
        const BIRTH_HOUR_KEY_TO_HOUR24 = {
            ty: 0,
            suu: 2,
            dan: 4,
            mao: 6,
            thin: 8,
            ty_snake: 10,
            ngo: 12,
            mui: 14,
            than: 16,
            dau: 18,
            tuat: 20,
            hoi: 22,
        };

        const HAN_CAN_TO_VI = {
            甲: { vi: "Giáp", idx: 0, element: "wood" },
            乙: { vi: "Ất", idx: 1, element: "wood" },
            丙: { vi: "Bính", idx: 2, element: "fire" },
            丁: { vi: "Đinh", idx: 3, element: "fire" },
            戊: { vi: "Mậu", idx: 4, element: "earth" },
            己: { vi: "Kỷ", idx: 5, element: "earth" },
            庚: { vi: "Canh", idx: 6, element: "metal" },
            辛: { vi: "Tân", idx: 7, element: "metal" },
            壬: { vi: "Nhâm", idx: 8, element: "water" },
            癸: { vi: "Quý", idx: 9, element: "water" },
        };

        const HAN_CHI_TO_VI = {
            子: { vi: "Tý", idx: 0, element: "water" },
            丑: { vi: "Sửu", idx: 1, element: "earth" },
            寅: { vi: "Dần", idx: 2, element: "wood" },
            卯: { vi: "Mão", idx: 3, element: "wood" },
            辰: { vi: "Thìn", idx: 4, element: "earth" },
            巳: { vi: "Tỵ", idx: 5, element: "fire" },
            午: { vi: "Ngọ", idx: 6, element: "fire" },
            未: { vi: "Mùi", idx: 7, element: "earth" },
            申: { vi: "Thân", idx: 8, element: "metal" },
            酉: { vi: "Dậu", idx: 9, element: "metal" },
            戌: { vi: "Tuất", idx: 10, element: "earth" },
            亥: { vi: "Hợi", idx: 11, element: "water" },
        };

        const CAN_ELEMENTS_BY_IDX = [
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

        const CHI_ELEMENTS_BY_IDX = [
            "water",
            "earth",
            "wood",
            "wood",
            "earth",
            "fire",
            "fire",
            "earth",
            "metal",
            "metal",
            "earth",
            "water",
        ];

        const VN_TZ_OFFSET_MS = 7 * 3600000;

        const BIRTH_HOUR_KEYS_BY_BRANCH = [
            "ty",
            "suu",
            "dan",
            "mao",
            "thin",
            "ty_snake",
            "ngo",
            "mui",
            "than",
            "dau",
            "tuat",
            "hoi",
        ];

        function isDateObject(val) {
            return val instanceof Date || Object.prototype.toString.call(val) === "[object Date]";
        }

        function hour24ToBirthHourKey(hour24) {
            const h = ((Number(hour24) % 24) + 24) % 24;
            const branchIdx = Math.floor(((h + 1) % 24) / 2);
            return BIRTH_HOUR_KEYS_BY_BRANCH[branchIdx] || "ngo";
        }

        function isValidCalendarDate(year, month, day) {
            if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
                return false;
            }
            if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
                return false;
            }
            const probe = new Date(Date.UTC(year, month - 1, day));
            return (
                probe.getUTCFullYear() === year &&
                probe.getUTCMonth() === month - 1 &&
                probe.getUTCDate() === day
            );
        }

        function parseBirthDateTimeInput(raw) {
            if (!raw) return null;

            if (isDateObject(raw)) {
                const ms = raw.getTime();
                if (Number.isNaN(ms)) return null;
                const isUtcMidnight =
                    raw.getUTCHours() === 0 &&
                    raw.getUTCMinutes() === 0 &&
                    raw.getUTCSeconds() === 0 &&
                    raw.getUTCMilliseconds() === 0;
                const vn = new Date(ms + VN_TZ_OFFSET_MS);
                return {
                    year: vn.getUTCFullYear(),
                    month: vn.getUTCMonth() + 1,
                    day: vn.getUTCDate(),
                    hour: isUtcMidnight ? null : vn.getUTCHours(),
                    minute: isUtcMidnight ? null : vn.getUTCMinutes(),
                    vnHourRaw: vn.getUTCHours(),
                    vnMinuteRaw: vn.getUTCMinutes(),
                    fromUtcMidnightDate: isUtcMidnight,
                };
            }

            if (typeof raw === "object") {
                if (raw.year == null) return null;
                const y = Number(raw.year);
                const m = Number(raw.month);
                const d = Number(raw.day);
                if (!isValidCalendarDate(y, m, d)) return null;
                const rawH = raw.hour ?? raw.birthHour;
                const rawMin = raw.minute ?? raw.birthMinute;
                return {
                    year: y,
                    month: m,
                    day: d,
                    hour: rawH !== undefined && rawH !== null && rawH !== "" ? Number(rawH) : null,
                    minute:
                        rawMin !== undefined && rawMin !== null && rawMin !== ""
                            ? Number(rawMin)
                            : null,
                    fromUtcMidnightDate: false,
                };
            }

            const str = String(raw).trim();
            const dateOnlyMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (dateOnlyMatch) {
                const year = Number(dateOnlyMatch[1]);
                const month = Number(dateOnlyMatch[2]);
                const day = Number(dateOnlyMatch[3]);
                if (!isValidCalendarDate(year, month, day)) return null;
                return { year, month, day, hour: null, minute: null, fromUtcMidnightDate: false };
            }

            const localIsoMatch = str.match(
                /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/
            );
            if (localIsoMatch) {
                const year = Number(localIsoMatch[1]);
                const month = Number(localIsoMatch[2]);
                const day = Number(localIsoMatch[3]);
                const hour = Number(localIsoMatch[4]);
                const minute = Number(localIsoMatch[5]);
                if (
                    !isValidCalendarDate(year, month, day) ||
                    hour < 0 ||
                    hour > 23 ||
                    minute < 0 ||
                    minute > 59
                ) {
                    return null;
                }
                return { year, month, day, hour, minute, fromUtcMidnightDate: false };
            }

            if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
                const parsed = new Date(str);
                if (Number.isNaN(parsed.getTime())) return null;
                const vn = new Date(parsed.getTime() + VN_TZ_OFFSET_MS);
                return {
                    year: vn.getUTCFullYear(),
                    month: vn.getUTCMonth() + 1,
                    day: vn.getUTCDate(),
                    hour: vn.getUTCHours(),
                    minute: vn.getUTCMinutes(),
                    fromUtcMidnightDate: false,
                };
            }

            return null;
        }

        function parseBirthDateInput(raw) {
            const parsed = parseBirthDateTimeInput(raw);
            return parsed ? { year: parsed.year, month: parsed.month, day: parsed.day } : null;
        }

        function decodeGanZhiPair(ganChar, zhiChar) {
            const c = HAN_CAN_TO_VI[ganChar];
            const z = HAN_CHI_TO_VI[zhiChar];
            if (!c || !z) return null;
            const napAm = LunarEngine ? LunarEngine.getNapAm(c.idx, z.idx) : "";
            const napAmInfo = LunarEngine ? LunarEngine.resolveElementInfo(napAm) : { key: c.element };
            return {
                can: c.vi,
                chi: z.vi,
                canIdx: c.idx,
                chiIdx: z.idx,
                canElement: c.element,
                chiElement: z.element,
                label: `${c.vi} ${z.vi}`,
                napAm,
                napAmElement: napAmInfo.key,
            };
        }

        function buildPillarFromIndices(canIdx, chiIdx) {
            const canNames = LunarEngine
                ? LunarEngine.THIEN_CAN
                : ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
            const chiNames = LunarEngine
                ? LunarEngine.DIA_CHI
                : ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
            const napAm = LunarEngine ? LunarEngine.getNapAm(canIdx, chiIdx) : "";
            const napAmInfo = LunarEngine
                ? LunarEngine.resolveElementInfo(napAm)
                : { key: CAN_ELEMENTS_BY_IDX[canIdx] };
            return {
                can: canNames[canIdx],
                chi: chiNames[chiIdx],
                canIdx,
                chiIdx,
                canElement: CAN_ELEMENTS_BY_IDX[canIdx],
                chiElement: CHI_ELEMENTS_BY_IDX[chiIdx],
                label: `${canNames[canIdx]} ${chiNames[chiIdx]}`,
                napAm,
                napAmElement: napAmInfo.key,
            };
        }

        /**
         * Tính Tứ Trụ theo Tiết Khí chuẩn GMT+7 bằng `lunar-javascript` (ưu tiên) hoặc fallback thiên văn Jean Meeus
         */
        function computeBaziPillars({ year, month, day }, hour24, minute, hasKnownHour) {
            const effectiveHour = hasKnownHour ? hour24 : 12;
            const effectiveMinute = hasKnownHour && Number.isFinite(minute) ? minute : 0;

            if (lunarJs && lunarJs.Solar && typeof lunarJs.Solar.fromYmdHms === "function") {
                // `lunar-javascript` lưu bảng 24 Tiết Khí theo giờ Bắc Kinh (UTC+8).
                // Dịch thời điểm sinh từ GMT+7 sang UTC+8 (+1 giờ) ở mốc phút (:59s) để Trụ Năm & Trụ Tháng
                // đổi chính xác theo phút giao tiết tại Việt Nam (VD: Lập Xuân 04/02/2027 08:46 GMT+7).
                const utc8Probe = new Date(
                    Date.UTC(year, month - 1, day, effectiveHour + 1, effectiveMinute, 0)
                );
                const solarForTerms = lunarJs.Solar.fromYmdHms(
                    utc8Probe.getUTCFullYear(),
                    utc8Probe.getUTCMonth() + 1,
                    utc8Probe.getUTCDate(),
                    utc8Probe.getUTCHours(),
                    utc8Probe.getUTCMinutes(),
                    59
                );
                const ecTerms = solarForTerms.getLunar().getEightChar();

                // Trụ Ngày & Trụ Giờ giữ theo giờ địa phương Việt Nam (GMT+7)
                const solarLocal = lunarJs.Solar.fromYmdHms(
                    year,
                    month,
                    day,
                    effectiveHour,
                    effectiveMinute,
                    0
                );
                const ecLocal = solarLocal.getLunar().getEightChar();
                // Sect 2: giữ ngày lịch chuẩn không nhảy trụ ngày ở 23:00 khi quy đổi từ birthHourKey
                if (typeof ecLocal.setSect === "function") {
                    ecLocal.setSect(2);
                }
                const yearP = decodeGanZhiPair(ecTerms.getYearGan(), ecTerms.getYearZhi());
                const monthP = decodeGanZhiPair(ecTerms.getMonthGan(), ecTerms.getMonthZhi());
                const dayP = decodeGanZhiPair(ecLocal.getDayGan(), ecLocal.getDayZhi());
                const hourP = hasKnownHour
                    ? decodeGanZhiPair(ecLocal.getTimeGan(), ecLocal.getTimeZhi())
                    : null;

                if (yearP && monthP && dayP) {
                    return { year: yearP, month: monthP, day: dayP, hour: hourP };
                }
            }

            if (KyMonEngine && typeof KyMonEngine.computeFourPillars === "function") {
                const fp = KyMonEngine.computeFourPillars({
                    year,
                    month,
                    day,
                    hour: effectiveHour,
                    minute: effectiveMinute,
                });
                return {
                    year: buildPillarFromIndices(fp.pillars.year.canIdx, fp.pillars.year.chiIdx),
                    month: buildPillarFromIndices(fp.pillars.month.canIdx, fp.pillars.month.chiIdx),
                    day: buildPillarFromIndices(fp.pillars.day.canIdx, fp.pillars.day.chiIdx),
                    hour: hasKnownHour
                        ? buildPillarFromIndices(fp.pillars.hour.canIdx, fp.pillars.hour.chiIdx)
                        : null,
                };
            }

            return null;
        }

        /**
         * Suy xuất Dụng Thần / Hỷ Thần / Kỵ Thần theo phép Phù Ức + Lệnh Tháng chuẩn Bát Tự
         */
        function evaluateYongShen(pillars) {
            const selfEl = pillars.day.canElement;
            const resourceEl = GEN_BY_MAP[selfEl]; // Ấn Tinh (sinh Nhật Chủ)
            const outputEl = GEN_MAP[selfEl];      // Thực Thương (Nhật Chủ sinh)
            const wealthEl = CTRL_MAP[selfEl];     // Tài Tinh (Nhật Chủ khắc)
            const powerEl = CTRL_BY_MAP[selfEl];   // Quan Sát (khắc Nhật Chủ)

            const weights = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };

            // Cộng trọng số từng vị trí (Lệnh Tháng Chi Tháng nặng nhất = 3.0, Nhật Tọa Chi Ngày = 1.5)
            weights[pillars.year.canElement] += 1.0;
            weights[pillars.year.chiElement] += 1.2;
            weights[pillars.month.canElement] += 1.2;
            weights[pillars.month.chiElement] += 3.0;
            weights[pillars.day.canElement] += 1.0; // Nhật Chủ
            weights[pillars.day.chiElement] += 1.5;

            if (pillars.hour) {
                weights[pillars.hour.canElement] += 1.0;
                weights[pillars.hour.chiElement] += 1.3;
            }

            const supportScore = Number((weights[selfEl] + weights[resourceEl]).toFixed(2));
            const drainScore = Number(
                (weights[outputEl] + weights[wealthEl] + weights[powerEl]).toFixed(2)
            );
            const isStrongDayMaster = supportScore >= drainScore;

            let dungThan;
            let hyThan;
            let kyThan;

            if (isStrongDayMaster) {
                // Thân Vượng: cần tiết/hao/khắc để cân bằng
                // Nếu Ấn quá nặng -> ưu tiên Tài chế Ấn, Thực Thương phụ trợ; nếu Tỷ Kiếp nặng -> Quan Sát / Thực Thương
                if (weights[resourceEl] > weights[selfEl]) {
                    dungThan = wealthEl;
                    hyThan = outputEl;
                    kyThan = resourceEl;
                } else if (weights[powerEl] <= weights[outputEl]) {
                    dungThan = outputEl;
                    hyThan = wealthEl;
                    kyThan = selfEl;
                } else {
                    dungThan = wealthEl;
                    hyThan = powerEl;
                    kyThan = resourceEl;
                }
            } else {
                // Thân Nhược: cần Ấn Tinh sinh phù & Tỷ Kiếp trợ lực
                if (weights[powerEl] >= weights[wealthEl] && weights[powerEl] >= weights[outputEl]) {
                    // Quan Sát mạnh -> lấy Ấn hóa Sát sinh Thân làm Dụng, Tỷ Kiếp làm Hỷ
                    dungThan = resourceEl;
                    hyThan = selfEl;
                    kyThan = powerEl;
                } else if (weights[wealthEl] >= weights[outputEl]) {
                    // Tài nhiều thân nhược -> lấy Tỷ Kiếp gánh Tài làm Dụng, Ấn làm Hỷ, Tài làm Kỵ
                    dungThan = selfEl;
                    hyThan = resourceEl;
                    kyThan = wealthEl;
                } else {
                    // Thực Thương tiết khí nhiều -> lấy Ấn chế Thực sinh Thân làm Dụng, Tỷ Kiếp làm Hỷ
                    dungThan = resourceEl;
                    hyThan = selfEl;
                    kyThan = wealthEl;
                }
            }

            const roundedWeights = {};
            for (const k of Object.keys(weights)) {
                roundedWeights[k] = Number(weights[k].toFixed(2));
            }

            return {
                dayMasterElement: selfEl,
                dayMasterElementVi: ELEMENTS_VI[selfEl],
                isStrongDayMaster,
                strengthLabel: isStrongDayMaster ? "Thân Vượng" : "Thân Nhược",
                supportScore,
                drainScore,
                elementWeights: roundedWeights,
                dungThan,
                dungThanVi: ELEMENTS_VI[dungThan],
                hyThan,
                hyThanVi: ELEMENTS_VI[hyThan],
                kyThan,
                kyThanVi: ELEMENTS_VI[kyThan],
            };
        }

        /**
         * Xây dựng trọn bộ Hồ sơ Bản mệnh từ thông tin ngày giờ sinh & giới tính
         * @param {{
         *   birthDate: string | Date | { year: number, month: number, day: number, hour?: number, minute?: number },
         *   birthHourKnown?: boolean,
         *   birthHourKey?: string | null,
         *   birthHour?: number | null,
         *   birthMinute?: number | null,
         *   hour?: number | null,
         *   minute?: number | null,
         *   gender?: "male" | "female" | null,
         *   fullName?: string
         * }} input
         */
        function buildDestinyProfile(input) {
            if (!input || typeof input !== "object") return null;
            const parsedBirth = parseBirthDateTimeInput(input.birthDate || input.birthdate);
            if (!parsedBirth) return null;
            const solar = {
                year: parsedBirth.year,
                month: parsedBirth.month,
                day: parsedBirth.day,
            };

            const normalizedKey =
                input.birthHourKey && input.birthHourKey !== "unknown"
                    ? String(input.birthHourKey).trim().toLowerCase()
                    : null;
            const hasValidKey =
                Boolean(normalizedKey) &&
                Object.prototype.hasOwnProperty.call(BIRTH_HOUR_KEY_TO_HOUR24, normalizedKey);

            const rawHourCandidate =
                input.birthHour !== undefined && input.birthHour !== null && input.birthHour !== ""
                    ? input.birthHour
                    : input.hour !== undefined && input.hour !== null && input.hour !== ""
                      ? input.hour
                      : parsedBirth.hour !== null
                        ? parsedBirth.hour
                        : parsedBirth.fromUtcMidnightDate &&
                            input.birthHourKnown === true &&
                            !hasValidKey
                          ? parsedBirth.vnHourRaw
                          : null;

            const hasExplicitHour =
                rawHourCandidate !== null &&
                Number.isFinite(Number(rawHourCandidate)) &&
                Number(rawHourCandidate) >= 0 &&
                Number(rawHourCandidate) <= 23;

            const rawMinuteCandidate =
                input.birthMinute !== undefined &&
                input.birthMinute !== null &&
                input.birthMinute !== ""
                    ? input.birthMinute
                    : input.minute !== undefined && input.minute !== null && input.minute !== ""
                      ? input.minute
                      : parsedBirth.minute !== null
                        ? parsedBirth.minute
                        : parsedBirth.fromUtcMidnightDate &&
                            input.birthHourKnown === true &&
                            !hasValidKey
                          ? parsedBirth.vnMinuteRaw
                          : null;

            const hasExplicitMinute =
                rawMinuteCandidate !== null &&
                Number.isFinite(Number(rawMinuteCandidate)) &&
                Number(rawMinuteCandidate) >= 0 &&
                Number(rawMinuteCandidate) <= 59;

            const isExplicitlyUnknown = input.birthHourKnown === false;
            const hasKnownHour = !isExplicitlyUnknown && (hasExplicitHour || hasValidKey);

            const hour24 = hasKnownHour
                ? hasExplicitHour
                    ? Math.trunc(Number(rawHourCandidate))
                    : BIRTH_HOUR_KEY_TO_HOUR24[normalizedKey]
                : 12;
            const minute =
                hasKnownHour && hasExplicitMinute ? Math.trunc(Number(rawMinuteCandidate)) : 0;
            const resolvedHourKey = hasKnownHour
                ? hasExplicitHour
                    ? hour24ToBirthHourKey(hour24)
                    : normalizedKey
                : null;

            const pillars = computeBaziPillars(solar, hour24, minute, hasKnownHour);
            if (!pillars) return null;

            const baziEval = evaluateYongShen(pillars);
            const lunarInfo =
                LunarEngine && typeof LunarEngine.convertSolar2Lunar === "function"
                    ? LunarEngine.convertSolar2Lunar(solar.day, solar.month, solar.year, 7)
                    : null;

            const gender = input.gender === "female" ? "female" : "male";
            const cungPhi =
                PhiTinhEngine && typeof PhiTinhEngine.computeCungPhi === "function"
                    ? PhiTinhEngine.computeCungPhi({
                          fullName: input.fullName || input.name || "Bạn",
                          birthDate: solar,
                          gender,
                      })
                    : null;

            // Mệnh Nạp Âm theo năm sinh Lập Xuân (đồng bộ Bát Tự)
            const menhElement = pillars.year.napAmElement;

            return {
                solar: {
                    year: solar.year,
                    month: solar.month,
                    day: solar.day,
                    isoDate: `${solar.year}-${String(solar.month).padStart(2, "0")}-${String(solar.day).padStart(2, "0")}`,
                },
                lunar: lunarInfo
                    ? {
                          year: lunarInfo.lunarYear,
                          month: lunarInfo.lunarMonth,
                          day: lunarInfo.lunarDay,
                          isLeap: Boolean(lunarInfo.lunarLeap),
                      }
                    : null,
                birthHourKnown: hasKnownHour,
                birthHourKey: resolvedHourKey,
                birthHour: hasKnownHour ? hour24 : null,
                birthMinute: hasKnownHour ? minute : null,
                gender: input.gender || null,
                yearCanChi: pillars.year.label,
                yearNapAm: pillars.year.napAm,
                menhElement,
                menhElementVi: ELEMENTS_VI[menhElement],
                pillars,
                bazi: baziEval,
                cungPhi,
                // Cấu trúc khớp trực tiếp với options.userProfile của SimEngine.analyzePhone()
                simUserProfile: {
                    dungThan: baziEval.dungThan,
                    hyThan: baziEval.hyThan,
                    kyThan: baziEval.kyThan,
                    menhElement,
                },
            };
        }

        return {
            ELEMENTS_VI,
            BIRTH_HOUR_KEY_TO_HOUR24,
            parseBirthDateInput,
            buildDestinyProfile,
        };
    }
);
