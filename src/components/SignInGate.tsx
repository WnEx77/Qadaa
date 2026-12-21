"use client";

import { ask } from "@/components/Dialogs";
import { createContext, use, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import Dallool from "@/components/Dallool";
import AuthForm from "@/components/AuthForm";
import VerifyEmail from "@/components/VerifyEmail";
import {
  authedPost,
  firebaseReady,
  signOut,
  useEmailVerified,
  useUser,
} from "@/lib/firebase";

export type AccountInfo = { user: User | null; admin: boolean };
export const AccountContext = createContext<AccountInfo>({
  user: null,
  admin: false,
});
export const useAccount = () => use(AccountContext);

/** يطلب تسجيل الدخول بقوقل قبل ما يعرض اللي داخله */
export default function SignInGate({
  children,
  title = "سجّل دخولك عشان تفتح الشاشة",
  body = "الشاشة (التلفزيون) تحتاج حساب. اللاعبين بالجوالات ما يحتاجون يسجّلون.",
}: {
  children: React.ReactNode;
  title?: string;
  body?: string;
}) {
  const user = useUser();
  const verified = useEmailVerified();
  const [admin, setAdmin] = useState(false);

  // نسجّل الزيارة ونعرف إذا هو من الإدارة
  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !verified) return;
    let alive = true;
    authedPost<{ admin: boolean }>("/api/hello", {})
      .then((r) => alive && setAdmin(Boolean(r.admin)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid, verified]);

  if (!firebaseReady)
    return (
      <AccountContext value={{ user: null, admin: false }}>
        {children}
      </AccountContext>
    );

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
        <div className="anim-in m-auto flex w-full max-w-[460px] flex-col items-center gap-5 p-6 text-center">
          <Dallool mood="happy" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-4xl leading-tight md:text-5xl">
            {title}
          </h1>
          <p className="text-lg leading-relaxed">{body}</p>
          <AuthForm />
          <p className="text-sm opacity-70">
            نحفظ اسمك وإيميلك (ورقم جوالك لو سوّيت حساب بالإيميل)، عشان نعرف كم
            شاشة تلعب. التفاصيل في{" "}
            <Link href="/privacy">
              الخصوصية
            </Link>
            .
          </p>
          <Link href="/">
            → رجوع للرئيسية
          </Link>
        </div>
      </main>
    );
  }

  if (!verified) {
    return (
      <main className="flex min-h-dvh flex-col">
        <div className="shemagh h-3.5" />
        <div className="anim-in m-auto flex w-full max-w-[460px] flex-col items-center gap-5 p-6">
          <VerifyEmail />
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
        <img
          src={user.photoURL}
          alt=""
          className="h-8 w-8 rounded-full"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className="grid h-8 w-8 place-items-center rounded-full bg-saffron">
          👤
        </span>
      )}
      <span className="max-w-[140px] truncate">
        {user.displayName ?? user.email}
      </span>
      {admin && (
        <Link href="/admin" className="font-bold">
          الإدارة
        </Link>
      )}
      <button
        type="button"
        onClick={async () => {
          const ok = await ask({
            title: "تطلع من حسابك؟",
            body: "تقدر ترجع تسجّل دخول متى ما بغيت.",
            yes: "إيه، اطلع",
            no: "لا، خلّني",
            mood: "sad",
            danger: true,
          });
          if (ok) void signOut();
        }}
        className="opacity-70 hover:opacity-100"
      >
        خروج
      </button>
    </span>
  );
}
