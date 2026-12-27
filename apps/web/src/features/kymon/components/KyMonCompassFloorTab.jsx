import { useMemo, useState } from "react";
import {
  FloorplanCanvas,
  FloorplanControls,
  useFloorplanManager,
} from "@/features/floorplan/index.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { PhiTinhEngine } from "@/services/enginesClient.js";

const DIR_PRESETS = [
  { label: "Bắc 0°", deg: 0 },
  { label: "ĐB 45°", deg: 45 },
  { label: "Đông 90°", deg: 90 },
  { label: "ĐN 135°", deg: 135 },
  { label: "Nam 180°", deg: 180 },
  { label: "TN 225°", deg: 225 },
  { label: "Tây 270°", deg: 270 },
  { label: "TB 315°", deg: 315 },
];

const MOUNTAINS_24 = [
  { name: "Tý", deg: 0, cardinal: true },
  { name: "Quý", deg: 15 },
  { name: "Sửu", deg: 30 },
  { name: "Cấn", deg: 45, cardinal: true },
  { name: "Dần", deg: 60 },
  { name: "Giáp", deg: 75 },
  { name: "Mão", deg: 90, cardinal: true },
  { name: "Ất", deg: 105 },
  { name: "Thìn", deg: 120 },
  { name: "Tốn", deg: 135, cardinal: true },
  { name: "Tỵ", deg: 150 },
  { name: "Bính", deg: 165 },
  { name: "Ngọ", deg: 180, cardinal: true },
  { name: "Đinh", deg: 195 },
  { name: "Mùi", deg: 210 },
  { name: "Khôn", deg: 225, cardinal: true },
  { name: "Thân", deg: 240 },
  { name: "Canh", deg: 255 },
  { name: "Dậu", deg: 270, cardinal: true },
  { name: "Tân", deg: 285 },
  { name: "Tuất", deg: 300 },
  { name: "Càn", deg: 315, cardinal: true },
  { name: "Hợi", deg: 330 },
  { name: "Nhâm", deg: 345 },
];

