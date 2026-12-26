import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createRemoteJWKSet, jwtVerify } from "jose";

/** هذا الملف للسيرفر بس: فيه المفتاح السري، وما ينرسل للمتصفح أبداً */

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "qaada-40b6c";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://pmirsjwkdvfdkrfxslem.supabase.co";
const SECRET = process.env.SUPABASE_SECRET_KEY ?? "";

/** الإيميلات اللي تقدر تفتح لوحة الإدارة، مفصولة بفاصلة */
const ADMINS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const GOOGLE_KEYS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export type Account = { uid: string; email: string; name: string; photo: string | null; admin: boolean; verified: boolean };

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** يتحقق من توكن Firebase اللي جا مع الطلب، ويرجّع صاحبه */
export async function accountFrom(req: Request): Promise<Account> {
  if (!PROJECT_ID) throw new HttpError(503, "Firebase ما انربط للحين");
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "لازم تسجّل دخول");
  try {
    const { payload } = await jwtVerify(token, GOOGLE_KEYS, {
      issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      audience: PROJECT_ID,
    });
    const email = String(payload.email ?? "").toLowerCase();
    if (!payload.sub || !email) throw new Error("no email");
    // الإدارة تحتاج إيميل مؤكد: عشان محد يسوي حساب بكلمة مرور على إيميل المدير
    const verified = payload.email_verified === true;
    return {
      uid: payload.sub,
      email,
      name: String(payload.name ?? email.split("@")[0]),
      photo: typeof payload.picture === "string" ? payload.picture : null,
      admin: verified && ADMINS.includes(email),
      verified,
    };
  } catch {
    throw new HttpError(401, "الدخول انتهى، سجّل من جديد");
  }
}

export async function adminFrom(req: Request): Promise<Account> {
  const a = await accountFrom(req);
  if (!a.admin) throw new HttpError(403, "هالصفحة للإدارة بس");
  return a;
}

let db: SupabaseClient | null = null;
/** اتصال Supabase بالمفتاح السري: يتخطى الحماية، فلا يُستخدم إلا بعد التحقق من الشخص */
export function adminDb(): SupabaseClient {
  if (!SECRET) throw new HttpError(503, "SUPABASE_SECRET_KEY ناقص في إعدادات Vercel");
  if (!db) db = createClient(SUPABASE_URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });
  return db;
}

/** يحفظ الخطأ في site_errors عشان يطلع في التقرير الأسبوعي. ما يرمي خطأ أبداً */
export async function logError(source: "server" | "client", place: string, message: string) {
  try {
    if (!SECRET) return;
    await adminDb().from("site_errors").insert({ source, place: place.slice(0, 200), message: message.slice(0, 500) });
  } catch {
    // لو فشل الحفظ نفسه ما نسوي شي
  }
}

/** يلف الدالة: يرجّع JSON، ويحوّل الأخطاء لرسالة واضحة */
export function handler(fn: (req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      return Response.json(await fn(req), { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      const error = e instanceof Error ? e.message : "صار خطأ";
      if (status === 500) {
        console.error(e);
        await logError("server", new URL(req.url).pathname, error);
      }
      return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
    }
  };
}
