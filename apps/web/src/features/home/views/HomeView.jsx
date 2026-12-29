"use client";

import { useEffect, useMemo, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useThemeContext } from "@/hooks/useThemeContext.jsx";
import { checkApiHealth } from "@/services/httpClient.js";
import { ensureClientEnginesReady, getDayLunarSnapshot } from "@/services/enginesClient.js";

const FEATURE_CARDS = [
  {
    to: "/phong-thuy-sim",
    eyebrow: "Hệ Ngũ Hành Lạc Thư",
    title: "Tra cứu Phong Thủy SIM",
    desc: "Phân tích 4 tầng chuẩn xác: Bát Cực Linh Số (kẹp 0/5 & 24 chế hóa), Dụng Thần Bát Tự, Quẻ Mai Hoa và 80 Linh Động Số.",
    cta: "Mở không gian SIM",
  },
  {
    to: "/ky-mon",
    eyebrow: "Thời Gia Chuyển Bàn",
    title: "Kỳ Môn Độn Giáp",
    desc: "Định cục Sách Bổ Pháp theo kinh độ Mặt Trời GMT+7, Ký Khôn Nhị Cung, chấm điểm 8 Cửa và 10 Dụng Thần sự việc.",
    cta: "Mở bàn Kỳ Môn",
  },
  {
    to: "/phi-tinh",
    eyebrow: "Thẩm Thị Huyền Không",
    title: "Huyền Không Phi Tinh",
    desc: "Lập tinh bàn Thời Không (Niên • Nguyệt • Nhật • Thời) và Tinh Bàn Nhà Ở 24 Sơn hướng Vận 1–9 kết hợp Cung Phi.",
    cta: "Mở tinh bàn Phi Tinh",
  },
];

