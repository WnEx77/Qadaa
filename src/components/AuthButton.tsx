"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import AuthForm from "./AuthForm";
import VerifyEmail from "./VerifyEmail";
import { authedPost, firebaseReady, signOut, useEmailVerified, useUser } from "@/lib/firebase";

/** زر الدخول والخروج في أعلى الموقع */
export default function AuthButton() {
  const user = useUser();
  const verified = useEmailVerified();
  const [admin, setAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    authedPost<{ admin: boolean }>("/api/hello", { touch: false })
      .then((r) => alive && setAdmin(Boolean(r.admin)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid]);

  // القائمة تتسكر لو ضغطت برا
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  if (!firebaseReady || user === undefined)
    return <span className="h-10 w-10" aria-hidden="true" />;

  if (!user || !verified) {
    return (
      <>
        <button
          type="button"
          onClick={() => setModal(true)}
          className="rounded-full bg-white px-4 py-2 font-medium ring-2 ring-coffee/10 hover:ring-coffee/30"
        >
          {user ? (
            <>
              📧 <span className="hidden sm:inline">فعّل </span>حسابك
            </>
          ) : (
            <>
              👤 <span className="hidden sm:inline">تسجيل </span>دخول
            </>
          )}
        </button>
        {modal &&
          createPortal(
            <div
              className="fixed inset-0 z-50 flex overflow-y-auto bg-coffee/50 p-4"
              onClick={(e) => e.target === e.currentTarget && setModal(false)}
              role="dialog"
              aria-modal="true"
              aria-label="تسجيل الدخول"
            >
              <div className="pop-in relative m-auto flex w-full max-w-[420px] flex-col items-center gap-4 rounded-[28px] bg-paper p-6">
                <button
                  type="button"
                  onClick={() => setModal(false)}
                  className="absolute end-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white text-xl"
                  aria-label="إغلاق"
                >
                  ×
                </button>
                {user ? (
                  <VerifyEmail compact />
                ) : (
                  <>
                    <h2 className="font-display text-3xl">هلا والله 👋</h2>
                    <AuthForm />
                  </>
                )}
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="حسابي"
        className="flex items-center gap-2 rounded-full bg-white p-1 ring-2 sm:pe-3 ring-coffee/10 hover:ring-coffee/30"
      >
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
        <span className="hidden max-w-[110px] truncate sm:inline">
          {user.displayName?.split(" ")[0] ?? "حسابي"}
        </span>
      </button>
      {open && (
        <div className="pop-in absolute end-0 top-[calc(100%+8px)] z-50 flex w-[240px] flex-col gap-1 rounded-[20px] bg-white p-2 text-[15px] shadow-[0_8px_30px_rgba(59,36,24,0.18)]">
          <span className="truncate px-3 py-2 text-sm opacity-70" dir="ltr">
            {user.email}
          </span>
          <Link
            href="/host"
            className="rounded-[14px] px-3 py-2 hover:bg-sand"
            onClick={() => setOpen(false)}
          >
            🎮 افتح الشاشة
          </Link>
          {admin && (
            <Link
              href="/admin"
              className="rounded-[14px] px-3 py-2 hover:bg-sand"
              onClick={() => setOpen(false)}
            >
              🛠️ لوحة الإدارة
            </Link>
          )}
          {admin && (
            <Link
              href="/duel"
              className="rounded-[14px] px-3 py-2 hover:bg-sand"
              onClick={() => setOpen(false)}
            >
              ⚔️ ١ ضد ١ (تجريبي)
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setModal(false);
              void signOut();
            }}
            className="rounded-[14px] px-3 py-2 text-start text-shemagh hover:bg-rose"
          >
            🚪 تسجيل خروج
          </button>
        </div>
      )}
    </div>
  );
}
