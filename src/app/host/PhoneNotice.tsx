"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import Dallool from "@/components/Dallool";

const QUERY = "(max-width: 640px) and (pointer: coarse)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** لو أحد فتح شاشة المضيف من جواله: نوضح إنها للشاشة الكبيرة، ونعطيه طريق الدخول بكود */
export default function PhoneNotice() {
  const phone = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const [stay, setStay] = useState(false);
  if (!phone || stay) return null;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 overflow-y-auto bg-paper p-6 text-center">
      <Dallool mood="think" className="h-[170px] w-[145px]" />
      <h1 className="font-display text-4xl leading-tight">قعدة تنلعب على شاشة كبيرة 📺</h1>
      <p className="max-w-[340px] text-lg leading-relaxed">
        هذي شاشة المضيف، وتنفتح على التلفزيون أو اللابتوب. وجوالك هو الجرس: ادخل بكود الغرفة اللي على الشاشة.
      </p>
      <Link href="/join" className="w-full max-w-[340px] rounded-[18px] bg-shemagh py-4 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]">
        عندي كود، ادخل 📱
      </Link>
      <Link href="/how" className="font-bold text-shemagh underline">
        كيف نلعب؟
      </Link>
      <button type="button" onClick={() => setStay(true)} className="mt-2 text-[15px] text-coffee/70 underline">
        لا، أبي أفتح الشاشة من هنا
      </button>
    </div>
  );
}
