"use client";

import { useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import { authError, checkVerifyCode, sendVerifyCode, signOut, useUser } from "@/lib/firebase";
import { ar } from "@/lib/room";

const COOLDOWN = 60;
const clean = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "").slice(0, 6);

/** الحساب ما يتفعّل لين يكتب الرمز اللي وصله على الإيميل */
export default function VerifyEmail({ compact = false }: { compact?: boolean }) {
  const user = useUser();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [wait, setWait] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const startCooldown = () => {
    setWait(COOLDOWN);
    const t = setInterval(() => {
      setWait((w) => {
        if (w <= 1) clearInterval(t);
        return Math.max(0, w - 1);
      });
    }, 1000);
  };

  const send = async (auto = false) => {
    setBusy(true);
    if (!auto) setMsg(null);
    try {
      const r = await sendVerifyCode();
      if (!r.verified) {
        startCooldown();
        if (!auto) setMsg({ ok: true, text: "أرسلنا رمز جديد 📧" });
      }
    } catch (e) {
      const text = authError(e);
      // لو توه منرسل (بعد التسجيل مباشرة) ما نزعجه برسالة
      if (auto && text.startsWith("استنى")) startCooldown();
      else setMsg({ ok: false, text });
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  };

  // أول ما تنفتح الصفحة نرسل رمز (لو توه منرسل، السيرفر يقول استنى ونكتفي)
  const sentOnce = useRef(false);
  useEffect(() => {
    if (sentOnce.current) return;
    sentOnce.current = true;
    void send(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = async (value: string) => {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await checkVerifyCode(value);
    } catch (e) {
      setMsg({ ok: false, text: authError(e) });
      setCode("");
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      {!compact && <Dallool mood="happy" className="h-[150px] w-[128px]" />}
      <h2 className="font-display text-3xl leading-tight">فعّل حسابك 📧</h2>
      <p className="leading-relaxed">
        أرسلنا رمز من ٦ أرقام على
        <br />
        <b dir="ltr">{user?.email}</b>
        <br />
        <span className="text-sm opacity-75">لو ما لقيته شيك على السبام</span>
      </p>
      <form
        className="flex w-full flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(code);
        }}
      >
        <input
          ref={input}
          value={code}
          onChange={(e) => {
            const v = clean(e.target.value);
            setCode(v);
            if (v.length === 6) void verify(v);
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          aria-label="رمز التفعيل"
          placeholder="••••••"
          autoFocus
          className="w-full rounded-[18px] bg-white px-4 py-4 text-center font-mono text-4xl font-bold tracking-[0.5em] ring-2 ring-coffee/20 focus:outline-none focus:ring-saffron"
        />
        <button
          type="submit"
          disabled={busy || code.length !== 6}
          className="rounded-[18px] bg-shemagh px-6 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)] disabled:opacity-60"
        >
          {busy ? "لحظة…" : "فعّل ✅"}
        </button>
      </form>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px]">
        <button type="button" disabled={busy || wait > 0} onClick={() => void send()} className="underline disabled:no-underline disabled:opacity-50">
          {wait > 0 ? `ترسل رمز جديد بعد ${ar(wait)} ث` : "ما وصلني، أرسل رمز جديد"}
        </button>
        <button type="button" onClick={() => void signOut()} className="underline">
          خروج
        </button>
      </div>
      {msg && <p className={`w-full rounded-2xl px-4 py-2 ${msg.ok ? "bg-mint" : "bg-rose"}`}>{msg.text}</p>}
    </div>
  );
}
