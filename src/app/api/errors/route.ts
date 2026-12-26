import { HttpError, handler, logError } from "@/lib/server";

/** أخطاء الصفحات (لما تطلع شاشة «انكبّت القهوة»): تنحفظ عشان تطلع في التقرير الأسبوعي */
export const POST = handler(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { message?: unknown; page?: unknown };
  const message = String(body.message ?? "").trim();
  if (!message) throw new HttpError(400, "فاضي");
  await logError("client", String(body.page ?? "").slice(0, 200), message);
  return { ok: true };
});
