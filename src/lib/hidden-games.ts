import { cacheLife, cacheTag } from "next/cache";
import { supabase } from "@/lib/room";

/** وسم الكاش: لوحة الإدارة تمسحه لما تخفي أو تظهر لعبة */
export const GAMES_TAG = "hidden-games";

/**
 * الألعاب المخفية (بمعرّف اللعبة في الشاشة: board, taboo, …, daily).
 * محفوظة بالكاش، وتتحدث فوراً لما تتغير من لوحة الإدارة
 */
export async function hiddenGames(): Promise<string[]> {
  "use cache";
  cacheTag(GAMES_TAG);
  cacheLife("hours");
  try {
    const { data, error } = await supabase().from("game_settings").select("kind").eq("hidden", true);
    if (error) return [];
    return (data ?? []).map((r) => r.kind as string);
  } catch {
    return [];
  }
}

/** صفحة الرئيسية تستخدم أسماء غير معرّفات الشاشة لبعض الألعاب */
export const SLUG_TO_KIND: Record<string, string> = { "challenge-board": "board", "no-word": "taboo" };
export const kindOfSlug = (slug: string) => SLUG_TO_KIND[slug] ?? slug;
