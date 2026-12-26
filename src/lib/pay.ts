import { HttpError, adminDb, type Account } from "@/lib/server";
import { siteFlags } from "@/lib/codes";

/** للسيرفر بس: الدفع عن طريق فواتير ميسر. المفتاح السري يضيفه صاحب الموقع في Vercel */

const MOYASAR_KEY = process.env.MOYASAR_SECRET_KEY ?? "";
const API = "https://api.moyasar.com/v1";

/** الدفع يشتغل بس لما يكون مفتاح ميسر موجود. بدونه كل الألعاب مفتوحة مثل قبل */
export const paymentsOn = () => Boolean(MOYASAR_KEY);

/** الألعاب تحتاج تذكرة؟ إيه لو ميسر شغال، أو الإدارة شغّلت الدفع بأكواد متجر سلة */
export async function paywallOn() {
  if (paymentsOn()) return true;
  return (await siteFlags().catch(() => ({ codes: false }))).codes;
}

export type Plan = { id: string; name: string; hours: number; price: number; sort: number; active: boolean };

export type Invoice = { id: string; status: string; amount: number; currency: string; url: string };

async function moyasar<T>(path: string, init?: RequestInit): Promise<T> {
  if (!MOYASAR_KEY) throw new HttpError(503, "الدفع مو مفعّل للحين");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${MOYASAR_KEY}:`).toString("base64")}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("moyasar", res.status, JSON.stringify(data).slice(0, 300));
    throw new HttpError(502, "ما قدرنا نوصل لبوابة الدفع، جرّب بعد شوي");
  }
  return data as T;
}

export const createInvoice = (body: Record<string, unknown>) =>
  moyasar<Invoice>("/invoices", { method: "POST", body: JSON.stringify(body) });

export const fetchInvoice = (id: string) => moyasar<Invoice>(`/invoices/${encodeURIComponent(id)}`);

export async function listPlans(all = false): Promise<Plan[]> {
  let q = adminDb().from("plans").select("id, name, hours, price, sort, active").order("sort");
  if (!all) q = q.eq("active", true);
  const { data, error } = await q;
  if (error) throw new HttpError(500, error.message);
  return data ?? [];
}

/** آخر تذكرة فعّالة (أو null) */
export async function activePass(uid: string) {
  const { data } = await adminDb()
    .from("passes")
    .select("plan, ends_at")
    .eq("uid", uid)
    .gt("ends_at", new Date().toISOString())
    .order("ends_at", { ascending: false })
    .limit(1);
  return data?.[0] ?? null;
}

/** يقدر يبدأ هاللعبة؟ الإدارة والتذكرة الفعّالة وأول مرة لكل لعبة = إيه */
export async function canPlay(a: Account, kind: string) {
  if (a.admin || !(await paywallOn())) return { ok: true as const, why: "open" as const };
  if (await activePass(a.uid)) return { ok: true as const, why: "pass" as const };
  const { data } = await adminDb().from("free_plays").select("kind").eq("uid", a.uid).eq("kind", kind).limit(1);
  if (data?.length) return { ok: false as const, why: "paywall" as const };
  return { ok: true as const, why: "free" as const };
}

/** يتأكد من ميسر إن الفاتورة مدفوعة بنفس المبلغ، ويفعّل التذكرة مرة وحدة */
export async function settle(paymentId: string) {
  const db = adminDb();
  const { data: pay } = await db.from("payments").select("id, uid, amount, invoice_id, status").eq("id", paymentId).single();
  if (!pay?.invoice_id) return { paid: false, status: "missing" };
  if (pay.status === "paid") {
    const { data: pass } = await db.from("passes").select("ends_at").eq("payment_id", pay.id).single();
    return { paid: true, status: "paid", ends_at: pass?.ends_at ?? null };
  }
  const inv = await fetchInvoice(pay.invoice_id);
  if (inv.status === "paid" && inv.amount === pay.amount && inv.currency === "SAR") {
    const { data: ends, error } = await db.rpc("grant_pass", { p_payment: pay.id });
    if (error) throw new HttpError(500, error.message);
    return { paid: true, status: "paid", ends_at: ends as string };
  }
  if (inv.status !== pay.status) await db.from("payments").update({ status: inv.status }).eq("id", pay.id);
  return { paid: false, status: inv.status };
}
