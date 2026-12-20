"use client";

import { useEffect, useState } from "react";
import Dallool from "@/components/Dallool";
import { authError, refreshVerified, resendVerification, signOut, useUser } from "@/lib/firebase";

/** الحساب ما يتفعل لين يضغط رابط التأكيد اللي وصله على الإيميل */
export default function VerifyEmail({ compact = false }: { compact?: boolean }) {
  const user = useUser();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // نشيك كل كم ثانية: لو أكّد من جواله تنفتح الصفحة لحالها
  useEffect(() => {
    const t = setInterval(() => void refreshVerified().catch(() => {}), 5000);
    return () => clearInterval(t);
  }, []);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ ok: false, text: authError(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      {!compact && <Dallool mood="happy" className="h-[150px] w-[128px]" />}
      <h2 className="font-display text-3xl leading-tight">فعّل حسابك من الإيميل 📧</h2>
      <p className="leading-relaxed">
        أرسلنا رابط التفعيل على
        <br />
        <b dir="ltr">{user?.email}</b>
        <br />
        اضغط الرابط، وبعدها ارجع هنا. لو ما لقيته شيك على السبام.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          act(async () => {
            if (!(await refreshVerified())) setMsg({ ok: false, text: "للحين ما تأكد. اضغط الرابط اللي في الإيميل أول" });
          })
        }
        className="w-full rounded-[18px] bg-shemagh px-6 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)] disabled:opacity-60"
      >
        {busy ? "لحظة…" : "فعّلته ✅"}
      </button>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px]">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            act(async () => {
              await resendVerification();
              setMsg({ ok: true, text: "أرسلنا الرابط مرة ثانية" });
            })
          }
          className="underline"
        >
          ما وصلني، أرسله مرة ثانية
        </button>
        <button type="button" onClick={() => void signOut()} className="underline">
          خروج
        </button>
      </div>
      {msg && <p className={`w-full rounded-2xl px-4 py-2 ${msg.ok ? "bg-mint" : "bg-rose"}`}>{msg.text}</p>}
    </div>
  );
}
