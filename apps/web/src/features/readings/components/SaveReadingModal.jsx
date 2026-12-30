import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { BentoModal } from "@/components/bento/index.js";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/index.js";
import {
  READING_FEATURE_META,
  saveReadingFormSchema,
} from "@/features/readings/schemas/reading.schema.js";
import { useCreateReadingMutation } from "@/store/api/readingApi.js";
import { applyServerErrors } from "@/utils/formErrors.js";

/**
 * SaveReadingModal — Hộp thoại Lưu kết quả tra cứu vào bảng `saved_readings` qua `POST /api/v1/readings`.
 * Backend tự động chạy lại Shared Engine từ `inputPayload` để sinh `resultSnapshot` chuẩn Deterministic.
 */
export function SaveReadingModal({
  open = false,
  onClose,
  feature = "sim",
  defaultTitle = "",
  inputPayload = null,
  onSaved,
  disablePortal = false,
}) {
  const [createReading, { isLoading }] = useCreateReadingMutation();
  const [alertMessage, setAlertMessage] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(saveReadingFormSchema),
    defaultValues: {
      title: defaultTitle || "",
      isPinned: false,
    },
  });

  useEffect(() => {
    if (open) {
      setAlertMessage("");
      reset({
        title: defaultTitle || "",
        isPinned: false,
      });
    }
  }, [open, defaultTitle, reset]);

  const featureMeta = READING_FEATURE_META[feature] || READING_FEATURE_META.sim;
  const featureLabel = featureMeta.label || "Tra cứu";

  const onSubmit = async (values) => {
    if (!inputPayload) return;
    setAlertMessage("");

    try {
      const res = await createReading({
        feature,
        title: values.title,
        isPinned: Boolean(values.isPinned),
        inputPayload,
      }).unwrap();

      onSaved?.(res.reading, res.message);
      onClose?.();
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, ["title", "isPinned"]);
      if (formMessage) {
        setAlertMessage(formMessage);
      }
    }
  };

  return (
    <BentoModal
      open={open}
      onClose={isLoading ? () => {} : onClose}
      category={`Lưu Lịch sử • ${featureLabel}`}
      title="Lưu kết quả vào Hồ sơ cá nhân"
      maxWidth="52rem"
      disablePortal={disablePortal}
      footer={null}
    >
      <form className="profile-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormAlert variant="profile" type="error" message={alertMessage} />

        <TextField
          variant="profile"
          label="Tên gợi nhớ (Tùy chọn — bỏ trống để đặt tự động)"
          placeholder={defaultTitle || featureMeta.placeholder || "Ví dụ: Bản lưu tra cứu 2026..."}
          error={errors.title?.message}
          {...register("title")}
        />

        <label className="profile-check">
          <input type="checkbox" {...register("isPinned")} />
          <span>Ghim vào danh sách Yêu thích đầu bảng (tối đa 20 mục ghim)</span>
        </label>

        <p className="profile-form__precision-note">
          Hệ thống lưu bộ tham số gốc và tái xác thực kết quả bằng lõi <code>Shared Engines</code>{" "}
          trên máy chủ (tối đa <strong>100 bản ghi</strong> cho mỗi tài khoản).
        </p>

        <div className="bento-confirm__actions">
          <button
            type="button"
            className="btn profile-btn-outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Hủy bỏ
          </button>

          <SubmitButton
            variant="profile"
            isLoading={isLoading}
            loadingLabel="Đang lưu bản ghi..."
          >
            Lưu vào Lịch sử
          </SubmitButton>
        </div>
      </form>
    </BentoModal>
  );
}

export default SaveReadingModal;
