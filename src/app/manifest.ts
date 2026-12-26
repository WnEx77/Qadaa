import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/site";

/** يخلي الموقع ينضاف للشاشة الرئيسية بالجوال كأنه تطبيق */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "قعدة | ألعاب الجمعات",
    short_name: "قعدة",
    description: SITE_DESCRIPTION,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    categories: ["games", "entertainment"],
    // ضغطة مطوّلة على الأيقونة: ادخل بكود أو افتح الشاشة على طول
    shortcuts: [
      { name: "ادخل بكود 📱", short_name: "ادخل بكود", url: "/join", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "ابدأ قعدة 📺", short_name: "ابدأ قعدة", url: "/host", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
    background_color: "#FFF6E9",
    theme_color: "#D62839",
    lang: "ar",
    dir: "rtl",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
