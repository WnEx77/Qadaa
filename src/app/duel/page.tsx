import type { Metadata } from "next";
import { Header } from "@/components/SiteChrome";
import SignInGate from "@/components/SignInGate";
import DuelApp from "./DuelApp";

export const metadata: Metadata = {
  title: "قعدة | طفشان؟ العب مع دلّول",
  description: "العب من جوالك ضد دلّول (الكمبيوتر) بثلاث مستويات: سهل ومتوسط وصعب.",
};

export default function DuelPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />
      <SignInGate title="سجّل دخولك عشان تلعب مع دلّول" body="عشان دلّول يعرف اسمك 😄 وتقدر تلعب من أي جوال.">
        <DuelApp />
      </SignInGate>
    </div>
  );
}
