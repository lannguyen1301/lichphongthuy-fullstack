import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  BentoModal,
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  GenderToggle,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/index.js";
import {
  BIRTH_HOUR_OPTIONS,
  SUGGESTED_RELATIONS,
  buildFamilyMemberPayload,
  familyMemberSchema,
  formatIsoDateParts,
  getDaysInSolarMonth,
  parseIsoDateParts,
} from "@/features/profile/schemas/profile.schema.js";
import {
  useCreateFamilyMemberMutation,
  useUpdateFamilyMemberMutation,
} from "@/store/api/familyMemberApi.js";
import { applyServerErrors } from "@/utils/formErrors.js";

const CURRENT_YEAR = new Date().getFullYear();

const MONTH_OPTIONS = buildMonthPickerOptions();

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1900, maxYear: CURRENT_YEAR });

function toInitialMemberValues(editingMember) {
  if (!editingMember) {
    return {
      fullName: "",
      relation: "Vợ / Chồng",
      birthDate: "1995-01-15",
      gender: "female",
      birthHourKnown: false,
      birthHourKey: null,
      note: "",
    };
  }
  return {
    fullName: editingMember.fullName || "",
    relation: editingMember.relation || "",
    birthDate: editingMember.birthDate || "1995-01-15",
    gender: editingMember.gender === "female" ? "female" : "male",
    birthHourKnown: Boolean(editingMember.birthHourKnown),
    birthHourKey: editingMember.birthHourKnown ? editingMember.birthHourKey || "ngo" : null,
    note: editingMember.note || "",
  };
}

export function FamilyMemberFormModal({
  open = false,
  editingMember = null,
  onClose,
  onSaved,
}) {
  const isEditMode = Boolean(editingMember?.id);
  const [createMember, { isLoading: isCreating }] = useCreateFamilyMemberMutation();
  const [updateMember, { isLoading: isUpdating }] = useUpdateFamilyMemberMutation();
  const isSaving = isCreating || isUpdating;

  const [formError, setFormError] = useState("");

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
    resolver: yupResolver(familyMemberSchema),
    defaultValues: toInitialMemberValues(editingMember),
  });

  useEffect(() => {
    if (open) {
      setFormError("");
      reset(toInitialMemberValues(editingMember));
    }
  }, [open, editingMember, reset]);

  const watchedBirthDate = watch("birthDate");
  const watchedRelation = watch("relation");
  const watchedHourKnown = watch("birthHourKnown");
  const watchedHourKey = watch("birthHourKey");

  const dateParts = useMemo(
    () => parseIsoDateParts(watchedBirthDate, { year: 1995, month: 1, day: 15 }),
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

  const onSubmit = async (values) => {
    setFormError("");
    const payload = buildFamilyMemberPayload(values);

    try {
      const res = isEditMode
        ? await updateMember({ id: editingMember.id, patch: payload }).unwrap()
        : await createMember(payload).unwrap();

      onSaved?.(res?.message || (isEditMode ? "Đã cập nhật hồ sơ người thân." : "Đã thêm người thân mới."));
      onClose?.();
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, [
        "fullName",
        "relation",
        "birthDate",
        "gender",
        "birthHourKnown",
        "birthHourKey",
        "note",
      ]);
      if (formMessage) {
        setFormError(formMessage);
      }
    }
  };

  return (
    <BentoModal
      open={open}
      onClose={isSaving ? () => {} : onClose}
      category="Hồ sơ Gia đình & Đối tác"
      title={isEditMode ? `Chỉnh sửa: ${editingMember.fullName}` : "Thêm hồ sơ Người thân"}
      maxWidth="62rem"
      footer={null}
      closeOnBackdrop={!isSaving}
      closeOnEsc={!isSaving}
    >
      <FormAlert variant="profile" type="error" message={formError} />

      <form className="profile-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="profile-form__row-2">
          <TextField
            variant="profile"
            label="Họ và tên người thân"
            placeholder="Trần Thị Minh"
            error={errors.fullName?.message}
            {...register("fullName")}
          />

          <TextField
            variant="profile"
            label="Mối quan hệ"
            placeholder="Vợ / Chồng, Con cái, Đối tác..."
            error={errors.relation?.message}
            {...register("relation")}
          />
        </div>

        <div className="bento-surface__chips" role="group" aria-label="Gợi ý nhanh mối quan hệ">
          {SUGGESTED_RELATIONS.map((rel) => {
            const active = watchedRelation === rel;
            return (
              <button
                key={rel}
                type="button"
                className={`bento-surface__chip${active ? " is-active" : ""}`}
                onClick={() => setValue("relation", rel, { shouldValidate: true, shouldDirty: true })}
              >
                {rel}
              </button>
            );
          })}
        </div>

        <div className="profile-form__group">
          <span className="profile-form__label">Giới tính</span>
          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <GenderToggle
                value={field.value || "male"}
                onChange={(val) => field.onChange(val)}
                ariaLabel="Chọn giới tính người thân"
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
                ariaLabel="Chọn ngày sinh người thân"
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
                ariaLabel="Chọn tháng sinh người thân"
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
                ariaLabel="Chọn năm sinh người thân"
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
          <label className="profile-switch">
            <input
              type="checkbox"
              checked={Boolean(watchedHourKnown)}
              onChange={(e) => {
                const checked = e.target.checked;
                setValue("birthHourKnown", checked, { shouldValidate: true, shouldDirty: true });
                setValue("birthHourKey", checked ? watchedHourKey || "ngo" : null, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
            />
            <span className="profile-switch__track" aria-hidden="true" />
            <span className="profile-switch__label">Biết rõ canh giờ sinh</span>
          </label>

          {watchedHourKnown ? (
            <div style={{ flex: "1 1 22rem", minWidth: 0 }}>
              <BentoPicker
                value={watchedHourKey || "ngo"}
                options={BIRTH_HOUR_OPTIONS}
                variant="hours"
                align="right"
                headerTitle="Chọn Canh Giờ Sinh"
                onChange={(val) =>
                  setValue("birthHourKey", val, { shouldValidate: true, shouldDirty: true })
                }
                ariaLabel="Chọn canh giờ sinh người thân"
              />
            </div>
          ) : null}
        </div>

        {errors.birthHourKey?.message ? (
          <span role="alert" className="profile-form__error">
            {errors.birthHourKey.message}
          </span>
        ) : null}

        <TextField
          variant="profile"
          as="textarea"
          rows={3}
          label="Ghi chú (Tùy chọn — tối đa 500 ký tự)"
          placeholder="Ghi chú sở thích, lưu ý xem ngày, hợp tuổi..."
          error={errors.note?.message}
          {...register("note")}
        />

        <div className="profile-form__actions">
          <button
            type="button"
            className="btn profile-btn-outline"
            onClick={onClose}
            disabled={isSaving}
          >
            Hủy bỏ
          </button>
          <SubmitButton
            variant="profile"
            isLoading={isSaving}
            loadingLabel="Đang lưu..."
          >
            {isEditMode ? "Cập nhật hồ sơ" : "Thêm người thân"}
          </SubmitButton>
        </div>
      </form>
    </BentoModal>
  );
}

export default FamilyMemberFormModal;
