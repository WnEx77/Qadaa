/** مطابقة الأجوبة المكتوبة: يوحّد الكتابة العربية ويتسامح مع غلطة إملائية بسيطة */

export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // تشكيل وتطويل
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .split(/[\s\-_.,،؛!?؟"'«»()]+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w))
    .join("")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** كم غلطة نسامح فيها حسب طول الجواب */
const tolerance = (len: number) => (len <= 3 ? 0 : len <= 6 ? 1 : len <= 12 ? 2 : Math.floor(len * 0.17));

/** هل الجواب المكتوب يطابق أي صيغة مقبولة؟ */
export function matches(guess: string, forms: string[]): boolean {
  const g = normalizeAnswer(guess);
  if (!g) return false;
  return forms.some((f) => {
    const n = normalizeAnswer(f);
    if (!n) return false;
    if (n === g) return true;
    if (Math.abs(n.length - g.length) > tolerance(n.length)) return false;
    return editDistance(g, n) <= tolerance(n.length);
  });
}

/** خلط مصفوفة (نسخة جديدة) */
export function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** الأرقام الإنجليزية → عربية (٠١٢…) */
export const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

/** لو الجواب رقم واحد (ممكن معه كلمة قبله أو بعده مثل «٨ دقايق»): يرجّع اللي قبله واللي بعده */
export function numericAnswer(answer: string): { prefix: string; suffix: string } | null {
  const m = /^([^0-9٠-٩]{0,20}?)([0-9٠-٩][0-9٠-٩٫٬,.]*)([^0-9٠-٩]{0,20})$/.exec(answer.trim());
  return m ? { prefix: m[1], suffix: m[3] } : null;
}

/** فخ رقمي: يوحّد الأرقام، ولو كتب الرقم بس نحط معه نفس كلمات الجواب */
export function shapeNumeric(text: string, shape: { prefix: string; suffix: string }): string {
  const t = arDigits(text.trim());
  return /^[٠-٩][٠-٩٫٬,.]*$/.test(t) ? `${shape.prefix}${t}${shape.suffix}`.trim() : t;
}

const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const YEAR = /^(?:(?:سنة|عام)\s*)?([0-9]{4})\s*(?:م|هـ|ه)?$/;

/** لو الجواب سنة (١٩٧٧، «سنة ٢٠١٩م»): يرجّع رقمها. سؤال يبدأ بـ«كم» عدد مو سنة */
export function yearOf(answer: string, question = ""): number | null {
  if (/^\s*كم/.test(question)) return null;
  const m = YEAR.exec(latin(answer.trim()));
  const y = m ? Number(m[1]) : NaN;
  return y >= 1000 && y <= 2100 ? y : null;
}

/** في أسئلة السنوات نقبل سنة زيادة أو سنة ناقص */
export function nearYear(guess: string, answer: string, question = ""): boolean {
  const y = yearOf(answer, question);
  const g = /[0-9٠-٩]{4}/.exec(guess);
  return y !== null && g !== null && Math.abs(Number(latin(g[0])) - y) <= 1;
}

/** «١٩٧٦ – ١٩٧٨» للمقدم */
export function yearRange(answer: string, question = ""): string | null {
  const y = yearOf(answer, question);
  return y === null ? null : `${arDigits(String(y - 1))} – ${arDigits(String(y + 1))}`;
}
