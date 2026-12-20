import { accountFrom, adminDb, handler, HttpError } from "@/lib/server";
import { normalizePhone } from "@/lib/phone";

/** يربط رقم الجوال بالحساب الجديد. الرقم ما يتكرر بين حسابين (قيد unique في الجدول) */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  const body = (await req.json().catch(() => ({}))) as { phone?: string };
  const phone = normalizePhone(String(body.phone ?? ""));
  if (!phone) throw new HttpError(400, "رقم الجوال مكتوب غلط");
  const db = adminDb();

  const { data: mine } = await db.from("hosts").select("phone").eq("uid", a.uid).maybeSingle();
  if (mine?.phone && mine.phone !== phone) throw new HttpError(409, "حسابك مربوط برقم ثاني");
  if (mine?.phone === phone) return { ok: true };

  const { error } = mine
    ? await db.from("hosts").update({ phone }).eq("uid", a.uid)
    : await db.from("hosts").insert({ uid: a.uid, email: a.email, name: a.name, photo: a.photo, phone, visits: 0 });
  if (error) {
    if (error.code === "23505") throw new HttpError(409, "رقم الجوال هذا مسجّل في حساب ثاني");
    throw new Error(error.message);
  }
  return { ok: true };
});
