import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Dallool from "@/components/Dallool";
import Scene from "@/components/Scenes";
import { Footer, Header } from "@/components/SiteChrome";
import { games } from "@/lib/games";
import { BADGES, gameSettings, kindOfSlug } from "@/lib/hidden-games";

/** الألعاب اللي لها صفحة خاصة (تحدي اليوم وواحد ضد واحد لهم صفحاتهم) */
const playable = games.filter((g) => g.slug !== "daily" && g.slug !== "duel");

export function generateStaticParams() {
  return playable.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = playable.find((x) => x.slug === slug);
  if (!g) return {};
  return { title: `${g.name} | قعدة`, description: g.description };
}

const steps = [
  { emoji: "📺", title: "افتحوا قعدة على الشاشة", body: "من متصفح التلفزيون أو لابتوب موصول بالشاشة." },
  { emoji: "📱", title: "كل واحد يمسح الباركود", body: "من جواله، بدون تحميل ولا حساب." },
  { emoji: "🎲", title: "اختاروا اللعبة وابدأوا", body: "دلّول يشرح ويحسب النقاط، وأنتم بس استانسوا." },
];

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = playable.find((x) => x.slug === slug);
  const kind = g ? kindOfSlug(g.slug) : "";
  const { hidden, badges } = await gameSettings();
  if (!g || hidden.includes(kind)) notFound();
  const badge = badges[kind];
  const soon = badge === "soon";
  const others = playable.filter((x) => x.slug !== g.slug && !hidden.includes(kindOfSlug(x.slug))).slice(0, 4);

  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[1100px] flex-col gap-14 px-6 pb-16 pt-2 md:px-8">
        <section className={`flex flex-wrap items-center gap-8 rounded-[40px] p-6 md:p-10 ${g.bg} ${g.text ?? ""}`}>
          <Scene id={g.scene} label={g.name} className="aspect-[16/10] w-full flex-[1_1_380px] rounded-[28px] ring-4 ring-coffee/10" />
          <div className="flex flex-[1_1_360px] flex-col gap-4">
            <span className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-5xl leading-tight md:text-6xl">
                {g.emoji} {g.name}
              </h1>
              {badge && (
                <span className={`rounded-full px-3 py-1 text-sm font-bold ${soon ? "bg-coffee text-paper" : "bg-shemagh text-white"}`}>
                  {BADGES[badge]}
                </span>
              )}
            </span>
            <p className="text-xl leading-relaxed">{g.description}</p>
            <span className="text-lg font-medium">{g.players}</span>
            {soon ? (
              <span className="self-start rounded-[18px] bg-coffee px-6 py-3 font-display text-2xl text-paper">⏳ قريب تنفتح</span>
            ) : (
              <Link
                href={`/host?game=${kind}`}
                className="self-start rounded-[18px] bg-shemagh px-8 py-3.5 font-display text-[28px] text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
              >
                العبوها الحين 🎲
              </Link>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <h2 className="font-display text-4xl">كيف تبدأون؟</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6">
            {steps.map((s, i) => (
              <div key={s.title} className="flex items-start gap-4 rounded-[28px] bg-white p-5">
                <span className="text-[44px] leading-none">{s.emoji}</span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-2xl">
                    {["١", "٢", "٣"][i]}. {s.title}
                  </h3>
                  <p className="leading-relaxed">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="flex items-center gap-3 text-lg">
            <Dallool mood="happy" className="h-[70px] w-[60px] flex-none" />
            أسئلة أكثر؟ شوفوا <Link href="/how" className="font-bold text-shemagh underline">كيف نلعب؟</Link>
          </p>
        </section>

        {others.length > 0 && (
          <section className="flex flex-col gap-6">
            <h2 className="font-display text-4xl">ألعاب ثانية 🎯</h2>
            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {others.map((o) => (
                <Link key={o.slug} href={`/games/${o.slug}`} className={`flex flex-col gap-2 rounded-[26px] p-3 transition hover:-translate-y-1 ${o.bg} ${o.text ?? ""}`}>
                  <Scene id={o.scene} label={o.name} className="aspect-[16/10] w-full rounded-[18px]" />
                  <span className="px-1 font-display text-2xl">{o.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
