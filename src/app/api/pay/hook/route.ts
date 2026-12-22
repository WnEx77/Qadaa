import { adminDb, handler } from "@/lib/server";
import { paymentsOn, settle } from "@/lib/pay";

/**
 * ميسر يرسل هنا لما تندفع فاتورة. ما نصدّق اللي في الطلب:
 * ناخذ رقم الفاتورة بس، ونسأل ميسر نفسه عن حالتها قبل ما نفعّل شي
 */
export const POST = handler(async (req) => {
  if (!paymentsOn()) return { ok: false };
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; invoice_id?: unknown };
  const id = typeof body.id === "string" ? body.id : typeof body.invoice_id === "string" ? body.invoice_id : "";
  if (!id || id.length > 64) return { ok: false };
  const { data: pay } = await adminDb().from("payments").select("id").eq("invoice_id", id).single();
  if (!pay) return { ok: false };
  const r = await settle(pay.id);
  return { ok: r.paid };
});
