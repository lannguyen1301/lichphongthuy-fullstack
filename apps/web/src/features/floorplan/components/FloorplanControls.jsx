import { useId, useRef } from "react";
import { FormAlert } from "@/components/forms/index.js";
import { UPLOAD_LIMITS, resolveMediaUrl } from "@/config/env.js";
import { FLOOR_TEMPLATES } from "@/features/floorplan/components/FloorBlueprintSvg.jsx";
import { clampRotation } from "@/features/floorplan/hooks/useFloorplanManager.js";

const ROTATION_PRESETS = [0, 90, 180, 270];

function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "";
  if (num >= 1024 * 1024) {
    return `${(num / (1024 * 1024)).toFixed(1)}MB`;
  }
  return `${Math.max(1, Math.round(num / 1024))}KB`;
}

/**
 * FloorplanControls — Bộ điều khiển mặt bằng dùng chung cho Kỳ Môn Độn Giáp & Huyền Không Phi Tinh:
 * - Chọn 3 mẫu SVG chuẩn (Nhà phố, Căn hộ, Văn phòng) hoặc tải ảnh mặt bằng thật (JPEG/PNG/WebP ≤ 5MB).
 * - Quản lý danh sách ảnh mặt bằng đã lưu (tối đa 5 ảnh/user): chọn nhanh, xóa ảnh.
 * - Khách chưa đăng nhập: xem thử cục bộ qua ObjectURL, xóa ảnh xem thử.
 * - Xoay mặt bằng tự do 0°–360° (ô nhập số, thanh trượt, 4 mốc nhanh 0°/90°/180°/270°).
 * - Điều chỉnh độ rõ lưới Cửu Cung đè lên mặt bằng (tuỳ chọn).
 */
