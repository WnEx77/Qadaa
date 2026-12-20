"use client";

import { useEffect, useState } from "react";
import { AVATARS, ar } from "@/lib/room";

/** لاعب افتراضي: صفحة جوال حقيقية داخل إطار، تدخل الغرفة بنفس طريق الجوالات */
type Bot = { id: string; name: string; emoji: string; presenter?: boolean };

const KEY = "qadaa-lab-bots";
const MAX = 12;

function loadBots(code: string): Bot[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as {
      code: string;
      bots: Bot[];
    } | null;
    return saved?.code === code ? saved.bots : [];
  } catch {
    return [];
  }
}

/**
 * لوحة التجربة (للإدارة بس): تضيف لاعبين افتراضيين وتتحكم فيهم من نفس الشاشة.
 * كل لاعب هو صفحة /join عادية بإطار، فكل الألعاب تشتغل مثل الواقع بالضبط.
 */
export default function TestLab({ code, pin }: { code: string; pin: string }) {
  const [bots, setBots] = useState<Bot[]>(() => loadBots(code));
  const [active, setActive] = useState<string | null>(
    () => loadBots(code)[0]?.id ?? null,
  );
  const [open, setOpen] = useState(true);
  const [grid, setGrid] = useState(false);

  useEffect(() => {
    sessionStorage.setItem(KEY, JSON.stringify({ code, bots }));
  }, [code, bots]);

  const add = (presenter = false) => {
    if (bots.length >= MAX) return;
    const n = bots.filter((b) => !b.presenter).length + 1;
    const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
    const bot: Bot = presenter
      ? { id, name: "المقدّم", emoji: "🎤", presenter: true }
      : { id, name: `لاعب ${ar(n)}`, emoji: AVATARS[(n - 1) % AVATARS.length] };
    setBots((b) => [...b, bot]);
    setActive(id);
  };

  const addMany = (count: number) => {
    const fresh: Bot[] = [];
    let n = bots.filter((b) => !b.presenter).length;
    for (let i = 0; i < count && bots.length + fresh.length < MAX; i++) {
      n += 1;
      fresh.push({
        id: `${Date.now().toString(36)}${i}${Math.floor(Math.random() * 1000)}`,
        name: `لاعب ${ar(n)}`,
        emoji: AVATARS[(n - 1) % AVATARS.length],
      });
    }
    setBots((b) => [...b, ...fresh]);
    if (fresh[0]) setActive((a) => a ?? fresh[0].id);
  };

  const remove = (id: string) => {
    setBots((b) => b.filter((x) => x.id !== id));
    setActive((a) =>
      a === id ? (bots.find((x) => x.id !== id)?.id ?? null) : a,
    );
  };

  const src = (b: Bot) => {
    const q = new URLSearchParams({
      code,
      tester: `${code}-${b.id}`,
      name: b.name,
      emoji: b.emoji,
    });
    if (b.presenter) q.set("pin", pin);
    return `/join?${q.toString()}`;
  };

  if (!open) {
    return (
      <aside className="sticky top-0 flex h-dvh w-14 flex-none flex-col items-center gap-3 bg-coffee py-4 text-paper">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="افتح لوحة التجربة"
          className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-xl"
        >
          🧪
        </button>
        <span className="text-sm font-bold">{ar(bots.length)}</span>
        {/* الإطارات تبقى شغالة وهي مخفية عشان اللاعبين ما يطلعون من الغرفة */}
        <div className="hidden">
          {bots.map((b) => (
            <iframe key={b.id} src={src(b)} title={b.name} />
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside className="sticky top-0 flex h-dvh w-[400px] flex-none flex-col gap-3 bg-coffee p-4 text-paper">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl leading-tight">🧪 لوحة التجربة</h2>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setGrid((g) => !g)}
            aria-pressed={grid}
            className={`h-9 rounded-xl px-3 text-sm font-medium ${grid ? "bg-saffron text-coffee" : "bg-white/10"}`}
          >
            {grid ? "جوال واحد" : "كل الجوالات"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="صغّر لوحة التجربة"
            className="h-9 w-9 rounded-xl bg-white/10"
          >
            ⇤
          </button>
        </div>
      </div>
      <p className="text-[13px] leading-relaxed text-paper/75">
        كل جوال هنا لاعب حقيقي داخل الغرفة. اضغط فيه كأنه جوالك، وكل الألعاب
        تشتغل مثل الواقع.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => add()}
          disabled={bots.length >= MAX}
          className="h-10 rounded-xl bg-saffron px-3 text-sm font-bold text-coffee disabled:opacity-40"
        >
          + لاعب
        </button>
        <button
          type="button"
          onClick={() => addMany(4)}
          disabled={bots.length >= MAX}
          className="h-10 rounded-xl bg-white/15 px-3 text-sm font-medium disabled:opacity-40"
        >
          + ٤ لاعبين
        </button>
        <button
          type="button"
          onClick={() => add(true)}
          disabled={bots.some((b) => b.presenter) || bots.length >= MAX}
          className="h-10 rounded-xl bg-white/15 px-3 text-sm font-medium disabled:opacity-40"
        >
          + مقدّم
        </button>
        {bots.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setBots([]);
              setActive(null);
            }}
            className="h-10 rounded-xl px-3 text-sm underline opacity-80"
          >
            شيل الكل
          </button>
        )}
      </div>

      {bots.length === 0 ? (
        <p className="m-auto max-w-[260px] text-center text-paper/70">
          أضف لاعبين افتراضيين، ويدخلون الغرفة لحالهم. بعدها توزّعهم على الفرق
          وتلعب عنهم من هنا.
        </p>
      ) : (
        <>
          {!grid && (
            <div className="flex flex-wrap gap-1.5">
              {bots.map((b) => (
                <span
                  key={b.id}
                  className={`flex items-center rounded-full text-sm ${active === b.id ? "bg-paper text-coffee" : "bg-white/10"}`}
                >
                  <button
                    type="button"
                    onClick={() => setActive(b.id)}
                    aria-pressed={active === b.id}
                    className="py-1.5 ps-3 pe-1.5 font-medium"
                  >
                    {b.emoji} {b.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(b.id)}
                    aria-label={`شيل ${b.name}`}
                    className="pe-2.5 ps-1 opacity-60 hover:opacity-100"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
          <div
            className={`min-h-0 flex-1 ${grid ? "grid auto-rows-[340px] grid-cols-2 gap-2 overflow-y-auto" : "relative"}`}
          >
            {bots.map((b) => (
              <div
                key={b.id}
                className={
                  grid
                    ? "relative overflow-hidden rounded-2xl bg-paper"
                    : `absolute inset-0 overflow-hidden rounded-[24px] bg-paper ${active === b.id ? "" : "invisible"}`
                }
              >
                {grid && (
                  <span className="absolute start-2 top-2 z-10 rounded-full bg-coffee/80 px-2 py-0.5 text-xs text-paper">
                    {b.emoji} {b.name}
                  </span>
                )}
                {/* في عرض «كل الجوالات» نصغّر الجوال للنص عشان يبان كامل */}
                <iframe
                  src={src(b)}
                  title={`جوال ${b.name}`}
                  className={
                    grid
                      ? "h-[200%] w-[200%] origin-top-right scale-50 border-0"
                      : "h-full w-full border-0"
                  }
                />
              </div>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
