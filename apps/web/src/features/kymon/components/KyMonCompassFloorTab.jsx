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
  { name: "Cấn", deg: 45 },
  { name: "Dần", deg: 60 },
  { name: "Giáp", deg: 75 },
  { name: "Mão", deg: 90, cardinal: true },
  { name: "Ất", deg: 105 },
  { name: "Thìn", deg: 120 },
  { name: "Tốn", deg: 135 },
  { name: "Tỵ", deg: 150 },
  { name: "Bính", deg: 165 },
  { name: "Ngọ", deg: 180, cardinal: true },
  { name: "Đinh", deg: 195 },
  { name: "Mùi", deg: 210 },
  { name: "Khôn", deg: 225 },
  { name: "Thân", deg: 240 },
  { name: "Canh", deg: 255 },
  { name: "Dậu", deg: 270, cardinal: true },
  { name: "Tân", deg: 285 },
  { name: "Tuất", deg: 300 },
  { name: "Càn", deg: 315 },
  { name: "Hợi", deg: 330 },
  { name: "Nhâm", deg: 345 },
];

const INNER_DIRS_8 = [
  { deg: 0, label: "Bắc" },
  { deg: 45, label: "ĐB" },
  { deg: 90, label: "Đông" },
  { deg: 135, label: "ĐN" },
  { deg: 180, label: "Nam" },
  { deg: 225, label: "TN" },
  { deg: 270, label: "Tây" },
  { deg: 315, label: "TB" },
];

const DIR_LABELS_8 = [
  { min: 337.5, max: 360, name: "Chính Bắc (Khảm 1)" },
  { min: 0, max: 22.5, name: "Chính Bắc (Khảm 1)" },
  { min: 22.5, max: 67.5, name: "Đông Bắc (Cấn 8)" },
  { min: 67.5, max: 112.5, name: "Chính Đông (Chấn 3)" },
  { min: 112.5, max: 157.5, name: "Đông Nam (Tốn 4)" },
  { min: 157.5, max: 202.5, name: "Chính Nam (Ly 9)" },
  { min: 202.5, max: 247.5, name: "Tây Nam (Khôn 2)" },
  { min: 247.5, max: 292.5, name: "Chính Tây (Đoài 7)" },
  { min: 292.5, max: 337.5, name: "Tây Bắc (Càn 6)" },
];

function resolveDirLabel(deg) {
  const d = ((Number(deg) % 360) + 360) % 360;
  for (let i = 0; i < DIR_LABELS_8.length; i += 1) {
    if (d >= DIR_LABELS_8[i].min && d < DIR_LABELS_8[i].max) return DIR_LABELS_8[i].name;
  }
  return "Chính Bắc (Khảm 1)";
}

