import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/daily", "/about", "/suggest", "/feedback", "/pricing", "/privacy", "/terms"].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: p === "/daily" ? "daily" : "monthly",
    priority: p === "" ? 1 : 0.6,
  }));
}
