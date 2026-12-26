import type { Metadata } from "next";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import { Footer, Header } from "@/components/SiteChrome";
import { SUPPORT_EMAIL } from "@/lib/games";

export const metadata: Metadata = {
  title: "كيف نلعب؟ | قعدة",
  description: "شاشة كبيرة وجوال لكل واحد. خطوات بسيطة تبدأون فيها قعدتكم في دقيقة، وأجوبة لأكثر الأسئلة.",
};

const steps = [
  { emoji: "📺", title: "افتحوا qaada.app على الشاشة الكبيرة", body: "تلفزيون فيه متصفح، أو لابتوب موصول بالشاشة. اضغطوا «ابدأ قعدة» وسجّلوا دخول المضيف." },
  { emoji: "📱", title: "كل واحد يمسح الباركود من جواله", body: "أو يفتح qaada.app ويكتب كود الغرفة. يختار اسمه ووجهه، وخلاص، داخل." },
  { emoji: "🎲", title: "اختاروا اللعبة", body: "فيه ألعاب فرق وألعاب كل واحد لحاله. لو لعبة فرق، الشاشة تقسمكم وتقدرون تعدلون." },
  { emoji: "🔔", title: "العبوا من جوالاتكم", body: "الأسئلة على الشاشة، والخيارات والجرس على الجوال. دلّول يحسب النقاط ويعلن البطل." },
];

const screens = [
  { emoji: "💻", title: "لابتوب + كيبل HDMI", body: "أضمن طريقة: وصّلوا اللابتوب بالتلفزيون وافتحوا الموقع بملء الشاشة." },
  { emoji: "📺", title: "متصفح التلفزيون", body: "أغلب التلفزيونات الذكية فيها متصفح. افتحوا qaada.app منه مباشرة." },
  { emoji: "📡", title: "Chromecast أو AirPlay", body: "اعرضوا شاشة اللابتوب أو الآيباد على التلفزيون." },
  { emoji: "🖥️", title: "ما عندكم تلفزيون؟", body: "لابتوب على الطاولة يكفي للقعدات الصغيرة." },
];

const faq = [
  { q: "قعدة مجانية؟", a: "إيه، كل الألعاب مجانية الحين. وإذا انبسطتوا تقدرون تقهوون دلّول ☕" },
  { q: "لازم نحمّل تطبيق؟", a: "لا. كل شي من المتصفح، على الشاشة وعلى الجوالات." },
  { q: "لازم كل واحد يسوي حساب؟", a: "لا. المضيف بس يسجّل دخول، واللاعبين يدخلون بالكود على طول." },
  { q: "كم لاعب يقدر يلعب؟", a: "من ٢ لين عشرات. كل لعبة مكتوب عليها كم تحتاج، وفي شاشة الاختيار فيه فلتر «تناسب عددكم»." },
  { q: "مين يدير اللعبة؟", a: "الشاشة تدير نفسها. وتقدرون تختارون «مقدّم» يتحكم من جواله ويشوف الأجوبة." },
  { q: "نقدر نلعب بدون جوالات؟", a: "بعض الألعاب تنلعب من الشاشة بس: اضغطوا «نلعب من الشاشة بس» في غرفة الانتظار." },
  { q: "جوال واحد طلع من اللعبة؟", a: "يرجع يفتح الرابط ويدخل نفس الكود، ويكمل من مكانه بنفس نقاطه." },
  { q: "المحتوى مناسب للعائلة؟", a: "إيه، كل الأسئلة والكلمات مراجعة ومناسبة للجمعات العائلية." },
  { q: "لقيت سؤال غلط؟", a: `اضغطوا «🚩 فيه غلط؟» تحت السؤال، أو راسلونا على ${SUPPORT_EMAIL}.` },
];

export default function How() {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[1000px] flex-col gap-14 px-6 pb-16 pt-4 md:px-8">
        <section className="flex flex-wrap items-center gap-6">
          <Dallool mood="happy" className="h-[190px] w-[160px]" />
          <div className="flex flex-[1_1_380px] flex-col gap-3">
            <h1 className="font-display text-5xl leading-tight md:text-6xl">كيف نلعب؟ 🎲</h1>
            <p className="text-lg leading-relaxed">شاشة كبيرة يشوفها الكل، وجوال لكل واحد. تبدأون في أقل من دقيقة.</p>
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">الخطوات</h2>
          <ol className="grid gap-4 md:grid-cols-2">
            {steps.map((s, i) => (
              <li key={s.title} className="flex items-start gap-4 rounded-[28px] bg-white p-5">
                <span className="grid h-14 w-14 flex-none place-items-center rounded-full bg-saffron text-3xl">{s.emoji}</span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-2xl">
                    {["١", "٢", "٣", "٤"][i]}. {s.title}
                  </h3>
                  <p className="leading-relaxed">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href="/host"
            className="self-start rounded-[18px] bg-shemagh px-8 py-3.5 font-display text-[26px] text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
          >
            ابدأ قعدة 🎲
          </Link>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">وش الشاشة اللي نستخدمها؟</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {screens.map((s) => (
              <div key={s.title} className="flex items-start gap-3 rounded-[24px] bg-mint/50 p-5">
                <span className="text-4xl leading-none">{s.emoji}</span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-xl">{s.title}</h3>
                  <p className="leading-relaxed">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-4xl">أسئلة تتكرر</h2>
          <div className="flex flex-col gap-3">
            {faq.map((f) => (
              <details key={f.q} className="group rounded-[22px] bg-white px-5 py-4 open:ring-2 open:ring-saffron">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display text-xl">
                  {f.q}
                  <span className="text-2xl transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-lg leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