export function HomeView() {
  const { isAuthenticated, user } = useAuth();
  const {
    theme,
    setTheme,
    colorMode,
    setColorMode,
    resolvedColorMode,
    activeElementMeta,
    elements,
    colorModes,
  } = useThemeContext();

  const dayInfo = useMemo(() => getDayLunarSnapshot(new Date()), []);
  const [isAiOpen, setIsAiOpen] = useState(false);

  const [apiStatus, setApiStatus] = useState({
    state: "checking",
    label: "Đang kiểm tra kết nối apps/api...",
  });

  const [enginesReadyState, setEnginesReadyState] = useState("idle");

  useEffect(() => {
    const controller = new AbortController();

    checkApiHealth(controller.signal)
      .then((res) => {
        const dbStatus = res?.data?.database?.status || "ready";
        setApiStatus({
          state: "online",
          label: `API trực tuyến • DB: ${dbStatus}`,
        });
      })
      .catch((err) => {
        if (err?.code === "REQUEST_ABORTED" && controller.signal.aborted) {
          return;
        }
        setApiStatus({
          state: "offline",
          label: "Chế độ Client độc lập (bật dev:api :4000 để nối DB)",
        });
      });

    return () => controller.abort();
  }, []);

  const handleWarmupEngines = async () => {
    setEnginesReadyState("loading");
    try {
      await ensureClientEnginesReady();
      setEnginesReadyState("ready");
    } catch (_err) {
      setEnginesReadyState("error");
    }
  };

  const fortuneModifier =
    dayInfo.fortuneStatus === "good"
      ? "bento-surface__status--good"
      : dayInfo.fortuneStatus === "bad"
        ? "bento-surface__status--bad"
        : "bento-surface__status--info";

  return (
    <div className="container">
      <div className="bento-workspace">
        <section className="bento-workspace__hero-grid" aria-label="Tổng quan Lịch Vạn Niên hôm nay">
          <article className="bento-surface bento-surface--elevated">
            <div className="bento-surface__row">
              <span className="bento-surface__eyebrow">
                {dayInfo.bilingualWeekday} • Tiết {dayInfo.solarTerm}
              </span>
              <span className={`bento-surface__status ${fortuneModifier}`}>
                {dayInfo.fortuneLabel} • Trực {dayInfo.trucObj?.name}
              </span>
            </div>

            <h1 className="bento-surface__title">
              Dương lịch {String(dayInfo.sDay).padStart(2, "0")}/
              {String(dayInfo.sMonth).padStart(2, "0")}/{dayInfo.sYear} — Âm lịch{" "}
              {String(dayInfo.lunarDay).padStart(2, "0")}/
              {String(dayInfo.lunarMonth).padStart(2, "0")} ({dayInfo.yearCanChi})
            </h1>

            <p className="bento-surface__desc">
              {dayInfo.lunarMonthFullLabel} • Nạp âm ngày: <strong>{dayInfo.dayNapAm}</strong>. Mọi
              thông số lịch pháp được tính trực tiếp bằng <code>LunarEngine</code> chuẩn múi giờ
              Việt Nam GMT+7.
            </p>

            <div className="bento-surface__meta-grid">
              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Tứ Trụ Hiện Thời</span>
                <strong className="bento-surface__value">
                  {dayInfo.dayCanChi} • {dayInfo.monthCanChi}
                </strong>
                <span className="bento-surface__hint">
                  Năm {dayInfo.yearCanChi} ({dayInfo.yearNapAm})
                </span>
              </div>

              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Hướng Cát Thần</span>
                <strong className="bento-surface__value">
                  Hỷ Thần: {dayInfo.directions?.hy}
                </strong>
                <span className="bento-surface__hint">
                  Tài Thần: {dayInfo.directions?.tai}
                </span>
              </div>

              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Giờ Hoàng Đạo Trong Ngày</span>
                <strong className="bento-surface__value">6 khung giờ cát</strong>
                <span className="bento-surface__hint">{dayInfo.goodHoursStr}</span>
              </div>

              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Tuổi Hợp / Xung Ngày</span>
                <strong className="bento-surface__value">
                  Tam hợp: {dayInfo.ageHarmony?.tamHop}
                </strong>
                <span className="bento-surface__hint">
                  Lục hợp: {dayInfo.ageHarmony?.lucHop} • Xung: {dayInfo.ageHarmony?.xung}
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: "1.4rem",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "0.8rem",
              }}
            >
              <button
                type="button"
                className="ai-trigger-btn"
                onClick={() => setIsAiOpen(true)}
              >
                <span className="ai-trigger-btn__dot" aria-hidden="true" />
                <span>Hỏi AI luận sâu</span>
              </button>
              <Link to="/lich-thang" className="bento-surface__chip">
                Lịch Tháng {String(dayInfo.sMonth).padStart(2, "0")}/{dayInfo.sYear} →
              </Link>
            </div>

            <img
              src={`/assets/icons/zodiac/${dayInfo.zodiacFile}.svg`}
              alt=""
              aria-hidden="true"
              className="bento-surface__watermark"
            />
          </article>

          <aside className="bento-surface" aria-label="Bảng điều khiển Ngũ Hành và Kết nối hệ thống">
            <div className="bento-surface__row">
              <span className="bento-surface__eyebrow">Luxury Minimalist • SCSS 7-1</span>
              <span
                className={`bento-surface__status ${
                  apiStatus.state === "online"
                    ? "bento-surface__status--good"
                    : "bento-surface__status--info"
                }`}
              >
                {apiStatus.label}
              </span>
            </div>

            <h2 className="bento-surface__subtitle">
              Theme {activeElementMeta.label} ({resolvedColorMode === "dark" ? "Nền Tối" : "Nền Sáng"})
            </h2>
            <p className="bento-surface__desc">{activeElementMeta.desc}.</p>

            <div>
              <p className="bento-surface__label">1. Chọn 5 Theme Ngũ Hành</p>
              <div className="bento-surface__chips" style={{ marginTop: "0.8rem" }}>
                {elements.map((item) => {
                  const isActive = item.key === theme;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`bento-surface__chip${isActive ? " is-active" : ""}`}
                      aria-pressed={isActive}
                      onClick={() => setTheme(item.key)}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="bento-surface__label">2. Chế độ Sáng / Tối</p>
              <div className="bento-surface__chips" style={{ marginTop: "0.8rem" }}>
                {colorModes.map((modeItem) => {
                  const isActive = modeItem.key === colorMode;
                  return (
                    <button
                      key={modeItem.key}
                      type="button"
                      className={`bento-surface__chip${isActive ? " is-active" : ""}`}
                      aria-pressed={isActive}
                      onClick={() => setColorMode(modeItem.key)}
                    >
                      <span>{modeItem.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bento-surface__subcard">
              <span className="bento-surface__label">Shared Engines Browser Bundle</span>
              <span className="bento-surface__hint">
                {enginesReadyState === "ready"
                  ? "Đã nạp thành công dữ liệu JSON cho SimEngine, KyMonEngine & PhiTinhEngine."
                  : enginesReadyState === "error"
                    ? "Không thể nạp dữ liệu JSON."
                    : "LunarEngine đã chạy tức thời (0ms). Dữ liệu JSON lớn được tách chunk lazy-load."}
              </span>
              <div style={{ marginTop: "0.6rem" }}>
                <button
                  type="button"
                  className="bento-surface__chip"
                  onClick={handleWarmupEngines}
                  disabled={enginesReadyState === "loading" || enginesReadyState === "ready"}
                >
                  {enginesReadyState === "loading"
                    ? "Đang nạp chunk JSON..."
                    : enginesReadyState === "ready"
                      ? "Shared Engines: Sẵn sàng 100%"
                      : "Kiểm tra nạp Shared Engines"}
                </button>
              </div>
            </div>
          </aside>
        </section>

        <section className="bento-workspace__trio-grid" aria-label="Các phân hệ Huyền học chủ lực">
          {FEATURE_CARDS.map((card) => (
            <Link
              key={card.to}
              to={card.to}
              className="bento-surface bento-surface--interactive"
            >
              <span className="bento-surface__eyebrow">{card.eyebrow}</span>
              <h2 className="bento-surface__subtitle">{card.title}</h2>
              <p className="bento-surface__desc">{card.desc}</p>
              <span className="bento-surface__cta">
                <span>{card.cta}</span>
                <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </section>

        <section
          className="bento-workspace__trio-grid"
          aria-label="Kho tri thức Lịch pháp, Kinh Dịch và Văn Khấn"
        >
          <Link
            to={`/lich-ngay/${dayInfo.sYear}-${String(dayInfo.sMonth).padStart(2, "0")}-${String(
              dayInfo.sDay
            ).padStart(2, "0")}`}
            className="bento-surface bento-surface--interactive"
          >
            <span className="bento-surface__eyebrow">Lịch Pháp GMT+7</span>
            <h2 className="bento-surface__subtitle">Lịch Ngày Chi Tiết</h2>
            <p className="bento-surface__desc">
              Tra cứu sâu từng ngày Dương/Âm lịch, Can Chi Tam Trụ, Nạp Âm, 12 Trực, Giờ Hoàng Đạo
              và Hướng Cát Thần xuất hành.
            </p>
            <span className="bento-surface__cta">
              <span>Xem chi tiết ngày hôm nay</span>
              <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
            </span>
          </Link>

          <Link to="/kinh-dich" className="bento-surface bento-surface--interactive">
            <span className="bento-surface__eyebrow">Thượng Kinh • Hạ Kinh</span>
            <h2 className="bento-surface__subtitle">64 Quẻ Kinh Dịch</h2>
            <p className="bento-surface__desc">
              Hệ thống đầy đủ 64 quẻ Chu Dịch kèm hình tượng 6 hào, Thoán từ, Đại tượng và lời
              khuyên hành xử cân bằng, thực tế.
            </p>
            <span className="bento-surface__cta">
              <span>Tra cứu 64 Quẻ</span>
              <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
            </span>
          </Link>

          <Link to="/van-khan" className="bento-surface bento-surface--interactive">
            <span className="bento-surface__eyebrow">Văn Hóa Lễ Nghi</span>
            <h2 className="bento-surface__subtitle">Văn Khấn Cổ Truyền</h2>
            <p className="bento-surface__desc">
              Tuyển tập bài văn khấn Mùng 1, Ngày Rằm, Thần Tài, Lễ Tết, Khai Trương, Nhập Trạch kèm
              hướng dẫn sắm lễ giản dị, trang nghiêm.
            </p>
            <span className="bento-surface__cta">
              <span>Mở sổ Văn Khấn</span>
              <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
            </span>
          </Link>
        </section>
      </div>

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="bazi"
        contextTitle={`Thời vận ngày ${String(dayInfo.sDay).padStart(2, "0")}/${String(dayInfo.sMonth).padStart(2, "0")}/${dayInfo.sYear} (${dayInfo.dayCanChi})`}
        contextSummary={`Âm lịch ${String(dayInfo.lunarDay).padStart(2, "0")}/${String(dayInfo.lunarMonth).padStart(2, "0")} • Tiết ${dayInfo.solarTerm} • Trực ${dayInfo.trucObj?.name || ""}`}
        contextInput={{
          targetDate: `${dayInfo.sYear}-${String(dayInfo.sMonth).padStart(2, "0")}-${String(dayInfo.sDay).padStart(2, "0")}`,
          ...(isAuthenticated && user?.birthDate ? { useMyProfile: true } : {}),
        }}
      />
    </div>
  );
}

export default HomeView;
