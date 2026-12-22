import type { Metadata } from "next";
import { Footer, Header } from "@/components/SiteChrome";
import PricingView from "./PricingView";

export const metadata: Metadata = {
  title: "قعدة | الأسعار",
  description: "أول مرة تلعبون كل لعبة مجانية، وبعدها تذكرة سهرة أو أسبوع أو شهر تفتح كل الألعاب.",
};

export default function PricingPage() {
  return (
    <>
      <Header />
      <PricingView />
      <Footer />
    </>
  );
}
