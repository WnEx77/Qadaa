"use client";

import { createContext, use, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import Dallool from "@/components/Dallool";
import { authedPost, firebaseReady, signInWithGoogle, signOut, useUser } from "@/lib/firebase";

export type AccountInfo = { user: User | null; admin: boolean };
const AccountContext = createContext<AccountInfo>({ user: null, admin: false });
export const useAccount = () => use(AccountContext);

/** يطلب تسجيل الدخول بقوقل قبل ما يعرض اللي داخله */
export default function SignInGate({
  children,
  title = "سجّل دخولك عشان تفتح الشاشة",
  body = "الشاشة (التلفزيون) تحتاج حساب قوقل. اللاعبين بالجوالات ما يحتاجون يسجّلون.",
}: {
  children: React.ReactNode;
  title?: string;
  body?: string;
}) {
  const user = useUser();
  const [admin, setAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // نسجّل الزيارة ونعرف إذا هو من الإدارة
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    authedPost<{ admin: boolean }>("/api/hello", {})
      .then((r) => alive && setAdmin(Boolean(r.admin)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid]);

  if (!firebaseReady) return <AccountContext value={{ user: null, admin: false }}>{children}</AccountContext>;

  if (user === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <Dallool mood="think" className="h-[200px] w-[170px]" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-dvh flex-col">
        <div className="shemagh h-3.5" />
        <div className="anim-in m-auto flex max-w-[520px] flex-col items-center gap-5 p-6 text-center">
          <Dallool mood="happy" className="h-[230px] w-[195px]" />
          <h1 className="font-display text-4xl leading-tight md:text-5xl">{title}</h1>
          <p className="text-lg leading-relaxed">{body}</p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await signInWithGoogle();
              } catch {
                setError("ما زبط الدخول. جرّب مرة ثانية، أو افتح الموقع من متصفح ثاني.");
              } finally {
                setBusy(false);
              }
            }}
            className="flex items-center gap-3 rounded-[18px] bg-white px-7 py-4 font-display text-2xl shadow-[0_5px_0_rgba(59,36,24,0.2)] ring-2 ring-coffee/15 transition hover:-translate-y-0.5 disabled:opacity-60"
          >
            <GoogleMark />
            {busy ? "لحظة…" : "الدخول بحساب قوقل"}
          </button>
          {error && <p className="rounded-2xl bg-rose px-4 py-2">{error}</p>}
          <p className="text-sm opacity-70">
            نحفظ اسمك وإيميلك بس، عشان نعرف كم شاشة تلعب. التفاصيل في{" "}
            <Link href="/privacy" className="underline">
              الخصوصية
            </Link>
            .
          </p>
          <Link href="/" className="underline">
            → رجوع للرئيسية
          </Link>
        </div>
      </main>
    );
  }

  return <AccountContext value={{ user, admin }}>{children}</AccountContext>;
}

/** زر صغير فيه صورة الحساب وخروج، ورابط الإدارة لو هو مدير */
export function AccountChip() {
  const { user, admin } = useAccount();
  if (!user) return null;
  return (
    <span className="flex items-center gap-2 rounded-full bg-white py-1 ps-1 pe-3 text-[15px]">
      {user.photoURL ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.photoURL} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid h-8 w-8 place-items-center rounded-full bg-saffron">👤</span>
      )}
      <span className="max-w-[140px] truncate">{user.displayName ?? user.email}</span>
      {admin && (
        <Link href="/admin" className="font-bold underline">
          الإدارة
        </Link>
      )}
      <button
        type="button"
        onClick={() => {
          if (window.confirm("تبي تطلع من الحساب؟")) void signOut();
        }}
        className="underline opacity-70 hover:opacity-100"
      >
        خروج
      </button>
    </span>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-7 w-7" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
