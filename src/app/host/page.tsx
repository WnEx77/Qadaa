import type { Metadata } from "next";
import { Suspense } from "react";
import SignInGate from "@/components/SignInGate";
import HostApp from "./HostApp";
import PhoneNotice from "./PhoneNotice";

export const metadata: Metadata = { title: "قعدة | الشاشة" };

export default function HostPage() {
  return (
    <Suspense fallback={<div className="shemagh h-3.5" />}>
      <PhoneNotice />
      <SignInGate>
        <HostApp />
      </SignInGate>
    </Suspense>
  );
}
