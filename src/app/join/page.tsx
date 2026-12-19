import type { Metadata } from "next";
import { Suspense } from "react";
import JoinRoom from "./JoinRoom";

export const metadata: Metadata = { title: "قعدة | ادخل الغرفة" };

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="shemagh h-3" />}>
      <JoinRoom />
    </Suspense>
  );
}
