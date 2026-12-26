import { HttpError, accountFrom, adminDb, handler } from "@/lib/server";
import { activePass, canPlay, createInvoice, listPlans, paymentsOn, paywallOn, settle } from "@/lib/pay";
import { siteFlags } from "@/lib/codes";

type Body = { action?: string; plan?: string; ref?: string; kind?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** الباقات والأسعار: للكل بدون تسجيل */
export const GET = handler(async () => {
  const on = await paywallOn();
  const flags = await siteFlags().catch(() => ({ codes: false, store: null }));
  // buy: الدفع داخل الموقع (ميسر). store: رابط متجر سلة لشراء كود
  return { on, buy: paymentsOn(), store: flags.codes ? flags.store : null, plans: on ? await listPlans() : [] };
});

export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  const body = (await req.json().catch(() => ({}))) as Body;

  switch (body.action) {
    // حالة الحساب: التذكرة الحالية
    case "status": {
      if (!(await paywallOn())) return { on: false };
      return { on: true, admin: a.admin, pass: await activePass(a.uid) };
    }

    // قبل ما تبدأ لعبة
    case "can": {
      if (!body.kind) throw new HttpError(400, "اللعبة ناقصة");
      return await canPlay(a, body.kind);
    }

    // يفتح فاتورة في ميسر ويرجّع رابط الدفع
    case "buy": {
      if (!a.verified) throw new HttpError(403, "أكّد إيميلك أول");
      const plan = (await listPlans()).find((p) => p.id === body.plan);
      if (!plan) throw new HttpError(400, "الباقة مو موجودة");
      const db = adminDb();
      const { data: pay, error } = await db
        .from("payments")
        .insert({ uid: a.uid, email: a.email, plan: plan.id, hours: plan.hours, amount: plan.price })
        .select("id")
        .single();
      if (error || !pay) throw new HttpError(500, error?.message ?? "ما انحفظت العملية");
      const origin = new URL(req.url).origin;
      const inv = await createInvoice({
        amount: plan.price,
        currency: "SAR",
        description: `قعدة: ${plan.name}`,
        success_url: `${origin}/pay/done?ref=${pay.id}`,
        back_url: `${origin}/pricing`,
        callback_url: `${origin}/api/pay/hook`,
        expired_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
      await db.from("payments").update({ invoice_id: inv.id, status: inv.status }).eq("id", pay.id);
      return { url: inv.url };
    }

    // بعد ما يرجع من صفحة الدفع: نتأكد من ميسر نفسه
    case "check": {
      if (!body.ref || !UUID.test(body.ref)) throw new HttpError(400, "رقم العملية غلط");
      const { data: pay } = await adminDb().from("payments").select("uid").eq("id", body.ref).single();
      if (!pay || pay.uid !== a.uid) throw new HttpError(404, "العملية مو لحسابك");
      return await settle(body.ref);
    }
  }
  throw new HttpError(400, "طلب غير معروف");
});
