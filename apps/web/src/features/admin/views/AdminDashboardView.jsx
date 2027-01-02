"use client";

import { useState } from "react";
import AdminAuditLogsTab from "@/features/admin/components/AdminAuditLogsTab.jsx";
import AdminCmsTab from "@/features/admin/components/AdminCmsTab.jsx";
import AdminControlsTab from "@/features/admin/components/AdminControlsTab.jsx";
import AdminOverviewTab from "@/features/admin/components/AdminOverviewTab.jsx";
import AdminShell from "@/features/admin/components/AdminShell.jsx";
import AdminUsersTab from "@/features/admin/components/AdminUsersTab.jsx";

export const ADMIN_TABS = [
  { id: "overview", label: "Tổng quan", shortLabel: "Tổng quan" },
  { id: "users", label: "Người dùng", shortLabel: "Người dùng" },
  { id: "cms", label: "Nội dung (CMS)", shortLabel: "CMS" },
  { id: "controls", label: "Điều khiển Hệ thống", shortLabel: "Hệ thống" },
  { id: "audit", label: "Nhật ký Quản trị", shortLabel: "Nhật ký" },
];

export function AdminDashboardView({ initialTab = "overview" }) {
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
    <AdminShell
      tabs={ADMIN_TABS}
      activeTab={activeTab}
      onSelectTab={(tabId) => handleNavigateTab(tabId)}
    >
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
        {activeTab === "cms" ? <AdminCmsTab key={cmsSubTab} initialSubTab={cmsSubTab} /> : null}
        {activeTab === "controls" ? <AdminControlsTab /> : null}
        {activeTab === "audit" ? <AdminAuditLogsTab /> : null}
      </div>
    </AdminShell>
  );
}

export default AdminDashboardView;
