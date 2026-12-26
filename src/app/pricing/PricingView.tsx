"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import {
  PlanCards,
  RedeemLink,
  untilText,
  usePlans,
  type PassInfo,
} from "@/components/Plans";
import { authedPost, useUser } from "@/lib/firebase";

export default function PricingView() {
  const plans = usePlans();
  const user = useUser();
  const [pass, setPass] = useState<PassInfo>(null);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !plans?.on) return;
    let alive = true;
    authedPost<{ pass?: PassInfo }>("/api/pay", { action: "status" })
      .then((r) => alive && setPass(r.pass ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid, plans?.on]);

  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-6 px-6 pb-16 pt-4 md:px-8">
      <section className="flex flex-wrap items-center gap-5">
        <Dallool mood="happy" className="h-[150px] w-[128px]" />
        <div className="flex flex-[1_1_340px] flex-col gap-2">
          <h1 className="font-display text-5xl leading-tight">{plans?.on === false ? "🎁 الأسعار" : "🎟️ الأسعار"}</h1>
          {plans?.on !== false && (
            <p className="text-lg leading-relaxed">
              أول مرة تلعبون كل لعبة مجانية. وإذا عجبتكم، تذكرة وحدة تفتح كل
              الألعاب للشاشة، واللاعبين بالجوالات ما يدفعون شي.
            </p>
          )}
        </div>
      </section>

      {pass && (
        <div className="anim-in rounded-[28px] bg-mint p-5 text-lg">
          ✅ عندك تذكرة شغالة إلى <b>{untilText(pass.ends_at)}</b>
        </div>
      )}

      {plans === null ? (
        <p className="text-lg">لحظة…</p>
      ) : plans.on ? (
        <>
          <PlanCards plans={plans.plans} buy={plans.buy} store={plans.store} />
          {!plans.buy && (
            <p className="rounded-[20px] bg-white p-4 text-center leading-relaxed">
              تشتري التذكرة من متجرنا في سلة (مدى وApple Pay)، ويوصلك كود تفعّله هنا بضغطة.
            </p>
          )}
          <RedeemLink />
        </>
      ) : (
        <section className="anim-in flex flex-col gap-5 rounded-[32px] bg-mint p-6 md:p-8">
          <h2 className="font-display text-4xl">كل شي ببلاش 🎉</h2>
          <ul className="grid gap-3 text-lg sm:grid-cols-2">
            {[
              ["🎲", "كل الألعاب مفتوحة", "أكثر من ٢٠ لعبة وآلاف الأسئلة"],
              ["📱", "اللاعبين ما يحتاجون شي", "بدون تحميل ولا حساب، يمسحون الباركود بس"],
              ["🚫", "بدون إعلانات", "ولا شي يقطع عليكم السهرة"],
              ["♾️", "بدون حد", "العبوا قد ما تبون"],
            ].map(([e, t, b]) => (
              <li key={t} className="flex items-start gap-3 rounded-[20px] bg-paper p-4">
                <span className="text-3xl" aria-hidden>
                  {e}
                </span>
                <span>
                  <b className="block">{t}</b>
                  <span className="text-base opacity-75">{b}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/host"
              className="rounded-[18px] bg-shemagh px-7 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              يلا نبدأ 🎲
            </Link>
            <span className="text-base opacity-75">وإذا حبيتوا تدعمونا، تقدرون «تقهوون دلّول» ☕</span>
          </div>
        </section>
      )}

      {plans?.on && (
        <ul className="flex flex-col gap-2 rounded-[28px] bg-sand p-6 leading-relaxed">
          <li>• التذكرة تبدأ من لحظة الدفع، وما تتجدد تلقائياً.</li>
          <li>• لو عندك تذكرة شغالة، الجديدة تبدأ بعد ما تخلص.</li>
          <li>{plans.buy ? "• الدفع عن طريق ميسر: مدى والبطاقات الائتمانية." : "• الدفع من متجرنا في سلة، والكود ينستخدم مرة وحدة."}</li>
          <li>
            • تفاصيل أكثر في{" "}
            <Link
              href="/terms"
              className="font-bold underline-offset-4 hover:underline"
            >
              شروط الاستخدام
            </Link>
            .
          </li>
        </ul>
      )}
    </main>
  );
}
