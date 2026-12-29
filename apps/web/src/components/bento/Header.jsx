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
import { useDebounce } from "@/hooks/useDebounce.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";
import UserAvatar from "@/components/common/UserAvatar.jsx";
import {
  getDayLunarSnapshot,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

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

/**
 * Sinh danh sách thông báo thời vận Deterministic (0ms) từ LunarEngine cho Hôm nay (T-0) & Ngày mai (T-1).
 */
export function buildDeterministicLunarNotifications(baseDate = new Date()) {
  const todayParts = getVietnamDateParts(baseDate);
  // 02:00 UTC của ngày kế tiếp tương ứng đúng 09:00 sáng GMT+7, tránh lệch múi giờ hệ điều hành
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
    group: "Phân hệ Huyền học",
    title: "Lịch Vạn Niên Hôm Nay",
    sub: "Âm Dương lịch GMT+7, Tứ Trụ hiện thời, Giờ Hoàng Đạo & Hướng Cát Thần",
    badge: "Trang chủ",
    to: "/",
    keywords: "lich hom nay am lich duong lich tiet khi gio hoang dao",
  },
  {
    id: "nav-sim",
    group: "Phân hệ Huyền học",
    title: "Tra cứu Phong Thủy SIM",
    sub: "Bát Cực Linh Số, Dụng Thần Bát Tự, Quẻ Mai Hoa & 80 Linh Động Số",
    badge: "Lạc Thư",
    to: "/phong-thuy-sim",
    keywords: "sim so dien thoai bat cuc linh so que mai hoa dung than",
  },
  {
    id: "nav-kymon",
    group: "Phân hệ Huyền học",
    title: "Kỳ Môn Độn Giáp",
    sub: "Thời Gia Chuyển Bàn Sách Bổ Pháp, Ký Khôn Nhị Cung & 10 Dụng Thần sự việc",
    badge: "Kỳ Môn",
    to: "/ky-mon",
    keywords: "ky mon don giap sach bo phap la ban 24 son",
  },
  {
    id: "nav-phitinh",
    group: "Phân hệ Huyền học",
    title: "Huyền Không Phi Tinh",
    sub: "Tinh bàn Thời Không Niên/Nguyệt/Nhật/Thời & Tinh bàn Nhà ở Vận 1–9",
    badge: "Phi Tinh",
    to: "/phi-tinh",
    keywords: "huyen khong phi tinh cuu tinh van 9 nha o 24 son",
  },
  {
    id: "nav-lich-thang",
    group: "Tra cứu Văn hóa & Lịch pháp",
    title: "Lịch Tháng Âm Dương (Lịch Vạn Niên)",
    sub: "Lưới lịch 7 cột Thứ 2 – Chủ Nhật, Ngày Hoàng Đạo, Mùng 1 & Rằm, Tiết Khí GMT+7",
    badge: "Lịch Tháng",
    to: "/lich-thang",
    keywords: "lich thang am duong lich van nien ngay hoang dao mung 1 ram tiet khi",
  },
  {
    id: "nav-lich-ngay",
    group: "Tra cứu Văn hóa & Lịch pháp",
    title: "Lịch Ngày Âm Dương Chi Tiết",
    sub: "Tra cứu Can Chi, Nạp Âm, Tiết Khí, Trực, Giờ Hoàng Đạo & Hướng Cát Thần theo ngày",
    badge: "GMT+7",
    to: "/lich-ngay",
    keywords: "lich ngay am duong chi tiet gio hoang dao truc tiet khi",
  },
  {
    id: "nav-kinh-dich",
    group: "Tra cứu Văn hóa & Lịch pháp",
    title: "64 Quẻ Kinh Dịch Chu Dịch",
    sub: "Tra cứu tượng 6 hào, Thượng Hạ quái, Thoán từ, Đại tượng và lời khuyên ứng dụng",
    badge: "64 Quẻ",
    to: "/kinh-dich",
    keywords: "64 que kinh dich chu dich thoan tu dai tuong que mai hoa",
  },
  {
    id: "nav-van-khan",
    group: "Tra cứu Văn hóa & Lịch pháp",
    title: "Văn Khấn Cổ Truyền Việt Nam",
    sub: "Bài khấn Mùng 1, Ngày Rằm, Thần Tài, Lễ Tết, Khai Trương, Nhập Trạch & Gia Tiên",
    badge: "Văn Khấn",
    to: "/van-khan",
    keywords: "van khan co truyen mung 1 ngay ram than tai nhap trach khai truong",
  },
  {
    id: "nav-danh-nhan",
    group: "Tra cứu Văn hóa & Lịch pháp",
    title: "Danh Nhân Lịch Sử Việt Nam",
    sub: "Tiểu sử, năm sinh – năm mất, tranh thủy mặc tư liệu và các ngày kỷ niệm lịch sử",
    badge: "Danh Nhân",
    to: "/danh-nhan",
    keywords: "danh nhan lich su tieu su ngay nay nam xua nhan vat van hoa",
  },
  {
    id: "nav-profile",
    group: "Tài khoản & Cá nhân hóa",
    title: "Hồ sơ Bản mệnh & Gia đình",
    sub: "Quản lý ngày giờ sinh, Dụng Thần, lịch ăn chay và lá số đã lưu",
    badge: "Cá nhân",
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

/**
 * Header — Thanh Đảo Bento Sticky chuẩn Luxury Minimalist.
 * - Kế thừa 100% class BEM từ `_header.scss`, `_logo-header.scss` & `_quick-search.scss`.
 * - Gồm: Hamburger Mobile, Logo, Widget Lịch Âm 0ms, QuickSearch (Ctrl+K),
 *   Dropdown 5 Theme Ngũ Hành & Sáng/Tối, Chuông Thông báo Thời vận và Khu vực Auth/Profile.
 */
export function Header({
  isSidebarOpen = false,
  onToggleSidebar,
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
    cycleColorMode,
    resolvedColorMode,
    activeElementMeta,
    activeModeMeta,
    elements,
  } = useTheme();

  const { isAuthenticated, user, userInitials, userElementMeta, logout } = useAuth();

  const [isScrolled, setIsScrolled] = useState(false);
  const [openPopover, setOpenPopover] = useState(null); // "theme" | "notif" | "profile" | null
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const [readNotifIds, setReadNotifIds] = useState(() => new Set());

  const debouncedQuery = useDebounce(searchQuery, 120);

  const popoverClusterRef = useRef(null);
  const quickSearchDialogRef = useRef(null);
  const quickSearchInputRef = useRef(null);

  const [lunarAnchor, setLunarAnchor] = useState(() =>
    referenceDate ? getVietnamDateParts(referenceDate) : readSsrAnchoredVietnamParts()
  );

  useEffect(() => {
    if (referenceDate) {
      setLunarAnchor(getVietnamDateParts(referenceDate));
      return;
    }
    const liveParts = getVietnamDateParts();
    setLunarAnchor((prev) =>
      prev.isoDate === liveParts.isoDate && prev.hour === liveParts.hour ? prev : liveParts
    );
  }, [referenceDate]);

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
  }, [pathname]);

  // Theo dõi cuộn trang để nổi viền `.header--scrolled`
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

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

  useDismissibleLayer({
    open: Boolean(openPopover),
    onClose: closePopovers,
    containerRef: popoverClusterRef,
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

    const combined = [...QUICK_SEARCH_NAV_ITEMS, ...themeCommands, modeCommand];
    const keyword = normalizeText(debouncedQuery);
    if (!keyword) return combined;

    return combined.filter((item) => {
      const haystack = normalizeText(`${item.title} ${item.sub} ${item.keywords || ""}`);
      return haystack.includes(keyword);
    });
  }, [elements, theme, setTheme, activeModeMeta, cycleColorMode, debouncedQuery]);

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
    setOpenPopover((prev) => (prev === name ? null : name));
  };

  const handleLogout = async () => {
    setOpenPopover(null);
    await logout();
    navigate("/");
  };

  const widgetLabel = `Âm ${pad2(todaySnap.lunarDay)}/${pad2(todaySnap.lunarMonth)} • ${todaySnap.dayCanChi}`;

  const headerClasses = ["header", isScrolled ? "header--scrolled" : "", className]
    .filter(Boolean)
    .join(" ");

  const isThemeOpen = openPopover === "theme";
  const isNotifOpen = openPopover === "notif";
  const isProfileOpen = openPopover === "profile";

  const quickSearchModalNode = isQuickSearchOpen ? (
    <div className="quick-search">
      <div
        className="quick-search__backdrop"
        aria-hidden="true"
        onClick={closeQuickSearch}
      />
      <div
        ref={quickSearchDialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={quickSearchTitleId}
        tabIndex={-1}
        className="quick-search__dialog"
      >
        <div className="quick-search__bar">
          <img
            src="/assets/icons/search.svg"
            alt=""
            aria-hidden="true"
            className="quick-search__bar-icon"
          />
          <input
            ref={quickSearchInputRef}
            id={quickSearchTitleId}
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleQuickSearchKeyDown}
            placeholder="Tìm nhanh công cụ SIM, Kỳ Môn, Phi Tinh, đổi Ngũ Hành..."
            aria-label="Tìm kiếm nhanh công cụ và thao tác"
            className="quick-search__input"
          />
          <button
            type="button"
            className="quick-search__close"
            onClick={closeQuickSearch}
            aria-label="Đóng tìm kiếm nhanh"
          >
            ESC
          </button>
        </div>

        <div className="quick-search__body">
          {groupedSearchResults.length === 0 ? (
            <p className="quick-search__empty">
              Không tìm thấy công cụ phù hợp với từ khóa &ldquo;{searchQuery}&rdquo;.
            </p>
          ) : (
            <div className="quick-search__list" role="listbox" aria-label="Kết quả tìm kiếm nhanh">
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

        <div className="quick-search__foot">
          <span className="quick-search__hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd> Di chuyển
          </span>
          <span className="quick-search__hint">
            <kbd>Enter</kbd> Mở ngay
          </span>
          <span className="quick-search__hint">
            <kbd>Esc</kbd> Đóng
          </span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div
        className={`header-backdrop${openPopover ? " is-active" : ""}`}
        aria-hidden="true"
        onClick={closePopovers}
      />

      <header className={headerClasses}>
        <div className="container header__container">
          <div className="header__left">
            <button
              type="button"
              className={`header__burger${isSidebarOpen ? " is-active" : ""}`}
              aria-label={isSidebarOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              aria-expanded={isSidebarOpen}
              aria-controls="lpt-sidebar"
              onClick={() => onToggleSidebar?.()}
            >
              <span className="header__burger-bar" aria-hidden="true" />
              <span className="header__burger-bar" aria-hidden="true" />
              <span className="header__burger-bar" aria-hidden="true" />
            </button>

            <div className="header__logo">
              <Link to="/" className="header__logo-link" aria-label="Trang chủ Lịch Phong Thủy">
                <img
                  src="/assets/icons/logo.svg"
                  alt="Lịch Phong Thủy"
                  width="39"
                  height="42"
                  className="header__logo-img"
                />
              </Link>
            </div>

            {onOpenDaySummary ? (
              <div className="header__widget">
                <button
                  type="button"
                  className={`header__widget-btn${isDaySummaryOpen ? " is-active" : ""}`}
                  onClick={() => onOpenDaySummary(todaySnap)}
                  aria-label={`Thông tin nhanh hôm nay: ${widgetLabel}`}
                >
                  <img
                    src="/assets/icons/sparkle.svg"
                    alt=""
                    aria-hidden="true"
                    className="header__widget-icon"
                  />
                  <span className="header__widget-label">{widgetLabel}</span>
                </button>
              </div>
            ) : null}
          </div>

          <div ref={popoverClusterRef} className="header__right">
            <button
              type="button"
              className="header__search-btn"
              onClick={() => {
                setOpenPopover(null);
                setIsQuickSearchOpen(true);
              }}
              aria-label="Tìm kiếm nhanh công cụ (Ctrl + K)"
            >
              <img
                src="/assets/icons/search.svg"
                alt=""
                aria-hidden="true"
                className="header__search-icon icon"
              />
              <kbd className="header__search-kbd">Ctrl K</kbd>
            </button>

            {/* Dropdown 5 Theme Ngũ Hành & Chế độ Sáng / Tối */}
            <div className="header__theme-group">
              <div
                className="header__theme-details"
                {...(isThemeOpen ? { open: "" } : {})}
              >
                <button
                  type="button"
                  className="header__theme-summary"
                  aria-haspopup="menu"
                  aria-expanded={isThemeOpen}
                  aria-label={`Ngũ Hành ${activeElementMeta.label}, chế độ ${activeModeMeta.label}`}
                  onClick={() => togglePopover("theme")}
                >
                  <img
                    src={activeElementMeta.icon}
                    alt=""
                    aria-hidden="true"
                    width="18"
                    height="18"
                    className="header__theme-icon"
                  />
                  <span>
                    {activeElementMeta.shortLabel} • {activeModeMeta.shortLabel}
                  </span>
                </button>

                {isThemeOpen ? (
                  <div className="header__theme-list" role="menu" aria-label="Chọn Theme Ngũ Hành">
                    {elements.map((el) => {
                      const isActive = el.key === theme;
                      return (
                        <button
                          key={el.key}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isActive}
                          className={`header__theme-btn${isActive ? " is-active" : ""}`}
                          onClick={() => {
                            setTheme(el.key);
                            setOpenPopover(null);
                          }}
                        >
                          <img src={el.icon} alt="" aria-hidden="true" width="18" height="18" />
                          <span>{el.label}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      role="menuitem"
                      className="header__theme-btn"
                      onClick={() => cycleColorMode()}
                    >
                      <img
                        src={
                          resolvedColorMode === "dark"
                            ? "/assets/icons/dark.svg"
                            : "/assets/icons/light.svg"
                        }
                        alt=""
                        aria-hidden="true"
                        width="18"
                        height="18"
                        className="icon"
                      />
                      <span>Nền: {activeModeMeta.label} (Đổi)</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Chuông Thông báo Thời vận & Nhắc lịch Rằm / Mùng 1 */}
            <div
              className="header__notif-group"
              data-has-unread={unreadCount > 0 ? "true" : "false"}
            >
              <div
                className="header__notif-details"
                {...(isNotifOpen ? { open: "" } : {})}
              >
                <button
                  type="button"
                  className="header__notif-summary"
                  aria-haspopup="dialog"
                  aria-expanded={isNotifOpen}
                  aria-label={
                    unreadCount > 0
                      ? `Thông báo thời vận (${unreadCount} tin mới)`
                      : "Thông báo thời vận"
                  }
                  onClick={() => togglePopover("notif")}
                >
                  <img
                    src="/assets/icons/bell.svg"
                    alt=""
                    aria-hidden="true"
                    className="header__notif-icon icon"
                  />
                  {unreadCount > 0 ? (
                    <span className="header__notif-badge" aria-live="polite">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>

                {isNotifOpen ? (
                  <div
                    className="header__notif-popover"
                    role="dialog"
                    aria-label="Thông báo thời vận và nhắc lịch"
                  >
                    <div className="header__notif-head">
                      <div className="header__notif-title-wrap">
                        <strong className="header__notif-title">Nhắc Lịch &amp; Thời Vận</strong>
                        <span className="header__notif-sub">
                          Tính toán trực tiếp từ LunarEngine GMT+7
                        </span>
                      </div>
                      <Link
                        to="/ho-so"
                        className="header__notif-settings"
                        onClick={closePopovers}
                      >
                        Cài đặt
                      </Link>
                    </div>

                    <div className="header__notif-list">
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
                                    item.scope === "tomorrow" ? " header__notif-tag--tomorrow" : ""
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

                    <div className="header__notif-foot">
                      <div className="header__notif-actions">
                        <button
                          type="button"
                          className="header__notif-action-btn"
                          onClick={markAllNotificationsRead}
                          disabled={unreadCount === 0}
                        >
                          Đã đọc tất cả
                        </button>
                        <button
                          type="button"
                          className="header__notif-action-btn header__notif-action-btn--primary"
                          onClick={() => {
                            closePopovers();
                            onOpenDaySummary?.(todaySnap);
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
                        Đồng bộ nhắc lịch Rằm &amp; Mùng 1 qua Email →
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Cụm Tài khoản: Guest hoặc Profile Dropdown */}
            <div className="header__auth">
              {!isAuthenticated ? (
                <div className="header__auth-guest">
                  <Link
                    to="/dang-ky"
                    className="btn header__auth-register"
                    data-auth-link="signup"
                  >
                    Đăng ký
                  </Link>
                  <Link
                    to="/dang-nhap"
                    className="btn btn--login header__auth-btn"
                    data-auth-link="signin"
                  >
                    Đăng nhập
                  </Link>
                </div>
              ) : (
                <div
                  className="header__profile-details"
                  {...(isProfileOpen ? { open: "" } : {})}
                >
                  <button
                    type="button"
                    className="header__profile-summary"
                    aria-haspopup="menu"
                    aria-expanded={isProfileOpen}
                    aria-label={`Tài khoản ${user?.fullName || user?.email}`}
                    onClick={() => togglePopover("profile")}
                  >
                    <UserAvatar
                      user={user}
                      initials={userInitials}
                      className="header__profile-avatar"
                    />
                    <span className="header__profile-meta">
                      <strong className="header__profile-name">
                        {user?.fullName || user?.email}
                      </strong>
                      <span className="header__profile-element">
                        {userElementMeta?.label || activeElementMeta.label}
                      </span>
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
                      role="menu"
                      aria-label="Menu tài khoản cá nhân"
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
                            {user?.isVerified ? "Đã xác thực Email" : "Hồ sơ Bản mệnh v2"}
                          </span>
                        </div>
                      </div>

                      <div className="header__profile-menu">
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
                          <span>Hồ sơ Bản mệnh &amp; Người thân</span>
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
                      </div>

                      <div className="header__profile-foot">
                        <button
                          type="button"
                          role="menuitem"
                          className="header__profile-logout"
                          onClick={handleLogout}
                        >
                          <span>Đăng xuất tài khoản</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {quickSearchModalNode
        ? typeof document !== "undefined"
          ? createPortal(quickSearchModalNode, document.body)
          : quickSearchModalNode
        : null}
    </>
  );
}

export default Header;
