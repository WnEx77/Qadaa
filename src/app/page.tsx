import Link from "next/link";
import Dallool from "@/components/Dallool";
import Scene from "@/components/Scenes";
import { Footer, Header, SupportButton } from "@/components/SiteChrome";
import { games } from "@/lib/games";
import { BADGES, gameSettings, kindOfSlug, sortGames } from "@/lib/hidden-games";

const steps = [
  { emoji: "📺", title: "١. افتحوه على التلفزيون", body: "من اللابتوب أو متصفح الشاشة، واختاروا لعبتكم." },
  { emoji: "📱", title: "٢. امسحوا الباركود", body: "كل واحد من جواله، بدون تحميل ولا حساب." },
  { emoji: "🔔", title: "٣. الجوال صار جرس!", body: "أول واحد يضغط يجاوب، ودلّول يحسب النقاط." },
];

export default async function Home() {
  const { hidden, order, badges } = await gameSettings();
  const shown = sortGames(
    games.filter((g) => !hidden.includes(kindOfSlug(g.slug))),
    (g) => kindOfSlug(g.slug),
    order,
  );
  return (
    <>
      <Header />
      <main className="mx-auto max-w-[1200px] px-6 md:px-8">
        {/* الواجهة */}
        <section className="mt-2 flex flex-wrap items-center gap-6 rounded-[44px] bg-saffron px-7 py-10 md:px-14 md:py-12">
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-5">
            <h1 className="font-display text-5xl leading-[1.15] md:text-[76px]">
              القعدة ما تحلى
              <br />
              إلا <span className="text-shemagh">بتحدّي</span> 🔥
            </h1>
            <p className="max-w-[520px] text-lg leading-relaxed md:text-[21px]">
              أسئلة وتحديات على شاشة التلفزيون، وجوالاتكم هي الجرس. بدون تحميل، وتبدأون في دقيقة.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/host"
                className="rounded-[18px] bg-shemagh px-8 py-3.5 font-display text-[28px] text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
              >
                يلا نبدأ 🎲
              </Link>
              <form action="/join" method="get" className="order-first flex w-full items-center gap-1.5 rounded-[18px] bg-paper p-1.5 sm:order-none sm:w-auto">
                <label htmlFor="code" className="sr-only">
                  كود الغرفة
                </label>
                <input
                  id="code"
                  name="code"
                  inputMode="numeric"
                  placeholder="عندك كود؟"
                  className="h-[46px] min-w-0 flex-1 bg-transparent px-3 text-[17px] outline-none sm:w-[130px] sm:flex-none"
                />
                <button type="submit" className="h-[46px] rounded-[14px] bg-cardamom px-4 font-bold text-white">
                  ادخل
                </button>
              </form>
            </div>
          </div>
          <div className="flex min-w-0 flex-[0_1_380px] flex-col items-center">
            <span className="-rotate-3 self-start rounded-[26px_26px_26px_6px] bg-white px-5 py-4 text-xl font-medium leading-normal">
              يا هلا والله! 👋
              <br />
              صبّوا القهوة وخلونا نبدأ
            </span>
            <Dallool mood="happy" className="wiggle h-[190px] w-[160px] md:h-[354px] md:w-[300px]" />
          </div>
        </section>

        {/* أرقام سريعة */}
        <section aria-label="قعدة بالأرقام" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            [`+${shown.length.toLocaleString("ar-SA")}`, "لعبة 🎲"],
            ["+٣٬٥٠٠", "سؤال ❓"],
            ["+٣٠", "فئة 🗂️"],
            ["بدون", "تحميل ولا حساب 📱"],
          ].map(([n, l]) => (
            <div key={l} className="flex flex-col items-center rounded-[24px] bg-white px-4 py-4 text-center">
              <span className="font-display text-4xl text-shemagh md:text-5xl">{n}</span>
              <span className="text-[15px] font-medium md:text-lg">{l}</span>
            </div>
          ))}
        </section>

        {/* كذا تبان: الشاشة والجوالات */}
        <section className="flex flex-col items-center gap-6 pt-16">
          <h2 className="text-center font-display text-4xl md:text-[54px]">الشاشة للكل، والجوال لك 👀</h2>
          <div className="flex w-full flex-wrap items-end justify-center gap-6" aria-hidden="true">
            <div className="flex w-full max-w-[560px] flex-col items-center">
              <div className="w-full rounded-[24px] bg-coffee p-3 shadow-xl">
                <div className="flex flex-col gap-3 rounded-[16px] bg-paper p-4">
                  <div className="flex items-center justify-between text-[13px] font-bold">
                    <span>⚡ الأسرع يكسب</span>
                    <span className="rounded-full bg-coffee px-2.5 py-0.5 text-paper">⏱️ ٧</span>
                  </div>
                  <div className="text-center font-display text-2xl md:text-3xl">وش عاصمة اليابان؟</div>
                  <div className="grid grid-cols-2 gap-2 text-[15px] font-bold">
                    <span className="rounded-[12px] bg-saffron px-3 py-2">🐪 سيول</span>
                    <span className="rounded-[12px] bg-cardamom px-3 py-2 text-white ring-4 ring-coffee/30">🌴 طوكيو ✅</span>
                    <span className="rounded-[12px] bg-shemagh px-3 py-2 text-white opacity-40">☕ بكين</span>
                    <span className="rounded-[12px] bg-coffee px-3 py-2 text-white opacity-40">🌙 بانكوك</span>
                  </div>
                </div>
              </div>
              <div className="h-4 w-24 bg-coffee/80" />
              <div className="h-2 w-44 rounded-full bg-coffee/80" />
            </div>
            {[
              ["😎", "بو فهد", "🌴 طوكيو", "+٩٢٠"],
              ["🤓", "نوره", "🌴 طوكيو", "+٧٤٠"],
            ].map(([e, n, a, p], i) => (
              <div key={n} className={`flex w-[130px] flex-col gap-2 rounded-[26px] bg-coffee p-2 shadow-lg ${i ? "rotate-3" : "-rotate-3"}`}>
                <div className="flex flex-col items-center gap-1.5 rounded-[20px] bg-mint px-2 py-4 text-center">
                  <span className="text-2xl">{e}</span>
                  <span className="text-[13px] font-bold">{n}</span>
                  <span className="rounded-[10px] bg-cardamom px-2 py-1 text-[13px] font-bold text-white">{a}</span>
                  <span className="font-display text-xl">صح! {p}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* الألعاب */}
        <section id="games" className="flex flex-col gap-8 py-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-4xl md:text-[54px]">وش نلعب الليلة؟ 🎯</h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] gap-x-7 gap-y-8">
            {shown.map((g) => {
              const badge = badges[kindOfSlug(g.slug)];
              const soon = badge === "soon";
              const body = (
                <>
                  <Scene id={g.scene} label={g.name} className={`mb-1 aspect-[16/10] w-full rounded-[24px] ${soon ? "grayscale-[60%]" : ""}`} />
                  {/* العلامة بمكان ثابت: ركن البطاقة فوق */}
                  {badge && (
                    <span className={`absolute end-6 top-6 rounded-full px-3 py-1 text-sm font-bold shadow-md ${soon ? "bg-coffee text-paper" : "bg-shemagh text-white"}`}>
                      {BADGES[badge]}
                    </span>
                  )}
                  <div className="flex flex-wrap items-center gap-2 px-2">
                    <h3 className={`font-display text-4xl ${g.slug === "daily" ? "text-saffron" : ""}`}>{g.name}</h3>
                  </div>
                  <p className="px-2 leading-relaxed">{g.description}</p>
                  <span className="px-2 text-[15px] font-medium">{soon ? "⏳ نجهّزها لكم، قريب تنفتح" : g.players}</span>
                </>
              );
              const cls = `relative flex flex-col gap-2.5 rounded-[32px] p-4 pb-6 ${g.bg} ${g.text ?? ""} ${g.tilt}`;
              return soon ? (
                <div key={g.slug} className={`${cls} opacity-80`} aria-disabled="true">
                  {body}
                </div>
              ) : (
                <Link
                  key={g.slug}
                  href={g.slug === "daily" ? "/daily" : g.slug === "duel" ? "/duel" : `/games/${g.slug}`}
                  className={`${cls} transition hover:-translate-y-1 hover:ring-4 hover:ring-coffee`}
                >
                  {body}
                </Link>
              );
            })}
          </div>
        </section>

        {/* كيف نلعب */}
        <section className="flex flex-col gap-7 pb-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-4xl md:text-[54px]">كيف نلعب؟ سهلة!</h2>
            <Link href="/how" className="font-bold text-shemagh underline">
              كل التفاصيل والأسئلة ←
            </Link>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6">
            {steps.map((s) => (
              <div key={s.title} className="flex items-start gap-4">
                <span className="text-[52px] leading-none">{s.emoji}</span>
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-display text-[28px]">{s.title}</h3>
                  <p className="leading-relaxed">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* الدعم */}
        <section className="mb-16 flex flex-wrap items-center gap-7 rounded-[36px] bg-shemagh px-8 py-8 text-white outline-[5px] -outline-offset-[16px] outline-dashed outline-paper md:px-10">
          <Dallool mood="wow" className="h-[177px] w-[150px]" />
          <div className="flex flex-[1_1_360px] flex-col gap-1.5">
            <h2 className="font-display text-4xl leading-tight md:text-[44px]">كل الألعاب ببلاش! 😳</h2>
            <p className="text-lg leading-relaxed">
              انبسطتوا؟ قهووا دلّول ☕ دعمكم يخلينا نضيف ألعاب وأسئلة جديدة.
            </p>
          </div>
          <SupportButton className="px-7 py-4 font-display text-[24px] shadow-[0_6px_0_var(--color-saffron-dark)]" />
        </section>
      </main>
      <Footer />
    </>
  );
}