export function KyMonCompassFloorTab({ chart, onSelectCell, floorplan = null }) {
  const { isAuthenticated } = useAuth();
  const internalFloorplan = useFloorplanManager({
    isAuthenticated: !floorplan && isAuthenticated,
  });
  const fp = floorplan || internalFloorplan;

  const [degree, setDegree] = useState(180);
  const [overlayOpacity, setOverlayOpacity] = useState(84);

  const mountainInfo = useMemo(
    () => PhiTinhEngine.resolveMountainByDegree(degree),
    [degree]
  );

  if (!chart) return null;

  const clampDeg = (raw) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return 0;
    return Math.min(360, Math.max(0, Math.round(num * 10) / 10));
  };

  return (
    <div className="km-panel is-anim-in">
      <section className="km-card km-fs-controls" aria-label="Điều khiển La bàn 24 Sơn và Mặt bằng">
        <div className="km-fs-controls__top">
          <div>
            <div className="km-fs-deg-head">
              <label htmlFor="km-compass-deg" className="km-field__label">
                Độ hướng cửa chính / bàn làm việc (0° – 360°)
              </label>
              <input
                id="km-compass-deg"
                type="number"
                min="0"
                max="360"
                step="1"
                value={degree}
                onChange={(e) => setDegree(clampDeg(e.target.value))}
                className="km-input km-input--deg"
              />
            </div>

            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={degree}
              aria-label="Thanh trượt chọn độ hướng La bàn 24 Sơn"
              onChange={(e) => setDegree(clampDeg(e.target.value))}
              className="km-range"
              style={{ marginTop: "0.9rem" }}
            />

            <div className="km-dir-presets" role="group" aria-label="Chọn nhanh 8 hướng chính">
              {DIR_PRESETS.map((p) => (
                <button
                  key={p.deg}
                  type="button"
                  className={`km-chip${Math.round(degree) === p.deg ? " is-active" : ""}`}
                  onClick={() => setDegree(p.deg)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <FloorplanControls
            floorplan={fp}
            overlayOpacity={overlayOpacity}
            onChangeOverlayOpacity={setOverlayOpacity}
          />
        </div>
      </section>

      <div className="km-fs-stage">
        {/* LA BÀN 24 SƠN XOAY ĐỘNG */}
        <article className="km-card km-compass-card" aria-label="La bàn 24 Sơn hướng">
          <div className="km-compass-wrap">
            <span className="km-compass-pointer" aria-hidden="true" />
            <div
              className="km-compass-dial"
              style={{ transform: `rotate(${-degree}deg)` }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 260 260" className="km-compass-svg">
                <circle cx="130" cy="130" r="124" className="km-svg-outer" />
                <circle cx="130" cy="130" r="92" className="km-svg-inner" />
                <circle cx="130" cy="130" r="56" className="km-svg-core" />

                {MOUNTAINS_24.map((m) => {
                  const sepRad = ((m.deg - 7.5 - 90) * Math.PI) / 180;
                  const txtRad = ((m.deg - 90) * Math.PI) / 180;
                  const x1 = 130 + 92 * Math.cos(sepRad);
                  const y1 = 130 + 92 * Math.sin(sepRad);
                  const x2 = 130 + 124 * Math.cos(sepRad);
                  const y2 = 130 + 124 * Math.sin(sepRad);
                  const tx = 130 + 108 * Math.cos(txtRad);
                  const ty = 130 + 108 * Math.sin(txtRad);

                  return (
                    <g key={m.name}>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} className="km-svg-sep" />
                      <text
                        x={tx}
                        y={ty}
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${m.deg}, ${tx}, ${ty})`}
                        className={`km-svg-mtn${m.cardinal ? " is-cardinal" : ""}`}
                      >
                        {m.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="km-compass-center">
              <strong>{mountainInfo.degree}°</strong>
              <span>
                Hướng {mountainInfo.facing?.name} • Tọa {mountainInfo.sitting?.name}
              </span>
            </div>
          </div>

          <p className="km-compass-note">
            Đang trỏ vào sơn <strong>{mountainInfo.facing?.name}</strong> (Cung{" "}
            {PhiTinhEngine.PALACE_NAME_BY_LUOSHU[mountainInfo.facing?.palaceLuoshu] || ""}) • Tọa{" "}
            <strong>{mountainInfo.sitting?.name}</strong>
            {mountainInfo.isKiem ? " • Lưu ý vùng Kiêm hướng sát biên sơn" : " • Chính sơn ổn định"}.
          </p>
        </article>

        {/* KHUNG ÁP LƯỚI CỬU CUNG LÊN MẶT BẰNG */}
        <article className="km-card" aria-label="Áp lưới Cửu Cung Kỳ Môn lên mặt bằng">
          <div className="km-floor-viewport">
            <FloorplanCanvas
              floorplan={fp}
              bgClassName="km-floor-bg"
              imgClassName="km-floor-img"
              alt="Mặt bằng áp lưới Cửu Cung Kỳ Môn"
            />

            <div
              className="km-floor-grid"
              style={{ opacity: overlayOpacity / 100 }}
            >
              {(chart.cells || []).map((cell) => {
                const cls = [
                  "km-fcell",
                  cell.isCenter
                    ? "is-center"
                    : cell.tone === "good"
                      ? "is-good"
                      : cell.tone === "bad"
                        ? "is-bad"
                        : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={cell.palaceNum}
                    type="button"
                    className={cls}
                    onClick={() => onSelectCell?.(cell)}
                  >
                    <span className="km-fcell__pill">
                      <span className="km-fcell__dir">{cell.palace?.dir}</span>
                      <strong className="km-fcell__gate">
                        {cell.isCenter ? "Trung Cung" : cell.gate?.name}
                      </strong>
                      <span className="km-fcell__meta">
                        {cell.isCenter ? chart.juLabel : `${cell.star?.name} • ${cell.score}đ`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="km-floor-caption">
            Đặt tâm nhà trùng Trung Cung 5, xoay bản vẽ để hướng Nam ở cạnh trên, hướng Bắc ở cạnh
            dưới rồi bấm vào từng khu vực để xem Cửa &amp; Sao chiếu tới.
          </p>
        </article>
      </div>

      <div className="km-fs-tips">
        {(chart.bestDirections || []).slice(0, 2).map((d) => (
          <div key={`good-${d.palaceNum}`} className="km-fs-tip is-good">
            <div className="km-fs-tip__head">
              <strong>Nên kích hoạt: {d.dir}</strong>
              <span className="km-pill is-good">
                {d.gateName} • {d.score}đ
              </span>
            </div>
            <p>
              Hợp ngồi làm việc, gọi điện đàm phán hoặc mở thoáng ánh sáng tại khu vực {d.dir} (
              {d.starName} – {d.deityName}) trong khung giờ này.
            </p>
          </div>
        ))}

        {(chart.avoidDirections || []).slice(0, 1).map((d) => (
          <div key={`avoid-${d.palaceNum}`} className="km-fs-tip is-warn">
            <div className="km-fs-tip__head">
              <strong>Giữ yên tĩnh: {d.dir}</strong>
              <span className="km-pill is-bad">
                {d.gateName} • {d.score}đ
              </span>
            </div>
            <p>
              Tránh khởi công gõ đục hoặc tranh luận căng thẳng tại góc {d.dir} trong canh giờ hiện
              tại.
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default KyMonCompassFloorTab;
