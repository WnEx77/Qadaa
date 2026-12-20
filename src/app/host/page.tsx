import type { Metadata } from "next";
import { Suspense } from "react";
import SignInGate from "@/components/SignInGate";
import HostApp from "./HostApp";

export const metadata: Metadata = { title: "قعدة | الشاشة" };

export default function HostPage() {
  return (
    <Suspense fallback={<div className="shemagh h-3.5" />}>
      <SignInGate>
        <HostApp />
      </SignInGate>
    </Suspense>
  );
}
