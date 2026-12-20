import type { Metadata } from "next";
import { Suspense } from "react";
import SignInGate from "@/components/SignInGate";
import AdminApp from "./AdminApp";

export const metadata: Metadata = {
  title: "قعدة | الإدارة",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="shemagh h-3.5" />}>
      <SignInGate title="لوحة إدارة قعدة" body="سجّل دخول بحساب قوقل المسجّل كمدير.">
        <AdminApp />
      </SignInGate>
    </Suspense>
  );
}
