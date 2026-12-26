import { cacheLife, cacheTag } from "next/cache";
import { supabase } from "@/lib/room";
import type { Badge, Banner } from "@/lib/game-meta";

export { BADGES, SLUG_TO_KIND, kindOfSlug, sortGames } from "@/lib/game-meta";
export type { Badge, Banner } from "@/lib/game-meta";

/** وسم الكاش: لوحة الإدارة تمسحه لما تخفي أو ترتّب أو تحط شارة على لعبة */
export const GAMES_TAG = "hidden-games";
/** وسم الكاش للإعلان اللي أعلى الموقع */
export const BANNER_TAG = "site-banner";

export type GameSettings = {
  /** الألعاب المخفية (بمعرّف اللعبة في الشاشة: board, taboo, …, daily) */
  hidden: string[];
  /** ترتيب الألعاب اللي رتّبتها الإدارة (الباقي يجي بعدها بترتيبه الأصلي) */
  order: string[];
  badges: Record<string, Badge>;
};


/** إعدادات الألعاب: محفوظة بالكاش، وتتحدث فوراً لما تتغير من لوحة الإدارة */
export async function gameSettings(): Promise<GameSettings> {
  "use cache";
  cacheTag(GAMES_TAG);
  cacheLife("hours");
  try {
    const { data, error } = await supabase().from("game_settings").select("kind, hidden, sort, badge, badge_at");
    if (error) return { hidden: [], order: [], badges: {} };
    const rows = (data ?? []) as { kind: string; hidden: boolean; sort: number | null; badge: Badge | null; badge_at: string | null }[];
    return {
      hidden: rows.filter((r) => r.hidden).map((r) => r.kind),
      order: rows
        .filter((r) => r.sort !== null)
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
        .map((r) => r.kind),
      badges: Object.fromEntries(rows.filter((r) => r.badge && !badgeExpired(r.badge, r.badge_at)).map((r) => [r.kind, r.badge as Badge])),
    };
  } catch {
    return { hidden: [], order: [], badges: {} };
  }
}

export async function hiddenGames(): Promise<string[]> {
  return (await gameSettings()).hidden;
}

/** الإعلان اللي أعلى الموقع (لو فيه) */
export async function siteBanner(): Promise<Banner | null> {
  "use cache";
  cacheTag(BANNER_TAG);
  cacheLife("hours");
  try {
    const { data } = await supabase().from("site_settings").select("value").eq("key", "banner").maybeSingle();
    const b = data?.value as Banner | undefined;
    return b && b.on && b.text ? b : null;
  } catch {
    return null;
  }
}


/** علامة «جديدة» تختفي بروحها بعد ٣٠ يوم من وضعها («قريباً» تبقى لين تنشال) */
export function badgeExpired(badge: string | null, at: string | null): boolean {
  if (badge !== "new" || !at) return false;
  return Date.now() - new Date(at).getTime() > 30 * 24 * 3600_000;
}
