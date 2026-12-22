"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Dallool from "@/components/Dallool";
import { untilText } from "@/components/Plans";
import { authedPost, useUser } from "@/lib/firebase";

type Result = { paid: boolean; status: string; ends_at?: string | null };

/** بعد صفحة ميسر: نسأل السيرفر، والسيرفر يتأكد من ميسر نفسه */
export default function PayDone() {
  const ref = useSearchParams().get("ref") ?? "";
  const user = useUser();
  const [r, setR] = useState<Result | { error: string } | null>(null);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !ref) return;
    let alive = true;
    let tries = 0;
    const check = async () => {
      try {
        const res = await authedPost<Result>("/api/pay", { action: "check", ref });
        if (!alive) return;
        // أحياناً ميسر يتأخر ثواني قبل ما يعلّم الفاتورة مدفوعة
        if (!res.paid && res.status === "initiated" && tries++ < 5) {
          setTimeout(check, 2000);
          return;
        }
        setR(res);
      } catch (e) {
        if (alive) setR({ error: e instanceof Error ? e.message : "صار خطأ" });
      }
    };
    void check();
    return () => {
      alive = false;
    };
  }, [uid, ref]);

  const paid = r && "paid" in r && r.paid;
  const waiting = r === null && Boolean(ref) && user !== null;

  return (
    <main className="mx-auto flex max-w-[640px] flex-col items-center gap-5 px-6 pb-16 pt-6 text-center">
      <Dallool mood={paid ? "wow" : waiting ? "think" : "sad"} className="h-[160px] w-[136px]" />
      {waiting ? (
        <p className="font-display text-3xl">دلّول يتأكد من الدفع…</p>
      ) : paid ? (
        <>
          <h1 className="font-display text-4xl">تم! التذكرة شغالة 🎉</h1>
          {r.ends_at && (
            <p className="text-lg">
              كل الألعاب مفتوحة لشاشتك إلى <b>{untilText(r.ends_at)}</b>
            </p>
          )}
          <Link href="/host" className="rounded-2xl bg-shemagh px-8 py-4 text-xl font-bold text-white">
            📺 افتح الشاشة
          </Link>
        </>
      ) : (
        <>
          <h1 className="font-display text-4xl">ما اكتمل الدفع</h1>
          <p className="text-lg">
            {!user
              ? "سجّل دخول بنفس الحساب اللي دفعت منه."
              : r && "error" in r
                ? r.error
                : "تقدر تجرّب مرة ثانية. ولو انخصم منك مبلغ وما تفعّلت التذكرة، راسلنا ونحلها."}
          </p>
          <Link href="/pricing" className="rounded-2xl bg-coffee px-8 py-4 text-xl font-bold text-paper">
            رجوع للأسعار
          </Link>
        </>
      )}
    </main>
  );
}
