"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { appConfig, VALID_COLOR_MODES, VALID_THEMES } from "@/config/env.js";

const THEME_STORAGE_KEY = "lpt_theme";
const MODE_STORAGE_KEY = "lpt_color_mode";

export const ELEMENTS_META = [
  {
    key: "metal",
    label: "Mệnh Kim",
    shortLabel: "Kim",
    desc: "Sắc vàng kim & xám bạc tinh khiết",
    icon: "/assets/icons/metal.svg",
  },
  {
    key: "wood",
    label: "Mệnh Mộc",
    shortLabel: "Mộc",
    desc: "Sắc xanh ngọc lục bảo sinh trưởng",
    icon: "/assets/icons/wood.svg",
  },
  {
    key: "water",
    label: "Mệnh Thủy",
    shortLabel: "Thủy",
    desc: "Sắc lam trầm sâu lắng & linh hoạt",
    icon: "/assets/icons/water.svg",
  },
  {
    key: "fire",
    label: "Mệnh Hỏa",
    shortLabel: "Hỏa",
    desc: "Sắc chu sa ấm áp & quyết đoán",
    icon: "/assets/icons/fire.svg",
  },
  {
    key: "earth",
    label: "Mệnh Thổ",
    shortLabel: "Thổ",
    desc: "Sắc hổ phách trầm ổn (Mặc định)",
    icon: "/assets/icons/earth.svg",
  },
];

export const COLOR_MODES_META = [
  { key: "system", label: "Tự động", shortLabel: "Auto" },
  { key: "light", label: "Sáng", shortLabel: "Sáng" },
  { key: "dark", label: "Tối", shortLabel: "Tối" },
];

const ThemeContext = createContext(null);

function readClientTheme() {
  if (typeof window === "undefined") return appConfig.defaultTheme;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && VALID_THEMES.includes(saved)) return saved;
  } catch (_err) {
    // Bỏ qua lỗi truy cập storage ở chế độ ẩn danh nghiêm ngặt
  }
  const domAttr = document.documentElement.getAttribute("data-theme");
  return VALID_THEMES.includes(domAttr) ? domAttr : appConfig.defaultTheme;
}

function readClientColorMode() {
  if (typeof window === "undefined") return appConfig.defaultColorMode;
  try {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (saved && VALID_COLOR_MODES.includes(saved)) return saved;
  } catch (_err) {
    // Bỏ qua lỗi storage
  }
  const domAttr = document.documentElement.getAttribute("data-color-mode");
  return VALID_COLOR_MODES.includes(domAttr) ? domAttr : appConfig.defaultColorMode;
}

function detectSystemPrefersDark() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeProvider({ children }) {
  // Bắt buộc khởi tạo đồng nhất giữa SSR và frame hydrate đầu tiên trên trình duyệt để triệt tiêu React error #418.
  // Màu CSS thực tế trên <html> đã được themeInitScript gắn đồng bộ từ <head> nên 0ms FOUC.
  const [theme, setThemeState] = useState(appConfig.defaultTheme);
  const [colorMode, setColorModeState] = useState(appConfig.defaultColorMode);
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [isThemeHydrated, setIsThemeHydrated] = useState(false);

  useEffect(() => {
    setThemeState(readClientTheme());
    setColorModeState(readClientColorMode());
    setSystemPrefersDark(detectSystemPrefersDark());
    setIsThemeHydrated(true);

    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event) => setSystemPrefersDark(event.matches);
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!isThemeHydrated) return;
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_err) {
      // Ignore quota/privacy errors
    }
  }, [theme, isThemeHydrated]);

  useEffect(() => {
    if (!isThemeHydrated) return;
    document.documentElement.setAttribute("data-color-mode", colorMode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, colorMode);
    } catch (_err) {
      // Ignore quota/privacy errors
    }
  }, [colorMode, isThemeHydrated]);

  const setTheme = useCallback((nextTheme) => {
    if (VALID_THEMES.includes(nextTheme)) {
      setThemeState(nextTheme);
    }
  }, []);

  const setColorMode = useCallback((nextMode) => {
    if (VALID_COLOR_MODES.includes(nextMode)) {
      setColorModeState(nextMode);
    }
  }, []);

  const cycleColorMode = useCallback(() => {
    setColorModeState((prev) => {
      const idx = VALID_COLOR_MODES.indexOf(prev);
      return VALID_COLOR_MODES[(idx + 1) % VALID_COLOR_MODES.length];
    });
  }, []);

  const resolvedColorMode = useMemo(() => {
    if (colorMode === "dark") return "dark";
    if (colorMode === "light") return "light";
    return systemPrefersDark ? "dark" : "light";
  }, [colorMode, systemPrefersDark]);

  const activeElementMeta = useMemo(
    () => ELEMENTS_META.find((item) => item.key === theme) || ELEMENTS_META[4],
    [theme]
  );

  const activeModeMeta = useMemo(
    () => COLOR_MODES_META.find((item) => item.key === colorMode) || COLOR_MODES_META[0],
    [colorMode]
  );

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      colorMode,
      setColorMode,
      cycleColorMode,
      resolvedColorMode,
      activeElementMeta,
      activeModeMeta,
      elements: ELEMENTS_META,
      colorModes: COLOR_MODES_META,
    }),
    [
      theme,
      setTheme,
      colorMode,
      setColorMode,
      cycleColorMode,
      resolvedColorMode,
      activeElementMeta,
      activeModeMeta,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeContext() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeContext phải được gọi bên trong <ThemeProvider>");
  }
  return ctx;
}
