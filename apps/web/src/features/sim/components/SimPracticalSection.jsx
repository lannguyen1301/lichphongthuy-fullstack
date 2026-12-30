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
      aria-labelledby="sim-practical-title"
    >
      <div className="sim-card__head">
        <div>
          <span className="sim-card__eyebrow">Ứng dụng thực tế • Chọn ngành nghề đang làm</span>
          <h3 className="sim-card__title" id="sim-practical-title">
            {guide.modeHeadline}
          </h3>
        </div>

        <span className={`sim-el-tag sim-el-tag--${remedyElKey}`}>
          {guide.remedyElement?.role}: {remedyElVi}
        </span>
      </div>

      <p className="sim-practical__reason">{guide.remedyElement?.reason}</p>

      <SlidingPills
        options={CAREER_OPTIONS}
        value={selectedCareer}
        onChange={(nextCareer) => onSelectCareer?.(nextCareer)}
        roleMode="tablist"
        ariaLabel="Chọn nhóm ngành nghề để nhận lời khuyên phù hợp"
        className="sim-career-bar bento-pills--full"
      />

      <div key={selectedCareer} className="sim-practical-dynamic is-anim-in">
        <div className="sim-career-box">
          <strong className="sim-career-box__title">
            Góc nhìn cho nhóm {guide.career?.label}:
          </strong>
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
                    <h4>{act.title}</h4>
                    <span className="sim-remedy-tile__badge">{act.badge}</span>
                  </div>
                </div>
                <p>{act.text}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default SimPracticalSection;
