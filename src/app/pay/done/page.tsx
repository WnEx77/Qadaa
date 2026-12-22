import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer, Header } from "@/components/SiteChrome";
import PayDone from "./PayDone";

export const metadata: Metadata = { title: "قعدة | الدفع", robots: { index: false } };

export default function PayDonePage() {
  return (
    <>
      <Header />
      <Suspense>
        <PayDone />
      </Suspense>
      <Footer />
    </>
  );
}
