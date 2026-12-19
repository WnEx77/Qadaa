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
