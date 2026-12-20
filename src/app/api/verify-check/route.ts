import { accountFrom, adminDb, handler, HttpError, isVerified } from "@/lib/server";
import { MAX_ATTEMPTS, cleanCode, hashCode, sameHash } from "@/lib/codes";

/** يتأكد من الرمز، ولو صح يتفعّل الحساب */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (await isVerified(a)) return { verified: true };
  const body = (await req.json().catch(() => ({}))) as { code?: string };
  const code = cleanCode(String(body.code ?? ""));
  if (code.length !== 6) throw new HttpError(400, "الرمز ٦ أرقام");
  const db = adminDb();

  const { data: row } = await db.from("email_codes").select("email, code_hash, expires_at, attempts").eq("uid", a.uid).maybeSingle();
  if (!row || row.email !== a.email) throw new HttpError(400, "اطلب رمز جديد");
  if (Date.parse(row.expires_at) < Date.now()) throw new HttpError(400, "الرمز انتهى. اطلب رمز جديد");
  if (row.attempts >= MAX_ATTEMPTS) throw new HttpError(429, "محاولات كثيرة. اطلب رمز جديد");

  if (!sameHash(row.code_hash, hashCode(a.uid, code))) {
    await db.from("email_codes").update({ attempts: row.attempts + 1 }).eq("uid", a.uid);
    const left = MAX_ATTEMPTS - row.attempts - 1;
    const tries = left === 1 ? "محاولة وحدة" : left === 2 ? "محاولتين" : `${left} محاولات`;
    throw new HttpError(400, left > 0 ? `الرمز غلط. باقي لك ${tries}` : "الرمز غلط. اطلب رمز جديد");
  }

  const now = new Date().toISOString();
  const { data: host } = await db.from("hosts").select("uid").eq("uid", a.uid).maybeSingle();
  const { error } = host
    ? await db.from("hosts").update({ email_verified_at: now }).eq("uid", a.uid)
    : await db.from("hosts").insert({ uid: a.uid, email: a.email, name: a.name, photo: a.photo, visits: 0, email_verified_at: now });
  if (error) throw new Error(error.message);
  await db.from("email_codes").delete().eq("uid", a.uid);
  return { verified: true };
});
