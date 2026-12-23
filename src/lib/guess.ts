import { supabase } from "./room";

/** خمّنها: أسئلة جوابها رقم */
export type GuessMode = "saudi" | "gulf" | "world";

export type GuessQuestion = {
  id: string;
  mode: GuessMode;
  category: string;
  question: string;
  note: string | null;
  unit: string;
  answer: number;
  explanation: string | null;
  source_url: string;
  as_of: number | null;
  difficulty: number;
};

/** رقم خيار «وين» في الإعدادات ← الوضع (٠ = منوّع) */
export const REGION_MODES: Record<number, GuessMode[]> = {
  1: ["saudi"],
  2: ["gulf"],
  3: ["world"],
  0: ["saudi", "gulf", "world"],
};
export const MODE_LABELS: Record<GuessMode, string> = { saudi: "🇸🇦 السعودية", gulf: "🌴 الخليج", world: "🌍 العالم" };

/** كم مرة بعيد عن الجواب (١ = بالضبط) */
export const ratioOff = (guess: number, answer: number) =>
  guess > 0 && answer > 0 ? Math.max(guess / answer, answer / guess) : Infinity;

/** النقاط حسب القرب: بالضبط = ١٢، ٥٪ = ١٠، ١٠٪ = ٨، ٢٥٪ = ٦، ٥٠٪ = ٤، الضعف = ٢ */
export function guessScore(guess: number, answer: number) {
  const r = ratioOff(guess, answer);
  if (r <= 1.005) return 12;
  if (r <= 1.05) return 10;
  if (r <= 1.1) return 8;
  if (r <= 1.25) return 6;
  if (r <= 1.5) return 4;
  if (r <= 2) return 2;
  return 0;
}

const ar = (n: number, digits = 1) => n.toLocaleString("ar-SA", { maximumFractionDigits: digits });

/** رقم كبير بالكلام: ٢٫٥ مليون، ١٢ ألف، ٣٫١ مليار */
export function bigText(n: number) {
  const a = Math.abs(n);
  if (a >= 1e12) return `${ar(n / 1e12, 2)} تريليون`;
  if (a >= 1e9) return `${ar(n / 1e9, 2)} مليار`;
  if (a >= 1e6) return `${ar(n / 1e6, 2)} مليون`;
  if (a >= 1e4) return `${ar(n / 1e3, 1)} ألف`;
  if (a >= 100) return ar(Math.round(n), 0);
  return ar(n, a < 1 ? 3 : 2);
}

/** «أكثر بـ٢٣٪» أو «أقل بـ×٣» */
export function offText(guess: number, answer: number) {
  if (!(guess > 0)) return "";
  const r = ratioOff(guess, answer);
  if (r <= 1.005) return "بالضبط! 🎯";
  const dir = guess > answer ? "أكثر" : "أقل";
  if (r >= 2) return `${dir} بـ×${ar(r, r >= 10 ? 0 : 1)}`;
  // النسبة من الجواب الصح (٣٢ والجواب ٤٨ = أقل بـ٣٣٪)
  return `${dir} بـ${ar(Math.round((Math.abs(guess - answer) / answer) * 100), 0)}٪`;
}

/** يقرأ الرقم من الجوال: أرقام عربية أو إنجليزية، وفواصل */
export function parseNumber(raw: string): number | null {
  const western = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٫]/g, ".")
    .replace(/[,،٬\s]/g, "");
  if (!/^\d*\.?\d+$|^\d+\.$/.test(western)) return null;
  const n = Number(western);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const SEEN = "qaada-guess-seen";

/** أسئلة الجولة: من السهل للصعب، واللي ما شافها الجهاز أول */
export async function loadGuessQuestions(count: number, modes: GuessMode[]): Promise<GuessQuestion[]> {
  const { data, error } = await supabase()
    .from("guess_questions")
    .select("id, mode, category, question, note, unit, answer, explanation, source_url, as_of, difficulty")
    .in("mode", modes);
  if (error) throw new Error(error.message);
  let seen: string[] = [];
  try {
    seen = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
  } catch {}
  const shuffle = <T,>(a: T[]) =>
    a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const pool = shuffle((data ?? []) as GuessQuestion[]).sort(
    (a, b) => Number(seen.includes(a.id)) - Number(seen.includes(b.id)),
  );
  const want = Array.from({ length: count }, (_, i) => 1 + Math.min(2, Math.floor((i * 3) / count)));
  const picked: GuessQuestion[] = [];
  for (const d of want) {
    // ما نكرر نفس الفئة ورا بعض لو نقدر
    const last = picked.at(-1)?.category;
    const p =
      pool.find((x) => x.difficulty === d && x.category !== last && !picked.includes(x)) ??
      pool.find((x) => x.difficulty === d && !picked.includes(x)) ??
      pool.find((x) => !picked.includes(x));
    if (p) picked.push(p);
  }
  try {
    const next = [...picked.map((p) => p.id), ...seen.filter((id) => !picked.some((p) => p.id === id))].slice(0, 400);
    if (pool.length && pool.every((p) => next.includes(p.id))) localStorage.setItem(SEEN, JSON.stringify(picked.map((p) => p.id)));
    else localStorage.setItem(SEEN, JSON.stringify(next));
  } catch {}
  return picked;
}
