import { SUPPORT_EMAIL } from "./games";
import { supabase } from "./room";

export type Feedback = {
  kind: "report" | "suggestion";
  message: string;
  questionId?: string | null;
  questionText?: string | null;
  category?: string | null;
  suggestedAnswer?: string | null;
  name?: string | null;
  page?: string | null;
};

/**
 * يرسل البلاغ أو الاقتراح لجدول feedback في Supabase.
 * لو الجدول مو موجود أو صار خطأ، يرجّع رابط إيميل جاهز بدل ما يضيع الكلام.
 */
export async function sendFeedback(f: Feedback): Promise<{ ok: true } | { ok: false; mailto: string }> {
  const row = {
    kind: f.kind,
    message: f.message.trim().slice(0, 1000),
    question_id: f.questionId ?? null,
    question_text: f.questionText?.slice(0, 500) ?? null,
    category: f.category?.slice(0, 60) ?? null,
    suggested_answer: f.suggestedAnswer?.slice(0, 200) ?? null,
    name: f.name?.trim().slice(0, 40) || null,
    page: f.page?.slice(0, 60) ?? null,
  };
  try {
    const { error } = await supabase().from("feedback").insert(row);
    if (!error) return { ok: true };
  } catch {
    /* نكمل للإيميل */
  }
  const subject = f.kind === "report" ? "🚩 بلاغ عن سؤال في قعدة" : "💡 اقتراح سؤال لقعدة";
  const body = [
    f.questionText ? `السؤال: ${f.questionText}` : "",
    f.category ? `الفئة: ${f.category}` : "",
    f.suggestedAnswer ? `الجواب: ${f.suggestedAnswer}` : "",
    `الملاحظة: ${f.message}`,
    f.name ? `الاسم: ${f.name}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { ok: false, mailto: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}
