import type { Metadata, Viewport } from "next";
import { DialogHost } from "@/components/Dialogs";
import AuthToasts from "@/components/AuthToasts";
import InstallApp from "@/components/InstallApp";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import { Analytics } from "@vercel/analytics/next";
import { ReportModal } from "@/components/ReportButton";
import SiteBanner from "@/components/SiteBanner";
import { siteBanner } from "@/lib/hidden-games";
// الخطوط من الموقع نفسه (بدل Google Fonts): أسرع وما توقّف عرض الصفحة
import "@fontsource/lalezar/400.css";
import "@fontsource/rubik/400.css";
import "@fontsource/rubik/500.css";
import "@fontsource/rubik/700.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "قعدة | ألعاب الجمعات",
  description: SITE_DESCRIPTION,
  applicationName: "قعدة",
  openGraph: {
    type: "website",
    locale: "ar_SA",
    siteName: "قعدة",
    title: "قعدة | ألعاب الجمعات ☕",
    description: SITE_DESCRIPTION,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "قعدة: ألعاب الجمعات مع دلّول" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "قعدة | ألعاب الجمعات ☕",
    description: SITE_DESCRIPTION,
    images: ["/og.jpg"],
  },
  appleWebApp: { title: "قعدة", capable: true, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#D62839",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="flex min-h-screen flex-col antialiased">
        <SiteBanner banner={await siteBanner()} />
        {children}
        <ReportModal />
        <DialogHost />
        <AuthToasts />
        <InstallApp />
        <Analytics />
      </body>
    </html>
  );
}
