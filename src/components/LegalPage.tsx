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
        {/* فهرس: روابط للأقسام */}
        <nav aria-label="المحتوى" className="rounded-[26px] border-2 border-dashed border-sand px-6 py-4">
          <h2 className="mb-2 font-display text-2xl">المحتوى</h2>
          <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={s.h}>
                <a href={`#s${i + 1}`} className="hover:text-shemagh hover:underline">
                  {(i + 1).toLocaleString("ar-SA")}. {s.h}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map((s, i) => (
          <section id={`s${i + 1}`} key={s.h} className={`flex scroll-mt-6 flex-col gap-2 rounded-[26px] px-6 py-5 ${i % 2 ? "bg-white" : "bg-sand"}`}>
            <h2 className="font-display text-3xl">{s.h}</h2>
            <div className="flex flex-col gap-2 leading-relaxed [&_li]:ms-5 [&_li]:list-disc">{s.body}</div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
