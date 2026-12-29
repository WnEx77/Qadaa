import type { Metadata } from "next";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import { Footer, Header, SupportButton } from "@/components/SiteChrome";
import { SUPPORT_EMAIL } from "@/lib/games";

export const metadata: Metadata = {
  title: "عن قعدة وخدماتنا | ألعاب الجمعات",
  description: "وش تقدّم قعدة: ألعاب جماعية على التلفزيون والجوالات، والتذاكر وأسعارها.",
};

const services: [string, string, string][] = [
  ["📺", "ألعاب جماعية على الشاشة", "أكثر من ٢٠ لعبة أسئلة وتحديات (مين الأسرع، لوحة التحدي، برا السالفة، المافيا وغيرها) تنعرض على التلفزيون أو اللابتوب."],
  ["📱", "الجوال هو أداة اللعب", "كل لاعب يدخل الغرفة بالباركود من جواله ويجاوب منه، بدون تحميل تطبيق."],
  ["❓", "آلاف الأسئلة في فئات كثيرة", "السعودية والخليج، كورة، ثقافة وعلوم، ترفيه وغيرها، ونراجعها ونحدّثها باستمرار."],
  ["🤖", "العب مع دلّول", "لو ما عندك ربع الحين، تلعب من جوالك ضد الكمبيوتر بثلاث مستويات."],
  ["🎟️", "تذاكر للشاشة", "تذكرة سهرة أو أسبوع أو شهر تفتح كل الألعاب لحساب الشاشة. دفعة وحدة بدون تجديد تلقائي."],
  ["✉️", "دعم وتواصل", `نرد على أسئلتكم وبلاغاتكم على ${SUPPORT_EMAIL}.`],
];

const faq = [
  { q: "قعدة مجانية؟", a: "أول مرة تلعبون كل لعبة مجانية، واللاعبين بالجوالات ما يدفعون أبد. وتذكرة الشاشة تفتح كل الألعاب لمدة محددة (التفاصيل في صفحة الأسعار). وفي الفترة التجريبية الحالية كل شي مفتوح ببلاش." },
  { q: "وش نحتاج عشان نلعب؟", a: "شاشة كبيرة (تلفزيون أو لابتوب موصول بالشاشة)، وجوال لكل لاعب. ما يحتاج تحميل. اللي يشغّل الشاشة يسجّل دخول، واللاعبين يدخلون بدون حساب." },
  { q: "كم لاعب يقدر يلعب؟", a: "من ٢ وأكثر. أغلب الألعاب تنلعب فرق، وبعضها كل واحد لحاله." },
  { q: "مين يدير اللعبة؟", a: "واحد منكم يقدر يكون المقدّم: يشوف الأسئلة والأجوبة على جواله ويتحكم بالشاشة." },
  { q: "لقيت سؤال غلط؟", a: `راسلونا على ${SUPPORT_EMAIL}، ودلّول يصلحه بسرعة.` },
];

export default function About() {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[900px] flex-col gap-12 px-6 pb-16 pt-4 md:px-8">
        <section className="flex flex-wrap items-center gap-6">
          <Dallool mood="think" className="h-[200px] w-[170px]" />
          <div className="flex flex-[1_1_380px] flex-col gap-3">
            <h1 className="font-display text-5xl leading-tight md:text-6xl">عن قعدة وخدماتنا ☕</h1>
            <p className="text-lg leading-relaxed">
              قعدة ألعاب أسئلة وتحديات للجمعات والاستراحات. تفتحونها على التلفزيون، وتتقسمون فرق، وكل واحد يلعب من جواله.
              ودلّول، دلّتنا، يرحّب فيكم ويحسب النقاط ويعلّق على كل إجابة.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-4xl">وش نقدّم 🎁</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {services.map(([e, t, b]) => (
              <li key={t} className="flex items-start gap-3 rounded-[24px] bg-white p-5">
                <span className="text-3xl" aria-hidden>
                  {e}
                </span>
                <span className="leading-relaxed">
                  <b className="block text-lg">{t}</b>
                  {b}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-lg">
            <Link href="/pricing" className="font-bold text-shemagh underline-offset-4 hover:underline">
              الأسعار 🎟️
            </Link>
            <Link href="/how" className="font-bold text-shemagh underline-offset-4 hover:underline">
              كيف نلعب؟
            </Link>
            <Link href="/terms" className="font-bold text-shemagh underline-offset-4 hover:underline">
              شروط الاستخدام
            </Link>
            <Link href="/refund" className="font-bold text-shemagh underline-offset-4 hover:underline">
              سياسة الاسترجاع
            </Link>
          </p>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-4xl">أسئلة تتكرر 🤔</h2>
          <div className="flex flex-col gap-3">
            {faq.map((f, i) => (
              <details
                key={f.q}
                className={`rounded-3xl px-6 py-4 ${i % 2 ? "bg-white" : "bg-mint"}`}
              >
                <summary className="cursor-pointer text-lg font-bold">{f.q}</summary>
                <p className="mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[30px] bg-white px-7 py-6">
          <div className="flex flex-col gap-1">
            <span className="font-display text-3xl">عندكم اقتراح أو مشكلة؟ ✉️</span>
            <span className="text-lg">لعبة تبونها، سؤال غلط، أو أي شي ثاني. نقرأ كل رسالة.</span>
          </div>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            dir="ltr"
            className="rounded-full bg-coffee px-5 py-2.5 font-medium text-paper"
          >
            {SUPPORT_EMAIL}
          </a>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[30px] bg-saffron px-7 py-6">
          <span className="font-display text-3xl">عجبتكم قعدة؟</span>
          <SupportButton className="bg-white" />
        </section>
      </main>
      <Footer />
    </>
  );
}
