import type { Metadata } from "next";
import { Suspense } from "react";
import Dallool from "@/components/Dallool";
import { Footer, Header } from "@/components/SiteChrome";
import Link from "next/link";
import { hiddenGames } from "@/lib/hidden-games";
import DailyChallenge from "./DailyChallenge";

export const metadata: Metadata = {
  title: "قعدة | تحدي اليوم",
  description: "١٠ أسئلة جديدة كل يوم، نفسها للكل. جاوب وشارك نتيجتك في القروب.",
};

export default async function DailyPage() {
  // مخفية من لوحة الإدارة
  if ((await hiddenGames()).includes("daily"))
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <Header />
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <Dallool mood="think" className="h-[220px] w-[186px]" />
          <p className="font-display text-3xl">تحدي اليوم يرتاح شوي، ويرجع قريب 🛠️</p>
          <Link href="/" className="rounded-2xl bg-shemagh px-6 py-3 text-lg font-bold text-white">
            شوف الألعاب الثانية
          </Link>
        </main>
        <Footer />
      </div>
    );
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />
      <Suspense
        fallback={
          <main className="flex flex-1 flex-col items-center justify-center gap-4">
            <Dallool mood="think" className="h-[220px] w-[186px]" />
            <p className="font-display text-3xl">لحظة…</p>
          </main>
        }
      >
        <DailyChallenge />
      </Suspense>
    </div>
  );
}
