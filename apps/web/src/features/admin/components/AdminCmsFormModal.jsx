"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FormAlert } from "@/components/forms/index.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";
import {
  CMS_CALENDAR_TYPES,
  CMS_HOLIDAY_CATEGORIES,
  CMS_PRAYER_CATEGORIES,
  getHolidayCategoryLabel,
  getPrayerCategoryLabel,
  slugifyVietnamese,
} from "@/features/admin/utils/adminFormatters.js";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function buildInitialState(contentType, item) {
  if (contentType === "prayers") {
    return {
      title: item?.title || "",
      slug: item?.slug || "",
      category: item?.category || "dinh-ky",
      occasion: item?.occasion || "",
      summary: item?.summary || "",
      content: item?.content || "",
      offerings: Array.isArray(item?.offerings) ? [...item.offerings] : [],
      status: item?.status || "PUBLISHED",
      sortOrder: item?.sortOrder ?? 0,
    };
  }

  if (contentType === "figures") {
    return {
      name: item?.name || "",
      slug: item?.slug || "",
      otherNames: Array.isArray(item?.otherNames) ? [...item.otherNames] : [],
      birthDate: item?.birthDate || "",
      birthYear: item?.birthYear ?? "",
      deathDate: item?.deathDate || "",
      deathYear: item?.deathYear ?? "",
      birthMonth: item?.birthMonth ?? "",
      hometown: item?.hometown || "",
      field: item?.field || "",
      categoryId: item?.categoryId || "",
      summary: item?.summary || "",
      biography:
        Array.isArray(item?.biography) && item.biography.length > 0 ? [...item.biography] : [""],
      quote: item?.quote || "",
      coverImage: item?.coverImage || "",
      sourceNote: item?.sourceNote || "",
      status: item?.status || "PUBLISHED",
    };
  }

  return {
    title: item?.title || "",
    slug: item?.slug || "",
    calendarType: item?.calendarType || "SOLAR",
    day: item?.day ?? 1,
    month: item?.month ?? 1,
    category: item?.category || "TRADITIONAL",
    isPublicHoliday: Boolean(item?.isPublicHoliday),
    description: item?.description || "",
    ritualGuide: item?.ritualGuide || "",
    status: item?.status || "PUBLISHED",
  };
}

function getModalHeaderMeta(contentType, isEdit) {
  if (contentType === "prayers") {
    return {
      category: "CMS • Văn khấn cổ truyền",
      title: isEdit ? "Chỉnh sửa bài Văn khấn" : "Thêm bài Văn khấn mới",
    };
  }
  if (contentType === "figures") {
    return {
      category: "CMS • Danh nhân lịch sử",
      title: isEdit ? "Chỉnh sửa hồ sơ Danh nhân" : "Thêm hồ sơ Danh nhân mới",
    };
  }
  return {
    category: "CMS • Ngày lễ & Sự kiện",
    title: isEdit ? "Chỉnh sửa Ngày lễ / Sự kiện" : "Thêm Ngày lễ / Sự kiện mới",
  };
}

