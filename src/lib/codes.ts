import { randomInt } from "node:crypto";
import { HttpError, adminDb } from "@/lib/server";

/**
 * أكواد التفعيل (تنباع في متجر سلة كبطاقة رقمية، وتنفعّل في qaada.app/redeem).
 * للسيرفر بس: الأكواد ما تطلع إلا للإدارة.
 */

// حروف وأرقام ما تتلخبط ببعض (بدون 0 O 1 I L)
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** كود جديد بالشكل QD-XXXX-XXXX */
export function newCode() {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `QD-${part()}-${part()}`;
}

/** اللي يكتبه المستخدم: أرقام عربية، مسافات، حروف صغيرة… نرجّعه لنفس الشكل */
export function normalizeCode(raw: string) {
  const s = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const body = s.startsWith("QD") ? s.slice(2) : s;
  if (body.length !== 8) return null;
  return `QD-${body.slice(0, 4)}-${body.slice(4)}`;
}

export type Flags = { codes: boolean; store: string | null };

/** إعدادات الدفع بالأكواد (تتغير من لوحة الإدارة) */
export async function siteFlags(): Promise<Flags> {
  const { data } = await adminDb().from("site_flags").select("key, value").in("key", ["paywall_codes", "store_url"]);
  const get = (k: string) => data?.find((r) => r.key === k)?.value;
  const store = get("store_url");
  return { codes: get("paywall_codes") === true, store: typeof store === "string" && store ? store : null };
}

export async function setFlags(f: Partial<Flags>) {
  const rows = [];
  if (f.codes !== undefined) rows.push({ key: "paywall_codes", value: f.codes, updated_at: new Date().toISOString() });
  if (f.store !== undefined) rows.push({ key: "store_url", value: f.store, updated_at: new Date().toISOString() });
  if (!rows.length) return;
  const { error } = await adminDb().from("site_flags").upsert(rows);
  if (error) throw new HttpError(500, error.message);
}

const MESSAGES: Record<string, string> = {
  not_found: "الكود غلط. تأكد منه وجرّب مرة ثانية",
  disabled: "هالكود موقوف. تواصل معنا لو تشوف إنه خطأ",
  used: "هالكود انستخدم قبل",
  yours: "فعّلت هالكود قبل على حسابك ✅",
};

/** يفعّل الكود للحساب. فيه حد لمحاولات الغلط عشان محد يجرّب أكواد عشوائية */
export async function redeem(uid: string, email: string, raw: string) {
  const db = adminDb();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db.from("redeem_attempts").select("id", { count: "exact", head: true }).eq("uid", uid).eq("ok", false).gt("at", since);
  if ((count ?? 0) >= 10) throw new HttpError(429, "محاولات كثيرة. جرّب بعد ساعة");

  const code = normalizeCode(raw);
  if (!code) {
    await db.from("redeem_attempts").insert({ uid, ok: false });
    throw new HttpError(400, "الكود لازم يكون مثل QD-XXXX-XXXX");
  }
  const { data, error } = await db.rpc("redeem_code", { p_code: code, p_uid: uid, p_email: email });
  if (error) throw new HttpError(500, error.message);
  const r = data as { error?: string; plan?: string; ends_at?: string };
  await db.from("redeem_attempts").insert({ uid, ok: !r.error });
  if (r.error) throw new HttpError(r.error === "yours" ? 409 : 400, MESSAGES[r.error] ?? "ما زبط الكود");
  return { plan: r.plan!, ends_at: r.ends_at! };
}
