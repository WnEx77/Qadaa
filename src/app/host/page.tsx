import type { Metadata } from "next";
import { Suspense } from "react";
import HostLobby from "./HostLobby";

export const metadata: Metadata = { title: "قعدة | الشاشة" };

export default function HostPage() {
  return (
    <Suspense fallback={<div className="shemagh h-3.5" />}>
      <HostLobby />
    </Suspense>
  );
}
