/** أشياء مشتركة بين الشاشة والسيرفر لإعدادات الألعاب (بدون كاش السيرفر) */
export type Badge = "new" | "soon";
export const BADGES: Record<Badge, string> = { new: "جديدة 🆕", soon: "قريباً ⏳" };

export type Banner = { id: string; text: string; tone: "info" | "party" | "warn"; link: string | null; on: boolean };

/** يرتّب قائمة ألعاب حسب ترتيب الإدارة. اللي ما لها ترتيب تبقى بمكانها الأصلي بعد المرتّبة */
export function sortGames<T>(list: T[], kindOf: (g: T) => string, order: string[]): T[] {
  const rank = (g: T) => {
    const i = order.indexOf(kindOf(g));
    return i < 0 ? order.length + list.indexOf(g) : i;
  };
  return [...list].sort((a, b) => rank(a) - rank(b));
}

/** صفحة الرئيسية تستخدم أسماء غير معرّفات الشاشة لبعض الألعاب */
export const SLUG_TO_KIND: Record<string, string> = { "challenge-board": "board", "no-word": "taboo" };
export const kindOfSlug = (slug: string) => SLUG_TO_KIND[slug] ?? slug;

/** كل أنواع الألعاب اللي السيرفر يقبلها في الإحصائيات */
export const KINDS = ["fastest", "board", "outsider", "taboo", "top10", "codenames", "hive", "mafia", "draw", "whois", "proverb", "color", "geo", "guess", "emoji", "letters", "lies", "wave", "funny", "uno", "trap", "password", "baloot"];
