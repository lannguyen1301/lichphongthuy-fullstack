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

        function parseBirthDateInput(raw) {
            if (!raw) return null;
            if (typeof raw === "object" && !(raw instanceof Date) && raw.year) {
                const y = Number(raw.year);
                const m = Number(raw.month);
                const d = Number(raw.day);
                if (y && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
                    return { year: y, month: m, day: d };
                }
                return null;
            }
            const str =
                raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw).trim();
            const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!match) return null;
            const year = Number(match[1]);
            const month = Number(match[2]);
            const day = Number(match[3]);
            const probe = new Date(Date.UTC(year, month - 1, day));
            if (
                probe.getUTCFullYear() !== year ||
                probe.getUTCMonth() !== month - 1 ||
                probe.getUTCDate() !== day
            ) {
                return null;
            }
            return { year, month, day };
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
         * Tính Tứ Trụ theo Tiết Khí bằng `lunar-javascript` (ưu tiên) hoặc fallback thiên văn Jean Meeus
         */
        function computeBaziPillars({ year, month, day }, hour24, hasKnownHour) {
            const effectiveHour = hasKnownHour ? hour24 : 12;

            if (lunarJs && lunarJs.Solar && typeof lunarJs.Solar.fromYmdHms === "function") {
                const solar = lunarJs.Solar.fromYmdHms(year, month, day, effectiveHour, 0, 0);
                const ec = solar.getLunar().getEightChar();
                // Sect 2: giữ ngày lịch chuẩn không nhảy trụ ngày ở 23:00 khi quy đổi từ birthHourKey
                if (typeof ec.setSect === "function") {
                    ec.setSect(2);
                }
                const yearP = decodeGanZhiPair(ec.getYearGan(), ec.getYearZhi());
                const monthP = decodeGanZhiPair(ec.getMonthGan(), ec.getMonthZhi());
                const dayP = decodeGanZhiPair(ec.getDayGan(), ec.getDayZhi());
                const hourP = hasKnownHour
                    ? decodeGanZhiPair(ec.getTimeGan(), ec.getTimeZhi())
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
                    minute: 0,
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
         *   birthDate: string | { year: number, month: number, day: number },
         *   birthHourKnown?: boolean,
         *   birthHourKey?: string | null,
         *   gender?: "male" | "female" | null,
         *   fullName?: string
         * }} input
         */
        function buildDestinyProfile(input) {
            if (!input || typeof input !== "object") return null;
            const solar = parseBirthDateInput(input.birthDate || input.birthdate);
            if (!solar) return null;

            const normalizedKey =
                input.birthHourKey && input.birthHourKey !== "unknown"
                    ? String(input.birthHourKey).trim().toLowerCase()
                    : null;
            const hasKnownHour =
                Boolean(input.birthHourKnown) &&
                Boolean(normalizedKey) &&
                Object.prototype.hasOwnProperty.call(BIRTH_HOUR_KEY_TO_HOUR24, normalizedKey);
            const hour24 = hasKnownHour ? BIRTH_HOUR_KEY_TO_HOUR24[normalizedKey] : 12;

            const pillars = computeBaziPillars(solar, hour24, hasKnownHour);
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
                birthHourKey: hasKnownHour ? normalizedKey : null,
                gender: input.gender || null,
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
