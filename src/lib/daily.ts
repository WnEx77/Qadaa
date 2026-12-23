import { supabase } from "./room";
import { type Question, fetchAllQuestionRows } from "./questions";

/** تحدي اليوم: نفس الأسئلة العشر للكل، تتغير منتصف الليل بتوقيت الرياض */

export const DAILY_COUNT = 10;
/** كم سؤال من كل صعوبة، بالترتيب من الأسهل */
const MIX: [1 | 2 | 3, number][] = [
  [1, 3],
  [2, 4],
  [3, 3],
];

export type DailyItem = { id: string; category: string; question: string; image?: string | null; options: string[]; answer: string };
export type Mark = "c" | "w" | "t"; // صح، غلط، خلص الوقت
export type DailyResult = { score: number; marks: Mark[]; picks: (string | null)[] };

const RIYADH_OFFSET = 3 * 60 * 60 * 1000; // الرياض UTC+3 طول السنة
const DAY = 24 * 60 * 60 * 1000;

/** تاريخ اليوم في الرياض، مثل 2026-12-19 */
export function todayKey(now = Date.now()) {
  return new Date(now + RIYADH_OFFSET).toISOString().slice(0, 10);
}

export function msUntilNext(now = Date.now()) {
  const local = now + RIYADH_OFFSET;
  return Math.ceil(local / DAY) * DAY - local;
}

export function dateLabel(key: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-arab", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${key}T00:00:00Z`),
  );
}

/** رقم عشوائي ثابت لنفس التاريخ */
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(list: T[], rand: () => number) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const CACHE_KEY = "qadaa-daily-cache";
const RESULTS_KEY = "qadaa-daily";
const PROGRESS_KEY = "qadaa-daily-progress";

/** محاولة اليوم وهي شغّالة: تنحفظ بعد كل خطوة عشان تحديث الصفحة ما يرجّعك للبداية */
export type DailyProgress = {
  date: string;
  score: number;
  marks: Mark[];
  picks: (string | null)[];
  /** رقم السؤال المفتوح الحين (ما انجاوب)، أو null */
  open: number | null;
};

export function loadProgress(key: string): DailyProgress | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "null") as DailyProgress | null;
    return p?.date === key && Array.isArray(p.marks) ? p : null;
  } catch {
    return null;
  }
}

export function saveProgress(p: DailyProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {}
}

export function clearProgress() {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {}
}

/** أسئلة اليوم: نحفظها أول مرة عشان ما تتغير لو انضافت أسئلة بنص اليوم */
export async function loadDaily(key: string): Promise<DailyItem[]> {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (cached?.date === key && cached.items?.length === DAILY_COUNT) return cached.items;
  } catch {}

  const db = supabase();
  const [ids, { data: cats }] = await Promise.all([
    fetchAllQuestionRows<{ id: string; difficulty: number }>("id, difficulty"),
    db.from("categories").select("id, name, emoji"),
  ]);
  if (!ids.length) throw new Error("no questions");

  const rand = seeded(`qadaa-${key}`);
  const chosen: string[] = [];
  for (const [d, n] of MIX) {
    const pool = ids.filter((q) => q.difficulty === d).map((q) => q.id as string);
    chosen.push(...seededShuffle(pool, rand).slice(0, n));
  }

  const { data: rows, error: e2 } = await db
    .from("questions")
    .select("id, category, question, answer, wrong1, wrong2, wrong3, image_url")
    .in("id", chosen);
  if (e2 || !rows) throw e2 ?? new Error("no questions");

  const label = (id: string) => {
    const c = cats?.find((x) => x.id === id);
    return c ? `${c.emoji} ${c.name}` : "";
  };
  const items = chosen
    .map((id) => rows.find((r) => r.id === id) as Pick<Question, "id" | "category" | "question" | "answer" | "wrong1" | "wrong2" | "wrong3" | "image_url"> | undefined)
    .filter((q): q is NonNullable<typeof q> => !!q)
    .map((q) => ({
      id: q.id,
      category: label(q.category),
      question: q.question,
      image: q.image_url,
      answer: q.answer,
      options: seededShuffle([q.answer, q.wrong1, q.wrong2, q.wrong3].filter((x): x is string => !!x), rand),
    }));

  localStorage.setItem(CACHE_KEY, JSON.stringify({ date: key, items }));
  return items;
}

export function savedResults(): Record<string, DailyResult> {
  try {
    return JSON.parse(localStorage.getItem(RESULTS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveResult(key: string, r: DailyResult) {
  const all = savedResults();
  all[key] = r;
  const keep = Object.keys(all).sort().slice(-90);
  localStorage.setItem(RESULTS_KEY, JSON.stringify(Object.fromEntries(keep.map((k) => [k, all[k]]))));
}

/** كم يوم ورا بعض لعبت لين اليوم (أو أمس لو ما لعبت اليوم للحين) */
export function streak(key: string) {
  const all = savedResults();
  let d = new Date(`${key}T00:00:00Z`).getTime();
  if (!all[key]) d -= DAY;
  let n = 0;
  while (all[new Date(d).toISOString().slice(0, 10)]) {
    n++;
    d -= DAY;
  }
  return n;
}

/** «يوم واحد»، «يومين»، «٣ أيام»، «١١ يوم» */
export function daysLabel(n: number) {
  const ar = (x: number) => x.toLocaleString("ar-SA");
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومين";
  if (n <= 10) return `${ar(n)} أيام`;
  return `${ar(n)} يوم`;
}

export const MARK_EMOJI: Record<Mark, string> = { c: "🟩", w: "🟥", t: "⬜" };
