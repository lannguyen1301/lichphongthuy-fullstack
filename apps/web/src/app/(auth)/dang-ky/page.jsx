"use client";

import GuestGuard from "@/components/auth/GuestGuard.jsx";
import SignUpView from "@/features/auth/views/SignUpView.jsx";

export default function SignUpPage() {
  return (
    <GuestGuard unverifiedRedirectTo="/xac-thuc-email">
      <SignUpView />
    </GuestGuard>
  );
}
