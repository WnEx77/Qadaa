import { accountFrom, adminDb, handler } from "@/lib/server";
import { cleanCalibration } from "@/lib/colors";

/** إعدادات شاشة صاحب الحساب: معايرة الألوان. {} = نجيبها، {color} = نحفظها، {color: null} = نمسحها */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (!a.verified) return { color: null };
  const body = (await req.json().catch(() => ({}))) as { color?: unknown };
  const db = adminDb();
  if ("color" in body) {
    const color = body.color === null ? null : cleanCalibration(body.color);
    const { error } = await db.from("screen_settings").upsert({ uid: a.uid, color, updated_at: new Date().toISOString() });
    return { ok: !error, color };
  }
  const { data } = await db.from("screen_settings").select("color").eq("uid", a.uid).maybeSingle();
  return { color: cleanCalibration(data?.color) };
});
