export function ProfileCompleteness({ profile, onEditBirthProfile }) {
  const milestones = [
    {
      key: "name",
      label: "Họ tên & Tài khoản",
      done: Boolean(profile?.fullName),
    },
    {
      key: "birth",
      label: "Ngày sinh & Giới tính",
      done: Boolean(profile?.birthDate && profile?.gender),
    },
    {
      key: "hour",
      label: "Canh giờ sinh (Tứ Trụ đủ 4 trụ)",
      done: Boolean(profile?.birthHourKnown && profile?.birthHourKey),
    },
    {
      key: "verified",
      label: "Xác thực Email nhận thông báo",
      done: Boolean(profile?.isVerified),
    },
  ];

  const doneCount = milestones.filter((item) => item.done).length;
  const percent = Math.round((doneCount / milestones.length) * 100);
  const isFullyComplete = doneCount === milestones.length;

  if (isFullyComplete) {
    return (
      <section className="profile-completeness is-complete" aria-label="Tiến độ hồ sơ bản mệnh">
        <div className="profile-completeness__compact">
          <div className="profile-completeness__compact-main">
            <span className="profile-completeness__status-pill">Hoàn tất 100%</span>
            <p className="profile-completeness__compact-note">
              Hồ sơ Bản mệnh đủ 4 trụ Bát Tự và Email đã xác thực để đồng bộ chính xác trên mọi công
              cụ tra cứu.
            </p>
          </div>

          <button
            type="button"
            className="profile-completeness__edit-link"
            onClick={onEditBirthProfile}
          >
            Xem hồ sơ
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="profile-completeness" aria-label="Tiến độ hoàn thiện hồ sơ bản mệnh">
      <div className="profile-completeness__top">
        <div className="profile-completeness__head-text">
          <span className="profile-completeness__eyebrow">Độ chính xác Cá nhân hóa</span>
          <h2 className="profile-completeness__title">
            Hoàn thiện Hồ sơ Bản mệnh: <strong>{percent}%</strong> ({doneCount}/{milestones.length}{" "}
            mốc)
          </h2>
          <p className="profile-completeness__desc">
            Bổ sung đủ <strong>Ngày sinh, Giới tính &amp; Giờ sinh</strong> giúp hệ thống tự động nạp
            Dụng Thần chuẩn cho Phong Thủy SIM, Kỳ Môn Độn Giáp và Huyền Không Phi Tinh.
          </p>
        </div>

        {!profile?.isBirthProfileComplete ? (
          <button
            type="button"
            className="profile-completeness__cta"
            onClick={onEditBirthProfile}
          >
            <span>Bổ sung ngày sinh ngay</span>
          </button>
        ) : null}
      </div>

      <div className="profile-completeness__bar" aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="profile-completeness__chips">
        {milestones.map((item) => (
          <span
            key={item.key}
            className={`profile-completeness__chip ${item.done ? "is-done" : "is-missing"}`}
          >
            <span>{item.done ? "✓" : "•"}</span>
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

export default ProfileCompleteness;
