const { z } = require("zod");
const { LunarEngine, ensureEnginesReady } = require("@lichphongthuy/shared-engines");
const { isRealDateOnly } = require("#utils/dateOnly.js");
const {
  BIRTH_HOUR_KEYS,
  GENDERS,
  birthDateField,
} = require("#validations/birthInfo.validation.js");
const {
  CAREER_KEYS,
  phoneInputField,
  elementSystemField,
  careerField,
} = require("#validations/sim.validation.js");
const {
  KYMON_PURPOSE_IDS,
  MIN_SOLAR_YEAR,
  MAX_SOLAR_YEAR,
} = require("#validations/kymon.validation.js");
const { serializeConsultationContext } = require("#services/ai/contextSerializer.js");

/**
 * Trần cứng tối đa 2 vòng gọi tool cho mỗi lượt hỏi để triệt tiêu nguy cơ vòng lặp đốt quota.
 */
const MAX_TOOL_ROUNDS = 2;

const pad2 = (n) => String(n ?? 0).padStart(2, "0");

/**
 * Chuyển các giá trị rỗng / null do LLM hay sinh ra ở field không bắt buộc về `undefined`
 * trước khi đưa qua Zod kiểm tra kiểu dữ liệu nghiêm ngặt.
 */
function emptyToUndefined(val) {
  if (val === null || val === undefined) return undefined;
  if (typeof val === "string" && val.trim() === "") return undefined;
  return val;
}

const optionalTrimmed = (schema) => z.preprocess(emptyToUndefined, schema.optional());

const solarLookupDateField = z
  .string({ invalid_type_error: "Ngày Dương lịch phải là chuỗi YYYY-MM-DD" })
  .trim()
  .refine((val) => isRealDateOnly(val), "Ngày Dương lịch phải tồn tại theo định dạng YYYY-MM-DD")
  .refine((val) => {
    const year = Number(val.slice(0, 4));
    return year >= MIN_SOLAR_YEAR && year <= MAX_SOLAR_YEAR;
  }, `Năm Dương lịch phải nằm trong khoảng ${MIN_SOLAR_YEAR}–${MAX_SOLAR_YEAR}`);

const analyzeSimArgsSchema = z.object({
  phone: phoneInputField,
  elementSystem: z.preprocess(emptyToUndefined, elementSystemField),
  career: z.preprocess(emptyToUndefined, careerField),
  birthDate: optionalTrimmed(birthDateField),
  gender: optionalTrimmed(z.enum(GENDERS)),
  birthHourKey: optionalTrimmed(z.enum(BIRTH_HOUR_KEYS)),
});

const buildKyMonArgsSchema = z.object({
  date: optionalTrimmed(solarLookupDateField),
  hour: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: "hour phải là số nguyên 0..23" })
      .int("hour phải là số nguyên")
      .min(0, "hour tối thiểu là 0")
      .max(23, "hour tối đa là 23")
      .optional()
  ),
  minute: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: "minute phải là số nguyên 0..59" })
      .int("minute phải là số nguyên")
      .min(0, "minute tối thiểu là 0")
      .max(59, "minute tối đa là 59")
      .optional()
  ),
  purposeId: optionalTrimmed(z.enum(KYMON_PURPOSE_IDS)),
  phone: optionalTrimmed(phoneInputField),
});

const convertLunarDateArgsSchema = z
  .object({
    direction: optionalTrimmed(z.enum(["solar_to_lunar", "lunar_to_solar"])),
    solarDate: optionalTrimmed(solarLookupDateField),
    lunarYear: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ invalid_type_error: "lunarYear phải là số nguyên" })
        .int("lunarYear phải là số nguyên")
        .min(MIN_SOLAR_YEAR, `lunarYear tối thiểu ${MIN_SOLAR_YEAR}`)
        .max(MAX_SOLAR_YEAR, `lunarYear tối đa ${MAX_SOLAR_YEAR}`)
        .optional()
    ),
    lunarMonth: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ invalid_type_error: "lunarMonth phải là số nguyên 1..12" })
        .int("lunarMonth phải là số nguyên")
        .min(1, "lunarMonth từ 1 đến 12")
        .max(12, "lunarMonth từ 1 đến 12")
        .optional()
    ),
    lunarDay: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ invalid_type_error: "lunarDay phải là số nguyên 1..30" })
        .int("lunarDay phải là số nguyên")
        .min(1, "lunarDay từ 1 đến 30")
        .max(30, "lunarDay từ 1 đến 30")
        .optional()
    ),
    isLeap: z.preprocess(
      (v) => (v === null || v === "" ? undefined : v),
      z.boolean({ invalid_type_error: "isLeap phải là true hoặc false" }).optional().default(false)
    ),
  })
  .superRefine((data, ctx) => {
    const inferredDir =
      data.direction ||
      (data.lunarYear !== undefined || data.lunarMonth !== undefined || data.lunarDay !== undefined
        ? "lunar_to_solar"
        : "solar_to_lunar");

    if (inferredDir === "solar_to_lunar" && !data.solarDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["solarDate"],
        message: "Cần cung cấp solarDate (YYYY-MM-DD) khi quy đổi từ Dương lịch sang Âm lịch",
      });
    }

    if (inferredDir === "lunar_to_solar") {
      for (const reqKey of ["lunarYear", "lunarMonth", "lunarDay"]) {
        if (data[reqKey] === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [reqKey],
            message: `Cần cung cấp đầy đủ lunarYear, lunarMonth, lunarDay khi quy đổi từ Âm lịch sang Dương lịch (thiếu ${reqKey})`,
          });
        }
      }
    }
  });

