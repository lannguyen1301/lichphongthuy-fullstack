"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppSearchParams as useSearchParams } from "@/lib/navigation.jsx";
import { ShareModal, SlidingPills } from "@/components/bento/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useListFamilyMembersQuery } from "@/store/api/familyMemberApi.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import XemTuoiPairForm from "../components/XemTuoiPairForm.jsx";
import XemTuoiPairResult from "../components/XemTuoiPairResult.jsx";
import XemTuoiBabyPanel from "../components/XemTuoiBabyPanel.jsx";
import { XemTuoiBabyModal, XemTuoiGuideModal } from "../components/XemTuoiModals.jsx";
import {
  evaluatePair,
  getPersonMeta,
  parseBirthInput,
  scanBabyYears,
} from "../utils/xemtuoi-engine.js";

const MODE_OPTIONS = [
  { value: "marriage", label: "Vợ Chồng" },
  { value: "business", label: "Làm Ăn" },
  { value: "baby", label: "Sinh Con" },
];

const YEAR_OPTIONS = Array.from({ length: 181 }, (_, idx) => {
  const yr = 1920 + idx;
  return { value: yr, label: String(yr) };
});

function parseModeParam(raw) {
  const val = String(raw || "").trim().toLowerCase();
  if (val === "business" || val === "baby" || val === "marriage") return val;
  return "marriage";
}

function parseGenderParam(raw, fallback) {
  if (raw === "female" || raw === "nu") return "female";
  if (raw === "male" || raw === "nam") return "male";
  return fallback;
}

