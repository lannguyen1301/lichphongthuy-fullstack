import { FloorBlueprintSvg } from "@/features/floorplan/components/FloorBlueprintSvg.jsx";
import { clampRotation } from "@/features/floorplan/hooks/useFloorplanManager.js";

/**
 * FloorplanCanvas — Lớp nền mặt bằng bên dưới lưới Cửu Cung 3x3:
 * - Hiển thị ảnh mặt bằng thật (từ máy chủ hoặc ObjectURL xem thử cục bộ) khi `activeSrc` hợp lệ.
 * - Hỗ trợ xoay tự do 0°–360° theo `rotation`.
 * - Tự động fallback sang `<FloorBlueprintSvg />` qua `onError` nếu ảnh không tải được hoặc đã bị xóa.
 */
export function FloorplanCanvas({
  floorplan,
  bgClassName = "km-floor-bg",
  imgClassName = "km-floor-img",
  alt = "Mặt bằng tham chiếu áp lưới Cửu Cung",
}) {
  const activeSrc = floorplan?.activeSrc || "";
  const activeKind = floorplan?.activeKind || "template";
  const template = floorplan?.template || "house";
  const rotation = clampRotation(floorplan?.rotation ?? 0);
  const onImageError = floorplan?.handleImageError;

  const rotateStyle = rotation !== 0 ? { transform: `rotate(${rotation}deg)` } : undefined;

  return (
    <div
      className={bgClassName}
      style={rotateStyle}
      data-floorplan-kind={activeKind}
      data-floorplan-rotation={rotation}
    >
      {activeSrc ? (
        <img
          key={activeSrc}
          src={activeSrc}
          alt={alt}
          className={imgClassName}
          decoding="async"
          draggable="false"
          onError={() => onImageError?.()}
        />
      ) : (
        <FloorBlueprintSvg template={template} />
      )}
    </div>
  );
}

export default FloorplanCanvas;
