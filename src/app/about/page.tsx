import type { Metadata } from "next";
import Dallool from "@/components/Dallool";
import { Footer, Header, SupportButton } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "عن قعدة | ألعاب الجمعات",
};

const faq = [
  { q: "قعدة مجانية؟", a: "إيه، كل الألعاب مجانية. وإذا انبسطتوا تقدرون تدعمونا بفنجال قهوة ☕" },
  { q: "وش نحتاج عشان نلعب؟", a: "شاشة كبيرة (تلفزيون أو لابتوب موصول بالشاشة)، وجوال لكل لاعب. ما يحتاج تحميل ولا حساب." },
  { q: "كم لاعب يقدر يلعب؟", a: "من ٢ وأكثر. أغلب الألعاب تنلعب فرق، وبعضها كل واحد لحاله." },
  { q: "مين يدير اللعبة؟", a: "واحد منكم يقدر يكون المقدّم: يشوف الأسئلة والأجوبة على جواله ويتحكم بالشاشة." },
  { q: "لقيت سؤال غلط؟", a: "قولوا لنا، ودلّول يصلحه بسرعة." },
];

export default function About() {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[900px] flex-col gap-12 px-6 pb-16 pt-4 md:px-8">
        <section className="flex flex-wrap items-center gap-6">
          <Dallool mood="think" className="h-[200px] w-[170px]" />
          <div className="flex flex-[1_1_380px] flex-col gap-3">
            <h1 className="font-display text-5xl leading-tight md:text-6xl">عن قعدة ☕</h1>
            <p className="text-lg leading-relaxed">
              قعدة ألعاب أسئلة وتحديات للجمعات والاستراحات. تفتحونها على التلفزيون، وتتقسمون فرق، وكل واحد يلعب من جواله.
              ودلّول، دلّتنا، يرحّب فيكم ويحسب النقاط ويعلّق على كل إجابة.
            </p>
          </div>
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

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[30px] bg-saffron px-7 py-6">
          <span className="font-display text-3xl">عجبتكم قعدة؟</span>
          <SupportButton className="bg-white" />
        </section>
      </main>
      <Footer />
    </>
  );
}
