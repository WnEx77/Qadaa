import { supabase, type TeamId } from "./room";
import { unseenFirst } from "./seen";

/**
 * وصّلها: خلية ٥×٥ حروف (أو ٤×٤ من الإعدادات).
 * فريق a (الأصفر) يوصّل اليمين باليسار، وفريق b (الأخضر) يوصّل فوق بتحت.
 * كل خانة = سؤال جوابه يبدأ بالحرف.
 */
/** الحجم الافتراضي */
export const SIZE = 5;

export type HiveQuestion = { id: string; question: string; answer: string };

/** أول حرف من الجواب، بعد ما نشيل «ال» ونوحّد الهمزات */
export function firstLetter(answer: string): string | null {
  let w = answer.trim().split(/\s+/)[0] ?? "";
  w = w.replace(/[\u064B-\u065F\u0670\u0640]/g, "");
  if (w.length > 3 && w.startsWith("ال")) w = w.slice(2);
  const ch = w[0];
  if (!ch) return null;
  if ("أإآاٱ".includes(ch)) return "أ";
  if (ch === "ى") return "ي";
  if (ch === "ة") return "ه";
  if (ch === "ؤ") return "و";
  if (ch === "ئ") return "ي";
  return /[\u0621-\u064A]/.test(ch) ? ch : null;
}

/** يجيب كل الأسئلة ويقسمها حسب أول حرف من الجواب */
export async function loadHivePool(): Promise<Record<string, HiveQuestion[]>> {
  // Supabase يرجّع ألف صف بالمرة، فنجيبها على دفعات
  const data: { id: string; question: string; answer: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: page, error } = await supabase()
      .from("questions")
      .select("id, question, answer")
      .eq("active", true)
      .is("image_url", null)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    data.push(...(page ?? []));
    if (!page || page.length < 1000) break;
  }
  if (!data.length) throw new Error("no questions");
  const pool: Record<string, HiveQuestion[]> = {};
  for (const q of data) {
    const l = firstLetter(q.answer);
    if (!l) continue;
    (pool[l] ??= []).push(q);
  }
  // الأسئلة اللي ما انلعبت على هذا الجهاز أول
  for (const l of Object.keys(pool)) pool[l] = unseenFirst("questions", pool[l], (q) => q.id);
  return pool;
}

/** حروف الخلية: نفضّل الحروف اللي لها أسئلة أكثر، ولو ما كفت نكرر */
export function pickLetters(pool: Record<string, HiveQuestion[]>, size = SIZE): string[] {
  const letters = Object.keys(pool).sort((a, b) => pool[b].length - pool[a].length);
  const chosen = letters.slice(0, size * size);
  let i = 0;
  while (chosen.length < size * size && letters.length) chosen.push(letters[i++ % letters.length]);
  return chosen.sort(() => Math.random() - 0.5);
}

/** جيران الخانة في الخلية (الصفوف الفردية مزحومة نص خانة) */
export function neighbors(i: number, size = SIZE): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  const odd = r % 2 === 1;
  const d = odd
    ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
    : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
  return d
    .map(([dr, dc]) => [r + dr, c + dc])
    .filter(([rr, cc]) => rr >= 0 && rr < size && cc >= 0 && cc < size)
    .map(([rr, cc]) => rr * size + cc);
}

/** هل الفريق وصّل طرفيه؟ يرجّع الطريق لو إيه */
export function winningPath(owner: (TeamId | null)[], team: TeamId, size = SIZE): number[] | null {
  const isStart = (i: number) => (team === "a" ? i % size === 0 : i < size);
  const isGoal = (i: number) => (team === "a" ? i % size === size - 1 : i >= size * (size - 1));
  const prev = new Map<number, number>();
  const queue = owner.map((o, i) => i).filter((i) => owner[i] === team && isStart(i));
  queue.forEach((i) => prev.set(i, -1));
  while (queue.length) {
    const cur = queue.shift()!;
    if (isGoal(cur)) {
      const path = [];
      for (let x = cur; x !== -1; x = prev.get(x)!) path.push(x);
      return path;
    }
    for (const n of neighbors(cur, size)) {
      if (owner[n] === team && !prev.has(n)) {
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  return null;
}
