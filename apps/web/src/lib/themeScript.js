import { appConfig } from "@/config/env.js";

export const THEME_STORAGE_KEY = "lpt_theme";
export const COLOR_MODE_STORAGE_KEY = "lpt_color_mode";

/**
 * Sinh chuỗi script inline tự thực thi đồng bộ ngay trong `<head>` khi SSR.
 * Đọc `lpt_theme` (5 mệnh Ngũ Hành) và `lpt_color_mode` (system | light | dark) từ localStorage
 * rồi gắn thẳng lên `<html>` trước frame vẽ đầu tiên để triệt tiêu hoàn toàn hiện tượng nháy màu (FOUC).
 */
export function buildThemeInitScript({
  defaultTheme = appConfig.defaultTheme || "earth",
  defaultColorMode = appConfig.defaultColorMode || "system",
} = {}) {
  const safeDefaultTheme = JSON.stringify(defaultTheme);
  const safeDefaultMode = JSON.stringify(defaultColorMode);

  return `(function(){try{var t={earth:1,metal:1,wood:1,water:1,fire:1};var m={system:1,light:1,dark:1};var st=localStorage.getItem("lpt_theme");if(!st||!t[st]){var raw=localStorage.getItem("lpt_auth_sync_v2");if(raw){var p=JSON.parse(raw);var ue=p&&p.user&&p.user.themeElement?String(p.user.themeElement).toLowerCase():"";if(t[ue])st=ue;}}var sm=localStorage.getItem("lpt_color_mode");var r=document.documentElement;r.setAttribute("data-theme",t[st]?st:${safeDefaultTheme});r.setAttribute("data-color-mode",m[sm]?sm:${safeDefaultMode});}catch(_e){}})();`;
}

export default buildThemeInitScript;
