"use client";

import { notifyError, toast } from "@/components/Dialogs";
import { useCallback, useEffect, useState } from "react";
import { lengthText, priceText } from "@/components/Plans";
import { admin, dateAr } from "./AdminApp";

type Plan = { id: string; name: string; hours: number; price: number; sort: number; active: boolean };
type Payment = { id: string; email: string | null; plan: string; amount: number; status: string; created_at: string; paid_at: string | null };
type Data = { on: boolean; plans: Plan[]; payments: Payment[]; paidTotal: number; paidCount: number };

const STATUS: Record<string, string> = {
  paid: "✅ مدفوعة",
  initiated: "⏳ ما اكتملت",
  failed: "❌ فشلت",
  expired: "⌛ انتهت",
  canceled: "🚫 ملغية",
  refunded: "↩️ مسترجعة",
};

/** تبويب الدفع: تعديل أسعار الباقات وآخر العمليات */
export default function PayTab() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<Data>("pay-list")
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="rounded-2xl bg-rose p-3">{error}</p>;
  if (!data) return <p>لحظة…</p>;

  return (
    <div className="anim-in flex flex-col gap-5">
      <p className={`rounded-2xl p-4 ${data.on ? "bg-mint" : "bg-saffron/40"}`}>
        {data.on
          ? "الدفع شغّال: أول مرة لكل لعبة مجانية، وبعدها تحتاج الشاشة تذكرة."
          : "الدفع مطفي: كل الألعاب مفتوحة. يشتغل لما تضيف MOYASAR_SECRET_KEY في Vercel وتعيد النشر."}
      </p>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-3xl">الباقات</h2>
        {data.plans.map((p) => (
          <PlanRow key={p.id} plan={p} onSaved={load} />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-3xl">آخر العمليات</h2>
        <p>
          المدفوع: <b>{priceText(data.paidTotal)}</b> من {data.paidCount.toLocaleString("ar-SA")} عملية (آخر ١٠٠ عملية)
        </p>
        {data.payments.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-center">ما فيه عمليات للحين</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white">
            <table className="w-full text-start text-[15px]">
              <thead className="bg-sand">
                <tr>
                  <th className="p-3 text-start">الوقت</th>
                  <th className="p-3 text-start">الحساب</th>
                  <th className="p-3 text-start">الباقة</th>
                  <th className="p-3 text-start">المبلغ</th>
                  <th className="p-3 text-start">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id} className="border-t border-sand">
                    <td className="p-3">{dateAr(p.created_at, true)}</td>
                    <td className="p-3" dir="ltr">
                      {p.email}
                    </td>
                    <td className="p-3">{data.plans.find((x) => x.id === p.plan)?.name ?? p.plan}</td>
                    <td className="p-3">{priceText(p.amount)}</td>
                    <td className="p-3">{STATUS[p.status] ?? p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function PlanRow({ plan, onSaved }: { plan: Plan; onSaved: () => void }) {
  const [name, setName] = useState(plan.name);
  const [sar, setSar] = useState(String(plan.price / 100));
  const [hours, setHours] = useState(String(plan.hours));
  const [active, setActive] = useState(plan.active);
  const [busy, setBusy] = useState(false);
  const changed =
    name !== plan.name || Number(sar) * 100 !== plan.price || Number(hours) !== plan.hours || active !== plan.active;
  const box = "rounded-xl bg-paper px-3 py-2 outline-none focus:ring-2 focus:ring-coffee";

  return (
    <form
      className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await admin("plan-update", { id: plan.id, name, price: Math.round(Number(sar) * 100), hours: Number(hours), active });
          toast({ title: "انحفظ السعر ✅", mood: "wow" });
          onSaved();
        } catch (err) {
          notifyError(err);
        }
        setBusy(false);
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm opacity-70">الاسم</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={`${box} w-40`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm opacity-70">السعر (ريال)</span>
        <input type="number" min={1} step="0.01" value={sar} onChange={(e) => setSar(e.target.value)} className={`${box} w-28`} dir="ltr" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm opacity-70">المدة (ساعات) – {Number(hours) > 0 ? lengthText(Number(hours)) : "؟"}</span>
        <input type="number" min={1} value={hours} onChange={(e) => setHours(e.target.value)} className={`${box} w-28`} dir="ltr" />
      </label>
      <label className="flex items-center gap-2 py-2">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        ظاهرة
      </label>
      <button
        type="submit"
        disabled={!changed || busy}
        className="rounded-xl bg-coffee px-5 py-2 font-bold text-paper disabled:opacity-40"
      >
        {busy ? "لحظة…" : "احفظ"}
      </button>
    </form>
  );
}
