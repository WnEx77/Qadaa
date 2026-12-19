import Link from "next/link";
import Dallool from "./Dallool";
import { SUPPORT_EMAIL, SUPPORT_URL } from "@/lib/games";

export function SupportButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-full bg-saffron px-5 py-2.5 font-medium text-coffee hover:brightness-95 ${className}`}
    >
      ☕ قهووا دلّول
    </a>
  );
}

export function Header() {
  return (
    <>
      <div className="shemagh h-3.5" />
      <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-5 md:px-8">
        <Link href="/" className="flex items-center gap-1.5 text-shemagh no-underline">
          <Dallool className="h-[62px] w-[52px]" title="شعار قعدة" />
          <span className="font-display text-[44px] leading-none">قعدة</span>
        </Link>
        <Link
          href="/feedback"
          className="-rotate-3 rounded-full bg-coffee px-3 py-1 text-[13px] font-bold text-paper no-underline hover:bg-shemagh"
          title="قعدة للحين تجريبية، وننتظر رأيكم"
        >
          🧪 نسخة تجريبية – قول رأيك
        </Link>
        <nav className="flex flex-wrap items-center gap-5 text-[17px] font-medium md:gap-7">
          <Link href="/#games" className="hover:text-shemagh">
            الألعاب 🎲
          </Link>
          <Link href="/daily" className="hover:text-shemagh">
            تحدي اليوم 📅
          </Link>
          <Link href="/about" className="hover:text-shemagh">
            كيف نلعب؟
          </Link>
          <SupportButton />
        </nav>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-4 px-6 pb-10 pt-6 text-[15px] md:px-8">
      <span>صُنع بحب للجمعات ☕ – © ٢٠٢٦ قعدة</span>
      <span className="flex flex-wrap gap-5">
        <Link href="/about" className="underline">
          عن قعدة
        </Link>
        <Link href="/suggest" className="underline">
          💡 اقترح سؤال
        </Link>
        <Link href="/privacy" className="underline">
          الخصوصية
        </Link>
        <Link href="/terms" className="underline">
          الشروط
        </Link>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
          ✉️ تواصل معنا: {SUPPORT_EMAIL}
        </a>
        <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="underline">
          ادعمنا
        </a>
      </span>
    </footer>
  );
}
