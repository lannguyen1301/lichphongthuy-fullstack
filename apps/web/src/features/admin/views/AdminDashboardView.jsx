"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth.jsx";
import AdminOverviewTab from "@/features/admin/components/AdminOverviewTab.jsx";
import AdminUsersTab from "@/features/admin/components/AdminUsersTab.jsx";
import AdminControlsTab from "@/features/admin/components/AdminControlsTab.jsx";
import AdminAuditLogsTab from "@/features/admin/components/AdminAuditLogsTab.jsx";
import AdminCmsTab from "@/features/admin/components/AdminCmsTab.jsx";

export const ADMIN_TABS = [
  { id: "overview", label: "Tổng quan", shortLabel: "Tổng quan" },
  { id: "users", label: "Người dùng", shortLabel: "Người dùng" },
  { id: "controls", label: "Điều khiển Hệ thống", shortLabel: "Hệ thống" },
  { id: "audit", label: "Nhật ký Quản trị", shortLabel: "Nhật ký" },
  { id: "cms", label: "Nội dung (CMS)", shortLabel: "CMS" },
];

export function AdminDashboardView({ initialTab = "overview" }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(
    ADMIN_TABS.some((t) => t.id === initialTab) ? initialTab : "overview"
  );
  const [cmsSubTab, setCmsSubTab] = useState("prayers");

  const handleNavigateTab = (tabId, options = {}) => {
    if (!ADMIN_TABS.some((t) => t.id === tabId)) return;
    if (tabId === "cms" && options?.subTab) {
      setCmsSubTab(options.subTab);
    }
    setActiveTab(tabId);
  };

  return (
    <section className="admin-page container" aria-labelledby="admin-dashboard-heading">
      <header className="admin-hero">
        <div className="admin-hero__copy">
          <div className="admin-hero__eyebrow-row">
            <span className="admin-hero__eyebrow">Admin Ops Dashboard</span>
            <span className="admin-hero__role-pill">RBAC 2 Lớp • Audit Log</span>
          </div>
          <h1 id="admin-dashboard-heading" className="admin-hero__title">
            Bảng điều khiển Quản trị Hệ thống
          </h1>
          <p className="admin-hero__desc">
            Giám sát KPI người dùng, Trợ lý AI (Gemini / OpenRouter), quản lý tài khoản và cấu hình
            vận hành khẩn cấp toàn site.
          </p>
        </div>

        <div className="admin-hero__actor">
          <span className="admin-hero__actor-label">Phiên quản trị hiện tại</span>
          <strong className="admin-hero__actor-name">
            {user?.fullName || "Quản trị viên"}
          </strong>
          <span className="admin-hero__actor-email">{user?.email || ""}</span>
        </div>
      </header>

      <div className="admin-tabs" role="tablist" aria-label="Các phân hệ quản trị">
        {ADMIN_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`admin-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`admin-tabpanel-${tab.id}`}
              data-admin-tab={tab.id}
              className={`admin-tabs__btn${isActive ? " is-active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`admin-tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${activeTab}`}
        className="admin-tabpanel"
      >
        {activeTab === "overview" ? (
          <AdminOverviewTab onNavigateTab={handleNavigateTab} />
        ) : null}
        {activeTab === "users" ? <AdminUsersTab /> : null}
        {activeTab === "controls" ? <AdminControlsTab /> : null}
        {activeTab === "audit" ? <AdminAuditLogsTab /> : null}
        {activeTab === "cms" ? <AdminCmsTab key={cmsSubTab} initialSubTab={cmsSubTab} /> : null}
      </div>
    </section>
  );
}

export default AdminDashboardView;
