"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import {
  ArticleTtsBar,
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { MAX_YEAR, MIN_YEAR } from "../utils/calendarUtils.js";
import { pad } from "../utils/utilCore.js";
import BentoDatePickerGroup from "./BentoDatePickerGroup.jsx";
import {
  NUM_ELEMENT_LABEL_VN,
  NUM_GROUP_FILTERS,
  NUMEROLOGY_CARDS,
  PYTHAGORAS_GRID_LAYOUT,
  computeDailyEnergyNumber,
  computeNumerologyProfile,
  filterNumerologyCards,
  getGridTooltipEdgeClass,
  getNumerologyCardSafe,
} from "../utils/divinationUtils.js";

const MONTH_OPTIONS = buildMonthPickerOptions();

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: MIN_YEAR, maxYear: MAX_YEAR });

function parseUserBirthDate(user) {
  const raw = String(user?.birthDate || user?.birthdate || "").trim();
  const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
    return { day, month, year };
  }
  return null;
}

/**
 * NumerologyPanel — Port 1:1 Mục 8 Thần Số Học Pythagoras (utilities.html + util-numerology.js + _util-numerology.scss):
 * - Subpanel 1 (`num-personal`):
 *   - Ngày sinh (BentoDatePickerGroup viewport-safe) + Họ tên tiếng Việt (tính Sứ Mệnh, Linh Hồn, Nhân Cách) + nút nạp nhanh từ Hồ sơ bản mệnh nếu đã đăng nhập.
 *   - Hero thẻ bài 2:3 (bấm phóng to Lightbox) + Số Chủ Đạo, Thái Độ, 3 Chu kỳ cá nhân, Biểu đồ Ngày sinh 3x3 & 8 Mũi tên, 4 Đỉnh cao cuộc đời.
 *   - Kho tra cứu 60 lá bài Thần Số Học (tìm kiếm không dấu, lọc nhóm, mở luận giải chi tiết trong BentoModal — không link chết `.html`).
 * - Subpanel 2 (`num-calendar`):
 *   - Lịch con số năng lượng theo tháng dùng BentoPicker Tháng / Năm + liên kết thẳng `/lich-ngay/YYYY-MM-DD`.
 */
