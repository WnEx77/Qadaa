import { HttpError, accountFrom, handler } from "@/lib/server";
import { redeem } from "@/lib/codes";

/** تفعيل كود من متجر سلة على حساب المستخدم */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  const body = (await req.json().catch(() => ({}))) as { code?: string };
  if (!body.code || typeof body.code !== "string") throw new HttpError(400, "اكتب الكود");
  return await redeem(a.uid, a.email, body.code.slice(0, 40));
});
