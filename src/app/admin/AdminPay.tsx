"use client";

import { ask, notifyError, toast } from "@/components/Dialogs";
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

      <CodesSection plans={data.plans} />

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

type CodesData = {
  flags: { codes: boolean; store: string | null };
  stats: Record<string, { total: number; used: number; left: number; disabled: number }>;
  recent: { code: string; plan: string; used_email: string | null; used_at: string }[];
};

/** ينزّل الأكواد كملف CSV (سطر لكل كود) عشان ترفعه في منتج «بطاقة رقمية» في سلة */
function downloadCsv(name: string, codes: string[]) {
  const blob = new Blob(["\ufeffcode\n" + codes.join("\n") + "\n"], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** أكواد التفعيل: تنباع في متجر سلة، والمستخدم يفعّلها في qaada.app/redeem */
function CodesSection({ plans }: { plans: Plan[] }) {
  const [data, setData] = useState<CodesData | null>(null);
  const [store, setStore] = useState("");
  const [plan, setPlan] = useState(plans[0]?.id ?? "night");
  const [count, setCount] = useState("100");
  const [stop, setStop] = useState("");
  const [busy, setBusy] = useState(false);
  const box = "rounded-xl bg-paper px-3 py-2 outline-none focus:ring-2 focus:ring-coffee";

  const load = useCallback(() => {
    admin<CodesData>("codes")
      .then((d) => {
        setData(d);
        setStore(d.flags.store ?? "");
      })
      .catch((e) => notifyError(e));
  }, []);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notifyError(e);
    }
    setBusy(false);
  };

  if (!data) return <p>لحظة…</p>;
  const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id;

  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5">
      <h2 className="font-display text-3xl">🛍️ أكواد متجر سلة</h2>
      <p className="leading-relaxed opacity-80">
        تولّد أكواد لكل باقة وترفعها في سلة كمنتج «بطاقة رقمية». اللي يشتري يوصله كود، ويفعّله في <b dir="ltr">qaada.app/redeem</b>. كل كود ينستخدم مرة وحدة.
      </p>

      {/* التشغيل */}
      <div className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 ${data.flags.codes ? "bg-mint" : "bg-saffron/40"}`}>
        <span className="flex-1">
          {data.flags.codes
            ? "✅ الدفع بالأكواد شغّال: بعد أول مرة مجانية لكل لعبة، الشاشة تحتاج تذكرة."
            : "⏸️ الدفع بالأكواد مطفي: كل الألعاب مفتوحة للكل. صفحة التفعيل تشتغل لو تبي تجرّب."}
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const on = !data.flags.codes;
              if (on && !(data.flags.store ?? "").trim()) throw new Error("حط رابط المتجر أول");
              const ok = await ask(
                on
                  ? { title: "نشغّل الدفع؟", body: "بعدها كل شاشة تلعب كل لعبة مرة وحدة مجاناً، وبعدها تحتاج تذكرة من المتجر.", yes: "إيه، شغّله", danger: true }
                  : { title: "نطفّي الدفع؟", body: "كل الألعاب ترجع مفتوحة للكل.", yes: "إيه، طفّه" },
              );
              if (!ok) return;
              await admin("codes-flags", { codes: on });
              toast({ title: on ? "الدفع بالأكواد شغّال ✅" : "الدفع مطفي", mood: "wow" });
              load();
            })
          }
          className="rounded-xl bg-coffee px-5 py-2 font-bold text-paper disabled:opacity-40"
        >
          {data.flags.codes ? "طفّه" : "شغّله"}
        </button>
      </div>

      {/* رابط المتجر */}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await admin("codes-flags", { store: store.trim() || null });
            toast({ title: "انحفظ الرابط ✅", mood: "wow" });
            load();
          });
        }}
      >
        <label className="flex min-w-[260px] flex-1 flex-col gap-1">
          <span className="text-sm opacity-70">رابط المتجر (يطلع للناس في صفحة الأسعار)</span>
          <input value={store} onChange={(e) => setStore(e.target.value)} placeholder="https://qaada.store" className={box} dir="ltr" />
        </label>
        <button type="submit" disabled={busy || store === (data.flags.store ?? "")} className="rounded-xl bg-coffee px-5 py-2 font-bold text-paper disabled:opacity-40">
          احفظ
        </button>
      </form>

      {/* الأرقام */}
      <div className="grid gap-3 sm:grid-cols-3">
        {plans.map((p) => {
          const st = data.stats[p.id] ?? { total: 0, used: 0, left: 0, disabled: 0 };
          return (
            <div key={p.id} className={`flex flex-col gap-1 rounded-2xl p-4 ${st.left < 20 && st.total > 0 ? "bg-rose" : "bg-paper"}`}>
              <b className="font-display text-2xl">{p.name}</b>
              <span>
                باقي <b>{st.left.toLocaleString("ar-SA")}</b> – انستخدم {st.used.toLocaleString("ar-SA")}
                {st.disabled ? ` – موقوف ${st.disabled.toLocaleString("ar-SA")}` : ""}
              </span>
              {st.left < 20 && st.total > 0 && <span className="text-sm">⚠️ قربت تخلص، ولّد دفعة جديدة</span>}
              <button
                type="button"
                disabled={busy || st.left === 0}
                onClick={() =>
                  run(async () => {
                    const r = await admin<{ codes: string[] }>("codes-export", { plan: p.id });
                    downloadCsv(`qaada-${p.id}-unused`, r.codes);
                  })
                }
                className="mt-1 self-start text-sm font-bold underline disabled:opacity-40"
              >
                ⬇️ نزّل الأكواد الباقية
              </button>
            </div>
          );
        })}
      </div>

      {/* توليد */}
      <form
        className="flex flex-wrap items-end gap-3 rounded-2xl bg-sand/60 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = await admin<{ batch: string; codes: string[] }>("codes-generate", { plan, count: Number(count) });
            downloadCsv(`qaada-${r.batch}`, r.codes);
            toast({ title: `انولّد ${r.codes.length.toLocaleString("ar-SA")} كود ✅ – نزل الملف`, mood: "wow" });
            load();
          });
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-70">الباقة</span>
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className={box}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({priceText(p.price)})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-70">كم كود؟</span>
          <input type="number" min={1} max={2000} value={count} onChange={(e) => setCount(e.target.value)} className={`${box} w-28`} dir="ltr" />
        </label>
        <button type="submit" disabled={busy} className="rounded-xl bg-shemagh px-5 py-2 font-bold text-white disabled:opacity-40">
          {busy ? "لحظة…" : "ولّد ونزّل الملف"}
        </button>
      </form>

      {/* إيقاف كود */}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const ok = await ask({ title: "نوقف هالكود؟", body: "لو صاحبه فعّله، تذكرته توقف بعد (مثلاً لو استرجع فلوسه).", yes: "أوقفه", danger: true });
            if (!ok) return;
            await admin("codes-disable", { code: stop });
            toast({ title: "انوقف الكود", mood: "think" });
            setStop("");
            load();
          });
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-70">إيقاف كود (استرجاع أو تسريب)</span>
          <input value={stop} onChange={(e) => setStop(e.target.value)} placeholder="QD-XXXX-XXXX" className={`${box} w-48`} dir="ltr" />
        </label>
        <button type="submit" disabled={busy || stop.trim().length < 8} className="rounded-xl bg-coffee px-5 py-2 font-bold text-paper disabled:opacity-40">
          أوقفه
        </button>
      </form>

      {/* آخر التفعيلات */}
      {data.recent.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-2xl">آخر التفعيلات</h3>
          <ul className="flex flex-col gap-1 text-[15px]">
            {data.recent.map((r) => (
              <li key={r.code} className="flex flex-wrap gap-x-3 rounded-xl bg-paper px-3 py-2">
                <span dir="ltr" className="font-mono">{r.code}</span>
                <span>{planName(r.plan)}</span>
                <span dir="ltr" className="opacity-70">{r.used_email}</span>
                <span className="opacity-70">{dateAr(r.used_at, true)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