const TOOL_METADATA = Object.freeze({
  analyze_sim: {
    runningLabel: "Đang chấm điểm Phong Thủy SIM qua SimEngine...",
    completedLabel: "Đã chấm điểm Phong Thủy SIM",
    errorLabel: "Tham số số điện thoại chưa hợp lệ",
  },
  build_kymon_chart: {
    runningLabel: "Đang lập bàn Kỳ Môn Độn Giáp qua KyMonEngine...",
    completedLabel: "Đã lập bàn Kỳ Môn Độn Giáp",
    errorLabel: "Tham số ngày giờ Kỳ Môn chưa hợp lệ",
  },
  convert_lunar_date: {
    runningLabel: "Đang quy đổi lịch Âm - Dương GMT+7 qua LunarEngine...",
    completedLabel: "Đã quy đổi lịch Âm - Dương GMT+7",
    errorLabel: "Thông số ngày Âm - Dương chưa hợp lệ",
  },
});

const AI_TOOL_DEFINITIONS = Object.freeze([
  {
    name: "analyze_sim",
    description:
      "Chấm điểm Phong Thủy SIM 4 tầng chính xác (Bát Cực Linh Số, Ngũ Hành Lạc Thư/Hà Đồ, Quẻ Mai Hoa Chủ-Hỗ-Biến, 80 Linh Động Số Vận 9) cho một số điện thoại mới.",
    parameters: {
      type: "object",
      properties: {
        phone: {
          type: "string",
          description: "Số điện thoại di động Việt Nam (10 chữ số / +84) hoặc 4-6 số đuôi.",
        },
        elementSystem: {
          type: "string",
          enum: ["lacthu", "hado"],
          description: "Hệ Ngũ Hành số: 'lacthu' (mặc định Hậu Thiên Lạc Thư) hoặc 'hado' (Hà Đồ).",
        },
        career: {
          type: "string",
          enum: CAREER_KEYS,
          description: "Nhóm ngành nghề: sales, finance, tech, management, creative.",
        },
        birthDate: {
          type: "string",
          description: "Ngày sinh Dương lịch YYYY-MM-DD (nếu người dùng cung cấp để tính Dụng Thần).",
        },
        gender: {
          type: "string",
          enum: GENDERS,
          description: "Giới tính: 'male' hoặc 'female'.",
        },
        birthHourKey: {
          type: "string",
          enum: BIRTH_HOUR_KEYS,
          description: "Khóa giờ sinh Địa Chi (ty, suu, dan, mao, thin, ty_snake, ngo, mui, than, dau, tuat, hoi).",
        },
      },
      required: ["phone"],
    },
  },
  {
    name: "build_kymon_chart",
    description:
      "Lập bàn Kỳ Môn Độn Giáp Thời Gia Chuyển Bàn (Sách Bổ Pháp theo kinh độ Mặt Trời GMT+7, Ký Khôn Nhị Cung), soi 10 Dụng Thần mưu sự và đối chiếu 4 số đuôi SĐT.",
    parameters: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Ngày Dương lịch YYYY-MM-DD (bỏ trống sẽ lấy ngày hiện tại theo GMT+7).",
        },
        hour: {
          type: "integer",
          description: "Giờ Dương lịch từ 0 đến 23.",
        },
        minute: {
          type: "integer",
          description: "Phút từ 0 đến 59 (mặc định 0).",
        },
        purposeId: {
          type: "string",
          enum: KYMON_PURPOSE_IDS,
          description: `Mã Dụng Thần sự việc: ${KYMON_PURPOSE_IDS.join(", ")}.`,
        },
        phone: {
          type: "string",
          description: "Số điện thoại hoặc 4 số đuôi cần đối chiếu lên bàn Kỳ Môn (nếu có).",
        },
      },
    },
  },
  {
    name: "convert_lunar_date",
    description:
      "Quy đổi chính xác 2 chiều Dương lịch <-> Âm lịch Việt Nam GMT+7, trả kèm Can Chi, Nạp Âm, Tiết Khí, 12 Trực, Hoàng/Hắc Đạo, Hướng Cát Thần và 6 Giờ Hoàng Đạo.",
    parameters: {
      type: "object",
      properties: {
        direction: {
          type: "string",
          enum: ["solar_to_lunar", "lunar_to_solar"],
          description: "'solar_to_lunar' (Dương sang Âm) hoặc 'lunar_to_solar' (Âm sang Dương).",
        },
        solarDate: {
          type: "string",
          description: "Ngày Dương lịch YYYY-MM-DD (khi direction='solar_to_lunar').",
        },
        lunarYear: {
          type: "integer",
          description: "Năm Âm lịch 1900..2100 (khi direction='lunar_to_solar').",
        },
        lunarMonth: {
          type: "integer",
          description: "Tháng Âm lịch 1..12 (khi direction='lunar_to_solar').",
        },
        lunarDay: {
          type: "integer",
          description: "Ngày Âm lịch 1..30 (khi direction='lunar_to_solar').",
        },
        isLeap: {
          type: "boolean",
          description: "Tháng nhuận Âm lịch hay không (mặc định false).",
        },
      },
    },
  },
]);