function CmsQuickPreview({ contentType, form }) {
  if (contentType === "prayers") {
    const paragraphs = String(form.content || "")
      .split(/\r?\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    return (
      <div className="admin-cms-preview" data-cms-preview="prayers">
        <div className="admin-cms-preview__head">
          <span className="admin-badge admin-badge--info">
            {getPrayerCategoryLabel(form.category)}
          </span>
          <span
            className={`admin-badge ${
              form.status === "PUBLISHED" ? "admin-badge--good" : "admin-badge--warn"
            }`}
          >
            {form.status === "PUBLISHED" ? "Đã xuất bản" : "Bản nháp"}
          </span>
        </div>
        <h3 className="admin-cms-preview__title">
          {String(form.title || "").trim() || "Chưa nhập tiêu đề bài văn khấn"}
        </h3>
        {form.occasion ? <p className="admin-cms-preview__meta">Dịp lễ: {form.occasion}</p> : null}
        {form.summary ? <p className="admin-cms-preview__summary">{form.summary}</p> : null}

        {Array.isArray(form.offerings) && form.offerings.length > 0 ? (
          <div className="admin-cms-preview__box">
            <strong>Lễ vật chuẩn bị ({form.offerings.length})</strong>
            <ul>
              {form.offerings.map((item, idx) => (
                <li key={`prev-off-${idx}`}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="admin-cms-preview__sheet">
          {paragraphs.length > 0 ? (
            paragraphs.map((line, idx) => <p key={`prev-p-${idx}`}>{line}</p>)
          ) : (
            <p className="admin-cms-preview__empty">Chưa nhập nội dung toàn văn bài khấn.</p>
          )}
        </div>
      </div>
    );
  }

  if (contentType === "figures") {
    const bioItems = (form.biography || []).map((p) => String(p || "").trim()).filter(Boolean);
    const birthLabel = [form.birthDate, form.birthYear].filter(Boolean).join(" / ");
    const deathLabel = [form.deathDate, form.deathYear].filter(Boolean).join(" / ");

    return (
      <div className="admin-cms-preview" data-cms-preview="figures">
        <div className="admin-cms-preview__head">
          {form.field ? <span className="admin-badge admin-badge--info">{form.field}</span> : null}
          <span
            className={`admin-badge ${
              form.status === "PUBLISHED" ? "admin-badge--good" : "admin-badge--warn"
            }`}
          >
            {form.status === "PUBLISHED" ? "Đã xuất bản" : "Bản nháp"}
          </span>
        </div>
        <h3 className="admin-cms-preview__title">
          {String(form.name || "").trim() || "Chưa nhập tên danh nhân"}
        </h3>
        {Array.isArray(form.otherNames) && form.otherNames.length > 0 ? (
          <p className="admin-cms-preview__meta">
            Tên gọi khác: {form.otherNames.join(", ")}
          </p>
        ) : null}
        <p className="admin-cms-preview__meta">
          {[
            birthLabel ? `Sinh: ${birthLabel}` : "",
            deathLabel ? `Mất: ${deathLabel}` : "",
            form.hometown ? `Quê quán: ${form.hometown}` : "",
          ]
            .filter(Boolean)
            .join(" • ") || "Chưa cập nhật niên biểu"}
        </p>
        {form.summary ? <p className="admin-cms-preview__summary">{form.summary}</p> : null}
        {bioItems.length > 0 ? (
          <div className="admin-cms-preview__sheet">
            {bioItems.map((para, idx) => (
              <p key={`prev-bio-${idx}`}>{para}</p>
            ))}
          </div>
        ) : null}
        {form.quote ? (
          <blockquote className="admin-cms-preview__quote">“{form.quote}”</blockquote>
        ) : null}
      </div>
    );
  }

  return (
    <div className="admin-cms-preview" data-cms-preview="holidays">
      <div className="admin-cms-preview__head">
        <span className="admin-badge admin-badge--info">
          {form.calendarType === "LUNAR" ? "Âm lịch" : "Dương lịch"} •{" "}
          {String(form.day || 1).padStart(2, "0")}/{String(form.month || 1).padStart(2, "0")}
        </span>
        <span className="admin-badge admin-badge--neutral">
          {getHolidayCategoryLabel(form.category)}
        </span>
        {form.isPublicHoliday ? (
          <span className="admin-badge admin-badge--good">Nghỉ lễ toàn quốc</span>
        ) : null}
      </div>
      <h3 className="admin-cms-preview__title">
        {String(form.title || "").trim() || "Chưa nhập tên ngày lễ / sự kiện"}
      </h3>
      {form.description ? <p className="admin-cms-preview__summary">{form.description}</p> : null}
      {form.ritualGuide ? (
        <div className="admin-cms-preview__box">
          <strong>Hướng dẫn nghi lễ / phong tục</strong>
          <p>{form.ritualGuide}</p>
        </div>
      ) : null}
    </div>
  );
}

export function AdminCmsFormModal({
  open = false,
  contentType = "prayers",
  item = null,
  isSaving = false,
  errorMessage = "",
  disablePortal = false,
  onClose,
  onSubmit,
}) {
  const reactId = useId();
  const titleId = `admin-cms-drawer-title-${reactId}`;
  const bodyId = `admin-cms-drawer-body-${reactId}`;
  const drawerRef = useRef(null);

  const isEdit = Boolean(item?.id);
  const [form, setForm] = useState(() => buildInitialState(contentType, item));
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [showPreview, setShowPreview] = useState(false);
  const [localError, setLocalError] = useState("");
  const [newListItem, setNewListItem] = useState("");

  useDismissibleLayer({
    open,
    onClose: isSaving ? () => {} : onClose,
    containerRef: drawerRef,
    closeOnEsc: !isSaving,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-mobile-overlay-open",
  });

  useEffect(() => {
    setForm(buildInitialState(contentType, item));
    setSlugTouched(Boolean(item?.id));
    setShowPreview(false);
    setLocalError("");
    setNewListItem("");
  }, [open, contentType, item]);

  if (!open) {
    return null;
  }

  const offeringsList = Array.isArray(form.offerings) ? form.offerings : [];
  const otherNamesList = Array.isArray(form.otherNames) ? form.otherNames : [];
  const biographyList = Array.isArray(form.biography) ? form.biography : [""];

  const headerMeta = getModalHeaderMeta(contentType, isEdit);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (localError) setLocalError("");
  };

  const handlePrimaryTitleChange = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (!isEdit && !slugTouched) {
        next.slug = slugifyVietnamese(value);
      }
      return next;
    });
    if (localError) setLocalError("");
  };

  const handleSlugChange = (value) => {
    setSlugTouched(true);
    updateField("slug", value.toLowerCase().replace(/\s+/g, "-"));
  };

  const handleAddSimpleListItem = (fieldName) => {
    const cleaned = newListItem.trim();
    if (!cleaned) return;
    setForm((prev) => ({
      ...prev,
      [fieldName]: [...(prev[fieldName] || []), cleaned],
    }));
    setNewListItem("");
  };

  const handleUpdateSimpleListItem = (fieldName, idx, nextValue) => {
    setForm((prev) => {
      const list = [...(prev[fieldName] || [])];
      list[idx] = nextValue;
      return { ...prev, [fieldName]: list };
    });
  };

  const handleRemoveSimpleListItem = (fieldName, idx) => {
    setForm((prev) => {
      const list = (prev[fieldName] || []).filter((_, i) => i !== idx);
      return { ...prev, [fieldName]: list };
    });
  };

  const handleAddBioParagraph = () => {
    setForm((prev) => ({
      ...prev,
      biography: [...(prev.biography || []), ""],
    }));
  };

  const handleSubmitForm = async (event) => {
    event.preventDefault();
    setLocalError("");

    const cleanSlug = String(form.slug || "").trim();
    if (!SLUG_PATTERN.test(cleanSlug)) {
      setLocalError(
        "Slug chỉ được gồm chữ thường không dấu (a-z), chữ số (0-9) và dấu gạch ngang (-)."
      );
      return;
    }

    if (contentType === "prayers") {
      if (form.title.trim().length < 2) {
        setLocalError("Tiêu đề bài văn khấn tối thiểu 2 ký tự.");
        return;
      }
      if (form.content.trim().length < 10) {
        setLocalError("Nội dung bài văn khấn tối thiểu 10 ký tự.");
        return;
      }

      const offerings = (form.offerings || []).map((o) => String(o || "").trim()).filter(Boolean);
      const pendingOffering = newListItem.trim();
      if (pendingOffering) offerings.push(pendingOffering);

      await onSubmit({
        slug: cleanSlug,
        title: form.title.trim(),
        category: String(form.category || "dinh-ky").trim().toLowerCase(),
        occasion: form.occasion.trim() || null,
        summary: form.summary.trim() || null,
        content: form.content.trim(),
        offerings,
        status: form.status,
        sortOrder: Number.parseInt(String(form.sortOrder ?? 0), 10) || 0,
      });
      return;
    }

    if (contentType === "figures") {
      if (form.name.trim().length < 2) {
        setLocalError("Tên danh nhân tối thiểu 2 ký tự.");
        return;
      }
      const otherNames = (form.otherNames || [])
        .map((n) => String(n || "").trim())
        .filter(Boolean);
      const pendingAlias = newListItem.trim();
      if (pendingAlias) otherNames.push(pendingAlias);

      const biography = (form.biography || [])
        .map((p) => String(p || "").trim())
        .filter(Boolean);

      const toNullableInt = (val) => {
        if (val === "" || val === null || val === undefined) return null;
        const n = Number.parseInt(String(val), 10);
        return Number.isInteger(n) ? n : null;
      };

      await onSubmit({
        slug: cleanSlug,
        name: form.name.trim(),
        otherNames,
        birthDate: form.birthDate.trim() || null,
        birthYear: toNullableInt(form.birthYear),
        deathDate: form.deathDate.trim() || null,
        deathYear: toNullableInt(form.deathYear),
        birthMonth: toNullableInt(form.birthMonth),
        hometown: form.hometown.trim() || null,
        field: form.field.trim() || null,
        categoryId: form.categoryId.trim() || null,
        summary: form.summary.trim() || null,
        biography,
        quote: form.quote.trim() || null,
        coverImage: form.coverImage.trim() || null,
        sourceNote: form.sourceNote.trim() || null,
        status: form.status,
      });
      return;
    }

    if (form.title.trim().length < 2) {
      setLocalError("Tên ngày lễ / sự kiện tối thiểu 2 ký tự.");
      return;
    }
    const dayNum = Number.parseInt(String(form.day), 10);
    const monthNum = Number.parseInt(String(form.month), 10);
    if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
      setLocalError("Tháng phải nằm trong khoảng từ 1 đến 12.");
      return;
    }
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) {
      setLocalError("Ngày phải nằm trong khoảng từ 1 đến 31.");
      return;
    }

    await onSubmit({
      slug: cleanSlug,
      title: form.title.trim(),
      calendarType: form.calendarType,
      day: dayNum,
      month: monthNum,
      category: form.category,
      isPublicHoliday: Boolean(form.isPublicHoliday),
      description: form.description.trim() || null,
      ritualGuide: form.ritualGuide.trim() || null,
      status: form.status,
    });
  };

  const drawerNode = (
    <div
      className="admin-drawer"
      data-testid="admin-cms-drawer"
      data-admin-drawer="cms"
      data-cms-editor-mode="slide-over"
    >
      <div
        className="admin-drawer__backdrop"
        aria-hidden="true"
        onClick={!isSaving ? () => onClose?.() : undefined}
      />

      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="admin-drawer__panel"
      >
        <header className="admin-drawer__header">
          <div className="admin-drawer__title-group">
            <span className="admin-drawer__category">{headerMeta.category}</span>
            <h2 id={titleId} className="admin-drawer__title">
              {headerMeta.title}
            </h2>
          </div>

          <div className="admin-drawer__header-actions">
            <button
              type="button"
              className="btn admin-btn admin-btn--outline admin-btn--sm"
              data-cms-preview-toggle
              onClick={() => setShowPreview((prev) => !prev)}
              disabled={isSaving}
            >
              {showPreview ? "← Quay lại biểu mẫu" : "Xem trước nhanh"}
            </button>

            <button
              type="button"
              className="admin-drawer__close"
              onClick={!isSaving ? () => onClose?.() : undefined}
              disabled={isSaving}
              aria-label="Đóng trình biên tập CMS"
            >
              ×
            </button>
          </div>
        </header>

        <div id={bodyId} className="admin-drawer__body">
          <form
            id="admin-cms-editor-form"
            className="admin-cms-form"
            onSubmit={handleSubmitForm}
            noValidate
          >
        <FormAlert type="error" message={localError || errorMessage} />

        {showPreview ? (
          <CmsQuickPreview contentType={contentType} form={form} />
        ) : contentType === "prayers" ? (
          <div className="admin-cms-form__stack">
            <div className="admin-cms-form__grid-2">
              <div className="admin-field">
                <label htmlFor="cms-prayer-title" className="admin-field__label">
                  Tiêu đề bài văn khấn *
                </label>
                <input
                  id="cms-prayer-title"
                  type="text"
                  className="admin-input"
                  maxLength={250}
                  placeholder="Ví dụ: Văn Khấn Mùng 1 & Ngày Rằm"
                  value={form.title}
                  onChange={(e) => handlePrimaryTitleChange("title", e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-prayer-slug" className="admin-field__label">
                  Đường dẫn tĩnh (Slug) *
                </label>
                <input
                  id="cms-prayer-slug"
                  type="text"
                  className="admin-input"
                  maxLength={160}
                  placeholder="tu-dong-tao-tu-tieu-de"
                  value={form.slug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="admin-cms-form__grid-3">
              <div className="admin-field">
                <label htmlFor="cms-prayer-category" className="admin-field__label">
                  Chuyên mục *
                </label>
                <select
                  id="cms-prayer-category"
                  className="admin-select"
                  value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}
                >
                  {CMS_PRAYER_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="cms-prayer-status" className="admin-field__label">
                  Trạng thái hiển thị *
                </label>
                <select
                  id="cms-prayer-status"
                  className="admin-select"
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  <option value="PUBLISHED">Đã xuất bản (PUBLISHED)</option>
                  <option value="DRAFT">Bản nháp (DRAFT)</option>
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="cms-prayer-sort" className="admin-field__label">
                  Thứ tự ưu tiên
                </label>
                <input
                  id="cms-prayer-sort"
                  type="number"
                  className="admin-input"
                  value={form.sortOrder}
                  onChange={(e) => updateField("sortOrder", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="cms-prayer-occasion" className="admin-field__label">
                Dịp hành lễ
              </label>
              <input
                id="cms-prayer-occasion"
                type="text"
                className="admin-input"
                maxLength={250}
                placeholder="Ví dụ: Sáng Mùng 1 và ngày Rằm Âm lịch hàng tháng"
                value={form.occasion}
                onChange={(e) => updateField("occasion", e.target.value)}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="cms-prayer-summary" className="admin-field__label">
                Mô tả ngắn (hiển thị trên thẻ danh mục & SEO)
              </label>
              <textarea
                id="cms-prayer-summary"
                className="admin-textarea"
                rows={2}
                maxLength={1000}
                placeholder="Tóm tắt ngắn gọn công dụng và ý nghĩa của bài khấn..."
                value={form.summary}
                onChange={(e) => updateField("summary", e.target.value)}
              />
            </div>

            <div className="admin-field">
              <span className="admin-field__label">
                Danh sách lễ vật / checklist ({offeringsList.length} mục)
              </span>
              <div className="admin-cms-list-editor">
                <div className="admin-cms-list-editor__add">
                  <input
                    id="cms-offering-input"
                    type="text"
                    className="admin-input"
                    placeholder="Nhập 1 lễ vật (VD: Hoa cúc vàng, đĩa ngũ quả)..."
                    value={newListItem}
                    onChange={(e) => setNewListItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSimpleListItem("offerings");
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn admin-btn admin-btn--outline"
                    onClick={() => handleAddSimpleListItem("offerings")}
                  >
                    + Thêm lễ vật
                  </button>
                </div>

                {offeringsList.length > 0 ? (
                  <ul className="admin-cms-list-editor__items">
                    {offeringsList.map((off, idx) => (
                      <li key={`off-row-${idx}`} className="admin-cms-list-editor__row">
                        <input
                          type="text"
                          className="admin-input"
                          value={off}
                          onChange={(e) =>
                            handleUpdateSimpleListItem("offerings", idx, e.target.value)
                          }
                          aria-label={`Lễ vật số ${idx + 1}`}
                        />
                        <button
                          type="button"
                          className="btn admin-btn admin-btn--sm admin-btn--danger"
                          onClick={() => handleRemoveSimpleListItem("offerings", idx)}
                          aria-label={`Xóa lễ vật số ${idx + 1}`}
                        >
                          Xóa
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="admin-cms-list-editor__hint">
                    Chưa có lễ vật nào — nhập phía trên và bấm &ldquo;+ Thêm lễ vật&rdquo;.
                  </p>
                )}
              </div>
            </div>

            <div className="admin-field">
              <div className="admin-field__label-row">
                <label htmlFor="cms-prayer-content" className="admin-field__label">
                  Toàn văn bài khấn * (mỗi đoạn cách nhau bằng xuống dòng)
                </label>
                <span className="admin-field__counter">{form.content.length} ký tự</span>
              </div>
              <textarea
                id="cms-prayer-content"
                className="admin-textarea admin-textarea--tall"
                rows={8}
                placeholder="Nam mô A Di Đà Phật! (3 lần)&#10;Con lạy chín phương Trời, mười phương Chư Phật..."
                value={form.content}
                onChange={(e) => updateField("content", e.target.value)}
                required
              />
            </div>
          </div>
        ) : contentType === "figures" ? (
          <div className="admin-cms-form__stack">
            <div className="admin-cms-form__grid-2">
              <div className="admin-field">
                <label htmlFor="cms-figure-name" className="admin-field__label">
                  Tên danh nhân *
                </label>
                <input
                  id="cms-figure-name"
                  type="text"
                  className="admin-input"
                  maxLength={200}
                  placeholder="Ví dụ: Nguyễn Trãi (Ức Trai)"
                  value={form.name}
                  onChange={(e) => handlePrimaryTitleChange("name", e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-figure-slug" className="admin-field__label">
                  Đường dẫn tĩnh (Slug) *
                </label>
                <input
                  id="cms-figure-slug"
                  type="text"
                  className="admin-input"
                  maxLength={160}
                  placeholder="nguyen-trai"
                  value={form.slug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="admin-cms-form__grid-3">
              <div className="admin-field">
                <label htmlFor="cms-figure-status" className="admin-field__label">
                  Trạng thái *
                </label>
                <select
                  id="cms-figure-status"
                  className="admin-select"
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  <option value="PUBLISHED">Đã xuất bản (PUBLISHED)</option>
                  <option value="DRAFT">Bản nháp (DRAFT)</option>
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="cms-figure-birth-month" className="admin-field__label">
                  Tháng sinh (1–12)
                </label>
                <select
                  id="cms-figure-birth-month"
                  className="admin-select"
                  value={form.birthMonth}
                  onChange={(e) => updateField("birthMonth", e.target.value)}
                >
                  <option value="">Không rõ</option>
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                    <option key={m} value={m}>
                      Tháng {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="cms-figure-category" className="admin-field__label">
                  Nhóm lĩnh vực
                </label>
                <input
                  id="cms-figure-category"
                  type="text"
                  className="admin-input"
                  maxLength={80}
                  placeholder="VD: history, literature, military"
                  value={form.categoryId}
                  onChange={(e) => updateField("categoryId", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-cms-form__grid-4">
              <div className="admin-field">
                <label htmlFor="cms-figure-birth-date" className="admin-field__label">
                  Ngày sinh
                </label>
                <input
                  id="cms-figure-birth-date"
                  type="text"
                  className="admin-input"
                  placeholder="DD/MM"
                  value={form.birthDate}
                  onChange={(e) => updateField("birthDate", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="cms-figure-birth-year" className="admin-field__label">
                  Năm sinh
                </label>
                <input
                  id="cms-figure-birth-year"
                  type="number"
                  className="admin-input"
                  placeholder="1380"
                  value={form.birthYear}
                  onChange={(e) => updateField("birthYear", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="cms-figure-death-date" className="admin-field__label">
                  Ngày mất
                </label>
                <input
                  id="cms-figure-death-date"
                  type="text"
                  className="admin-input"
                  placeholder="DD/MM"
                  value={form.deathDate}
                  onChange={(e) => updateField("deathDate", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="cms-figure-death-year" className="admin-field__label">
                  Năm mất
                </label>
                <input
                  id="cms-figure-death-year"
                  type="number"
                  className="admin-input"
                  placeholder="1442"
                  value={form.deathYear}
                  onChange={(e) => updateField("deathYear", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-cms-form__grid-2">
              <div className="admin-field">
                <label htmlFor="cms-figure-field" className="admin-field__label">
                  Danh hiệu / Lĩnh vực
                </label>
                <input
                  id="cms-figure-field"
                  type="text"
                  className="admin-input"
                  maxLength={200}
                  placeholder="Anh hùng dân tộc, Danh nhân văn hóa"
                  value={form.field}
                  onChange={(e) => updateField("field", e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-figure-hometown" className="admin-field__label">
                  Quê quán
                </label>
                <input
                  id="cms-figure-hometown"
                  type="text"
                  className="admin-input"
                  maxLength={200}
                  placeholder="Hải Dương / Hà Nội..."
                  value={form.hometown}
                  onChange={(e) => updateField("hometown", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-field">
              <span className="admin-field__label">
                Tên gọi khác / Bút hiệu ({otherNamesList.length})
              </span>
              <div className="admin-cms-list-editor">
                <div className="admin-cms-list-editor__add">
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="Nhập tên hiệu khác (VD: Ức Trai)..."
                    value={newListItem}
                    onChange={(e) => setNewListItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSimpleListItem("otherNames");
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn admin-btn admin-btn--outline"
                    onClick={() => handleAddSimpleListItem("otherNames")}
                  >
                    + Thêm tên gọi
                  </button>
                </div>
                {otherNamesList.length > 0 ? (
                  <div className="admin-cms-tags">
                    {otherNamesList.map((alias, idx) => (
                      <span key={`alias-${idx}`} className="admin-cms-tag">
                        <span>{alias}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSimpleListItem("otherNames", idx)}
                          aria-label={`Bỏ tên gọi ${alias}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="cms-figure-summary" className="admin-field__label">
                Tóm tắt nổi bật
              </label>
              <textarea
                id="cms-figure-summary"
                className="admin-textarea"
                rows={3}
                value={form.summary}
                onChange={(e) => updateField("summary", e.target.value)}
              />
            </div>

            <div className="admin-field">
              <div className="admin-field__label-row">
                <span className="admin-field__label">
                  Các đoạn tiểu sử chi tiết ({biographyList.length} đoạn)
                </span>
                <button
                  type="button"
                  className="btn admin-btn admin-btn--sm admin-btn--outline"
                  onClick={handleAddBioParagraph}
                >
                  + Thêm đoạn tiểu sử
                </button>
              </div>
              <div className="admin-cms-bio-list">
                {biographyList.map((para, idx) => (
                  <div key={`bio-p-${idx}`} className="admin-cms-bio-row">
                    <div className="admin-cms-bio-row__head">
                      <span>Đoạn {idx + 1}</span>
                      {biographyList.length > 1 ? (
                        <button
                          type="button"
                          className="btn admin-btn admin-btn--sm admin-btn--danger"
                          onClick={() => handleRemoveSimpleListItem("biography", idx)}
                        >
                          Xóa đoạn
                        </button>
                      ) : null}
                    </div>
                    <textarea
                      className="admin-textarea"
                      rows={3}
                      placeholder="Nhập nội dung đoạn tiểu sử..."
                      value={para}
                      onChange={(e) => handleUpdateSimpleListItem("biography", idx, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="cms-figure-quote" className="admin-field__label">
                Danh ngôn tiêu biểu
              </label>
              <textarea
                id="cms-figure-quote"
                className="admin-textarea"
                rows={2}
                value={form.quote}
                onChange={(e) => updateField("quote", e.target.value)}
              />
            </div>

            <div className="admin-cms-form__grid-2">
              <div className="admin-field">
                <label htmlFor="cms-figure-cover" className="admin-field__label">
                  Ảnh bìa (đường dẫn hoặc URL https)
                </label>
                <input
                  id="cms-figure-cover"
                  type="text"
                  className="admin-input"
                  placeholder="figures/nguyen-trai.webp"
                  value={form.coverImage}
                  onChange={(e) => updateField("coverImage", e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-figure-source" className="admin-field__label">
                  Nguồn tư liệu đối chiếu
                </label>
                <input
                  id="cms-figure-source"
                  type="text"
                  className="admin-input"
                  placeholder="Đại Việt sử ký toàn thư • Wikipedia"
                  value={form.sourceNote}
                  onChange={(e) => updateField("sourceNote", e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="admin-cms-form__stack">
            <div className="admin-cms-form__grid-2">
              <div className="admin-field">
                <label htmlFor="cms-holiday-title" className="admin-field__label">
                  Tên ngày lễ / sự kiện *
                </label>
                <input
                  id="cms-holiday-title"
                  type="text"
                  className="admin-input"
                  maxLength={250}
                  placeholder="Ví dụ: Giỗ Tổ Hùng Vương"
                  value={form.title}
                  onChange={(e) => handlePrimaryTitleChange("title", e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-holiday-slug" className="admin-field__label">
                  Đường dẫn tĩnh (Slug) *
                </label>
                <input
                  id="cms-holiday-slug"
                  type="text"
                  className="admin-input"
                  maxLength={160}
                  placeholder="gio-to-hung-vuong"
                  value={form.slug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="admin-cms-form__grid-4">
              <div className="admin-field">
                <label htmlFor="cms-holiday-cal" className="admin-field__label">
                  Loại lịch *
                </label>
                <select
                  id="cms-holiday-cal"
                  className="admin-select"
                  value={form.calendarType}
                  onChange={(e) => updateField("calendarType", e.target.value)}
                >
                  {CMS_CALENDAR_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="cms-holiday-day" className="admin-field__label">
                  Ngày (1–31) *
                </label>
                <input
                  id="cms-holiday-day"
                  type="number"
                  min={1}
                  max={form.calendarType === "LUNAR" ? 30 : 31}
                  className="admin-input"
                  value={form.day}
                  onChange={(e) => updateField("day", e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-holiday-month" className="admin-field__label">
                  Tháng (1–12) *
                </label>
                <input
                  id="cms-holiday-month"
                  type="number"
                  min={1}
                  max={12}
                  className="admin-input"
                  value={form.month}
                  onChange={(e) => updateField("month", e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cms-holiday-status" className="admin-field__label">
                  Trạng thái *
                </label>
                <select
                  id="cms-holiday-status"
                  className="admin-select"
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  <option value="PUBLISHED">Đã xuất bản (PUBLISHED)</option>
                  <option value="DRAFT">Bản nháp (DRAFT)</option>
                </select>
              </div>
            </div>

            <div className="admin-cms-form__grid-2">
              <div className="admin-field">
                <label htmlFor="cms-holiday-category" className="admin-field__label">
                  Phân loại ngày lễ *
                </label>
                <select
                  id="cms-holiday-category"
                  className="admin-select"
                  value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}
                >
                  {CMS_HOLIDAY_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-toggle-row admin-cms-inline-toggle">
                <div className="admin-toggle-row__copy">
                  <strong>Nghỉ lễ hưởng lương toàn quốc</strong>
                  <span>Đánh dấu nổi bật trên lịch tháng &amp; trang Ngày lễ</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.isPublicHoliday}
                  aria-label="Đánh dấu ngày nghỉ lễ toàn quốc"
                  className={`admin-switch${form.isPublicHoliday ? " is-checked" : ""}`}
                  onClick={() => updateField("isPublicHoliday", !form.isPublicHoliday)}
                >
                  <span className="admin-switch__thumb" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="cms-holiday-desc" className="admin-field__label">
                Mô tả ý nghĩa ngày lễ
              </label>
              <textarea
                id="cms-holiday-desc"
                className="admin-textarea"
                rows={3}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="cms-holiday-ritual" className="admin-field__label">
                Hướng dẫn nghi lễ / phong tục thực hành
              </label>
              <textarea
                id="cms-holiday-ritual"
                className="admin-textarea"
                rows={4}
                placeholder="Gợi ý nghi lễ, tập tục truyền thống và lưu ý thực tế..."
                value={form.ritualGuide}
                onChange={(e) => updateField("ritualGuide", e.target.value)}
              />
            </div>
          </div>
        )}
          </form>
        </div>

        <footer className="admin-drawer__footer">
          <span className="admin-drawer__footer-hint">
            Tự động làm mới trang công khai sau khi lưu
          </span>

          <div className="admin-drawer__footer-actions">
            <button
              type="button"
              className="btn admin-btn admin-btn--outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Hủy
            </button>
            <button
              type="submit"
              form="admin-cms-editor-form"
              id="admin-cms-submit-btn"
              className="btn admin-btn admin-btn--primary"
              disabled={isSaving}
            >
              {isSaving ? "Đang lưu..." : "Lưu"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );

  if (disablePortal || typeof document === "undefined") {
    return drawerNode;
  }

  return createPortal(drawerNode, document.body);
}

export default AdminCmsFormModal;
