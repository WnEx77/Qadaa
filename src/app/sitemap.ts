import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { games } from "@/lib/games";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = games.filter((g) => g.slug !== "daily" && g.slug !== "duel").map((g) => `/games/${g.slug}`);
  return ["", "/how", "/daily", "/about", "/suggest", "/feedback", "/pricing", "/privacy", "/terms", "/refund", ...pages].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: p === "/daily" ? "daily" : "monthly",
    priority: p === "" ? 1 : 0.6,
  }));
}
