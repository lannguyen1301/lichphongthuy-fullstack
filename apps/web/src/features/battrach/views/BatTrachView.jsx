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
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useListFamilyMembersQuery } from "@/store/api/familyMemberApi.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import BatTrachCompass from "../components/BatTrachCompass.jsx";
import {
  BatTrachGuideModal,
  BatTrachSectorModal,
} from "../components/BatTrachModals.jsx";
import {
  analyzeBatTrach,
  normalizeDeg,
  parseBirthInput,
} from "../utils/battrach-engine.js";

const DIR_FILTER_OPTIONS = [
  { value: "all", label: "Tất cả (8)" },
  { value: "good", label: "4 Hướng Cát" },
  { value: "bad", label: "4 Hướng Hung" },
];

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1920, maxYear: 2100 });

function parseGenderParam(raw, fallback = "male") {
  if (raw === "female" || raw === "nu") return "female";
  if (raw === "male" || raw === "nam") return "male";
  return fallback;
}

export function BatTrachView() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 20, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  // Neo năm hiện tại chuẩn SSR để tuyệt đối không gây React Hydration Error #418
  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);
  const [referenceYear, setReferenceYear] = useState(ssrNow.year);

  const hasBirthQuery = Boolean(searchParams.get("birth") || searchParams.get("year"));

  const initialHost = useMemo(() => {
    const raw = searchParams.get("birth") || searchParams.get("year") || "1986";
    const parsed = parseBirthInput(raw);
    return {
      raw: parsed ? raw : "1986",
      year: parsed ? parsed.lunarYear : 1986,
      preview:
        parsed && (searchParams.get("birth") || searchParams.get("year"))
          ? { text: `Nhận diện: ${parsed.note}`, tone: "valid" }
          : {
              text: "Tự động đổi chuẩn năm Âm lịch nếu gia chủ sinh trước Tết Nguyên Đán.",
              tone: "",
            },
    };
  }, [searchParams]);

  const initialDeg = useMemo(() => {
    const rawDeg = searchParams.get("deg");
    if (rawDeg === null || rawDeg === "") return 180;
    const parsed = Number(rawDeg);
    return Number.isNaN(parsed) ? 180 : normalizeDeg(parsed);
  }, [searchParams]);

  const [hostInput, setHostInput] = useState(initialHost.raw);
  const [hostLunarYear, setHostLunarYear] = useState(initialHost.year);
  const [hostGender, setHostGender] = useState(() =>
    parseGenderParam(searchParams.get("gender"), "male")
  );
  const [hostPreview, setHostPreview] = useState(initialHost.preview);
  const [facingDeg, setFacingDeg] = useState(initialDeg);
  const [activeDirFilter, setActiveDirFilter] = useState("all");
  const [activeProfileKey, setActiveProfileKey] = useState("");

  const [selectedSector, setSelectedSector] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const hasAutoPrefilledRef = useRef(false);

  useEffect(() => {
    const liveYear = getVietnamDateParts().year;
    setReferenceYear((prev) => (prev === liveYear ? prev : liveYear));
  }, []);

  // Danh sách Hồ sơ Bản mệnh & Người thân (chỉ nạp khi đã đăng nhập)
  const profileSubjects = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    if (user?.birthDate) {
      const parsed = parseBirthInput(user.birthDate);
      if (parsed) {
        list.push({
          key: "self",
          name: user.fullName || "Hồ sơ của tôi",
          relation: "Bản mệnh",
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
        id: m.id,
        name: m.fullName || "Người thân",
        relation: m.relation || "Người thân",
        gender: m.gender === "female" ? "female" : "male",
        parsed,
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  const familyOnlyList = useMemo(
    () => profileSubjects.filter((item) => item.key !== "self"),
    [profileSubjects]
  );

  const selfSubject = useMemo(
    () => profileSubjects.find((item) => item.key === "self") || null,
    [profileSubjects]
  );

  // Tự động đồng bộ từ Hồ sơ khi thành viên đăng nhập (nếu URL không truyền tuổi cố định)
  useEffect(() => {
    if (!isAuthenticated || hasBirthQuery || hasAutoPrefilledRef.current) return;
    if (!selfSubject) return;

    hasAutoPrefilledRef.current = true;
    const displayVal = selfSubject.parsed.solarStr || String(selfSubject.parsed.lunarYear);
    setHostInput(displayVal);
    setHostLunarYear(selfSubject.parsed.lunarYear);
    setHostGender(selfSubject.gender);
    setActiveProfileKey("self");
    setHostPreview({
      text: `Đã tự đồng bộ từ Hồ sơ: ${selfSubject.parsed.note}`,
      tone: "valid",
    });
  }, [isAuthenticated, hasBirthQuery, selfSubject]);

  const analysis = useMemo(
    () => analyzeBatTrach(hostLunarYear, hostGender, facingDeg),
    [hostLunarYear, hostGender, facingDeg]
  );

  const { kua, compass, facingResult, sittingResult, goodSectors, badSectors, rooms } = analysis;

  const visibleSectors = useMemo(() => {
    if (activeDirFilter === "good") return goodSectors;
    if (activeDirFilter === "bad") return badSectors;
    return [...goodSectors, ...badSectors];
  }, [activeDirFilter, goodSectors, badSectors]);

  const familyComparisons = useMemo(() => {
    if (!familyOnlyList.length) return [];
    return familyOnlyList.map((fm) => {
      const res = analyzeBatTrach(fm.parsed.lunarYear, fm.gender, compass.deg);
      return {
        ...fm,
        kua: res.kua,
        facingResult: res.facingResult,
      };
    });
  }, [familyOnlyList, compass.deg]);

  const handleHostInputChange = useCallback((val) => {
    setHostInput(val);
    setActiveProfileKey("");
    const trimmed = val.trim();
    if (!trimmed) {
      setHostPreview({
        text: "Tự động đổi chuẩn năm Âm lịch nếu gia chủ sinh trước Tết Nguyên Đán.",
        tone: "",
      });
      return;
    }
    const parsed = parseBirthInput(trimmed);
    if (parsed) {
      setHostLunarYear(parsed.lunarYear);
      setHostPreview({
        text: `Nhận diện: ${parsed.note}`,
        tone: "valid",
      });
    } else {
      setHostPreview({
        text: "Nhập năm Âm 4 chữ số (VD: 1986) hoặc ngày Dương dd/mm/yyyy.",
        tone: "error",
      });
    }
  }, []);

  const handlePickYear = useCallback((yr) => {
    const parsed = parseBirthInput(String(yr));
    setHostInput(String(yr));
    setHostLunarYear(yr);
    setActiveProfileKey("");
    if (parsed) {
      setHostPreview({
        text: `Nhận diện: ${parsed.note}`,
        tone: "valid",
      });
    }
  }, []);

  const handleSubmitForm = useCallback(
    (e) => {
      e.preventDefault();
      const parsed = parseBirthInput(hostInput);
      if (!parsed) {
        setHostPreview({
          text: "Vui lòng nhập năm sinh hợp lệ (VD: 1986 hoặc 13/01/1987).",
          tone: "error",
        });
        return;
      }
      setHostLunarYear(parsed.lunarYear);
      setHostPreview({
        text: `Nhận diện: ${parsed.note}`,
        tone: "valid",
      });
    },
    [hostInput]
  );

  const handleApplySubject = useCallback((subj) => {
    if (!subj) return;
    const displayVal = subj.parsed.solarStr || String(subj.parsed.lunarYear);
    setHostInput(displayVal);
    setHostLunarYear(subj.parsed.lunarYear);
    setHostGender(subj.gender);
    setActiveProfileKey(subj.key);
    setHostPreview({
      text: `Đã nạp từ Hồ sơ (${subj.name}): ${subj.parsed.note}`,
      tone: "valid",
    });
  }, []);

  const shareUrl = useMemo(() => {
    const params = new URLSearchParams({
      year: String(hostLunarYear),
      gender: hostGender,
      deg: String(compass.deg),
    });
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/bat-trach?${params.toString()}`;
  }, [hostLunarYear, hostGender, compass.deg]);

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

  const shareTitle = `Bát Trạch Cung ${kua.name} (${kua.lunarYear} ${kua.canChi} • ${kua.genderLabel}) — Hướng ${compass.facingDir.name} ${compass.deg}°`;
  const shareText = `${kua.groupLabel} • ${compass.label24} (${compass.deg}°) gặp cung ${facingResult.starName} (${facingResult.isGood ? "Hướng Cát" : "Hướng Hung"}).`;

  const aiContextInput = useMemo(
    () => ({
      analysisType: "bat_trach_huong_nha",
      referenceYear,
      host: {
        lunarYear: kua.lunarYear,
        canChi: kua.canChi,
        gender: kua.genderLabel,
        cungPhi: `Cung ${kua.name} (${kua.elementVn})`,
        group: kua.groupLabel,
      },
      houseCompass: {
        degree: compass.deg,
        facingDir: compass.facingDir.name,
        sittingDir: compass.sittingDir.name,
        label24: compass.label24,
        facingStar: `${facingResult.starName} (${facingResult.star}) — ${facingResult.isGood ? "Cát" : "Hung"}`,
        sittingStar: `${sittingResult.starName} (${sittingResult.star})`,
      },
      goodDirections: goodSectors.map((s) => `${s.dirName} (${s.starName})`),
      badDirections: badSectors.map((s) => `${s.dirName} (${s.starName})`),
      rooms: rooms.map((r) => ({ title: r.title, rule: r.rule, best: r.best })),
    }),
    [referenceYear, kua, compass, facingResult, sittingResult, goodSectors, badSectors, rooms]
  );

  const aiPageSummary = useMemo(() => {
    const goodStr = goodSectors.map((s) => `${s.dirName} (${s.starName})`).join(", ");
    const badStr = badSectors.map((s) => `${s.dirName} (${s.starName})`).join(", ");
    const roomsStr = rooms
      .slice(0, 5)
      .map((r) => `${r.title}: ${r.best}`)
      .join("; ");
    return [
      `Bát Trạch Minh Cảnh (năm ${referenceYear}): Gia chủ ${kua.lunarYear} ${kua.canChi} (${kua.genderLabel}), Cung Phi ${kua.name} (${kua.elementVn}) — ${kua.groupLabel}.`,
      `La bàn 24 Sơn: Hướng ${compass.facingDir.name} ${compass.deg}° (${compass.label24}) gặp ${facingResult.starName} (${facingResult.isGood ? "Cát" : "Hung"}); Tọa ${compass.sittingDir.name} gặp ${sittingResult.starName}.`,
      `4 Hướng Cát: ${goodStr}.`,
      `4 Hướng Hung: ${badStr}.`,
      roomsStr ? `Bố trí chính: ${roomsStr}.` : "",
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1850);
  }, [referenceYear, kua, compass, facingResult, sittingResult, goodSectors, badSectors, rooms]);

  return (
    <div className="bt-page" id="bt-page-root">
      <div className="container">
        {/* ==================== 1. BENTO HERO & FORM CUNG PHI ==================== */}
        <section className="bt-hero" aria-label="Tra cứu Cung Phi Bát Trạch">
          <div className="bt-hero__bar">
            <div className="bt-hero__brand">
              <span className="bt-hero__badge">
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="bt-hero__badge-ico"
                />
                <span>Bát Trạch Minh Cảnh • 24 Sơn Hướng</span>
              </span>
              <h1 className="bt-hero__title">
                Xem Hướng Nhà &amp; <span>La Bàn Bát Trạch</span>
              </h1>
              <p className="bt-hero__sub">
                Xác định chuẩn Cung Phi (Đông / Tây Tứ Mệnh), xoay la bàn đo hướng mặt tiền theo 24
                Sơn và phối bố cục 6 không gian thực tế — liên kết trực tiếp sang Huyền Không Phi
                Tinh Vận 9.
              </p>
            </div>

            <div className="bt-kua-pill-card" aria-live="polite">
              <span className="bt-kua-pill-card__hanzi" id="bt-kua-hanzi" aria-hidden="true">
                {kua.hanzi}
              </span>
              <div className="bt-kua-pill-card__info">
                <small id="bt-kua-group-pill">{kua.groupLabel}</small>
                <strong id="bt-kua-title">
                  Cung {kua.name} ({kua.elementVn})
                </strong>
                <span id="bt-kua-sub">
                  {kua.lunarYear} {kua.canChi} • {kua.genderLabel}
                </span>
              </div>
            </div>
          </div>

          <form className="bt-form-strip" id="bt-host-form" onSubmit={handleSubmitForm} noValidate>
            <div className="bt-field">
              <label htmlFor="bt-host-input" className="bt-field__label">
                Năm sinh Âm hoặc Ngày sinh Dương gia chủ
              </label>
              <div className="bt-input-row">
                <input
                  type="text"
                  id="bt-host-input"
                  className="bt-input"
                  placeholder="VD: 1986 hoặc 13/01/1987"
                  autoComplete="off"
                  inputMode="text"
                  value={hostInput}
                  onChange={(e) => handleHostInputChange(e.target.value)}
                />
                <BentoPicker
                  id="bt-year-picker"
                  value={hostLunarYear}
                  onChange={handlePickYear}
                  options={YEAR_OPTIONS}
                  variant="years"
                  size="sm"
                  align="right"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  headerTitle="Chọn Năm Sinh & Can Chi"
                  renderSummary={() => formatYearCanChiSummary(hostLunarYear)}
                  ariaLabel="Chọn nhanh năm sinh gia chủ"
                  className="bt-year-picker"
                />
              </div>
            </div>

            <div className="bt-field">
              <span className="bt-field__label">Giới tính (Quyết định Cung Phi)</span>
              <GenderToggle
                value={hostGender}
                onChange={(nextGender) => {
                  setHostGender(nextGender);
                  setActiveProfileKey("");
                }}
                labels={{ male: "Nam mạng", female: "Nữ mạng" }}
                ariaLabel="Chọn giới tính gia chủ"
                className="bt-gender-control"
              />
            </div>

            <div className="bt-form-strip__actions">
              <button type="submit" className="bt-btn bt-btn--primary">
                <span>Lập đồ hình Bát Trạch</span>
                <i className="bt-sym bt-sym--arrow-right" aria-hidden="true" />
              </button>
              {selfSubject ? (
                <button
                  type="button"
                  className="bt-btn bt-btn--ghost"
                  id="bt-use-profile-btn"
                  onClick={() => handleApplySubject(selfSubject)}
                >
                  Lấy từ Hồ sơ
                </button>
              ) : null}
            </div>

            {isAuthenticated && profileSubjects.length > 0 ? (
              <div className="bt-profile-bar" aria-label="Nạp nhanh tuổi từ Hồ sơ đã lưu">
                <span className="bt-profile-bar__label">Nạp nhanh từ Hồ sơ:</span>
                {profileSubjects.map((subj) => (
                  <button
                    key={subj.key}
                    type="button"
                    className={`bt-profile-bar__chip${activeProfileKey === subj.key ? " is-active" : ""}`}
                    onClick={() => handleApplySubject(subj)}
                  >
                    <span>{subj.name}</span>
                    <small>
                      {subj.relation} • {subj.parsed.lunarYear}
                    </small>
                  </button>
                ))}
              </div>
            ) : null}

            <div className="bt-tools-row">
              <p
                className={`bt-host-preview${
                  hostPreview.tone === "valid"
                    ? " is-valid"
                    : hostPreview.tone === "error"
                      ? " is-error"
                      : ""
                }`}
                id="bt-host-preview"
                aria-live="polite"
              >
                {hostPreview.text}
              </p>

              <div className="bt-tools-row__group">
                <button
                  type="button"
                  className="bt-btn bt-btn--ghost bt-btn--sm"
                  onClick={() => setGuideOpen(true)}
                >
                  Nguyên lý &amp; Cách đo
                </button>
                <button
                  type="button"
                  className="bt-btn bt-btn--ghost bt-btn--sm"
                  onClick={handleOpenShare}
                >
                  Chia sẻ
                </button>
                <button
                  type="button"
                  className="bt-btn bt-btn--primary bt-btn--sm"
                  onClick={() => setAiOpen(true)}
                >
                  Hỏi AI Luận Sâu
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* ==================== 2. WORKSPACE BENTO 2 CỘT: LA BÀN SVG (6) + ĐÁNH GIÁ HƯỚNG NHÀ (6) ==================== */}
        <section className="bt-workspace" aria-label="La bàn Bát Quái và đánh giá hướng nhà">
          <BatTrachCompass
            analysis={analysis}
            facingDeg={compass.deg}
            onChangeDeg={setFacingDeg}
          />

          {/* Phải: Đánh giá hướng nhà hiện tại + Đối chiếu Phi Tinh & Gia đình */}
          <article className="bt-card bt-verdict-card">
            <header className="bt-card__head">
              <div>
                <h2 className="bt-card__title">Luận Hướng Nhà Hiện Tại</h2>
                <p className="bt-card__sub" id="bt-facing-24son">
                  {compass.label24} ({compass.facingDir.name} • {compass.deg}°)
                </p>
              </div>
              <span
                className={`bt-verdict-pill ${facingResult.isGood ? "is-good" : "is-bad"}`}
                id="bt-facing-pill"
              >
                {facingResult.starName} ({facingResult.isGood ? "Hướng Cát" : "Hướng Hung"})
              </span>
            </header>

            <div
              className={`bt-facing-box ${facingResult.isGood ? "is-good" : "is-bad"}`}
              id="bt-facing-verdict"
              aria-live="polite"
            >
              <h3>
                Hướng {compass.facingDir.name} — Gặp cung {facingResult.starName} (
                {facingResult.star})
              </h3>
              <p>
                <strong>Trọng tâm:</strong> {facingResult.short}. {facingResult.desc}
              </p>
              <p>
                <strong>Tọa sơn phía sau:</strong> Tọa {compass.sittingMtn} (
                {compass.sittingDir.name} — cung {sittingResult.starName}).
              </p>
              <p>
                <strong>Gợi ý ứng dụng / Hóa giải:</strong> {facingResult.remedy}
              </p>
              <div className="bt-facing-box__foot">
                <button
                  type="button"
                  className="bt-btn bt-btn--ghost bt-btn--sm"
                  onClick={() => setSelectedSector(facingResult)}
                >
                  Xem chi tiết cung {facingResult.starName}
                </button>
              </div>
            </div>

            {/* Cặp bài trùng học thuật: Bát Trạch (Tĩnh) × Huyền Không Phi Tinh (Động Vận 9) */}
            <div className="bt-phitinh-bridge">
              <div className="bt-phitinh-bridge__text">
                <strong>Kết hợp Huyền Không Phi Tinh Vận 9</strong>
                <p>
                  Bát Trạch xét độ hợp <em>tĩnh</em> theo mệnh gia chủ; bấm sang Trạch Bàn 24 Sơn để
                  xem thêm sao Đương Lệnh Cửu Tử theo đúng độ số{" "}
                  <strong id="bt-bridge-deg">{compass.deg}°</strong>.
                </p>
              </div>
              <Link
                to={`/phi-tinh?mode=house&deg=${compass.deg}`}
                className="bt-btn bt-btn--primary"
                id="bt-phitinh-link"
              >
                <span>Mở Trạch Bàn Phi Tinh</span>
                <i className="bt-sym bt-sym--arrow-right" aria-hidden="true" />
              </Link>
            </div>

            {/* Đối chiếu hướng nhà này với Người thân trong Hồ sơ */}
            <div className="bt-family-check">
              <h3 className="bt-sub-title">Đối Chiếu Hướng Này Với Cả Gia Đình</h3>
              <div className="bt-family-chips" id="bt-compare-family" aria-live="polite">
                {!isAuthenticated ? (
                  <p className="bt-fam-note">
                    <Link to="/dang-nhap">Đăng nhập tài khoản</Link> để xem nhanh hướng nhà{" "}
                    {compass.facingDir.name} ({compass.deg}°) hợp hay kỵ với từng thành viên trong
                    gia đình.
                  </p>
                ) : !familyComparisons.length ? (
                  <p className="bt-fam-note">
                    Chưa có người thân trong Hồ sơ.{" "}
                    <Link to="/ho-so#family">Thêm người thân tại đây</Link> để đối chiếu hướng nhà
                    cho cả nhà.
                  </p>
                ) : (
                  familyComparisons.map((fm) => (
                    <span
                      key={fm.key}
                      className={`bt-fam-chip ${fm.facingResult.isGood ? "is-good" : "is-bad"}`}
                    >
                      <span>
                        {fm.name} ({fm.kua.name})
                      </span>
                      <em>{fm.facingResult.starName}</em>
                    </span>
                  ))
                )}
              </div>
            </div>
          </article>
        </section>

        {/* ==================== 3. BẢNG 8 PHƯƠNG VỊ (4 HƯỚNG CÁT + 4 HƯỚNG HUNG) ==================== */}
        <section className="bt-card bt-section-gap" aria-labelledby="bt-dirs-heading">
          <header className="bt-card__head">
            <div>
              <h2 className="bt-card__title" id="bt-dirs-heading">
                4 Hướng Cát &amp; 4 Hướng Hung Của Gia Chủ
              </h2>
              <p className="bt-card__sub">
                Bấm vào bất kỳ hướng nào để xoay nhanh la bàn về đúng phương vị đó.
              </p>
            </div>

            <SlidingPills
              idPrefix="bt-dir-filter"
              value={activeDirFilter}
              onChange={setActiveDirFilter}
              options={DIR_FILTER_OPTIONS}
              size="sm"
              ariaLabel="Lọc 8 hướng Bát Trạch"
              className="bt-dir-filter"
            />
          </header>

          <div className="bt-dirs-grid" id="bt-dir-grid" aria-live="polite">
            {visibleSectors.map((s) => (
              <div
                key={s.code}
                className={`bt-dir-card${s.isCurrentFacing ? " is-active" : ""}`}
                data-bt-pick-deg={s.centerDeg}
                role="button"
                tabIndex={0}
                onClick={() => setFacingDeg(s.centerDeg)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setFacingDeg(s.centerDeg);
                  }
                }}
              >
                <div className="bt-dir-card__top">
                  <strong>
                    {s.dirName} ({s.centerDeg}°)
                  </strong>
                  <span className={`bt-dir-card__tag ${s.isGood ? "is-good" : "is-bad"}`}>
                    {s.starName}
                  </span>
                </div>
                <span className="bt-dir-card__star">
                  {s.star} • {s.short}
                </span>
                <p>
                  Quẻ {s.trigram} ({s.range}) — {s.desc}
                </p>
                <div className="bt-dir-card__foot">
                  <span>{s.isCurrentFacing ? "Đang chọn trên la bàn" : "Bấm để xoay la bàn"}</span>
                  <button
                    type="button"
                    className="bt-dir-card__detail"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSector(s);
                    }}
                  >
                    Hóa giải
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== 4. BỐ TRÍ CÔNG NĂNG 6 KHÔNG GIAN THỰC TẾ ==================== */}
        <section className="bt-card" aria-labelledby="bt-rooms-heading">
          <header className="bt-card__head">
            <div>
              <h2 className="bt-card__title" id="bt-rooms-heading">
                Phối Bố Cục 6 Không Gian Chuẩn Bát Trạch Minh Cảnh
              </h2>
              <p className="bt-card__sub">
                Áp dụng nguyên tắc <strong>Tọa Cát Hướng Cát</strong> cho khu sinh hoạt – thờ tự và{" "}
                <strong>Tọa Hung Hướng Cát / Trấn Sát</strong> cho Bếp và Nhà vệ sinh.
              </p>
            </div>
          </header>

          <div className="bt-rooms-grid" id="bt-rooms-grid" aria-live="polite">
            {rooms.map((rm) => (
              <article
                key={rm.id}
                className={`bt-room-card${rm.status === "bad" ? " is-bad" : ""}`}
              >
                <small>{rm.rule}</small>
                <h3>{rm.title}</h3>
                <div className="bt-room-card__best">{rm.best}</div>
                <p>{rm.note}</p>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* MODAL CHI TIẾT HƯỚNG & HÓA GIẢI (BentoModal) */}
      <BatTrachSectorModal
        sector={selectedSector}
        kua={kua}
        onClose={() => setSelectedSector(null)}
        onSelectDeg={setFacingDeg}
      />

      {/* MODAL NGUYÊN LÝ & CÁCH ĐO LA BÀN (BentoModal) */}
      <BatTrachGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* MODAL CHIA SẺ ĐA KÊNH */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={`Bát Trạch • Cung ${kua.name} (${kua.groupLabel})`}
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết đồ hình la bàn Bát Trạch và đánh giá hướng nhà để chia sẻ nhanh với người thân hoặc kiến trúc sư."
      />

      {/* DRAWER HỎI AI LUẬN SÂU THEO DỮ LIỆU DETERMINISTIC */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="phitinh"
        subTopic="battrach"
        contextTitle={shareTitle}
        contextSummary={shareText}
        pageSummary={aiPageSummary}
        contextInput={aiContextInput}
      />
    </div>
  );
}

export default BatTrachView;
