import { accountFrom, adminDb, handler } from "@/lib/server";

/** يسجّل دخول صاحب الشاشة في جدول hosts، ويقول إذا هو من الإدارة */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  const body = (await req.json().catch(() => ({}))) as { touch?: boolean };
  // الحساب ما ينحسب لين يتأكد الإيميل
  if (body.touch === false || !a.verified) return { admin: a.admin };
  try {
    await adminDb().rpc("touch_host", { p_uid: a.uid, p_email: a.email, p_name: a.name, p_photo: a.photo });
  } catch (e) {
    console.error("touch_host", e);
  }
  return { admin: a.admin };
});
