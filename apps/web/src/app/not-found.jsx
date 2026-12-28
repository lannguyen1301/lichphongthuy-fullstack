"use client";

import MainLayout from "@/layouts/MainLayout.jsx";
import NotFoundView from "@/features/system/views/NotFoundView.jsx";

export default function GlobalNotFound() {
  return (
    <MainLayout>
      <NotFoundView />
    </MainLayout>
  );
}
