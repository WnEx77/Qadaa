import { adminDb, handler, HttpError } from "@/lib/server";
import { normalizePhone } from "@/lib/phone";

const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDbJqfe63tVlZkBXtzbz7wGnJv8qg-8cto";
const WRONG = "رقم الجوال أو كلمة المرور غلط";

/**
 * الدخول برقم الجوال: نلقى الإيميل المربوط بالرقم، ونتأكد من كلمة المرور عند Firebase،
 * وبعدها بس نرجّع الإيميل للمتصفح عشان يكمل الدخول. كذا محد يعرف إيميل أحد من رقمه بدون كلمة المرور.
 */
export const POST = handler(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { phone?: string; password?: string };
  const phone = normalizePhone(String(body.phone ?? ""));
  const password = String(body.password ?? "");
  if (!phone) throw new HttpError(400, "رقم الجوال مكتوب غلط");
  if (!password) throw new HttpError(400, "اكتب كلمة المرور");

  const { data, error } = await adminDb().from("hosts").select("email").eq("phone", phone).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.email) throw new HttpError(401, WRONG);

  const origin = req.headers.get("origin") ?? new URL(req.url).origin;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: origin + "/" },
    body: JSON.stringify({ email: data.email, password, returnSecureToken: false }),
  });
  if (!res.ok) {
    const msg = String(((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "");
    if (msg.startsWith("TOO_MANY_ATTEMPTS")) throw new HttpError(429, "محاولات كثيرة. استنى شوي وجرّب مرة ثانية");
    if (msg.startsWith("USER_DISABLED")) throw new HttpError(403, "هالحساب موقوف");
    throw new HttpError(401, WRONG);
  }
  return { email: data.email };
});
