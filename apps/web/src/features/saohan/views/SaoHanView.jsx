"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppLink as Link,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  GenderToggle,
  ShareModal,
  SlidingPills,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  useCreateFamilyMemberMutation,
  useListFamilyMembersQuery,
} from "@/store/api/familyMemberApi.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import SaoHanDetailModal from "../components/SaoHanDetailModal.jsx";
import {
  buildPlainTextTable,
  evaluatePerson,
  exportPdfPrint,
  exportWordDoc,
  getCanChiYear,
  parseBirthInput,
} from "../utils/saohan-engine.js";

const MANUAL_LIST_KEY = "feng_shui_saohan_manual_list_v1";

const ELEMENT_CLASS_MAP = {
  metal: "is-kim",
  wood: "is-moc",
  water: "is-thuy",
  fire: "is-hoa",
  earth: "is-tho",
};

const BIRTH_MODE_OPTIONS = [
  { value: "quick", label: "Nhập nhanh" },
  { value: "picker", label: "Chọn lịch DL" },
];

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1900, maxYear: 2100 });

const MONTH_OPTIONS = buildMonthPickerOptions();

function pad2(n) {
  return String(n).padStart(2, "0");
}

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function loadManualMembersFromStorage() {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(MANUAL_LIST_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveManualMembersToStorage(list) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MANUAL_LIST_KEY, JSON.stringify(list));
  } catch {
    // Bỏ qua nếu bộ nhớ bị hạn chế
  }
}

async function copyTextSafe(text) {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback textarea bên dưới
  }
  if (typeof document === "undefined") return false;
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

