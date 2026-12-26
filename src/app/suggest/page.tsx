import type { Metadata } from "next";
import { Footer, Header } from "@/components/SiteChrome";
import SuggestForm from "./SuggestForm";
import { cacheLife } from "next/cache";
import { supabase } from "@/lib/room";

/** الفئات الشغالة (للاختيار في النموذج) */
async function activeCategories(): Promise<{ id: string; name: string }[]> {
  "use cache";
  cacheLife("hours");
  try {
    const { data } = await supabase().from("categories").select("id, name").eq("active", true).order("sort");
    return (data ?? []) as { id: string; name: string }[];
  } catch {
    return [];
  }
}

export const metadata: Metadata = {
  title: "قعدة | اقترح سؤال",
  description: "عندك سؤال حلو؟ اقترحه وممكن يطلع بالقعدة الجاية.",
};

export default async function SuggestPage() {
  const categories = await activeCategories();
  return (
    <>
      <Header />
      <SuggestForm categories={categories} />
      <Footer />
    </>
  );
}
