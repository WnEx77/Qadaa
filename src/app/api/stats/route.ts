import { adminDb, handler, HttpError } from "@/lib/server";

/** حد بسيط لكل عنوان: كم طلب بالدقيقة. يكفي يوقف الإغراق من مكان واحد */
const hits = new Map<string, { n: number; at: number }>();
function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.at > 60_000) {
    hits.set(ip, { n: 1, at: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > 30;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** إحصائيات الأجوبة بعد كل لعبة. الدالة في القاعدة مقفلة، وما توصلها إلا من هنا */
export const POST = handler(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const host = req.headers.get("host") ?? "";
  if (origin && new URL(origin).host !== host) throw new HttpError(403, "مو من الموقع");
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?";
  if (limited(ip)) throw new HttpError(429, "طلبات كثيرة");

  const body = (await req.json().catch(() => null)) as { rows?: unknown } | null;
  if (!Array.isArray(body?.rows)) throw new HttpError(400, "الطلب ناقص");
  const rows = body.rows
    .slice(0, 40)
    .map((r) => r as { id?: unknown; answers?: unknown; correct?: unknown })
    .filter((r) => typeof r.id === "string" && UUID.test(r.id))
    .map((r) => {
      const answers = Math.min(Math.max(Math.trunc(Number(r.answers) || 0), 0), 30);
      const correct = Math.min(Math.max(Math.trunc(Number(r.correct) || 0), 0), answers);
      return { id: r.id as string, answers, correct };
    })
    .filter((r) => r.answers > 0);
  if (!rows.length) return { ok: true };
  const { error } = await adminDb().rpc("record_answers", { p_rows: rows });
  if (error) throw new Error(error.message);
  return { ok: true };
});
