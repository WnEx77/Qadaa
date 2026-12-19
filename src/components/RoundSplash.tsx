"use client";

import { useEffect } from "react";
import { sfx } from "@/lib/sound";

/** لافتة كبيرة تمر على الشاشة لما تبدأ جولة أو دور جديد. أعطها key جديد كل مرة */
export default function RoundSplash({ text, sub }: { text: string; sub?: string }) {
  useEffect(() => sfx.whoosh(), []);
  return (
    <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center">
      <div className="splash flex -rotate-2 flex-col items-center gap-1 rounded-[36px] bg-shemagh px-14 py-6 text-white shadow-[0_14px_0_var(--color-shemagh-dark)]">
        <span className="font-display text-7xl leading-tight">{text}</span>
        {sub && <span className="text-2xl">{sub}</span>}
      </div>
    </div>
  );
}
