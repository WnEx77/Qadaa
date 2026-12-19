import type { Metadata } from "next";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import { Footer, Header } from "@/components/SiteChrome";

export const metadata: Metadata = { title: "قعدة | الصفحة مو موجودة" };

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[640px] flex-col items-center gap-4 px-6 py-16 text-center">
        <Dallool mood="think" className="h-[230px] w-[195px]" />
        <h1 className="font-display text-6xl">٤٠٤ 🤔</h1>
        <p className="text-xl leading-relaxed">دوّرت على هالصفحة بكل الدلال… وما لقيتها.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-[18px] bg-shemagh px-7 py-3 font-display text-2xl text-white">
            رجوع للقعدة ☕
          </Link>
          <Link href="/join" className="rounded-[18px] bg-white px-7 py-3 font-display text-2xl">
            ادخل غرفة 📱
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
