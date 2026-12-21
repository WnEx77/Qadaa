import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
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