export function XemTuoiView() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 20, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);
  const [referenceYear, setReferenceYear] = useState(ssrNow.year);

  const hasQueryParams = Boolean(
    searchParams.get("a") ||
      searchParams.get("b") ||
      searchParams.get("dad") ||
      searchParams.get("mom")
  );

  const [activeMode, setActiveMode] = useState(() => parseModeParam(searchParams.get("mode")));

  // Trạng thái Người 1 & Người 2 (Vợ Chồng / Làm Ăn)
  const initialA = useMemo(() => {
    const raw = searchParams.get("a") || "1986";
    const parsed = parseBirthInput(raw);
    return {
      raw: parsed ? raw : "1986",
      year: parsed ? parsed.lunarYear : 1986,
      hint: parsed && searchParams.get("a") ? { text: parsed.note, tone: "valid" } : { text: "", tone: "" },
    };
  }, [searchParams]);

  const initialB = useMemo(() => {
    const raw = searchParams.get("b") || "1990";
    const parsed = parseBirthInput(raw);
    return {
      raw: parsed ? raw : "1990",
      year: parsed ? parsed.lunarYear : 1990,
      hint: parsed && searchParams.get("b") ? { text: parsed.note, tone: "valid" } : { text: "", tone: "" },
    };
  }, [searchParams]);

  const [inputA, setInputA] = useState(initialA.raw);
  const [yearA, setYearA] = useState(initialA.year);
  const [genderA, setGenderA] = useState(() => parseGenderParam(searchParams.get("ga"), "male"));
  const [nameA, setNameA] = useState(() => (searchParams.get("na") || "Người 1").slice(0, 60));
  const [hintA, setHintA] = useState(initialA.hint);

  const [inputB, setInputB] = useState(initialB.raw);
  const [yearB, setYearB] = useState(initialB.year);
  const [genderB, setGenderB] = useState(() => parseGenderParam(searchParams.get("gb"), "female"));
  const [nameB, setNameB] = useState(() => (searchParams.get("nb") || "Người 2").slice(0, 60));
  const [hintB, setHintB] = useState(initialB.hint);

  // Trạng thái Chọn Năm Sinh Con
  const initialDad = useMemo(() => {
    const raw = searchParams.get("dad") || String(initialA.year);
    const parsed = parseBirthInput(raw);
    return { raw: parsed ? raw : "1986", year: parsed ? parsed.lunarYear : 1986 };
  }, [searchParams, initialA.year]);

  const initialMom = useMemo(() => {
    const raw = searchParams.get("mom") || String(initialB.year);
    const parsed = parseBirthInput(raw);
    return { raw: parsed ? raw : "1990", year: parsed ? parsed.lunarYear : 1990 };
  }, [searchParams, initialB.year]);

  const [dadInput, setDadInput] = useState(initialDad.raw);
  const [dadYear, setDadYear] = useState(initialDad.year);
  const [momInput, setMomInput] = useState(initialMom.raw);
  const [momYear, setMomYear] = useState(initialMom.year);
  const [babyStartYear, setBabyStartYear] = useState(() => {
    const startParam = Number(searchParams.get("start"));
    if (Number.isInteger(startParam) && startParam >= 2020 && startParam <= 2090) {
      return startParam;
    }
    return ssrNow.year + 1;
  });
  const [babyHint, setBabyHint] = useState({ text: "", tone: "" });

  // Trạng thái nạp nhanh Hồ sơ & Modal
  const [profileTarget, setProfileTarget] = useState("b");
  const [babyProfileTarget, setBabyProfileTarget] = useState("dad");
  const [selectedBabyItem, setSelectedBabyItem] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const hasAutoPrefilledRef = useRef(false);

  // Đồng bộ năm hiện tại thực tế & hash (#marriage | #business | #baby) sau khi mount (tránh Hydration #418)
  useEffect(() => {
    const liveYear = getVietnamDateParts().year;
    setReferenceYear((prev) => (prev === liveYear ? prev : liveYear));
    if (!searchParams.get("start")) {
      setBabyStartYear((prev) => (prev === ssrNow.year + 1 ? liveYear + 1 : prev));
    }
    if (!searchParams.get("mode") && typeof window !== "undefined") {
      const hashMode = window.location.hash.replace("#", "").toLowerCase();
      if (hashMode === "marriage" || hashMode === "business" || hashMode === "baby") {
        setActiveMode(hashMode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Danh sách Hồ sơ nạp nhanh (Bản thân + Người thân) chỉ hiện khi đã đăng nhập
  const profileSubjects = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    if (user?.birthDate) {
      const parsed = parseBirthInput(user.birthDate);
      if (parsed) {
        list.push({
          key: "self",
          label: user.fullName || "Hồ sơ của tôi",
          tag: "Bản mệnh",
          gender: user.gender === "female" ? "female" : "male",
          parsed,
        });
      }
    }
    const members = familyData?.items || [];
    for (const m of members) {
      const parsed = parseBirthInput(m?.birthDate);
      if (!parsed) continue;
      list.push({
        key: `family-${m.id}`,
        label: m.fullName || "Người thân",
        tag: m.relation || "Gia đình",
        gender: m.gender === "female" ? "female" : "male",
        parsed,
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  // Tự động nạp Bản thân (Người 1) & Người thân đầu tiên (Người 2) khi thành viên đăng nhập lần đầu vào trang
  useEffect(() => {
    if (!isAuthenticated || hasQueryParams || hasAutoPrefilledRef.current) return;
    if (profileSubjects.length === 0) return;

    hasAutoPrefilledRef.current = true;
    const selfSubj = profileSubjects.find((s) => s.key === "self");
    const firstFamily = profileSubjects.find((s) => s.key !== "self");

    if (selfSubj) {
      const displayVal = selfSubj.parsed.solarStr || String(selfSubj.parsed.lunarYear);
      setInputA(displayVal);
      setYearA(selfSubj.parsed.lunarYear);
      setGenderA(selfSubj.gender);
      setNameA(selfSubj.label);
      setHintA({ text: selfSubj.parsed.note, tone: "valid" });
      setGenderB(selfSubj.gender === "male" ? "female" : "male");
      if (selfSubj.gender === "male") {
        setDadInput(displayVal);
        setDadYear(selfSubj.parsed.lunarYear);
      } else {
        setMomInput(displayVal);
        setMomYear(selfSubj.parsed.lunarYear);
      }
    }

    if (firstFamily) {
      const displayVal = firstFamily.parsed.solarStr || String(firstFamily.parsed.lunarYear);
      setInputB(displayVal);
      setYearB(firstFamily.parsed.lunarYear);
      setGenderB(firstFamily.gender);
      setNameB(firstFamily.label);
      setHintB({ text: firstFamily.parsed.note, tone: "valid" });
      if (firstFamily.gender === "female") {
        setMomInput(displayVal);
        setMomYear(firstFamily.parsed.lunarYear);
      } else if (!selfSubj || selfSubj.gender === "female") {
        setDadInput(displayVal);
        setDadYear(firstFamily.parsed.lunarYear);
      }
    }
  }, [isAuthenticated, hasQueryParams, profileSubjects]);

  const rangeOptions = useMemo(() => {
    const start1 = referenceYear + 1;
    return [
      {
        value: String(referenceYear),
        label: `${referenceYear} – ${referenceYear + 9}`,
        subLabel: "10 năm từ năm nay",
        fullRow: true,
      },
      {
        value: String(start1),
        label: `${start1} – ${start1 + 9}`,
        subLabel: "Khuyên dùng",
        fullRow: true,
      },
      {
        value: String(start1 + 5),
        label: `${start1 + 5} – ${start1 + 14}`,
        subLabel: "Kế hoạch dài hạn",
        fullRow: true,
      },
    ];
  }, [referenceYear]);

  const pairResult = useMemo(() => {
    if (activeMode === "baby") return null;
    return evaluatePair({
      yearA,
      genderA,
      nameA,
      yearB,
      genderB,
      nameB,
      mode: activeMode,
    });
  }, [activeMode, yearA, genderA, nameA, yearB, genderB, nameB]);

  const dadMeta = useMemo(() => getPersonMeta(dadYear, "male"), [dadYear]);
  const momMeta = useMemo(() => getPersonMeta(momYear, "female"), [momYear]);

  const babyList = useMemo(() => {
    const list = scanBabyYears(dadYear, momYear, babyStartYear, 10);
    return [...list].sort((a, b) => b.score - a.score || a.baby.year - b.baby.year);
  }, [dadYear, momYear, babyStartYear]);

  const handleInputAChange = useCallback((val) => {
    setInputA(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setHintA({ text: "", tone: "" });
      return;
    }
    const parsed = parseBirthInput(trimmed);
    if (parsed) {
      setYearA(parsed.lunarYear);
      setHintA({ text: parsed.note, tone: "valid" });
    } else {
      setHintA({
        text: "Nhập năm 4 chữ số (VD: 1986) hoặc ngày dd/mm/yyyy.",
        tone: "error",
      });
    }
  }, []);

  const handlePickYearA = useCallback((yr) => {
    const parsed = parseBirthInput(String(yr));
    setInputA(String(yr));
    setYearA(yr);
    if (parsed) setHintA({ text: parsed.note, tone: "valid" });
  }, []);

  const handleInputBChange = useCallback((val) => {
    setInputB(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setHintB({ text: "", tone: "" });
      return;
    }
    const parsed = parseBirthInput(trimmed);
    if (parsed) {
      setYearB(parsed.lunarYear);
      setHintB({ text: parsed.note, tone: "valid" });
    } else {
      setHintB({
        text: "Nhập năm 4 chữ số (VD: 1990) hoặc ngày dd/mm/yyyy.",
        tone: "error",
      });
    }
  }, []);

  const handlePickYearB = useCallback((yr) => {
    const parsed = parseBirthInput(String(yr));
    setInputB(String(yr));
    setYearB(yr);
    if (parsed) setHintB({ text: parsed.note, tone: "valid" });
  }, []);

  const handleSwap = useCallback(() => {
    setInputA(inputB);
    setInputB(inputA);
    setYearA(yearB);
    setYearB(yearA);
    setGenderA(genderB);
    setGenderB(genderA);
    setNameA(nameB);
    setNameB(nameA);
    setHintA(hintB);
    setHintB(hintA);
  }, [inputA, inputB, yearA, yearB, genderA, genderB, nameA, nameB, hintA, hintB]);

  const handlePairSubmit = useCallback(
    (e) => {
      e.preventDefault();
      const pA = parseBirthInput(inputA);
      const pB = parseBirthInput(inputB);
      if (!pA) {
        setHintA({
          text: "Vui lòng nhập năm Âm hoặc ngày sinh Dương hợp lệ.",
          tone: "error",
        });
        return;
      }
      if (!pB) {
        setHintB({
          text: "Vui lòng nhập năm Âm hoặc ngày sinh Dương hợp lệ.",
          tone: "error",
        });
        return;
      }
      setYearA(pA.lunarYear);
      setYearB(pB.lunarYear);
      setHintA({ text: pA.note, tone: "valid" });
      setHintB({ text: pB.note, tone: "valid" });
    },
    [inputA, inputB]
  );

  const handleSelectProfileSubject = useCallback((subj, target) => {
    if (!subj) return;
    const displayVal = subj.parsed.solarStr || String(subj.parsed.lunarYear);
    if (target === "a") {
      setInputA(displayVal);
      setYearA(subj.parsed.lunarYear);
      setGenderA(subj.gender);
      setNameA(subj.label);
      setHintA({ text: subj.parsed.note, tone: "valid" });
    } else {
      setInputB(displayVal);
      setYearB(subj.parsed.lunarYear);
      setGenderB(subj.gender);
      setNameB(subj.label);
      setHintB({ text: subj.parsed.note, tone: "valid" });
    }
  }, []);

  const handleDadInputChange = useCallback((val) => {
    setDadInput(val);
    const parsed = parseBirthInput(val);
    if (parsed) {
      setDadYear(parsed.lunarYear);
    }
  }, []);

  const handlePickDadYear = useCallback((yr) => {
    setDadInput(String(yr));
    setDadYear(yr);
    const pDad = parseBirthInput(String(yr));
    const pMom = parseBirthInput(String(momYear));
    if (pDad && pMom) {
      setBabyHint({ text: `Cha: ${pDad.note} • Mẹ: ${pMom.note}`, tone: "valid" });
    }
  }, [momYear]);

  const handleMomInputChange = useCallback((val) => {
    setMomInput(val);
    const parsed = parseBirthInput(val);
    if (parsed) {
      setMomYear(parsed.lunarYear);
    }
  }, []);

  const handlePickMomYear = useCallback((yr) => {
    setMomInput(String(yr));
    setMomYear(yr);
    const pDad = parseBirthInput(String(dadYear));
    const pMom = parseBirthInput(String(yr));
    if (pDad && pMom) {
      setBabyHint({ text: `Cha: ${pDad.note} • Mẹ: ${pMom.note}`, tone: "valid" });
    }
  }, [dadYear]);

  const handleSelectProfileForParent = useCallback(
    (subj, target) => {
      if (!subj) return;
      const displayVal = subj.parsed.solarStr || String(subj.parsed.lunarYear);
      if (target === "dad") {
        setDadInput(displayVal);
        setDadYear(subj.parsed.lunarYear);
        const pMom = parseBirthInput(String(momYear));
        setBabyHint({
          text: `Cha: ${subj.parsed.note}${pMom ? ` • Mẹ: ${pMom.note}` : ""}`,
          tone: "valid",
        });
      } else {
        setMomInput(displayVal);
        setMomYear(subj.parsed.lunarYear);
        const pDad = parseBirthInput(String(dadYear));
        setBabyHint({
          text: `${pDad ? `Cha: ${pDad.note} • ` : ""}Mẹ: ${subj.parsed.note}`,
          tone: "valid",
        });
      }
    },
    [dadYear, momYear]
  );

  const handleBabySubmit = useCallback(
    (e) => {
      e.preventDefault();
      const pDad = parseBirthInput(dadInput);
      const pMom = parseBirthInput(momInput);
      if (!pDad || !pMom) {
        setBabyHint({
          text: "Vui lòng nhập đủ năm sinh Âm hoặc ngày sinh Dương hợp lệ cho cả Cha và Mẹ.",
          tone: "error",
        });
        return;
      }
      setDadYear(pDad.lunarYear);
      setMomYear(pMom.lunarYear);
      setBabyHint({
        text: `Cha: ${pDad.note} • Mẹ: ${pMom.note}`,
        tone: "valid",
      });
    },
    [dadInput, momInput]
  );

  const shareUrl = useMemo(() => {
    const params = new URLSearchParams({ mode: activeMode });
    if (activeMode === "baby") {
      params.set("dad", String(dadYear));
      params.set("mom", String(momYear));
      params.set("start", String(babyStartYear));
    } else {
      params.set("a", String(yearA));
      params.set("ga", genderA);
      params.set("b", String(yearB));
      params.set("gb", genderB);
    }
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/hop-tuoi?${params.toString()}`;
  }, [activeMode, yearA, genderA, yearB, genderB, dadYear, momYear, babyStartYear]);

  const handleOpenShare = useCallback(() => {
    if (typeof window !== "undefined") {
      try {
        const parsedUrl = new URL(shareUrl);
        window.history.replaceState(null, "", `${parsedUrl.pathname}${parsedUrl.search}`);
      } catch {
        // Bỏ qua nếu môi trường không hỗ trợ replaceState
      }
    }
    setShareOpen(true);
  }, [shareUrl]);

  const shareBadge =
    activeMode === "baby"
      ? `Chọn Năm Sinh Con • ${babyStartYear}–${babyStartYear + 9}`
      : activeMode === "business"
        ? `Hợp Tác Làm Ăn • ${yearA} & ${yearB}`
        : `Hợp Tuổi Vợ Chồng • ${yearA} & ${yearB}`;

  const shareTitle =
    activeMode === "baby"
      ? `Chọn năm sinh con hợp Cha ${dadMeta.canChi} (${dadYear}) & Mẹ ${momMeta.canChi} (${momYear})`
      : pairResult
        ? `Xem tuổi ${activeMode === "business" ? "Làm Ăn" : "Vợ Chồng"}: ${pairResult.pA.canChi} (${pairResult.pA.year}) & ${pairResult.pB.canChi} (${pairResult.pB.year}) — ${pairResult.score}/100đ`
        : "Xem Tuổi Hợp – Xung Toàn Diện";

  const shareText =
    activeMode === "baby"
      ? `Top năm sinh con đẹp nhất: ${babyList
          .slice(0, 3)
          .map((item) => `${item.baby.year} ${item.baby.canChi} (${item.score}/100đ)`)
          .join(", ")}.`
      : pairResult
        ? `${pairResult.gradeLabel} • ${pairResult.pA.napAm} (Cung ${pairResult.pA.kua.name}) & ${pairResult.pB.napAm} (Cung ${pairResult.pB.kua.name}).`
        : "Đối chiếu Ngũ Hành Nạp Âm, Thiên Can, Địa Chi và Cung Phi Bát Trạch tại Lịch Phong Thủy.";

  const aiContextInput = useMemo(() => {
    if (activeMode === "baby") {
      return {
        analysisType: "hop_tuoi_sinh_con",
        father: {
          year: dadMeta.year,
          canChi: dadMeta.canChi,
          napAm: dadMeta.napAm,
          element: dadMeta.elementVn,
        },
        mother: {
          year: momMeta.year,
          canChi: momMeta.canChi,
          napAm: momMeta.napAm,
          element: momMeta.elementVn,
        },
        window: `${babyStartYear}-${babyStartYear + 9}`,
        topYears: babyList.slice(0, 5).map((item) => ({
          year: item.baby.year,
          canChi: item.baby.canChi,
          napAm: item.baby.napAm,
          score: item.score,
          grade: item.gradeLabel,
          bridgeNote: item.bridgeNote || null,
        })),
      };
    }

    if (!pairResult) return {};
    return {
      analysisType: activeMode === "business" ? "hop_tuoi_lam_an" : "hop_tuoi_vo_chong",
      score: pairResult.score,
      grade: pairResult.gradeLabel,
      personA: {
        name: pairResult.pA.displayName,
        year: pairResult.pA.year,
        gender: pairResult.pA.genderLabel,
        canChi: pairResult.pA.canChi,
        napAm: pairResult.pA.napAm,
        element: pairResult.pA.elementVn,
        cungPhi: `${pairResult.pA.kua.name} (${pairResult.pA.kua.groupLabel})`,
      },
      personB: {
        name: pairResult.pB.displayName,
        year: pairResult.pB.year,
        gender: pairResult.pB.genderLabel,
        canChi: pairResult.pB.canChi,
        napAm: pairResult.pB.napAm,
        element: pairResult.pB.elementVn,
        cungPhi: `${pairResult.pB.kua.name} (${pairResult.pB.kua.groupLabel})`,
      },
      criteria: pairResult.criteria.map((c) => ({
        title: c.title,
        score: `${c.score}/${c.max}`,
        label: c.label,
        desc: c.desc,
      })),
    };
  }, [activeMode, dadMeta, momMeta, babyStartYear, babyList, pairResult]);

  const aiPageSummary = useMemo(() => {
    if (activeMode === "baby") {
      const topStr = babyList
        .slice(0, 5)
        .map(
          (item) =>
            `${item.baby.year} ${item.baby.canChi} (${item.baby.napAm}, ${item.score}/100đ - ${item.gradeLabel}${item.bridgeNote ? `, ${item.bridgeNote}` : ""})`
        )
        .join("; ");
      return [
        `Chế độ: Chọn Năm Sinh Con (${babyStartYear}–${babyStartYear + 9}).`,
        `Cha: ${dadMeta.year} ${dadMeta.canChi} (${dadMeta.napAm}, hành ${dadMeta.elementVn}); Mẹ: ${momMeta.year} ${momMeta.canChi} (${momMeta.napAm}, hành ${momMeta.elementVn}).`,
        topStr ? `Top năm sinh con đẹp: ${topStr}.` : "",
      ]
        .filter(Boolean)
        .join("\n")
        .slice(0, 1850);
    }

    if (!pairResult) return "";
    const modeLabel = activeMode === "business" ? "Làm Ăn" : "Vợ Chồng";
    const criteriaStr = pairResult.criteria
      .map((c) => `${c.title}: ${c.score}/${c.max} (${c.label})`)
      .join("; ");
    return [
      `Chế độ: Xem Tuổi ${modeLabel} — Tổng điểm ${pairResult.score}/100 (${pairResult.gradeLabel}).`,
      `Người A (${pairResult.pA.displayName}): ${pairResult.pA.year} ${pairResult.pA.canChi}, ${pairResult.pA.genderLabel}, ${pairResult.pA.napAm}, Cung ${pairResult.pA.kua.name} (${pairResult.pA.kua.groupLabel}).`,
      `Người B (${pairResult.pB.displayName}): ${pairResult.pB.year} ${pairResult.pB.canChi}, ${pairResult.pB.genderLabel}, ${pairResult.pB.napAm}, Cung ${pairResult.pB.kua.name} (${pairResult.pB.kua.groupLabel}).`,
      `Chi tiết 4 trụ cột: ${criteriaStr}.`,
    ]
      .join("\n")
      .slice(0, 1850);
  }, [activeMode, dadMeta, momMeta, babyStartYear, babyList, pairResult]);

  return (
    <div className="xt-page" id="xt-page-root">
      <div className="container">
        {/* ==================== 1. BENTO HERO & CHUYỂN 3 CHẾ ĐỘ ==================== */}
        <section className="xt-hero" aria-label="Chọn chế độ xem tuổi hợp xung">
          <div className="xt-hero__bar">
            <div className="xt-hero__brand">
              <span className="xt-hero__badge">
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="xt-hero__badge-ico"
                />
                <span>Nạp Âm • Can Chi • Cung Phi Bát Trạch</span>
              </span>
              <h1 className="xt-hero__title">
                Xem Tuổi <span>Hợp – Xung</span> Toàn Diện
              </h1>
              <p className="xt-hero__sub">
                Đối chiếu chính xác theo năm Âm lịch (tự xử lý người sinh trước Tết) cho 3 nhu cầu
                trọng yếu: Hôn nhân, Hợp tác kinh doanh và Chọn năm sinh con hợp cả bố lẫn mẹ.
              </p>
            </div>

            <SlidingPills
              id="xt-mode-tabs"
              value={activeMode}
              onChange={setActiveMode}
              options={MODE_OPTIONS}
              ariaLabel="3 chế độ xem tuổi"
              className="xt-mode-tabs"
            />
          </div>
        </section>

        {/* ==================== CHẾ ĐỘ 1 & 2: VỢ CHỒNG / LÀM ĂN (2 NGƯỜI) ==================== */}
        {activeMode !== "baby" ? (
          <div id="xt-panel-pair">
            <XemTuoiPairForm
              activeMode={activeMode}
              yearOptions={YEAR_OPTIONS}
              inputA={inputA}
              onInputAChange={handleInputAChange}
              yearA={yearA}
              onPickYearA={handlePickYearA}
              genderA={genderA}
              onGenderAChange={setGenderA}
              hintA={hintA}
              inputB={inputB}
              onInputBChange={handleInputBChange}
              yearB={yearB}
              onPickYearB={handlePickYearB}
              genderB={genderB}
              onGenderBChange={setGenderB}
              hintB={hintB}
              onSwap={handleSwap}
              onSubmit={handlePairSubmit}
              isAuthenticated={isAuthenticated}
              profileSubjects={profileSubjects}
              profileTarget={profileTarget}
              onProfileTargetChange={setProfileTarget}
              onSelectProfileSubject={handleSelectProfileSubject}
              onOpenShare={handleOpenShare}
              onOpenAi={() => setAiOpen(true)}
              onOpenGuide={() => setGuideOpen(true)}
            />

            <XemTuoiPairResult result={pairResult} />
          </div>
        ) : (
          /* ==================== CHẾ ĐỘ 3: CHỌN NĂM SINH CON ==================== */
          <XemTuoiBabyPanel
            yearOptions={YEAR_OPTIONS}
            dadInput={dadInput}
            onDadInputChange={handleDadInputChange}
            dadYear={dadYear}
            onPickDadYear={handlePickDadYear}
            momInput={momInput}
            onMomInputChange={handleMomInputChange}
            momYear={momYear}
            onPickMomYear={handlePickMomYear}
            babyStartYear={babyStartYear}
            rangeOptions={rangeOptions}
            onRangeChange={setBabyStartYear}
            babyHint={babyHint}
            onSubmit={handleBabySubmit}
            dadMeta={dadMeta}
            momMeta={momMeta}
            babyList={babyList}
            onSelectBabyItem={setSelectedBabyItem}
            isAuthenticated={isAuthenticated}
            profileSubjects={profileSubjects}
            babyProfileTarget={babyProfileTarget}
            onBabyProfileTargetChange={setBabyProfileTarget}
            onSelectProfileForParent={handleSelectProfileForParent}
            onOpenShare={handleOpenShare}
            onOpenAi={() => setAiOpen(true)}
            onOpenGuide={() => setGuideOpen(true)}
          />
        )}
      </div>

      {/* MODAL CHI TIẾT 6 TIÊU CHÍ NĂM SINH CON (BentoModal) */}
      <XemTuoiBabyModal
        item={selectedBabyItem}
        onClose={() => setSelectedBabyItem(null)}
      />

      {/* MODAL HƯỚNG DẪN CHẤM ĐIỂM & HÓA GIẢI (BentoModal) */}
      <XemTuoiGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* MODAL CHIA SẺ ĐA KÊNH */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={shareBadge}
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết kết quả xem tuổi hợp – xung hoặc chia sẻ nhanh tới người thân và đối tác."
      />

      {/* DRAWER HỎI AI LUẬN SÂU THEO DỮ LIỆU DETERMINISTIC */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="bazi"
        subTopic="xemtuoi"
        contextTitle={shareTitle}
        contextSummary={shareText}
        pageSummary={aiPageSummary}
        contextInput={aiContextInput}
      />
    </div>
  );
}

export default XemTuoiView;
