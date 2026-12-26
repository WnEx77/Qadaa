"use client";

import { useEffect } from "react";
import { sfx } from "@/lib/sound";
import Dallool from "@/components/Dallool";
import { ar } from "@/lib/room";
import type { NightSummary } from "@/lib/night";
import HostShell from "./HostShell";

const MEDALS = ["🥇", "🥈", "🥉"];
const PODIUM = ["bg-saffron", "bg-mint", "bg-rose"];

/** نهاية السهرة: البطل والترتيب والألقاب */
export default function NightHost({
  night,
  code,
  onContinue,
  onNew,
}: {
  night: NightSummary;
  code: string;
  /** نرجع نختار لعبة وتكمل السهرة */
  onContinue: () => void;
  /** نصفّر الترتيب ونبدأ سهرة جديدة */
  onNew: () => void;
}) {
  useEffect(() => sfx.win(), []);
  const top = night.ranking.slice(0, 3);
  const rest = night.ranking.slice(3, 10);
  const place = (i: number) => night.ranking.findIndex((p) => p.points === night.ranking[i].points);
  const champ = night.titles.find((t) => t.title === "بطل السهرة");
  const champP = champ && night.ranking.find((p) => p.key === champ.key);
  const nameOf = (key: string) => {
    const p = night.ranking.find((x) => x.key === key);
    return p ? `${p.emoji} ${p.name}` : "";
  };

  return (
    <HostShell title="🌙 السهرة" code={code}>
      <div className="anim-in flex flex-1 flex-col gap-6">
        <div className="flex flex-wrap items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-2">
            <span className="rotate-2 rounded-[24px_24px_24px_6px] bg-white px-5 py-3 text-2xl font-medium">
              {champP ? `${champP.name} بطل السهرة! 👑` : `${ar(night.games)} ${night.games === 1 ? "لعبة" : "ألعاب"} الليلة 🎉`}
            </span>
            <Dallool mood="wow" className="h-[240px] w-[204px]" />
          </div>

          <div className="flex min-w-[360px] flex-col gap-3">
            <h1 className="font-display text-5xl">
              {champP ? `👑 ${champP.emoji} ${champP.name}` : "ترتيب السهرة"}
            </h1>
            {top.map((p, i) => (
              <div
                key={p.key}
                className={`pop-in flex items-center justify-between gap-6 rounded-[22px] px-6 py-3 ${PODIUM[place(i)] ?? "bg-white"} ${i % 2 ? "rotate-1" : "-rotate-1"}`}
                style={{ animationDelay: `${i * 120}ms` }}
              >
                <span className="font-display text-3xl">
                  {MEDALS[place(i)] ?? ""} {p.emoji} {p.name}
                </span>
                <span className="font-display text-4xl">{ar(p.points)}</span>
              </div>
            ))}
            {rest.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {rest.map((p, i) => (
                  <span key={p.key} className="rounded-full bg-white px-4 py-1.5 text-lg">
                    {ar(place(i + 3) + 1)}. {p.emoji} {p.name} – {ar(p.points)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {night.titles.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {night.titles
              .filter((t) => t.title !== "بطل السهرة")
              .map((t, i) => (
                <div
                  key={t.title}
                  className="pop-in flex items-center gap-4 rounded-[22px] bg-white px-5 py-3"
                  style={{ animationDelay: `${400 + i * 120}ms` }}
                >
                  <span className="text-5xl">{t.emoji}</span>
                  <div className="flex min-w-0 flex-col">
                    <span className="font-display text-2xl">{t.title}</span>
                    <span className="truncate text-lg font-medium">{nameOf(t.key)}</span>
                    <span className="truncate text-[15px] opacity-70">{t.why}</span>
                  </div>
                </div>
              ))}
          </div>
        )}

        <p className="text-center text-[15px] opacity-70">
          كل لعبة توزّع نقاط السهرة بنفس الطريقة: الأول ٥ والأخير ١ والباقين بينهم حسب عددكم، والمتعادلين يتقاسمون. بألعاب الفرق الفريق الفايز ياخذ نقاط المراكز الأولى والثاني الباقي. يعني كل لعبة لها نفس الوزن مهما كان نوعها.
        </p>
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-4">
        <button type="button" onClick={onNew} className="rounded-[18px] bg-white px-8 py-3.5 font-display text-2xl">
          🌙 سهرة جديدة (نصفّر الترتيب)
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
        >
          نكمّل السهرة 🎲
        </button>
      </footer>
    </HostShell>
  );
}

/** شريط صغير: ترتيب السهرة لين الحين (في صفحة النتيجة واختيار اللعبة) */
export function NightStrip({ night, onOpen }: { night: NightSummary; onOpen: () => void }) {
  if (!night.games) return null;
  const top = night.ranking.slice(0, 3);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[22px] bg-coffee px-5 py-3 text-paper">
      <span className="font-display text-2xl">🌙 السهرة</span>
      <span className="text-[15px] opacity-80">
        {night.games === 1 ? "لعبة وحدة" : `${ar(night.games)} ألعاب`}
      </span>
      <span
        className="cursor-help rounded-full bg-paper/15 px-2 text-[15px]"
        title="كل لعبة توزّع نقاط على حسب المركز: الأول ياخذ ٥ والأخير ١، والمتعادلين يتقاسمون. ومجموعها يحدد بطل السهرة."
        aria-label="كيف تنحسب نقاط السهرة"
      >
        ℹ️ الأول ٥ نقاط… والأخير ١
      </span>
      <span className="flex flex-wrap gap-2">
        {top.map((p, i) => (
          <span key={p.key} className="rounded-full bg-paper/15 px-3 py-1 text-lg">
            {MEDALS[i]} {p.emoji} {p.name} <b>{ar(p.points)}</b>
          </span>
        ))}
      </span>
      <button type="button" onClick={onOpen} className="ms-auto rounded-full bg-saffron px-4 py-1.5 font-bold text-coffee">
        🏆 ننهي السهرة ونشوف البطل
      </button>
    </div>
  );
}
