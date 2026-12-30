"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_ASPECT_RATIO,
  DEFAULT_TILE_GRID,
  DEFAULT_WATERMARK_TEXT,
  buildTileStitchPlan,
  normalizeAspectRatio,
  normalizeTileGrid,
} from "./protectedArtworkUtils.js";

const DEFAULT_FALLBACK_SRC = "/images/history/fallback-thuy-mac.svg";
const MAX_CANVAS_DIMENSION = 1440;

function drawCanvasWatermark(ctx, width, height, watermarkText) {
  const label = String(watermarkText || "").trim();
  if (!label || width < 48 || height < 48) return;

  const baseFontPx = Math.max(11, Math.min(24, Math.round(Math.min(width, height) * 0.036)));
  const fontStack =
    '"Inter", "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // 1. Lớp watermark chìm chéo giữa tranh (chống cắt mép ảnh)
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((-22 * Math.PI) / 180);
  ctx.font = `600 ${Math.round(baseFontPx * 1.25)}px ${fontStack}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
  ctx.strokeStyle = "rgba(18, 16, 14, 0.12)";
  ctx.lineWidth = 1;
  ctx.strokeText(label, 0, 0);
  ctx.fillText(label, 0, 0);
  ctx.restore();

  // 2. Chữ ký góc dưới bên phải tinh tế
  const padX = Math.max(10, Math.round(width * 0.025));
  const padY = Math.max(8, Math.round(height * 0.022));
  ctx.save();
  ctx.font = `500 ${baseFontPx}px ${fontStack}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 4;
  ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
  ctx.fillText(label, width - padX, height - padY);
  ctx.restore();
}

/**
 * `<ProtectedArtwork />` — Bảo vệ tài sản đồ họa độc quyền Lịch Phong Thủy:
 * - `mode="shield"` (mặc định): giữ thẻ `<img>` chuẩn SEO, khóa kéo thả + chuột phải, phủ lớp kính bảo vệ + watermark chìm.
 * - `mode="canvas"`: xé lưới mảnh (`tiles`, mặc định `4×4`) vẽ xáo trộn trực tiếp lên `<canvas>` kèm watermark mờ,
 *   tự động fallback mượt về `mode="shield"` nếu CORS/canvas gặp lỗi; luôn khóa cứng `aspectRatio` (`CLS = 0`).
 */