export function KyMonCompassFloorTab({ chart, onSelectCell, floorplan = null }) {
  const { isAuthenticated } = useAuth();
  const internalFloorplan = useFloorplanManager({
    isAuthenticated: !floorplan && isAuthenticated,
  });
  const fp = floorplan || internalFloorplan;

  const [degree, setDegree] = useState(180);
  const [overlayOpacity, setOverlayOpacity] = useState(75);

  const mountainInfo = useMemo(
    () => PhiTinhEngine.resolveMountainByDegree(degree),
    [degree]
  );

  if (!chart) return null;

  const clampDeg = (raw) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return 0;
    return ((Math.round(num) % 360) + 360) % 360;
  };

  const dirLabel = resolveDirLabel(degree);
  const facingName = mountainInfo.facing?.name || "Ngọ";
  const sittingName = mountainInfo.sitting?.name || "Tý";

  return (
    <div className="km-panel is-anim-in">
      <section className="km-card km-fs-controls" aria-label="Điều khiển La bàn 24 Sơn và Mặt bằng">
        <div className="km-fs-controls__top">
          <div className="km-field km-fs-deg-field">
            <div className="km-fs-deg-head">
              <label htmlFor="km-compass-deg" className="km-field__label">
                Độ số hướng mặt tiền / hướng bàn làm việc (0° – 359°)
              </label>
              <input
                id="km-compass-deg"
                type="number"
                min="0"
                max="359"
                step="1"
                value={degree}
                onChange={(e) => setDegree(clampDeg(e.target.value))}
                className="km-input km-input--deg"
              />
            </div>

            <input
              type="range"
              min="0"
              max="359"
              step="1"
              value={degree}
              aria-label="Thanh kéo độ số hướng mặt bằng từ 0 đến 359 độ"
              onChange={(e) => setDegree(clampDeg(e.target.value))}
              className="km-range"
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
        <article className="km-card km-compass-card" aria-label="La bàn 24 Sơn đối chiếu độ số">
          <div className="km-compass-wrap">
            <span className="km-compass-pointer" aria-hidden="true" />
            <div
              className="km-compass-dial"
              style={{ transform: `rotate(${-degree}deg)` }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 280 280" className="km-compass-svg" role="img" aria-label="Vòng La bàn 24 Sơn">
                <circle cx="140" cy="140" r="134" className="km-svg-outer" />
                <circle cx="140" cy="140" r="96" className="km-svg-inner" />
                <circle cx="140" cy="140" r="58" className="km-svg-core" />

                {MOUNTAINS_24.map((m) => {
                  const sepRad = ((m.deg - 7.5 - 90) * Math.PI) / 180;
                  const txtRad = ((m.deg - 90) * Math.PI) / 180;
                  const x1 = 140 + 96 * Math.cos(sepRad);
                  const y1 = 140 + 96 * Math.sin(sepRad);
                  const x2 = 140 + 132 * Math.cos(sepRad);
                  const y2 = 140 + 132 * Math.sin(sepRad);
                  const tx = 140 + 114 * Math.cos(txtRad);
                  const ty = 140 + 114 * Math.sin(txtRad);

                  return (
                    <g key={m.name}>
                      <line
                        x1={x1.toFixed(1)}
                        y1={y1.toFixed(1)}
                        x2={x2.toFixed(1)}
                        y2={y2.toFixed(1)}
                        className="km-svg-sep"
                      />
                      <text
                        x={tx.toFixed(1)}
                        y={ty.toFixed(1)}
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${m.deg} ${tx.toFixed(1)} ${ty.toFixed(1)})`}
                        className={`km-svg-mtn${m.cardinal ? " is-cardinal" : ""}`}
                      >
                        {m.name}
                      </text>
                    </g>
                  );
                })}

                {INNER_DIRS_8.map((d) => {
                  const rad = ((d.deg - 90) * Math.PI) / 180;
                  const x = 140 + 76 * Math.cos(rad);
                  const y = 140 + 76 * Math.sin(rad);
                  return (
                    <text
                      key={d.label}
                      x={x.toFixed(1)}
                      y={y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${d.deg} ${x.toFixed(1)} ${y.toFixed(1)})`}
                      className="km-svg-dir"
                    >
                      {d.label}
                    </text>
                  );
                })}
              </svg>
            </div>

            <div className="km-compass-center">
              <strong>{degree}°</strong>
              <span>Sơn {facingName}</span>
            </div>
          </div>

          <p className="km-compass-note">
            Hướng mặt tiền đang đặt tại{" "}
            <strong>
              {degree}° ({dirLabel} • Sơn {facingName} – Tọa {sittingName})
            </strong>
            {mountainInfo.isKiem
              ? ". Lưu ý vùng Kiêm hướng sát biên sơn."
              : ". Xoay thanh độ hoặc bản vẽ để khớp mặt bằng thực tế."}
          </p>
        </article>

        {/* KHUNG ÁP LƯỚI CỬU CUNG LÊN MẶT BẰNG */}
        <article className="km-card km-floor-card" aria-label="Lưới 9 cung Kỳ Môn chồng trên mặt bằng">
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
                if (cell.isCenter) {
                  return (
                    <button
                      key={cell.palaceNum}
                      type="button"
                      className="km-fcell is-center"
                      onClick={() => onSelectCell?.(cell)}
                    >
                      <span className="km-fcell__pill">
                        <span className="km-fcell__dir">Trung 5</span>
                        <strong className="km-fcell__gate">{cell.earthStem}</strong>
                      </span>
                    </button>
                  );
                }

                const cls = [
                  "km-fcell",
                  cell.tone === "good" ? "is-good" : cell.tone === "bad" ? "is-bad" : "",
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
                      <strong className="km-fcell__gate">{cell.gate?.name}</strong>
                      <span className="km-fcell__meta">
                        {cell.heavenStem}/{cell.earthStem} • {cell.score}đ
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="km-floor-caption">
            Bấm vào từng góc phòng trên lưới để mở phân tích chi tiết Cửa – Sao – Thần và cách ứng
            dụng.
          </p>
        </article>
      </div>

      <section className="km-card" aria-labelledby="km-fs-tips-heading">
        <div className="km-card__head">
          <div>
            <span className="km-card__eyebrow">Ứng dụng không gian thực tế</span>
            <h2 className="km-card__title" id="km-fs-tips-heading">
              Góc nên kích hoạt &amp; Góc cần giữ tĩnh
            </h2>
          </div>
        </div>

        <div className="km-fs-tips">
          {(chart.bestDirections || []).map((d) => (
            <article key={`good-${d.palaceNum}`} className="km-fs-tip is-good">
              <div className="km-fs-tip__head">
                <strong>
                  Góc {d.dir} ({d.gateName})
                </strong>
                <span className="km-pill is-good">{d.score}đ</span>
              </div>
              <p>
                Nên ưu tiên ngồi làm việc, tiếp khách, mở đèn sáng hoặc giữ thông thoáng góc này để
                đón khí {d.starName} – {d.deityName}.
              </p>
            </article>
          ))}

          {(chart.avoidDirections || []).map((d) => (
            <article key={`avoid-${d.palaceNum}`} className="km-fs-tip is-warn">
              <div className="km-fs-tip__head">
                <strong>
                  Góc {d.dir} ({d.gateName})
                </strong>
                <span className="km-pill is-warn">{d.score}đ</span>
              </div>
              <p>
                Nên giữ yên tĩnh, dọn gọn gàng, tránh đặt việc thương lượng quan trọng hoặc gõ đục
                lớn tại góc này trong khung giờ hiện tại.
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default KyMonCompassFloorTab;
