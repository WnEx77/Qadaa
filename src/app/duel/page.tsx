import type { Metadata } from "next";
import { Header } from "@/components/SiteChrome";
import SignInGate from "@/components/SignInGate";
import DuelApp from "./DuelApp";

export const metadata: Metadata = {
  title: "قعدة | واحد ضد واحد",
  description: "العب ضد شخص عشوائي أو ضد دلّول، كل واحد من جواله.",
};

export default function DuelPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />
      <SignInGate title="سجّل دخولك عشان تلعب واحد ضد واحد" body="اللعب ضد ناس ما تعرفهم يحتاج حساب، عشان نحافظ على اللعب نظيف.">
        <DuelApp />
      </SignInGate>
    </div>
  );
}
