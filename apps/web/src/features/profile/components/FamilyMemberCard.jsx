import { useMemo } from "react";
import { buildBirthDestinySnapshot } from "@/features/profile/utils/destinySnapshot.js";

export function FamilyMemberCard({ member, onEdit, onDelete }) {
  const destiny = useMemo(() => buildBirthDestinySnapshot(member), [member]);
  const genderLabel = member?.gender === "female" ? "Nữ" : "Nam";

  return (
    <article className="profile-member-card" aria-label={`Hồ sơ ${member.fullName}`}>
      <div className="profile-member-card__top">
        <div className="profile-member-card__icon" aria-hidden="true">
          <img
            src={destiny?.zodiacIconSrc || "/assets/icons/ui/user.svg"}
            alt=""
            width="30"
            height="30"
          />
        </div>

        <div className="profile-member-card__info">
          <div className="profile-member-card__name-row">
            <h3 className="profile-member-card__name">{member.fullName}</h3>
            <span className="profile-member-card__rel">{member.relation}</span>
          </div>

          <p className="profile-member-card__sub">
            {genderLabel} • Dương {destiny?.solarDisplay || member.birthDate}
            {destiny?.lunarDisplay ? ` (${destiny.lunarDisplay})` : ""}
          </p>

          <p className="profile-member-card__sub">
            {destiny?.hourDisplay || "Chưa rõ giờ sinh"}
          </p>

          {destiny ? (
            <p className="profile-member-card__harmony">
              Tuổi {destiny.yearCanChi} • {destiny.yearNapAm} • Dụng Thần {destiny.dungThanVi}
            </p>
          ) : null}

          {member.note ? (
            <span className="profile-compat-badge profile-compat-badge--neutral">
              Ghi chú: {member.note}
            </span>
          ) : null}
        </div>
      </div>

      <div className="profile-member-card__foot">
        <button
          type="button"
          className="btn profile-member-card__bazi-link"
          onClick={() => onEdit?.(member)}
        >
          <span>Chỉnh sửa hồ sơ</span>
        </button>

        <button
          type="button"
          className="profile-member-card__del"
          onClick={() => onDelete?.(member)}
          aria-label={`Xóa hồ sơ ${member.fullName}`}
          title="Xóa hồ sơ người thân"
        >
          <img src="/assets/icons/trash.svg" alt="" width="16" height="16" />
        </button>
      </div>
    </article>
  );
}

export default FamilyMemberCard;
