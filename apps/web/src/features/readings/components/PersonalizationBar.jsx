"use client";

import { useMemo, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  GenderToggle,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import {
  BIRTH_HOUR_OPTIONS,
  formatIsoDateParts,
  getDaysInSolarMonth,
  parseIsoDateParts,
} from "@/features/profile/schemas/profile.schema.js";
import { buildBirthDestinySnapshot } from "@/features/profile/utils/destinySnapshot.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useListFamilyMembersQuery } from "@/store/api/familyMemberApi.js";

const CURRENT_YEAR = new Date().getFullYear();

const MONTH_OPTIONS = buildMonthPickerOptions();

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1900, maxYear: CURRENT_YEAR });

export function createInitialPersonalizationState({ isAuthenticated = false, user = null } = {}) {
  return {
    mode: isAuthenticated && user?.birthDate ? "self" : "none",
    familyMemberId: "",
    inlineBirth: {
      birthDate: user?.birthDate || "1995-06-15",
      gender: user?.gender === "female" ? "female" : "male",
      birthHourKnown: Boolean(user?.birthHourKnown),
      birthHourKey: user?.birthHourKnown ? user?.birthHourKey || "ngo" : null,
    },
  };
}

/**
 * PersonalizationBar — Thanh chọn Nguồn Bản Mệnh dùng chung cho Phong Thủy SIM & Huyền Không Phi Tinh.
 * Hỗ trợ đầy đủ cả Khách vãng lai SEO (tra khách quan hoặc nhập nhanh ngày giờ sinh)
 * lẫn Thành viên đăng nhập (Bản mệnh của tôi / Hồ sơ Người thân / Nhập nhanh ngày sinh khác).
 */
