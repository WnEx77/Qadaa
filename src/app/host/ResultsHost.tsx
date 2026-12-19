"use client";

import Dallool from "@/components/Dallool";
import { SUPPORT_URL } from "@/lib/games";
import { type Results, type Team, type TeamId, ar } from "@/lib/room";
import HostShell from "./HostShell";

const TITLES: Record<Results["kind"], string> = {
  fastest: "⚡ الأسرع يكسب",
  board: "🎯 لوحة التحدي",
  outsider: "🕵️ برا السالفة",
  taboo: "🤐 ولا كلمة",
  top10: "🔟 توب ١٠",
};

export function winnerOf(r: Results): TeamId | "tie" {
  if (r.teamScores.a === r.teamScores.b) return "tie";
  return r.teamScores.a > r.teamScores.b ? "a" : "b";
}

export default function ResultsHost({ results, teams, onAgain }: { results: Results; teams: Team[]; onAgain: () => void }) {
  const w = winnerOf(results);
  const team = (t: TeamId) => teams.find((x) => x.id === t)!;
  const top = results.kind === "fastest" || results.kind === "outsider" || results.kind === "top10" ? results.players.filter((p) => p.score > 0).slice(0, 3) : [];

  return (
    <HostShell title={TITLES[results.kind]}>
      <div className="flex flex-1 flex-wrap items-center justify-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <span className="rotate-2 rounded-[24px_24px_24px_6px] bg-white px-5 py-3 text-2xl font-medium">
            {results.headline ?? (w === "tie" ? "تعادل! الجولة الجاية تحسم 😄" : `مبروك يا ${team(w).name}! 🎉`)}
          </span>
          <Dallool mood="wow" className="h-[300px] w-[255px]" />
        </div>

        <div className="flex min-w-[320px] flex-col gap-4">
          <h1 className="font-display text-6xl">{w === "tie" ? "🤝 تعادل" : `🏆 ${team(w).emoji} ${team(w).name}`}</h1>
          {(["a", "b"] as TeamId[])
            .sort((x, y) => results.teamScores[y] - results.teamScores[x])
            .map((t, i) => (
              <div
                key={t}
                className={`flex items-center justify-between gap-6 rounded-[24px] px-6 py-4 ${t === "a" ? "bg-saffron" : "bg-mint"} ${i === 0 ? "-rotate-1" : "rotate-1"}`}
              >
                <span className="font-display text-4xl">
                  {team(t).emoji} {team(t).name}
                </span>
                <span className="font-display text-5xl">{ar(results.teamScores[t])}</span>
              </div>
            ))}
          {top.length > 0 && (
            <div className="flex flex-col gap-2 rounded-[24px] bg-white p-4">
              <span className="font-medium">{results.kind === "fastest" ? "أسرع اللاعبين ⚡" : results.kind === "top10" ? "أكثر واحد جاب أجوبة 🔟" : "أبطال الجولة 🕵️"}</span>
              {top.map((p, i) => (
                <span key={p.name + i} className="text-xl">
                  {["🥇", "🥈", "🥉"][i]} {p.emoji} {p.name} · {ar(p.score)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4">
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-saffron px-5 py-3 text-lg font-medium"
        >
          ☕ انبسطتوا؟ قهووا دلّول
        </a>
        <button
          type="button"
          onClick={onAgain}
          className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
        >
          لعبة ثانية 🎲
        </button>
      </footer>
    </HostShell>
  );
}