export default function ProtectedArtwork({
  src,
  fallbackSrc = DEFAULT_FALLBACK_SRC,
  alt = "",
  mode = "shield",
  tiles = DEFAULT_TILE_GRID,
  aspectRatio = DEFAULT_ASPECT_RATIO,
  watermarkText = DEFAULT_WATERMARK_TEXT,
  objectFit = "cover",
  width,
  height,
  priority = false,
  loading = "lazy",
  crossOrigin,
  caption = "",
  className = "",
  imgClassName = "",
}) {
  const safeFallback = String(fallbackSrc || DEFAULT_FALLBACK_SRC).trim() || DEFAULT_FALLBACK_SRC;
  const resolvedInitialSrc = String(src || "").trim() || safeFallback;

  const [activeSrc, setActiveSrc] = useState(resolvedInitialSrc);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const [isCanvasReady, setIsCanvasReady] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    const nextSrc = String(src || "").trim() || safeFallback;
    setActiveSrc(nextSrc);
    setCanvasFailed(false);
    setIsCanvasReady(false);
  }, [src, safeFallback, mode]);

  const requestedMode = mode === "canvas" ? "canvas" : "shield";
  const effectiveMode = requestedMode === "canvas" && !canvasFailed ? "canvas" : "shield";
  const safeAspectRatio = useMemo(() => normalizeAspectRatio(aspectRatio), [aspectRatio]);
  const tileGrid = useMemo(() => normalizeTileGrid(tiles), [tiles]);
  const trimmedWatermark =
    watermarkText === null || watermarkText === false
      ? ""
      : String(watermarkText ?? DEFAULT_WATERMARK_TEXT).trim();
  const fitModifier = objectFit === "contain" ? "contain" : "cover";

  const handlePreventExtraction = useCallback((event) => {
    event.preventDefault();
  }, []);

  const handleShieldImageError = useCallback(() => {
    setActiveSrc((prev) => (prev !== safeFallback ? safeFallback : prev));
  }, [safeFallback]);

  useEffect(() => {
    if (effectiveMode !== "canvas") {
      return undefined;
    }

    if (typeof window === "undefined" || typeof window.Image === "undefined") {
      return undefined;
    }

    let cancelled = false;
    setIsCanvasReady(false);

    const probeImg = new window.Image();
    probeImg.decoding = "async";

    if (crossOrigin) {
      probeImg.crossOrigin = crossOrigin;
    } else if (/^https?:\/\//i.test(activeSrc)) {
      probeImg.crossOrigin = "anonymous";
    }

    probeImg.onload = () => {
      if (cancelled) return;
      const canvasEl = canvasRef.current;
      if (!canvasEl) return;

      try {
        const natW = probeImg.naturalWidth || probeImg.width;
        const natH = probeImg.naturalHeight || probeImg.height;
        if (!natW || !natH) {
          setCanvasFailed(true);
          return;
        }

        const scale = Math.min(1, MAX_CANVAS_DIMENSION / Math.max(natW, natH));
        const targetW = Math.max(1, Math.round(natW * scale));
        const targetH = Math.max(1, Math.round(natH * scale));

        canvasEl.width = targetW;
        canvasEl.height = targetH;

        const ctx = canvasEl.getContext("2d");
        if (!ctx) {
          setCanvasFailed(true);
          return;
        }

        ctx.clearRect(0, 0, targetW, targetH);

        const stitchPlan = buildTileStitchPlan({
          naturalWidth: natW,
          naturalHeight: natH,
          canvasWidth: targetW,
          canvasHeight: targetH,
          tiles: tileGrid,
          seed: activeSrc,
        });

        if (stitchPlan.length === 0) {
          setCanvasFailed(true);
          return;
        }

        for (const tile of stitchPlan) {
          ctx.drawImage(
            probeImg,
            tile.sx,
            tile.sy,
            tile.sw,
            tile.sh,
            tile.dx,
            tile.dy,
            tile.dw,
            tile.dh
          );
        }

        drawCanvasWatermark(ctx, targetW, targetH, trimmedWatermark);
        setIsCanvasReady(true);
      } catch (_err) {
        // Nếu trình duyệt chặn CORS/canvas SecurityError -> rơi mượt về chế độ shield có <img>
        if (!cancelled) {
          setCanvasFailed(true);
        }
      }
    };

    probeImg.onerror = () => {
      if (cancelled) return;
      setCanvasFailed(true);
    };

    probeImg.src = activeSrc;

    return () => {
      cancelled = true;
      probeImg.onload = null;
      probeImg.onerror = null;
    };
  }, [activeSrc, crossOrigin, effectiveMode, tileGrid, trimmedWatermark]);

  const rootClasses = [
    "protected-artwork",
    `protected-artwork--${effectiveMode}`,
    `protected-artwork--${fitModifier}`,
    effectiveMode === "canvas" && !isCanvasReady
      ? "protected-artwork--loading"
      : "protected-artwork--ready",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <figure
      className={rootClasses}
      data-artwork-mode={effectiveMode}
      data-artwork-tiles={
        effectiveMode === "canvas" ? `${tileGrid.cols}x${tileGrid.rows}` : undefined
      }
      onContextMenu={handlePreventExtraction}
      onDragStart={handlePreventExtraction}
    >
      <div
        className="protected-artwork__stage"
        style={{
          "--pa-aspect-ratio": safeAspectRatio,
          aspectRatio: safeAspectRatio,
        }}
        draggable={false}
        onContextMenu={handlePreventExtraction}
        onDragStart={handlePreventExtraction}
      >
        {effectiveMode === "canvas" ? (
          <canvas
            ref={canvasRef}
            className={`protected-artwork__canvas${imgClassName ? ` ${imgClassName}` : ""}`}
            role="img"
            aria-label={alt || "Đồ họa độc quyền Lịch Phong Thủy"}
            draggable={false}
            onContextMenu={handlePreventExtraction}
            onDragStart={handlePreventExtraction}
          />
        ) : (
          <img
            className={`protected-artwork__img${imgClassName ? ` ${imgClassName}` : ""}`}
            src={activeSrc}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? "eager" : loading}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            draggable={false}
            onContextMenu={handlePreventExtraction}
            onDragStart={handlePreventExtraction}
            onError={handleShieldImageError}
          />
        )}

        <span
          className="protected-artwork__shield"
          aria-hidden="true"
          draggable={false}
          onContextMenu={handlePreventExtraction}
          onDragStart={handlePreventExtraction}
        />

        {effectiveMode === "shield" && trimmedWatermark ? (
          <span className="protected-artwork__watermark" aria-hidden="true">
            {trimmedWatermark}
          </span>
        ) : null}
      </div>

      {caption ? (
        <figcaption className="protected-artwork__caption">{caption}</figcaption>
      ) : null}
    </figure>
  );
}

export {
  ProtectedArtwork,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_TILE_GRID,
  DEFAULT_WATERMARK_TEXT,
  buildTileStitchPlan,
  normalizeAspectRatio,
  normalizeTileGrid,
};
