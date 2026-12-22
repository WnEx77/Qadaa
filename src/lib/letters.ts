/** «اسم حيوان جماد»: الحروف والخانات وطريقة الحساب */
import { normalizeAnswer, shuffled } from "./answer-match";

/** الحروف اللي تنلعب (شلنا الصعبة: ث ذ ض ظ غ) */
export const LETTERS = ["ا", "ب", "ت", "ج", "ح", "خ", "د", "ر", "ز", "س", "ش", "ص", "ط", "ع", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي"];

export const CAT_SETS: string[][] = [
  ["اسم", "حيوان", "نبات", "جماد", "بلد"],
  ["اسم", "حيوان", "نبات", "جماد", "بلد", "أكلة"],
  ["اسم", "حيوان", "جماد", "بلد", "أكلة", "مهنة"],
];

export function pickLetters(n: number): string[] {
  return shuffled(LETTERS).slice(0, n);
}

/** توحيد الحرف الأول: نفس توحيد المطابقة بدون شيل «ال» */
function plain(s: string) {
  return s
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه");
}

/** الكلمة تبدأ بالحرف؟ «الليمون» تنحسب لـ«ل» و«الأردن» لـ«ا»، بس «البرازيل» ما تنحسب لـ«ا» */
export function startsWithLetter(word: string, letter: string): boolean {
  const w = plain(word).replace(/^[^\p{L}]+/u, "");
  const l = plain(letter);
  if (!w) return false;
  if (w.startsWith("ال") && w.length > 3) return w.slice(2).startsWith(l);
  return w.startsWith(l);
}

export type CellStatus = "empty" | "bad" | "ok";

/** حالة كل خانة: فاضية، مرفوضة (حرف غلط أو رفضتها الشاشة)، مقبولة */
export function cellStatus(answer: string | undefined, letter: string, override: "ok" | "bad" | undefined): CellStatus {
  const a = (answer ?? "").trim();
  if (!a) return "empty";
  if (override) return override;
  return startsWithLetter(a, letter) ? "ok" : "bad";
}

/**
 * نقاط الجولة: المقبول اللي ما كتبه غيرك ١٠، والمكرر ٥، والباقي صفر.
 * ترجع نقاط كل خانة (مفتاحها لاعب:خانة) ومجموع كل لاعب
 */
export function scoreRound(
  answers: Record<string, string[]>,
  cats: number,
  status: (pid: string, ci: number) => CellStatus,
) {
  const cell: Record<string, number> = {};
  const total: Record<string, number> = {};
  const ids = Object.keys(answers);
  for (let ci = 0; ci < cats; ci++) {
    const counts = new Map<string, number>();
    for (const pid of ids) {
      if (status(pid, ci) !== "ok") continue;
      const n = normalizeAnswer(answers[pid][ci] ?? "");
      counts.set(n, (counts.get(n) ?? 0) + 1);
    }
    for (const pid of ids) {
      const ok = status(pid, ci) === "ok";
      const pts = ok ? ((counts.get(normalizeAnswer(answers[pid][ci] ?? "")) ?? 0) > 1 ? 5 : 10) : 0;
      cell[`${pid}:${ci}`] = pts;
      total[pid] = (total[pid] ?? 0) + pts;
    }
  }
  return { cell, total };
}
