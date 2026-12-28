"use client";

import { useCallback } from "react";
import {
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { FormAlert } from "@/components/forms/index.js";
import AccountPanel from "@/features/profile/components/AccountPanel.jsx";
import BirthProfileForm from "@/features/profile/components/BirthProfileForm.jsx";
import FamilyMembersPanel from "@/features/profile/components/FamilyMembersPanel.jsx";
import NotificationSettingsForm from "@/features/profile/components/NotificationSettingsForm.jsx";
import ProfileBanner from "@/features/profile/components/ProfileBanner.jsx";
import ProfileCompleteness from "@/features/profile/components/ProfileCompleteness.jsx";
import VerifyEmailNotice from "@/features/profile/components/VerifyEmailNotice.jsx";
import SavedReadingsPanel from "@/features/readings/components/SavedReadingsPanel.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useGetProfileOverviewQuery } from "@/store/api/profileApi.js";
import { useGetReadingStatsQuery } from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

export const PROFILE_TABS = [
  { key: "ban-menh", label: "Hồ sơ Bản mệnh" },
  { key: "nguoi-than", label: "Người thân", countSource: "family" },
  { key: "lich-su", label: "Lịch sử đã lưu", countSource: "readings" },
  { key: "thong-bao", label: "Ăn chay & Thông báo" },
  { key: "tai-khoan", label: "Tài khoản & Bảo mật" },
];

const VALID_TAB_KEYS = new Set(PROFILE_TABS.map((item) => item.key));

export function ProfileView() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, logout } = useAuth();

  const rawTab = searchParams.get("tab") || "ban-menh";
  const activeTab = VALID_TAB_KEYS.has(rawTab) ? rawTab : "ban-menh";

  const {
    data: overview,
    isLoading,
    error,
    refetch,
  } = useGetProfileOverviewQuery();

  const { data: readingStatsData } = useGetReadingStatsQuery();

  const handleSelectTab = useCallback(
    (tabKey) => {
      if (!VALID_TAB_KEYS.has(tabKey)) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (tabKey === "ban-menh") {
            next.delete("tab");
          } else {
            next.set("tab", tabKey);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleLogout = useCallback(async () => {
    await logout();
    navigate("/dang-nhap", { replace: true });
  }, [logout, navigate]);

  if (isLoading && !overview) {
    return <PageLoader label="Đang đồng bộ Hồ sơ Bản mệnh..." />;
  }

  const profile = overview?.profile || user || null;
  const familyMemberCount = overview?.familyMemberCount ?? 0;
  const savedReadingCount = readingStatsData?.stats?.total ?? null;
  const notificationSettings = overview?.notificationSettings || null;

  return (
    <div className="profile-page">
      <div className="container">
        {error ? (
          <div style={{ marginBottom: "1.8rem" }}>
            <FormAlert
              variant="profile"
              type="error"
              message={resolveErrorMessage(error)}
            />
            <button
              type="button"
              className="btn profile-btn-outline"
              onClick={() => refetch()}
            >
              <span>Thử tải lại hồ sơ</span>
            </button>
          </div>
        ) : null}

        <ProfileBanner
          profile={profile}
          familyMemberCount={familyMemberCount}
          onSelectTab={handleSelectTab}
          onLogout={handleLogout}
        />

        <ProfileCompleteness
          profile={profile}
          onEditBirthProfile={() => handleSelectTab("ban-menh")}
        />

        {profile && !profile.isVerified ? (
          <VerifyEmailNotice email={profile.email} />
        ) : null}

        <div className="row profile-workspace">
          <div className="col-3 col-lg-12">
            <nav className="profile-nav-card" aria-label="Danh mục quản lý Hồ sơ">
              <div className="profile-nav-list" role="tablist" aria-orientation="vertical">
                {PROFILE_TABS.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      id={`tab-btn-${tab.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`profile-nav-btn${isActive ? " is-active" : ""}`}
                      onClick={() => handleSelectTab(tab.key)}
                    >
                      <span>{tab.label}</span>
                      {tab.countSource === "family" ? (
                        <span className="profile-nav-btn__count">{familyMemberCount}</span>
                      ) : tab.countSource === "readings" && savedReadingCount !== null ? (
                        <span className="profile-nav-btn__count">{savedReadingCount}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>

          <div className="col-9 col-lg-12">
            <section className="profile-content-card">
              {activeTab === "ban-menh" ? (
                <BirthProfileForm profile={profile} />
              ) : null}

              {activeTab === "nguoi-than" ? <FamilyMembersPanel /> : null}

              {activeTab === "lich-su" ? <SavedReadingsPanel /> : null}

              {activeTab === "thong-bao" ? (
                <NotificationSettingsForm
                  notificationSettings={notificationSettings}
                  isEmailVerified={Boolean(profile?.isVerified)}
                />
              ) : null}

              {activeTab === "tai-khoan" ? (
                <AccountPanel profile={profile} />
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProfileView;
