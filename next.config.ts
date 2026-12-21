import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // صفحات Firebase (روابط إيميلات الحساب وتسجيل الدخول) تطلع على qaada.app
  async rewrites() {
    return [
      { source: "/__/auth/:path*", destination: "https://qaada-40b6c.firebaseapp.com/__/auth/:path*" },
      { source: "/__/firebase/:path*", destination: "https://qaada-40b6c.firebaseapp.com/__/firebase/:path*" },
    ];
  },
  // الرابط القديم يحوّل للدومين الجديد بنفس المسار
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "qadaa-virid.vercel.app" }],
        destination: "https://qaada.app/:path*",
        permanent: true,
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
