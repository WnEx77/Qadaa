import type { Metadata } from "next";
import { Footer, Header } from "@/components/SiteChrome";
import SuggestForm from "./SuggestForm";

export const metadata: Metadata = {
  title: "قعدة | اقترح سؤال",
  description: "عندك سؤال حلو؟ اقترحه وممكن يطلع بالقعدة الجاية.",
};

export default function SuggestPage() {
  return (
    <>
      <Header />
      <SuggestForm />
      <Footer />
    </>
  );
}
