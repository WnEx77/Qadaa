"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import {
  PlanCards,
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
          <h1 className="font-display text-5xl leading-tight">🎟️ الأسعار</h1>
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
        <PlanCards plans={plans.plans} />
      ) : (
        <div className="rounded-[28px] bg-mint p-6 text-lg">
          كل الألعاب مجانية حالياً 🎉 العبوا براحتكم.
        </div>
      )}

      {plans?.on && (
        <ul className="flex flex-col gap-2 rounded-[28px] bg-sand p-6 leading-relaxed">
          <li>• التذكرة تبدأ من لحظة الدفع، وما تتجدد تلقائياً.</li>
          <li>• لو عندك تذكرة شغالة، الجديدة تبدأ بعد ما تخلص.</li>
          <li>• الدفع عن طريق ميسر: مدى والبطاقات الائتمانية.</li>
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
