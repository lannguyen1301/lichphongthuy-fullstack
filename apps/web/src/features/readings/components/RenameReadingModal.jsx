import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { BentoModal } from "@/components/bento/index.js";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/index.js";
import { renameReadingFormSchema } from "@/features/readings/schemas/reading.schema.js";
import { useUpdateReadingMutation } from "@/store/api/readingApi.js";
import { applyServerErrors } from "@/utils/formErrors.js";

/**
 * RenameReadingModal — Hộp thoại Đổi tiêu đề bản ghi đã lưu (`PATCH /api/v1/readings/:id`).
 */
export function RenameReadingModal({
  open = false,
  onClose,
  reading = null,
  onRenamed,
  disablePortal = false,
}) {
  const [updateReading, { isLoading }] = useUpdateReadingMutation();
  const [alertMessage, setAlertMessage] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(renameReadingFormSchema),
    defaultValues: {
      title: reading?.title || "",
    },
  });

  useEffect(() => {
    if (open && reading) {
      setAlertMessage("");
      reset({ title: reading.title || "" });
    }
  }, [open, reading, reset]);

  const onSubmit = async (values) => {
    if (!reading?.id) return;
    setAlertMessage("");

    const trimmed = values.title.trim();
    if (trimmed === reading.title) {
      onClose?.();
      return;
    }

    try {
      const res = await updateReading({
        id: reading.id,
        patch: { title: trimmed },
      }).unwrap();

      onRenamed?.(res.reading, res.message);
      onClose?.();
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, ["title"]);
      if (formMessage) {
        setAlertMessage(formMessage);
      }
    }
  };

  return (
    <BentoModal
      open={open}
      onClose={isLoading ? () => {} : onClose}
      category="Đổi tên bản ghi"
      title="Cập nhật tiêu đề lưu trữ"
      maxWidth="48rem"
      disablePortal={disablePortal}
      footer={null}
    >
      <form className="profile-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormAlert variant="profile" type="error" message={alertMessage} />

        <TextField
          variant="profile"
          label="Tiêu đề hiển thị (1–180 ký tự)"
          placeholder="Nhập tên dễ nhớ cho kết quả tra cứu..."
          error={errors.title?.message}
          {...register("title")}
        />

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
            loadingLabel="Đang cập nhật..."
          >
            Lưu tên mới
          </SubmitButton>
        </div>
      </form>
    </BentoModal>
  );
}

export default RenameReadingModal;
