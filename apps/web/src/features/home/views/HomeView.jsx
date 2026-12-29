"use client";

import { useEffect, useMemo, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useThemeContext } from "@/hooks/useThemeContext.jsx";
import {
  getDayLunarSnapshot,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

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

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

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

  const [lunarAnchor, setLunarAnchor] = useState(() => readSsrAnchoredVietnamParts());
  const [isAiOpen, setIsAiOpen] = useState(false);

  useEffect(() => {
    const liveParts = getVietnamDateParts();
    setLunarAnchor((prev) =>
      prev.isoDate === liveParts.isoDate && prev.hour === liveParts.hour ? prev : liveParts
    );
  }, []);

  const dayInfo = useMemo(() => getDayLunarSnapshot(lunarAnchor), [lunarAnchor]);

  const fortuneModifier =
    dayInfo.fortuneStatus === "good"
      ? "bento-surface__status--good"
      : dayInfo.fortuneStatus === "bad"
        ? "bento-surface__status--bad"
        : "bento-surface__status--info";

  const todayIso = `${dayInfo.sYear}-${pad2(dayInfo.sMonth)}-${pad2(dayInfo.sDay)}`;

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
              Dương lịch {pad2(dayInfo.sDay)}/{pad2(dayInfo.sMonth)}/{dayInfo.sYear} — Âm lịch{" "}
              {pad2(dayInfo.lunarDay)}/{pad2(dayInfo.lunarMonth)} ({dayInfo.yearCanChi})
            </h1>

            <p className="bento-surface__desc">
              {dayInfo.lunarMonthFullLabel} • Nạp âm ngày: <strong>{dayInfo.dayNapAm}</strong>. Mọi
              thông số lịch pháp và tiết khí được đối chiếu chuẩn xác theo múi giờ Việt Nam GMT+7.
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

            <div className="home-hero-actions">
              <button
                type="button"
                className="ai-trigger-btn"
                onClick={() => setIsAiOpen(true)}
              >
                <span className="ai-trigger-btn__dot" aria-hidden="true" />
                <span>Hỏi AI luận sâu</span>
              </button>
              <Link to="/lich-thang" className="bento-surface__chip">
                Lịch Tháng {pad2(dayInfo.sMonth)}/{dayInfo.sYear} →
              </Link>
              <Link to={`/lich-ngay/${todayIso}`} className="bento-surface__chip">
                Chi tiết ngày {pad2(dayInfo.sDay)}/{pad2(dayInfo.sMonth)}
              </Link>
            </div>

            <img
              src={`/assets/icons/zodiac/${dayInfo.zodiacFile}.svg`}
              alt=""
              aria-hidden="true"
              className="bento-surface__watermark"
            />
          </article>

          <aside
            className="bento-surface home-personal-card"
            aria-label="Không gian Ngũ Hành và Lối tắt tiện ích"
          >
            <div className="bento-surface__row">
              <span className="bento-surface__eyebrow">Không gian Cá nhân hóa</span>
              <span className="bento-surface__status">
                {activeElementMeta.shortLabel} • {resolvedColorMode === "dark" ? "Nền Tối" : "Nền Sáng"}
              </span>
            </div>

            <div className="home-personal-card__intro">
              <h2 className="bento-surface__subtitle">
                Sắc thái {activeElementMeta.label}
              </h2>
              <p className="bento-surface__desc">
                {activeElementMeta.desc}. Chọn bảng màu Ngũ Hành và độ sáng phù hợp để không gian
                tra cứu luôn hài hòa, dịu mắt.
              </p>
            </div>

            <div className="home-personal-card__group">
              <span className="bento-surface__label">Bảng màu 5 Theme Ngũ Hành</span>
              <div
                className="home-personal-card__elements"
                role="group"
                aria-label="Chọn nhanh 5 Theme Ngũ Hành"
              >
                {elements.map((item) => {
                  const isActive = item.key === theme;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`home-personal-card__element-btn${isActive ? " is-active" : ""}`}
                      aria-pressed={isActive}
                      aria-label={item.label}
                      onClick={() => setTheme(item.key)}
                    >
                      <img src={item.icon} alt="" aria-hidden="true" width="18" height="18" />
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="home-personal-card__group">
              <span className="bento-surface__label">Chế độ Sáng / Tối</span>
              <div
                className="home-personal-card__modes"
                role="group"
                aria-label="Chọn chế độ nền hiển thị"
              >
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

            <div className="bento-surface__subcard home-personal-card__shortcuts">
              <span className="bento-surface__label">Lối tắt tiện ích thường dùng</span>
              <div className="bento-surface__chips">
                <Link to="/phong-thuy-sim" className="bento-surface__chip">
                  Chấm điểm SIM
                </Link>
                <Link to="/ky-mon" className="bento-surface__chip">
                  Lập bàn Kỳ Môn
                </Link>
                <Link to="/danh-nhan" className="bento-surface__chip">
                  Danh Nhân Việt Nam
                </Link>
                <Link to={isAuthenticated ? "/ho-so" : "/dang-nhap"} className="bento-surface__chip">
                  {isAuthenticated
                    ? `Hồ sơ ${user?.fullName ? user.fullName.split(" ").slice(-1)[0] : "Bản mệnh"} →`
                    : "Đồng bộ Hồ sơ Bản mệnh →"}
                </Link>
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
            to={`/lich-ngay/${todayIso}`}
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
        contextTitle={`Thời vận ngày ${pad2(dayInfo.sDay)}/${pad2(dayInfo.sMonth)}/${dayInfo.sYear} (${dayInfo.dayCanChi})`}
        contextSummary={`Âm lịch ${pad2(dayInfo.lunarDay)}/${pad2(dayInfo.lunarMonth)} • Tiết ${dayInfo.solarTerm} • Trực ${dayInfo.trucObj?.name || ""}`}
        contextInput={{
          targetDate: todayIso,
          ...(isAuthenticated && user?.birthDate ? { useMyProfile: true } : {}),
        }}
      />
    </div>
  );
}

export default HomeView;
