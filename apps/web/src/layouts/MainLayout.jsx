"use client";

import { Suspense, useCallback, useState } from "react";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import {
  ConverterModal,
  Footer,
  Header,
  Sidebar,
  SiteAnnouncementBanner,
} from "@/components/bento/index.js";
import { useAppPathname } from "@/lib/navigation.jsx";

export function MainLayout({ children }) {
  const pathname = useAppPathname();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isConverterOpen, setIsConverterOpen] = useState(false);

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const handleOpenConverter = useCallback(() => {
    setIsConverterOpen(true);
  }, []);

  const handleCloseConverter = useCallback(() => {
    setIsConverterOpen(false);
  }, []);

  return (
    <div className="app-shell">
      <a href="#main-content" className="app-shell__skip-link">
        Chuyển tới nội dung chính
      </a>

      <Header
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        isConverterOpen={isConverterOpen}
        onOpenConverter={handleOpenConverter}
      />

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        onOpenConverter={handleOpenConverter}
      />

      <main id="main-content" className="app-shell__main">
        <SiteAnnouncementBanner />
        <AppErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageLoader />}>
            {children ?? null}
          </Suspense>
        </AppErrorBoundary>
      </main>

      <Footer onOpenConverter={handleOpenConverter} />

      <ConverterModal open={isConverterOpen} onClose={handleCloseConverter} />
    </div>
  );
}

export default MainLayout;
