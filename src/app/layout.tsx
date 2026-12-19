import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { ReportModal } from "@/components/ReportButton";
import "./globals.css";

export const metadata: Metadata = {
  title: "قعدة | ألعاب الجمعات",
  description:
    "ألعاب أسئلة وتحديات على شاشة التلفزيون، وجوالاتكم هي الجرس. بدون تحميل، وتبدأون في دقيقة.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Lalezar&family=Rubik:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        {children}
        <ReportModal />
        <Analytics />
      </body>
    </html>
  );
}
