"use client";

import { useEffect, useSyncExternalStore } from "react";
import Dallool, { type Mood } from "@/components/Dallool";
import { isPaused, setPaused } from "@/lib/clock";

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
export function ask(o: {
  title: string;
  body?: string;
  yes: string;
  no?: string;
  mood?: Mood;
  danger?: boolean;
}) {
  return open({ no: "لا، خلّها", mood: "think", ...o });
}

/** رسالة بزر واحد (مثل خطأ) */
export function notify(o: {
  title: string;
  body?: string;
  ok?: string;
  mood?: Mood;
}) {
  return open({
    title: o.title,
    body: o.body,
    no: o.ok ?? "تمام",
    mood: o.mood ?? "sad",
  }).then(() => undefined);
}

/** يعرض رسالة خطأ لو صار شي */
export function notifyError(e: unknown, title = "ما زبطت 😕") {
  return notify({
    title,
    body: (e as Error)?.message || "صار خطأ، جرّب مرة ثانية.",
  });
}

/* ———————— إشعار صغير تحت الشاشة (يرسل…، وصل، دخلت) ———————— */

type Toast = { id: number; title: string; mood: Mood; busy: boolean };

let toastNow: Toast | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastSeq = 0;
const toastListeners = new Set<() => void>();
const toastSubscribe = (l: () => void) => {
  toastListeners.add(l);
  return () => toastListeners.delete(l);
};
const toastEmit = () => toastListeners.forEach((l) => l());

/**
 * يطلع إشعار دلّول تحت الشاشة ويرجّع رقمه.
 * busy: يبقى لين يتحدّث أو ينقفل. غير كذا يختفي بعد ms (افتراضي ٣ ثواني).
 */
export function toast(
  o: { title: string; mood?: Mood; busy?: boolean; ms?: number },
  id?: number,
): number {
  if (id !== undefined && toastNow?.id !== id) return id; // إشعار قديم انقفل أو جاء بعده غيره
  const next: Toast = {
    id: id ?? ++toastSeq,
    title: o.title,
    mood: o.mood ?? "happy",
    busy: Boolean(o.busy),
  };
  toastNow = next;
  clearTimeout(toastTimer);
  if (!next.busy)
    toastTimer = setTimeout(() => closeToast(next.id), o.ms ?? 3000);
  toastEmit();
  return next.id;
}

export function closeToast(id?: number) {
  if (!toastNow || (id !== undefined && toastNow.id !== id)) return;
  clearTimeout(toastTimer);
  toastNow = null;
  toastEmit();
}

function ToastHost() {
  const t = useSyncExternalStore(
    toastSubscribe,
    () => toastNow,
    () => null,
  );
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4"
    >
      {t && (
        <div
          key={t.id}
          role="status"
          className="pop-in pointer-events-auto flex max-w-[460px] items-center gap-3 rounded-[24px] bg-paper py-2 pe-6 ps-3 text-coffee shadow-[0_6px_0_rgba(59,36,24,0.18)] ring-2 ring-coffee/10"
        >
          <Dallool
            mood={t.mood}
            className={`h-[58px] w-[50px] shrink-0 ${t.busy ? "motion-safe:animate-bounce" : ""}`}
          />
          <span className="font-display text-xl leading-snug sm:text-2xl">
            {t.title}
          </span>
        </div>
      )}
    </div>
  );
}

export function DialogHost() {
  const a = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

  useEffect(() => {
    if (!a) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [a]);

  if (!a) return <ToastHost />;
  return (
    <>
      <ToastHost />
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
          {a.body && (
            <p className="whitespace-pre-line text-lg leading-relaxed">
              {a.body}
            </p>
          )}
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
    </>
  );
}

/** فيه نافذة مفتوحة الحين؟ (عشان شاشة «اللعبة واقفة» ما تطلع فوقها) */
export function useDialogOpen(): boolean {
  return useSyncExternalStore(subscribe, () => current !== null, () => false);
}

/** زر «إنهاء»: يتأكد قبل ما ينهي اللعبة، عشان الضغطة بالغلط ما تضيّعها */
export function confirmEnd(fn: () => void) {
  return () => {
    // المؤقت يوقف وهم يقررون، ويرجع يمشي لو كمّلوا
    const wasPaused = isPaused();
    setPaused(true);
    void ask({
      title: "ننهي اللعبة؟",
      body: "بتروحون للنتيجة على طول، وما تقدرون ترجعون.",
      yes: "إيه، ننهيها",
      no: "لا، نكمّل",
      danger: true,
    }).then((ok) => {
      if (!wasPaused) setPaused(false);
      if (ok) fn();
    });
  };
}
