import { supabase } from "./room";
import { markSeenIds, unseenFirst } from "./seen";

/** مثل: بدايته تطلع على الشاشة، والباقي يكمله اللي يضغط الجرس أول */
export type Proverb = { id: string; start: string; end: string };

/** يحوّل «كمّل المثل: اللي ما يعرف الصقر …» إلى بداية المثل */
export function proverbStart(question: string): string | null {
  const m = question.match(/^\s*كم[ّ]?ل المثل[:：]?\s*(.+?)\s*(?:…|\.\.\.)?\s*$/);
  return m ? m[1].trim() : null;
}

/** أمثال من بنك الأسئلة (فئة الأمثال)، اللي ما انلعبت على الجهاز أول */
export async function loadProverbs(count: number): Promise<Proverb[]> {
  const { data, error } = await supabase()
    .from("questions")
    .select("id, question, answer")
    .eq("category", "proverbs")
    .eq("active", true)
    .range(0, 999);
  if (error) throw error;
  const list = (data ?? [])
    .map((q) => ({ id: q.id as string, start: proverbStart(q.question as string), end: (q.answer as string).trim() }))
    .filter((p): p is Proverb => !!p.start && !!p.end);
  return unseenFirst("questions", list, (p) => p.id).slice(0, count);
}

export const markProverbSeen = (id: string) => markSeenIds("questions", [id]);
