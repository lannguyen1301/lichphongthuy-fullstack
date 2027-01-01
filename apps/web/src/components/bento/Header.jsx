"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AppLink as Link,
  useAppNavigate as useNavigate,
  useAppPathname,
} from "@/lib/navigation.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { isAdminUser } from "@/utils/adminRole.js";
import { useDebounce } from "@/hooks/useDebounce.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";
import UserAvatar from "@/components/common/UserAvatar.jsx";
import { ConverterModal } from "./ConverterModal.jsx";
import {
  LunarEngine,
  getDayLunarSnapshot,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

const LANG_STORAGE_KEY = "lpt_lang";
const WX_CITY_KEY = "feng_shui_weather_city";
const WX_CACHE_KEY = "feng_shui_weather_cache_v1";
const WX_TOAST_SESSION_KEY = "feng_shui_weather_toast_seen";
const WX_CACHE_TTL_MS = 20 * 60 * 1000;

const HEADER_LANG_OPTIONS = [
  { code: "vi", label: "VN", title: "Hiển thị Tiếng Việt" },
  { code: "en", label: "EN", title: "Switch to English" },
  { code: "ja", label: "JP", title: "日本語に切り替え" },
];

const WEATHER_REGIONS = {
  vn: [
    { id: "hcm", shortName: "TP. HCM", name: "TP. Hồ Chí Minh", lat: 10.8231, lon: 106.6297, region: "vn" },
    { id: "hn", shortName: "Hà Nội", name: "Hà Nội", lat: 21.0285, lon: 105.8542, region: "vn" },
    { id: "dn", shortName: "Đà Nẵng", name: "Đà Nẵng", lat: 16.0544, lon: 108.2022, region: "vn" },
    { id: "ct", shortName: "Cần Thơ", name: "Cần Thơ", lat: 10.0452, lon: 105.7469, region: "vn" },
    { id: "hp", shortName: "Hải Phòng", name: "Hải Phòng", lat: 20.8449, lon: 106.6881, region: "vn" },
    { id: "dl", shortName: "Đà Lạt", name: "Đà Lạt", lat: 11.9404, lon: 108.4583, region: "vn" },
  ],
  intl: [
    { id: "tokyo", shortName: "Tokyo", name: "Tokyo, Nhật Bản", lat: 35.6762, lon: 139.6503, region: "intl" },
    { id: "seoul", shortName: "Seoul", name: "Seoul, Hàn Quốc", lat: 37.5665, lon: 126.978, region: "intl" },
    { id: "sg", shortName: "Singapore", name: "Singapore", lat: 1.3521, lon: 103.8198, region: "intl" },
    { id: "sydney", shortName: "Sydney", name: "Sydney, Úc", lat: -33.8688, lon: 151.2093, region: "intl" },
    { id: "london", shortName: "London", name: "London, Anh", lat: 51.5072, lon: -0.1276, region: "intl" },
    { id: "nyc", shortName: "New York", name: "New York, Mỹ", lat: 40.7128, lon: -74.006, region: "intl" },
  ],
};

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

function normalizeText(input) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase();
}

function readLiveVietnamClockParts(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);

    const pick = (type) => Number(parts.find((item) => item.type === type)?.value);
    const year = pick("year");
    const month = pick("month");
    const day = pick("day");
    const hour = pick("hour") % 24;
    const minute = pick("minute") % 60;
    const second = pick("second") % 60;

    if (year && month && day) {
      return {
        year,
        month,
        day,
        hour,
        minute,
        second,
        isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
        dateText: `${pad2(day)}/${pad2(month)}/${year}`,
        timeText: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
      };
    }
  } catch (_err) {
    // Fallback múi giờ cục bộ nếu thiếu ICU
  }

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const second = now.getSeconds();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    dateText: `${pad2(day)}/${pad2(month)}/${year}`,
    timeText: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 5500) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function formatUniquePlaceLabel(candidates = []) {
  const picked = [];
  for (const raw of candidates) {
    const clean = String(raw || "")
      .replace(/^(Tỉnh|Thành phố|TP\.)\s+/i, (m) => (/^TP\./i.test(m) ? "TP. " : ""))
      .trim();
    if (!clean) continue;
    const norm = normalizeText(clean);
    const isDup = picked.some((existing) => {
      const exNorm = normalizeText(existing);
      return exNorm === norm || exNorm.includes(norm) || norm.includes(exNorm);
    });
    if (!isDup) picked.push(clean);
    if (picked.length >= 2) break;
  }
  return picked.join(", ");
}

async function reverseGeocodeCoords(lat, lon) {
  try {
    const bdcUrl =
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}&localityLanguage=vi`;
    const data = await fetchJsonWithTimeout(bdcUrl, 5000);
    const cc = String(data.countryCode || "").toUpperCase();
    const isVn = cc === "VN";
    const label = isVn
      ? formatUniquePlaceLabel([data.locality, data.city, data.principalSubdivision])
      : formatUniquePlaceLabel([data.city || data.locality, data.principalSubdivision, data.countryName]);
    if (label) {
      return { name: label, region: isVn ? "vn" : "intl" };
    }
  } catch (_err) {
    // Chuyển sang tầng dự phòng Nominatim
  }

  try {
    const nomUrl =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}` +
      `&lon=${encodeURIComponent(lon)}&accept-language=vi&zoom=13`;
    const data = await fetchJsonWithTimeout(nomUrl, 5500);
    const addr = data.address || {};
    const cc = String(addr.country_code || "").toUpperCase();
    const isVn = cc === "VN";
    const localPart =
      addr.suburb ||
      addr.quarter ||
      addr.city_district ||
      addr.town ||
      addr.village ||
      addr.county ||
      "";
    const regionPart = addr.city || addr.state || addr.province || "";
    const label = isVn
      ? formatUniquePlaceLabel([localPart, regionPart])
      : formatUniquePlaceLabel([addr.city || localPart, addr.country || regionPart]);
    if (label) {
      return { name: label, region: isVn ? "vn" : "intl" };
    }
  } catch (_err) {
    // Dùng fallback tọa độ bên dưới
  }

  const latDir = lat >= 0 ? "N" : "S";
  const lonDir = lon >= 0 ? "E" : "W";
  return {
    name: `Vị trí hiện tại (${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir})`,
    region: "vn",
  };
}

function mapWmoWeather(code, isDay = 1) {
  const c = Number(code);
  if (c === 0 || c === 1) {
    return isDay
      ? {
          label: c === 0 ? "Trời nắng quang" : "Nắng nhẹ",
          icon: "wx-clear-day.svg",
          fallback: "term-summer-sun.svg",
          kind: "clear-day",
        }
      : {
          label: "Đêm quang mây",
          icon: "wx-clear-night.svg",
          fallback: "term-autumn-day-night.svg",
          kind: "clear-night",
        };
  }
  if (c === 2) {
    return {
      label: "Ít mây, dịu mát",
      icon: "wx-partly-cloudy.svg",
      fallback: "term-spring-clear.svg",
      kind: "cloudy",
    };
  }
  if (c === 3) {
    return {
      label: "Nhiều mây, âm u",
      icon: "wx-cloudy.svg",
      fallback: "term-autumn-cool.svg",
      kind: "cloudy",
    };
  }
  if (c === 45 || c === 48) {
    return {
      label: "Có sương mù",
      icon: "wx-fog.svg",
      fallback: "term-dew.svg",
      kind: "fog",
    };
  }
  if ((c >= 51 && c <= 57) || c === 61 || c === 80) {
    return {
      label: "Mưa nhỏ / mưa rào nhẹ",
      icon: "wx-drizzle.svg",
      fallback: "term-rain.svg",
      kind: "rain",
    };
  }
  if (c === 63 || c === 65 || c === 66 || c === 67 || c === 81 || c === 82) {
    return {
      label: "Mưa vừa đến mưa to",
      icon: "wx-rain.svg",
      fallback: "term-grain-rain.svg",
      kind: "heavy-rain",
    };
  }
  if (c >= 95) {
    return {
      label: "Mưa dông, có sấm sét",
      icon: "wx-storm.svg",
      fallback: "term-thunder.svg",
      kind: "storm",
    };
  }
  return {
    label: "Thời tiết ổn định",
    icon: "wx-partly-cloudy.svg",
    fallback: "term-spring-clear.svg",
    kind: "cloudy",
  };
}

function evaluateWeatherAlert(data) {
  if (!data) {
    return {
      severity: "ok",
      pill: "Đang tải",
      toast: "",
      advice: "Đang lấy dữ liệu khí tượng và chất lượng không khí...",
    };
  }

  const wmo = mapWmoWeather(data.weatherCode, data.isDay);
  const hasUv = data.uvIndex != null && Number.isFinite(Number(data.uvIndex));
  const hasAqi = data.usAqi != null && Number.isFinite(Number(data.usAqi));
  const uv = hasUv ? Number(data.uvIndex) : 0;
  const aqi = hasAqi ? Number(data.usAqi) : 0;
  const rainProb = Number(data.rainProb || 0);
  const feels = Number(data.apparentTemp ?? data.temp ?? 0);
  const pm25Text = data.pm25 != null ? `, PM2.5 ${data.pm25} µg/m³` : "";

  if (wmo.kind === "storm") {
    return {
      severity: "danger",
      pill: "Cảnh báo dông sét",
      toast: `Có mưa dông tại ${data.cityName} — Hạn chế di chuyển ngoài trời`,
      advice:
        "Khu vực đang có mưa dông hoặc sấm sét. Nên tránh trú nơi an toàn, hạn chế di chuyển và rút thiết bị điện nếu cần.",
    };
  }
  if (hasAqi && aqi >= 150) {
    return {
      severity: "danger",
      pill: `AQI xấu (${Math.round(aqi)})`,
      toast: `Không khí xấu (AQI ${Math.round(aqi)}) — Nên đeo khẩu trang lọc bụi`,
      advice: `Chất lượng không khí ở mức xấu (AQI ${Math.round(aqi)}${pm25Text}). Nên đeo khẩu trang lọc bụi mịn và hạn chế vận động mạnh ngoài trời.`,
    };
  }
  if (hasUv && uv >= 11) {
    return {
      severity: "danger",
      pill: `UV cực cao (${uv.toFixed(1)})`,
      toast: `Tia UV cực cao (${uv.toFixed(1)}) — Cần che chắn kỹ khi ra ngoài`,
      advice: `Chỉ số tia UV đạt mức cực cao (${uv.toFixed(1)}). Tránh phơi nắng trực tiếp giai đoạn giữa trưa, dùng kem chống nắng, kính râm và áo dài tay.`,
    };
  }
  if (hasUv && uv >= 8) {
    return {
      severity: "warn",
      pill: `UV cao (${uv.toFixed(1)})`,
      toast: `Tia UV cao (${uv.toFixed(1)}) — Nhớ mang kính râm & áo chống nắng`,
      advice: `Tia UV hiện ở mức cao (${uv.toFixed(1)}). Nên che chắn kỹ, mang kính râm và uống đủ nước khi di chuyển ngoài trời.`,
    };
  }
  if (hasAqi && aqi >= 101) {
    return {
      severity: "warn",
      pill: `Bụi mịn cao (AQI ${Math.round(aqi)})`,
      toast: `Bụi mịn tăng cao (AQI ${Math.round(aqi)}) — Nhóm nhạy cảm nên đeo khẩu trang`,
      advice: `Không khí kém cho nhóm nhạy cảm (AQI ${Math.round(aqi)}${pm25Text}). Nên đeo khẩu trang khi ra đường giờ cao điểm.`,
    };
  }
  if (wmo.kind === "heavy-rain" || wmo.kind === "rain" || rainProb >= 60) {
    return {
      severity: "rain",
      pill: rainProb >= 60 ? `Khả năng mưa ${rainProb}%` : "Trời đang mưa",
      toast:
        rainProb >= 60
          ? `Khả năng mưa ${rainProb}% vài giờ tới — Nhớ mang theo áo mưa/ô`
          : `${wmo.label} — Nhớ mang theo áo mưa hoặc ô`,
      advice: `Khả năng mưa trong 3 giờ tới khoảng ${rainProb}%. Bạn nên chuẩn bị sẵn áo mưa hoặc ô và chủ động thời gian xuất hành.`,
    };
  }
  if (feels >= 37) {
    return {
      severity: "warn",
      pill: `Nắng nóng ${Math.round(feels)}°C`,
      toast: `Trời nắng nóng cảm nhận ${Math.round(feels)}°C — Nhớ bổ sung nước`,
      advice: `Nhiệt độ cảm nhận lên tới ${Math.round(feels)}°C. Nên bổ sung nước thường xuyên và tránh hoạt động gắng sức dưới nắng gắt.`,
    };
  }

  const okMetrics = [];
  if (hasUv) okMetrics.push(`UV ${uv.toFixed(1)}`);
  if (hasAqi) okMetrics.push(`AQI ${Math.round(aqi)}`);
  const okSuffix = okMetrics.length ? ` (${okMetrics.join(", ")})` : "";
  return {
    severity: "ok",
    pill: "Thời tiết dễ chịu",
    toast: "",
    advice: `Thời tiết tương đối thuận lợi cho việc xuất hành và sinh hoạt thường ngày${okSuffix}.`,
  };
}

