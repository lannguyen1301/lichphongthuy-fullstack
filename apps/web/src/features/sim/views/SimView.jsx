"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useAppLocation as useLocation,
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { ShareModal, SlidingPills } from "@/components/bento/index.js";
import { FormAlert } from "@/components/forms/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import PersonalizationBar, {
  createInitialPersonalizationState,
} from "@/features/readings/components/PersonalizationBar.jsx";
import SaveReadingModal from "@/features/readings/components/SaveReadingModal.jsx";
import SavedReadingsDrawer from "@/features/readings/components/SavedReadingsDrawer.jsx";
import { resolvePersonalizationSelection } from "@/features/readings/schemas/reading.schema.js";
import SimAcademicAccordions from "@/features/sim/components/SimAcademicAccordions.jsx";
import SimCompareSection from "@/features/sim/components/SimCompareSection.jsx";
import SimGuideModal from "@/features/sim/components/SimGuideModal.jsx";
import SimHeroSection from "@/features/sim/components/SimHeroSection.jsx";
import SimPracticalSection from "@/features/sim/components/SimPracticalSection.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useGetReadingQuery } from "@/store/api/readingApi.js";
import { useAnalyzeSimMutation, useCompareSimMutation } from "@/store/api/simApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

const SIM_MODE_OPTIONS = [
  { value: "analyze", label: "Phân tích 1 SIM" },
  { value: "compare", label: "Đối chiếu 2 SIM" },
];

const SAMPLE_PHONES = [
  { label: "0912.345.678", value: "0912345678" },
  { label: "0988.686.868", value: "0988686868" },
  { label: "0909.136.868", value: "0909136868" },
  { label: "4 số đuôi: 6868", value: "6868" },
];

