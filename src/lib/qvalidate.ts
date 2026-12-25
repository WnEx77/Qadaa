/** التحقق من سؤال قبل ما ينضاف: نفس القواعد في صفحة الإدارة وفي السيرفر */

import { nearYear } from "./answer-match";

export type NewQuestion = {
  category: string;
  difficulty: number;
  question: string;
  answer: string;
  wrong1: string;
  wrong2: string;
  wrong3: string;
  hint: string | null;
  image_url: string | null;
  source: string | null;
};

export const QUESTION_COLUMNS = [
  "category",
  "difficulty",
  "question",
  "answer",
  "wrong1",
  "wrong2",
  "wrong3",
  "hint",
  "image_url",
  "source",
] as const;

const clean = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** يرجّع السؤال منظّف، أو سبب رفضه */
export function validateQuestion(
  raw: Record<string, unknown>,
  categoryIds: string[],
): { ok: true; q: NewQuestion } | { ok: false; error: string } {
  const category = clean(raw.category, 40);
  const difficultyText = clean(raw.difficulty, 10);
  const difficulty =
    { سهل: 1, متوسط: 2, صعب: 3, easy: 1, medium: 2, hard: 3 }[difficultyText.toLowerCase()] ?? Number(difficultyText);
  const q: NewQuestion = {
    category,
    difficulty,
    question: clean(raw.question, 300),
    answer: clean(raw.answer, 120),
    wrong1: clean(raw.wrong1, 120),
    wrong2: clean(raw.wrong2, 120),
    wrong3: clean(raw.wrong3, 120),
    hint: clean(raw.hint, 200) || null,
    image_url: clean(raw.image_url, 500) || null,
    source: clean(raw.source, 100) || null,
  };
  if (!q.category) return { ok: false, error: "الفئة فاضية" };
  if (!categoryIds.includes(q.category)) return { ok: false, error: `الفئة «${q.category}» مو موجودة` };
  if (![1, 2, 3].includes(q.difficulty)) return { ok: false, error: "الصعوبة لازم ١ أو ٢ أو ٣" };
  if (q.question.length < 5) return { ok: false, error: "السؤال قصير أو فاضي" };
  if (q.question.startsWith("مثال")) return { ok: false, error: "هذا سطر المثال من القالب" };
  if (!q.answer) return { ok: false, error: "الجواب فاضي" };
  const wrongs = [q.wrong1, q.wrong2, q.wrong3];
  if (wrongs.some((w) => !w)) return { ok: false, error: "لازم ٣ أجوبة غلط" };
  const norm = (s: string) => s.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
  const all = [q.answer, ...wrongs].map(norm);
  if (new Set(all).size !== 4) return { ok: false, error: "فيه خيارين متشابهين" };
  if (wrongs.some((w) => nearYear(w, q.answer, q.question)))
    return { ok: false, error: "الجواب سنة: الخيارات الغلط لازم تبعد عنه سنتين أو أكثر (نقبل سنة زيادة أو ناقص)" };
  if (q.image_url && !/^https:\/\//.test(q.image_url) && !/^gplace:[A-Za-z0-9_-]{10,300}(#\d{1,2})?$/.test(q.image_url))
    return { ok: false, error: "رابط الصورة لازم يبدأ بـ https://" };
  return { ok: true, q };
}
