import Dallool from "./Dallool";
import { Footer, Header } from "./SiteChrome";

/** قالب صفحات الخصوصية والشروط */
export default function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: { h: string; body: React.ReactNode }[];
}) {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[820px] flex-col gap-8 px-6 pb-16 pt-4 md:px-8">
        <section className="flex flex-wrap items-center gap-5">
          <Dallool mood="think" className="h-[150px] w-[128px]" />
          <div className="flex flex-[1_1_360px] flex-col gap-2">
            <h1 className="font-display text-5xl leading-tight">{title}</h1>
            <span className="text-sm opacity-70">آخر تحديث: {updated}</span>
            <p className="text-lg leading-relaxed">{intro}</p>
          </div>
        </section>
        {sections.map((s, i) => (
          <section key={s.h} className={`flex flex-col gap-2 rounded-[26px] px-6 py-5 ${i % 2 ? "bg-white" : "bg-sand"}`}>
            <h2 className="font-display text-3xl">{s.h}</h2>
            <div className="flex flex-col gap-2 leading-relaxed [&_li]:ms-5 [&_li]:list-disc">{s.body}</div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