export function FloorplanControls({
  floorplan,
  overlayOpacity,
  onChangeOverlayOpacity,
  className = "",
}) {
  const reactId = useId();
  const fileInputRef = useRef(null);

  const isAuthenticated = Boolean(floorplan?.isAuthenticated);
  const items = Array.isArray(floorplan?.items) ? floorplan.items : [];
  const count = Number.isInteger(floorplan?.count) ? floorplan.count : items.length;
  const limit = Number.isInteger(floorplan?.limit)
    ? floorplan.limit
    : UPLOAD_LIMITS.floorplanMaxFiles;
  const isFull = Boolean(floorplan?.isFull);
  const isUploading = Boolean(floorplan?.isUploading);
  const isDeleting = Boolean(floorplan?.isDeleting);
  const isBusy = Boolean(floorplan?.isBusy);
  const template = floorplan?.template || "house";
  const selection = floorplan?.selection || { kind: "template" };
  const activeKind = floorplan?.activeKind || "template";
  const rotation = clampRotation(floorplan?.rotation ?? 0);
  const brokenUrls = floorplan?.brokenUrls;
  const notice = floorplan?.notice || { type: "info", message: "" };

  const rotInputId = `floorplan-rot-${reactId}`;
  const opacityInputId = `floorplan-opacity-${reactId}`;

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    if (!file) return;
    await floorplan?.uploadFile?.(file);
  };

  const hasHydratedOrphanRemote =
    selection.kind === "remote" &&
    Boolean(selection.url) &&
    !items.some((it) => it.url === selection.url);

  const maxMb = Math.round(UPLOAD_LIMITS.floorplanMaxBytes / (1024 * 1024));

  const rootCls = ["floorplan-ctrl", className].filter(Boolean).join(" ");

  return (
    <div className={rootCls}>
      {/* 1. CHỌN MẪU SVG HOẶC TẢI ẢNH MẶT BẰNG THẬT */}
      <div className="floorplan-ctrl__group">
        <div className="floorplan-ctrl__head">
          <span className="floorplan-ctrl__label">Mặt bằng tham chiếu (SVG / Ảnh thật)</span>
          {isAuthenticated ? (
            <span className={`floorplan-ctrl__quota${isFull ? " is-full" : ""}`}>
              Đã lưu {count}/{limit}
            </span>
          ) : (
            <span className="floorplan-ctrl__quota">Xem thử cục bộ</span>
          )}
        </div>

        <div
          className="floorplan-ctrl__templates"
          role="group"
          aria-label="Chọn mẫu mặt bằng SVG hoặc tải ảnh mặt bằng thật"
        >
          {FLOOR_TEMPLATES.map((tpl) => {
            const isActive = activeKind === "template" && template === tpl.key;
            return (
              <button
                key={tpl.key}
                type="button"
                aria-pressed={isActive}
                className={`km-chip${isActive ? " is-active" : ""}`}
                onClick={() => floorplan?.selectTemplate?.(tpl.key)}
              >
                {tpl.label}
              </button>
            );
          })}

          <input
            ref={fileInputRef}
            type="file"
            accept={UPLOAD_LIMITS.acceptAttr}
            className="floorplan-ctrl__input"
            aria-label="Chọn tệp ảnh mặt bằng nhà"
            onChange={handleFileChange}
            disabled={isBusy}
            hidden
          />

          <button
            type="button"
            className="km-chip floorplan-ctrl__upload-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
          >
            {isUploading
              ? "Đang tải ảnh..."
              : isAuthenticated
                ? `Tải ảnh mặt bằng (${count}/${limit})`
                : "Xem thử ảnh mặt bằng"}
          </button>
        </div>

        <p className="floorplan-ctrl__hint">
          Hỗ trợ JPEG, PNG, WebP tối đa {maxMb}MB (không nhận SVG/GIF).{" "}
          {isAuthenticated
            ? isFull
              ? "Đã đạt giới hạn 5 ảnh — hãy xóa bớt ảnh cũ nếu cần tải ảnh mới."
              : "Ảnh mặt bằng được lưu riêng theo tài khoản của bạn."
            : "Đăng nhập để lưu tối đa 5 ảnh mặt bằng lên máy chủ."}
        </p>
      </div>

      {/* 2. DANH SÁCH ẢNH ĐÃ TẢI LÊN (CHỌN / XÓA) HOẶC ẢNH XEM THỬ CỤC BỘ */}
      {isAuthenticated && items.length > 0 ? (
        <div
          className="floorplan-ctrl__saved"
          role="group"
          aria-label="Danh sách ảnh mặt bằng đã tải lên"
        >
          {items.map((item, idx) => {
            const isBroken = Boolean(brokenUrls?.has?.(item.url));
            const isSelected =
              selection.kind === "remote" && selection.url === item.url && !isBroken;
            const thumbSrc = isBroken ? "" : resolveMediaUrl(item.url);
            const sizeLabel = formatFileSize(item.size);

            return (
              <div
                key={item.fileName || item.url}
                className={[
                  "floorplan-ctrl__item",
                  isSelected ? "is-active" : "",
                  isBroken ? "is-broken" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <button
                  type="button"
                  className="floorplan-ctrl__item-pick"
                  aria-pressed={isSelected}
                  onClick={() => floorplan?.selectRemote?.(item.url)}
                  title={isBroken ? "Ảnh không tải được, bấm để thử lại" : `Chọn mặt bằng #${idx + 1}`}
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt=""
                      aria-hidden="true"
                      className="floorplan-ctrl__thumb"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="floorplan-ctrl__thumb-fallback" aria-hidden="true">
                      #{idx + 1}
                    </span>
                  )}
                  <span className="floorplan-ctrl__item-meta">
                    <strong>Mặt bằng #{idx + 1}</strong>
                    {sizeLabel ? <small>{sizeLabel}</small> : null}
                  </span>
                </button>

                <button
                  type="button"
                  className="floorplan-ctrl__item-del"
                  aria-label={`Xóa ảnh mặt bằng ${idx + 1}`}
                  title="Xóa ảnh mặt bằng này"
                  disabled={isBusy}
                  onClick={() => floorplan?.removeRemote?.(item)}
                >
                  {isDeleting ? "…" : "Xóa"}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {hasHydratedOrphanRemote ? (
        <div className="floorplan-ctrl__local-bar">
          <span className="floorplan-ctrl__local-name">
            {brokenUrls?.has?.(selection.url)
              ? "Ảnh đính kèm bản lưu không còn tồn tại (đang hiện mẫu SVG)"
              : "Đang dùng ảnh mặt bằng đính kèm từ bản lưu"}
          </span>
          <button
            type="button"
            className="floorplan-ctrl__clear-btn"
            onClick={() => floorplan?.selectTemplate?.(template)}
          >
            Về mẫu SVG
          </button>
        </div>
      ) : null}

      {selection.kind === "local" ? (
        <div className="floorplan-ctrl__local-bar">
          <span className="floorplan-ctrl__local-name">
            Xem thử: <strong>{selection.name || "Ảnh mặt bằng cục bộ"}</strong>
          </span>
          <button
            type="button"
            className="floorplan-ctrl__clear-btn"
            onClick={() => floorplan?.clearLocal?.()}
          >
            Xóa ảnh xem thử
          </button>
        </div>
      ) : null}

      {/* 3. XOAY MẶT BẰNG 0° – 360° */}
      <div className="floorplan-ctrl__rotation">
        <div className="floorplan-ctrl__rot-head">
          <label htmlFor={rotInputId} className="floorplan-ctrl__label">
            Xoay mặt bằng khớp hướng (0° – 360°)
          </label>
          <input
            id={rotInputId}
            type="number"
            min="0"
            max="360"
            step="1"
            value={rotation}
            aria-label="Góc xoay mặt bằng từ 0 đến 360 độ"
            onChange={(e) => floorplan?.setRotation?.(e.target.value)}
            className="floorplan-ctrl__deg-input"
          />
        </div>

        <input
          type="range"
          min="0"
          max="360"
          step="1"
          value={rotation}
          aria-label="Thanh trượt xoay mặt bằng từ 0 đến 360 độ"
          onChange={(e) => floorplan?.setRotation?.(e.target.value)}
          className="floorplan-ctrl__range"
        />

        <div className="floorplan-ctrl__rot-presets" role="group" aria-label="Góc xoay mặt bằng nhanh">
          {ROTATION_PRESETS.map((deg) => (
            <button
              key={deg}
              type="button"
              className={`km-chip floorplan-ctrl__rot-chip${Math.round(rotation) === deg ? " is-active" : ""}`}
              onClick={() => floorplan?.setRotation?.(deg)}
            >
              {deg}°
            </button>
          ))}
        </div>
      </div>

      {/* 4. ĐỘ RÕ LƯỚI CỬU CUNG (TUỲ CHỌN) */}
      {typeof overlayOpacity === "number" && typeof onChangeOverlayOpacity === "function" ? (
        <div className="floorplan-ctrl__opacity">
          <label htmlFor={opacityInputId} className="floorplan-ctrl__opacity-label">
            Độ rõ lưới Cửu Cung: <strong>{overlayOpacity}%</strong>
          </label>
          <input
            id={opacityInputId}
            type="range"
            min="45"
            max="96"
            value={overlayOpacity}
            aria-label="Điều chỉnh độ trong suốt lưới Cửu Cung"
            onChange={(e) => onChangeOverlayOpacity(Number(e.target.value))}
            className="floorplan-ctrl__range floorplan-ctrl__range--sm"
          />
        </div>
      ) : null}

      <FormAlert
        variant="profile"
        type={notice.type}
        message={notice.message}
        className="floorplan-ctrl__alert"
      />
    </div>
  );
}

export default FloorplanControls;
