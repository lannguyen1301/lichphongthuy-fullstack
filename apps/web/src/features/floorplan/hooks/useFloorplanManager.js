import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UPLOAD_LIMITS, resolveMediaUrl } from "@/config/env.js";
import {
  useDeleteFloorplanMutation,
  useGetFloorplansQuery,
  useUploadFloorplanMutation,
} from "@/store/api/uploadApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import { validateImageFile } from "@/utils/imageFile.js";

const EMPTY_ITEMS = Object.freeze([]);

export function clampRotation(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.min(360, Math.max(0, Math.round(num * 10) / 10));
}

/**
 * useFloorplanManager — logic dùng chung cho Kỳ Môn (La bàn & Mặt bằng) và Phi Tinh (Tinh bàn nhà ở):
 * - Chọn mẫu SVG hoặc ảnh mặt bằng thật; xoay 0°–360°; tải lên / xóa ảnh (tối đa 5 ảnh / user).
 * - Khách chưa đăng nhập vẫn xem thử cục bộ qua ObjectURL (không gửi lên máy chủ, không lưu).
 * - Ảnh lỗi tải (file không còn tồn tại) -> `handleImageError` tự rơi về mẫu SVG.
 * - `persistable`: các trường `floorplanUrl` / `floorplanRotation` có thể đính kèm khi lưu bản ghi.
 *
 * @param {{ isAuthenticated?: boolean, defaultTemplate?: "house"|"apartment"|"office" }} [options]
 */
