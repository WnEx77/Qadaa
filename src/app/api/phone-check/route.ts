import { adminDb, handler, HttpError } from "@/lib/server";
import { normalizePhone } from "@/lib/phone";

/** قبل الحساب الجديد: هل الرقم مستخدم في حساب ثاني؟ */
export const POST = handler(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { phone?: string };
  const phone = normalizePhone(String(body.phone ?? ""));
  if (!phone) throw new HttpError(400, "رقم الجوال مكتوب غلط");
  const { data, error } = await adminDb().from("hosts").select("uid").eq("phone", phone).maybeSingle();
  if (error) throw new Error(error.message);
  return { available: !data };
});
