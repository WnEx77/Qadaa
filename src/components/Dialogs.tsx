"use client";

import { useEffect, useSyncExternalStore } from "react";
import Dallool, { type Mood } from "@/components/Dallool";

/** نوافذ قعدة بدل نوافذ المتصفح (confirm و alert): نفس شكل «تطلعون من اللعبة؟» */

type Ask = {
  title: string;
  body?: string;
  /** زر الموافقة. بدونه تصير رسالة بزر واحد */
  yes?: string;
  no: string;
  mood?: Mood;
  /** زر الموافقة أحمر (حذف، خروج) */
  danger?: boolean;
  resolve: (ok: boolean) => void;
};

let current: Ask | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function open(a: Omit<Ask, "resolve">): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => {
    current = { ...a, resolve };
    emit();
  });
}

function close(ok: boolean) {
  const a = current;
  current = null;
  emit();
  a?.resolve(ok);
}

/** سؤال بنعم ولا: يرجّع true لو وافق */
export function ask(o: { title: string; body?: string; yes: string; no?: string; mood?: Mood; danger?: boolean }) {
  return open({ no: "لا، خلّها", mood: "think", ...o });
}

/** رسالة بزر واحد (مثل خطأ) */
export function notify(o: { title: string; body?: string; ok?: string; mood?: Mood }) {
  return open({ title: o.title, body: o.body, no: o.ok ?? "تمام", mood: o.mood ?? "sad" }).then(() => undefined);
}

/** يعرض رسالة خطأ لو صار شي */
export function notifyError(e: unknown, title = "ما زبطت 😕") {
  return notify({ title, body: (e as Error)?.message || "صار خطأ، جرّب مرة ثانية." });
}

export function DialogHost() {
  const a = useSyncExternalStore(subscribe, () => current, () => null);

  useEffect(() => {
    if (!a) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [a]);

  if (!a) return null;
  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-coffee/60 p-6"
      onClick={(e) => e.target === e.currentTarget && close(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        className="pop-in flex w-full max-w-[520px] flex-col items-center gap-4 rounded-[32px] bg-paper p-8 text-center text-coffee shadow-xl"
      >
        <Dallool mood={a.mood} className="h-[130px] w-[110px]" />
        <h2 id="dlg-title" className="font-display text-3xl sm:text-4xl">
          {a.title}
        </h2>
        {a.body && <p className="whitespace-pre-line text-lg leading-relaxed">{a.body}</p>}
        <div className="flex w-full flex-wrap justify-center gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => close(false)}
            className={
              a.yes
                ? "rounded-[18px] bg-cardamom px-7 py-3 font-display text-xl text-white sm:text-2xl"
                : "rounded-[18px] bg-cardamom px-10 py-3 font-display text-xl text-white sm:text-2xl"
            }
          >
            {a.no}
          </button>
          {a.yes && (
            <button
              type="button"
              onClick={() => close(true)}
              className={`rounded-[18px] bg-white px-7 py-3 font-display text-xl ring-2 sm:text-2xl ${a.danger ? "text-shemagh ring-shemagh" : "text-coffee ring-coffee/40"}`}
            >
              {a.yes}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