export function useFloorplanManager({ isAuthenticated = false, defaultTemplate = "house" } = {}) {
  const { data: listData, isLoading: isLoadingList } = useGetFloorplansQuery(undefined, {
    skip: !isAuthenticated,
  });
  const [uploadFloorplanMutation, { isLoading: isUploading }] = useUploadFloorplanMutation();
  const [deleteFloorplanMutation, { isLoading: isDeleting }] = useDeleteFloorplanMutation();

  const [template, setTemplate] = useState(defaultTemplate);
  // { kind: "template" } | { kind: "remote", url } | { kind: "local", url, name }
  const [selection, setSelection] = useState({ kind: "template" });
  const [rotation, setRotationState] = useState(0);
  const [notice, setNotice] = useState({ type: "info", message: "" });
  const [brokenUrls, setBrokenUrls] = useState(() => new Set());
  const localUrlRef = useRef(null);

  const items = isAuthenticated ? listData?.items || EMPTY_ITEMS : EMPTY_ITEMS;
  const limit = listData?.limit ?? UPLOAD_LIMITS.floorplanMaxFiles;
  const count = isAuthenticated ? (listData?.count ?? items.length) : 0;
  const isFull = isAuthenticated && count >= limit;

  const revokeLocalUrl = useCallback(() => {
    if (localUrlRef.current && typeof URL !== "undefined" && URL.revokeObjectURL) {
      URL.revokeObjectURL(localUrlRef.current);
    }
    localUrlRef.current = null;
  }, []);

  // Dọn ObjectURL khi unmount để không rò rỉ bộ nhớ
  useEffect(() => revokeLocalUrl, [revokeLocalUrl]);

  // Đăng xuất -> bỏ lựa chọn ảnh server (ảnh xem thử cục bộ của khách vẫn giữ được)
  useEffect(() => {
    if (!isAuthenticated) {
      setSelection((prev) => (prev.kind === "remote" ? { kind: "template" } : prev));
    }
  }, [isAuthenticated]);

  const selectTemplate = useCallback((key) => {
    setTemplate(key);
    setSelection({ kind: "template" });
    setNotice({ type: "info", message: "" });
  }, []);

  const setRotation = useCallback((value) => {
    setRotationState(clampRotation(value));
  }, []);

  /** Chọn ảnh đã lưu trên máy chủ (hoặc nạp lại từ bản ghi saved_readings) */
  const selectRemote = useCallback((url, nextRotation) => {
    if (typeof url !== "string" || !url) return;
    setBrokenUrls((prev) => {
      if (!prev.has(url)) return prev;
      const next = new Set(prev);
      next.delete(url);
      return next;
    });
    setSelection({ kind: "remote", url });
    if (nextRotation !== undefined && nextRotation !== null) {
      setRotationState(clampRotation(nextRotation));
    }
    setNotice({ type: "info", message: "" });
  }, []);

  const selectLocal = useCallback(() => {
    if (!localUrlRef.current) return;
    setSelection((prev) => ({
      kind: "local",
      url: localUrlRef.current,
      name: prev.kind === "local" ? prev.name : "Ảnh xem thử",
    }));
  }, []);

  const clearLocal = useCallback(() => {
    revokeLocalUrl();
    setSelection((prev) => (prev.kind === "local" ? { kind: "template" } : prev));
  }, [revokeLocalUrl]);

  const handleImageError = useCallback(() => {
    setSelection((prev) => {
      if (prev.kind === "template") return prev;
      setBrokenUrls((old) => new Set(old).add(prev.url));
      return prev;
    });
    setNotice({
      type: "error",
      message: "Không tải được ảnh mặt bằng (có thể đã bị xóa). Đang hiển thị mẫu SVG thay thế.",
    });
  }, []);

  const uploadFile = useCallback(
    async (file) => {
      const invalid = validateImageFile(file, UPLOAD_LIMITS.floorplanMaxBytes);
      if (invalid) {
        setNotice({ type: "error", message: invalid });
        return false;
      }

      // Khách chưa đăng nhập: xem thử cục bộ, tuyệt đối không gửi lên máy chủ
      if (!isAuthenticated) {
        revokeLocalUrl();
        const objectUrl = URL.createObjectURL(file);
        localUrlRef.current = objectUrl;
        setSelection({ kind: "local", url: objectUrl, name: file.name || "Ảnh xem thử" });
        setNotice({
          type: "info",
          message: "Ảnh chỉ được xem thử trên thiết bị này. Đăng nhập để lưu ảnh mặt bằng (tối đa 5 ảnh).",
        });
        return true;
      }

      if (isFull) {
        setNotice({
          type: "error",
          message: `Bạn đã tải lên tối đa ${limit} ảnh mặt bằng. Hãy xóa bớt một ảnh cũ trước khi tải ảnh mới.`,
        });
        return false;
      }

      setNotice({ type: "info", message: "" });
      try {
        const res = await uploadFloorplanMutation(file).unwrap();
        if (res?.floorplan?.url) {
          setSelection({ kind: "remote", url: res.floorplan.url });
        }
        setNotice({ type: "success", message: res?.message || "Tải ảnh mặt bằng thành công" });
        return true;
      } catch (err) {
        setNotice({ type: "error", message: resolveErrorMessage(err) });
        return false;
      }
    },
    [isAuthenticated, isFull, limit, revokeLocalUrl, uploadFloorplanMutation]
  );

  const removeRemote = useCallback(
    async (item) => {
      if (!item?.fileName) return false;
      setNotice({ type: "info", message: "" });
      try {
        const res = await deleteFloorplanMutation(item.fileName).unwrap();
        setSelection((prev) =>
          prev.kind === "remote" && prev.url === item.url ? { kind: "template" } : prev
        );
        setNotice({ type: "success", message: res?.message || "Đã xóa ảnh mặt bằng" });
        return true;
      } catch (err) {
        setNotice({ type: "error", message: resolveErrorMessage(err) });
        return false;
      }
    },
    [deleteFloorplanMutation]
  );

  const dismissNotice = useCallback(() => setNotice({ type: "info", message: "" }), []);

  const activeSrc = useMemo(() => {
    if (selection.kind === "template") return "";
    if (brokenUrls.has(selection.url)) return "";
    return resolveMediaUrl(selection.url);
  }, [selection, brokenUrls]);

  const activeKind = activeSrc ? selection.kind : "template";

  const persistable = useMemo(() => {
    if (activeKind !== "remote" || !isAuthenticated) return {};
    return { floorplanUrl: selection.url, floorplanRotation: rotation };
  }, [activeKind, isAuthenticated, selection, rotation]);

  return {
    isAuthenticated,
    items,
    count,
    limit,
    isFull,
    isLoadingList,
    isUploading,
    isDeleting,
    isBusy: isUploading || isDeleting,
    template,
    selection,
    rotation,
    activeSrc,
    activeKind,
    brokenUrls,
    notice,
    persistable,
    selectTemplate,
    selectRemote,
    selectLocal,
    clearLocal,
    setRotation,
    uploadFile,
    removeRemote,
    handleImageError,
    dismissNotice,
  };
}

export default useFloorplanManager;
