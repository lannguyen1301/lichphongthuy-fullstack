import AuthLayout from "@/layouts/AuthLayout.jsx";

export const metadata = {
  title: "Tài khoản Bản mệnh",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AuthGroupLayout({ children }) {
  return <AuthLayout>{children}</AuthLayout>;
}