/**
 * Sinh danh sách thông báo thời vận Deterministic (0ms) từ LunarEngine cho Hôm nay (T-0) & Ngày mai (T-1).
 */
export function buildDeterministicLunarNotifications(baseDate = new Date()) {
  const todayParts = getVietnamDateParts(baseDate);
  const tomorrowUtc = new Date(
    Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day + 1, 2, 0, 0)
  );

  const todaySnap = getDayLunarSnapshot(todayParts);
  const tomorrowSnap = getDayLunarSnapshot(tomorrowUtc);
  const list = [];

  if (todaySnap.lunarDay === 1 || todaySnap.lunarDay === 15) {
    const label = todaySnap.lunarDay === 1 ? "Mùng 1 Sóc" : "Ngày Rằm Vọng";
    list.push({
      id: `today-soc-vong-${todaySnap.sYear}-${todaySnap.sMonth}-${todaySnap.sDay}`,
      scope: "today",
      tag: `Hôm nay • ${label}`,
      title: `Âm lịch ${pad2(todaySnap.lunarDay)}/${pad2(todaySnap.lunarMonth)} (${todaySnap.dayCanChi})`,
      desc: `Ngày ${label} tháng ${todaySnap.lunarMonth} âm lịch • Thuận lợi tĩnh tâm, ăn chay và dọn dẹp không gian sống.`,
    });
  }

  if (tomorrowSnap.lunarDay === 1 || tomorrowSnap.lunarDay === 15) {
    const label = tomorrowSnap.lunarDay === 1 ? "Mùng 1 đầu tháng" : "Rằm giữa tháng";
    list.push({
      id: `tomorrow-soc-vong-${tomorrowSnap.sYear}-${tomorrowSnap.sMonth}-${tomorrowSnap.sDay}`,
      scope: "tomorrow",
      tag: "Nhắc trước ngày mai",
      title: `Mai là ${label} (${pad2(tomorrowSnap.lunarDay)}/${pad2(tomorrowSnap.lunarMonth)} Âm lịch)`,
      desc: `Ngày ${tomorrowSnap.dayCanChi} (${tomorrowSnap.dayNapAm}) • Giờ tốt buổi sáng: ${tomorrowSnap.goodHoursStr.split(",")[0] || "Giờ Hoàng Đạo"}.`,
    });
  }

  list.push({
    id: `today-fortune-${todaySnap.sYear}-${todaySnap.sMonth}-${todaySnap.sDay}`,
    scope: "today",
    tag: `Tiết ${todaySnap.solarTerm} • ${todaySnap.fortuneLabel}`,
    title: `Ngày ${todaySnap.dayCanChi} • Trực ${todaySnap.trucObj?.name || ""}`,
    desc: `Hướng Hỷ Thần: ${todaySnap.directions?.hy} • Tài Thần: ${todaySnap.directions?.tai}. Khung giờ cát: ${todaySnap.goodHoursStr}.`,
  });

  return { todaySnap, notifications: list };
}

const QUICK_SEARCH_NAV_ITEMS = [
  {
    id: "nav-home",
    group: "Lịch & Trạch Nhật",
    title: "Lịch Vạn Niên Hôm Nay",
    sub: "Âm Dương lịch GMT+7, Tứ Trụ hiện thời, Giờ Hoàng Đạo & Hướng Cát Thần",
    badge: "Trang chủ",
    to: "/",
    keywords: "lich hom nay trang chu am lich duong lich tiet khi gio hoang dao",
  },
  {
    id: "nav-lich-thang",
    group: "Lịch & Trạch Nhật",
    title: "Lịch Tháng Âm Dương (Lịch Vạn Niên)",
    sub: "Lưới lịch 7 cột Thứ 2 – Chủ Nhật, Ngày Hoàng Đạo, Mùng 1 & Rằm, Tiết Khí GMT+7",
    badge: "Lịch Tháng",
    to: "/lich-thang",
    keywords: "lich thang am duong lich van nien ngay hoang dao mung 1 ram tiet khi",
  },
  {
    id: "nav-lich-ngay",
    group: "Lịch & Trạch Nhật",
    title: "Lịch Ngày Âm Dương Chi Tiết",
    sub: "Tra cứu Can Chi, Nạp Âm, Tiết Khí, Trực, Giờ Hoàng Đạo & Hướng Cát Thần theo ngày",
    badge: "Lịch Ngày",
    to: "/lich-ngay",
    keywords: "lich ngay am duong chi tiet gio hoang dao truc tiet khi",
  },
  {
    id: "nav-dong-ho",
    group: "Lịch & Trạch Nhật",
    title: "Đồng Hồ Phong Thủy & 12 Canh Giờ",
    sub: "Giờ Hoàng Đạo thời gian thực, Tứ Trụ tức thời, bản đồ 24 thành phố & gợi ý hành sự",
    badge: "Đồng Hồ",
    to: "/dong-ho",
    keywords: "dong ho phong thuy 12 canh gio am lich gio hoang dao hac dao gio quoc te tu tru",
  },
  {
    id: "nav-lich-tuan",
    group: "Lịch & Trạch Nhật",
    title: "Lịch Tuần Phong Thủy & Nhịp Cát Khí",
    sub: "Tổng quan 7 ngày Thứ 2 – Chủ Nhật, chọn ngày vàng theo việc, biểu đồ cát khí & nhắc việc tuần",
    badge: "Lịch Tuần",
    to: "/lich-tuan",
    keywords: "lich tuan phong thuy 7 ngay chon ngay vang nhip cat khi gio hoang dao",
  },
  {
    id: "nav-lich-nam",
    group: "Lịch & Trạch Nhật",
    title: "Lịch Năm Âm Dương & 24 Tiết Khí",
    sub: "Toàn cảnh 12 tháng (1900 – 2100), vận niên Can Chi Nạp Âm, lọc ngày Hoàng Đạo & bảng 24 Tiết khí",
    badge: "Lịch Năm",
    to: "/lich-nam",
    keywords: "lich nam am duong 12 thang 24 tiet khi van nien hoang dao nghi le dai",
  },
  {
    id: "nav-ngay-le",
    group: "Lịch & Trạch Nhật",
    title: "Sự Kiện, Ngày Lễ Tết & Đếm Ngược",
    sub: "Đồng hồ đếm ngược Lễ Tết Việt Nam & Phật giáo, mẹo ghép phép nghỉ lễ và kho lời chúc",
    badge: "Ngày Lễ",
    to: "/ngay-le",
    keywords: "ngay le su kien le tet dem nguoc tet nguyen dan phat giao nghi le ghep phep",
  },
  {
    id: "nav-dungsu",
    group: "Lịch & Trạch Nhật",
    title: "Lịch Dụng Sự & Xem Ngày Tốt Hợp Tuổi",
    sub: "Quét 30–90 ngày tốt Khai trương, Cưới hỏi, Động thổ, Nhập trạch, Xuất hành & Tính Trùng Tang",
    badge: "Dụng Sự",
    to: "/dung-su",
    keywords: "dung su xem ngay tot hop tuoi khai truong cuoi hoi dong tho nhap trach xuat hanh mua xe ky ket an tang trung tang",
  },
  {
    id: "nav-bazi",
    group: "Mệnh Lý & Phong Thủy",
    title: "Lập Lá Số Bát Tự Tử Bình",
    sub: "Tứ Trụ Năm – Tháng – Ngày – Giờ, Tàng Can, Thập Thần, Thần Sát, Dụng Thần & 8 Đại Vận",
    badge: "Bát Tự",
    to: "/bat-tu",
    keywords: "bat tu tu tru tu binh dung than hy than ky than nhat chu dai van luu nien menh ly",
  },
  {
    id: "nav-tuvi",
    group: "Mệnh Lý & Phong Thủy",
    title: "Lập Lá Số Tử Vi Nam Phái (110 Sao)",
    sub: "12 cung địa bàn, Thiên Bàn, Tam Phương Tứ Chính, Tứ Hóa, Đại/Tiểu Vận & 6 trụ cột luận giải",
    badge: "Tử Vi",
    to: "/tu-vi",
    keywords: "tu vi nam phai la so 12 cung 110 sao chinh tinh tu hoa tam phuong tu chinh dai van tieu van luu nien",
  },
  {
    id: "nav-xemtuoi",
    group: "Mệnh Lý & Phong Thủy",
    title: "Xem Tuổi Hợp – Xung (Vợ Chồng, Làm Ăn & Sinh Con)",
    sub: "Chấm điểm Ngũ Hành Nạp Âm, Thiên Can, Địa Chi, Cung Phi Bát Trạch & Quét năm sinh con hợp bố mẹ",
    badge: "Hợp Tuổi",
    to: "/hop-tuoi",
    keywords: "hop tuoi xem tuoi vo chong lam an sinh con nap am cung phi bat trach tam hop luc hop xung khac",
  },
  {
    id: "nav-kymon",
    group: "Mệnh Lý & Phong Thủy",
    title: "Kỳ Môn Độn Giáp",
    sub: "Thời Gia Chuyển Bàn Sách Bổ Pháp, Ký Khôn Nhị Cung & 10 Dụng Thần sự việc",
    badge: "Kỳ Môn",
    to: "/ky-mon",
    keywords: "ky mon don giap sach bo phap la ban 24 son",
  },
  {
    id: "nav-phitinh",
    group: "Mệnh Lý & Phong Thủy",
    title: "Huyền Không Phi Tinh Vận 9",
    sub: "Tinh bàn Thời Không Niên/Nguyệt/Nhật/Thời & Tinh bàn Nhà ở 24 Sơn Vận 1–9",
    badge: "Phi Tinh",
    to: "/phi-tinh",
    keywords: "huyen khong phi tinh cuu tinh van 9 nha o 24 son",
  },
  {
    id: "nav-battrach",
    group: "Mệnh Lý & Phong Thủy",
    title: "Xem Hướng Nhà & La Bàn Bát Trạch",
    sub: "Tính Cung Phi Đông/Tây Tứ Mệnh, la bàn 8 hướng 24 Sơn & bố trí 6 không gian chuẩn thực tế",
    badge: "Bát Trạch",
    to: "/bat-trach",
    keywords: "bat trach huong nha la ban 24 son cung phi menh quai dong tu menh tay tu menh sinh khi thien y dien nien phuc vi bep ban tho",
  },
  {
    id: "nav-tien-ich",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "Trung Tâm Tiện Ích Vạn Niên Đa Năng",
    sub: "Đồng hồ bấm giờ, đếm ngược, báo thức, đổi ngày Âm Dương, 24 Tiết Khí & tính ngày công văn phòng",
    badge: "Tiện Ích",
    to: "/tien-ich",
    keywords: "tien ich van nien dong ho bam gio dem nguoc bao thuc doi ngay am duong 24 tiet khi tinh thoi gian ngay cong",
  },
  {
    id: "nav-sim",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "Tra cứu Phong Thủy SIM",
    sub: "Bát Cực Linh Số, Dụng Thần Bát Tự, Quẻ Mai Hoa & 80 Linh Động Số",
    badge: "Phong Thủy SIM",
    to: "/phong-thuy-sim",
    keywords: "sim so dien thoai bat cuc linh so que mai hoa dung than",
  },
  {
    id: "nav-kinh-dich",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "64 Quẻ Kinh Dịch Chu Dịch",
    sub: "Tra cứu tượng 6 hào, Thượng Hạ quái, Thoán từ, Đại tượng và lời khuyên ứng dụng",
    badge: "64 Quẻ",
    to: "/kinh-dich",
    keywords: "64 que kinh dich chu dich thoan tu dai tuong que mai hoa",
  },
  {
    id: "nav-saohan",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "Bảng Sao Hạn Gia Đình (Cửu Diệu, Bát Hạn & Tam Tai)",
    sub: "Tính tuổi mụ, 9 sao chiếu mệnh, 8 niên hạn, Tam Tai – Kim Lâu – Hoang Ốc – Thái Tuế & lịch cúng giải hạn",
    badge: "Sao Hạn",
    to: "/sao-han",
    keywords: "sao han cuu dieu bat han tam tai kim lau hoang oc thai tue la hau ke do thai bach cung sao giai han",
  },
  {
    id: "nav-xongdat",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "Xem Tuổi Xông Đất Đầu Năm (Chấm Điểm 6 Tiêu Chí)",
    sub: "Top 10 tuổi xông nhà Đại Cát hợp tuổi gia chủ, chấm người thân và xem giờ Hoàng Đạo sáng Mùng 1 Tết",
    badge: "Xông Đất",
    to: "/xong-dat",
    keywords: "xong dat xong nha dau nam mung 1 tet chon tuoi xong dat tam hop luc hop thai tue tam tai gio hoang dao",
  },
  {
    id: "nav-van-khan",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "Kho Văn Khấn Cổ Truyền Việt Nam",
    sub: "Bài khấn Mùng 1, Ngày Rằm, Thần Tài, Lễ Tết, Khai Trương, Nhập Trạch & Gia Tiên",
    badge: "Văn Khấn",
    to: "/van-khan",
    keywords: "van khan co truyen mung 1 ngay ram than tai nhap trach khai truong",
  },
  {
    id: "nav-danh-nhan",
    group: "Tiện Ích Cổ Học & Nghi Lễ",
    title: "Danh Nhân Lịch Sử Việt Nam",
    sub: "Tiểu sử, năm sinh – năm mất, tranh thủy mặc tư liệu và Ngày này năm xưa",
    badge: "Danh Nhân",
    to: "/danh-nhan",
    keywords: "danh nhan lich su tieu su ngay nay nam xua nhan vat van hoa",
  },
  {
    id: "nav-profile",
    group: "Tài khoản & Cá nhân hóa",
    title: "Hồ sơ Bản mệnh & Gia đình",
    sub: "Quản lý ngày giờ sinh, Dụng Thần, lịch ăn chay và người thân",
    badge: "Hồ sơ",
    to: "/ho-so",
    keywords: "ho so ban menh nguoi than gia dinh cai dat nhac lich",
  },
  {
    id: "nav-saved-readings",
    group: "Tài khoản & Cá nhân hóa",
    title: "Lịch sử Tra cứu & Lá số Đã lưu",
    sub: "Xem lại, ghim yêu thích, đổi tên các số SIM, bàn Kỳ Môn & Phi Tinh đã lưu",
    badge: "Đã lưu",
    to: "/ho-so?tab=lich-su",
    keywords: "lich su da luu saved readings yeu thich ghim sim ky mon phi tinh",
  },
];

