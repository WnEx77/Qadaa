import type { Metadata } from "next";
import { Footer, Header } from "@/components/SiteChrome";
import FeedbackForm from "./FeedbackForm";

export const metadata: Metadata = {
  title: "قعدة | قول رأيك",
  description: "جرّبتوا قعدة؟ قولوا لنا وش عجبكم ووش نحسّن.",
};

export default function FeedbackPage() {
  return (
    <>
      <Header />
      <FeedbackForm />
      <Footer />
    </>
  );
}
