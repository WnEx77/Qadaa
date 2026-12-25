import { supabase } from "./room";

export type Category = { id: string; name: string; emoji: string; sort: number };

export type Question = {
  id: string;
  category: string;
  difficulty: 1 | 2 | 3;
  question: string;
  answer: string;
  wrong1: string | null;
  wrong2: string | null;
  wrong3: string | null;
  hint: string | null;
  image_url: string | null;
};

const SEEN_KEY = "qadaa-seen-questions";
const SEEN_LIMIT = 2000;

/** الأسئلة اللي انلعبت على هذا الجهاز، عشان ما تتكرر */
export function seenQuestions(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function markSeen(ids: string[]) {
  const all = [...new Set([...seenQuestions(), ...ids])].slice(-SEEN_LIMIT);
  localStorage.setItem(SEEN_KEY, JSON.stringify(all));
}

/** فئات أسئلتها تحتاج الخيارات على الشاشة: ما تنفع في لوحة التحدي ولا الفخ */
export const CHOICES_ONLY = new Set(["truth"]);

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase()
    .from("categories")
    .select("id, name, emoji, sort")
    .order("sort");
  if (error) throw error;
  return data ?? [];
}

/**
 * يجيب أسئلة عشوائية من فئة. لو الأسئلة الجديدة خلصت، يرجع يكرر القديمة
 * بدل ما توقف اللعبة.
 */
export async function fetchQuestions(
  category: string,
  count: number,
  difficulty: 1 | 2 | 3 | null = null,
): Promise<Question[]> {
  const exclude = seenQuestions();
  const call = (ex: string[]) =>
    supabase().rpc("random_questions", {
      p_category: category,
      p_difficulty: difficulty,
      p_count: count,
      p_exclude: ex,
    });

  let { data, error } = await call(exclude);
  if (error) throw error;
  if ((data?.length ?? 0) < count && exclude.length) {
    ({ data, error } = await call([]));
    if (error) throw error;
  }
  return (data ?? []) as Question[];
}

/** الخيارات الأربعة مخلوطة */
export function shuffledOptions(q: Question): string[] {
  const opts = [q.answer, q.wrong1, q.wrong2, q.wrong3].filter((x): x is string => !!x);
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}

/** يقرأ كل الأسئلة الفعّالة على دفعات، لأن Supabase يرجّع ألف صف بالمرة كحد أقصى */
export async function fetchAllQuestionRows<T>(columns: string, onlyActive = true): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase().from("questions").select(columns).order("id").range(from, from + 999);
    if (onlyActive) q = q.eq("active", true);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}
