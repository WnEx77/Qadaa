"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Dallool from "@/components/Dallool";
import { confetti } from "@/components/Celebrate";
import { untilText } from "@/components/Plans";
import { authedPost } from "@/lib/firebase";

/** يكتب الكود اللي وصله من متجر سلة، وتذكرته تنضاف لحسابه */
export default function RedeemForm() {
  const params = useSearchParams();
  const [code, setCode] = useState(() => params.get("code") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ ends_at: string } | null>(null);

  if (done)
    return (
      <main className="mx-auto flex max-w-[520px] flex-col items-center gap-4 px-6 pb-16 pt-6 text-center">
        <Dallool mood="wow" className="h-[180px] w-[153px]" />
        <h1 className="font-display text-5xl">تفعّلت! 🎉</h1>
        <p className="text-xl leading-relaxed">
          كل الألعاب مفتوحة لك إلى
          <br />
          <b>{untilText(done.ends_at)}</b>
        </p>
        <Link href="/host" className="mt-2 rounded-[18px] bg-shemagh px-8 py-3.5 font-display text-[26px] text-white shadow-[0_6px_0_var(--color-shemagh-dark)]">
          يلا نبدأ 🎲
        </Link>
      </main>
    );

  return (
    <main className="mx-auto flex max-w-[520px] flex-col gap-5 px-6 pb-16 pt-6">
      <div className="flex items-center gap-3">
        <Dallool mood="happy" className="h-[100px] w-[85px] flex-none" />
        <div>
          <h1 className="font-display text-4xl">فعّل الكود 🎟️</h1>
          <p className="text-[15px] opacity-80">الكود اللي وصلك من متجرنا بعد الشراء</p>
        </div>
      </div>
      <form
        className="flex flex-col gap-3 rounded-[28px] bg-white p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const r = await authedPost<{ ends_at: string }>("/api/redeem", { code });
            setDone(r);
            confetti(true);
          } catch (err) {
            setError(err instanceof Error ? err.message : "ما زبط، جرّب مرة ثانية");
          }
          setBusy(false);
        }}
      >
        <label htmlFor="redeem-code" className="font-medium">
          الكود
        </label>
        <input
          id="redeem-code"
          dir="ltr"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="QD-XXXX-XXXX"
          className="h-16 rounded-2xl bg-paper text-center font-mono text-2xl tracking-[3px] outline-none focus:ring-[3px] focus:ring-coffee"
        />
        {error && (
          <p role="alert" className="rounded-xl bg-rose px-3 py-2">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || code.replace(/[^a-z0-9٠-٩]/gi, "").length < 8}
          className="h-14 rounded-[18px] bg-shemagh font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)] disabled:[filter:opacity(0.5)]"
        >
          {busy ? "لحظة…" : "فعّله ✅"}
        </button>
      </form>
      <p className="text-center text-[15px] opacity-80">
        ما عندك كود؟ شوف <Link href="/pricing" className="font-bold underline">الأسعار</Link>
      </p>
    </main>
  );
}
