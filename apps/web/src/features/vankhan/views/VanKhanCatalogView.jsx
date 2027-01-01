"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import { SlidingPills } from "@/components/bento/index.js";
import { getYearCanChi } from "@/features/home/utils/homeCalendarUtils.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  LunarEngine,
  getVietnamDateParts,
} from "@/services/enginesClient.js";

const VK_PREFS_KEY = "feng_shui_vankhan_prefs_v1";
const MOBILE_BREAKPOINT_PX = 768;
const MOBILE_INITIAL_VISIBLE = 8;

function normalizeSearch(raw) {
  return String(raw || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function readStoredVanKhanPrefs() {
  if (typeof window === "undefined") {
    return { name: "", birth: "", address: "", favorites: [] };
  }
  try {
    const parsed = JSON.parse(window.localStorage.getItem(VK_PREFS_KEY) || "{}");
    return {
      name: typeof parsed?.name === "string" ? parsed.name.trim() : "",
      birth: typeof parsed?.birth === "string" ? parsed.birth.trim() : "",
      address: typeof parsed?.address === "string" ? parsed.address.trim() : "",
      favorites: Array.isArray(parsed?.favorites)
        ? parsed.favorites.filter((s) => typeof s === "string" && s.trim())
        : [],
    };
  } catch {
    return { name: "", birth: "", address: "", favorites: [] };
  }
}

function writeStoredVanKhanFavorites(nextFavorites) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.parse(window.localStorage.getItem(VK_PREFS_KEY) || "{}");
    const safeObj = raw && typeof raw === "object" ? raw : {};
    window.localStorage.setItem(
      VK_PREFS_KEY,
      JSON.stringify({
        ...safeObj,
        favorites: nextFavorites,
      })
    );
  } catch {
    // Bỏ qua khi trình duyệt khóa localStorage ở chế độ riêng tư
  }
}

function computeLunarFullLabelFromIso(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || "").trim());
  const sYear = match ? Number(match[1]) : 2026;
  const sMonth = match ? Number(match[2]) : 1;
  const sDay = match ? Number(match[3]) : 1;

  let lDay = sDay;
  let lMonth = sMonth;
  let lYear = sYear;
  let yearCanChi = getYearCanChi(sYear);

  try {
    const info = LunarEngine.getFullDayInfo(sDay, sMonth, sYear, 9);
    if (info?.lunarYear) {
      lDay = info.lunarDay;
      lMonth = Math.abs(info.lunarMonth);
      lYear = info.lunarYear;
      yearCanChi = info.yearCanChi || getYearCanChi(lYear);
    }
  } catch {
    // Fallback an toàn
  }

  return `${lDay <= 10 ? `Mùng ${lDay}` : `ngày ${lDay}`} tháng ${lMonth} năm ${yearCanChi} (${lYear})`;
}

function computeUserBirthCanChiLabel(rawBirthDate) {
  if (!rawBirthDate) return "";
  const isoPart = String(rawBirthDate).trim().slice(0, 10);
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(isoPart);
  if (!match) return "";

  const yy = Number(match[1]);
  const mm = Number(match[2]);
  const dd = Number(match[3]);
  if (!yy || !mm || !dd) return "";

  let lunarYear = yy;
  let canChi = getYearCanChi(yy);
  try {
    const info = LunarEngine.getFullDayInfo(dd, mm, yy, 9);
    if (info?.lunarYear) {
      lunarYear = info.lunarYear;
      canChi = info.yearCanChi || getYearCanChi(lunarYear);
    }
  } catch {
    // Fallback năm Dương
  }
  return `${canChi} (${lunarYear})`;
}

