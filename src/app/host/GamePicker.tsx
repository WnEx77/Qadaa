"use client";

import { useEffect, useState } from "react";
import { type Category, fetchCategories } from "@/lib/questions";
import type { PlayerMeta } from "@/lib/room";
import { OUTSIDER_CATEGORIES } from "@/lib/words";
import Scene from "@/components/Scenes";
import HostShell from "./HostShell";

export type GameChoice =
  | { kind: "fastest"; category: Category | null } // null = منوّع
  | { kind: "board"; categories: Category[] }
  | { kind: "outsider"; categoryId: string | null }
  | { kind: "taboo" }
  | { kind: "top10" };

export default function GamePicker({
  code,
  players,
  onBack,
  onChoose,
}: {
  code: string;
  players: PlayerMeta[];
  onBack: () => void;
  onChoose: (c: GameChoice) => void;
}) {
  const [cats, setCats] = useState<Category[] | null>(null);
  const [error, setError] = useState(false);
  const [mode, setMode] = useState<"fastest" | "board" | "outsider" | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    fetchCategories()
      .then(setCats)
      .catch(() => setError(true));
  }, []);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 6 ? [...p, id] : p));

  return (
    <HostShell title="وش نلعب؟ 🎯" code={code}>
      {error && <p className="rounded-2xl bg-rose p-4">ما قدرنا نجيب الفئات. تأكد من النت وحدّث الصفحة.</p>}

      {!mode && (
        <div className="grid flex-1 grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <button
            type="button"
            onClick={() => setMode("fastest")}
            className="flex -rotate-1 flex-col items-start gap-3 rounded-[34px] transition hover:scale-[1.01] bg-mint p-5 text-start hover:ring-4 hover:ring-coffee"
          >
            <Scene id="fastest" className="aspect-[16/9] w-full rounded-[24px] ring-4 ring-coffee/10" />
            <span className="font-display text-5xl">الأسرع يكسب</span>
            <span className="text-xl leading-relaxed">١٠ أسئلة. الخيارات على جوالاتكم، والصح الأسرع ياخذ نقاط أكثر.</span>
            <span className="font-medium">👥 كل واحد لحاله، ونقاطه تنجمع لفريقه</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("board")}
            className="flex rotate-1 flex-col items-start gap-3 rounded-[34px] transition hover:scale-[1.01] bg-saffron p-5 text-start hover:ring-4 hover:ring-coffee"
          >
            <Scene id="board" className="aspect-[16/9] w-full rounded-[24px] ring-4 ring-coffee/10" />
            <span className="font-display text-5xl">لوحة التحدي</span>
            <span className="text-xl leading-relaxed">٦ فئات × ٦ أسئلة. كل فريق يختار سؤال بدوره، ومعه وسائل مساعدة.</span>
            <span className="font-medium">👥 فريقين · المقدّم يحكم من جواله أو من هنا</span>
          </button>
          <button
            type="button"
            disabled={players.length < 3}
            onClick={() => setMode("outsider")}
            className="flex rotate-[0.5deg] flex-col items-start gap-3 rounded-[34px] transition hover:scale-[1.01] bg-white p-5 text-start hover:ring-4 hover:ring-coffee disabled:opacity-50"
          >
            <Scene id="outsider" className="aspect-[16/9] w-full rounded-[24px] ring-4 ring-coffee/10" />
            <span className="font-display text-5xl">برا السالفة</span>
            <span className="text-xl leading-relaxed">الكل يعرف الكلمة إلا واحد. اسألوا بعض، وصوّتوا من جوالاتكم واكشفوه.</span>
            <span className="font-medium">{players.length < 3 ? "⏳ تحتاج ٣ لاعبين أو أكثر" : "👥 ٣ لاعبين أو أكثر"}</span>
          </button>
          <button
            type="button"
            disabled={players.length < 2}
            onClick={() => onChoose({ kind: "taboo" })}
            className="flex -rotate-[0.5deg] flex-col items-start gap-3 rounded-[34px] transition hover:scale-[1.01] bg-rose p-5 text-start hover:ring-4 hover:ring-coffee disabled:opacity-50"
          >
            <Scene id="no-word" className="aspect-[16/9] w-full rounded-[24px] ring-4 ring-coffee/10" />
            <span className="font-display text-5xl">ولا كلمة</span>
            <span className="text-xl leading-relaxed">واحد يوصّف الكلمة لفريقه بدون الكلمات الممنوعة، والفريق الثاني يراقبه من جواله.</span>
            <span className="font-medium">{players.length < 2 ? "⏳ تحتاج لاعب في كل فريق" : "👥 فريقين · دقيقة لكل دور"}</span>
          </button>
          <button
            type="button"
            onClick={() => onChoose({ kind: "top10" })}
            className="flex rotate-[0.5deg] flex-col items-start gap-3 rounded-[34px] bg-white p-5 text-start transition hover:scale-[1.01] hover:ring-4 hover:ring-coffee"
          >
            <Scene id="top10" className="aspect-[16/9] w-full rounded-[24px] ring-4 ring-coffee/10" />
            <span className="font-display text-5xl">توب ١٠</span>
            <span className="text-xl leading-relaxed">قائمة على الشاشة، وكل فريق يكتب جواب من جواله بدوره. الأصعب نقاطه أكثر.</span>
            <span className="font-medium">👥 فريقين أو فريق واحد · ٣ جولات</span>
          </button>
        </div>
      )}

      {mode === "outsider" && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">🕵️ اختاروا نوع الكلمات</h2>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
            <CategoryCard scene="mix" label="🎲 منوّع" highlight onClick={() => onChoose({ kind: "outsider", categoryId: null })} />
            {OUTSIDER_CATEGORIES.map((c) => (
              <CategoryCard
                key={c.id}
                scene={c.id}
                label={c.name}
                onClick={() => onChoose({ kind: "outsider", categoryId: c.id })}
              />
            ))}
          </div>
        </section>
      )}

      {mode === "fastest" && cats && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">⚡ اختاروا الفئة</h2>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
            <CategoryCard scene="mix" label="🎲 منوّع" highlight onClick={() => onChoose({ kind: "fastest", category: null })} />
            {cats.map((c) => (
              <CategoryCard
                key={c.id}
                scene={c.id}
                label={c.name}
                onClick={() => onChoose({ kind: "fastest", category: c })}
              />
            ))}
          </div>
        </section>
      )}

      {mode === "board" && cats && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">🎯 اختاروا ٦ فئات ({picked.length}/٦)</h2>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {cats.map((c) => {
              const on = picked.includes(c.id);
              return (
                <CategoryCard
                  key={c.id}
                  scene={c.id}
                  label={c.name}
                  pressed={on}
                  onClick={() => toggle(c.id)}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setPicked([...cats].sort(() => Math.random() - 0.5).slice(0, 6).map((c) => c.id))}
              className="rounded-[18px] bg-white px-6 py-3 text-lg font-medium"
            >
              🎰 دلّول يختار
            </button>
            <button
              type="button"
              disabled={picked.length !== 6}
              onClick={() => onChoose({ kind: "board", categories: picked.map((id) => cats.find((c) => c.id === id)!) })}
              className="rounded-[18px] bg-shemagh px-10 py-3 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
            >
              يلا نبدأ 🎲
            </button>
          </div>
        </section>
      )}

      <footer className="mt-auto flex items-center justify-between">
        <button type="button" onClick={() => (mode ? setMode(null) : onBack())} className="underline">
          {mode ? "→ رجوع للألعاب" : "→ رجوع لغرفة الانتظار"}
        </button>
        <span className="text-[15px]">👥 {players.length} لاعبين</span>
      </footer>
    </HostShell>
  );
}

/** مربع فئة: رسمة دلّول واسم الفئة تحتها */
function CategoryCard({
  scene,
  label,
  onClick,
  pressed,
  highlight = false,
}: {
  scene: string;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`group relative flex flex-col gap-2 overflow-hidden rounded-[28px] p-2.5 pb-3 text-center transition hover:-translate-y-1 hover:ring-4 hover:ring-coffee ${highlight ? "bg-shemagh text-white" : pressed ? "bg-saffron ring-4 ring-coffee" : "bg-white"}`}
    >
      <Scene id={scene} className="aspect-[16/10] w-full rounded-[20px]" />
      <span className="font-display text-[28px] leading-tight">{label}</span>
      {pressed && (
        <span className="absolute start-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-coffee text-xl text-paper">
          ✓
        </span>
      )}
    </button>
  );
}
