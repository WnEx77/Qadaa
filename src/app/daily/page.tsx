import type { Metadata } from "next";
import { Suspense } from "react";
import Dallool from "@/components/Dallool";
import { Header } from "@/components/SiteChrome";
import DailyChallenge from "./DailyChallenge";

export const metadata: Metadata = {
  title: "قعدة | تحدي اليوم",
  description: "١٠ أسئلة جديدة كل يوم، نفسها للكل. جاوب وشارك نتيجتك في القروب.",
};

export default function DailyPage() {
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
