"use client";

import { useEffect } from "react";
import { sfx } from "@/lib/sound";
import Dallool from "@/components/Dallool";
import { SUPPORT_URL } from "@/lib/games";
import {
  GAME_TITLES,
  type Results,
  type Team,
  type TeamId,
  ar,
} from "@/lib/room";
import HostShell from "./HostShell";
import { NightStrip } from "./NightHost";
import type { NightSummary } from "@/lib/night";

export function winnerOf(r: Results): TeamId | "tie" | "none" {
  if (r.noWinner) return "none";
  if (r.winnerTeam) return r.winnerTeam;
  if (r.teamScores.a === r.teamScores.b) return "tie";
  return r.teamScores.a > r.teamScores.b ? "a" : "b";
}

const MEDALS = ["🥇", "🥈", "🥉"];

export default function ResultsHost({
  results,
  teams,
  onAgain,
  onReplay,
  night,
  onNight,
}: {
  results: Results;
  teams: Team[];
  /** ترتيب السهرة (كل ألعاب القعدة) */
  night?: NightSummary | null;
  onNight?: () => void;
  onAgain: () => void;
  /** نفس اللعبة مرة ثانية بنفس الإعدادات والفرق */
  onReplay: () => void;
}) {
  useEffect(() => sfx.win(), []);
  const w = winnerOf(results);
  const team = (t: TeamId) => teams.find((x) => x.id === t)!;
  const top =
    results.kind === "fastest" ||
    results.kind === "outsider" ||
    results.kind === "top10"
      ? results.players.filter((p) => p.score > 0).slice(0, 3)
      : [];
  const ranked = results.players.slice(0, 8);
  // محد ياخذ الكأس لو الكل صفر (مثل لما تنتهي اللعبة قبل وقتها)
  // ولو تعادل الأول مع الثاني ما فيه بطل واحد
  const champ =
    ranked[0]?.score > 0 && ranked[1]?.score !== ranked[0].score ? ranked[0] : undefined;
  /** المركز الحقيقي: المتعادلين ياخذون نفس الميدالية */
  const place = (i: number) => ranked.findIndex((p) => p.score === ranked[i].score);

  return (
    <HostShell title={GAME_TITLES[results.kind]}>
      <div className="anim-in flex flex-1 flex-wrap items-center justify-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <span className="rotate-2 rounded-[24px_24px_24px_6px] bg-white px-5 py-3 text-2xl font-medium">
            {results.headline ??
              (results.solo
                ? champ
                  ? `كفو يا ${champ.name}! 🎉`
                  : ranked[0]?.score > 0
                    ? "تعادل على المركز الأول! 🤝"
                    : "انتهت اللعبة 🎉"
                : w === "none"
                  ? "محد وصّلها هالمرة 😅"
                  : w === "tie"
                  ? "تعادل! الجولة الجاية تحسم 😄"
                  : `مبروك يا ${team(w).name}! 🎉`)}
          </span>
          <Dallool mood="wow" className="h-[300px] w-[255px]" />
        </div>

        {results.solo ? (
          <div className="flex min-w-[340px] flex-col gap-3">
            {champ && results.kind !== "mafia" && (
              <h1 className="font-display text-6xl">
                🏆 {champ.emoji} {champ.name}
              </h1>
            )}
            {ranked.map((p, i) => (
              <div
                key={(p.id ?? p.name) + i}
                className={`pop-in flex items-center justify-between gap-6 rounded-[22px] px-6 py-3 ${place(i) === 0 ? "-rotate-1 bg-saffron" : place(i) === 1 ? "rotate-1 bg-mint" : place(i) === 2 ? "bg-rose" : "bg-white"}`}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                <span className="font-display text-3xl">
                  {results.kind === "mafia"
                    ? p.score
                      ? "🏆"
                      : "💀"
                    : p.score > 0
                      ? (MEDALS[place(i)] ?? `${ar(place(i) + 1)}.`)
                      : ""}{" "}
                  {p.emoji} {p.name}
                </span>
                {results.kind !== "mafia" && (
                  <span className="font-display text-4xl">{ar(p.score)}</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex min-w-[320px] flex-col gap-4">
            <h1 className="font-display text-6xl">
              {w === "none" ? "محد فاز 🤷" : w === "tie" ? "🤝 تعادل" : `🏆 ${team(w).emoji} ${team(w).name}`}
            </h1>
            {(["a", "b"] as TeamId[])
              .sort((x, y) =>
                w === x ? -1 : w === y ? 1 : results.teamScores[y] - results.teamScores[x],
              )
              .map((t, i) => (
                <div
                  key={t}
                  className={`flex items-center justify-between gap-6 rounded-[24px] px-6 py-4 ${t === "a" ? "bg-saffron" : "bg-mint"} ${i === 0 ? "-rotate-1" : "rotate-1"}`}
                >
                  <span className="font-display text-4xl">
                    {team(t).emoji} {team(t).name}
                  </span>
                  <span className="font-display text-5xl">
                    {ar(results.teamScores[t])}
                  </span>
                </div>
              ))}
            {top.length > 0 && (
              <div className="flex flex-col gap-2 rounded-[24px] bg-white p-4">
                <span className="font-medium">أبطال اللعبة ⭐</span>
                {top.map((p, i) => (
                  <span key={p.name + i} className="text-xl">
                    {MEDALS[i]} {p.emoji} {p.name} – {ar(p.score)}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {night && night.games > 1 && onNight && <NightStrip night={night} onOpen={onNight} />}

      <footer className="flex flex-wrap items-center justify-between gap-4">
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-saffron px-5 py-3 text-lg font-medium"
        >
          ☕ انبسطتوا؟ قهووا دلّول
        </a>
        <a
          href="/feedback"
          target="_blank"
          className="rounded-full bg-white px-5 py-3 text-lg font-medium"
        >
          💬 قولوا رأيكم
        </a>
        <button
          type="button"
          onClick={onAgain}
          className="rounded-[18px] bg-white px-8 py-3.5 font-display text-3xl"
        >
          لعبة ثانية 🎲
        </button>
        <button
          type="button"
          onClick={onReplay}
          className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
        >
          🔁 نلعبها مرة ثانية
        </button>
      </footer>
    </HostShell>
  );
}
