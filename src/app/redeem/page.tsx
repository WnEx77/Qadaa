import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer, Header } from "@/components/SiteChrome";
import SignInGate from "@/components/SignInGate";
import RedeemForm from "./RedeemForm";

export const metadata: Metadata = { title: "قعدة | فعّل الكود", robots: { index: false } };

export default function RedeemPage() {
  return (
    <>
      <Header />
      <Suspense fallback={<div className="min-h-[50vh]" />}>
        <SignInGate title="سجّل دخولك عشان تفعّل الكود" body="التذكرة تنضاف لحسابك، وتشتغل على أي شاشة تسجّل فيها بنفس الحساب.">
          <RedeemForm />
        </SignInGate>
      </Suspense>
      <Footer />
    </>
  );
}
