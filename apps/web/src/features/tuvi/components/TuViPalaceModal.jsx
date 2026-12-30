"use client";

import { BentoModal } from "@/components/bento/index.js";
import { TuViData } from "../utils/tuvi-data.js";
import { TuViNarrator } from "../utils/tuvi-narrator.js";

export function TuViPalaceModal({
  modalState,
  chart,
  onClose,
  onSpeak,
  onGoPlain,
}) {
  if (!modalState || !chart) return null;

  if (modalState.type === "guide") {
    const steps = TuViNarrator.GUIDE_STEPS || [];
    return (
      <BentoModal
        open
        onClose={onClose}
        category="Hướng dẫn nhanh 60 giây"
        title="4 Bước Đọc Lá Số Tử Vi Cho Người Mới"
        maxWidth="74rem"
        footer={
          <>
            <button type="button" className="tuvi-btn tuvi-btn--ghost" onClick={onClose}>
              <span>Đã hiểu</span>
            </button>
            <button
              type="button"
              className="tuvi-btn tuvi-btn--primary"
              onClick={() => {
                onClose?.();
                onGoPlain?.();
              }}
            >
              <span>Về Tổng Quan Dễ Hiểu</span>{" "}
              <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
            </button>
          </>
        }
      >
        <div className="tuvi-guide" id="tuvi-guide-grid">
          {steps.map((item) => (
            <article key={item.step} className="tuvi-guide__card">
              <div className="tuvi-guide__head">
                <span className="tuvi-guide__step">{item.step}</span>
                <h4 className="tuvi-guide__title">{item.title}</h4>
              </div>
              <p className="tuvi-guide__summary">{item.summary}</p>
              <ul className="tuvi-guide__list">
                {item.points.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </BentoModal>
    );
  }

  if (modalState.type === "star") {
    const def = TuViData.STARS[modalState.starId];
    if (!def) return null;

    const palace = chart.palaces[modalState.chiIdx];
    const pm = palace ? TuViNarrator.getPalacePlainMeta(palace.key) : null;
    const elMeta = TuViData.ELEMENT_META[def.element];
    const bArr = TuViData.STAR_BRIGHTNESS[modalState.starId];
    const bCode = bArr ? bArr[modalState.chiIdx] : "";
    const bMeta = bCode ? TuViData.BRIGHTNESS_LABELS[bCode] : null;
    const contextText = TuViNarrator.getStarPalaceContext(def, palace, bCode) || "";

    const metaPills = [
      { label: elMeta?.label || "Ngũ Hành", highlight: true },
      ...(palace ? [{ label: `Tại mảng ${pm.plain} (${palace.name})` }] : []),
      ...(bMeta ? [{ label: `Độ sáng: ${bMeta.name} (${bMeta.code})` }] : []),
    ];

    const ttsText = `Sao ${def.name}, thuộc ${def.group}, ${elMeta?.label || ""}${
      bMeta ? `, trạng thái ${bMeta.name}` : ""
    }. ${def.short}. ${contextText} ${def.desc}`;

    return (
      <BentoModal
        open
        onClose={onClose}
        category={def.group}
        title={def.name}
        metaPills={metaPills}
        maxWidth="56rem"
        footer={
          <>
            <button type="button" className="tuvi-btn tuvi-btn--ghost" onClick={onClose}>
              <span>Đóng</span>
            </button>
            <button
              type="button"
              className="tuvi-btn tuvi-btn--primary"
              onClick={() => onSpeak?.(ttsText, `Giải nghĩa sao ${def.name}`)}
            >
              <span>Nghe giải nghĩa sao này</span>
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
          <p className="tuvi-modal__short">{def.short}</p>
          {contextText ? <p className="tuvi-modal__context">{contextText}</p> : null}
          <p className="tuvi-modal__desc">{def.desc}</p>
        </div>
      </BentoModal>
    );
  }

  if (modalState.type === "palace") {
    const deep = TuViNarrator.analyzePalaceDeep(chart, modalState.chiIdx);
    if (!deep) return null;
    const p = deep.palace;
    const pm = deep.plainMeta;

    return (
      <BentoModal
        open
        onClose={onClose}
        category={`${p.score}/100 (${p.rating}) • ĐV: ${p.daiVanStart}–${p.daiVanEnd} tuổi`}
        title={`${pm.plain} - ${p.name} (${p.canChi})${p.isThan ? " • Thân Cư" : ""}`}
        maxWidth="74rem"
        footer={
          <>
            <button type="button" className="tuvi-btn tuvi-btn--ghost" onClick={onClose}>
              <span>Đóng</span>
            </button>
            <button
              type="button"
              className="tuvi-btn tuvi-btn--primary"
              onClick={() => onSpeak?.(deep.ttsText, `Luận giải ${pm.plain}`)}
            >
              <span>Nghe luận giải mảng này</span>
            </button>
          </>
        }
      >
        <div className="tuvi-deep">
          <div className="tuvi-deep__box">
            <h4>1. Bức Tranh Tổng Thể</h4>
            {deep.overview.map((t, idx) => (
              <p key={idx}>{t}</p>
            ))}
          </div>
          <div className="tuvi-deep__cols">
            <div className="tuvi-deep__box tuvi-deep__box--good">
              <h4>2. Điểm Mạnh &amp; Thuận Lợi</h4>
              <ul>
                {deep.strengths.map((it, idx) => (
                  <li key={idx}>{it}</li>
                ))}
              </ul>
            </div>
            <div className="tuvi-deep__box tuvi-deep__box--caution">
              <h4>3. Rủi Ro &amp; Lưu Ý</h4>
              <ul>
                {deep.cautions.map((it, idx) => (
                  <li key={idx}>{it}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="tuvi-deep__box tuvi-deep__box--advice">
            <h4>4. Gợi Ý Hành Động Thực Tế</h4>
            <ul>
              {deep.advice.map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ul>
          </div>
        </div>
      </BentoModal>
    );
  }

  return null;
}

export default TuViPalaceModal;
