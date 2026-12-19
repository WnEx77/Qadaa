"use client";

import { useEffect, useState } from "react";
import { type Category, fetchCategories } from "@/lib/questions";
import type { PlayerMeta } from "@/lib/room";
import HostShell from "./HostShell";

export type GameChoice =
  | { kind: "fastest"; category: Category | null } // null = منوّع
  | { kind: "board"; categories: Category[] };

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
  const [mode, setMode] = useState<"fastest" | "board" | null>(null);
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
        <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("fastest")}
            className="flex -rotate-1 flex-col items-start gap-3 rounded-[34px] bg-mint p-8 text-start hover:ring-4 hover:ring-coffee"
          >
            <span className="text-7xl">⚡</span>
            <span className="font-display text-5xl">الأسرع يكسب</span>
            <span className="text-xl leading-relaxed">١٠ أسئلة. الخيارات على جوالاتكم، والصح الأسرع ياخذ نقاط أكثر.</span>
            <span className="font-medium">👥 كل واحد لحاله، ونقاطه تنجمع لفريقه</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("board")}
            className="flex rotate-1 flex-col items-start gap-3 rounded-[34px] bg-saffron p-8 text-start hover:ring-4 hover:ring-coffee"
          >
            <span className="text-7xl">🎯</span>
            <span className="font-display text-5xl">لوحة التحدي</span>
            <span className="text-xl leading-relaxed">٦ فئات × ٦ أسئلة. كل فريق يختار سؤال بدوره، ومعه وسائل مساعدة.</span>
            <span className="font-medium">👥 فريقين · المقدّم يحكم من جواله أو من هنا</span>
          </button>
        </div>
      )}

      {mode === "fastest" && cats && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">⚡ اختاروا الفئة</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onChoose({ kind: "fastest", category: null })}
              className="rounded-[24px] bg-shemagh p-5 font-display text-3xl text-white"
            >
              🎲 منوّع
            </button>
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChoose({ kind: "fastest", category: c })}
                className="rounded-[24px] bg-white p-5 font-display text-3xl hover:bg-mint"
              >
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {mode === "board" && cats && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">🎯 اختاروا ٦ فئات ({picked.length}/٦)</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {cats.map((c) => {
              const on = picked.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(c.id)}
                  className={`rounded-[24px] p-5 font-display text-3xl ${on ? "bg-saffron ring-4 ring-coffee" : "bg-white"}`}
                >
                  {c.emoji} {c.name}
                </button>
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
