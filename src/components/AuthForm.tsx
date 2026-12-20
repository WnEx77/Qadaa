"use client";

import { useState } from "react";
import { authError, resetPassword, signInWithGoogle, signInWithIdentifier, signUpWithEmail } from "@/lib/firebase";

type Mode = "signin" | "signup" | "reset";

const field =
  "w-full rounded-[14px] bg-white px-4 py-3 text-lg ring-2 ring-coffee/15 focus:outline-none focus:ring-coffee/50";

/** الدخول بقوقل أو بالإيميل وكلمة المرور، مع حساب جديد ونسيت كلمة المرور */
export default function AuthForm({ onDone }: { onDone?: () => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      if (okText) setMsg({ ok: true, text: okText });
      else onDone?.();
    } catch (e) {
      setMsg({ ok: false, text: authError(e) });
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (m: Mode) => {
    setMode(m);
    setMsg(null);
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(signInWithGoogle)}
        className="flex items-center justify-center gap-3 rounded-[18px] bg-white px-6 py-3.5 font-display text-2xl shadow-[0_5px_0_rgba(59,36,24,0.2)] ring-2 ring-coffee/15 transition hover:-translate-y-0.5 disabled:opacity-60"
      >
        <GoogleMark />
        الدخول بحساب قوقل
      </button>

      <div className="flex items-center gap-3 text-[15px] opacity-60">
        <span className="h-px flex-1 bg-coffee/30" />
        أو بالإيميل والجوال
        <span className="h-px flex-1 bg-coffee/30" />
      </div>

      <form
        className="flex flex-col gap-3 text-start"
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === "signin") run(() => signInWithIdentifier(email, password));
          else if (mode === "signup") run(() => signUpWithEmail(name, email, phone, password));
          else run(() => resetPassword(email), "أرسلنا لك رابط تغيير كلمة المرور على الإيميل 📧 (شيك على السبام بعد)");
        }}
      >
        {mode === "signup" && (
          <label className="flex flex-col gap-1">
            <span className="font-medium">اسمك</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={40} className={field} required />
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="font-medium">{mode === "signin" ? "الإيميل أو رقم الجوال" : "الإيميل"}</span>
          <input
            type={mode === "signin" ? "text" : "email"}
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete={mode === "signin" ? "username" : "email"}
            className={field}
            required
          />
          {mode === "signup" && <span className="text-sm opacity-70">نرسل لك رابط تفعيل الحساب عليه</span>}
        </label>
        {mode === "signup" && (
          <label className="flex flex-col gap-1">
            <span className="font-medium">رقم الجوال</span>
            <input
              type="tel"
              dir="ltr"
              inputMode="tel"
              placeholder="05XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              maxLength={20}
              className={field}
              required
            />
            <span className="text-sm opacity-70">تقدر تدخل فيه بدل الإيميل</span>
          </label>
        )}
        {mode !== "reset" && (
          <label className="flex flex-col gap-1">
            <span className="font-medium">كلمة المرور</span>
            <input
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={6}
              className={field}
              required
            />
            {mode === "signup" && <span className="text-sm opacity-70">٦ حروف أو أكثر</span>}
          </label>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-[18px] bg-shemagh px-6 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)] disabled:opacity-60"
        >
          {busy ? "لحظة…" : mode === "signin" ? "دخول" : mode === "signup" ? "سوّ حساب" : "أرسل رابط التغيير"}
        </button>
      </form>

      {msg && <p className={`rounded-2xl px-4 py-2 text-center ${msg.ok ? "bg-mint" : "bg-rose"}`}>{msg.text}</p>}

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px]">
        {mode !== "signin" && (
          <button type="button" onClick={() => switchTo("signin")} className="underline">
            عندي حساب، أبي أدخل
          </button>
        )}
        {mode !== "signup" && (
          <button type="button" onClick={() => switchTo("signup")} className="underline">
            ما عندي حساب
          </button>
        )}
        {mode === "signin" && (
          <button type="button" onClick={() => switchTo("reset")} className="underline">
            نسيت كلمة المرور
          </button>
        )}
      </div>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-7 w-7" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