function HeaderUserSvg({ solid = false }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      className={`header__user-svg${solid ? " header__user-svg--solid" : ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path
          strokeLinejoin="round"
          d="M22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2C17.52 2 22 6.48 22 12Z"
        />
        <path
          strokeLinejoin="round"
          d="M2 12C2 6.48 6.48 2 12 2C17.52 2 22 6.48 22 12C22 14.83 20.83 17.38 18.94 19.2C17.14 20.93 14.69 22 12 22C9.31 22 6.86 20.93 5.06 19.2C3.17 17.38 2 14.83 2 12Z"
        />
        <path
          className="header__user-svg-body"
          d="M18.94 19.2C18.56 16.82 16.49 15 14 15H10C7.51 15 5.44 16.82 5.06 19.2C6.86 20.93 9.31 22 12 22C14.69 22 17.14 20.93 18.94 19.2Z"
        />
        <path
          className="header__user-svg-body"
          strokeLinejoin="round"
          d="M12.11 12C12.04 11.99 11.96 11.99 11.89 12C10.28 11.95 9 10.63 9 9C9 7.35 10.34 6 12 6C13.66 6 15 7.35 15 9C14.99 10.63 13.72 11.95 12.11 12Z"
        />
      </g>
    </svg>
  );
}

/**
 * Header — Khung Đảo Bento Sticky khớp 1:1 với bản gốc `E:\lichphongthuy2\templates\header.html`:
 * - Trái: Logo + Nút `#widget-trigger-btn` ("Đổi Âm/Dương" mở `ConverterModal`).
 * - Phải: Cụm `.header__datetime-wrapper` (Ngày Dương + Đồng hồ giây thực + Thời tiết Open-Meteo),
 *   QuickSearch (`Ctrl K`), Dropdown Ngôn ngữ (`VN/EN/JP`), Dropdown Theme Ngũ Hành icon gọn (có chọn Sáng/Tối),
 *   Chuông thông báo thời vận, Khu vực tài khoản (`useAuth()`) và Hamburger Mobile (`#burger-btn`).
 * - Chống React Hydration Error #418: SSR & frame đầu Client neo theo `readSsrAnchoredVietnamParts()`,
 *   giây đồng hồ & dữ liệu Open-Meteo chỉ khởi chạy trong `useEffect` sau khi mount.
 */
export function Header({
  isSidebarOpen = false,
  onToggleSidebar,
  onOpenConverter,
  isConverterOpen,
  onOpenDaySummary,
  isDaySummaryOpen = false,
  extraNotifications = [],
  referenceDate,
  className = "",
}) {
  const reactId = useId();
  const quickSearchTitleId = `quick-search-label-${reactId}`;
  const navigate = useNavigate();
  const pathname = useAppPathname();

  const {
    theme,
    setTheme,
    colorMode,
    setColorMode,
    cycleColorMode,
    resolvedColorMode,
    activeElementMeta,
    activeModeMeta,
    elements,
    colorModes,
  } = useTheme();

  const { isAuthenticated, user, userInitials, userElementMeta, logout } = useAuth();

  const [internalConverterOpen, setInternalConverterOpen] = useState(false);
  const effectiveConverterOpen =
    typeof isConverterOpen === "boolean"
      ? isConverterOpen
      : Boolean(internalConverterOpen || isDaySummaryOpen);

  const [isScrolled, setIsScrolled] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [openPopover, setOpenPopover] = useState(null); // "weather" | "lang" | "theme" | "notif" | "profile" | null
  const [currentLang, setCurrentLang] = useState("vi");
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const [readNotifIds, setReadNotifIds] = useState(() => new Set());

  // Đồng hồ & pha vòng sáng 60s (khởi tạo neo SSR, cập nhật giây sau khi mount)
  const [lunarAnchor, setLunarAnchor] = useState(() =>
    referenceDate ? getVietnamDateParts(referenceDate) : readSsrAnchoredVietnamParts()
  );
  const [liveClock, setLiveClock] = useState(null);
  const [orbitDelaySec, setOrbitDelaySec] = useState(null);

  // Thời tiết Open-Meteo (chỉ cập nhật sau khi mount để khớp SSR 100%)
  const [weatherCity, setWeatherCity] = useState(WEATHER_REGIONS.vn[0]);
  const [activeWeatherRegion, setActiveWeatherRegion] = useState("vn");
  const [weatherData, setWeatherData] = useState(null);
  const [weatherErrorDesc, setWeatherErrorDesc] = useState("");
  const [weatherRefreshState, setWeatherRefreshState] = useState("idle"); // "idle" | "loading" | "done" | "error"
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [weatherToastText, setWeatherToastText] = useState("");
  const [weatherCityQuery, setWeatherCityQuery] = useState("");
  const [weatherSearchState, setWeatherSearchState] = useState({
    loading: false,
    error: false,
    items: [],
  });

  const debouncedQuery = useDebounce(searchQuery, 120);
  const debouncedWeatherCityQuery = useDebounce(weatherCityQuery, 320);

  const popoverClusterRef = useRef(null);
  const weatherDropdownRef = useRef(null);
  const langDropdownRef = useRef(null);
  const themeDropdownRef = useRef(null);
  const notifDropdownRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const quickSearchDialogRef = useRef(null);
  const quickSearchInputRef = useRef(null);
  const weatherFetchSeqRef = useRef(0);
  const weatherSearchSeqRef = useRef(0);
  const weatherToastTimerRef = useRef(null);
  const lastScrollYRef = useRef(0);

  // 1. Neo ngày/giờ thực tế sau khi mount + chạy đồng hồ giây thời gian thực
  useEffect(() => {
    if (referenceDate) {
      setLunarAnchor(getVietnamDateParts(referenceDate));
    } else {
      const liveParts = getVietnamDateParts();
      setLunarAnchor((prev) =>
        prev.isoDate === liveParts.isoDate && prev.hour === liveParts.hour ? prev : liveParts
      );
    }

    const now = new Date();
    const offsetSec = now.getSeconds() + now.getMilliseconds() / 1000;
    setOrbitDelaySec(-Number(offsetSec.toFixed(2)));
    setLiveClock(readLiveVietnamClockParts(now));

    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const current = readLiveVietnamClockParts(new Date());
      setLiveClock(current);
      if (!referenceDate) {
        setLunarAnchor((prev) =>
          prev.isoDate === current.isoDate && prev.hour === current.hour
            ? prev
            : {
                year: current.year,
                month: current.month,
                day: current.day,
                hour: current.hour,
                isoDate: current.isoDate,
              }
        );
      }
    };

    const intervalId = window.setInterval(tick, 1000);
    const handleVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [referenceDate]);

  // 2. Đồng bộ ngôn ngữ đã lưu sau khi mount
  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang && HEADER_LANG_OPTIONS.some((opt) => opt.code === savedLang)) {
        setCurrentLang(savedLang);
        document.documentElement.lang = savedLang;
      }
    } catch (_err) {
      // Bỏ qua lỗi storage
    }
  }, []);

  const handleSelectLanguage = (langCode) => {
    setCurrentLang(langCode);
    setOpenPopover(null);
    if (typeof document !== "undefined") {
      document.documentElement.lang = langCode;
    }
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, langCode);
    } catch (_err) {
      // Bỏ qua lỗi storage
    }
  };

  // 3. Thời tiết Open-Meteo (Cache 20p, chống race condition, Micro-toast theo giờ)
  const triggerWeatherToast = useCallback((cityId, alertInfo) => {
    if (!alertInfo?.toast || alertInfo.severity === "ok") return;
    const hourBucket = `${cityId || "hcm"}_${alertInfo.severity}_${new Date().getHours()}`;
    try {
      if (window.sessionStorage.getItem(WX_TOAST_SESSION_KEY) === hourBucket) return;
      window.sessionStorage.setItem(WX_TOAST_SESSION_KEY, hourBucket);
    } catch (_err) {
      // Tiếp tục hiển thị nếu sessionStorage bị khóa
    }

    setWeatherToastText(alertInfo.toast);
    if (weatherToastTimerRef.current) {
      window.clearTimeout(weatherToastTimerRef.current);
    }
    weatherToastTimerRef.current = window.setTimeout(() => {
      setWeatherToastText("");
    }, 5500);
  }, []);

  useEffect(() => {
    return () => {
      if (weatherToastTimerRef.current) {
        window.clearTimeout(weatherToastTimerRef.current);
      }
    };
  }, []);

  const fetchWeatherForCity = useCallback(
    async (cityObj, { forceRefresh = false, allowToast = true } = {}) => {
      const reqId = ++weatherFetchSeqRef.current;
      const cityKey = `${Number(cityObj.lat).toFixed(2)},${Number(cityObj.lon).toFixed(2)}`;

      if (!forceRefresh && typeof window !== "undefined") {
        try {
          const rawCache = window.localStorage.getItem(WX_CACHE_KEY);
          if (rawCache) {
            const cached = JSON.parse(rawCache);
            if (
              cached &&
              cached.cityKey === cityKey &&
              Date.now() - Number(cached.fetchedAt || 0) <= WX_CACHE_TTL_MS
            ) {
              const synced =
                cityObj.name && cached.cityName !== cityObj.name
                  ? { ...cached, cityName: cityObj.name }
                  : cached;
              setWeatherErrorDesc("");
              setWeatherData(synced);
              if (allowToast) {
                triggerWeatherToast(synced.cityId, evaluateWeatherAlert(synced));
              }
              return true;
            }
          }
        } catch (_err) {
          // Bỏ qua cache lỗi
        }
      }

      const forecastUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${cityObj.lat}&longitude=${cityObj.lon}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
        `&hourly=precipitation_probability&forecast_days=2&timezone=auto`;

      const airUrl =
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${cityObj.lat}&longitude=${cityObj.lon}` +
        `&current=us_aqi,pm2_5,uv_index&timezone=auto`;

      try {
        const [fJson, aJson] = await Promise.all([
          fetchJsonWithTimeout(forecastUrl, 6500),
          fetchJsonWithTimeout(airUrl, 6500).catch(() => ({})),
        ]);

        if (reqId !== weatherFetchSeqRef.current) return false;

        const cur = fJson.current || {};
        const air = aJson.current || {};

        const hourlyTimes = Array.isArray(fJson.hourly?.time) ? fJson.hourly.time : [];
        const curHourPrefix = typeof cur.time === "string" ? cur.time.slice(0, 13) : "";
        const matchedHourIdx = curHourPrefix
          ? hourlyTimes.findIndex((t) => String(t).startsWith(curHourPrefix))
          : -1;
        const startHourIdx = matchedHourIdx >= 0 ? matchedHourIdx : new Date().getHours();

        const probs = Array.isArray(fJson.hourly?.precipitation_probability)
          ? fJson.hourly.precipitation_probability.slice(startHourIdx, startHourIdx + 3)
          : [];
        const maxRainProb = probs.length ? Math.max(...probs.map((v) => Number(v) || 0)) : 0;

        const payload = {
          cityKey,
          cityId: cityObj.id || "custom",
          cityName: cityObj.name,
          temp: Number(cur.temperature_2m ?? 0),
          apparentTemp: Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
          humidity: Number(cur.relative_humidity_2m ?? 0),
          weatherCode: Number(cur.weather_code ?? 2),
          windSpeed: Number(cur.wind_speed_10m ?? 0),
          isDay: Number(cur.is_day ?? 1),
          rainProb: maxRainProb,
          usAqi: air.us_aqi != null ? Number(air.us_aqi) : null,
          pm25: air.pm2_5 != null ? Number(air.pm2_5).toFixed(1) : null,
          uvIndex: air.uv_index != null ? Number(air.uv_index) : null,
          fetchedAt: Date.now(),
        };

        try {
          window.localStorage.setItem(WX_CACHE_KEY, JSON.stringify(payload));
        } catch (_err) {
          // Bỏ qua lỗi quota
        }

        setWeatherErrorDesc("");
        setWeatherData(payload);
        if (allowToast) {
          triggerWeatherToast(payload.cityId, evaluateWeatherAlert(payload));
        }
        return true;
      } catch (_err) {
        if (reqId !== weatherFetchSeqRef.current) return false;
        setWeatherErrorDesc("Không thể kết nối máy chủ thời tiết");
        return false;
      }
    },
    [triggerWeatherToast]
  );

  // Khởi tạo thời tiết sau khi mount trên Client
  useEffect(() => {
    let savedCity = WEATHER_REGIONS.vn[0];
    try {
      const rawCity = window.localStorage.getItem(WX_CITY_KEY);
      if (rawCity) {
        const parsed = JSON.parse(rawCity);
        if (parsed && typeof parsed.lat === "number" && typeof parsed.lon === "number") {
          savedCity = parsed;
        }
      }
    } catch (_err) {
      // Dùng TP. Hồ Chí Minh mặc định
    }

    setWeatherCity(savedCity);
    setActiveWeatherRegion(savedCity.region === "intl" ? "intl" : "vn");
    fetchWeatherForCity(savedCity, { forceRefresh: false, allowToast: true });
  }, [fetchWeatherForCity]);

  // Tìm kiếm thành phố toàn cầu qua Open-Meteo Geocoding
  useEffect(() => {
    const q = debouncedWeatherCityQuery.trim();
    if (q.length < 2) {
      weatherSearchSeqRef.current += 1;
      setWeatherSearchState({ loading: false, error: false, items: [] });
      return;
    }

    const reqId = ++weatherSearchSeqRef.current;
    setWeatherSearchState({ loading: true, error: false, items: [] });

    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      q
    )}&count=5&language=vi&format=json`;

    fetchJsonWithTimeout(url, 6000)
      .then((json) => {
        if (reqId !== weatherSearchSeqRef.current) return;
        const results = Array.isArray(json?.results) ? json.results : [];
        const items = results.map((item) => {
          const regionCode = item.country_code === "VN" ? "vn" : "intl";
          const displayLabel = item.country ? `${item.name}, ${item.country}` : item.name;
          const subLabel =
            item.admin1 && item.admin1 !== item.name ? item.admin1 : item.country_code || "";
          return {
            id: `geo_${Number(item.latitude).toFixed(2)}_${Number(item.longitude).toFixed(2)}`,
            name: displayLabel,
            subLabel,
            lat: Number(item.latitude),
            lon: Number(item.longitude),
            region: regionCode,
          };
        });
        setWeatherSearchState({ loading: false, error: false, items });
      })
      .catch(() => {
        if (reqId !== weatherSearchSeqRef.current) return;
        setWeatherSearchState({ loading: false, error: true, items: [] });
      });
  }, [debouncedWeatherCityQuery]);

  const selectWeatherCity = (nextCity, { forceRefresh = false } = {}) => {
    setWeatherCity(nextCity);
    setActiveWeatherRegion(nextCity.region === "intl" ? "intl" : "vn");
    setWeatherCityQuery("");
    setWeatherSearchState({ loading: false, error: false, items: [] });
    try {
      window.localStorage.setItem(WX_CITY_KEY, JSON.stringify(nextCity));
    } catch (_err) {
      // Bỏ qua
    }
    fetchWeatherForCity(nextCity, { forceRefresh, allowToast: false });
  };

  const handleWeatherRefresh = async () => {
    if (weatherRefreshState === "loading") return;
    setWeatherRefreshState("loading");
    const minDelay = new Promise((resolve) => window.setTimeout(resolve, 650));
    const [ok] = await Promise.all([
      fetchWeatherForCity(weatherCity, { forceRefresh: true, allowToast: false }),
      minDelay,
    ]);
    setWeatherRefreshState(ok ? "done" : "error");
    window.setTimeout(() => {
      setWeatherRefreshState("idle");
    }, 1800);
  };

  const handleWeatherGps = () => {
    if (isLocatingGps) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setWeatherErrorDesc("Trình duyệt không hỗ trợ định vị vị trí");
      return;
    }

    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const place = await reverseGeocodeCoords(lat, lon);
          const gpsCity = {
            id: "gps",
            name: place.name,
            lat,
            lon,
            region: place.region,
          };
          selectWeatherCity(gpsCity, { forceRefresh: true });
        } finally {
          setIsLocatingGps(false);
        }
      },
      (err) => {
        setIsLocatingGps(false);
        if (err?.code === 1) {
          setWeatherErrorDesc(
            "Bạn đang chặn quyền vị trí — hãy cho phép Location trên trình duyệt"
          );
        } else if (err?.code === 3) {
          setWeatherErrorDesc(
            "Hết thời gian định vị — thử bấm lại hoặc tìm thành phố bên dưới"
          );
        } else {
          setWeatherErrorDesc("Không lấy được vị trí hiện tại — hãy chọn thành phố bên dưới");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  };

  const { todaySnap, notifications: lunarNotifications } = useMemo(
    () => buildDeterministicLunarNotifications(referenceDate || lunarAnchor),
    [referenceDate, lunarAnchor]
  );

  const allNotifications = useMemo(
    () => [...extraNotifications, ...lunarNotifications],
    [extraNotifications, lunarNotifications]
  );

  const unreadCount = useMemo(
    () => allNotifications.filter((item) => !readNotifIds.has(item.id)).length,
    [allNotifications, readNotifIds]
  );

  // Đóng mọi popover khi chuyển trang
  useEffect(() => {
    setOpenPopover(null);
    setIsQuickSearchOpen(false);
    setIsHeaderHidden(false);
  }, [pathname]);

  // Đồng bộ class html.is-header-hidden cho các khối sticky bên dưới tự điều chỉnh khoảng hở top
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    document.documentElement.classList.toggle("is-header-hidden", isHeaderHidden);
    return () => {
      document.documentElement.classList.remove("is-header-hidden");
    };
  }, [isHeaderHidden]);

  // Theo dõi cuộn trang: nổi viền `.header--scrolled` & Smart Auto-Hide mượt cả Desktop lẫn Mobile
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    lastScrollYRef.current = Math.max(0, window.scrollY || 0);

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY || 0);
      setIsScrolled(currentY > 10);

      const isDesktop = window.innerWidth >= 768;
      const thresholdY = isDesktop ? 120 : 72;
      const downDelta = isDesktop ? 12 : 10;

      if (isSidebarOpen || isQuickSearchOpen || openPopover || currentY <= thresholdY) {
        setIsHeaderHidden(false);
        lastScrollYRef.current = currentY;
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (delta > downDelta) {
        setIsHeaderHidden(true);
        lastScrollYRef.current = currentY;
      } else if (delta < -8) {
        setIsHeaderHidden(false);
        lastScrollYRef.current = currentY;
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [isSidebarOpen, isQuickSearchOpen, openPopover]);

  // Phím tắt toàn cục Ctrl + K / Cmd + K mở QuickSearch
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleGlobalKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpenPopover(null);
        setIsQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  const closePopovers = useCallback(() => {
    setOpenPopover(null);
  }, []);

  const closeQuickSearch = useCallback(() => {
    setIsQuickSearchOpen(false);
    setSearchQuery("");
    setActiveSearchIdx(0);
  }, []);

  const handleOpenConverter = useCallback(() => {
    setOpenPopover(null);
    if (typeof onOpenConverter === "function") {
      onOpenConverter(todaySnap);
      return;
    }
    if (typeof onOpenDaySummary === "function") {
      onOpenDaySummary(todaySnap);
      return;
    }
    setInternalConverterOpen(true);
  }, [onOpenConverter, onOpenDaySummary, todaySnap]);

  const activePopoverContainerRef = useMemo(() => {
    switch (openPopover) {
      case "weather":
        return weatherDropdownRef;
      case "lang":
        return langDropdownRef;
      case "theme":
        return themeDropdownRef;
      case "notif":
        return notifDropdownRef;
      case "profile":
        return profileDropdownRef;
      default:
        return popoverClusterRef;
    }
  }, [openPopover]);

  useDismissibleLayer({
    open: Boolean(openPopover),
    onClose: closePopovers,
    containerRef: activePopoverContainerRef,
    closeOnEsc: true,
    closeOnOutsideClick: true,
    trapFocus: false,
    restoreFocus: false,
    htmlLockClass: "is-mobile-overlay-open",
    lockOnlyBelowPx: 768,
  });

  useDismissibleLayer({
    open: isQuickSearchOpen,
    onClose: closeQuickSearch,
    containerRef: quickSearchDialogRef,
    initialFocusRef: quickSearchInputRef,
    closeOnEsc: true,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-mobile-overlay-open",
  });

  const quickSearchItems = useMemo(() => {
    const rawQ = debouncedQuery.trim();
    const dynamicItems = [];

    // Hỗ trợ gõ ngày dd/mm hoặc dd/mm/yyyy nhảy thẳng sang /lich-ngay/YYYY-MM-DD & /lich-thang/YYYY/MM
    const dmyMatch = rawQ.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/);
    if (dmyMatch) {
      const d = Number(dmyMatch[1]);
      const m = Number(dmyMatch[2]);
      const y = dmyMatch[3] ? Number(dmyMatch[3]) : lunarAnchor.year;
      if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate()) {
        const iso = `${y}-${pad2(m)}-${pad2(d)}`;
        const info = LunarEngine.getFullDayInfo(d, m, y, 9);
        dynamicItems.push(
          {
            id: `jump-day-${iso}`,
            group: "Nhảy thẳng tới ngày",
            title: `Xem Chi Tiết Ngày ${pad2(d)}/${pad2(m)}/${y}`,
            sub: `Âm lịch ${info.lunarDay}/${info.lunarMonth}${info.lunarLeap ? "N" : ""} • Ngày ${info.dayCanChi} • ${info.dayNapAm}`,
            badge: "Lịch Ngày",
            to: `/lich-ngay/${iso}`,
          },
          {
            id: `jump-month-${y}-${m}`,
            group: "Nhảy thẳng tới ngày",
            title: `Xem Lịch Tháng ${pad2(m)}/${y}`,
            sub: `Định vị ngày ${pad2(d)}/${pad2(m)}/${y} trên lưới tháng`,
            badge: "Lịch Tháng",
            to: `/lich-thang/${y}/${pad2(m)}`,
          }
        );
      }
    }

    // Hỗ trợ gõ năm YYYY nhảy thẳng sang Lịch Tháng 01/YYYY
    const yearMatch = rawQ.match(/^(\d{4})$/);
    if (yearMatch) {
      const y = Number(yearMatch[1]);
      if (y >= 1900 && y <= 2100) {
        const cc = `${LunarEngine.THIEN_CAN[((y + 6) % 10 + 10) % 10]} ${LunarEngine.DIA_CHI[((y + 8) % 12 + 12) % 12]}`;
        dynamicItems.push({
          id: `jump-year-${y}`,
          group: "Nhảy thẳng tới năm",
          title: `Mở Lịch Tháng 01/${y} (Năm ${cc})`,
          sub: `Tra cứu Lịch Vạn Niên, ngày Hoàng Đạo và Tiết Khí năm ${y}`,
          badge: `Lịch ${y}`,
          to: `/lich-thang/${y}/01`,
        });
      }
    }

    const actionItems = [
      {
        id: "act-converter",
        group: "Hành động nhanh",
        title: "Đổi Ngày Âm ⇄ Dương Nhanh",
        sub: "Mở hộp thoại quy đổi hai chiều Dương lịch và Âm lịch",
        badge: "Hộp thoại",
        onSelect: () => handleOpenConverter(),
        keywords: "doi ngay am duong chuyen doi quy doi lich converter",
      },
      {
        id: "act-weather",
        group: "Hành động nhanh",
        title: "Dự Báo Thời Tiết, Tia UV & AQI",
        sub: "Xem nhiệt độ, khả năng mưa và chất lượng không khí hôm nay",
        badge: "Thời tiết",
        onSelect: () => setOpenPopover("weather"),
        keywords: "thoi tiet mua nang uv aqi bui min khong khi nhiet do",
      },
    ];

    const themeCommands = elements.map((el) => ({
      id: `cmd-theme-${el.key}`,
      group: "Giao diện Ngũ Hành",
      title: `Đổi sang ${el.label}`,
      sub: el.desc,
      badge: el.key === theme ? "Đang dùng" : el.shortLabel,
      onSelect: () => setTheme(el.key),
      keywords: `theme mau giao dien ngu hanh ${el.key} ${el.label}`,
    }));

    const modeCommand = {
      id: "cmd-color-mode",
      group: "Giao diện Ngũ Hành",
      title: `Chuyển chế độ Sáng / Tối (Hiện tại: ${activeModeMeta.label})`,
      sub: "Luân chuyển giữa Tự động theo hệ thống, Nền Sáng và Nền Tối",
      badge: activeModeMeta.shortLabel,
      onSelect: () => cycleColorMode(),
      keywords: "dark mode light mode sang toi giao dien",
    };

    const combined = [...QUICK_SEARCH_NAV_ITEMS, ...actionItems, ...themeCommands, modeCommand];
    const keyword = normalizeText(rawQ);
    if (!keyword) return [...dynamicItems, ...combined];

    const filtered = combined.filter((item) => {
      const haystack = normalizeText(`${item.title} ${item.sub} ${item.keywords || ""}`);
      return haystack.includes(keyword);
    });
    return [...dynamicItems, ...filtered];
  }, [
    debouncedQuery,
    lunarAnchor.year,
    handleOpenConverter,
    elements,
    theme,
    setTheme,
    activeModeMeta,
    cycleColorMode,
  ]);

  useEffect(() => {
    setActiveSearchIdx(0);
  }, [debouncedQuery]);

  const executeQuickSearchItem = (item) => {
    if (!item) return;
    closeQuickSearch();
    if (item.to) {
      navigate(item.to);
    } else if (typeof item.onSelect === "function") {
      item.onSelect();
    }
  };

  const handleQuickSearchKeyDown = (event) => {
    if (quickSearchItems.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSearchIdx((prev) => (prev + 1) % quickSearchItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSearchIdx((prev) => (prev - 1 + quickSearchItems.length) % quickSearchItems.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      executeQuickSearchItem(quickSearchItems[activeSearchIdx] || quickSearchItems[0]);
    }
  };

  const groupedSearchResults = useMemo(() => {
    const groups = [];
    let currentGroup = null;
    quickSearchItems.forEach((item, flatIdx) => {
      if (!currentGroup || currentGroup.name !== item.group) {
        currentGroup = { name: item.group, entries: [] };
        groups.push(currentGroup);
      }
      currentGroup.entries.push({ item, flatIdx });
    });
    return groups;
  }, [quickSearchItems]);

  const markAllNotificationsRead = () => {
    setReadNotifIds(new Set(allNotifications.map((item) => item.id)));
  };

  const togglePopover = (name) => {
    if (name === "weather") {
      setWeatherToastText("");
    }
    setOpenPopover((prev) => (prev === name ? null : name));
  };

  const handleLogout = async () => {
    setOpenPopover(null);
    await logout();
    navigate("/");
  };

  // Chuỗi ngày & giờ hiển thị: SSR neo cố định theo lunarAnchor, Client cập nhật giây thực trong liveClock
  const displayDateText = liveClock
    ? liveClock.dateText
    : `${pad2(lunarAnchor.day)}/${pad2(lunarAnchor.month)}/${lunarAnchor.year}`;
  const displayIsoDate = liveClock ? liveClock.isoDate : lunarAnchor.isoDate;
  const displayHourMinText = liveClock
    ? `${pad2(liveClock.hour)}:${pad2(liveClock.minute)}`
    : `${pad2(lunarAnchor.hour)}:00`;
  const displaySecondText = liveClock ? pad2(liveClock.second) : "00";
  const displayTimeText = `${displayHourMinText}:${displaySecondText}`;

  // Tự động đảo nút CTA khách theo pathname (/dang-nhap, /login -> Đăng ký; ngược lại -> Đăng nhập)
  const isLoginRoute =
    pathname === "/dang-nhap" || pathname === "/login" || pathname === "/sign-in";
  const isRegisterRoute =
    pathname === "/dang-ky" || pathname === "/register" || pathname === "/sign-up";
  const guestPrimaryAuthHref = isLoginRoute ? "/dang-ky" : "/dang-nhap";
  const guestPrimaryAuthLabel = isLoginRoute ? "Đăng ký" : "Đăng nhập";
  const guestPrimaryAuthLinkKey = isLoginRoute ? "signup" : "signin";
  const guestPrimaryAuthTitle = isLoginRoute
    ? "Tạo tài khoản Lịch Phong Thủy miễn phí"
    : "Đăng nhập vào tài khoản Lịch Phong Thủy";
  const showGuestSecondaryRegister = !isLoginRoute && !isRegisterRoute;

  // Dữ liệu hiển thị Thời tiết
  const weatherWmo = weatherData
    ? mapWmoWeather(weatherData.weatherCode, weatherData.isDay)
    : {
        label: "Đang cập nhật thời tiết...",
        icon: "wx-partly-cloudy.svg",
        fallback: "term-spring-clear.svg",
        kind: "",
      };
  const weatherAlert = evaluateWeatherAlert(weatherData);
  const weatherIconSrc = `/assets/icons/weather/${weatherWmo.icon}`;
  const weatherTempShort = weatherData ? `${Math.round(weatherData.temp)}°` : "--°";
  const weatherHeroTemp = weatherData ? `${Math.round(weatherData.temp)}°C` : "--°C";
  const weatherFeelsText = weatherData
    ? `Cảm nhận: ${Math.round(weatherData.apparentTemp)}°C`
    : "Cảm nhận: --°C";
  const weatherRainText = weatherData
    ? `${Math.round(weatherData.rainProb)}% (3 giờ tới)`
    : "--%";

  let weatherUvText = "--";
  if (weatherData?.uvIndex != null && Number.isFinite(Number(weatherData.uvIndex))) {
    const uvVal = Number(weatherData.uvIndex);
    let uvLevel = "Thấp";
    if (uvVal >= 11) uvLevel = "Cực hại";
    else if (uvVal >= 8) uvLevel = "Rất cao";
    else if (uvVal >= 6) uvLevel = "Cao";
    else if (uvVal >= 3) uvLevel = "Trung bình";
    weatherUvText = `${uvVal.toFixed(1)} • ${uvLevel}`;
  }

  const weatherAqiText =
    weatherData?.usAqi != null && Number.isFinite(Number(weatherData.usAqi))
      ? weatherData.pm25 != null
        ? `${Math.round(weatherData.usAqi)} • ${weatherData.pm25} µg/m³`
        : `${Math.round(weatherData.usAqi)}`
      : "--";

  const weatherWindText = weatherData
    ? `${Math.round(weatherData.humidity)}% • ${Math.round(weatherData.windSpeed)} km/h`
    : "--";

  const weatherUpdatedText = useMemo(() => {
    if (!weatherData?.fetchedAt) return "Nguồn: Open-Meteo (CC BY 4.0)";
    const dt = new Date(weatherData.fetchedAt);
    return `Cập nhật ${pad2(dt.getHours())}:${pad2(dt.getMinutes())} • Open-Meteo`;
  }, [weatherData?.fetchedAt]);

  const weatherRefreshLabel =
    weatherRefreshState === "loading"
      ? "Đang làm mới"
      : weatherRefreshState === "done"
        ? "Đã cập nhật"
        : weatherRefreshState === "error"
          ? "Lỗi kết nối"
          : "Làm mới";

  const showWeatherSearchDropdown = debouncedWeatherCityQuery.trim().length >= 2;
  const currentLangOption =
    HEADER_LANG_OPTIONS.find((item) => item.code === currentLang) || HEADER_LANG_OPTIONS[0];

  const headerClasses = [
    "header",
    isScrolled ? "header--scrolled" : "",
    isHeaderHidden ? "header--hidden" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const isWeatherOpen = openPopover === "weather";
  const isLangOpen = openPopover === "lang";
  const isThemeOpen = openPopover === "theme";
  const isNotifOpen = openPopover === "notif";
  const isProfileOpen = openPopover === "profile";

  const todayDetailHref = `/lich-ngay/${lunarAnchor.isoDate}`;

  const quickSearchModalNode = isQuickSearchOpen ? (
    <div
      className="quick-search"
      id="quick-search-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={quickSearchTitleId}
    >
      <div
        className="quick-search__backdrop"
        id="quick-search-backdrop"
        aria-hidden="true"
        onClick={closeQuickSearch}
      />
      <div ref={quickSearchDialogRef} role="document" tabIndex={-1} className="quick-search__dialog">
        <div className="quick-search__bar">
          <label htmlFor="quick-search-input" id={quickSearchTitleId} className="clock-page__sr-only">
            Tìm kiếm nhanh ngày tốt, năm, văn khấn, Kỳ Môn, Phi Tinh, Phong Thủy SIM và Kinh Dịch
          </label>
          <img
            src="/assets/icons/search.svg"
            alt=""
            aria-hidden="true"
            className="quick-search__bar-icon"
          />
          <input
            ref={quickSearchInputRef}
            id="quick-search-input"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleQuickSearchKeyDown}
            placeholder="Gõ ngày (21/12), năm (2027), văn khấn, SIM, Kỳ Môn, Phi Tinh, Kinh Dịch..."
            autoComplete="off"
            spellCheck={false}
            className="quick-search__input"
          />
          <button
            type="button"
            id="quick-search-close"
            className="quick-search__close"
            onClick={closeQuickSearch}
            aria-label="Đóng hộp tìm kiếm nhanh"
            title="Đóng (Esc)"
          >
            Esc
          </button>
        </div>

        <div className="quick-search__body">
          {groupedSearchResults.length === 0 ? (
            <p className="quick-search__empty">
              Không tìm thấy kết quả khớp &ldquo;{searchQuery}&rdquo;. Thử gõ ngày{" "}
              <b>29/12</b>, năm <b>2027</b>, <b>Văn khấn</b>, <b>Kỳ Môn</b> hoặc{" "}
              <b>Phong Thủy SIM</b>.
            </p>
          ) : (
            <div
              className="quick-search__list"
              id="quick-search-results"
              role="listbox"
              aria-label="Kết quả tìm kiếm nhanh"
            >
              {groupedSearchResults.map((grp) => (
                <div key={grp.name}>
                  <div className="quick-search__group-label">{grp.name}</div>
                  {grp.entries.map(({ item, flatIdx }) => {
                    const isActive = flatIdx === activeSearchIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={`quick-search__item${isActive ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveSearchIdx(flatIdx)}
                        onClick={() => executeQuickSearchItem(item)}
                      >
                        <span className="quick-search__item-main">
                          <strong className="quick-search__item-title">{item.title}</strong>
                          <span className="quick-search__item-sub">{item.sub}</span>
                        </span>
                        <span className="quick-search__item-meta">
                          {item.badge ? (
                            <span className="quick-search__item-badge">{item.badge}</span>
                          ) : null}
                          <span className="quick-search__item-arrow" aria-hidden="true">
                            →
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <footer className="quick-search__foot">
          <span className="quick-search__hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd> Di chuyển
          </span>
          <span className="quick-search__hint">
            <kbd>Enter</kbd> Mở nhanh
          </span>
          <span className="quick-search__hint">
            <kbd>Esc</kbd> Đóng
          </span>
        </footer>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div
        id="header-dropdown-backdrop"
        className={`header-backdrop${openPopover ? " is-active" : ""}`}
        aria-hidden="true"
        onClick={closePopovers}
      />

      <header id="header" className={headerClasses}>
        <div className="container header__outer">
          <div className="header__container">
          <div className="header__left">
            <div className="header__logo logo">
              <Link
                to="/"
                className="header__logo-link"
                aria-label="Lịch Phong Thủy - Trang chủ"
                title="Về trang chủ Lịch Phong Thủy"
              >
                <img
                  src="/assets/icons/logo.svg"
                  alt="Lịch Phong Thủy - Trang chủ"
                  width="39"
                  height="42"
                  className="header__logo-img"
                />
              </Link>
            </div>

            <div className="header__widget">
              <button
                type="button"
                id="widget-trigger-btn"
                className={`header__widget-btn${effectiveConverterOpen ? " is-active" : ""}`}
                aria-label="Mở tiện ích đổi ngày Âm Dương nhanh"
                aria-haspopup="dialog"
                aria-expanded={effectiveConverterOpen}
                aria-controls="converter-modal"
                title="Mở hộp thoại quy đổi ngày Âm Dương"
                onClick={handleOpenConverter}
              >
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="header__widget-icon icon"
                />
                <span className="header__widget-label">Đổi Âm/Dương</span>
              </button>
            </div>
          </div>

          <div ref={popoverClusterRef} className="header__right">
            {/* Cụm Ngày Dương + Đồng hồ giây thời gian thực + Thời tiết Open-Meteo */}
            <div
              className="header__datetime-wrapper"
              id="header-datetime-pill"
              role="group"
              aria-label="Thời gian và thời tiết hiện tại"
              style={
                orbitDelaySec !== null
                  ? { "--orbit-delay": `${orbitDelaySec}s` }
                  : undefined
              }
            >
              <div className="header__date-group">
                <img
                  src="/assets/icons/calendar.svg"
                  alt=""
                  aria-hidden="true"
                  className="header__date-icon icon"
                />
                <time
                  dateTime={displayIsoDate}
                  className="header__date-text"
                  id="current-date"
                >
                  {displayDateText}
                </time>
              </div>

              <div className="header__time-group">
                <img
                  src="/assets/icons/clock.svg"
                  alt=""
                  aria-hidden="true"
                  className="header__time-icon icon"
                />
                <time
                  dateTime={displayTimeText}
                  className="header__time-text"
                  id="current-time"
                >
                  <span>{displayHourMinText}</span>
                  <span className="header__time-seconds">:{displaySecondText}</span>
                </time>
              </div>

              <div
                className="header__weather-group"
                id="header-weather-root"
                data-severity={weatherAlert.severity}
                data-wx-kind={weatherWmo.kind || undefined}
              >
                <div
                  ref={weatherDropdownRef}
                  className={`header__weather-details js-header-dropdown${
                    isWeatherOpen ? " is-open" : ""
                  }`}
                  id="header-weather-dropdown"
                  {...(isWeatherOpen ? { open: true } : {})}
                >
                  <button
                    type="button"
                    className={`header__weather-summary${
                      weatherData ? " has-bento-tooltip" : ""
                    }`}
                    id="header-weather-trigger"
                    aria-label={
                      weatherData
                        ? `${weatherData.cityName}: ${Math.round(weatherData.temp)}°C, ${weatherWmo.label}, ${weatherAlert.pill}. Bấm để xem chi tiết.`
                        : "Xem dự báo thời tiết, tia UV và chất lượng không khí"
                    }
                    aria-haspopup="dialog"
                    aria-expanded={isWeatherOpen}
                    aria-controls="header-weather-popover"
                    title={
                      weatherData ? undefined : "Dự báo thời tiết, UV & AQI hôm nay"
                    }
                    onMouseEnter={() => {
                      if (weatherToastText) setWeatherToastText("");
                    }}
                    onClick={() => togglePopover("weather")}
                  >
                    <span className="header__weather-icon-wrap">
                      <img
                        src={weatherIconSrc}
                        alt=""
                        aria-hidden="true"
                        className="header__weather-icon"
                        id="header-weather-icon"
                      />
                      {weatherAlert.severity !== "ok" ? (
                        <span
                          className="header__weather-dot"
                          id="header-weather-dot"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>
                    <span className="header__weather-temp" id="header-weather-temp">
                      {weatherTempShort}
                    </span>

                    {weatherData ? (
                      <span
                        id="header-weather-tooltip"
                        className="bento-tooltip"
                        role="tooltip"
                      >
                        <strong className="bento-tooltip__title">
                          <span>
                            {weatherData.cityName} • {Math.round(weatherData.temp)}°C (
                            {weatherWmo.label})
                          </span>
                        </strong>
                        <span className="bento-tooltip__desc">
                          {weatherAlert.pill} • UV{" "}
                          {weatherData.uvIndex != null
                            ? Number(weatherData.uvIndex).toFixed(1)
                            : "--"}{" "}
                          • AQI{" "}
                          {weatherData.usAqi != null
                            ? Math.round(weatherData.usAqi)
                            : "--"}{" "}
                          • Mưa {Math.round(weatherData.rainProb)}%
                        </span>
                        <span className="bento-tooltip__tag">
                          <span>Bấm để xem chi tiết &amp; đổi thành phố</span>
                          <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                        </span>
                      </span>
                    ) : null}
                  </button>

                  {isWeatherOpen ? (
                    <div
                      className="header__weather-popover"
                      id="header-weather-popover"
                      role="region"
                      aria-label="Chi tiết thời tiết, tia UV và chất lượng không khí"
                    >
                      <header className="header__weather-head">
                        <div className="header__weather-place">
                          <strong className="header__weather-city" id="header-weather-city">
                            {weatherData?.cityName || weatherCity.name}
                          </strong>
                          <span className="header__weather-desc" id="header-weather-desc">
                            {weatherErrorDesc || weatherWmo.label}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="header__weather-gps-btn"
                          id="header-weather-gps-btn"
                          disabled={isLocatingGps}
                          onClick={handleWeatherGps}
                          title="Định vị thời tiết tại vị trí hiện tại"
                        >
                          <span>{isLocatingGps ? "Đang định vị..." : "Vị trí tôi"}</span>
                        </button>
                      </header>

                      <div className="header__weather-hero">
                        <div className="header__weather-hero-main">
                          <img
                            src={weatherIconSrc}
                            alt=""
                            aria-hidden="true"
                            className="header__weather-hero-icon"
                            id="header-weather-hero-icon"
                          />
                          <div>
                            <strong
                              className="header__weather-hero-temp"
                              id="header-weather-hero-temp"
                            >
                              {weatherHeroTemp}
                            </strong>
                            <span
                              className="header__weather-feels"
                              id="header-weather-feels"
                            >
                              {weatherFeelsText}
                            </span>
                          </div>
                        </div>
                        <span
                          className="header__weather-status-pill"
                          id="header-weather-status-pill"
                        >
                          {weatherAlert.pill}
                        </span>
                      </div>

                      <div className="header__weather-metrics">
                        <div className="header__weather-metric">
                          <span className="header__weather-metric-head">
                            <img
                              src="/assets/icons/weather/wx-metric-rain.svg"
                              alt=""
                              aria-hidden="true"
                              className="header__weather-metric-icon"
                            />
                            <span>Khả năng mưa</span>
                          </span>
                          <strong id="header-weather-rain">{weatherRainText}</strong>
                        </div>
                        <div className="header__weather-metric">
                          <span className="header__weather-metric-head">
                            <img
                              src="/assets/icons/weather/wx-metric-uv.svg"
                              alt=""
                              aria-hidden="true"
                              className="header__weather-metric-icon"
                            />
                            <span>Chỉ số UV</span>
                          </span>
                          <strong id="header-weather-uv">{weatherUvText}</strong>
                        </div>
                        <div className="header__weather-metric">
                          <span className="header__weather-metric-head">
                            <img
                              src="/assets/icons/weather/wx-metric-aqi.svg"
                              alt=""
                              aria-hidden="true"
                              className="header__weather-metric-icon"
                            />
                            <span>AQI / PM2.5</span>
                          </span>
                          <strong id="header-weather-aqi">{weatherAqiText}</strong>
                        </div>
                        <div className="header__weather-metric">
                          <span className="header__weather-metric-head">
                            <img
                              src="/assets/icons/weather/wx-metric-wind.svg"
                              alt=""
                              aria-hidden="true"
                              className="header__weather-metric-icon"
                            />
                            <span>Độ ẩm / Gió</span>
                          </span>
                          <strong id="header-weather-wind">{weatherWindText}</strong>
                        </div>
                      </div>

                      <p className="header__weather-advice" id="header-weather-advice">
                        {weatherAlert.advice}
                      </p>

                      <div className="header__weather-picker">
                        <div className="header__weather-search">
                          <img
                            src="/assets/icons/search.svg"
                            alt=""
                            aria-hidden="true"
                            className="header__weather-search-icon"
                          />
                          <label
                            htmlFor="header-weather-search-input"
                            className="clock-page__sr-only"
                          >
                            Tìm kiếm thành phố trên toàn thế giới
                          </label>
                          <input
                            type="search"
                            id="header-weather-search-input"
                            className="header__weather-search-input"
                            placeholder="Tìm thành phố bất kỳ (VD: Huế, Tokyo, Paris)..."
                            autoComplete="off"
                            spellCheck={false}
                            value={weatherCityQuery}
                            onChange={(event) => setWeatherCityQuery(event.target.value)}
                          />
                          {showWeatherSearchDropdown ? (
                            <ul
                              className="header__weather-search-results"
                              id="header-weather-search-results"
                              role="listbox"
                              aria-label="Gợi ý thành phố"
                            >
                              {weatherSearchState.loading ? (
                                <li className="header__weather-search-empty">
                                  Đang tìm &ldquo;{debouncedWeatherCityQuery.trim()}&rdquo;...
                                </li>
                              ) : weatherSearchState.error ? (
                                <li className="header__weather-search-empty">
                                  Lỗi kết nối dịch vụ tìm kiếm địa điểm
                                </li>
                              ) : weatherSearchState.items.length === 0 ? (
                                <li className="header__weather-search-empty">
                                  Không tìm thấy địa điểm khớp &ldquo;
                                  {debouncedWeatherCityQuery.trim()}&rdquo;
                                </li>
                              ) : (
                                weatherSearchState.items.map((item) => (
                                  <li key={`${item.id}-${item.name}`} role="none">
                                    <button
                                      type="button"
                                      role="option"
                                      aria-selected={false}
                                      className="header__weather-search-item"
                                      onClick={() =>
                                        selectWeatherCity(item, { forceRefresh: true })
                                      }
                                    >
                                      <strong>{item.name}</strong>
                                      <span>{item.subLabel}</span>
                                    </button>
                                  </li>
                                ))
                              )}
                            </ul>
                          ) : null}
                        </div>

                        <div
                          className="segmented-control segmented-control--sm segmented-control--pill header__weather-region-tabs"
                          id="header-weather-region-tabs"
                          role="tablist"
                          aria-label="Chọn khu vực thành phố"
                          style={{
                            "--seg-count": 2,
                            "--seg-index": activeWeatherRegion === "intl" ? 1 : 0,
                          }}
                        >
                          <button
                            type="button"
                            role="tab"
                            className={`segmented-control__item${
                              activeWeatherRegion === "vn" ? " is-active" : ""
                            }`}
                            aria-selected={activeWeatherRegion === "vn"}
                            onClick={() => setActiveWeatherRegion("vn")}
                          >
                            <span>Việt Nam</span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            className={`segmented-control__item${
                              activeWeatherRegion === "intl" ? " is-active" : ""
                            }`}
                            aria-selected={activeWeatherRegion === "intl"}
                            onClick={() => setActiveWeatherRegion("intl")}
                          >
                            <span>Quốc tế</span>
                          </button>
                        </div>

                        <div
                          className="header__weather-cities"
                          id="header-weather-cities"
                          role="group"
                          aria-label="Chọn nhanh thành phố"
                        >
                          {(WEATHER_REGIONS[activeWeatherRegion] || WEATHER_REGIONS.vn).map(
                            (cityItem) => {
                              const isCurrentCity =
                                (weatherData?.cityId || weatherCity.id) === cityItem.id;
                              return (
                                <button
                                  key={cityItem.id}
                                  type="button"
                                  className={`header__weather-city-chip${
                                    isCurrentCity ? " is-active" : ""
                                  }`}
                                  title={cityItem.name}
                                  onClick={() =>
                                    selectWeatherCity(cityItem, { forceRefresh: false })
                                  }
                                >
                                  {cityItem.shortName || cityItem.name}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <footer className="header__weather-foot">
                        <span id="header-weather-updated">{weatherUpdatedText}</span>
                        <button
                          type="button"
                          className={`header__weather-refresh${
                            weatherRefreshState === "loading"
                              ? " is-loading"
                              : weatherRefreshState === "done"
                                ? " is-done"
                                : weatherRefreshState === "error"
                                  ? " is-error"
                                  : ""
                          }`}
                          id="header-weather-refresh-btn"
                          disabled={weatherRefreshState === "loading"}
                          title="Làm mới dữ liệu thời tiết"
                          onClick={handleWeatherRefresh}
                        >
                          <span>{weatherRefreshLabel}</span>
                          <i
                            className={`header__weather-ico ${
                              weatherRefreshState === "done"
                                ? "header__weather-ico--check"
                                : "header__weather-ico--refresh"
                            }${weatherRefreshState === "loading" ? " is-spinning" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                      </footer>
                    </div>
                  ) : null}
                </div>

                {/* Micro-toast cảnh báo thời tiết chủ động */}
                {weatherToastText ? (
                  <div
                    className="header__weather-toast"
                    id="header-weather-toast"
                    role="status"
                    aria-live="polite"
                  >
                    <button
                      type="button"
                      className="header__weather-toast-body"
                      id="header-weather-toast-open"
                      onClick={() => {
                        setWeatherToastText("");
                        setOpenPopover("weather");
                      }}
                    >
                      <span className="header__weather-toast-dot" aria-hidden="true" />
                      <span className="header__weather-toast-text" id="header-weather-toast-text">
                        {weatherToastText}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="header__weather-toast-close"
                      id="header-weather-toast-close"
                      aria-label="Đóng thông báo thời tiết"
                      onClick={() => setWeatherToastText("")}
                    >
                      <i className="ui-ico ui-ico--close" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* 0. Nút Tìm kiếm nhanh (Ctrl + K) */}
            <button
              type="button"
              id="header-search-trigger"
              className="header__search-btn"
              aria-label="Mở tìm kiếm nhanh (Ctrl + K)"
              aria-haspopup="dialog"
              aria-expanded={isQuickSearchOpen}
              aria-controls="quick-search-modal"
              title="Tìm kiếm nhanh ngày tốt, văn khấn, SIM, Kỳ Môn, Phi Tinh, Kinh Dịch (Ctrl + K)"
              onClick={() => {
                setOpenPopover(null);
                setIsQuickSearchOpen(true);
              }}
            >
              <img
                src="/assets/icons/search.svg"
                alt=""
                aria-hidden="true"
                className="header__search-icon icon"
              />
              <kbd className="header__search-kbd" aria-hidden="true">
                Ctrl K
              </kbd>
            </button>

            {/* 1. Dropdown Ngôn ngữ (VN / EN / JP) */}
            <div className="header__lang-group">
              <div
                ref={langDropdownRef}
                className={`header__lang-details js-header-dropdown${
                  isLangOpen ? " is-open" : ""
                }`}
                id="header-lang-dropdown"
                {...(isLangOpen ? { open: true } : {})}
              >
                <button
                  type="button"
                  className="header__lang-summary"
                  aria-haspopup="menu"
                  aria-expanded={isLangOpen}
                  aria-controls="header-lang-list"
                  aria-label={`Chọn ngôn ngữ, hiện tại là ${currentLangOption.label}`}
                  title="Chuyển đổi ngôn ngữ hiển thị"
                  onClick={() => togglePopover("lang")}
                >
                  <img
                    src="/assets/icons/global.svg"
                    alt=""
                    aria-hidden="true"
                    className="header__lang-icon icon"
                  />
                  <span className="header__lang-current" id="header-lang-current">
                    {currentLangOption.label}
                  </span>
                  <img
                    src="/assets/icons/arrow-down.svg"
                    alt=""
                    aria-hidden="true"
                    className="header__lang-arrow icon"
                  />
                </button>

                {isLangOpen ? (
                  <ul className="header__lang-list" id="header-lang-list" role="menu">
                    {HEADER_LANG_OPTIONS.map((opt) => {
                      const isActive = opt.code === currentLang;
                      return (
                        <li key={opt.code} className="header__lang-item" role="none">
                          <button
                            type="button"
                            role="menuitem"
                            lang={opt.code}
                            data-lang={opt.code}
                            aria-current={isActive ? "true" : undefined}
                            title={opt.title}
                            className={`header__lang-link${
                              isActive ? " header__lang-link--active" : ""
                            }`}
                            onClick={() => handleSelectLanguage(opt.code)}
                          >
                            {opt.label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </div>

            {/* 2. Dropdown Theme Ngũ Hành dạng icon gọn + chọn Sáng/Tối bên trong */}
            <div className="header__theme-group">
              <div
                ref={themeDropdownRef}
                className={`header__theme-details js-header-dropdown${
                  isThemeOpen ? " is-open" : ""
                }`}
                id="header-theme-dropdown"
                {...(isThemeOpen ? { open: true } : {})}
              >
                <button
                  type="button"
                  className="header__theme-summary"
                  aria-haspopup="menu"
                  aria-expanded={isThemeOpen}
                  aria-controls="header-theme-list"
                  aria-label={`Chọn giao diện Ngũ hành (Hiện tại: ${activeElementMeta.label}, chế độ ${activeModeMeta.label})`}
                  title="Đổi giao diện theo 5 bản mệnh Ngũ Hành & Chế độ Sáng/Tối"
                  onClick={() => togglePopover("theme")}
                >
                  <img
                    src="/assets/icons/theme.svg"
                    alt=""
                    aria-hidden="true"
                    className="header__theme-icon icon"
                  />
                </button>

                {isThemeOpen ? (
                  <ul
                    className="header__theme-list"
                    id="header-theme-list"
                    role="menu"
                    aria-label="Chọn Theme Ngũ Hành và Chế độ Sáng Tối"
                  >
                    {elements.map((el) => {
                      const isActive = el.key === theme;
                      return (
                        <li key={el.key} className="header__theme-item" role="none">
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={isActive}
                            data-theme={el.key}
                            title={`Giao diện ${el.label}`}
                            className={`btn header__theme-btn has-el-icon-hover${
                              isActive ? " is-active" : ""
                            }`}
                            onClick={() => {
                              setTheme(el.key);
                              setOpenPopover(null);
                            }}
                          >
                            <img
                              src={el.icon}
                              alt=""
                              aria-hidden="true"
                              width="18"
                              height="18"
                              className="header__theme-icon el-icon"
                              data-element={el.key}
                              data-element-anim="hover"
                            />
                            <span>{el.shortLabel}</span>
                          </button>
                        </li>
                      );
                    })}

                    <li
                      role="separator"
                      aria-hidden="true"
                      style={{
                        height: "1px",
                        margin: "0.45rem 0.4rem",
                        backgroundColor: "var(--border-color)",
                      }}
                    />

                    {colorModes.map((modeItem) => {
                      const isModeActive = modeItem.key === colorMode;
                      const iconSrc =
                        modeItem.key === "dark"
                          ? "/assets/icons/dark.svg"
                          : modeItem.key === "light"
                            ? "/assets/icons/light.svg"
                            : resolvedColorMode === "dark"
                              ? "/assets/icons/dark.svg"
                              : "/assets/icons/light.svg";
                      return (
                        <li key={modeItem.key} className="header__theme-item" role="none">
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={isModeActive}
                            className={`btn header__theme-btn${
                              isModeActive ? " is-active" : ""
                            }`}
                            onClick={() => {
                              setColorMode(modeItem.key);
                              setOpenPopover(null);
                            }}
                          >
                            <img
                              src={iconSrc}
                              alt=""
                              aria-hidden="true"
                              width="18"
                              height="18"
                              className="icon"
                            />
                            <span>Nền: {modeItem.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </div>

            {/* 3. Chuông Thông Báo Thời Vận & Lịch Ăn Chay */}
            <div
              className="header__notif-group"
              id="header-notif-root"
              data-has-unread={unreadCount > 0 ? "true" : "false"}
            >
              <div
                ref={notifDropdownRef}
                className={`header__notif-details js-header-dropdown${
                  isNotifOpen ? " is-open" : ""
                }`}
                id="header-notif-dropdown"
                {...(isNotifOpen ? { open: true } : {})}
              >
                <button
                  type="button"
                  id="header-notif-trigger"
                  className="header__notif-summary"
                  aria-haspopup="dialog"
                  aria-expanded={isNotifOpen}
                  aria-controls="header-notif-popover"
                  aria-label={
                    unreadCount > 0
                      ? `Thông báo thời vận và lịch ăn chay (${unreadCount} tin mới)`
                      : "Thông báo thời vận và lịch ăn chay"
                  }
                  title="Nhắc nhở Bản mệnh, Giờ tốt xấu & Lịch ăn chay"
                  onClick={() => togglePopover("notif")}
                >
                  <img
                    src="/assets/icons/bell.svg"
                    alt=""
                    aria-hidden="true"
                    className="header__notif-icon icon"
                  />
                  {unreadCount > 0 ? (
                    <span
                      className="header__notif-badge"
                      id="header-notif-badge"
                      aria-live="polite"
                    >
                      {unreadCount}
                    </span>
                  ) : null}
                </button>

                {isNotifOpen ? (
                  <div
                    className="header__notif-popover"
                    id="header-notif-popover"
                    role="region"
                    aria-label="Danh sách nhắc nhở bản mệnh và ăn chay"
                  >
                    <header className="header__notif-head">
                      <div className="header__notif-title-wrap">
                        <strong className="header__notif-title">Trợ lý Bản mệnh</strong>
                        <span className="header__notif-sub" id="header-notif-summary-text">
                          Hôm nay &amp; Nhắc trước ngày mai
                        </span>
                      </div>
                      <Link
                        to="/ho-so?tab=thong-bao"
                        className="header__notif-settings"
                        title="Tùy chỉnh lịch ăn chay và mốc giờ nhắc"
                        onClick={closePopovers}
                      >
                        Cài đặt
                      </Link>
                    </header>

                    <div className="header__notif-list" id="header-notif-list" aria-live="polite">
                      {allNotifications.length === 0 ? (
                        <p className="header__notif-empty">
                          Chưa có lời nhắc mới cho hôm nay và ngày mai.
                        </p>
                      ) : (
                        allNotifications.map((item) => {
                          const isRead = readNotifIds.has(item.id);
                          return (
                            <article
                              key={item.id}
                              data-scope={item.scope}
                              className={`header__notif-item${isRead ? " is-read" : ""}`}
                            >
                              <div className="header__notif-item-top">
                                <span
                                  className={`header__notif-tag${
                                    item.scope === "tomorrow"
                                      ? " header__notif-tag--tomorrow"
                                      : ""
                                  }`}
                                >
                                  {item.tag}
                                </span>
                              </div>
                              <strong className="header__notif-item-title">{item.title}</strong>
                              <p className="header__notif-item-desc">{item.desc}</p>
                            </article>
                          );
                        })
                      )}
                    </div>

                    <footer className="header__notif-foot" id="header-notif-foot">
                      <div className="header__notif-actions">
                        <button
                          type="button"
                          className="header__notif-action-btn"
                          onClick={markAllNotificationsRead}
                          disabled={unreadCount === 0}
                        >
                          Đã ghi nhớ <i className="ui-ico ui-ico--check" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="header__notif-action-btn header__notif-action-btn--primary"
                          onClick={() => {
                            closePopovers();
                            navigate(todayDetailHref);
                          }}
                        >
                          Chi tiết hôm nay
                        </button>
                      </div>

                      <Link
                        to="/ho-so"
                        className="header__notif-profile-link"
                        onClick={closePopovers}
                      >
                        <span>Xem đầy đủ trên Hồ sơ</span>
                        <span aria-hidden="true">
                          <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                        </span>
                      </Link>
                    </footer>
                  </div>
                ) : null}
              </div>
            </div>

            {/* 4. Khu vực Tài khoản: Guest hoặc Profile Dropdown */}
            <div
              className="header__auth"
              id="header-auth-root"
              data-auth-state={isAuthenticated ? "authenticated" : "guest"}
            >
              {!isAuthenticated ? (
                <div className="header__auth-guest" id="header-auth-guest">
                  {showGuestSecondaryRegister ? (
                    <Link
                      to="/dang-ky"
                      className="btn header__auth-register"
                      data-auth-link="signup"
                      title="Tạo tài khoản mới miễn phí"
                    >
                      Đăng ký
                    </Link>
                  ) : null}
                  <Link
                    to={guestPrimaryAuthHref}
                    className="btn btn--login header__auth-btn"
                    data-auth-link={guestPrimaryAuthLinkKey}
                    aria-label={guestPrimaryAuthLabel}
                    title={guestPrimaryAuthTitle}
                  >
                    <span className="header__auth-icon-wrap" aria-hidden="true">
                      <HeaderUserSvg solid={false} />
                    </span>
                    <span className="header__auth-label">{guestPrimaryAuthLabel}</span>
                  </Link>
                </div>
              ) : (
                <div
                  ref={profileDropdownRef}
                  className={`header__profile-details js-header-dropdown${
                    isProfileOpen ? " is-open" : ""
                  }`}
                  id="header-auth-profile"
                  {...(isProfileOpen ? { open: true } : {})}
                >
                  <button
                    type="button"
                    id="header-profile-trigger"
                    className="header__profile-summary"
                    aria-haspopup="menu"
                    aria-expanded={isProfileOpen}
                    aria-controls="header-profile-popover"
                    aria-label={`Tài khoản ${user?.fullName || user?.email || "cá nhân"}`}
                    title="Tài khoản cá nhân & Cài đặt bản mệnh"
                    onClick={() => togglePopover("profile")}
                  >
                    <span className="header__profile-mobile-icon" aria-hidden="true">
                      <UserAvatar
                        user={user}
                        initials={userInitials}
                        className="header__profile-mobile-avatar"
                      />
                      <span className="header__auth-online-dot" />
                    </span>
                    <UserAvatar
                      user={user}
                      initials={userInitials}
                      className="header__profile-avatar"
                    />
                    <span className="header__profile-meta d-md-none">
                      <strong className="header__profile-name">
                        {user?.fullName || user?.email}
                      </strong>
                      <small className="header__profile-element">
                        {userElementMeta?.label || activeElementMeta.label}
                      </small>
                    </span>
                    <img
                      src="/assets/icons/arrow-down.svg"
                      alt=""
                      aria-hidden="true"
                      className="header__profile-arrow icon"
                    />
                  </button>

                  {isProfileOpen ? (
                    <div
                      className="header__profile-popover"
                      id="header-profile-popover"
                      role="menu"
                      aria-label="Bảng điều khiển tài khoản cá nhân"
                    >
                      <div className="header__profile-card">
                        <UserAvatar
                          user={user}
                          initials={userInitials}
                          className="header__profile-card-avatar"
                        />
                        <div className="header__profile-card-info">
                          <strong className="header__profile-card-name">
                            {user?.fullName || "Thành viên Lịch Phong Thủy"}
                          </strong>
                          <span className="header__profile-card-email">{user?.email}</span>
                          <span className="header__profile-card-badge">
                            Bản mệnh: {userElementMeta?.label || activeElementMeta.label}
                          </span>
                        </div>
                      </div>

                      <div className="header__profile-menu">
                        {isAdminUser(user) ? (
                          <Link
                            to="/admin"
                            role="menuitem"
                            data-admin-entry="header"
                            className="header__profile-link header__profile-link--admin"
                            onClick={closePopovers}
                          >
                            <img
                              src="/assets/icons/utilities.svg"
                              alt=""
                              aria-hidden="true"
                              className="icon"
                            />
                            <span>Quản trị hệ thống</span>
                            <span className="header__profile-admin-badge">Admin</span>
                          </Link>
                        ) : null}
                        <Link
                          to="/ho-so"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/ui/user.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Hồ sơ &amp; Bản mệnh của tôi</span>
                        </Link>
                        <Link
                          to="/ho-so?tab=nguoi-than"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/ui/users.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Danh sách Người thân</span>
                        </Link>
                        <Link
                          to="/ho-so?tab=lich-su"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/sparkle.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Lịch sử tra cứu đã lưu</span>
                        </Link>
                        <Link
                          to="/van-khan"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/calendarCheck.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Kho Văn Khấn Cổ Truyền</span>
                        </Link>
                        <Link
                          to="/ky-mon"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/ying-yang-2.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Bàn Kỳ Môn Độn Giáp</span>
                        </Link>
                        <Link
                          to="/phi-tinh"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/phitinh/luoshu-grid.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Huyền Không Phi Tinh</span>
                        </Link>
                        <Link
                          to="/phong-thuy-sim"
                          role="menuitem"
                          className="header__profile-link"
                          onClick={closePopovers}
                        >
                          <img
                            src="/assets/icons/utilities.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Tra cứu Phong Thủy SIM</span>
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          className="header__profile-link"
                          aria-controls="converter-modal"
                          onClick={() => handleOpenConverter()}
                        >
                          <img
                            src="/assets/icons/calendar.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>
                            Đổi Ngày Âm <i className="ui-ico ui-ico--swap" aria-hidden="true" />{" "}
                            Dương
                          </span>
                        </button>
                      </div>

                      <div className="header__profile-foot">
                        <button
                          type="button"
                          role="menuitem"
                          className="header__profile-logout"
                          onClick={handleLogout}
                        >
                          <img
                            src="/assets/icons/ui/logout.svg"
                            alt=""
                            aria-hidden="true"
                            className="icon"
                          />
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* 5. Nút Hamburger Mobile */}
            <button
              type="button"
              id="burger-btn"
              className={`header__burger${isSidebarOpen ? " is-active" : ""}`}
              aria-label={isSidebarOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              aria-expanded={isSidebarOpen}
              aria-controls="calendar-sidebar"
              title="Mở menu điều hướng"
              onClick={() => {
                setOpenPopover(null);
                onToggleSidebar?.();
              }}
            >
              <span className="header__burger-bar" aria-hidden="true" />
              <span className="header__burger-bar" aria-hidden="true" />
              <span className="header__burger-bar" aria-hidden="true" />
            </button>
          </div>
        </div>
        </div>
      </header>

      {/* Fallback ConverterModal nội bộ nếu Header được render độc lập không truyền onOpenConverter */}
      {typeof onOpenConverter !== "function" && typeof onOpenDaySummary !== "function" ? (
        <ConverterModal
          open={internalConverterOpen}
          onClose={() => setInternalConverterOpen(false)}
          initialDate={referenceDate}
        />
      ) : null}

      {quickSearchModalNode
        ? typeof document !== "undefined"
          ? createPortal(quickSearchModalNode, document.body)
          : quickSearchModalNode
        : null}
    </>
  );
}

export default Header;
