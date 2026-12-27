import { useMemo } from "react";
import UserAvatar from "@/components/common/UserAvatar.jsx";
import { computeUserInitials, resolveUserElementMeta } from "@/hooks/useAuth.jsx";
import { MAX_FAMILY_MEMBERS } from "@/features/profile/schemas/profile.schema.js";
import { buildBirthDestinySnapshot } from "@/features/profile/utils/destinySnapshot.js";

export function ProfileBanner({
  profile,
  familyMemberCount = 0,
  onSelectTab,
  onLogout,
}) {
  const initials = useMemo(() => computeUserInitials(profile), [profile]);
  const elementMeta = useMemo(() => resolveUserElementMeta(profile), [profile]);
  const destinySnap = useMemo(() => buildBirthDestinySnapshot(profile), [profile]);

  const watermarkSrc = destinySnap?.zodiacIconSrc || "/assets/icons/yingyang.svg";

  return (
    <section className="profile-banner" aria-label="Tổng quan Hồ sơ Bản mệnh">
      <div className="profile-banner__left">
        <div className="profile-banner__avatar-wrap">
          <UserAvatar user={profile} initials={initials} className="profile-banner__avatar" />
          {destinySnap ? (
            <span
              className="profile-banner__zodiac-badge"
              title={`Tuổi ${destinySnap.yearCanChi}`}
            >
              <img src={destinySnap.zodiacIconSrc} alt="" width="20" height="20" />
            </span>
          ) : null}
        </div>

        <div className="profile-banner__identity">
          <div className="profile-banner__eyebrow-row">
            {elementMeta ? (
              <span className="profile-banner__pill">{elementMeta.label}</span>
            ) : null}

            <span className="profile-banner__pill profile-banner__pill--soft">
              {profile?.isVerified ? "Đã xác thực Email" : "Chưa xác thực Email"}
            </span>

            {destinySnap?.yearCanChi ? (
              <span className="profile-banner__pill profile-banner__pill--soft">
                {destinySnap.yearCanChi} • {destinySnap.yearNapAm}
              </span>
            ) : null}
          </div>

          <h1 className="profile-banner__name">{profile?.fullName || "Thành viên Lịch Phong Thủy"}</h1>

          <div className="profile-banner__meta">
            <span>{profile?.email}</span>
            {destinySnap ? (
              <>
                <span>•</span>
                <span>
                  Dụng Thần: <strong>{destinySnap.dungThanVi}</strong>
                </span>
                {destinySnap.cungPhiLabel ? (
                  <>
                    <span>•</span>
                    <span>{destinySnap.cungPhiLabel}</span>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <span>•</span>
                <span>Chưa khai báo ngày sinh bản mệnh</span>
              </>
            )}
            <span>•</span>
            <span>
              Người thân: <strong>{familyMemberCount}/{MAX_FAMILY_MEMBERS}</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="profile-banner__actions">
        <button
          type="button"
          className="btn profile-banner__btn profile-banner__btn--primary"
          onClick={() => onSelectTab?.("ban-menh")}
        >
          <img src="/assets/icons/bazi.svg" alt="" className="icon" width="18" height="18" />
          <span>{profile?.isBirthProfileComplete ? "Chỉnh sửa Bản mệnh" : "Khai báo Bản mệnh"}</span>
        </button>

        <button
          type="button"
          className="btn profile-banner__btn profile-banner__btn--soft"
          onClick={() => onSelectTab?.("nguoi-than")}
        >
          <img src="/assets/icons/ui/users.svg" alt="" className="icon" width="18" height="18" />
          <span>Người thân ({familyMemberCount})</span>
        </button>

        <button
          type="button"
          className="btn profile-banner__btn profile-banner__btn--ghost"
          onClick={onLogout}
        >
          <span>Đăng xuất</span>
        </button>
      </div>

      <img
        src={watermarkSrc}
        alt=""
        aria-hidden="true"
        className="profile-banner__watermark"
        width="160"
        height="160"
      />
    </section>
  );
}

export default ProfileBanner;
