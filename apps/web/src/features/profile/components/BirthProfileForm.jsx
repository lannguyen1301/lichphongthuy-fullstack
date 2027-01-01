import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  GenderToggle,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import ConfirmDialog from "@/components/common/ConfirmDialog.jsx";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import {
  BIRTH_HOUR_OPTIONS,
  birthProfileFormSchema,
  buildProfilePatchPayload,
  formatIsoDateParts,
  getDaysInSolarMonth,
  parseIsoDateParts,
} from "@/features/profile/schemas/profile.schema.js";
import { buildBirthDestinySnapshot } from "@/features/profile/utils/destinySnapshot.js";
import { useTheme } from "@/hooks/useTheme.js";
import { ELEMENTS_META } from "@/hooks/useThemeContext.jsx";
import {
  useClearBirthInfoMutation,
  useUpdateProfileMutation,
} from "@/store/api/profileApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import { applyServerErrors } from "@/utils/formErrors.js";

const CURRENT_YEAR = new Date().getFullYear();

const MONTH_OPTIONS = buildMonthPickerOptions();

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1900, maxYear: CURRENT_YEAR });

function buildDefaultFormValues(profile) {
  const hasBirth = Boolean(profile?.birthDate);
  return {
    fullName: profile?.fullName || "",
    themeElement: profile?.themeElement || "earth",
    includeBirthInfo: hasBirth,
    birthDate: profile?.birthDate || "1995-06-15",
    gender: profile?.gender || "male",
    birthHourKnown: Boolean(profile?.birthHourKnown),
    birthHourKey: profile?.birthHourKnown ? profile?.birthHourKey || "ngo" : null,
  };
}

