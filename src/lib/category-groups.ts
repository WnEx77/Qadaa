/** مجموعات الفئات في شاشة الاختيار (الفئة اللي مو هنا تروح «ثانية») */
export const CATEGORY_GROUPS: { title: string; ids: string[] }[] = [
  { title: "🇸🇦 السعودية والخليج", ids: ["saudi", "saudi-places", "vision2030", "riyadh-season", "saudi-brands", "gulf-tv", "proverbs", "ramadan", "food"] },
  { title: "⚽ رياضة", ids: ["football", "saudi-league", "ucl", "world-cup", "legends", "sports", "cars"] },
  { title: "🌍 دول وجغرافيا", ids: ["geography", "capitals", "flags", "flag-pics", "country-facts", "currencies"] },
  { title: "🧠 ثقافة وعلوم", ids: ["general", "islamic-history", "science", "health", "space", "animals", "tech", "records", "truth", "puzzles", "world-brands"] },
  { title: "🎬 ترفيه", ids: ["movies", "marvel", "anime", "videogames"] },
];

/** يقسم الفئات حسب المجموعات، بنفس ترتيبها الأصلي داخل كل مجموعة */
export function groupCategories<T extends { id: string }>(cats: T[]): { title: string; items: T[] }[] {
  const used = new Set<string>();
  const out = CATEGORY_GROUPS.map((g) => {
    const items = cats.filter((c) => g.ids.includes(c.id));
    items.forEach((c) => used.add(c.id));
    return { title: g.title, items };
  });
  const rest = cats.filter((c) => !used.has(c.id));
  if (rest.length) out.push({ title: "✨ ثانية", items: rest });
  return out.filter((g) => g.items.length > 0);
}