function getAiToolDefinitions() {
  return AI_TOOL_DEFINITIONS;
}

function getToolMeta(toolName) {
  return (
    TOOL_METADATA[toolName] || {
      runningLabel: "Đang tra cứu dữ liệu qua Engine...",
      completedLabel: "Đã hoàn tất tra cứu Engine",
      errorLabel: "Tham số công cụ chưa hợp lệ",
    }
  );
}

function formatZodFailure(toolName, zodError) {
  const issues = (zodError?.issues || []).map((iss) => ({
    field: iss.path.join(".") || "arguments",
    issue: iss.message,
  }));

  return {
    ok: false,
    tool: toolName,
    error: {
      code: "TOOL_INVALID_ARGUMENTS",
      message: issues.map((i) => `${i.field}: ${i.issue}`).join("; ") || "Tham số đầu vào không hợp lệ",
      issues,
    },
  };
}

function formatDaySnapshotResult(sDay, sMonth, sYear) {
  const info = LunarEngine.getFullDayInfo(sDay, sMonth, sYear, 12);
  return {
    solar: {
      year: sYear,
      month: sMonth,
      day: sDay,
      isoDate: `${sYear}-${pad2(sMonth)}-${pad2(sDay)}`,
      display: `${pad2(sDay)}/${pad2(sMonth)}/${sYear}`,
    },
    lunar: {
      year: info.lunarYear,
      month: info.lunarMonth,
      day: info.lunarDay,
      isLeap: Boolean(info.lunarLeap),
      isFullMonth: Boolean(info.isFullMonth),
      display: `${pad2(info.lunarDay)}/${pad2(info.lunarMonth)}/${info.lunarYear} Âm lịch${
        info.lunarLeap ? " (Nhuận)" : ""
      }`,
    },
    pillars: {
      year: info.yearCanChi,
      month: info.monthCanChi,
      day: info.dayCanChi,
    },
    napAm: {
      year: info.yearNapAm,
      month: info.monthNapAm,
      day: info.dayNapAm,
    },
    solarTerm: info.solarTerm,
    truc: info.trucObj,
    auspicious: {
      status: info.fortuneStatus,
      label: info.fortuneLabel,
    },
    directions: info.directions,
    goodHours: info.goodHoursStr,
  };
}

/**
 * Thực thi an toàn một lệnh gọi tool từ LLM:
 * - Luôn validate đầu vào bằng Zod trước khi đẩy xuống `packages/shared-engines`.
 * - Mọi lỗi tham số hoặc lỗi nghiệp vụ đều trả về `{ ok: false, tool, error }`,
 *   tuyệt đối không throw exception làm đứt luồng SSE.
 */
