import { LunarEngine, buildClientDestinyPreview } from "@/services/enginesClient.js";
import {
  BIRTH_HOUR_OPTIONS,
  isRealDateOnly,
} from "@/features/profile/schemas/profile.schema.js";

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

/**
 * Tính nhanh Bản mệnh Nạp Âm, Can Chi, Con Giáp, Dụng Thần & Cung Phi 0ms
 * bằng `packages/shared-engines` (Deterministic First — tuyệt đối không tính nhẩm).
 */
export function buildBirthDestinySnapshot(subject) {
  if (!subject || !isRealDateOnly(subject.birthDate)) {
    return null;
  }

  const [year, month, day] = subject.birthDate.split("-").map(Number);
  const birthHourKnown = Boolean(subject.birthHourKnown && subject.birthHourKey);
  const birthHourKey = birthHourKnown ? subject.birthHourKey : null;
  const gender = subject.gender === "female" ? "female" : "male";

  try {
    const lunarSnap = LunarEngine.getFullDayInfo(day, month, year, 12);
    const destiny = buildClientDestinyPreview({
      birthDate: subject.birthDate,
      birthHourKnown,
      birthHourKey,
      gender,
    });

    const hourMeta = birthHourKey
      ? BIRTH_HOUR_OPTIONS.find((item) => item.value === birthHourKey)
      : null;

    const lunarObj = destiny?.lunar || {
      day: lunarSnap?.lunarDay,
      month: lunarSnap?.lunarMonth,
      year: lunarSnap?.lunarYear,
      isLeap: lunarSnap?.lunarLeap,
    };

    const zodiacFile = lunarSnap?.yearZodiacFile || lunarSnap?.zodiacFile || "dragon";

    return {
      solarDisplay: `${pad2(day)}/${pad2(month)}/${year}`,
      lunarDisplay: `${pad2(lunarObj.day)}/${pad2(lunarObj.month)}/${lunarObj.year} Âm lịch${
        lunarObj.isLeap ? " (Nhuận)" : ""
      }`,
      yearCanChi: destiny?.pillars?.year?.label || lunarSnap?.yearCanChi || "",
      dayCanChi: destiny?.pillars?.day?.label || lunarSnap?.dayCanChi || "",
      hourCanChi: birthHourKnown ? destiny?.pillars?.hour?.label || "" : "",
      yearNapAm: destiny?.yearNapAm || lunarSnap?.yearNapAm || "",
      menhElement: destiny?.menhElement || "earth",
      menhElementVi: destiny?.menhElementVi || "",
      dungThan: destiny?.bazi?.dungThan || destiny?.menhElement || "earth",
      dungThanVi: destiny?.bazi?.dungThanVi || destiny?.menhElementVi || "",
      hyThanVi: destiny?.bazi?.hyThanVi || "",
      kyThanVi: destiny?.bazi?.kyThanVi || "",
      strengthLabel: destiny?.bazi?.strengthLabel || "",
      cungPhiLabel: destiny?.cungPhi
        ? `Cung ${destiny.cungPhi.quai} (${destiny.cungPhi.element} • ${destiny.cungPhi.group})`
        : "",
      zodiacFile,
      zodiacIconSrc: `/assets/icons/zodiac/${zodiacFile}.svg`,
      hourDisplay: hourMeta
        ? `${hourMeta.label} (${hourMeta.subLabel})`
        : "Chưa rõ giờ sinh",
    };
  } catch (_err) {
    return null;
  }
}

export default buildBirthDestinySnapshot;