export function SaoHanView() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 30, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );
  const [createFamilyMember, { isLoading: isSavingFamily }] =
    useCreateFamilyMemberMutation();

  // Neo năm xem hạn theo SSR để đảm bảo 0 lỗi React Hydration #418
  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);
  const queryYearParam = searchParams.get("year");
  const initialViewYear = useMemo(() => {
    const yr = Number(queryYearParam);
    if (yr >= 1900 && yr <= 2100) return yr;
    return ssrNow.year;
  }, [queryYearParam, ssrNow.year]);

  const queryQuickMember = useMemo(() => {
    const rawBirth = searchParams.get("birth");
    if (!rawBirth || !parseBirthInput(rawBirth)) return null;
    const rawGender = searchParams.get("gender");
    const gender = rawGender === "female" || rawGender === "nu" ? "female" : "male";
    const name = (searchParams.get("name") || "").trim() || "Thành viên tra cứu";
    return {
      id: "url_query_member",
      name,
      birthInput: rawBirth,
      gender,
      source: "query",
      relation: "Tra cứu nhanh",
    };
  }, [searchParams]);

  const [viewYear, setViewYear] = useState(initialViewYear);
  const [manualMembers, setManualMembers] = useState([]);

  // Form state thêm thành viên
  const [inputName, setInputName] = useState("");
  const [activeGender, setActiveGender] = useState("male");
  const [birthInputMode, setBirthInputMode] = useState("quick");
  const [inputBirth, setInputBirth] = useState("");
  const [pickDay, setPickDay] = useState(13);
  const [pickMonth, setPickMonth] = useState(1);
  const [pickYear, setPickYear] = useState(1987);
  const [saveToProfile, setSaveToProfile] = useState(false);

  const [feedback, setFeedback] = useState("");
  const [selectedRow, setSelectedRow] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const feedbackTimerRef = useRef(null);
  const nameInputRef = useRef(null);
  const birthInputRef = useRef(null);

  const showFeedback = useCallback((msg) => {
    setFeedback(msg);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback("");
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Cập nhật năm thực tế sau mount nếu URL không cố định ?year= + nạp danh sách tạm từ localStorage
  useEffect(() => {
    if (!queryYearParam) {
      const liveYear = getVietnamDateParts().year;
      setViewYear((prev) => (prev === liveYear ? prev : liveYear));
    }
    setManualMembers(loadManualMembersFromStorage());

    const handleStorage = (e) => {
      if (e.key === MANUAL_LIST_KEY) {
        setManualMembers(loadManualMembersFromStorage());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [queryYearParam]);

  const syncUrlYear = useCallback((nextYr) => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("year", String(nextYr));
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Bỏ qua nếu môi trường không hỗ trợ replaceState
    }
  }, []);

  const handleChangeViewYear = useCallback(
    (nextYr) => {
      const clamped = Math.max(1900, Math.min(2100, Number(nextYr) || ssrNow.year));
      setViewYear(clamped);
      syncUrlYear(clamped);
    },
    [ssrNow.year, syncUrlYear]
  );

  // Tự động đồng bộ Bản thân + Người thân từ Hồ sơ khi đã đăng nhập
  const profileMembers = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    if (user?.birthDate) {
      list.push({
        id: "profile_self",
        name: user.fullName || "Bản thân",
        birthInput: user.birthDate,
        gender: user.gender === "female" ? "female" : "male",
        source: "self",
        relation: "Bản thân",
      });
    }
    const famItems = familyData?.items || [];
    for (const fm of famItems) {
      if (!fm?.birthDate) continue;
      list.push({
        id: `profile_fam_${fm.id}`,
        rawFamilyId: fm.id,
        name: fm.fullName || "Người thân",
        birthInput: fm.birthDate,
        gender: fm.gender === "female" ? "female" : "male",
        source: "family",
        relation: fm.relation || "Người thân",
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  // Kết hợp danh sách Hồ sơ + URL quick query (nếu có) + Danh sách nhập tạm
  const evaluatedRows = useMemo(() => {
    const combined = [...profileMembers];
    if (queryQuickMember) {
      combined.push(queryQuickMember);
    }
    combined.push(...manualMembers);
    return combined.map((m) => evaluatePerson(m, viewYear)).filter(Boolean);
  }, [profileMembers, queryQuickMember, manualMembers, viewYear]);

  const kpiCounts = useMemo(() => {
    let good = 0;
    let neutral = 0;
    let bad = 0;
    for (const row of evaluatedRows) {
      if (!row.star) continue;
      if (row.star.level === "good") good += 1;
      else if (row.star.level === "bad") bad += 1;
      else neutral += 1;
    }
    return { good, neutral, bad };
  }, [evaluatedRows]);

  const dayOptions = useMemo(
    () => buildDayPickerOptions(getDaysInMonth(pickYear, pickMonth)),
    [pickYear, pickMonth]
  );

  const safePickDay = Math.min(pickDay, dayOptions.length);

  const activeBirthRawValue =
    birthInputMode === "picker"
      ? `${pad2(safePickDay)}/${pad2(pickMonth)}/${pickYear}`
      : inputBirth.trim();

  const birthPreview = useMemo(() => {
    if (!activeBirthRawValue) {
      return {
        tone: "",
        text: "Hệ thống tự nhận diện sinh trước Tết để tính đúng tuổi mụ Âm lịch.",
      };
    }
    const parsed = parseBirthInput(activeBirthRawValue);
    if (parsed) {
      return {
        tone: "is-valid",
        text: `Nhận diện: ${parsed.displayBirth} — ${parsed.note}`,
      };
    }
    return {
      tone: "is-error",
      text: "Định dạng chưa đúng. Hãy nhập năm 4 chữ số (VD: 1986) hoặc ngày dd/mm/yyyy (VD: 20/01/1987).",
    };
  }, [activeBirthRawValue]);

  const handleSwitchBirthMode = useCallback(
    (nextMode) => {
      if (nextMode === "picker" && birthInputMode === "quick") {
        const parsed = parseBirthInput(inputBirth.trim());
        if (parsed?.mode === "solarDate") {
          setPickDay(parsed.solarDay);
          setPickMonth(parsed.solarMonth);
          setPickYear(parsed.solarYear);
        }
      }
      setBirthInputMode(nextMode);
    },
    [birthInputMode, inputBirth]
  );

  const handleSubmitForm = useCallback(
    async (e) => {
      e.preventDefault();
      const name = inputName.trim();
      const parsed = parseBirthInput(activeBirthRawValue);

      if (name.length < 2) {
        showFeedback("Vui lòng nhập họ và tên tối thiểu 2 ký tự.");
        nameInputRef.current?.focus();
        return;
      }
      if (!parsed) {
        birthInputRef.current?.focus();
        showFeedback("Vui lòng nhập năm sinh Âm (4 chữ số) hoặc ngày Dương lịch dd/mm/yyyy hợp lệ.");
        return;
      }

      if (isAuthenticated && saveToProfile) {
        const isoDate =
          parsed.mode === "solarDate"
            ? `${parsed.solarYear}-${pad2(parsed.solarMonth)}-${pad2(parsed.solarDay)}`
            : `${parsed.lunarYear}-06-15`;
        try {
          await createFamilyMember({
            fullName: name,
            relation: "Người thân",
            birthDate: isoDate,
            gender: activeGender,
          }).unwrap();
          setSaveToProfile(false);
          setInputName("");
          setInputBirth("");
          showFeedback(`Đã thêm ${name} vào bảng và lưu vào Danh sách Người thân trên Hồ sơ!`);
          return;
        } catch {
          showFeedback("Không lưu được lên máy chủ — đã thêm tạm vào bảng trên trình duyệt.");
        }
      }

      const nextList = [
        ...manualMembers,
        {
          id: `manual_${Date.now()}`,
          name,
          birthInput: activeBirthRawValue,
          gender: activeGender,
          source: "manual",
        },
      ];
      setManualMembers(nextList);
      saveManualMembersToStorage(nextList);
      setInputName("");
      setInputBirth("");
      showFeedback(`Đã thêm ${name} (${parsed.displayBirth}) vào bảng sao hạn.`);
    },
    [
      inputName,
      activeBirthRawValue,
      isAuthenticated,
      saveToProfile,
      activeGender,
      createFamilyMember,
      manualMembers,
      showFeedback,
    ]
  );

  const handleQuickDemoAdd = useCallback(() => {
    const demo = {
      id: `manual_demo_${Date.now()}`,
      name: "Gia chủ mẫu (1986)",
      birthInput: "1986",
      gender: "male",
      source: "manual",
    };
    const nextList = [...manualMembers, demo];
    setManualMembers(nextList);
    saveManualMembersToStorage(nextList);
    showFeedback("Đã thêm mẫu Nam sinh năm 1986 (Bính Dần) vào bảng để bạn trải nghiệm nhanh.");
  }, [manualMembers, showFeedback]);

  const handleDeleteManual = useCallback(
    (id) => {
      const nextList = manualMembers.filter((m) => String(m.id) !== String(id));
      setManualMembers(nextList);
      saveManualMembersToStorage(nextList);
      showFeedback("Đã xóa thành viên khỏi danh sách tạm.");
    },
    [manualMembers, showFeedback]
  );

  const handleClearManual = useCallback(() => {
    if (!manualMembers.length) {
      showFeedback(
        "Không có thành viên nhập tạm nào để xóa (các thành viên từ Hồ sơ được giữ nguyên)."
      );
      return;
    }
    setManualMembers([]);
    saveManualMembersToStorage([]);
    showFeedback("Đã xóa toàn bộ danh sách nhập tạm.");
  }, [manualMembers.length, showFeedback]);

  const handleExportPdf = useCallback(() => {
    if (!evaluatedRows.length) {
      showFeedback("Bảng đang trống — hãy thêm ít nhất 1 thành viên trước khi xuất PDF.");
      return;
    }
    const ok = exportPdfPrint(evaluatedRows, viewYear);
    if (!ok) {
      showFeedback("Trình duyệt đang chặn cửa sổ in — vui lòng cho phép popup để lưu PDF.");
    }
  }, [evaluatedRows, viewYear, showFeedback]);

  const handleExportWord = useCallback(() => {
    if (!evaluatedRows.length) {
      showFeedback("Bảng đang trống — hãy thêm ít nhất 1 thành viên trước khi xuất Word.");
      return;
    }
    exportWordDoc(evaluatedRows, viewYear);
    showFeedback(`Đã tải xuống file bang-sao-han-${viewYear}.doc.`);
  }, [evaluatedRows, viewYear, showFeedback]);

  const handleCopyTable = useCallback(async () => {
    if (!evaluatedRows.length) {
      showFeedback("Bảng đang trống — chưa có dữ liệu để sao chép.");
      return;
    }
    const text = buildPlainTextTable(evaluatedRows, viewYear);
    const copied = await copyTextSafe(text);
    showFeedback(
      copied
        ? "Đã sao chép trọn bộ bảng Sao Hạn vào bộ nhớ tạm!"
        : "Trình duyệt không cho phép sao chép tự động — bạn có thể dùng nút Xuất Word."
    );
  }, [evaluatedRows, viewYear, showFeedback]);

  const canChiYear = getCanChiYear(viewYear);

  const shareUrl = useMemo(() => {
    const params = new URLSearchParams({ year: String(viewYear) });
    const firstRow = evaluatedRows[0];
    if (firstRow) {
      params.set("birth", firstRow.birth.solarDateStr || String(firstRow.birth.lunarYear));
      params.set("gender", firstRow.gender);
    }
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/sao-han?${params.toString()}`;
  }, [viewYear, evaluatedRows]);

  const shareTitle = `Bảng Sao Hạn Gia Đình Năm ${viewYear} (${canChiYear})`;
  const shareText = evaluatedRows.length
    ? `Tổng quan ${evaluatedRows.length} thành viên năm ${viewYear} (${canChiYear}): ${kpiCounts.good} Cát tinh, ${kpiCounts.neutral} Trung tinh, ${kpiCounts.bad} sao cần lưu ý hóa giải.`
    : `Tra cứu bảng Sao Hạn Gia Đình năm ${viewYear} (${canChiYear}): Cửu Diệu, Bát Hạn, Tam Tai, Kim Lâu, Hoang Ốc & Thái Tuế.`;

  const aiContextInput = useMemo(
    () => ({
      analysisType: "sao_han_gia_dinh",
      viewYear,
      canChiYear,
      summaryCounts: kpiCounts,
      members: evaluatedRows.slice(0, 10).map((r) => ({
        name: r.name,
        gender: r.genderLabel,
        lunarBirthYear: r.birth.lunarYear,
        tuoiMu: r.tuoiMu,
        star: r.star ? `${r.star.name} (${r.star.elementVn}, ${r.star.levelLabel})` : "Dưới 10 tuổi",
        han: r.han ? `${r.han.name} (${r.han.levelLabel})` : "Chưa tính",
        tamTai: r.tamTai.label,
        kimLau: r.kimLau.label,
        hoangOc: r.hoangOc.label,
        thaiTue: r.thaiTue?.label || "Không phạm",
      })),
    }),
    [viewYear, canChiYear, kpiCounts, evaluatedRows]
  );

  const aiPageSummary = useMemo(() => {
    const header = `Bảng Sao Hạn Gia Đình năm ${viewYear} (${canChiYear}): ${evaluatedRows.length} thành viên (${kpiCounts.good} Cát tinh, ${kpiCounts.neutral} Trung tinh, ${kpiCounts.bad} sao cần lưu ý).`;
    const memberLines = evaluatedRows.slice(0, 8).map((r) => {
      const starText = r.star ? `${r.star.name} (${r.star.levelLabel})` : "Dưới 10 tuổi";
      const hanText = r.han ? `${r.han.name} (${r.han.levelLabel})` : "Chưa tính";
      return `- ${r.name} (${r.genderLabel}, ${r.birth.lunarYear}, ${r.tuoiMu} tuổi mụ): Sao ${starText}, Hạn ${hanText}, Tam Tai: ${r.tamTai.label}, Kim Lâu: ${r.kimLau.label}, Hoang Ốc: ${r.hoangOc.label}, Thái Tuế: ${r.thaiTue?.label || "Không phạm"}.`;
    });
    return [header, ...memberLines].join("\n").slice(0, 1850);
  }, [viewYear, canChiYear, kpiCounts, evaluatedRows]);

  return (
    <div className="sh-page" id="sh-page-root">
      <div className="container">
        {/* ==================== 1. BENTO CONTROL BAR & CHỌN NĂM XEM ==================== */}
        <section className="sh-hero" aria-label="Điều khiển tra cứu Sao Hạn">
          <div className="sh-hero__bar">
            <div className="sh-hero__brand">
              <span className="sh-hero__badge">
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="sh-hero__badge-ico"
                />
                <span>Cửu Diệu • Bát Hạn • Tam Tai</span>
              </span>
              <h1 className="sh-hero__title">
                Bảng Sao Hạn Gia Đình{" "}
                <span id="sh-hero-year-label">
                  Năm {viewYear} ({canChiYear})
                </span>
              </h1>
              <p className="sh-hero__sub">
                Nhập năm Âm lịch hoặc ngày Dương lịch (tự đổi năm Âm nếu sinh trước Tết) để lập bảng
                sao chiếu mệnh, niên hạn 8 năm, Tam Tai, Kim Lâu, Hoang Ốc, Thái Tuế và lịch cúng
                giải hạn cho cả nhà.
              </p>
            </div>

            <div className="sh-hero__year-box">
              <span className="sh-field__label">Năm Âm lịch cần xem</span>
              <div className="bento-year-stepper sh-year-stepper">
                <button
                  type="button"
                  className="bento-year-stepper__btn"
                  id="sh-year-prev"
                  aria-label="Lùi 1 năm"
                  title="Lùi 1 năm"
                  onClick={() => handleChangeViewYear(viewYear - 1)}
                >
                  <i className="sh-sym sh-sym--minus" aria-hidden="true" />
                </button>
                <BentoPicker
                  id="sh-year-bento"
                  value={viewYear}
                  onChange={handleChangeViewYear}
                  options={YEAR_OPTIONS}
                  variant="years"
                  size="sm"
                  align="right"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  renderSummary={() => formatYearCanChiSummary(viewYear)}
                  headerTitle="Chọn Năm Xem Sao Hạn"
                  ariaLabel="Chọn năm Âm lịch xem sao hạn"
                />
                <button
                  type="button"
                  className="bento-year-stepper__btn"
                  id="sh-year-next"
                  aria-label="Tăng 1 năm"
                  title="Tăng 1 năm"
                  onClick={() => handleChangeViewYear(viewYear + 1)}
                >
                  <i className="sh-sym sh-sym--plus" aria-hidden="true" />
                </button>
              </div>

              <div className="sh-hero__tools">
                <button
                  type="button"
                  className="sh-btn sh-btn--ghost sh-btn--sm"
                  onClick={() => setShareOpen(true)}
                >
                  Chia sẻ
                </button>
                <button
                  type="button"
                  className="sh-btn sh-btn--primary sh-btn--sm"
                  onClick={() => setAiOpen(true)}
                >
                  Hỏi AI Luận Sâu
                </button>
              </div>
            </div>
          </div>

          {/* Dải đồng bộ tự động từ Hồ sơ cá nhân */}
          <div
            className={`sh-sync-strip${isAuthenticated ? "" : " is-guest"}`}
            id="sh-sync-strip"
            aria-live="polite"
          >
            <span className="sh-sync-strip__dot" aria-hidden="true" />
            <p className="sh-sync-strip__text" id="sh-sync-text">
              {isAuthenticated ? (
                <>
                  Đã tự động đồng bộ <strong>{profileMembers.length} thành viên</strong> từ Hồ sơ
                  của <strong>{user?.fullName || "bạn"}</strong>. Mọi thay đổi ở mục Gia đình trên
                  Hồ sơ sẽ tự cập nhật tại đây.
                </>
              ) : (
                <>
                  Đăng nhập tài khoản để bảng Sao Hạn{" "}
                  <strong>tự động nạp sẵn Bản thân &amp; Người thân</strong> ngay trong Hồ sơ mỗi
                  năm mà không cần nhập lại.
                </>
              )}
            </p>
            <Link
              to={isAuthenticated ? "/ho-so#family" : "/dang-nhap"}
              className="sh-sync-strip__link"
              id="sh-sync-link"
            >
              <span>
                {isAuthenticated ? "Quản lý Gia đình trên Hồ sơ" : "Đăng nhập để đồng bộ"}
              </span>
              <i className="sh-sym sh-sym--arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* ==================== 2. CỤM BENTO 2 CỘT: FORM NHẬP + TỔNG QUAN & XUẤT FILE ==================== */}
        <section className="sh-workspace" aria-label="Thêm thành viên và thống kê gia đạo">
          {/* Trái (7 cột): Form thêm thành viên vào bảng */}
          <article className="sh-card sh-form-card">
            <header className="sh-card__head">
              <div>
                <h2 className="sh-card__title">Thêm Thành Viên Vào Bảng</h2>
                <p className="sh-card__sub">
                  Gõ nhanh năm Âm (vd: <strong>1986</strong>) hoặc ngày Dương (vd:{" "}
                  <strong>20/01/1987</strong>) — hoặc chuyển sang <strong>Chọn lịch DL</strong>.
                </p>
              </div>
            </header>

            {isAuthenticated && profileMembers.length > 0 ? (
              <div className="sh-profile-bar" aria-label="Thành viên đã nạp từ Hồ sơ">
                <span className="sh-profile-bar__label">Đã nạp từ Hồ sơ:</span>
                {profileMembers.map((pm) => {
                  const row = evaluatedRows.find((r) => r.id === pm.id);
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      className="sh-profile-bar__chip"
                      onClick={() => row && setSelectedRow(row)}
                    >
                      <span>{pm.name}</span>
                      <small>{pm.relation}</small>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <form className="sh-form" id="sh-add-form" onSubmit={handleSubmitForm} noValidate>
              <div className="sh-form__row">
                <div className="sh-field">
                  <label htmlFor="sh-input-name" className="sh-field__label">
                    Họ và tên
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    id="sh-input-name"
                    className="sh-input"
                    placeholder="Ví dụ: Nguyễn Văn An"
                    autoComplete="name"
                    value={inputName}
                    onChange={(e) => setInputName(e.target.value)}
                    required
                  />
                </div>

                <div className="sh-field">
                  <span className="sh-field__label">Giới tính</span>
                  <GenderToggle
                    value={activeGender}
                    onChange={setActiveGender}
                    labels={{ male: "Nam mạng", female: "Nữ mạng" }}
                    ariaLabel="Chọn giới tính"
                    className="sh-gender-control"
                  />
                </div>
              </div>

              <div className="sh-form__row sh-form__row--birth">
                <div className="sh-field sh-field--grow">
                  <div className="sh-field__top">
                    <label htmlFor="sh-input-birth" className="sh-field__label">
                      Năm sinh Âm hoặc Ngày sinh Dương
                    </label>
                    <SlidingPills
                      idPrefix="sh-birth-mode"
                      value={birthInputMode}
                      onChange={handleSwitchBirthMode}
                      options={BIRTH_MODE_OPTIONS}
                      size="sm"
                      ariaLabel="Cách nhập ngày năm sinh"
                      className="sh-birth-mode"
                    />
                  </div>

                  {birthInputMode === "quick" ? (
                    <div id="sh-birth-quick-panel">
                      <input
                        ref={birthInputRef}
                        type="text"
                        id="sh-input-birth"
                        className="sh-input"
                        placeholder="VD: 1986 (năm Âm) hoặc 20/01/1987 (ngày Dương)"
                        autoComplete="off"
                        inputMode="text"
                        value={inputBirth}
                        onChange={(e) => setInputBirth(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="sh-picker-grid" id="sh-birth-picker-panel">
                      <BentoPicker
                        id="sh-birth-day"
                        value={safePickDay}
                        onChange={setPickDay}
                        options={dayOptions}
                        variant="days"
                        size="sm"
                        headerTitle="Chọn Ngày Dương Lịch"
                        ariaLabel="Chọn ngày sinh Dương lịch"
                      />
                      <BentoPicker
                        id="sh-birth-month"
                        value={pickMonth}
                        onChange={setPickMonth}
                        options={MONTH_OPTIONS}
                        variant="months"
                        size="sm"
                        headerTitle="Chọn Tháng Dương Lịch"
                        ariaLabel="Chọn tháng sinh Dương lịch"
                      />
                      <BentoPicker
                        id="sh-birth-year"
                        value={pickYear}
                        onChange={setPickYear}
                        options={YEAR_OPTIONS}
                        variant="years"
                        size="sm"
                        align="right"
                        searchable
                        searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                        renderSummary={() => formatYearCanChiSummary(pickYear)}
                        headerTitle="Chọn Năm Dương Lịch"
                        ariaLabel="Chọn năm sinh Dương lịch"
                      />
                    </div>
                  )}

                  <p
                    className={`sh-birth-preview ${birthPreview.tone}`.trim()}
                    id="sh-birth-preview"
                    aria-live="polite"
                  >
                    {birthPreview.text}
                  </p>
                </div>
              </div>

              <div className="sh-form__foot">
                {isAuthenticated ? (
                  <label className="sh-checkbox" id="sh-save-profile-wrap">
                    <input
                      type="checkbox"
                      id="sh-save-to-profile"
                      checked={saveToProfile}
                      onChange={(e) => setSaveToProfile(e.target.checked)}
                    />
                    <span>Lưu luôn vào Danh sách Người thân trên Hồ sơ</span>
                  </label>
                ) : (
                  <span className="sh-birth-preview">
                    Khách dùng tự do 100%, lưu tạm trên trình duyệt.
                  </span>
                )}

                <button
                  type="submit"
                  className="sh-btn sh-btn--primary"
                  id="sh-submit-btn"
                  disabled={isSavingFamily}
                >
                  <i className="sh-sym sh-sym--plus" aria-hidden="true" />
                  <span>{isSavingFamily ? "Đang lưu..." : "Thêm vào bảng"}</span>
                </button>
              </div>
            </form>
          </article>

          {/* Phải (5 cột): Thống kê nhanh cả nhà & Thanh xuất PDF / Word / Copy */}
          <article className="sh-card sh-summary-card">
            <header className="sh-card__head">
              <div>
                <h2 className="sh-card__title">
                  Tổng Quan Gia Đạo{" "}
                  <span id="sh-summary-year">
                    {viewYear} ({canChiYear})
                  </span>
                </h2>
                <p className="sh-card__sub" id="sh-summary-sub">
                  Bấm vào từng thành viên trong bảng để xem giờ cúng, hướng lạy, bài văn khấn và
                  cách hóa giải.
                </p>
              </div>
            </header>

            <div className="sh-kpi-grid" aria-live="polite">
              <div className="sh-kpi sh-kpi--good">
                <small>Cát tinh</small>
                <strong id="sh-kpi-good">{kpiCounts.good}</strong>
                <span>Thái Dương, Thái Âm, Mộc Đức, Thủy Diệu</span>
              </div>
              <div className="sh-kpi sh-kpi--neutral">
                <small>Trung tinh</small>
                <strong id="sh-kpi-neutral">{kpiCounts.neutral}</strong>
                <span>Thổ Tú, Vân Hán</span>
              </div>
              <div className="sh-kpi sh-kpi--bad">
                <small>Cần hóa giải</small>
                <strong id="sh-kpi-bad">{kpiCounts.bad}</strong>
                <span>La Hầu, Kế Đô, Thái Bạch</span>
              </div>
            </div>

            <div className="sh-export-bar" role="group" aria-label="Tiện ích xuất và sao chép bảng">
              <button
                type="button"
                className="sh-btn sh-btn--ghost"
                id="sh-export-pdf"
                onClick={handleExportPdf}
              >
                <i className="sh-sym sh-sym--print" aria-hidden="true" />
                <span>Xuất PDF</span>
              </button>
              <button
                type="button"
                className="sh-btn sh-btn--ghost"
                id="sh-export-word"
                onClick={handleExportWord}
              >
                <i className="sh-sym sh-sym--doc" aria-hidden="true" />
                <span>Xuất Word</span>
              </button>
              <button
                type="button"
                className="sh-btn sh-btn--ghost"
                id="sh-copy-table"
                onClick={handleCopyTable}
              >
                <i className="sh-sym sh-sym--copy" aria-hidden="true" />
                <span>Sao chép</span>
              </button>
              <button
                type="button"
                className="sh-btn sh-btn--danger-ghost"
                id="sh-clear-manual"
                onClick={handleClearManual}
              >
                <i className="sh-sym sh-sym--trash" aria-hidden="true" />
                <span>Xóa DS tạm</span>
              </button>
            </div>

            {feedback ? (
              <p className="sh-toast-inline" id="sh-inline-feedback" role="status" aria-live="polite">
                {feedback}
              </p>
            ) : null}
          </article>
        </section>

        {/* ==================== 3. BẢNG BENTO SAO HẠN GIA ĐÌNH (DESKTOP TABLE + MOBILE BENTO CARDS) ==================== */}
        <section className="sh-table-card" aria-labelledby="sh-table-heading">
          <header className="sh-table-card__head">
            <div>
              <h2 className="sh-card__title" id="sh-table-heading">
                Danh Sách Sao Chiếu Mệnh &amp; Niên Hạn
              </h2>
              <p className="sh-card__sub" id="sh-table-count-label">
                {evaluatedRows.length} thành viên trong bảng năm {viewYear}
              </p>
            </div>

            <div className="sh-table-card__legend" aria-hidden="true">
              <span className="sh-dot-legend sh-dot-legend--good">
                <i />
                Cát tinh
              </span>
              <span className="sh-dot-legend sh-dot-legend--neutral">
                <i />
                Trung tinh
              </span>
              <span className="sh-dot-legend sh-dot-legend--bad">
                <i />
                Hung tinh
              </span>
            </div>
          </header>

          <div className="sh-table-wrap" id="sh-table-wrap" aria-live="polite">
            {!evaluatedRows.length ? (
              <div className="sh-empty">
                <p>
                  Chưa có thành viên nào trong bảng. Hãy nhập <strong>Họ tên</strong> và{" "}
                  <strong>Năm sinh Âm / Ngày sinh Dương</strong> ở khung trên rồi bấm{" "}
                  <strong>Thêm vào bảng</strong> (hoặc{" "}
                  <Link to="/dang-nhap" style={{ color: "var(--primary-color)", fontWeight: 800 }}>
                    đăng nhập
                  </Link>{" "}
                  để tự nạp từ Hồ sơ).
                </p>
                <div className="sh-empty__actions">
                  <button
                    type="button"
                    className="sh-btn sh-btn--ghost sh-btn--sm"
                    onClick={handleQuickDemoAdd}
                  >
                    <i className="sh-sym sh-sym--sparkle" aria-hidden="true" />
                    <span>Thử nhanh mẫu 1986 (Bính Dần)</span>
                  </button>
                  <Link to="/xong-dat" className="sh-btn sh-btn--ghost sh-btn--sm">
                    <span>Xem Tuổi Xông Đất đầu năm</span>
                    <i className="sh-sym sh-sym--arrow-right" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <table className="sh-table">
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Họ và tên</th>
                    <th>Năm sinh Âm</th>
                    <th>Giới tính</th>
                    <th>Tuổi mụ</th>
                    <th>Sao</th>
                    <th>Hành</th>
                    <th>Hạn</th>
                    <th>Hạn phụ</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluatedRows.map((r, idx) => {
                    const sourceLabel =
                      r.source === "self"
                        ? "Bản thân"
                        : r.source === "family"
                          ? r.relation || "Hồ sơ"
                          : r.source === "query"
                            ? "Tra cứu"
                            : "";

                    const extraFlags = [];
                    if (r.tamTai?.has) extraFlags.push({ label: r.tamTai.label, safe: false });
                    if (r.kimLau?.has) extraFlags.push({ label: r.kimLau.label, safe: false });
                    if (r.hoangOc?.has) extraFlags.push({ label: r.hoangOc.label, safe: false });
                    if (r.thaiTue?.has) extraFlags.push({ label: r.thaiTue.label, safe: false });
                    if (!extraFlags.length && !r.isUnderAge) {
                      extraFlags.push({ label: "Không phạm hạn lớn", safe: true });
                    }

                    const canDelete = r.source === "manual";

                    return (
                      <tr key={r.id}>
                        <td>{idx + 1}</td>
                        <td data-label="Họ và tên">
                          <div className="sh-member-cell">
                            <strong>
                              {r.name}
                              {sourceLabel ? (
                                <span className="sh-source-tag">{sourceLabel}</span>
                              ) : null}
                            </strong>
                            {r.birth.beforeTet ? <small>{r.birth.note}</small> : null}
                          </div>
                        </td>
                        <td data-label="Năm sinh Âm">
                          <div className="sh-member-cell">
                            <strong>{r.birth.displayBirth}</strong>
                            {r.birth.solarDateStr && !r.birth.beforeTet ? (
                              <small>DL: {r.birth.solarDateStr}</small>
                            ) : null}
                          </div>
                        </td>
                        <td data-label="Giới tính">{r.genderLabel}</td>
                        <td data-label="Tuổi mụ">
                          <strong>{r.tuoiMu > 0 ? `${r.tuoiMu} tuổi` : "—"}</strong>
                        </td>
                        <td data-label="Sao chiếu mệnh">
                          {r.isFutureBirth ? (
                            <span className="sh-han-pill">Chưa sinh</span>
                          ) : r.isUnderAge ? (
                            <span className="sh-han-pill">Dưới 10 tuổi</span>
                          ) : (
                            <span className={`sh-star-pill sh-star-pill--${r.star.level}`}>
                              {r.star.name}
                            </span>
                          )}
                        </td>
                        <td data-label="Ngũ Hành">
                          {r.star ? (
                            <strong className={ELEMENT_CLASS_MAP[r.star.element] || ""}>
                              {r.star.elementVn}
                            </strong>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label="Niên hạn">
                          {r.han ? (
                            <span
                              className={`sh-han-pill${
                                r.han.level === "bad" ? " sh-han-pill--bad" : ""
                              }`}
                            >
                              {r.han.name}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label="Tam Tai / Kim Lâu / Hoang Ốc / Thái Tuế">
                          <div className="sh-extra-flags">
                            {extraFlags.map((flag) => (
                              <span
                                key={flag.label}
                                className={flag.safe ? "is-safe" : undefined}
                              >
                                {flag.label}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td data-label="Thao tác">
                          <div className="sh-row-actions">
                            <button
                              type="button"
                              className="sh-btn sh-btn--ghost sh-btn--sm"
                              onClick={() => setSelectedRow(r)}
                            >
                              <i className="sh-sym sh-sym--eye" aria-hidden="true" />
                              <span>Chi tiết</span>
                            </button>
                            {canDelete ? (
                              <button
                                type="button"
                                className="sh-icon-btn"
                                aria-label={`Xóa ${r.name}`}
                                title="Xóa khỏi danh sách tạm"
                                onClick={() => handleDeleteManual(r.id)}
                              >
                                <i className="sh-sym sh-sym--trash" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {/* MODAL CHI TIẾT CÚNG SAO & HÓA GIẢI (BentoModal) */}
      <SaoHanDetailModal row={selectedRow} onClose={() => setSelectedRow(null)} />

      {/* MODAL CHIA SẺ */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={`Sao Hạn Gia Đình • Năm ${viewYear} (${canChiYear})`}
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết bảng Sao Hạn Gia Đình để chia sẻ nhanh với người thân."
      />

      {/* DRAWER HỎI AI LUẬN SÂU */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="bazi"
        subTopic="saohan"
        contextTitle={shareTitle}
        contextSummary={shareText}
        pageSummary={aiPageSummary}
        contextInput={aiContextInput}
      />
    </div>
  );
}

export default SaoHanView;
