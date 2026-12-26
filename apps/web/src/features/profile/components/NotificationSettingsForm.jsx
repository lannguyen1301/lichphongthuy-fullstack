import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, SubmitButton } from "@/components/forms/index.js";
import {
  VEGAN_PLAN_OPTIONS,
  buildNotificationSettingsPayload,
  notificationSettingsSchema,
} from "@/features/profile/schemas/profile.schema.js";
import { useReplaceNotificationSettingsMutation } from "@/store/api/profileApi.js";
import { applyServerErrors } from "@/utils/formErrors.js";

const LUNAR_DAYS_1_TO_30 = Array.from({ length: 30 }, (_, idx) => idx + 1);

function toDefaultValues(notificationSettings) {
  return {
    dailyFortuneEnabled: notificationSettings?.dailyFortuneEnabled !== false,
    lunarReminderEnabled: notificationSettings?.lunarReminderEnabled !== false,
    enabled: Boolean(notificationSettings?.enabled),
    mode: notificationSettings?.mode || "2",
    days: Array.isArray(notificationSettings?.days) ? notificationSettings.days : [],
  };
}

export function NotificationSettingsForm({ notificationSettings, isEmailVerified = false }) {
  const [replaceSettings, { isLoading }] = useReplaceNotificationSettingsMutation();
  const [feedback, setFeedback] = useState({ type: "success", message: "" });

  const {
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(notificationSettingsSchema),
    defaultValues: toDefaultValues(notificationSettings),
  });

  useEffect(() => {
    if (notificationSettings) {
      reset(toDefaultValues(notificationSettings));
    }
  }, [notificationSettings, reset]);

  const dailyFortuneEnabled = watch("dailyFortuneEnabled");
  const lunarReminderEnabled = watch("lunarReminderEnabled");
  const veganEnabled = watch("enabled");
  const veganMode = watch("mode");
  const customDays = watch("days") || [];

  const toggleCustomDay = (dayNum) => {
    const currentSet = new Set(Array.isArray(customDays) ? customDays.map(Number) : []);
    if (currentSet.has(dayNum)) {
      currentSet.delete(dayNum);
    } else {
      currentSet.add(dayNum);
    }
    const nextDays = Array.from(currentSet).sort((a, b) => a - b);
    setValue("days", nextDays, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = async (values) => {
    setFeedback({ type: "info", message: "" });
    const payload = buildNotificationSettingsPayload(values);

    try {
      const res = await replaceSettings(payload).unwrap();
      setFeedback({
        type: "success",
        message: res?.message || "Đã lưu cấu hình Lịch ăn chay & Thông báo thành công.",
      });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, [
        "dailyFortuneEnabled",
        "lunarReminderEnabled",
        "enabled",
        "mode",
        "days",
      ]);
      if (formMessage) {
        setFeedback({ type: "error", message: formMessage });
      }
    }
  };

  const willReceiveEmails =
    notificationSettings?.willReceiveEmails ?? Boolean(isEmailVerified);

  return (
    <div className="profile-tabpanel" role="tabpanel" aria-labelledby="tab-btn-thong-bao">
      <header className="profile-panel-head">
        <div>
          <h2 className="profile-panel-head__title">Lịch Ăn chay &amp; Thông báo Thời vận</h2>
          <p className="profile-panel-head__sub">
            Cấu hình lịch nhắc tự động mỗi sáng và nhắc trước các ngày Sóc Vọng / ngày Trai giới Âm
            lịch theo múi giờ Việt Nam (GMT+7).
          </p>
        </div>
      </header>

      {!willReceiveEmails ? (
        <FormAlert
          variant="profile"
          type="warning"
          message="Cấu hình của bạn vẫn được lưu vào hệ thống, nhưng email nhắc lịch tự động chỉ bắt đầu gửi sau khi bạn hoàn tất Xác thực Email tài khoản."
        />
      ) : null}

      <FormAlert variant="profile" type={feedback.type} message={feedback.message} />

      <form className="profile-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="profile-subcard">
          <div className="profile-subcard__head">
            <h3 className="profile-subcard__title">Thông báo Thời vận &amp; Sóc Vọng định kỳ</h3>
          </div>

          <label className="profile-switch">
            <input
              type="checkbox"
              checked={Boolean(dailyFortuneEnabled)}
              onChange={(e) =>
                setValue("dailyFortuneEnabled", e.target.checked, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
            <span className="profile-switch__track" aria-hidden="true" />
            <span className="profile-switch__label">
              Nhận bản tin Thời vận, Giờ Hoàng Đạo &amp; Tiết Khí mỗi sáng (06:00)
            </span>
          </label>

          <label className="profile-switch">
            <input
              type="checkbox"
              checked={Boolean(lunarReminderEnabled)}
              onChange={(e) =>
                setValue("lunarReminderEnabled", e.target.checked, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
            <span className="profile-switch__track" aria-hidden="true" />
            <span className="profile-switch__label">
              Nhắc trước 1 ngày cho dịp Mùng 1 &amp; Rằm Âm lịch hàng tháng (20:00 tối hôm trước)
            </span>
          </label>
        </div>

        <div className="profile-subcard">
          <div className="profile-subcard__head">
            <h3 className="profile-subcard__title">Lịch Ăn chay Âm lịch (Trai giới)</h3>
            <label className="profile-switch">
              <input
                type="checkbox"
                checked={Boolean(veganEnabled)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setValue("enabled", checked, { shouldValidate: true, shouldDirty: true });
                  if (checked && !veganMode) {
                    setValue("mode", "2", { shouldValidate: true });
                  }
                }}
              />
              <span className="profile-switch__track" aria-hidden="true" />
              <span className="profile-switch__label">
                {veganEnabled ? "Đang bật nhắc ngày ăn chay" : "Tắt nhắc ngày ăn chay"}
              </span>
            </label>
          </div>

          <div
            className="profile-veg-plans"
            role="radiogroup"
            aria-label="Chọn chế độ ngày ăn chay Âm lịch"
            style={!veganEnabled ? { opacity: 0.6 } : undefined}
          >
            {VEGAN_PLAN_OPTIONS.map((plan) => {
              const isSelected = veganMode === plan.mode;
              return (
                <button
                  key={plan.mode}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`profile-plan-card${isSelected ? " is-active" : ""}`}
                  onClick={() => {
                    setValue("mode", plan.mode, { shouldValidate: true, shouldDirty: true });
                    if (!veganEnabled) {
                      setValue("enabled", true, { shouldValidate: true, shouldDirty: true });
                    }
                  }}
                >
                  <strong>{plan.title}</strong>
                  <small>{plan.sub}</small>
                </button>
              );
            })}
          </div>

          {errors.mode?.message ? (
            <span role="alert" className="profile-form__error">
              {errors.mode.message}
            </span>
          ) : null}

          {veganMode === "custom" ? (
            <div className="profile-custom-days">
              <span className="profile-form__label">
                Chọn các ngày Âm lịch ăn chay trong tháng (đã chọn {customDays.length} ngày; với tháng
                thiếu 29 ngày, ngày 30 tự động nhắc vào 29 Âm):
              </span>
              <div
                className="profile-custom-days__grid"
                role="group"
                aria-label="Chọn ngày Âm lịch từ 1 đến 30"
              >
                {LUNAR_DAYS_1_TO_30.map((dayNum) => {
                  const selected = customDays.includes(dayNum);
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      className={`profile-custom-days__btn${selected ? " is-selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => toggleCustomDay(dayNum)}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
              {errors.days?.message ? (
                <span role="alert" className="profile-form__error">
                  {errors.days.message}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="profile-form__actions">
          <SubmitButton
            variant="profile"
            isLoading={isLoading}
            loadingLabel="Đang lưu cấu hình..."
          >
            Lưu cấu hình Thông báo
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}

export default NotificationSettingsForm;
