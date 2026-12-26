"use client";

import { useEffect } from "react";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import { SUPPORT_EMAIL } from "@/lib/games";

/** لو صار خطأ غير متوقع: دلّول يعتذر ويعطي زر يحاول مرة ثانية */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    // نسجّل الخطأ عشان يطلع في التقرير الأسبوعي للإدارة
    const message = error instanceof globalThis.Error ? `${error.name}: ${error.message}` : String(error);
    fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: message.slice(0, 500), page: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-[640px] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <Dallool mood="sad" className="h-[230px] w-[195px]" />
      <h1 className="font-display text-5xl">انكبّت القهوة 😅</h1>
      <p className="text-xl leading-relaxed">صار شي غلط، بس عادي. جرّب مرة ثانية.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className="rounded-[18px] bg-shemagh px-7 py-3 font-display text-2xl text-white">
          جرّب مرة ثانية 🔄
        </button>
        <Link href="/" className="rounded-[18px] bg-white px-7 py-3 font-display text-2xl">
          الرئيسية
        </Link>
      </div>
      <p className="text-sm opacity-70">
        لو تكرر، قولوا لنا:{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </main>
  );
}
