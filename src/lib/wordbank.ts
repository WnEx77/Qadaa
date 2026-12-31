import { supabase } from "./room";
import { OUTSIDER_CATEGORIES, TABOO_CARDS } from "./words";

/**
 * كلمات «برا السالفة» وبطاقات «ولا كلمة» من قاعدة البيانات (تنعدّل من لوحة الإدارة).
 * لو ما وصلت (نت ضعيف أو جدول فاضي) نلعب بالكلمات اللي في الكود.
 */
/** difficulty: ١ سهلة، ٢ متوسطة، ٣ صعبة (كلمات الكود كلها سهلة) */
export type TabooCard = (typeof TABOO_CARDS)[number] & { difficulty?: number };
let bank: { outsider: Record<string, string[]>; taboo: TabooCard[] } | null = null;
let pending: Promise<void> | null = null;

export function loadWordBank(timeoutMs = 3000): Promise<void> {
  if (bank) return Promise.resolve();
  pending ??= (async () => {
    try {
      const db = supabase();
      const [ow, tc] = await Promise.all([
        db.from("outsider_words").select("category, word").order("sort").order("created_at"),
        db.from("taboo_cards").select("word, taboo, difficulty").order("sort").order("created_at"),
      ]);
      if (ow.error || tc.error) throw new Error("words");
      const outsider: Record<string, string[]> = {};
      for (const r of ow.data ?? []) (outsider[r.category as string] ??= []).push(r.word as string);
      const taboo = (tc.data ?? [])
        .filter((r) => Array.isArray(r.taboo) && r.taboo.length === 4)
        .map((r) => ({ word: r.word as string, taboo: r.taboo as TabooCard["taboo"], difficulty: Number(r.difficulty) || 1 }));
      bank = { outsider, taboo };
    } catch {
      pending = null; // نحاول مرة ثانية الجولة الجاية
    }
  })();
  const wait = pending;
  return Promise.race([wait, new Promise<void>((r) => setTimeout(r, timeoutMs))]);
}

/** فئات «برا السالفة» بكلماتها (فئة فيها أقل من ٣ كلمات بقاعدة البيانات تاخذ كلمات الكود) */
export function outsiderCategories(): typeof OUTSIDER_CATEGORIES {
  if (!bank) return OUTSIDER_CATEGORIES;
  return OUTSIDER_CATEGORIES.map((c) => {
    const words = bank!.outsider[c.id];
    return words && words.length >= 3 ? { ...c, words } : c;
  });
}

/** بطاقات «ولا كلمة» */
export function tabooCards(): TabooCard[] {
  return bank && bank.taboo.length >= 10 ? bank.taboo : TABOO_CARDS;
}
