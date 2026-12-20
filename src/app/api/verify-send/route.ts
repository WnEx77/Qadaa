import { accountFrom, adminDb, handler, HttpError, isVerified } from "@/lib/server";
import { CODE_TTL_MIN, MAX_SENDS_PER_HOUR, RESEND_COOLDOWN_S, hashCode, newCode } from "@/lib/codes";
import { sendVerifyCode } from "@/lib/mailer";

/** يرسل رمز تفعيل من ٦ أرقام على إيميل الحساب */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (await isVerified(a)) return { verified: true };
  const db = adminDb();
  const now = Date.now();

  const { data: prev } = await db.from("email_codes").select("sends, window_start, last_sent").eq("uid", a.uid).maybeSingle();
  let sends = 1;
  let windowStart = new Date(now).toISOString();
  if (prev) {
    const wait = RESEND_COOLDOWN_S - Math.floor((now - Date.parse(prev.last_sent)) / 1000);
    if (wait > 0) throw new HttpError(429, `استنى ${wait} ثانية وبعدها تقدر ترسل رمز جديد`);
    if (now - Date.parse(prev.window_start) < 3600_000) {
      if (prev.sends >= MAX_SENDS_PER_HOUR) throw new HttpError(429, "أرسلنا رموز كثيرة. جرّب بعد ساعة");
      sends = prev.sends + 1;
      windowStart = prev.window_start;
    }
  }

  const code = newCode();
  const { error } = await db.from("email_codes").upsert({
    uid: a.uid,
    email: a.email,
    code_hash: hashCode(a.uid, code),
    expires_at: new Date(now + CODE_TTL_MIN * 60_000).toISOString(),
    attempts: 0,
    sends,
    window_start: windowStart,
    last_sent: new Date(now).toISOString(),
  });
  if (error) throw new Error(error.message);

  const site = process.env.NEXT_PUBLIC_SITE_URL || req.headers.get("origin") || new URL(req.url).origin;
  await sendVerifyCode(a.email, a.name, code, site);
  return { sent: true, cooldown: RESEND_COOLDOWN_S };
});
