import Link from "next/link";
import Dallool from "./Dallool";
import AuthButton from "./AuthButton";
import { SUPPORT_EMAIL, SUPPORT_URL } from "@/lib/games";
export { SupportButton } from "./SupportButton";
import { hiddenGames } from "@/lib/hidden-games";

export async function Header() {
  // اللعبة المخفية من لوحة الإدارة ما تطلع في القائمة (مثل تحدي اليوم وهو مطفي)
  const hidden = await hiddenGames();
  return (
    <>
      <div className="shemagh h-3.5" />
      <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4 md:px-8 md:py-5">
        <Link href="/" className="flex items-center gap-1.5 text-shemagh">
          <Dallool className="h-[50px] w-[42px] md:h-[62px] md:w-[52px]" title="شعار قعدة" />
          <span className="font-display text-[36px] leading-none md:text-[44px]">قعدة</span>
        </Link>
        <Link
          href="/feedback"
          className="-rotate-3 rounded-full bg-coffee px-3 py-1 text-[12px] md:text-[13px] font-bold text-paper hover:bg-shemagh"
          title="قعدة للحين تجريبية، وننتظر رأيكم"
        >
          🧪 <span className="hidden sm:inline">نسخة تجريبية – قول رأيك</span>
          <span className="sm:hidden">تجريبية</span>
        </Link>
        <span className="ms-auto sm:order-last sm:ms-0">
          <AuthButton />
        </span>
        <nav className="flex w-full flex-wrap items-center gap-4 text-[15px] font-medium sm:w-auto md:gap-7 md:text-[17px]">
          <Link href="/#games" className="hover:text-shemagh">
            الألعاب 🎲
          </Link>
          {!hidden.includes("daily") && (
            <Link href="/daily" className="hover:text-shemagh">
              تحدي اليوم 📅
            </Link>
          )}
          {!hidden.includes("duel") && (
            <Link href="/duel" className="hover:text-shemagh">
              العب مع دلّول 🤖
            </Link>
          )}
          <Link href="/how" className="hover:text-shemagh">
            كيف نلعب؟
          </Link>
          <Link
            href="/host"
            className="hidden rounded-full bg-shemagh px-5 py-2.5 font-bold text-white shadow-[0_3px_0_var(--color-shemagh-dark)] transition hover:-translate-y-0.5 sm:inline-flex"
          >
            ابدأ قعدة 🎲
          </Link>
        </nav>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto mt-auto flex w-full max-w-[1200px] flex-wrap justify-between gap-4 px-6 pb-10 pt-6 text-[15px] md:px-8">
      <span>سوّيناه بحب للجمعات ☕ – © ٢٠٢٦ قعدة</span>
      <span className="flex flex-wrap gap-5">
        <Link href="/about">
          عن قعدة وخدماتنا
        </Link>
        <Link href="/how">
          كيف نلعب؟
        </Link>
        <Link href="/suggest">
          💡 اقترح سؤال
        </Link>
        <Link href="/pricing">
          الأسعار
        </Link>
        <Link href="/privacy">
          الخصوصية
        </Link>
        <Link href="/terms">
          الشروط
        </Link>
        <Link href="/refund">
          الاسترجاع
        </Link>
        <a href={`mailto:${SUPPORT_EMAIL}`}>
          ✉️ تواصل معنا: {SUPPORT_EMAIL}
        </a>
        <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
          ادعمنا
        </a>
      </span>
    </footer>
  );
}
