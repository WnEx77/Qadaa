import type { Metadata } from "next";
import Dallool from "@/components/Dallool";

export const metadata: Metadata = { title: "og", robots: { index: false } };

/** صفحة مؤقتة: منها تنصوّر صورة المشاركة og.png بمقاس ١٢٠٠×٦٣٠ */
export default function OgCard() {
  return (
    <div className="fixed inset-0 z-[100] flex h-[630px] w-[1200px] flex-col bg-saffron">
      <style>{"html,body{overflow:hidden!important}"}</style>
      <div className="shemagh h-6" />
      <div className="flex flex-1 items-center gap-10 px-20">
        <div className="flex flex-1 flex-col gap-5">
          <span className="font-display text-[150px] leading-[0.9] text-shemagh">قعدة</span>
          <span className="font-display text-[58px] leading-tight text-coffee">ألعاب الجمعات على التلفزيون</span>
          <span className="whitespace-nowrap text-[32px] font-medium text-coffee">جوالاتكم الجرس 📱 مجانية وبدون تحميل</span>
          <div className="mt-2 flex gap-3 text-[44px]">
            <span className="rounded-2xl bg-paper px-3 py-1">⚡</span>
            <span className="rounded-2xl bg-paper px-3 py-1">🎯</span>
            <span className="rounded-2xl bg-paper px-3 py-1">🕵️</span>
            <span className="rounded-2xl bg-paper px-3 py-1">🐝</span>
            <span className="rounded-2xl bg-paper px-3 py-1">🎭</span>
          </div>
        </div>
        <div className="flex flex-col items-center">
          <span className="-rotate-3 rounded-[28px_28px_28px_6px] bg-white px-7 py-4 text-[36px] font-bold text-coffee">يا هلا والله! 👋</span>
          <Dallool mood="happy" className="h-[440px] w-[372px]" />
        </div>
      </div>
    </div>
  );
}