export function BirthProfileForm({ profile }) {
  const { setTheme } = useTheme();
  const [updateProfile, { isLoading: isSaving }] = useUpdateProfileMutation();
  const [clearBirthInfo, { isLoading: isClearing }] = useClearBirthInfoMutation();

  const [feedback, setFeedback] = useState({ type: "success", message: "" });
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(birthProfileFormSchema),
    defaultValues: buildDefaultFormValues(profile),
  });

  useEffect(() => {
    if (profile) {
      reset(buildDefaultFormValues(profile));
    }
  }, [
    profile?.id,
    profile?.fullName,
    profile?.themeElement,
    profile?.birthDate,
    profile?.gender,
    profile?.birthHourKnown,
    profile?.birthHourKey,
    reset,
  ]);

  const includeBirthInfo = watch("includeBirthInfo");
  const watchedBirthDate = watch("birthDate");
  const watchedGender = watch("gender");
  const watchedHourKnown = watch("birthHourKnown");
  const watchedHourKey = watch("birthHourKey");
  const watchedThemeElement = watch("themeElement");

  const dateParts = useMemo(
    () => parseIsoDateParts(watchedBirthDate, { year: 1995, month: 6, day: 15 }),
    [watchedBirthDate]
  );

  const dayOptions = useMemo(
    () => buildDayPickerOptions(getDaysInSolarMonth(dateParts.year, dateParts.month)),
    [dateParts.year, dateParts.month]
  );

  const updateDatePart = (partKey, nextVal) => {
    const nextYear = partKey === "year" ? Number(nextVal) : dateParts.year;
    const nextMonth = partKey === "month" ? Number(nextVal) : dateParts.month;
    const maxDay = getDaysInSolarMonth(nextYear, nextMonth);
    const rawDay = partKey === "day" ? Number(nextVal) : dateParts.day;
    const safeDay = Math.min(Math.max(1, rawDay), maxDay);

    setValue("birthDate", formatIsoDateParts(nextYear, nextMonth, safeDay), {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const liveDestiny = useMemo(() => {
    if (!includeBirthInfo) return null;
    return buildBirthDestinySnapshot({
      birthDate: watchedBirthDate,
      gender: watchedGender,
      birthHourKnown: watchedHourKnown,
      birthHourKey: watchedHourKey,
    });
  }, [includeBirthInfo, watchedBirthDate, watchedGender, watchedHourKnown, watchedHourKey]);

  const handleSelectThemeElement = (elementKey) => {
    setValue("themeElement", elementKey, { shouldValidate: true, shouldDirty: true });
    setTheme(elementKey);
  };

  const onSubmit = async (values) => {
    setFeedback({ type: "info", message: "" });
    const patch = buildProfilePatchPayload(values, profile);

    if (Object.keys(patch).length === 0) {
      setFeedback({
        type: "info",
        message: "Thông tin hồ sơ hiện tại không có thay đổi mới cần lưu.",
      });
      return;
    }

    try {
      const res = await updateProfile(patch).unwrap();
      if (patch.themeElement) {
        setTheme(patch.themeElement);
      }
      setFeedback({
        type: "success",
        message: res?.message || "Đã lưu Hồ sơ Bản mệnh thành công.",
      });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, [
        "fullName",
        "themeElement",
        "birthDate",
        "gender",
        "birthHourKnown",
        "birthHourKey",
      ]);
      if (formMessage) {
        setFeedback({ type: "error", message: formMessage });
      }
    }
  };

  const handleConfirmClearBirthInfo = async () => {
    setFeedback({ type: "info", message: "" });
    try {
      const res = await clearBirthInfo().unwrap();
      setIsConfirmClearOpen(false);
      setFeedback({
        type: "success",
        message: res?.message || "Đã xóa thông tin ngày giờ sinh khỏi hồ sơ.",
      });
    } catch (err) {
      setIsConfirmClearOpen(false);
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err),
      });
    }
  };

  return (
    <div className="profile-tabpanel" role="tabpanel" aria-labelledby="tab-btn-ban-menh">
      <header className="profile-panel-head">
        <div>
          <h2 className="profile-panel-head__title">Hồ sơ Bản mệnh &amp; Ngũ Hành</h2>
          <p className="profile-panel-head__sub">
            Dữ liệu ngày sinh Dương lịch được đối chiếu tự động sang Âm lịch, Tứ Trụ và Dụng Thần qua
            lõi <code>LunarEngine</code> &amp; <code>DestinyEngine</code>.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.8rem" }}>
          <button
            type="button"
            className="ai-trigger-btn"
            onClick={() => setIsAiOpen(true)}
          >
            <span className="ai-trigger-btn__dot" aria-hidden="true" />
            <span>Hỏi AI luận sâu</span>
          </button>

          {profile?.birthDate || profile?.gender ? (
            <button
              type="button"
              className="btn profile-btn-outline"
              onClick={() => setIsConfirmClearOpen(true)}
            >
              <span>Xóa thông tin bản mệnh</span>
            </button>
          ) : null}
        </div>
      </header>

      <FormAlert variant="profile" type={feedback.type} message={feedback.message} />

      <form className="profile-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          variant="profile"
          label="Họ và tên hiển thị"
          placeholder="Nguyễn Văn An"
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <div className="profile-form__group">
          <div className="auth-form__label-row">
            <span className="profile-form__label" id="profile-theme-el-label">
              Sắc thái Ngũ Hành giao diện
            </span>
            {liveDestiny?.dungThan && liveDestiny.dungThan !== watchedThemeElement ? (
              <button
                type="button"
                className="auth-form__forgot"
                onClick={() => handleSelectThemeElement(liveDestiny.dungThan)}
              >
                Áp dụng màu Dụng Thần ({liveDestiny.dungThanVi})
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-labelledby="profile-theme-el-label"
            className="profile-elements"
          >
            {ELEMENTS_META.map((el) => {
              const isSelected = watchedThemeElement === el.key;
              return (
                <button
                  key={el.key}
                  type="button"
                  className={`profile-elements__btn${isSelected ? " is-active" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectThemeElement(el.key)}
                >
                  <img src={`/assets/icons/${el.key}.svg`} alt="" width="18" height="18" />
                  <span>{el.label}</span>
                </button>
              );
            })}
          </div>
          {errors.themeElement?.message ? (
            <span role="alert" className="profile-form__error">
              {errors.themeElement.message}
            </span>
          ) : null}
        </div>

        <div className="profile-subcard">
          <div className="profile-subcard__head">
            <h3 className="profile-subcard__title">Thông tin Ngày sinh &amp; Canh giờ (Dương lịch)</h3>
            <label className="profile-switch">
              <input
                type="checkbox"
                checked={Boolean(includeBirthInfo)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setValue("includeBirthInfo", checked, { shouldValidate: true, shouldDirty: true });
                  if (checked && !watchedBirthDate) {
                    setValue("birthDate", "1995-06-15", { shouldValidate: true });
                  }
                }}
              />
              <span className="profile-switch__track" aria-hidden="true" />
              <span className="profile-switch__label">
                {includeBirthInfo ? "Đang bật khai báo Bản mệnh" : "Bật khai báo ngày sinh"}
              </span>
            </label>
          </div>

          {!includeBirthInfo ? (
            <p className="profile-form__precision-note">
              Bật công tắc <strong>Khai báo ngày sinh</strong> ở trên để hệ thống tính Nạp Âm, Cung
              Phi Bát Trạch và Dụng Thần Bát Tự cá nhân hóa cho bạn.
            </p>
          ) : (
            <>
              <div className="profile-form__group">
                <span className="profile-form__label">Giới tính Bản mệnh</span>
                <Controller
                  name="gender"
                  control={control}
                  render={({ field }) => (
                    <GenderToggle
                      value={field.value || "male"}
                      onChange={(val) => field.onChange(val)}
                      ariaLabel="Chọn giới tính bản mệnh"
                    />
                  )}
                />
                {errors.gender?.message ? (
                  <span role="alert" className="profile-form__error">
                    {errors.gender.message}
                  </span>
                ) : null}
              </div>

              <div className="profile-form__group">
                <span className="profile-form__label">Ngày tháng năm sinh (Dương lịch)</span>
                <div className="bento-date-group">
                  <div className="bento-date-group__field">
                    <span className="bento-date-group__label">Ngày</span>
                    <BentoPicker
                      value={dateParts.day}
                      options={dayOptions}
                      variant="days"
                      headerTitle="Chọn Ngày Sinh Dương Lịch"
                      onChange={(val) => updateDatePart("day", val)}
                      ariaLabel="Chọn ngày sinh Dương lịch"
                    />
                  </div>

                  <div className="bento-date-group__field">
                    <span className="bento-date-group__label">Tháng</span>
                    <BentoPicker
                      value={dateParts.month}
                      options={MONTH_OPTIONS}
                      variant="months"
                      headerTitle="Chọn Tháng Sinh Dương Lịch"
                      onChange={(val) => updateDatePart("month", val)}
                      ariaLabel="Chọn tháng sinh Dương lịch"
                    />
                  </div>

                  <div className="bento-date-group__field">
                    <span className="bento-date-group__label">Năm</span>
                    <BentoPicker
                      value={dateParts.year}
                      options={YEAR_OPTIONS}
                      variant="years"
                      align="right"
                      searchable
                      searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                      renderSummary={() => formatYearCanChiSummary(dateParts.year)}
                      headerTitle="Chọn Năm Sinh Dương Lịch"
                      onChange={(val) => updateDatePart("year", val)}
                      ariaLabel="Chọn năm sinh Dương lịch"
                    />
                  </div>
                </div>
                {errors.birthDate?.message ? (
                  <span role="alert" className="profile-form__error">
                    {errors.birthDate.message}
                  </span>
                ) : null}
              </div>

              <div className="profile-birth-controls">
                <div className="profile-hour-precision">
                  <span className="profile-hour-precision__label">Độ chính xác giờ sinh:</span>
                  <div
                    role="group"
                    aria-label="Chọn chế độ giờ sinh"
                    className="profile-cal-switch"
                  >
                    <button
                      type="button"
                      className={`profile-cal-switch__btn${!watchedHourKnown ? " is-active" : ""}`}
                      aria-pressed={!watchedHourKnown}
                      onClick={() => {
                        setValue("birthHourKnown", false, { shouldValidate: true, shouldDirty: true });
                        setValue("birthHourKey", null, { shouldValidate: true, shouldDirty: true });
                      }}
                    >
                      Chưa rõ giờ sinh
                    </button>
                    <button
                      type="button"
                      className={`profile-cal-switch__btn${watchedHourKnown ? " is-active" : ""}`}
                      aria-pressed={Boolean(watchedHourKnown)}
                      onClick={() => {
                        setValue("birthHourKnown", true, { shouldValidate: true, shouldDirty: true });
                        if (!watchedHourKey) {
                          setValue("birthHourKey", "ngo", {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                        }
                      }}
                    >
                      Biết rõ Canh giờ
                    </button>
                  </div>
                </div>

                {watchedHourKnown ? (
                  <div style={{ flex: "1 1 24rem", minWidth: 0 }}>
                    <BentoPicker
                      value={watchedHourKey || "ngo"}
                      options={BIRTH_HOUR_OPTIONS}
                      variant="hours"
                      align="right"
                      headerTitle="Chọn Canh Giờ Sinh (12 Địa Chi)"
                      onChange={(val) =>
                        setValue("birthHourKey", val, { shouldValidate: true, shouldDirty: true })
                      }
                      ariaLabel="Chọn canh giờ sinh"
                    />
                  </div>
                ) : null}
              </div>

              {errors.birthHourKey?.message ? (
                <span role="alert" className="profile-form__error">
                  {errors.birthHourKey.message}
                </span>
              ) : null}

              {liveDestiny ? (
                <div className="profile-zodiac-row">
                  <span className="profile-zodiac-row__icon" aria-hidden="true">
                    <img src={liveDestiny.zodiacIconSrc} alt="" width="28" height="28" />
                  </span>
                  <div className="profile-zodiac-row__body">
                    <strong style={{ fontSize: "1.42rem", color: "var(--text-color)" }}>
                      {liveDestiny.lunarDisplay} • Năm {liveDestiny.yearCanChi} (
                      {liveDestiny.yearNapAm})
                    </strong>
                    <span className="profile-form__hint">
                      {liveDestiny.cungPhiLabel} • Dụng Thần gợi ý:{" "}
                      <strong style={{ color: "var(--primary-color)" }}>
                        Hành {liveDestiny.dungThanVi}
                      </strong>
                      {liveDestiny.hyThanVi ? ` (Hỷ Thần: ${liveDestiny.hyThanVi})` : ""}
                    </span>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="profile-form__actions">
          <SubmitButton
            variant="profile"
            isLoading={isSaving}
            loadingLabel="Đang lưu hồ sơ..."
          >
            Lưu Hồ sơ Bản mệnh
          </SubmitButton>
        </div>
      </form>

      <ConfirmDialog
        open={isConfirmClearOpen}
        onClose={() => setIsConfirmClearOpen(false)}
        onConfirm={handleConfirmClearBirthInfo}
        isLoading={isClearing}
        category="Đặt lại Bản mệnh"
        title="Xóa thông tin ngày sinh & giới tính?"
        description="Hệ thống sẽ đặt lại các trường ngày sinh, giờ sinh và giới tính về trạng thái trống. Tài khoản, màu giao diện và danh sách Người thân của bạn vẫn được giữ nguyên."
        confirmLabel="Xóa thông tin bản mệnh"
      />

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="bazi"
        contextTitle={
          liveDestiny
            ? `Bát Tự Bản Mệnh — Năm ${liveDestiny.yearCanChi} (${liveDestiny.yearNapAm})`
            : "Luận giải Bát Tự & Thời Vận"
        }
        contextSummary={
          liveDestiny
            ? `Dụng Thần gợi ý: Hành ${liveDestiny.dungThanVi} • ${liveDestiny.cungPhiLabel}`
            : "Cân bằng Ngũ Hành & Nhịp sinh hoạt thực tế"
        }
        contextInput={
          includeBirthInfo && watchedBirthDate
            ? {
                birthInfo: {
                  ...(watch("fullName")?.trim()
                    ? { fullName: watch("fullName").trim() }
                    : {}),
                  birthDate: watchedBirthDate,
                  gender: watchedGender || "male",
                  birthHourKnown: Boolean(watchedHourKnown),
                  birthHourKey: watchedHourKnown ? watchedHourKey || "ngo" : null,
                },
              }
            : {}
        }
      />
    </div>
  );
}

export default BirthProfileForm;
