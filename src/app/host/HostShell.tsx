"use client";

import { useDialogOpen } from "@/components/Dialogs";
import { setDark, useDarkMode } from "@/lib/night-mode";

import { createContext, use, useEffect, useState } from "react";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import { setSoundEnabled, sfx, soundEnabled } from "@/lib/sound";

/** وسط اللعبة: الخروج من الشاشة يحتاج تأكيد، ولو تأكد تنتهي اللعبة وتتسكر الغرفة */
export const LeaveGuard = createContext<{
  active: boolean;
  onLeave: () => Promise<void>;
} | null>(null);

/** الإيقاف المؤقت: موجود بس وسط اللعبة */
export const PauseCtl = createContext<{
  paused: boolean;
  toggle: () => void;
} | null>(null);

/** الإطار المشترك لشاشات التلفزيون */
export default function HostShell({
  title,
  code,
  right,
  wide = false,
  children,
}: {
  title: React.ReactNode;
  code?: string;
  right?: React.ReactNode;
  /** يستخدم عرض الشاشة كله (لوحة التحدي) */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="shemagh h-3.5" />
      <div
        className={`mx-auto flex w-full flex-1 flex-col gap-5 px-6 py-5 md:px-10 ${wide ? "" : "max-w-[1400px]"}`}
      >
        <header className="flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-3">
            <HomeLink />
            <PauseButton />
          </span>
          <span className="font-display text-[34px] leading-none">{title}</span>
          {right ??
            (code ? (
              <span
                dir="ltr"
                className="rounded-full bg-white px-4 py-2 text-[17px] font-medium"
              >
                غرفة {code}
              </span>
            ) : (
              <span />
            ))}
        </header>
        {children}
      </div>
      <SoundToggle />
      <DarkToggle />
    </div>
  );
}

/** زر إيقاف بس (بدون شاشة «اللعبة واقفة»)، للشاشات اللي تغطي الهيدر مثل عرض اللون */
export function PauseToggle({ className = "" }: { className?: string }) {
  const pause = use(PauseCtl);
  if (!pause) return null;
  return (
    <button
      type="button"
      onClick={pause.toggle}
      className={`rounded-full bg-white px-4 py-2 text-[15px] font-medium text-coffee shadow transition hover:bg-sand ${className}`}
    >
      ⏸️ وقّف شوي
    </button>
  );
}

/** زر الإيقاف المؤقت، وشاشة «اللعبة واقفة» فوق كل شي */
function PauseButton() {
  const pause = use(PauseCtl);
  const dialog = useDialogOpen();
  if (!pause) return null;
  return (
    <>
      <button
        type="button"
        onClick={pause.toggle}
        className="rounded-full bg-white px-4 py-2 text-[15px] font-medium text-coffee transition hover:bg-sand"
      >
        ⏸️ وقّف شوي
      </button>
      {pause.paused && !dialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="اللعبة واقفة"
          className="fixed inset-0 z-50 grid place-items-center bg-coffee/75 p-6 backdrop-blur-sm"
        >
          <div className="pop-in flex flex-col items-center gap-4 rounded-[36px] bg-paper px-12 py-10 text-center">
            <Dallool mood="happy" className="h-[200px] w-[170px]" />
            <h2 className="font-display text-6xl">⏸️ اللعبة واقفة</h2>
            <p className="text-xl">الساعة وقفت، وكمّلوا متى ما بغيتوا</p>
            <button
              type="button"
              autoFocus
              onClick={pause.toggle}
              className="rounded-[18px] bg-shemagh px-12 py-3.5 font-display text-4xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
            >
              ▶️ كمّل
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** شعار قعدة: يرجّع للرئيسية، ووسط اللعبة يسأل قبل */
function HomeLink() {
  const guard = use(LeaveGuard);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!asking) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAsking(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [asking]);

  return (
    <>
      <Link
        href="/"
        onClick={(e) => {
          if (!guard?.active) return;
          e.preventDefault();
          setAsking(true);
        }}
        className="font-display text-[40px] leading-none text-shemagh"
      >
        قعدة
      </Link>
      {asking && guard && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-coffee/60 p-6"
          onClick={(e) => e.target === e.currentTarget && setAsking(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leave-title"
            className="pop-in flex w-full max-w-[520px] flex-col items-center gap-4 rounded-[32px] bg-paper p-8 text-center shadow-xl"
          >
            <Dallool mood="sad" className="h-[150px] w-[128px]" />
            <h2 id="leave-title" className="font-display text-4xl">
              تطلعون من اللعبة؟
            </h2>
            <p className="text-lg leading-relaxed">
              اللعبة بتنتهي والنتيجة بتروح، والجوالات بتطلع من الغرفة.
              <br />
              لو بغيتوا تلعبون بعدين، تبدأون لعبة جديدة.
            </p>
            <div className="flex w-full flex-wrap justify-center gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setAsking(false)}
                className="rounded-[18px] bg-cardamom px-8 py-3 font-display text-2xl text-white"
              >
                نكمّل اللعب 🎲
              </button>
              <button
                type="button"
                disabled={leaving}
                onClick={async () => {
                  setLeaving(true);
                  await guard.onLeave();
                  // تحميل كامل للصفحة: Next يحتفظ بالصفحة القديمة بالذاكرة، وإحنا نبي الغرفة تنتهي فعلاً
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- مقصود: تحميل كامل يمسح الغرفة القديمة من الذاكرة
                  window.location.assign("/");
                }}
                className="rounded-[18px] bg-white px-8 py-3 font-display text-2xl text-shemagh ring-2 ring-shemagh disabled:opacity-60"
              >
                {leaving ? "لحظة…" : "نطلع وننهي اللعبة"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** زر الصوت: يبان بزاوية الشاشة */
/** زر الوضع الداكن (جنب زر الصوت) */
export function DarkToggle({ className = "fixed bottom-4 end-[72px] z-40" }: { className?: string }) {
  const dark = useDarkMode();
  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      className={`grid h-12 w-12 place-items-center rounded-full bg-white text-2xl shadow-md hover:scale-105 ${className}`}
      aria-label={dark ? "الوضع الفاتح" : "الوضع الداكن"}
      title={dark ? "الوضع الفاتح" : "الوضع الداكن (أريح بالليل)"}
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}

function SoundToggle() {
  const [on, setOn] = useState(soundEnabled);
  return (
    <button
      type="button"
      onClick={() => {
        const next = !on;
        setSoundEnabled(next);
        setOn(next);
        if (next) sfx.pop();
      }}
      className="fixed bottom-4 end-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-white text-2xl shadow-md hover:scale-105"
      aria-label={on ? "اكتم الصوت" : "شغّل الصوت"}
      title={on ? "اكتم الصوت" : "شغّل الصوت"}
    >
      {on ? "🔊" : "🔇"}
    </button>
  );
}
