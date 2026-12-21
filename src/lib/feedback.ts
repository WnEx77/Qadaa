import { SUPPORT_EMAIL } from "./games";
import { supabase } from "./room";
import { closeToast, toast } from "@/components/Dialogs";

export type Feedback = {
  kind: "report" | "suggestion";
  message: string;
  questionId?: string | null;
  questionText?: string | null;
  category?: string | null;
  suggestedAnswer?: string | null;
  name?: string | null;
  /** وسيلة تواصل اختيارية لو يبينا نرد عليه (إيميل، جوال، حساب…) */
  contact?: string | null;
  page?: string | null;
};

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/** يوصل الرسالة لإيميل الدعم مباشرة عن طريق FormSubmit */
async function emailIt(subject: string, fields: Record<string, string>): Promise<boolean> {
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${SUPPORT_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ _subject: subject, _template: "table", _captcha: "false", ...fields }),
      // يكمل الإرسال حتى لو قفل الصفحة
      keepalive: true,
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { success?: string | boolean } | null;
    return data?.success === true || data?.success === "true";
  } catch {
    return false;
  }
}

/**
 * يرسل البلاغ أو الاقتراح لإيميل الدعم مباشرة، ويحفظه بجدول feedback في Supabase.
 * لو الاثنين فشلوا، يرجّع رابط إيميل جاهز بدل ما يضيع الكلام.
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
  const contact = f.contact?.trim().slice(0, 120) || null;
  const subject =
    f.kind === "report" ? "🚩 بلاغ عن سؤال في قعدة" : f.page === "feedback" ? "💬 رأي في قعدة" : "💡 اقتراح سؤال لقعدة";
  const fields: Record<string, string> = Object.fromEntries(
    [
      ["النوع", f.kind === "report" ? "بلاغ" : f.page === "feedback" ? "رأي" : "اقتراح"],
      ["السؤال", row.question_text ?? ""],
      ["الفئة", row.category ?? ""],
      ["الجواب المقترح", row.suggested_answer ?? ""],
      ["الملاحظة", row.message],
      ["الاسم", row.name ?? ""],
      ["التواصل", contact ?? ""],
      ["الصفحة", row.page ?? ""],
      ["رقم السؤال", row.question_id ?? ""],
    ].filter(([, v]) => v),
  );
  // لو كتب إيميل، الرد من الإيميل يروح له مباشرة
  if (contact && looksLikeEmail(contact)) fields._replyto = contact;
  const saveIt = async () => {
    try {
      const { error } = await supabase().from("feedback").insert({ ...row, contact });
      if (!error) return true;
      // لو جدول التواصل للحين ما انضاف في Supabase: نحفظ الرسالة ونلصق التواصل فيها
      if (!contact) return false;
      const retry = await supabase()
        .from("feedback")
        .insert({ ...row, message: `${row.message}\nالتواصل: ${contact}`.slice(0, 1000) });
      return !retry.error;
    } catch {
      return false;
    }
  };
  const busy = toast({ title: "دلّول يرسل…", mood: "think", busy: true });
  // الحفظ في القاعدة سريع، والإيميل (FormSubmit) ياخذ ثواني: ما ننتظره لو انحفظ
  const mail = emailIt(subject, fields);
  const saved = await saveIt();
  if (saved || (await mail)) {
    toast({ title: "وصل! شكراً لك 🙏", mood: "wow" }, busy);
    return { ok: true };
  }
  closeToast(busy);

  const body = [
    f.questionText ? `السؤال: ${f.questionText}` : "",
    f.category ? `الفئة: ${f.category}` : "",
    f.suggestedAnswer ? `الجواب: ${f.suggestedAnswer}` : "",
    `الملاحظة: ${f.message}`,
    f.name ? `الاسم: ${f.name}` : "",
    contact ? `التواصل: ${contact}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { ok: false, mailto: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}