async function executeAiToolCall(toolName, rawArgs = {}, { authUserId = null } = {}) {
  ensureEnginesReady();
  const safeInput =
    rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs) ? rawArgs : {};

  try {
    if (toolName === "analyze_sim") {
      const parsed = analyzeSimArgsSchema.safeParse(safeInput);
      if (!parsed.success) {
        return formatZodFailure(toolName, parsed.error);
      }

      const { phone, elementSystem, career, birthDate, gender, birthHourKey } = parsed.data;
      const contextInput = {
        mode: "analyze",
        phone,
        elementSystem,
        career,
        ...(birthDate
          ? {
              birthInfo: {
                birthDate,
                gender: gender || "male",
                birthHourKnown: Boolean(birthHourKey),
                birthHourKey: birthHourKey || null,
              },
            }
          : {}),
      };

      const serialized = await serializeConsultationContext({
        feature: "sim",
        contextInput,
        authUserId,
      });

      return {
        ok: true,
        tool: toolName,
        result: serialized.canonicalContext,
      };
    }

    if (toolName === "build_kymon_chart") {
      const parsed = buildKyMonArgsSchema.safeParse(safeInput);
      if (!parsed.success) {
        return formatZodFailure(toolName, parsed.error);
      }

      const serialized = await serializeConsultationContext({
        feature: "kymon",
        contextInput: parsed.data,
        authUserId,
      });

      return {
        ok: true,
        tool: toolName,
        result: serialized.canonicalContext,
      };
    }

    if (toolName === "convert_lunar_date") {
      const parsed = convertLunarDateArgsSchema.safeParse(safeInput);
      if (!parsed.success) {
        return formatZodFailure(toolName, parsed.error);
      }

      const data = parsed.data;
      const direction =
        data.direction ||
        (data.lunarYear !== undefined ? "lunar_to_solar" : "solar_to_lunar");

      if (direction === "solar_to_lunar") {
        const [sYear, sMonth, sDay] = data.solarDate.split("-").map(Number);
        return {
          ok: true,
          tool: toolName,
          result: formatDaySnapshotResult(sDay, sMonth, sYear),
        };
      }

      const converted = LunarEngine.convertLunar2Solar(
        data.lunarDay,
        data.lunarMonth,
        data.lunarYear,
        data.isLeap ? 1 : 0,
        7
      );

      if (!converted || !converted.sDay) {
        return {
          ok: false,
          tool: toolName,
          error: {
            code: "INVALID_LUNAR_DATE",
            message: `Ngày Âm lịch ${pad2(data.lunarDay)}/${pad2(data.lunarMonth)}/${data.lunarYear}${
              data.isLeap ? " (tháng Nhuận)" : ""
            } không tồn tại trong lịch pháp Việt Nam GMT+7.`,
          },
        };
      }

      // Đối chiếu vòng ngược để bắt trường hợp hỏi ngày 30 trong Tháng Thiếu (29 ngày)
      const roundTrip = LunarEngine.convertSolar2Lunar(
        converted.sDay,
        converted.sMonth,
        converted.sYear,
        7
      );
      if (
        roundTrip.lunarDay !== data.lunarDay ||
        roundTrip.lunarMonth !== data.lunarMonth ||
        roundTrip.lunarYear !== data.lunarYear ||
        Boolean(roundTrip.lunarLeap) !== Boolean(data.isLeap)
      ) {
        return {
          ok: false,
          tool: toolName,
          error: {
            code: "INVALID_LUNAR_DATE",
            message: `Tháng ${data.lunarMonth}/${data.lunarYear} Âm lịch là tháng thiếu (29 ngày), không có ngày ${data.lunarDay}.`,
          },
        };
      }

      return {
        ok: true,
        tool: toolName,
        result: formatDaySnapshotResult(converted.sDay, converted.sMonth, converted.sYear),
      };
    }

    return {
      ok: false,
      tool: String(toolName || "unknown"),
      error: {
        code: "UNKNOWN_AI_TOOL",
        message: `Công cụ "${toolName}" không tồn tại. Chỉ hỗ trợ: analyze_sim, build_kymon_chart, convert_lunar_date.`,
      },
    };
  } catch (err) {
    return {
      ok: false,
      tool: String(toolName || "unknown"),
      error: {
        code: err?.code || "TOOL_EXECUTION_ERROR",
        message: err?.message || "Không thể tính toán với bộ tham số vừa truyền vào.",
      },
    };
  }
}

module.exports = {
  MAX_TOOL_ROUNDS,
  getAiToolDefinitions,
  getToolMeta,
  executeAiToolCall,
};