export function VanKhanCatalogView({
  categories = [],
  items = [],
  initialTodayIso = "2026-01-01",
  bottomSlot = null,
}) {
  const { isAuthenticated, user } = useAuth();

  const [hasMounted, setHasMounted] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isExpandedMobile, setIsExpandedMobile] = useState(false);
  const [todayIso, setTodayIso] = useState(initialTodayIso);
  const [activeCat, setActiveCat] = useState("all");
  const [favOnly, setFavOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [favorites, setFavorites] = useState([]);
  const [savedIdentity, setSavedIdentity] = useState({ name: "", birth: "" });

  useEffect(() => {
    const liveParts = getVietnamDateParts();
    if (liveParts?.isoDate) {
      setTodayIso(liveParts.isoDate);
    }
    const prefs = readStoredVanKhanPrefs();
    setFavorites(prefs.favorites);
    setSavedIdentity({ name: prefs.name, birth: prefs.birth });
    setHasMounted(true);

    if (typeof window === "undefined") return undefined;
    const syncViewport = () => {
      setIsMobileViewport(window.innerWidth < MOBILE_BREAKPOINT_PX);
    };
    syncViewport();

    const mql =
      typeof window.matchMedia === "function"
        ? window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 0.02}px)`)
        : null;
    if (mql) {
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", syncViewport);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(syncViewport);
      }
    }
    window.addEventListener("resize", syncViewport);

    return () => {
      if (mql) {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", syncViewport);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(syncViewport);
        }
      }
      window.removeEventListener("resize", syncViewport);
    };
  }, []);

  useEffect(() => {
    setIsExpandedMobile(false);
  }, [activeCat, favOnly, searchQuery]);

  const allCategories = useMemo(() => {
    const hasAll = categories.some((cat) => cat.id === "all");
    if (hasAll) return categories;
    return [{ id: "all", label: "Tất cả" }, ...categories];
  }, [categories]);

  const categoryPillOptions = useMemo(
    () =>
      allCategories.map((cat) => ({
        value: cat.id,
        label: cat.label,
      })),
    [allCategories]
  );

  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const handleToggleFavorite = useCallback((slug) => {
    if (!slug) return;
    setFavorites((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(slug)) {
        nextSet.delete(slug);
      } else {
        nextSet.add(slug);
      }
      const nextArr = Array.from(nextSet);
      writeStoredVanKhanFavorites(nextArr);
      return nextArr;
    });
  }, []);

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(searchQuery.trim());
    return items.filter((item) => {
      if (activeCat !== "all" && item.category !== activeCat) return false;
      if (favOnly && !favSet.has(item.slug)) return false;
      if (q) {
        const haystack = normalizeSearch(
          `${item.title || ""} ${item.shortDesc || ""} ${item.categoryLabel || ""} ${item.occasion || ""}`
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, activeCat, favOnly, favSet, searchQuery]);

  const canToggleMobileCollapse =
    isMobileViewport &&
    activeCat === "all" &&
    !favOnly &&
    !searchQuery.trim() &&
    filteredItems.length > MOBILE_INITIAL_VISIBLE;

  const visibleItems =
    canToggleMobileCollapse && !isExpandedMobile
      ? filteredItems.slice(0, MOBILE_INITIAL_VISIBLE)
      : filteredItems;

  const remainingMobileCount = Math.max(0, filteredItems.length - MOBILE_INITIAL_VISIBLE);

  const todayLunarFull = useMemo(
    () => computeLunarFullLabelFromIso(todayIso),
    [todayIso]
  );

  const authProfile = useMemo(() => {
    if (!hasMounted || !isAuthenticated || !user) {
      return null;
    }
    const fullName =
      savedIdentity.name ||
      String(user.fullName || user.name || "").trim() ||
      String(user.email || "").split("@")[0] ||
      "Tín chủ";
    const birthLabel =
      savedIdentity.birth || computeUserBirthCanChiLabel(user.birthDate);
    return {
      fullName,
      birthLabel,
    };
  }, [hasMounted, isAuthenticated, user, savedIdentity]);

  return (
    <div
      id="main-vankhan"
      className="vk-page"
      itemScope
      itemType="https://schema.org/CollectionPage"
    >
      <div className="container">
        {/* ==================== 1. BENTO HERO & TÌM KIẾM NHANH ==================== */}
        <section className="vk-hero" aria-label="Tìm kiếm và lọc kho văn khấn">
          <div className="vk-hero__bar">
            <div className="vk-hero__brand">
              <span className="vk-hero__badge">
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="vk-hero__badge-ico"
                />
                <span>Lễ Nghi Cổ Truyền • Tự Điền Tín Chủ</span>
              </span>
              <h1 className="vk-hero__title" itemProp="name">
                Kho <span>Văn Khấn Cổ Truyền</span> Việt Nam
              </h1>
              <p className="vk-hero__sub" itemProp="description">
                Đầy đủ bài khấn chuẩn mực quanh năm — tự động điền sẵn họ tên gia chủ, ngày Âm lịch
                hôm nay, kèm checklist sắm lễ và chế độ đọc giữ sáng màn hình.
              </p>
            </div>

            <div className="vk-search-box">
              <label htmlFor="vk-search-input" className="util-sr-only">
                Tìm kiếm bài văn khấn
              </label>
              <i className="vk-sym vk-sym--search" aria-hidden="true" />
              <input
                type="search"
                id="vk-search-input"
                className="vk-search-box__input"
                placeholder="Tìm nhanh: Mùng 1, Thần Tài, Nhập trạch, Cúng sao..."
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Dải thông tin tự điền nhanh + bộ lọc danh mục */}
          <div className="vk-hero__foot">
            <div className="vk-cat-wrap">
              <SlidingPills
                options={categoryPillOptions}
                value={activeCat}
                onChange={setActiveCat}
                size="sm"
                roleMode="tablist"
                ariaLabel="Nhóm bài văn khấn"
                idPrefix="vk-cat"
                className="vk-cat-bar"
              />
            </div>

            <div className="vk-hero__foot-actions">
              <span className="vk-hero__count" aria-live="polite">
                {visibleItems.length === filteredItems.length
                  ? `${filteredItems.length} bài khấn`
                  : `Hiển thị ${visibleItems.length} / ${filteredItems.length} bài`}
              </span>
              <button
                type="button"
                className={`vk-fav-filter${favOnly ? " is-active" : ""}`}
                id="vk-fav-only-btn"
                aria-pressed={favOnly}
                onClick={() => setFavOnly((prev) => !prev)}
              >
                <i className="vk-sym vk-sym--bookmark" aria-hidden="true" />
                <span>
                  Đã lưu (<strong id="vk-fav-count">{favorites.length}</strong>)
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* ==================== 2. DẢI ĐỒNG BỘ TÍN CHỦ HÔM NAY ==================== */}
        <section
          className="vk-autofill-strip"
          aria-label="Thông tin tín chủ tự động điền vào bài khấn"
        >
          <div className="vk-autofill-strip__info">
            <span className="vk-autofill-strip__dot" aria-hidden="true" />
            <p id="vk-autofill-summary">
              {authProfile ? (
                <>
                  Hôm nay: <strong>{todayLunarFull}</strong> • Đang tự điền sẵn tín chủ{" "}
                  <strong>{authProfile.fullName}</strong>
                  {authProfile.birthLabel ? ` (${authProfile.birthLabel})` : ""}.
                </>
              ) : (
                <>
                  Hôm nay: <strong>{todayLunarFull}</strong> • Mở bất kỳ bài khấn nào để tự điền
                  nhanh tên tín chủ &amp; địa chỉ.
                </>
              )}
            </p>
          </div>

          <NextLink
            href={authProfile ? "/ho-so" : "/dang-nhap"}
            className="vk-autofill-strip__link"
            id="vk-profile-sync-link"
          >
            <span>
              {authProfile ? "Cập nhật Hồ sơ" : "Đăng nhập để đồng bộ Hồ sơ"}
            </span>
            <i className="vk-sym vk-sym--arrow-right" aria-hidden="true" />
          </NextLink>
        </section>

        {/* ==================== 3. LƯỚI BENTO DANH SÁCH BÀI VĂN KHẤN ==================== */}
        <section className="vk-grid-section" aria-label="Danh sách bài văn khấn">
          <div className="vk-grid" id="vk-list-grid" aria-live="polite">
            {visibleItems.length === 0 ? (
              <div className="vk-empty">
                Không tìm thấy bài văn khấn phù hợp. Hãy thử từ khóa ngắn hơn hoặc bỏ lọc Đã lưu.
              </div>
            ) : (
              visibleItems.map((item) => {
                const isSaved = favSet.has(item.slug);
                const detailHref = `/van-khan/${item.slug}`;

                return (
                  <article key={item.slug} className="vk-item-card">
                    <div className="vk-item-card__top">
                      <span className="vk-item-card__cat">{item.categoryLabel}</span>
                      <button
                        type="button"
                        className={`vk-item-card__fav${isSaved ? " is-saved" : ""}`}
                        data-vk-fav={item.slug}
                        aria-pressed={isSaved}
                        aria-label={isSaved ? "Bỏ lưu bài khấn" : "Lưu bài khấn"}
                        title={isSaved ? "Đã lưu" : "Lưu bài khấn"}
                        onClick={() => handleToggleFavorite(item.slug)}
                      >
                        <i className="vk-sym vk-sym--bookmark" aria-hidden="true" />
                      </button>
                    </div>

                    <h2 className="vk-item-card__title">
                      <NextLink href={detailHref}>{item.title}</NextLink>
                    </h2>

                    <p className="vk-item-card__desc">{item.shortDesc}</p>

                    <div className="vk-item-card__foot">
                      <small>{item.occasion}</small>
                      <NextLink href={detailHref} className="vk-item-card__open">
                        <span>Đọc bài khấn</span>
                        <i className="vk-sym vk-sym--arrow-right" aria-hidden="true" />
                      </NextLink>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {canToggleMobileCollapse ? (
            <div className="vk-load-more">
              <button
                type="button"
                id="vk-toggle-more-btn"
                className="vk-load-more__btn"
                aria-expanded={isExpandedMobile}
                onClick={() => setIsExpandedMobile((prev) => !prev)}
              >
                {isExpandedMobile ? (
                  <span>Thu gọn còn {MOBILE_INITIAL_VISIBLE} bài đầu</span>
                ) : (
                  <span>
                    Xem thêm {remainingMobileCount} bài văn khấn ({MOBILE_INITIAL_VISIBLE} /{" "}
                    {filteredItems.length})
                  </span>
                )}
              </button>
            </div>
          ) : null}
        </section>

        {bottomSlot ? <div style={{ marginTop: "2.4rem" }}>{bottomSlot}</div> : null}
      </div>
    </div>
  );
}

export default VanKhanCatalogView;
