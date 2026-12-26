import { useMemo } from "react";
import { SlidingPills } from "@/components/bento/index.js";
import { SimEngine } from "@/services/enginesClient.js";

const ACTION_ICONS = Object.freeze({
  case_charm: "sim-sym--case",
  wallpaper: "sim-sym--wallpaper",
  placement: "sim-sym--desk",
  digital_balance: "sim-sym--key",
});

const CAREER_OPTIONS = SimEngine.CAREER_PROFILES.map((c) => ({
  value: c.key,
  label: c.shortLabel,
}));

export function SimPracticalSection({
  analysis,
  selectedCareer = "sales",
  onSelectCareer,
}) {
  const guide = useMemo(() => {
    if (!analysis) return null;
    if (analysis.practicalGuide?.career?.key === selectedCareer) {
      return analysis.practicalGuide;
    }
    return SimEngine.buildPracticalGuide(analysis, selectedCareer) || analysis.practicalGuide;
  }, [analysis, selectedCareer]);

  if (!analysis || !guide) return null;

  const remedyElKey = guide.remedyElement?.element || "earth";
  const remedyElVi = SimEngine.ELEMENTS_VI[remedyElKey] || "Thổ";

  return (
    <section
      className={`sim-card sim-practical${guide.needsStrongRemedy ? " is-remedy-focus" : ""}`}
      aria-label="Giải pháp cân bằng thực dụng theo ngành nghề"
    >
      <div className="sim-card__head">
        <div>
          <span className="sim-card__eyebrow">Phong thủy thực dụng • Trung lập &amp; Cân bằng</span>
          <h3 className="sim-card__title">{guide.modeHeadline}</h3>
        </div>

        <span className="sim-card__score">
          {guide.remedyElement?.role}: Hành {remedyElVi}
        </span>
      </div>

      <p className="sim-practical__reason">{guide.remedyElement?.reason}</p>

      <SlidingPills
        options={CAREER_OPTIONS}
        value={selectedCareer}
        onChange={(nextCareer) => onSelectCareer?.(nextCareer)}
        roleMode="tablist"
        ariaLabel="Chọn nhóm ngành nghề sử dụng SIM"
        className="sim-career-bar"
      />

      <div className="sim-career-box">
        <span className="sim-career-box__title">
          Ứng dụng thực tế cho nhóm {guide.career?.label}
        </span>
        <ul className="sim-career-notes">
          {(guide.career?.notes || []).map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>

      <div className="sim-remedy-grid">
        {(guide.actions || []).map((act) => {
          const iconMod = ACTION_ICONS[act.key] || "sim-sym--shield";
          return (
            <article key={act.key} className="sim-remedy-tile">
              <div className="sim-remedy-tile__head">
                <span className="sim-remedy-tile__ico" aria-hidden="true">
                  <span className={`sim-sym ${iconMod}`} />
                </span>
                <div className="sim-remedy-tile__titles">
                  <span className="sim-remedy-tile__badge">{act.badge}</span>
                  <h4>{act.title}</h4>
                </div>
              </div>
              <p>{act.text}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default SimPracticalSection;