export function PersonalizationBar({
  value,
  onChange,
  purposeLabel = "Dụng Thần Bát Tự",
  onApplyInline,
}) {
  const { isAuthenticated, user } = useAuth();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 20, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  const familyMembers = familyData?.items || [];

  const activeSubject = useMemo(() => {
    if (value?.mode === "self" && isAuthenticated && user?.birthDate) {
      return {
        label: user.fullName || user.email || "Bản mệnh của tôi",
        tag: "Hồ sơ Bản mệnh",
        birthDate: user.birthDate,
        gender: user.gender || "male",
        birthHourKnown: Boolean(user.birthHourKnown),
        birthHourKey: user.birthHourKey,
      };
    }

    if (value?.mode === "family" && isAuthenticated && value?.familyMemberId) {
      const found = familyMembers.find((m) => m.id === value.familyMemberId);
      if (found) {
        return {
          label: `${found.fullName} (${found.relation})`,
          tag: "Hồ sơ Người thân",
          birthDate: found.birthDate,
          gender: found.gender || "male",
          birthHourKnown: Boolean(found.birthHourKnown),
          birthHourKey: found.birthHourKey,
        };
      }
    }

    if (value?.mode === "inline" && value?.inlineBirth?.birthDate) {
      return {
        label: "Ngày sinh nhập nhanh",
        tag: "Cá nhân hóa tức thời",
        ...value.inlineBirth,
      };
    }

    return null;
  }, [value, isAuthenticated, user, familyMembers]);

  const destinySnap = useMemo(
    () => (activeSubject ? buildBirthDestinySnapshot(activeSubject) : null),
    [activeSubject]
  );

  const sourceOptions = useMemo(() => {
    if (!isAuthenticated) return [];
    const opts = [
      {
        value: "self",
        label: user?.birthDate
          ? `Bản mệnh của tôi (${user.fullName || "Chính chủ"})`
          : "Bản mệnh của tôi (Chưa có ngày sinh)",
        subLabel: user?.birthDate ? `Sinh: ${user.birthDate}` : "Cần cập nhật tại /ho-so",
      },
      ...familyMembers.map((member) => ({
        value: `family:${member.id}`,
        label: `${member.fullName} • ${member.relation}`,
        subLabel: `Sinh: ${member.birthDate}`,
      })),
      {
        value: "inline",
        label: "Nhập nhanh ngày sinh khác",
        subLabel: "Tra thử cho bạn bè / khách hàng",
      },
      {
        value: "none",
        label: "Không dùng ngày sinh (Chấm khách quan)",
      },
    ];
    return opts;
  }, [isAuthenticated, user, familyMembers]);

  const selectedPickerValue = useMemo(() => {
    if (value?.mode === "family" && value?.familyMemberId) {
      return `family:${value.familyMemberId}`;
    }
    return value?.mode || "none";
  }, [value]);

  const handleSelectPickerSource = (rawVal) => {
    if (typeof rawVal === "string" && rawVal.startsWith("family:")) {
      const memberId = rawVal.slice("family:".length);
      setIsDrawerOpen(false);
      onChange?.({
        ...value,
        mode: "family",
        familyMemberId: memberId,
      });
      return;
    }

    if (rawVal === "inline") {
      setIsDrawerOpen(true);
      onChange?.({
        ...value,
        mode: "inline",
        familyMemberId: "",
      });
      return;
    }

    setIsDrawerOpen(false);
    onChange?.({
      ...value,
      mode: rawVal,
      familyMemberId: "",
    });
  };

  const inlineBirth = value?.inlineBirth || {
    birthDate: "1995-06-15",
    gender: "male",
    birthHourKnown: false,
    birthHourKey: null,
  };

  const dateParts = useMemo(
    () => parseIsoDateParts(inlineBirth.birthDate, { year: 1995, month: 6, day: 15 }),
    [inlineBirth.birthDate]
  );

  const dayOptions = useMemo(
    () => buildDayPickerOptions(getDaysInSolarMonth(dateParts.year, dateParts.month)),
    [dateParts.year, dateParts.month]
  );

  const updateInlineField = (patch) => {
    const nextInline = {
      ...inlineBirth,
      ...patch,
    };
    onChange?.({
      ...value,
      mode: "inline",
      familyMemberId: "",
      inlineBirth: nextInline,
    });
  };

  const updateInlineDatePart = (partKey, nextVal) => {
    const nextYear = partKey === "year" ? Number(nextVal) : dateParts.year;
    const nextMonth = partKey === "month" ? Number(nextVal) : dateParts.month;
    const maxDay = getDaysInSolarMonth(nextYear, nextMonth);
    const rawDay = partKey === "day" ? Number(nextVal) : dateParts.day;
    const safeDay = Math.min(Math.max(1, rawDay), maxDay);
    updateInlineField({
      birthDate: formatIsoDateParts(nextYear, nextMonth, safeDay),
    });
  };

  const hourSelectOptions = useMemo(
    () => [
      { value: "unknown", label: "Chưa rõ giờ sinh", subLabel: "Tính theo 3 trụ Năm • Tháng • Ngày" },
      ...BIRTH_HOUR_OPTIONS,
    ],
    []
  );

  const isLinked = Boolean(destinySnap);

  return (
    <>
      <div className={`sim-profile-strip${isLinked ? " is-linked" : ""}`}>
        <span className="sim-profile-strip__dot" aria-hidden="true" />

        <p className="sim-profile-strip__text">
          {destinySnap ? (
            <>
              Đang cá nhân hóa theo <strong>{activeSubject.label}</strong> ({destinySnap.yearCanChi} •{" "}
              {destinySnap.yearNapAm} • {destinySnap.cungPhiLabel || `Mệnh ${destinySnap.menhElementVi}`} •{" "}
              Dụng Thần: <strong>Hành {destinySnap.dungThanVi}</strong>).
            </>
          ) : value?.mode === "self" && isAuthenticated && !user?.birthDate ? (
            <>
              Tài khoản của bạn <strong>chưa cập nhật ngày sinh</strong>. Hệ thống đang tính khách
              quan — hãy cập nhật tại Hồ sơ hoặc bấm <strong>Nhập nhanh ngày sinh</strong>.
            </>
          ) : (
            <>
              Đang tra cứu <strong>khách quan</strong> (chưa nạp ngày sinh). Khai báo ngày giờ sinh để
              đối chiếu chuẩn <strong>{purposeLabel}</strong>.
            </>
          )}
        </p>

        <div className="sim-profile-strip__actions">
          {isAuthenticated ? (
            <div className="sim-profile-strip__picker">
              <BentoPicker
                size="sm"
                align="right"
                value={selectedPickerValue}
                options={sourceOptions}
                headerTitle="Chọn Hồ Sơ Cá Nhân Hóa"
                ariaLabel="Chọn hồ sơ bản mệnh hoặc người thân"
                onChange={handleSelectPickerSource}
              />
            </div>
          ) : null}

          <button
            type="button"
            className={`sim-profile-strip__toggle${isDrawerOpen ? " is-open" : ""}`}
            aria-expanded={isDrawerOpen}
            onClick={() => {
              const nextOpen = !isDrawerOpen;
              setIsDrawerOpen(nextOpen);
              if (nextOpen && value?.mode === "none") {
                onChange?.({
                  ...value,
                  mode: "inline",
                });
              }
            }}
          >
            <span>{isDrawerOpen ? "Thu gọn ngày sinh" : "Nhập nhanh ngày sinh"}</span>
            <span className="sim-sym sim-sym--chev-down" aria-hidden="true" />
          </button>

          {isAuthenticated ? (
            <Link to="/ho-so" className="sim-profile-strip__link">
              Quản lý Hồ sơ →
            </Link>
          ) : (
            <Link to="/dang-nhap" className="sim-profile-strip__link">
              Đăng nhập đồng bộ Hồ sơ →
            </Link>
          )}
        </div>
      </div>

      {isDrawerOpen ? (
        <div className="sim-birth-drawer" role="region" aria-label="Khung nhập nhanh ngày giờ sinh Dương lịch">
          <div className="sim-birth-drawer__grid">
            <div className="sim-field">
              <span className="sim-field__label">Ngày sinh (DL)</span>
              <BentoPicker
                value={dateParts.day}
                options={dayOptions}
                variant="days"
                headerTitle="Chọn Ngày Sinh Dương Lịch"
                onChange={(val) => updateInlineDatePart("day", val)}
                ariaLabel="Chọn ngày sinh Dương lịch"
              />
            </div>

            <div className="sim-field">
              <span className="sim-field__label">Tháng sinh (DL)</span>
              <BentoPicker
                value={dateParts.month}
                options={MONTH_OPTIONS}
                variant="months"
                headerTitle="Chọn Tháng Sinh Dương Lịch"
                onChange={(val) => updateInlineDatePart("month", val)}
                ariaLabel="Chọn tháng sinh Dương lịch"
              />
            </div>

            <div className="sim-field">
              <span className="sim-field__label">Năm sinh (DL)</span>
              <BentoPicker
                value={dateParts.year}
                options={YEAR_OPTIONS}
                variant="years"
                searchable
                searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                renderSummary={() => formatYearCanChiSummary(dateParts.year)}
                headerTitle="Chọn Năm Sinh Dương Lịch"
                onChange={(val) => updateInlineDatePart("year", val)}
                ariaLabel="Chọn năm sinh Dương lịch"
              />
            </div>

            <div className="sim-field">
              <span className="sim-field__label">Canh giờ sinh</span>
              <BentoPicker
                value={inlineBirth.birthHourKnown ? inlineBirth.birthHourKey || "ngo" : "unknown"}
                options={hourSelectOptions}
                align="right"
                headerTitle="Chọn Canh Giờ Sinh"
                ariaLabel="Chọn canh giờ sinh"
                onChange={(val) => {
                  if (val === "unknown") {
                    updateInlineField({ birthHourKnown: false, birthHourKey: null });
                  } else {
                    updateInlineField({ birthHourKnown: true, birthHourKey: val });
                  }
                }}
              />
            </div>

            <div className="sim-field">
              <span className="sim-field__label">Giới tính</span>
              <GenderToggle
                value={inlineBirth.gender || "male"}
                onChange={(g) => updateInlineField({ gender: g })}
                className="sim-gender-ctrl"
                ariaLabel="Chọn giới tính"
              />
            </div>

            <div className="sim-birth-drawer__cta">
              <button
                type="button"
                className="sim-btn sim-btn--primary"
                onClick={() => {
                  onChange?.({
                    ...value,
                    mode: "inline",
                    familyMemberId: "",
                    inlineBirth,
                  });
                  setIsDrawerOpen(false);
                  onApplyInline?.(inlineBirth);
                }}
              >
                <span>Áp dụng Bản mệnh này</span>
              </button>

              {value?.mode !== "none" ? (
                <button
                  type="button"
                  className="sim-btn sim-btn--ghost"
                  onClick={() => {
                    onChange?.({
                      ...value,
                      mode: "none",
                      familyMemberId: "",
                    });
                    setIsDrawerOpen(false);
                  }}
                >
                  <span>Chuyển về Tra khách quan</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default PersonalizationBar;