export function NumerologyPanel({
  activeSub = "num-personal",
  anchorParts,
  onOpenDetailModal,
  onOpenLightbox,
}) {
  const { user, isAuthenticated } = useAuth();
  const profileBirth = useMemo(() => parseUserBirthDate(user), [user]);
  const profileName = String(user?.fullName || "").trim();
  const canQuickFillProfile = Boolean(isAuthenticated && (profileBirth || profileName));

  // Trạng thái subpanel 1 (SSR-safe mặc định khớp bản gốc: 13/01/1987)
  const [birthDate, setBirthDate] = useState({ day: 13, month: 1, year: 1987 });
  const [fullName, setFullName] = useState("");
  const [heroImgMissing, setHeroImgMissing] = useState(false);

  // Bộ lọc kho 60 lá
  const [catalogSearch, setCatalogSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState("all");

  // Trạng thái subpanel 2 (Lịch con số năng lượng theo tháng — neo SSR-safe từ anchorParts)
  const [calYear, setCalYear] = useState(() => Number(anchorParts?.year) || 2026);
  const [calMonth, setCalMonth] = useState(() => Number(anchorParts?.month) || 12);
  const [calDay, setCalDay] = useState(() => Number(anchorParts?.day) || 30);

  useEffect(() => {
    setHeroImgMissing(false);
  }, [birthDate.day, birthDate.month, birthDate.year]);

  const profile = useMemo(
    () =>
      computeNumerologyProfile({
        day: birthDate.day,
        month: birthDate.month,
        year: birthDate.year,
        fullName,
        anchorParts,
      }),
    [birthDate.day, birthDate.month, birthDate.year, fullName, anchorParts]
  );

  const heroCard = profile.lifePathCard;
  const heroNumStr = pad(heroCard.number);

  const openCardModal = useCallback(
    (card, rolePrefix = "") => {
      if (!card || !onOpenDetailModal) return;
      const numStr = pad(card.number);
      const groupLabel = card.group?.label || "Thần Số Học";
      const elemLabel = NUM_ELEMENT_LABEL_VN[card.element] || "Nguyên tố";
      const lettersLabel =
        Array.isArray(card.letters) && card.letters.length
          ? `Chữ cái: ${card.letters.join(", ")}`
          : "";

      onOpenDetailModal({
        category: `Thần Số Học Pythagoras • ${groupLabel}`,
        title: rolePrefix
          ? `${rolePrefix} • Số ${numStr} (${card.title})`
          : `Số ${numStr} • ${card.title} (${card.archetype})`,
        visual: {
          iconSrc: card.imgUrl,
          fallbackSrc: card.fallbackImgUrl,
          alt: card.artwork?.alt || card.title,
          imgClassName: "util-modal-card-img",
          label: `#${numStr} • ${card.label}`,
        },
        pills: [
          groupLabel,
          card.archetype,
          card.planet,
          elemLabel,
          `Số gốc ${card.root_number}`,
          lettersLabel,
        ].filter(Boolean),
        box1Title: "Năng lượng cốt lõi & Khai ý",
        desc: card.couplet?.opening
          ? `“${card.couplet.opening} — ${card.couplet.closing}”. ${card.description}`
          : card.description,
        box2Title: "Bài học trưởng thành & Ứng dụng",
        advice: card.lesson,
        enableTts: true,
      });
    },
    [onOpenDetailModal]
  );

  const openHeroLightbox = useCallback(() => {
    if (heroImgMissing || !heroCard || !onOpenLightbox) return;
    onOpenLightbox({
      src: heroCard.imgUrl,
      alt: heroCard.artwork?.alt || `Thẻ bài Số ${heroNumStr}`,
      caption: `Số ${heroNumStr} • ${heroCard.title} (${heroCard.archetype})`,
      reversed: false,
    });
  }, [heroImgMissing, heroCard, heroNumStr, onOpenLightbox]);

  const handleQuickFillProfile = () => {
    if (profileBirth) setBirthDate(profileBirth);
    if (profileName) setFullName(profileName);
  };

  const filteredCatalog = useMemo(
    () =>
      filterNumerologyCards(NUMEROLOGY_CARDS, {
        query: catalogSearch,
        group: activeGroup,
      }),
    [catalogSearch, activeGroup]
  );

  // Dữ liệu lưới lịch năng lượng tháng
  const calData = useMemo(() => {
    const maxDays = new Date(calYear, calMonth, 0).getDate();
    const safeDay = Math.min(Math.max(1, calDay), maxDays);
    const leading = (new Date(calYear, calMonth - 1, 1).getDay() + 6) % 7;
    const totalCells = Math.ceil((leading + maxDays) / 7) * 7;
    const cells = Array.from({ length: totalCells }, (_, i) => {
      const d = i - leading + 1;
      if (d < 1 || d > maxDays) return { empty: true, key: `empty-${i}` };
      const energy = computeDailyEnergyNumber(d, calMonth, calYear);
      return { empty: false, key: `day-${d}`, day: d, num: energy.num };
    });
    const selectedEnergy = computeDailyEnergyNumber(safeDay, calMonth, calYear);
    return { maxDays, safeDay, cells, selectedEnergy };
  }, [calYear, calMonth, calDay]);

  const selCard = calData.selectedEnergy.card;
  const selNum = calData.selectedEnergy.num;
  const selIso = `${calYear}-${pad(calMonth)}-${pad(calData.safeDay)}`;

  const dailyNarration = useMemo(
    () =>
      buildReadableNarration([
        `Con số năng lượng ngày ${pad(calData.safeDay)} tháng ${pad(calMonth)} năm ${calYear} là số ${selNum}: ${selCard.title}, nguyên mẫu ${selCard.archetype}.`,
        { heading: "Ý nghĩa năng lượng ngày", text: selCard.description },
        { heading: "Lời khuyên ứng dụng", text: selCard.lesson },
      ]),
    [calData.safeDay, calMonth, calYear, selNum, selCard.title, selCard.archetype, selCard.description, selCard.lesson]
  );

  const personalNarration = useMemo(() => {
    const cycleSummary = (profile.cycles || [])
      .map((c) => `${c.label} là số ${c.num}, ${c.card.title}`)
      .join(". ");
    const nameSummary = profile.nameIndices
      ? `Chỉ số họ tên gồm số Sứ Mệnh ${profile.nameIndices.destiny}, số Linh Hồn ${profile.nameIndices.soul}, số Nhân Cách ${profile.nameIndices.personality}, số Thái Độ ${profile.attitude}.`
      : `Số Thái Độ là ${profile.attitude}, số Ngày Sinh là ${profile.birthday}.`;
    const arrowSummary = [
      profile.strengthArrows.length
        ? `Các mũi tên nổi bật: ${profile.strengthArrows.join(", ")}.`
        : "",
      profile.emptyArrows.length
        ? `Các trục cần bồi đắp: ${profile.emptyArrows.join(", ")}.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    return buildReadableNarration([
      `Thần Số Học ngày sinh ${pad(birthDate.day)} tháng ${pad(birthDate.month)} năm ${birthDate.year}. Con số chủ đạo là số ${profile.lifePath}: ${heroCard.title}, nguyên mẫu ${heroCard.archetype}.`,
      { heading: "Năng lượng cốt lõi", text: heroCard.description },
      { heading: "Bài học trưởng thành", text: heroCard.lesson },
      { heading: "Chu kỳ cá nhân", text: cycleSummary },
      { heading: "Các chỉ số bổ trợ", text: nameSummary },
      arrowSummary ? { heading: "Biểu đồ ngày sinh", text: arrowSummary } : null,
    ]);
  }, [birthDate.day, birthDate.month, birthDate.year, profile, heroCard]);

  if (activeSub === "num-calendar") {

    return (
      <div className="util-subpanel" data-subpanel="num-calendar">
        <div className="util-card">
          <header className="util-card__head">
            <div>
              <h2 className="util-card__title">
                Tính Con Số Năng Lượng Của Ngày &amp; Lịch Tháng{" "}
                <span id="num-cal-month-title">
                  {pad(calMonth)}/{calYear}
                </span>
              </h2>
              <p className="util-card__sub">
                Chọn nhanh Tháng/Năm hoặc bấm bất kỳ ngày nào trên lịch để xem con số năng lượng
                Pythagoras
              </p>
            </div>

            <div className="util-num-cal-controls">
              <BentoPicker
                id="num-cal-month"
                value={calMonth}
                onChange={(m) => {
                  setCalMonth(Number(m));
                  setCalDay(1);
                }}
                options={MONTH_OPTIONS}
                variant="months"
                align="right"
                headerTitle="Chọn Tháng (1 – 12)"
                ariaLabel="Chọn tháng lịch năng lượng"
              />

              <BentoPicker
                id="num-cal-year"
                value={calYear}
                onChange={(y) => {
                  setCalYear(Number(y));
                  setCalDay(1);
                }}
                options={YEAR_OPTIONS}
                variant="years"
                align="right"
                searchable
                searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                renderSummary={() => formatYearCanChiSummary(calYear)}
                headerTitle={`Chọn Năm (${MIN_YEAR} – ${MAX_YEAR})`}
                ariaLabel="Chọn năm lịch năng lượng"
              />

              <button
                type="button"
                className="btn util-year-step__today"
                id="num-cal-today-month"
                onClick={() => {
                  setCalYear(Number(anchorParts?.year) || 2026);
                  setCalMonth(Number(anchorParts?.month) || 12);
                  setCalDay(Number(anchorParts?.day) || 30);
                }}
              >
                Tháng này
              </button>
              <span className="util-card__tag" id="num-cal-selected-badge">
                Ngày {pad(calData.safeDay)}/{pad(calMonth)}/{calYear} • Số {selNum}
              </span>
            </div>
          </header>

          <article className="util-date-result-banner" id="num-cal-detail-banner" aria-live="polite">
            <div className="util-date-result-banner__main">
              <span className="util-date-result-banner__tag" id="num-day-tag">
                Con số năng lượng của ngày {pad(calData.safeDay)}/{pad(calMonth)}/{calYear} là: Số{" "}
                {selNum}
              </span>
              <h3 className="util-date-result-banner__solar" id="num-day-title">
                Số {pad(selNum)} • {selCard.title} ({selCard.archetype})
              </h3>
              <p className="util-date-result-banner__lunar" id="num-day-meaning">
                {selCard.description} {selCard.lesson}
              </p>
              <ArticleTtsBar
                compact
                title={`Năng lượng ngày ${pad(calData.safeDay)}/${pad(calMonth)}/${calYear} • Số ${selNum}`}
                text={dailyNarration}
                label="Nghe luận giải thẻ bài"
                sourceKey={`num-calendar-${selIso}-${selNum}`}
              />
            </div>
            <div className="util-date-result-banner__actions">
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={() =>
                  openCardModal(
                    selCard,
                    `Năng lượng ngày ${pad(calData.safeDay)}/${pad(calMonth)}/${calYear}`
                  )
                }
              >
                Xem thẻ Số {pad(selNum)}
              </button>
              <Link
                to={`/lich-ngay/${selIso}`}
                className="btn util-btn util-btn--primary"
                id="num-day-link"
              >
                <span>Xem chi tiết ngày</span>
                <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
              </Link>
            </div>
          </article>

          <div className="month-cal__weekdays" role="row">
            <span className="month-cal__weekday" role="columnheader">
              Hai
            </span>
            <span className="month-cal__weekday" role="columnheader">
              Ba
            </span>
            <span className="month-cal__weekday" role="columnheader">
              Tư
            </span>
            <span className="month-cal__weekday" role="columnheader">
              Năm
            </span>
            <span className="month-cal__weekday" role="columnheader">
              Sáu
            </span>
            <span className="month-cal__weekday month-cal__weekday--sat" role="columnheader">
              Bảy
            </span>
            <span className="month-cal__weekday month-cal__weekday--sun" role="columnheader">
              CN
            </span>
          </div>

          <div className="util-num-month-grid" id="num-month-grid">
            {calData.cells.map((cell) =>
              cell.empty ? (
                <div key={cell.key} className="util-num-day-cell is-muted" aria-hidden="true">
                  <small>—</small>
                  <strong>•</strong>
                </div>
              ) : (
                <button
                  key={cell.key}
                  type="button"
                  className={`util-num-day-cell${cell.day === calData.safeDay ? " is-active" : ""}`}
                  aria-pressed={cell.day === calData.safeDay}
                  aria-label={`Ngày ${cell.day} tháng ${calMonth}, con số năng lượng ${cell.num}`}
                  onClick={() => setCalDay(cell.day)}
                >
                  <small>
                    {cell.day}/{calMonth}
                  </small>
                  <strong>{cell.num}</strong>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== SUBPANEL 1: CON SỐ CHỦ ĐẠO, HỌ TÊN, BIỂU ĐỒ 3x3 & 60 LÁ ====================
  const nameIndices = profile.nameIndices;
  const coreNameBoxes = nameIndices
    ? [
        {
          key: "destiny",
          label: "Số Sứ Mệnh (Họ tên)",
          num: nameIndices.destiny,
          card: getNumerologyCardSafe(nameIndices.destiny),
        },
        {
          key: "soul",
          label: "Số Linh Hồn (Nguyên âm)",
          num: nameIndices.soul,
          card: getNumerologyCardSafe(nameIndices.soul),
        },
        {
          key: "personality",
          label: "Số Nhân Cách (Phụ âm)",
          num: nameIndices.personality,
          card: getNumerologyCardSafe(nameIndices.personality),
        },
        {
          key: "attitude",
          label: "Số Thái Độ (Ngày + Tháng)",
          num: profile.attitude,
          card: getNumerologyCardSafe(profile.attitude),
        },
      ]
    : [
        {
          key: "attitude",
          label: "Số Thái Độ (Ngày + Tháng)",
          num: profile.attitude,
          card: getNumerologyCardSafe(profile.attitude),
        },
        {
          key: "birthday",
          label: "Số Ngày Sinh (Năng khiếu)",
          num: profile.birthday,
          card: getNumerologyCardSafe(profile.birthday),
        },
      ];

  return (
    <div className="util-subpanel" data-subpanel="num-personal">
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              Con Số Chủ Đạo (Đường Đời) &amp; Biểu Đồ Ngày Sinh 3x3
            </h2>
            <p className="util-card__sub">
              Chọn ngày sinh Dương lịch (và nhập thêm Họ tên để tính Sứ Mệnh – Linh Hồn – Nhân
              Cách); bấm vào lá bài hoặc từng ô số để mở luận giải Pythagoras
            </p>
          </div>

          <div className="util-num-head-controls">
            <BentoDatePickerGroup
              idPrefix="num-birth"
              value={birthDate}
              onChange={setBirthDate}
            />
            {canQuickFillProfile ? (
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={handleQuickFillProfile}
                title="Nạp nhanh Họ tên và Ngày sinh từ Hồ sơ bản mệnh đã đăng nhập"
              >
                <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                <span>Nạp từ Hồ sơ</span>
              </button>
            ) : null}
          </div>
        </header>

        {/* Thanh nhập Họ tên tiếng Việt tùy chọn (quy đổi dấu & nguyên âm/phụ âm chuẩn Pythagoras) */}
        <div className="util-num-name-bar">
          <div className="util-num-name-bar__field">
            <label htmlFor="num-fullname-input" className="util-field__label">
              Họ và tên khai sinh (tùy chọn — tính Sứ Mệnh, Linh Hồn &amp; Nhân Cách)
            </label>
            <input
              type="text"
              id="num-fullname-input"
              className="util-field__input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Minh Anh (nhập có dấu tiếng Việt đầy đủ)"
              autoComplete="name"
            />
          </div>
          {nameIndices ? (
            <span className="util-card__tag">
              Quy đổi: {nameIndices.normalizedName} ({nameIndices.letterCount} chữ cái)
            </span>
          ) : (
            <span className="util-num-name-bar__hint">
              Hỗ trợ đủ bảng chữ cái tiếng Việt (A=1..I=9, Đ→D, nhận diện nguyên âm Y theo âm tiết)
            </span>
          )}
        </div>

        <div className="row util-page__spotlight-row">
          <div className="col-7 col-lg-12 util-page__col">
            <article className="util-num-hero" aria-live="polite">
              <div className="util-num-hero__showcase">
                <figure
                  className={`util-num-hero__card-poster${
                    heroImgMissing ? " is-img-missing" : ""
                  }`}
                  id="num-hero-card-poster"
                  role="button"
                  tabIndex={0}
                  aria-haspopup="dialog"
                  aria-label={`Phóng to thẻ bài Số ${heroNumStr} - ${heroCard.title}`}
                  title="Bấm hoặc nhấn Enter để phóng to ảnh lá bài"
                  onClick={openHeroLightbox}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openHeroLightbox();
                    }
                  }}
                >
                  {!heroImgMissing ? (
                    <img
                      id="num-hero-card-img"
                      src={heroCard.imgUrl}
                      alt={
                        heroCard.artwork?.alt ||
                        `Thẻ bài Thần Số Học Số ${heroNumStr} - ${heroCard.title}`
                      }
                      width={800}
                      height={1200}
                      decoding="async"
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fbApplied) {
                          e.currentTarget.dataset.fbApplied = "1";
                          e.currentTarget.src = heroCard.fallbackImgUrl;
                          return;
                        }
                        setHeroImgMissing(true);
                      }}
                    />
                  ) : null}
                  <div className="util-num-card__fallback" aria-hidden="true">
                    <span className="util-num-card__fallback-roman">{heroCard.label}</span>
                    <strong className="util-num-card__fallback-num">{heroNumStr}</strong>
                    <span className="util-num-card__fallback-title">{heroCard.title}</span>
                    <small>{heroCard.archetype}</small>
                  </div>
                  <span className="util-num-hero__card-badge" id="num-lifepath-number">
                    {heroNumStr}
                  </span>
                  <figcaption className="util-ic-poster__zoom" aria-hidden="true">
                    <i className="util-ico util-ico--sm util-ico--search" />
                    <span>Phóng to</span>
                  </figcaption>
                </figure>

                <div className="util-num-hero__main">
                  <span className="util-num-hero__eyebrow" id="num-lifepath-formula">
                    Ngày sinh: {pad(birthDate.day)}/{pad(birthDate.month)}/{birthDate.year} (Tổng:{" "}
                    {profile.rawSum} → Số Chủ Đạo {profile.lifePath})
                  </span>
                  <h3 className="util-num-hero__title" id="num-lifepath-title">
                    Số {heroNumStr} • {heroCard.title} ({heroCard.archetype})
                  </h3>

                  <div className="util-num-hero__pills" id="num-hero-pills">
                    <span className="util-num-hero__pill util-num-hero__pill--accent">
                      {heroCard.group?.label || "Đường Đời"}
                    </span>
                    <span className="util-num-hero__pill">{heroCard.planet}</span>
                    <span className="util-num-hero__pill">
                      {NUM_ELEMENT_LABEL_VN[heroCard.element] || "Nguyên tố"}
                    </span>
                    {(heroCard.keywords || []).slice(0, 3).map((kw) => (
                      <span key={kw} className="util-num-hero__pill">
                        {kw}
                      </span>
                    ))}
                  </div>

                  <p className="util-num-hero__desc" id="num-lifepath-desc">
                    {heroCard.description} {heroCard.lesson}
                  </p>

                  <div className="util-num-hero__actions">
                    <button
                      type="button"
                      className="btn util-btn util-btn--sm util-btn--primary"
                      id="num-hero-detail-btn"
                      onClick={() => openCardModal(heroCard, "Con Số Chủ Đạo")}
                    >
                      <span>Xem chi tiết lá số</span>
                      <i
                        className="util-ico util-ico--sm util-ico--arrow-right"
                        aria-hidden="true"
                      />
                    </button>
                    {profile.rawCompoundCard ? (
                      <button
                        type="button"
                        className="btn util-btn util-btn--sm util-btn--outline"
                        id="num-hero-compound-btn"
                        onClick={() =>
                          openCardModal(
                            profile.rawCompoundCard,
                            `${profile.rawCompoundCard.group?.label || "Số Hợp"} gốc`
                          )
                        }
                      >
                        <span>
                          {profile.rawCompoundCard.group?.label || "Số Hợp"} gốc #
                          {pad(profile.rawCompoundCard.number)} • {profile.rawCompoundCard.title}
                        </span>
                        <i
                          className="util-ico util-ico--sm util-ico--arrow-up-right"
                          aria-hidden="true"
                        />
                      </button>
                    ) : null}
                  </div>

                  <ArticleTtsBar
                    compact
                    title={`Số Chủ Đạo ${heroNumStr} • ${heroCard.title}`}
                    text={personalNarration}
                    label="Nghe luận giải thẻ bài"
                    sourceKey={`num-personal-${birthDate.year}-${birthDate.month}-${birthDate.day}-${fullName.trim()}`}
                  />
                </div>
              </div>

              {/* 3 Chu kỳ cá nhân */}
              <div className="util-num-Cycles-grid" id="num-cycles-grid">
                {profile.cycles.map((c, idx) => {
                  const edgeCls = getGridTooltipEdgeClass(idx, 3);
                  return (
                    <article
                      key={c.key}
                      className={`util-num-cycle-box has-bento-tooltip${edgeCls}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${c.label}: Số ${c.num}, ${c.card.title}`}
                      onClick={() => openCardModal(c.card, c.label)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openCardModal(c.card, c.label);
                        }
                      }}
                    >
                      <span>{c.label}</span>
                      <strong>Số {c.num}</strong>
                      <small>
                        {c.card.title} • {c.card.archetype}
                      </small>
                      <span className="bento-tooltip" role="tooltip">
                        <strong className="bento-tooltip__title">
                          {c.label}: Số {c.num} ({c.card.title})
                        </strong>
                        <span className="bento-tooltip__desc">{c.card.description}</span>
                        <span className="bento-tooltip__hint">Bấm để mở thẻ bài &amp; giải nghĩa</span>
                      </span>
                    </article>
                  );
                })}
              </div>
            </article>
          </div>

          <div className="col-5 col-lg-12 util-page__col">
            <div className="util-birth-chart-box">
              <h3 className="util-section-subtitle">
                Biểu Đồ Ngày Sinh 3x3 (Bấm vào từng ô để xem ý nghĩa)
              </h3>
              <div className="util-pythagoras-grid" id="num-pythagoras-grid">
                {PYTHAGORAS_GRID_LAYOUT.map(([num, label], idx) => {
                  const valStr = profile.digitCounts[num] || "—";
                  const hasVal = Boolean(profile.digitCounts[num]);
                  const cCard = getNumerologyCardSafe(num);
                  const edgeCls = getGridTooltipEdgeClass(idx, 3);
                  return (
                    <div
                      key={num}
                      className={`util-pythagoras-cell${
                        hasVal ? " has-val" : ""
                      } has-bento-tooltip${edgeCls}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`Ô số ${num} (${label}): ${hasVal ? valStr : "Đang khuyết"}`}
                      onClick={() => openCardModal(cCard, `Ô số ${num} (${label})`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openCardModal(cCard, `Ô số ${num} (${label})`);
                        }
                      }}
                    >
                      <small>
                        Ô số {num} ({label})
                      </small>
                      <strong>{valStr}</strong>
                      <span className="bento-tooltip" role="tooltip">
                        <strong className="bento-tooltip__title">
                          Ô số {num} ({label}):{" "}
                          {hasVal ? `Xuất hiện ${valStr.length} lần` : "Đang khuyết"}
                        </strong>
                        <span className="bento-tooltip__desc">{cCard.description}</span>
                        <span className="bento-tooltip__hint">
                          Bấm để mở thẻ bài Số {num} ({cCard.title})
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="util-birth-chart-box__note" id="num-arrows-note">
                {profile.strengthArrows.length > 0 || profile.emptyArrows.length > 0 ? (
                  <span className="util-num-arrows">
                    {profile.strengthArrows.map((txt) => (
                      <span
                        key={`strong-${txt}`}
                        className="util-num-arrow-pill util-num-arrow-pill--strong"
                      >
                        <i
                          className="util-ico util-ico--sm util-ico--check-circle"
                          aria-hidden="true"
                        />
                        <span>Mũi tên {txt}</span>
                      </span>
                    ))}
                    {profile.emptyArrows.map((txt) => (
                      <span
                        key={`empty-${txt}`}
                        className="util-num-arrow-pill util-num-arrow-pill--empty"
                      >
                        <i
                          className="util-ico util-ico--sm util-ico--alert-triangle"
                          aria-hidden="true"
                        />
                        <span>{txt}</span>
                      </span>
                    ))}
                  </span>
                ) : (
                  "Biểu đồ phân bổ khá hài hòa — không có trục 3 số bị trống hoàn toàn. Bấm vào từng ô để xem chi tiết."
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Hàng bổ trợ: Chỉ số Họ Tên (Sứ Mệnh / Linh Hồn / Nhân Cách / Thái Độ) + 4 Đỉnh Cao Cuộc Đời */}
        <div className="util-num-extras-grid">
          <section className="util-num-extra-card" aria-label="Các chỉ số cốt lõi">
            <h3 className="util-section-subtitle">
              {nameIndices
                ? "Chỉ Số Cốt Lõi Theo Họ Tên & Thái Độ"
                : "Chỉ Số Thái Độ & Năng Khiếu Ngày Sinh"}
            </h3>
            <div className="util-num-indices-grid">
              {coreNameBoxes.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="util-num-cycle-box"
                  onClick={() => openCardModal(item.card, item.label)}
                >
                  <span>{item.label}</span>
                  <strong>Số {item.num}</strong>
                  <small>
                    {item.card.title} • {item.card.archetype}
                  </small>
                </button>
              ))}
            </div>
          </section>

          <section className="util-num-extra-card" aria-label="4 Đỉnh cao cuộc đời Pythagoras">
            <h3 className="util-section-subtitle">4 Đỉnh Cao Cuộc Đời (Kim Tự Tháp Pythagoras)</h3>
            <div className="util-num-pinnacles-grid">
              {profile.pinnacles.map((p) => (
                <button
                  key={p.index}
                  type="button"
                  className="util-num-cycle-box"
                  onClick={() =>
                    openCardModal(p.card, `Đỉnh cao ${p.index} (${p.age} tuổi • Năm ${p.year})`)
                  }
                >
                  <span>
                    Đỉnh {p.index} • {p.age} tuổi ({p.year})
                  </span>
                  <strong>Số {p.num}</strong>
                  <small>{p.card.title}</small>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* KHO TRA CỨU 60 LÁ BÀI THẦN SỐ HỌC */}
        <section className="util-num-catalog" aria-labelledby="num-catalog-heading">
          <header className="util-card__head">
            <div>
              <h3 className="util-card__title" id="num-catalog-heading">
                Kho Tra Cứu 60 Lá Bài Thần Số Học Pythagoras
              </h3>
              <p className="util-card__sub">
                Rê chuột xem nhanh ý nghĩa từng con số, bấm vào lá bài để mở hộp thoại giải mã chi
                tiết
              </p>
            </div>
            <span className="util-card__tag" id="num-catalog-count">
              {filteredCatalog.length} / {NUMEROLOGY_CARDS.length} lá
            </span>
          </header>

          <div className="util-num-catalog__tools">
            <div className="util-search-wrap">
              <label htmlFor="num-catalog-search" className="util-sr-only">
                Tìm kiếm trong 60 lá Thần Số Học
              </label>
              <input
                type="search"
                id="num-catalog-search"
                className="util-field__input"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Tìm theo số (1-60), tên lá, chữ cái, hành tinh..."
              />
            </div>

            <div
              className="util-num-filters"
              id="num-catalog-filters"
              role="group"
              aria-label="Lọc 60 lá Thần Số Học theo nhóm"
            >
              {NUM_GROUP_FILTERS.map((opt) => {
                const active = activeGroup === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`util-num-filter-btn${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setActiveGroup(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="util-num-catalog-grid" id="num-catalog-grid">
            {filteredCatalog.length === 0 ? (
              <div className="util-catalog-empty">
                <p>Không tìm thấy lá bài Thần Số Học nào khớp bộ lọc hiện tại.</p>
                <button
                  type="button"
                  className="btn util-btn util-btn--outline util-btn--sm"
                  onClick={() => {
                    setCatalogSearch("");
                    setActiveGroup("all");
                  }}
                >
                  Đặt lại bộ lọc (60 lá)
                </button>
              </div>
            ) : (
              filteredCatalog.map((c, idx) => {
                const numStr = pad(c.number);
                const gCode = c.group?.code || "compound";
                const gLabel = c.group?.label || "Số Hợp";
                const isCurrent = c.number === profile.lifePath;
                const edgeCls = getGridTooltipEdgeClass(idx, 4);
                const tipDesc = c.couplet?.opening
                  ? `“${c.couplet.opening} — ${c.couplet.closing}”. ${c.description}`
                  : c.description || c.lesson || "";

                return (
                  <article
                    key={c.number}
                    className={`util-num-card has-bento-tooltip has-bento-tooltip--delayed${edgeCls}${
                      isCurrent ? " is-current-highlight" : ""
                    }`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Số ${numStr} ${c.title} (${gLabel})`}
                    onClick={() => openCardModal(c)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openCardModal(c);
                      }
                    }}
                  >
                    <div className="util-num-card__thumb">
                      <img
                        src={c.imgUrl}
                        alt={c.artwork?.alt || `Lá bài ${c.title}`}
                        width={800}
                        height={1200}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fbApplied) {
                            e.currentTarget.dataset.fbApplied = "1";
                            e.currentTarget.src = c.fallbackImgUrl;
                            return;
                          }
                          e.currentTarget.hidden = true;
                          e.currentTarget
                            .closest(".util-num-card__thumb")
                            ?.classList.add("is-img-missing");
                        }}
                      />
                      <div className="util-num-card__fallback" aria-hidden="true">
                        <span className="util-num-card__fallback-roman">{c.label}</span>
                        <strong className="util-num-card__fallback-num">{numStr}</strong>
                        <span className="util-num-card__fallback-title">{c.title}</span>
                        <small>{c.archetype}</small>
                      </div>
                    </div>

                    <div className="util-num-card__body">
                      <div className="util-num-card__meta">
                        <span className="util-num-card__num">
                          #{numStr} • {c.label}
                        </span>
                        <span className="util-num-card__group-tag" data-group-code={gCode}>
                          {gLabel}
                        </span>
                      </div>
                      <strong className="util-num-card__title">{c.title}</strong>
                      <span className="util-num-card__sub">
                        {c.archetype} • {c.planet}
                      </span>
                    </div>

                    <span className="bento-tooltip" role="tooltip">
                      <strong className="bento-tooltip__title">
                        #{numStr} {c.title} • {gLabel}
                      </strong>
                      <span className="bento-tooltip__desc">{tipDesc}</span>
                      <span className="bento-tooltip__hint">Bấm để mở hộp thoại giải mã</span>
                    </span>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default NumerologyPanel;
