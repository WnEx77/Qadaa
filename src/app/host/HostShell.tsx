"use client";

import { useState } from "react";
import Link from "next/link";
import { setSoundEnabled, sfx, soundEnabled } from "@/lib/sound";

/** الإطار المشترك لشاشات التلفزيون */
export default function HostShell({
  title,
  code,
  right,
  children,
}: {
  title: React.ReactNode;
  code?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="shemagh h-3.5" />
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-5 px-6 py-5 md:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="font-display text-[40px] leading-none text-shemagh">
            قعدة
          </Link>
          <span className="font-display text-[34px] leading-none">{title}</span>
          {right ??
            (code ? (
              <span dir="ltr" className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
                غرفة {code}
              </span>
            ) : (
              <span />
            ))}
        </header>
        {children}
      </div>
      <SoundToggle />
    </div>
  );
}

/** زر الصوت: يبان بزاوية الشاشة */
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
