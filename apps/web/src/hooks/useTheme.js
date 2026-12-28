"use client";

import { useCallback, useMemo } from "react";
import { VALID_THEMES } from "@/config/env.js";
import {
  COLOR_MODES_META,
  ELEMENTS_META,
  ThemeProvider,
  useThemeContext,
} from "@/hooks/useThemeContext.jsx";

const ELEMENT_ALIAS_MAP = {
  metal: "metal",
  kim: "metal",
  "mệnh kim": "metal",
  wood: "wood",
  moc: "wood",
  mộc: "wood",
  "mệnh mộc": "wood",
  water: "water",
  thuy: "water",
  thủy: "water",
  "mệnh thủy": "water",
  fire: "fire",
  hoa: "fire",
  hỏa: "fire",
  "mệnh hỏa": "fire",
  earth: "earth",
  tho: "earth",
  thổ: "earth",
  "mệnh thổ": "earth",
};

/**
 * Chuẩn hóa tên hoặc mã Ngũ Hành (tiếng Việt / tiếng Anh) về key theme hợp lệ.
 * @param {string | null | undefined} rawElement
 * @returns {"metal" | "wood" | "water" | "fire" | "earth" | null}
 */
export function normalizeElementThemeKey(rawElement) {
  if (!rawElement || typeof rawElement !== "string") return null;
  const cleaned = rawElement.trim().toLowerCase();
  const mapped = ELEMENT_ALIAS_MAP[cleaned] || cleaned;
  return VALID_THEMES.includes(mapped) ? mapped : null;
}

/**
 * Custom hook chuẩn cho toàn bộ Bento Components truy cập 5 Theme Ngũ Hành & Dark Mode.
 * Kế thừa trực tiếp ThemeContext từ Chặng 3.1, bổ sung isDark và syncElementTheme.
 */
export function useTheme() {
  const ctx = useThemeContext();
  const { setTheme, resolvedColorMode } = ctx;

  const syncElementTheme = useCallback(
    (elementInput) => {
      const normalized = normalizeElementThemeKey(elementInput);
      if (!normalized) return false;
      setTheme(normalized);
      return true;
    },
    [setTheme]
  );

  const isDark = resolvedColorMode === "dark";

  return useMemo(
    () => ({
      ...ctx,
      isDark,
      syncElementTheme,
    }),
    [ctx, isDark, syncElementTheme]
  );
}

export { COLOR_MODES_META, ELEMENTS_META, ThemeProvider, useThemeContext };
export default useTheme;