export function SimView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const readingIdParam = searchParams.get("readingId") || "";
  const initialMode =
    searchParams.get("mode") === "compare" ||
    (searchParams.get("phoneA") && searchParams.get("phoneB"))
      ? "compare"
      : "analyze";

  const [mode, setMode] = useState(initialMode);
  const [phone, setPhone] = useState(() => searchParams.get("phone") || "0912345678");
  const [phoneA, setPhoneA] = useState(() => searchParams.get("phoneA") || "0912345678");
  const [phoneB, setPhoneB] = useState(() => searchParams.get("phoneB") || "0988686868");
  const [elementSystem, setElementSystem] = useState(() =>
    searchParams.get("sys") === "hado" ? "hado" : "lacthu"
  );
  const [career, setCareer] = useState(() => searchParams.get("career") || "sales");

  const [personalization, setPersonalization] = useState(() =>
    createInitialPersonalizationState({ isAuthenticated, user })
  );

  const [activeSingleResult, setActiveSingleResult] = useState(null);
  const [activeCompareResult, setActiveCompareResult] = useState(null);
  const [lastSubmittedPayload, setLastSubmittedPayload] = useState(null);
  const [savedNotice, setSavedNotice] = useState("");
  const [localError, setLocalError] = useState("");

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);

  const [analyzeSim, { isLoading: isAnalyzing }] = useAnalyzeSimMutation();
  const [compareSim, { isLoading: isComparing }] = useCompareSimMutation();

  const {
    data: hydratedReading,
    isLoading: isHydratingReading,
    error: hydrateError,
  } = useGetReadingQuery(readingIdParam, {
    skip: !readingIdParam || !isAuthenticated,
  });

  // Hydrate kết quả trực tiếp từ bản lưu `saved_readings` khi URL có ?readingId=
  useEffect(() => {
    if (!hydratedReading || hydratedReading.feature !== "sim") return;
    const inp = hydratedReading.inputPayload || {};
    const snap = hydratedReading.resultSnapshot || {};

    if (inp.elementSystem === "hado" || inp.elementSystem === "lacthu") {
      setElementSystem(inp.elementSystem);
    }
    if (inp.career) {
      setCareer(inp.career);
    }

    if (inp.mode === "compare" || snap.comparison) {
      setMode("compare");
      if (inp.phoneA) setPhoneA(inp.phoneA);
      if (inp.phoneB) setPhoneB(inp.phoneB);
      setActiveCompareResult(snap);
      setLastSubmittedPayload({ mode: "compare", ...inp });
    } else if (snap.analysis) {
      setMode("analyze");
      if (inp.phone) setPhone(inp.phone);
      setActiveSingleResult(snap);
      setLastSubmittedPayload({ mode: "analyze", ...inp });
    }
  }, [hydratedReading]);

  const resolvedPersona = useMemo(
    () => resolvePersonalizationSelection(personalization, { isAuthenticated, user }),
    [personalization, isAuthenticated, user]
  );

  const executeAnalyze = useCallback(
    async (targetPhone, targetSys = elementSystem, targetPersona = resolvedPersona) => {
      const cleanPhone = String(targetPhone || "").trim();
      if (!cleanPhone) {
        setLocalError("Vui lòng nhập số điện thoại di động (10 số) hoặc 4–6 số đuôi cần tra cứu.");
        return;
      }

      setLocalError("");
      setSavedNotice("");

      const payload = {
        phone: cleanPhone,
        elementSystem: targetSys,
        career,
        ...targetPersona.payloadFields,
      };

      try {
        const res = await analyzeSim(payload).unwrap();
        setActiveSingleResult(res);
        setLastSubmittedPayload({ mode: "analyze", ...payload });

        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete("readingId");
            next.delete("mode");
            next.delete("phoneA");
            next.delete("phoneB");
            next.set("phone", cleanPhone);
            if (targetSys === "hado") next.set("sys", "hado");
            else next.delete("sys");
            return next;
          },
          { replace: true }
        );
      } catch (err) {
        setLocalError(resolveErrorMessage(err));
      }
    },
    [elementSystem, career, resolvedPersona, analyzeSim, setSearchParams]
  );

  const executeCompare = useCallback(
    async (rawA, rawB, targetSys = elementSystem, targetPersona = resolvedPersona) => {
      const cleanA = String(rawA || "").trim();
      const cleanB = String(rawB || "").trim();
      if (!cleanA || !cleanB) {
        setLocalError("Vui lòng nhập đầy đủ cả 2 số điện thoại cần đối chiếu.");
        return;
      }

      setLocalError("");
      setSavedNotice("");

      const payload = {
        phoneA: cleanA,
        phoneB: cleanB,
        elementSystem: targetSys,
        career,
        ...targetPersona.payloadFields,
      };

      try {
        const res = await compareSim(payload).unwrap();
        setActiveCompareResult(res);
        setLastSubmittedPayload({ mode: "compare", ...payload });

        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete("readingId");
            next.delete("phone");
            next.set("mode", "compare");
            next.set("phoneA", cleanA);
            next.set("phoneB", cleanB);
            return next;
          },
          { replace: true }
        );
      } catch (err) {
        setLocalError(resolveErrorMessage(err));
      }
    },
    [elementSystem, career, resolvedPersona, compareSim, setSearchParams]
  );

  // Tự động chạy tra cứu lần đầu trên trình duyệt nếu không đang mở bản lưu ?readingId=
  const hasBootstrappedRef = useRef(false);
  useEffect(() => {
    if (hasBootstrappedRef.current || readingIdParam) return;
    hasBootstrappedRef.current = true;

    if (initialMode === "compare") {
      executeCompare(phoneA, phoneB);
    } else {
      executeAnalyze(phone);
    }
  }, [readingIdParam, initialMode, phone, phoneA, phoneB, executeAnalyze, executeCompare]);

  const handlePersonalizationChange = (nextPersonaState) => {
    setPersonalization(nextPersonaState);
    const nextResolved = resolvePersonalizationSelection(nextPersonaState, {
      isAuthenticated,
      user,
    });

    // Tự động tính lại ngay khi đổi giữa Bản mệnh / Người thân / Khách quan
    if (nextPersonaState.mode !== "inline") {
      if (mode === "compare" && activeCompareResult) {
        executeCompare(phoneA, phoneB, elementSystem, nextResolved);
      } else if (mode === "analyze" && activeSingleResult) {
        executeAnalyze(phone, elementSystem, nextResolved);
      }
    }
  };

  const handleSwitchElementSystem = (nextSys) => {
    setElementSystem(nextSys);
    if (mode === "compare" && activeCompareResult) {
      executeCompare(phoneA, phoneB, nextSys, resolvedPersona);
    } else if (mode === "analyze") {
      executeAnalyze(phone, nextSys, resolvedPersona);
    }
  };

  const handleRequestSave = () => {
    if (!isAuthenticated) {
      const returnUrl = `${location.pathname}${location.search}`;
      navigate(`/dang-nhap?from=${encodeURIComponent(returnUrl)}`);
      return;
    }
    setIsSaveOpen(true);
  };

  const hydratedSimSnap =
    readingIdParam && hydratedReading?.feature === "sim"
      ? hydratedReading.resultSnapshot || null
      : null;

  const effectiveMode =
    activeSingleResult || activeCompareResult
      ? mode
      : hydratedSimSnap?.comparison
        ? "compare"
        : hydratedSimSnap?.analysis
          ? "analyze"
          : mode;

  const effectiveSingleResult =
    activeSingleResult || (hydratedSimSnap?.analysis ? hydratedSimSnap : null);
  const effectiveCompareResult =
    activeCompareResult || (hydratedSimSnap?.comparison ? hydratedSimSnap : null);

  const defaultSaveTitle = useMemo(() => {
    if (effectiveMode === "compare" && effectiveCompareResult?.comparison) {
      const { phoneA: resA, phoneB: resB } = effectiveCompareResult.comparison;
      return `So sánh SIM ${resA.formatted} vs ${resB.formatted}`;
    }
    if (effectiveSingleResult?.analysis) {
      const a = effectiveSingleResult.analysis;
      return `SIM ${a.formatted} — ${a.totalScore}/100 (${a.grade?.label || ""})`;
    }
    return "";
  }, [effectiveMode, effectiveCompareResult, effectiveSingleResult]);

  const savePayload = useMemo(() => {
    if (lastSubmittedPayload) {
      return {
        ...lastSubmittedPayload,
        career,
      };
    }
    if (mode === "compare") {
      return {
        mode: "compare",
        phoneA,
        phoneB,
        elementSystem,
        career,
        ...resolvedPersona.payloadFields,
      };
    }
    return {
      mode: "analyze",
      phone,
      elementSystem,
      career,
      ...resolvedPersona.payloadFields,
    };
  }, [
    lastSubmittedPayload,
    career,
    mode,
    phoneA,
    phoneB,
    phone,
    elementSystem,
    resolvedPersona.payloadFields,
  ]);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://lichphongthuy.vn/phong-thuy-sim";
    return window.location.href;
  }, [location.search]);

  return (
    <div className="sim-page">
      <div className="container">
        {readingIdParam && hydratedReading ? (
          <div className="reading-hydrate-banner" role="status">
            <span>
              Đang mở bản lưu: <strong>{hydratedReading.title}</strong>
            </span>
            <div className="reading-hydrate-banner__actions">
              <button
                type="button"
                className="saved-reading-card__btn"
                onClick={() => setIsDrawerOpen(true)}
              >
                Đổi bản lưu khác
              </button>
              <button
                type="button"
                className="saved-reading-card__btn"
                onClick={() => {
                  setSearchParams(
                    (prev) => {
                      const next = new URLSearchParams(prev);
                      next.delete("readingId");
                      return next;
                    },
                    { replace: true }
                  );
                }}
              >
                Thoát chế độ xem bản lưu
              </button>
            </div>
          </div>
        ) : null}

        {readingIdParam && hydrateError ? (
          <FormAlert variant="profile" type="error" message={resolveErrorMessage(hydrateError)} />
        ) : null}

        {savedNotice ? <FormAlert variant="profile" type="success" message={savedNotice} /> : null}

        {/* THANH ĐIỀU KHIỂN ĐẦU TRANG & CHỌN HỒ SƠ BẢN MỆNH */}
        <section className="sim-control" aria-label="Điều khiển Tra cứu Phong Thủy SIM">
          <div className="sim-control__bar">
            <div className="sim-control__brand">
              <span className="sim-control__badge">
                <span className="sim-sym sim-sym--sparkle" aria-hidden="true" />
                <span>Bát Cực • Lạc Thư • Quẻ Mai Hoa • Vận 9</span>
              </span>
              <div className="sim-control__headline">
                <h1 className="sim-control__title">Tra Cứu &amp; Chấm Điểm Phong Thủy SIM</h1>
                <p className="sim-control__summary">
                  Phân tích 4 tầng chuẩn xác từ lõi <code>SimEngine</code>, đối chiếu Dụng Thần Bát
                  Tự và gợi ý 4 giải pháp cân bằng thực dụng theo 5 nhóm ngành nghề.
                </p>
              </div>
            </div>

            <div className="sim-control__right">
              <SlidingPills
                options={SIM_MODE_OPTIONS}
                value={effectiveMode}
                onChange={(nextMode) => {
                  setLocalError("");
                  setMode(nextMode);
                }}
                ariaLabel="Chọn chế độ tra cứu SIM"
              />

              <button
                type="button"
                className="sim-btn sim-btn--ghost"
                onClick={() => setIsDrawerOpen(true)}
              >
                <span>Đã lưu</span>
              </button>

              <button
                type="button"
                className="sim-btn sim-btn--ghost"
                onClick={() => setIsGuideOpen(true)}
              >
                <span className="sim-sym sim-sym--info" aria-hidden="true" />
                <span>Phương pháp</span>
              </button>
            </div>
          </div>

          <PersonalizationBar
            value={personalization}
            onChange={handlePersonalizationChange}
            purposeLabel="Dụng Thần Bát Tự (30đ)"
            onApplyInline={(inlineBirth) => {
              const inlineResolved = resolvePersonalizationSelection(
                { mode: "inline", familyMemberId: "", inlineBirth },
                { isAuthenticated, user }
              );
              if (mode === "compare") {
                executeCompare(phoneA, phoneB, elementSystem, inlineResolved);
              } else {
                executeAnalyze(phone, elementSystem, inlineResolved);
              }
            }}
          />
        </section>

        {isHydratingReading ? (
          <p className="profile-form__hint">Đang nạp bản ghi SIM đã lưu...</p>
        ) : effectiveMode === "compare" ? (
          <SimCompareSection
            phoneA={phoneA}
            phoneB={phoneB}
            onChangePhoneA={setPhoneA}
            onChangePhoneB={setPhoneB}
            onSubmitCompare={(a, b) => executeCompare(a, b)}
            isLoading={isComparing}
            errorMessage={localError}
            comparison={effectiveCompareResult?.comparison || null}
            onSaveCompare={handleRequestSave}
            onAskAiCompare={() => setIsAiOpen(true)}
            onInspectSingle={(digits) => {
              setMode("analyze");
              setPhone(digits);
              executeAnalyze(digits);
            }}
          />
        ) : (
          <div className="sim-panel is-anim-in">
            <form
              className="sim-search-card"
              onSubmit={(e) => {
                e.preventDefault();
                executeAnalyze(phone);
              }}
              noValidate
            >
              <div className="sim-search-card__main">
                <div className="sim-input-wrap">
                  <label htmlFor="sim-phone-input" className="sim-field__label">
                    Nhập số điện thoại di động (10 số / +84) hoặc 4–6 số đuôi
                  </label>
                  <div className="sim-input-box">
                    <input
                      id="sim-phone-input"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ví dụ: 0912.345.678 hoặc 6868"
                      className="sim-input"
                    />
                    {phone ? (
                      <button
                        type="button"
                        className="sim-input-clear"
                        aria-label="Xóa số điện thoại đang nhập"
                        onClick={() => setPhone("")}
                      >
                        <span className="sim-sym sim-sym--close" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <button
                  type="submit"
                  className="sim-btn sim-btn--primary sim-btn--lg"
                  disabled={isAnalyzing}
                >
                  <span className="sim-sym sim-sym--sparkle" aria-hidden="true" />
                  <span>{isAnalyzing ? "Đang phân tích..." : "Chấm điểm SIM"}</span>
                </button>
              </div>

              {localError ? (
                <p role="alert" className="sim-error">
                  {localError}
                </p>
              ) : null}

              <div className="sim-samples">
                <span className="sim-samples__label">Tra thử nhanh:</span>
                {SAMPLE_PHONES.map((sp) => (
                  <button
                    key={sp.value}
                    type="button"
                    className="sim-sample-chip"
                    onClick={() => {
                      setPhone(sp.value);
                      executeAnalyze(sp.value);
                    }}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </form>

            {effectiveSingleResult?.analysis ? (
              <div className="sim-result">
                <SimHeroSection
                  analysis={effectiveSingleResult.analysis}
                  personalization={effectiveSingleResult.personalization}
                  onSaveClick={handleRequestSave}
                  onShareClick={() => setIsShareOpen(true)}
                  onAskAiClick={() => setIsAiOpen(true)}
                  isSaved={Boolean(savedNotice)}
                />

                <SimPracticalSection
                  analysis={effectiveSingleResult.analysis}
                  selectedCareer={career}
                  onSelectCareer={setCareer}
                />

                <SimAcademicAccordions
                  analysis={effectiveSingleResult.analysis}
                  elementSystem={elementSystem}
                  onSwitchElementSystem={handleSwitchElementSystem}
                  isSwitchingSystem={isAnalyzing}
                />
              </div>
            ) : null}
          </div>
        )}
      </div>

      <SimGuideModal open={isGuideOpen} onClose={() => setIsGuideOpen(false)} />

      <ShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        url={shareUrl}
        badge="Chia sẻ Phong Thủy SIM"
        title={defaultSaveTitle || "Tra cứu Phong Thủy SIM 4 tầng — Lịch Phong Thủy"}
        shareText={
          defaultSaveTitle
            ? `${defaultSaveTitle} trên Lịch Phong Thủy`
            : "Phân tích Phong Thủy SIM chuẩn Bát Cực Linh Số, Lạc Thư & Quẻ Mai Hoa"
        }
      />

      <SaveReadingModal
        open={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        feature="sim"
        defaultTitle={defaultSaveTitle}
        inputPayload={savePayload}
        onSaved={(reading, msg) => {
          setSavedNotice(msg || `Đã lưu "${reading?.title || "kết quả SIM"}" vào Hồ sơ.`);
        }}
      />

      <SavedReadingsDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        feature="sim"
        activeReadingId={readingIdParam}
        onSelectReading={(item) => {
          setSearchParams({ readingId: item.id });
        }}
      />

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="sim"
        contextMode={effectiveMode}
        contextTitle={defaultSaveTitle || `Tra cứu Phong Thủy SIM ${phone}`}
        contextSummary={`Hệ ${elementSystem === "hado" ? "Tiên Thiên Hà Đồ" : "Hậu Thiên Lạc Thư"} • Ngành ${career}`}
        contextInput={savePayload}
      />
    </div>
  );
}

export default SimView;
