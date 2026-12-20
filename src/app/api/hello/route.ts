import { accountFrom, adminDb, handler, isVerified } from "@/lib/server";

/** يقول إذا الحساب متفعّل وإذا هو من الإدارة، ويسجّل زيارة صاحب الشاشة (touch) */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  const body = (await req.json().catch(() => ({}))) as { touch?: boolean };
  const verified = await isVerified(a).catch(() => a.verified);
  const admin = verified && a.isAdminEmail;
  if (body.touch === false || !verified) return { admin, verified };
  try {
    await adminDb().rpc("touch_host", { p_uid: a.uid, p_email: a.email, p_name: a.name, p_photo: a.photo });
  } catch (e) {
    console.error("touch_host", e);
  }
  return { admin, verified };
});
