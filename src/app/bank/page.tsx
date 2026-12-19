import type { Metadata } from "next";
import { Header } from "@/components/SiteChrome";
import BankStatus from "./BankStatus";

export const metadata: Metadata = { title: "قعدة | بنك الأسئلة", robots: { index: false } };

export default function BankPage() {
  return (
    <>
      <Header />
      <BankStatus />
    </>
  );
}
