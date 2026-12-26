"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const SEEN = "qaada-visits";
const HIDE = "qaada-install-hidden";
/** الصفحات اللي يطلع فيها التلميح (مو وسط اللعب) */
const SHOW_ON = (p: string) => p === "/" || p === "/how" || p.startsWith("/games/");

/**
 * يسجّل عامل الخدمة، ويقترح «ثبّت قعدة» على الجوال من ثاني زيارة.
 * أندرويد: زر يفتح نافذة التثبيت. آيفون: خطوات «إضافة إلى الشاشة الرئيسية».
 */
export default function InstallApp() {
  const path = usePathname();
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const phone = window.matchMedia("(max-width: 820px) and (pointer: coarse)").matches;
    let visits = 0;
    let hidden = false;
    try {
      // كل جلسة (فتحة للموقع) تنحسب زيارة وحدة
      visits = Number(localStorage.getItem(SEEN)) || 0;
      if (!sessionStorage.getItem(SEEN)) {
        visits += 1;
        localStorage.setItem(SEEN, String(visits));
        sessionStorage.setItem(SEEN, "1");
      }
      hidden = localStorage.getItem(HIDE) === "1";
    } catch {}
    if (standalone || !phone || hidden || visits < 2) return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    // آيفون ما يرسل حدث التثبيت: نوريه الخطوات بعد شوي
    const t = isIos
      ? setTimeout(() => {
          setIos(true);
          setShow(true);
        }, 1500)
      : undefined;
    const installed = () => setShow(false);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", installed);
      clearTimeout(t);
    };
  }, []);

  if (!show || !SHOW_ON(path)) return null;
  const hide = () => {
    setShow(false);
    try {
      localStorage.setItem(HIDE, "1");
    } catch {}
  };

  return (
    <div role="dialog" aria-label="ثبّت قعدة" className="pop-in fixed inset-x-3 bottom-3 z-50 mx-auto max-w-[460px] rounded-[24px] bg-coffee p-4 text-paper shadow-2xl">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" className="h-12 w-12 flex-none rounded-[14px]" />
        <div className="flex min-w-0 flex-1 flex-col">
          <b className="font-display text-xl">ثبّت قعدة على جوالك 📲</b>
          <span className="text-[14px] opacity-85">تفتح من الشاشة الرئيسية بضغطة، مثل التطبيق.</span>
        </div>
        <button type="button" onClick={hide} aria-label="لا شكراً" className="self-start px-1 text-xl opacity-70">
          ✕
        </button>
      </div>
      {ios ? (
        steps ? (
          <ol className="mt-3 flex flex-col gap-1.5 rounded-[16px] bg-paper/10 p-3 text-[15px] leading-relaxed">
            <li>١. اضغط زر المشاركة <b>⬆️</b> تحت في سفاري</li>
            <li>٢. اختر «<b>إضافة إلى الشاشة الرئيسية</b>» ➕</li>
            <li>٣. اضغط «<b>إضافة</b>»، وخلاص 🎉</li>
          </ol>
        ) : (
          <button type="button" onClick={() => setSteps(true)} className="mt-3 w-full rounded-[16px] bg-saffron py-2.5 font-display text-xl text-coffee">
            كيف أثبّته؟
          </button>
        )
      ) : (
        <button
          type="button"
          onClick={async () => {
            if (!prompt) return;
            await prompt.prompt();
            await prompt.userChoice.catch(() => null);
            setShow(false);
            setPrompt(null);
          }}
          className="mt-3 w-full rounded-[16px] bg-saffron py-2.5 font-display text-xl text-coffee"
        >
          ثبّتها الحين
        </button>
      )}
    </div>
  );
}
